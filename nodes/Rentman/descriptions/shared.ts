import { NodeOperationError } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	IN8nRequestOperationPaginationGeneric,
	INodeProperties,
} from 'n8n-workflow';

/**
 * preSend sanitizer: drops query parameters whose key is empty/whitespace.
 *
 * The Custom Query Parameters fixedCollection maps each row to a query param via
 * `property: '={{$parent.key}}'`. A blank row makes the key an empty string, which
 * n8n serializes to a malformed `&=` and the Rentman API rejects with HTTP 400.
 * n8n's declarative `send` mapping has no "skip if key empty" option, so we strip
 * blank-key params here, right before the request is sent.
 */
async function stripBlankQueryKeys(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const qs = requestOptions.qs as Record<string, unknown> | undefined;
	if (qs) {
		for (const key of Object.keys(qs)) {
			if (key.trim() === '') {
				delete qs[key];
			}
		}
	}
	return requestOptions;
}

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?)?$/;

/** Offset of `timeZone` from UTC in minutes at the given wall-clock time. */
function zoneOffsetMinutes(timeZone: string, wallClockAsUtc: number): number {
	const fmt = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	});
	const offsetAt = (instant: number) => {
		const parts = Object.fromEntries(fmt.formatToParts(new Date(instant)).map((p) => [p.type, p.value]));
		const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
		return Math.round((asUtc - instant) / 60000);
	};
	// Two passes so wall-clock times right after a DST switch resolve to the right offset.
	const first = offsetAt(wallClockAsUtc);
	return offsetAt(wallClockAsUtc - first * 60000);
}

/**
 * Rentman only accepts date-times with a UTC offset (yyyy-MM-dd'T'HH:mm:ssZ) and rejects the
 * zone-less values n8n's date picker produces ("2027-03-01T09:00:00") with HTTP 400. This adds the
 * offset of the workflow's timezone to every zone-less date or date-time in the request body.
 */
export function withUtcOffset(value: string, timeZone: string): string {
	const m = LOCAL_DATE_TIME.exec(value);
	if (!m) return value;
	const [, y, mo, d, h = '00', mi = '00', s = '00', frac = ''] = m;
	let offset = 0;
	try {
		offset = zoneOffsetMinutes(timeZone, Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
	} catch {
		offset = 0;
	}
	const sign = offset < 0 ? '-' : '+';
	const abs = Math.abs(offset);
	const hh = String(Math.floor(abs / 60)).padStart(2, '0');
	const mm = String(abs % 60).padStart(2, '0');
	return `${y}-${mo}-${d}T${h}:${mi}:${s}${frac}${sign}${hh}:${mm}`;
}

/**
 * Body expression for link fields Rentman's module functions (API v1.18.0+) take only as an integer
 * ID: an ID (13) or a path of the expected collection (/projecttemplates/13) becomes 13. Anything
 * else, including a path of another collection, becomes NaN, which prepareWriteBody stops before
 * it would be sent as null. An empty optional field is left out.
 */
export function toId(collection: string, optional = false): string {
	return `={{ (s => s === "" ? ${optional ? 'undefined' : 'NaN'} : /^(\\/${collection}\\/)?\\d+$/.test(s) ? Number(s.split("/").pop()) : NaN)(String($value ?? "").trim()) }}`;
}

/** Placeholder URL segment for an ID that is neither an ID nor a path of the expected collection. */
export const INVALID_ID = 'invalid-id';

/**
 * URL segment for a record ID given as an ID (42) or a path of its collection (/projects/42), as
 * Rentman answers module functions. Anything else becomes INVALID_ID, which prepareWriteBody stops:
 * these endpoints read an ID loosely (229x or 229.5 is project 229), so a wrong input must never
 * reach Rentman.
 */
export function idSegment(collection: string, parameter: string): string {
	return `{{ (s => /^(\\/${collection}\\/)?\\d+$/.test(s) ? s.split("/").pop() : "${INVALID_ID}")(String($parameter.${parameter} ?? "").trim()) }}`;
}

/**
 * Body expression for link fields Rentman takes only as a path (PUT /projects account_manager,
 * API v1.20.0: an integer is answered with HTTP 400): an ID (33) or a path of the expected
 * collection (/crew/33) becomes /crew/33. Anything else becomes INVALID_ID, which prepareWriteBody
 * stops. An empty field becomes `empty` (null clears the link, undefined leaves it out).
 */
export function toPath(collection: string, empty: 'null' | 'undefined'): string {
	return `={{ (s => s === "" ? ${empty} : /^(\\/${collection}\\/)?\\d+$/.test(s) ? "/${collection}/" + s.split("/").pop() : "${INVALID_ID}")(String($value ?? "").trim()) }}`;
}

const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}$/;
const OFFSET_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/;

