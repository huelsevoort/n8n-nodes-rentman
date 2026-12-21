// Checks n8n execution results (exported executions) against expectations.json.
const fs = require('fs');
const path = require('path');
const dir = process.argv[2];
const cases = require(path.join(dir, 'expectations.json'));
const runData = {};
for (const f of fs.readdirSync(dir).filter((f) => f.startsWith('result'))) {
	Object.assign(runData, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

const results = [];
for (const c of cases) {
	const problems = [];
	const run = runData[c.name];
	if (!run) { results.push({ ...c, ok: false, problems: ['node did not run'] }); continue; }
	if (run.error) problems.push(`error: ${run.error}`);
	const echo = run.echo;
	if (c.method === 'DELETE') {
		if (!run.error && !run.deleteOk) problems.push('delete produced no output');
		const reqs = run.requests || [];
		if (reqs.length !== 1) problems.push(`expected 1 request, saw ${reqs.length}`);
	}
	const e = echo || (run.requests && run.requests[0]);
	if (!e) { if (!run.error) problems.push('no request echo'); results.push({ ...c, ok: false, problems }); continue; }
	if (e.method !== c.method) problems.push(`method ${e.method} != ${c.method}`);
	if (/undefined|null|\{\{|\/\/|\s/.test(e.path)) problems.push(`bad path ${e.path}`);
	if ('' in (e.query || {})) problems.push('blank query key sent');
	if (e.auth !== 'Bearer mock-token') problems.push('missing auth header');
	const needsId = Object.keys(c.params).some((k) => /Id$/.test(k));
	if (needsId && !e.path.includes('101')) problems.push(`ID not in path ${e.path}`);
	// Rentman rejects a write without a body, so even a write without optional fields must send an object ({}).
	if (['POST', 'PUT'].includes(c.method) && (e.body === null || typeof e.body !== 'object' || Array.isArray(e.body))) problems.push('no JSON object body');
	// Periods of the API v1.22.0 module functions are sent as objects ({start, end} or {projecttime}) built
	// from flat keys; flatten them back so the checks below find each field under its own key.
	const body = e.body && typeof e.body === 'object' ? { ...e.body } : e.body;
	if (body && typeof body === 'object') {
		for (const k of ['usageperiod', 'planningperiod']) {
			const v = body[k];
			if (!v || typeof v !== 'object' || !c.expect.some((x) => x.key === `${k}_start` || x.key === `${k}_projecttime`)) continue;
			for (const part of ['start', 'end', 'projecttime']) if (part in v) body[`${k}_${part}`] = v[part];
		}
	}
	for (const x of c.expect) {
		// Rate Factors: one row per entry of the fixed collection, To 0 sent as null.
		if (x.fixed) {
			const rows = Object.values(x.value || {}).flat();
			const want = rows.map((f) => ({ from: Number(f.from ?? 0), to: f.to ? Number(f.to) : null, variable: Number(f.variable ?? 0), fixed: Number(f.fixed ?? 0) }));
			const got = (body || {})[x.key];
			if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${JSON.stringify(want)}`);
			continue;
		}
		// Received Note → Handled: true is sent as the current time, false as null.
		if (/\$now\.toISO\(\)/.test(x.expr || '')) {
			const got = (body || {})[x.key];
			if (x.value ? !/^\d{4}-\d\d-\d\dT.*[+-]\d\d:\d\d$/.test(String(got)) : got !== null) problems.push(`${x.field}: sent ${JSON.stringify(got)} for ${x.value}`);
			continue;
		}
		// Lists of IDs: "101, /equipment/102" is sent as [101, 102].
		if (x.in === 'body' && /\.split\(","\)/.test(x.expr || '')) {
			const want = String(x.value).split(',').map((s) => Number(s.trim().split('/').pop()));
			const got = (body || {})[x.key];
			if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${JSON.stringify(want)}`);
			continue;
		}
		if (x.in === 'url') {
			const want = x.expr.replace(/^=/, '').replace(/\{\{\s*\$value\s*\}\}/g, String(x.value));
			if (!want.includes('{{') && e.path !== want) problems.push(`path ${e.path} != ${want}`);
			continue;
		}
		const bag = x.in === 'qs' ? e.query || {} : body || {};
		if (x.dynamic || x.nested) {
			if (x.key === 'custom_3' && bag.custom_3 !== 'cq_value') problems.push('custom query param missing');
			continue;
		}
		if (!(x.key in bag)) { problems.push(`${x.field} not sent as ${x.in}.${x.key}`); continue; }
		const got = bag[x.key];
		// Boolean filters Rentman reads as 1/0 (it takes "true" as false).
		if (/^=\{\{\s*\$value \? 1 : 0\s*\}\}$/.test(x.expr || '')) { if (String(got) !== (x.value ? '1' : '0')) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${x.value ? 1 : 0}`); continue; }
		if (got && typeof got === 'object') { if (JSON.stringify(got) !== JSON.stringify(JSON.parse(x.value))) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${x.value}`); continue; }
		// Link fields Rentman only takes as a path (toPath): an ID or a path is sent as /collection/ID.
		const asPath = /\? "\/(\w+)\/" \+ s\.split\("\/"\)/.exec(x.expr || '');
		if (asPath && x.in === 'body') {
			const want = `/${asPath[1]}/${String(x.value).split('/').filter(Boolean).pop()}`;
			if (got !== want) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${want}`);
			continue;
		}
		// Link fields Rentman only takes as an ID: a path is sent as its last segment.
		if (/split\("\/"\)/.test(x.expr || '') && x.in === 'body') {
			const id = String(x.value).split('/').filter(Boolean).pop();
			if (String(got) !== id || typeof got !== 'number') problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${id}`);
			continue;
		}
		// Plain-date keys (format: date) are sent as the date alone.
		if (x.in === 'body' && x.key === 'start_date') {
			if (String(got) !== String(x.value).slice(0, 10)) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${String(x.value).slice(0, 10)}`);
			continue;
		}
		// Dates in bodies get the workflow timezone's offset (Europe/Berlin in env.sh: +01:00 in January).
		if (x.in === 'body' && typeof x.value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(x.value)) {
			if (String(got) !== `${x.value}+01:00`) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${x.value}+01:00`);
			continue;
		}
		if (String(got) !== String(x.value)) problems.push(`${x.field}: sent ${JSON.stringify(got)} expected ${JSON.stringify(x.value)}`);
	}
	results.push({ name: c.name, method: c.method, path: e.path, query: e.query, body: e.body, ok: problems.length === 0, problems });
}
fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(results, null, 1));
const bad = results.filter((r) => !r.ok);
console.log(`${results.length - bad.length}/${results.length} cases OK`);
for (const b of bad) console.log(b.name, '→', b.problems.join('; '));
process.exit(bad.length ? 1 : 0);