/**
 * Rentman parses some body keys as plain dates (OpenAPI `format: date`, YYYY-MM-DD). n8n's date
 * picker produces a zone-less date-time, an expression an ISO date-time with its own offset. Either
 * way the date as written is sent; only other date strings are read in the workflow's timezone.
 */
export function toLocalDate(value: string, timeZone: string): string {
	if (PLAIN_DATE.test(value)) return value;
	if (LOCAL_DATE_TIME.test(value) || OFFSET_DATE_TIME.test(value)) return value.slice(0, 10);
	const instant = Date.parse(value);
	if (Number.isNaN(instant)) return value;
	return dateInZone(new Date(instant), timeZone).slice(0, 10);
}

/** Wall-clock time of `date` in `timeZone` as `YYYY-MM-DDTHH:mm:ss.SSS` (UTC if the zone is unknown). */
function dateInZone(date: Date, timeZone: string): string {
	try {
		const parts = new Intl.DateTimeFormat('en-CA', {
			timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
		}).formatToParts(date);
		const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
		const ms = String(date.getUTCMilliseconds()).padStart(3, '0');
		return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}.${ms}`;
	} catch {
		return date.toISOString().slice(0, 23);
	}
}

/**
 * An expression such as `{{ $today.plus({ days: 7 }) }}` yields a Luxon DateTime (or a JS Date),
 * not a string. n8n deep-merges the request body, which turns a DateTime into a plain object
 * (`isLuxonDateTime`, `ts` in epoch ms, `o` as UTC offset in minutes). Turn either into an ISO
 * string with the DateTime's own offset (a JS Date in the workflow's timezone) so the date hooks
 * below see it.
 */
export function dateToString(value: unknown, timeZone: string): unknown {
	// A JS Date has no zone of its own: it is written in the workflow's timezone.
	if (value instanceof Date) return Number.isNaN(value.getTime()) ? value : withUtcOffset(dateInZone(value, timeZone), timeZone);
	if (!value || typeof value !== 'object') return value;
	const dt = value as { toISO?: unknown; isLuxonDateTime?: unknown; ts?: unknown; o?: unknown };
	if (typeof dt.toISO === 'function') return (dt.toISO as () => string | null).call(value) ?? value;
	if (dt.isLuxonDateTime === true && typeof dt.ts === 'number' && typeof dt.o === 'number' && Number.isFinite(dt.ts)) {
		const local = new Date(dt.ts + dt.o * 60_000).toISOString().slice(0, 23);
		const sign = dt.o < 0 ? '-' : '+';
		const abs = Math.abs(dt.o);
		return `${local}${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
	}
	return value;
}

/** Request-body keys Rentman parses as plain dates (OpenAPI v1.18.0 `format: date`), keyed by
 * resource.operation so a date-time key of the same name elsewhere is not cut to a date. */
const DATE_KEYS: Record<string, string[]> = {
	'project.createFromTemplate': ['start_date'],
};

/** Request-body keys Rentman parses as date-times (OpenAPI v1.16.0 `format: date-time`, plus the
 * date fields it documents only as strings but returns and validates as date-times). */
const DATE_TIME_KEYS = new Set([
	'completed_at', 'date', 'deadline', 'end', 'expiry_notification_date', 'in', 'inspection_date', 'last_updated',
	'moment', 'mutation_date', 'out', 'planningperiod_end', 'planningperiod_start', 'planperiod_end',
	'planperiod_start', 'purchasedate', 'recureind', 'recurrence_enddate', 'reviewed_on', 'start', 'usageperiod_end',
	'usageperiod_start',
]);

/**
 * Module functions of API v1.22.0 take a period as an object: `{start, end}` or `{projecttime}`. The node
 * collects them as flat body keys (`usageperiod_start`, `usageperiod_end`, `usageperiod_projecttime`, and the
 * same for `planningperiod`), which prepareWriteBody turns into that object, keyed by resource.operation.
 */
const PERIOD_OPERATIONS = new Set([
	'project.addFunctionFromDefault',
	'projectEquipment.changeTimes',
	'projectEquipmentGroup.addEquipment',
	'projectFunction.changeTimes',
]);
const PERIODS: Array<[key: string, label: string]> = [
	['usageperiod', 'Usage Period'],
	['planningperiod', 'Plan Period'],
];

/**
 * Body expression for the Rate Factors fixed collection (API v1.22.0 `ratefactors`): each row becomes
 * {from, to, variable, fixed}; To 0 or empty means "no end" and is sent as null. Without rows the key is
 * left out, so Rate → Update keeps the current factors.
 */
export const RATE_FACTORS =
	'={{ (rows => rows.length ? rows.map(f => ({ from: Number(f.from ?? 0), to: (n => n === 0 || n === 2147483647 ? null : n)(Number(f.to ?? 0)), variable: Number(f.variable ?? 0), fixed: Number(f.fixed ?? 0) })) : undefined)(Array.isArray($value?.factor) ? $value.factor : []) }}';

/**
 * Body expression for a list of record IDs (Equipment → Get Availability): "12, 13" or "/equipment/12,
 * /equipment/13" becomes [12, 13]; anything else becomes NaN, which prepareWriteBody stops.
 */
export function toIdList(collection: string): string {
	return `={{ String($value ?? "").split(",").map(s => s.trim()).filter(s => s !== "").map(s => /^(\\/${collection}\\/)?\\d+$/.test(s) ? Number(s.split("/").pop()) : NaN) }}`;
}

/**
 * Body fields Rentman requires that live in an optional collection (to keep 26.5.0 workflows
 * valid), keyed by resource.operation. Without them Rentman answers with a bare HTTP 500 (vehicle)
 * or a schema message n8n hides behind "Invalid request body" (project request).
 */
export const REQUIRED_BODY_FIELDS: Record<string, Array<[key: string, label: string]>> = {
	'vehicle.create': [['cost_rate', 'Additional Fields → Cost Rate']],
	'vehicle.createForStockLocation': [['cost_rate', 'Additional Fields → Cost Rate']],
	'projectRequest.create': [
		['planperiod_start', 'Additional Fields → Plan Period Start'],
		['planperiod_end', 'Additional Fields → Plan Period End'],
	],
	'crewRate.addCustomRate': [['ratefactors', 'Rate Factors']],
	'rate.create': [['ratefactors', 'Rate Factors']],
};

/**
 * Operations that need at least one of several optional body keys, keyed by resource.operation:
 * [keys, label]. Project Equipment → Change Times without any period is answered with HTTP 400
 * "Give a usage period, a planning period or both" (API v1.22.0, tested with curl).
 */
export const ONE_OF_BODY_FIELDS: Record<string, [keys: string[], label: string]> = {
	'projectEquipment.changeTimes': [['usageperiod_projecttime', 'planningperiod_projecttime'], 'Options → Usage Period Project Time or Plan Period Project Time'],
	'projectFunction.changeTimes': [['usageperiod_start', 'usageperiod_projecttime'], 'a Usage Period (Start and End, or a Project Time)'],
};

/** Body keys of module functions that take a toId() link, keyed by resource.operation:
 * [key, label, example path, where to look the IDs up]. Optional keys are only checked when set. */
const ID_FIELDS: Record<string, Array<[key: string, label: string, example: string, lookup: string]>> = {
	'crewRate.setDefaultRate': [['crewrate', 'Crew Rate', '/crewrates/9', 'Crew Rate → Get For Parent']],
	'equipment.getAvailability': [['stocklocation', 'Stock Location', '/stocklocations/1', 'Stock Location → Get Many']],
	'project.addFunctionFromDefault': [
		['subproject', 'Subproject', '/subprojects/5', 'Subproject → Get For Parent'],
		['defaultfunction', 'Default Function', '/defaultfunctions/2', 'Default Function → Get Many'],
		['projectfunctiongroup', 'Project Function Group', '/projectfunctiongroups/4', 'Project Function Group → Get For Parent'],
	],
	'project.createFromTemplate': [
		['template', 'Project Template', '/projecttemplates/13', 'Project Template → Get Many'],
		['account_manager', 'Account Manager', '/crew/33', 'Crew → Get Many'],
	],
	'project.setStatus': [['status', 'Status', '/statuses/3', 'Status → Get Many']],
	'projectEquipment.addToCombination': [['equipment', 'Equipment', '/equipment/12', 'Equipment → Get Many']],
	'projectEquipmentGroup.addEquipment': [
		['equipment', 'Equipment', '/equipment/12', 'Equipment → Get Many'],
		['ledger', 'Ledger', '/ledgercodes/2', 'Ledger Code → Get Many'],
		['ledger_debit', 'Debit Ledger', '/ledgercodes/2', 'Ledger Code → Get Many'],
	],
	'subproject.setStatus': [['status', 'Status', '/statuses/3', 'Status → Get Many']],
	'project.setClient': [['client', 'Client', '/contacts/12', 'Contact → Get Many'], ['contact_person', 'Contact Person', '/contactpersons/7', 'Contact Person → Get For Parent']],
	'project.setLocation': [['location', 'Location', '/contacts/12', 'Contact → Get Many'], ['contact_person', 'Contact Person', '/contactpersons/7', 'Contact Person → Get For Parent']],
	'project.setType': [['type', 'Project Type', '/projecttypes/3', 'Project Type → Get Many']],
	'subproject.setLocation': [['location', 'Location', '/contacts/12', 'Contact → Get Many'], ['contact_person', 'Contact Person', '/contactpersons/7', 'Contact Person → Get For Parent']],
};

/** Body keys that take a toPath() link, keyed by resource.operation: [key, label, example path, lookup]. */
const PATH_FIELDS: Record<string, Array<[key: string, label: string, example: string, lookup: string]>> = {
	'project.create': [['account_manager', 'Account Manager', '/crew/33', 'Crew → Get Many']],
	'project.update': [['account_manager', 'Account Manager', '/crew/33', 'Crew → Get Many']],
	'crewRate.create': [['cost_rate', 'Cost Rate', '/rates/541', 'Rate → Get Many']],
	'projectEquipment.update': [
		['ledger', 'Ledger', '/ledgercodes/2', 'Ledger Code → Get Many'],
		['ledger_debit', 'Debit Ledger', '/ledgercodes/2', 'Ledger Code → Get Many'],
	],
	'projectEquipmentGroup.create': [['subproject', 'Subproject', '/subprojects/5', 'Subproject → Get For Parent']],
	'projectEquipmentGroup.update': [['subproject', 'Subproject', '/subprojects/5', 'Subproject → Get For Parent']],
	'projectFunction.update': [
		['cost_rate', 'Cost Rate', '/rates/541', 'Rate → Get Many'],
		['price_rate', 'Price Rate', '/rates/541', 'Rate → Get Many'],
	],
	'projectTime.create': [['subproject', 'Subproject', '/subprojects/5', 'Subproject → Get For Parent']],
};

/** Turns the flat period keys of PERIOD_OPERATIONS into Rentman's `{start, end}` or `{projecttime}` object. */
function collectPeriods(this: IExecuteSingleFunctions, body: Record<string, unknown>): void {
	const empty = (v: unknown) => v === undefined || v === null || v === '';
	for (const [key, label] of PERIODS) {
		const start = body[`${key}_start`];
		const end = body[`${key}_end`];
		const projectTime = body[`${key}_projecttime`];
		delete body[`${key}_start`];
		delete body[`${key}_end`];
		delete body[`${key}_projecttime`];
		if (!empty(projectTime)) {
			if (typeof projectTime !== 'number' || !Number.isInteger(projectTime) || projectTime <= 0) {
				throw new NodeOperationError(this.getNode(), `${label} → Project Time must be an ID or a path such as /projecttimes/7`, {
					description: 'Rentman takes a project time only as its ID (listed under Project Time → Get For Parent); a path is sent as its ID.',
				});
			}
			body[key] = { projecttime: projectTime };
		} else if (!empty(start) || !empty(end)) {
			if (empty(start) || empty(end)) {
				throw new NodeOperationError(this.getNode(), `${label} needs both a start and an end`, {
					description: `Set both the start and the end of the ${label.toLowerCase()}.`,
				});
			}
			body[key] = { start, end };
		}
	}
}

function stopInvalidId(this: IExecuteSingleFunctions, requestOptions: IHttpRequestOptions): void {
	if (requestOptions.url?.split('/').includes(INVALID_ID)) {
		throw new NodeOperationError(this.getNode(), 'The record ID must be a number or a path of its own collection, e.g. /projects/42', {
			description: 'Only a number, or a path of the record\'s own collection, is accepted: Rentman would read a value such as 229x as record 229 and change that one.',
		});
	}
}

/**
 * Rate Factors (Rate → Create / Update, Crew Rate → Add Custom Rate): From and To are whole seconds of work up to
 * 36000000, To after From (or no end), Variable and Fixed numbers. Stops what Rentman would answer with HTTP 400.
 */
function checkRateFactors(this: IExecuteSingleFunctions, factors: unknown): void {
	if (!Array.isArray(factors)) return;
	factors.forEach((row: { from: number; to: number | null; variable: number; fixed: number }, index) => {
		const fail = (problem: string) => {
			throw new NodeOperationError(this.getNode(), `Rate Factors, row ${index + 1}: ${problem}`, {
				description:
					'From and To are whole seconds of work (at most 36000000), To is after From or 0 for no end, and Variable and Fixed are numbers.',
			});
		};
		const seconds = (n: number) => Number.isInteger(n) && n >= 0 && n <= 36000000;
		if (!seconds(row.from)) fail('From must be a whole number of seconds from 0 to 36000000');
		if (row.to !== null && (!seconds(row.to) || row.to <= row.from)) fail('To must be a whole number of seconds after From, or 0 for no end');
		if (!Number.isFinite(row.variable)) fail('Variable must be a number');
		if (!Number.isFinite(row.fixed)) fail('Fixed must be a number');
	});
}

/** DELETE: stop an invalid record ID (see idSegment) before the request. */
async function checkRecordId(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	stopInvalidId.call(this, requestOptions);
	return requestOptions;
}

async function prepareWriteBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = requestOptions.body as Record<string, unknown> | undefined;
	const operation = `${this.getNodeParameter('resource')}.${this.getNodeParameter('operation')}`;
	stopInvalidId.call(this, requestOptions);
	checkRateFactors.call(this, body?.ratefactors);
	const required = REQUIRED_BODY_FIELDS[operation];
	for (const [key, label] of required ?? []) {
		if (body?.[key] === undefined || body[key] === '') {
			throw new NodeOperationError(this.getNode(), `Rentman requires ${label}`, {
				description: `Set ${label}; Rentman rejects the request without it.`,
			});
		}
	}
	const oneOf = ONE_OF_BODY_FIELDS[operation];
	if (oneOf && oneOf[0].every((key) => body?.[key] === undefined || body[key] === '')) {
		throw new NodeOperationError(this.getNode(), `Rentman requires ${oneOf[1]}`, {
			description: `Rentman rejects the request without ${oneOf[1]}.`,
		});
	}
	if (
		operation === 'project.addFunctionFromDefault' &&
		body?.projectfunctiongroup !== undefined &&
		['usageperiod_start', 'usageperiod_projecttime'].some((key) => body[key] !== undefined && body[key] !== '')
	) {
		throw new NodeOperationError(this.getNode(), 'A Usage Period is not allowed together with a Project Function Group', {
			description:
				"Rentman refuses this combination: a function added to a group starts with the group's times. Set Usage Period From to Default, or leave out the group and change the times afterwards with Project Function → Change Times.",
		});
	}
	for (const [key, label, example, lookup] of ID_FIELDS[operation] ?? []) {
		if (body?.[key] === undefined) continue;
		const id = body[key];
		if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
			throw new NodeOperationError(this.getNode(), `${label} must be an ID or a path such as ${example}`, {
				description: `Rentman takes ${label} only as a record ID (listed under ${lookup}); a path of that collection is sent as its ID.`,
			});
		}
	}
	// Rentman gives a project the next free number for an empty number or one with other characters,
	// on Update too: an expression that yields such a value must not renumber an existing project.
	// Rentman takes a project number only as a string (an integer from an expression is answered with
	// HTTP 400), so it is sent trimmed as a string.
	if ((operation === 'project.create' || operation === 'project.update') && body?.number !== undefined && body.number !== null) {
		body.number = String(body.number).trim();
	}
	if (operation === 'project.update' && body?.number !== undefined && !/^\d+$/.test(String(body.number))) {
		throw new NodeOperationError(this.getNode(), 'Number must contain digits only', {
			description: 'Rentman would give the project the next free number instead. Remove Update Fields → Number to keep the current number.',
		});
	}
	for (const [key, label, example, lookup] of PATH_FIELDS[operation] ?? []) {
		if (body?.[key] !== INVALID_ID) continue;
		throw new NodeOperationError(this.getNode(), `${label} must be an ID or a path such as ${example}`, {
			description: `Rentman takes ${label} as a path of that collection (IDs are listed under ${lookup}); an ID is sent as its path.`,
		});
	}
	if (operation === 'equipment.getAvailability') {
		const ids = body?.equipment;
		if (!Array.isArray(ids) || !ids.length || ids.length > 25 || ids.some((id) => typeof id !== 'number' || !Number.isInteger(id) || id <= 0)) {
			throw new NodeOperationError(this.getNode(), 'Equipment IDs must be 1 to 25 IDs or paths, separated by commas, e.g. 12, /equipment/13', {
				description: 'Rentman looks up at most 25 pieces of equipment per request. IDs are listed under Equipment → Get Many.',
			});
		}
	}
	if (body && typeof body === 'object' && !Array.isArray(body)) {
		const timeZone = this.getTimezone();
		const dateKeys = DATE_KEYS[operation] ?? [];
		for (const [key, raw] of Object.entries(body)) {
			const isDate = dateKeys.includes(key);
			if (!isDate && !DATE_TIME_KEYS.has(key)) continue;
			const value = dateToString(raw, timeZone);
			if (value !== raw) body[key] = value;
			if (typeof value !== 'string') continue;
			body[key] = isDate ? toLocalDate(value, timeZone) : withUtcOffset(value, timeZone);
		}
		if (PERIOD_OPERATIONS.has(operation)) collectPeriods.call(this, body);
	}
	// With no optional field filled in, n8n sends no body at all (an empty object is dropped too),
	// which Rentman rejects with "Unknown error parsing request body". A literal "{}" is accepted.
	if (!body || (typeof body === 'object' && Object.keys(body).length === 0)) requestOptions.body = '{}';
	return requestOptions;
}

/**
 * Adds request hooks every write operation needs. Called once on the assembled node properties
 * so no create/update operation can be added without them.
 */
/** Most items Rentman returns per request; a larger Limit is answered with HTTP 400. */
export const MAX_LIMIT = 1500;

/**
 * Stops a list request whose Limit is above Rentman's maximum with a clear message: n8n shows
 * Rentman's own answer only as "Bad request". n8n's linter forbids `maxValue` on Limit fields.
 */
async function checkLimit(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	stopInvalidId.call(this, requestOptions);
	const limit = Number((requestOptions.qs as IDataObject | undefined)?.limit);
	if (limit > MAX_LIMIT) {
		throw new NodeOperationError(this.getNode(), `Limit must be ${MAX_LIMIT} or less`, {
			description: `Rentman returns at most ${MAX_LIMIT} items per request. Use a smaller Limit, or Return All to get every item.`,
		});
	}
	return requestOptions;
}

export function withWriteHooks(properties: INodeProperties[]): INodeProperties[] {
	for (const prop of properties) {
		if (prop.name !== 'operation' || prop.type !== 'options') continue;
		for (const option of prop.options ?? []) {
			const op = option as { routing?: NonNullable<INodeProperties['routing']> };
			const method = op.routing?.request?.method ?? 'GET';
			const hook =
				method === 'POST' || method === 'PUT' ? prepareWriteBody : method === 'GET' ? checkLimit : method === 'DELETE' ? checkRecordId : undefined;
			if (!hook || !op.routing) continue;
			const preSend = op.routing.send?.preSend ?? [];
			// The option objects are module-level, so every `new Rentman()` passes here again.
			if (preSend.includes(hook)) continue;
			op.routing.send = { ...op.routing.send, preSend: [...preSend, hook] };
		}
	}
	return properties;
}

/**
 * "Return All" pagination shared by every collection operation.
 *
 * Rentman's next_page_url already carries every filter plus a cursor, and Rentman rejects a cursor
 * combined with sort, limit or offset ("The cursor parameter cannot be combined with sort, limit, or
 * offset"). n8n would re-append the first request's query string to that URL, so follow-up pages
 * are requested with an empty query string.
 */
export const rentmanPagination: IN8nRequestOperationPaginationGeneric = {
	type: 'generic',
	properties: {
		continue: '={{ !!$response.body?.next_page_url && $parameter["returnAll"] }}',
		request: {
			url: '={{ $response.body?.next_page_url ?? $request.url }}',
			// Expression resolves to an object at runtime; the type only models literal objects.
			qs: '={{ $response.body?.next_page_url ? {} : $request.qs }}' as unknown as IDataObject,
		},
	},
};

/**
 * Sub-collection getters such as Get Files list other records than the resource itself, so the resource's own
 * filters (e.g. a purchase order's Approval Status) do not apply there and Rentman rejects them with HTTP 400.
 * Keeps the full Filters collection for `operations` and shows a copy without `ownFilters` for the other operations.
 */
export function withOwnFiltersOnly(fields: INodeProperties[], operations: string[], ownFilters: string[]): INodeProperties[] {
	return fields.flatMap((field) => {
		const show = field.displayOptions?.show;
		const shown = show?.operation as string[] | undefined;
		if (field.name !== 'filters' || !show || !shown) return [field];
		const others = shown.filter((op) => !operations.includes(op));
		if (!others.length) return [field];
		return [
			{ ...field, displayOptions: { ...field.displayOptions, show: { ...show, operation: shown.filter((op) => operations.includes(op)) } } },
			{
				...field,
				displayOptions: { ...field.displayOptions, show: { ...show, operation: others } },
				options: (field.options as INodeProperties[]).filter((option) => !ownFilters.includes(option.name)),
			},
		];
	});
}

/** Collection options in alphabetical order, as n8n's linter expects for literal option lists. */
export function sortByDisplayName(options: INodeProperties[]): INodeProperties[] {
	return [...options].sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/**
 * Returns the global "Expand" field (Rentman API v1.13.0).
 *
 * `expand` is a query parameter available on every GET endpoint that inlines
 * linked resources in the response instead of returning a path string. It is
 * scoped here purely by operation value: every read operation in this node uses
 * an operation value beginning with `get`, and no write operation does, so a
 * single field with no resource filter covers all resources at once.
 *
 * Comma-separated list of linkable field names; dot notation for nested
 * expansion up to 3 levels (e.g. `equipment,equipment.creator`). Only `item`/
 * `link` fields are expandable. Since v1.16.0, child fields and custom fields of
 * an item type (`custom_<number>`) are expandable too.
 */
export function expandField(): INodeProperties {
	return {
		displayName: 'Expand',
		name: 'expand',
		type: 'string',
		default: '',
		placeholder: 'equipment,equipment.creator',
		description:
			'Comma-separated list of linkable fields to inline in the response instead of returning a path. Supports dot notation for nested expansion up to 3 levels (e.g. equipment,equipment.creator). Item, link, child and item-type custom fields (custom_N) can be expanded. The API token needs the read scope of every expanded item type; without it Rentman refuses the whole request with HTTP 403.',
		displayOptions: {
			show: {
				operation: [
					'get',
					'getAll',
					'getFiles',
					'getFileFolders',
					'getForEquipment',
					'getForParent',
					'getGlobalCosts',
					'getInvoiceLines',
					'getOrderCosts',
					'getSubtasks',
					'getTaskAssignments',
				],
			},
		},
		routing: { request: { qs: { expand: '={{ $value || undefined }}' } } },
	};
}

/**
 * Returns a Custom Query Parameters field for a given resource's GetAll operation.
 * Uses the n8n fixedCollection pattern (like the Brevo node) with `$parent.key`
 * to support dynamic query parameter keys.
 */
export function customQueryParamsField(resource: string): INodeProperties {
	return {
		displayName: 'Custom Query Parameters',
		name: 'customQueryParams',
		type: 'fixedCollection',
		placeholder: 'Add Parameter',
		displayOptions: { show: { resource: [resource], operation: ['getAll'] } },
		default: {},
		typeOptions: { multipleValues: true },
		description: 'Add custom query parameters for field-value filtering (e.g. country=nl), relational operators (e.g. modified[gt]=2024-01-01) or custom fields (e.g. custom_3=value).',
		options: [
			{
				name: 'params',
				displayName: 'Parameter',
				values: [
					{
						displayName: 'Key',
						name: 'key',
						type: 'string',
						default: '',
						placeholder: 'e.g. country, modified[gt] or custom_3',
						description: 'Query parameter key. Use field[gt] or field[lt] for relational operators.',
					},
					{
						displayName: 'Value',
						name: 'value',
						type: 'string',
						default: '',
						placeholder: 'e.g. nl or 2024-01-01',
						routing: {
							send: {
								type: 'query',
								property: '={{$parent.key}}',
								value: '={{$value}}',
								propertyInDotNotation: false,
								preSend: [stripBlankQueryKeys],
							},
						},
					},
				],
			},
		],
	};
}
