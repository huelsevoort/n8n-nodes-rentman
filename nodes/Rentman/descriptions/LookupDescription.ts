/**
 * Compact read-only descriptions for all remaining Rentman lookup/sub-resources.
 * Each uses the same Get + Get Many pattern with cursor pagination.
 */
import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import { customQueryParamsField, idSegment, RATE_FACTORS, rentmanPagination, toId, toPath } from './shared';

const dataOutput = { postReceive: [{ type: 'rootProperty' as const, properties: { property: 'data' } }] };
const deletedOutput = { postReceive: [{ type: 'set' as const, properties: { value: '={{ { "deleted": true } }}' } }] };
const customField: INodeProperties = {
	displayName: 'Custom Fields',
	name: 'custom',
	type: 'json',
	default: '{}',
	description: 'Custom fields as JSON object, e.g. {"custom_1": "text", "custom_2": 5}. The field names are listed under Extra Input Field.',
	routing: { request: { body: { custom: "={{ typeof $value === 'string' ? JSON.parse($value || '{}') : $value }}" } } },
};

/**
 * Adds operations to a resource built with buildReadOnly: `operations` join its operation list (kept in
 * alphabetical order), the resource's ID field (routed to /<apiPath>/{ID}) is also shown for `idOperations`
 * (Update, Delete), and `fields` are appended.
 */
function withOperations(
	built: { operations: INodeProperties[]; fields: INodeProperties[] },
	resourceValue: string,
	operations: INodePropertyOptions[],
	fields: INodeProperties[],
	idOperations: string[] = [],
): { operations: INodeProperties[]; fields: INodeProperties[] } {
	const [operation] = built.operations;
	operation.options = [...((operation.options as INodePropertyOptions[]) ?? []), ...operations].sort((a, b) =>
		a.name.localeCompare(b.name),
	);
	const idField = built.fields.find((field) => field.name === `${resourceValue}Id`);
	const apiPath = /^=\/([a-z]+)\//.exec(String(idField?.routing?.request?.url ?? ''))?.[1];
	if (idField && apiPath && idOperations.length) {
		// Same parameter as Get, but an ID or a path is accepted (like the module functions) and anything else
		// is stopped before the request.
		built.fields.push({
			...idField,
			displayOptions: { show: { resource: [resourceValue], operation: idOperations } },
			description: `ID (42) or path (/${apiPath}/42) of the record`,
			routing: { request: { url: `=/${apiPath}/${idSegment(apiPath, idField.name)}` } },
		});
	}
	built.fields.push(...fields);
	return built;
}

/** Record ID of a module function (POST /<collection>/{ID}/:name): an ID (42) or a path (/<collection>/42). */
function moduleIdField(name: string, label: string, collection: string, resourceValue: string, operations: string[]): INodeProperties {
	return {
		displayName: `${label} ID`,
		name,
		type: 'string',
		required: true,
		displayOptions: { show: { resource: [resourceValue], operation: operations } },
		default: '',
		description: `ID (42) or path (/${collection}/42) of the ${label.toLowerCase()}`,
	};
}

/** Rate Factors of Rate → Create / Update and Crew Rate → Add Custom Rate (API v1.22.0). */
function rateFactorsField(resourceValue: string, operation: string, required: boolean): INodeProperties {
	return {
		displayName: 'Rate Factors',
		name: 'ratefactors',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, sortable: true },
		placeholder: 'Add Rate Factor',
		displayOptions: { show: { resource: [resourceValue], operation: [operation] } },
		default: {},
		description: `${required ? 'Required. ' : 'Replaces all rate factors; leave empty to keep them. '}The steps of the rate in order of From: the first starts at 0, each next one at the To of the previous one, and only the last has no end (To 0). From and To are seconds of work (36000 = 10 hours, at most 36000000). Variable is the amount per hour within the step, Fixed is added once when the work reaches the step.`,
		options: [
			{
				name: 'factor',
				displayName: 'Rate Factor',
				values: [
					{ displayName: 'Fixed', name: 'fixed', type: 'number', default: 0, description: 'Amount added once when the work reaches this step' },
					{ displayName: 'From (Seconds)', name: 'from', type: 'number', default: 0, description: 'Start of the step in seconds of work' },
					{ displayName: 'To (Seconds)', name: 'to', type: 'number', default: 0, description: 'End of the step in seconds of work; 0 for no end (only the last step)' },
					{ displayName: 'Variable', name: 'variable', type: 'number', default: 0, description: 'Amount per hour within this step' },
				],
			},
		],
		routing: { request: { body: { ratefactors: RATE_FACTORS } } },
	};
}

/**
 * Period selector of the API v1.22.0 module functions: a start and end, or a project time whose start and
 * end the record follows. The values are sent as flat keys (<key>_start, <key>_end, <key>_projecttime) that
 * prepareWriteBody turns into Rentman's period object.
 */
export function periodFields(
	resourceValue: string,
	operation: string,
	key: 'usageperiod' | 'planningperiod',
	label: string,
	choice: INodeProperties,
): INodeProperties[] {
	// The fields also inherit the selector's own conditions, so a hidden selector's saved value never shows them.
	const show = (value: string) => ({
		show: { ...choice.displayOptions?.show, resource: [resourceValue], operation: [operation], [choice.name]: [value] },
	});
	return [
		choice,
		{
			displayName: `${label} Start`,
			name: `${key}Start`,
			type: 'dateTime',
			required: true,
			displayOptions: show('dates'),
			default: '',
			routing: { request: { body: { [`${key}_start`]: '={{ $value }}' } } },
		},
		{
			displayName: `${label} End`,
			name: `${key}End`,
			type: 'dateTime',
			required: true,
			displayOptions: show('dates'),
			default: '',
			routing: { request: { body: { [`${key}_end`]: '={{ $value }}' } } },
		},
		{
			displayName: `${label} Project Time`,
			name: `${key}ProjectTime`,
			type: 'string',
			required: true,
			displayOptions: show('projectTime'),
			default: '',
			placeholder: '/projecttimes/7',
			description: 'ID (7) or path (/projecttimes/7) of a project time of the same project; the record follows its start and end. Project times are listed under Project Time → Get For Parent.',
			routing: { request: { body: { [`${key}_projecttime`]: toId('projecttimes') } } },
		},
	];
}

function buildReadOnly(
	resourceValue: string,
	apiPath: string,
	displayLabel: string,
	extraFilterOptions: INodeProperties['options'] = [],
): { operations: INodeProperties[]; fields: INodeProperties[] } {
	const postReceive = [{ type: 'rootProperty' as const, properties: { property: 'data' } }];
	const label = displayLabel.toLowerCase();

	const operations: INodeProperties[] = [
		{
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: [resourceValue] } },
			options: [
				{
					name: 'Get',
					value: 'get',
					action: `Get a ${label}`,
					description: `Get a single ${label} by ID`,
					routing: { request: { method: 'GET' }, output: { postReceive } },
				},
				{
					name: 'Get Many',
					value: 'getAll',
					action: `Get many ${label}s`,
					description: `Get a list of ${label}s`,
					routing: { request: { method: 'GET', url: `/${apiPath}` }, output: { postReceive } },
				},
			],
			default: 'getAll',
		},
	];

	const fields: INodeProperties[] = [
		{
			displayName: `${displayLabel} ID`,
			name: `${resourceValue}Id`,
			type: 'string',
			required: true,
			displayOptions: { show: { resource: [resourceValue], operation: ['get'] } },
			default: '',
			description: `The ID of the ${label}`,
			routing: { request: { url: `=/${apiPath}/{{$value}}` } },
		},
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			description: 'Whether to return all results or only up to a given limit',
			displayOptions: { show: { resource: [resourceValue], operation: ['getAll'] } },
			default: false,
			routing: {
				send: { paginate: true },
				operations: {
					pagination: rentmanPagination,
				},
			},
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			description: 'Max number of results to return',
			displayOptions: { show: { resource: [resourceValue], operation: ['getAll'], returnAll: [false] } },
			typeOptions: { minValue: 1 },
			default: 50,
			routing: { request: { qs: { limit: '={{ $value }}' } } },
		},
		{
			displayName: 'Offset',
			name: 'offset',
			type: 'number',
			displayOptions: { show: { resource: [resourceValue], operation: ['getAll'], returnAll: [false] } },
			typeOptions: { minValue: 0 },
			default: 0,
			description: 'Number of results to skip for offset-based pagination',
			routing: { request: { qs: { offset: '={{ $value > 0 ? $value : undefined }}' } } },
		},
		{
			displayName: 'Filters',
			name: 'filters',
			type: 'collection',
			placeholder: 'Add Filter',
			displayOptions: { show: { resource: [resourceValue], operation: ['getAll'] } },
			default: {},
			options: [
				{
					displayName: 'Created After',
					name: 'created_gt',
					type: 'dateTime',
					default: '',
					description: 'Return only records created after this date',
					routing: { request: { qs: { 'created[gt]': '={{ $value }}' } } },
				},
				{
					displayName: 'Fields',
					name: 'fields',
					type: 'string',
					default: '',
					placeholder: 'ID,displayname,modified',
					description: 'Comma-separated list of fields to return. Custom fields can be requested as custom_N; together with Expand, dot notation limits an expanded record (e.g. equipment.name). Leave empty for all fields.',
					routing: { request: { qs: { fields: '={{ $value || undefined }}' } } },
				},
				{
					displayName: 'ID Greater Than',
					name: 'id_gt',
					type: 'number',
					default: 0,
					description: 'Return only records with ID greater than this value. Useful for incremental sync.',
					routing: { request: { qs: { 'id[gt]': '={{ $value > 0 ? $value : undefined }}' } } },
				},
				{
					displayName: 'Modified After',
					name: 'modified_gt',
					type: 'dateTime',
					default: '',
					description: 'Return only records modified after this date',
					routing: { request: { qs: { 'modified[gt]': '={{ $value }}' } } },
				},
				{
					displayName: 'Modified Before',
					name: 'modified_lt',
					type: 'dateTime',
					default: '',
					description: 'Return only records modified before this date',
					routing: { request: { qs: { 'modified[lt]': '={{ $value }}' } } },
				},
				{
					displayName: 'Sort',
					name: 'sort',
					type: 'string',
					default: '+id',
					placeholder: '+ID or -modified',
					description: 'Sort field with direction prefix: + for ascending, - for descending',
					routing: { request: { qs: { sort: '={{ $value }}' } } },
				},
				...extraFilterOptions,
			],
		},
		customQueryParamsField(resourceValue),
	];

	return { operations, fields };
}

/**
 * Adds a Create operation for records Rentman creates only under a project (POST /projects/{ID}/<apiPath>).
 * `createFields` are the body fields shown for it.
 */
function withProjectCreate(
	built: { operations: INodeProperties[]; fields: INodeProperties[] },
	resourceValue: string,
	apiPath: string,
	label: string,
	createFields: INodeProperties[],
): { operations: INodeProperties[]; fields: INodeProperties[] } {
	const postReceive = [{ type: 'rootProperty' as const, properties: { property: 'data' } }];
	const [operation] = built.operations;
	operation.options = [
		{
			name: 'Create',
			value: 'create',
			action: `Create a ${label}`,
			description: `Create a ${label} in a project (POST /projects/{ID}/${apiPath})`,
			routing: { request: { method: 'POST' }, output: { postReceive } },
		},
		...(operation.options ?? []),
	];
	built.fields.unshift({
		displayName: 'Project ID',
		name: 'projectId',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: [resourceValue], operation: ['create'] } },
		default: '',
		description: `The ID of the project to add the ${label} to`,
		routing: { request: { url: `=/projects/{{$value}}/${apiPath}` } },
	});
	built.fields.push(...createFields);
	return built;
}

const subprojectCreateField = (resourceValue: string): INodeProperties => ({
	displayName: 'Subproject (Path)',
	name: 'subprojectPath',
	type: 'string',
	required: true,
	displayOptions: { show: { resource: [resourceValue], operation: ['create'] } },
	default: '',
	placeholder: '/subprojects/1',
	description: 'Resource path of the subproject the record belongs to',
	routing: { request: { body: { subproject: '={{ $value }}' } } },
});

// ─── PROJECT SUB-RESOURCES ────────────────────────────────────────────────────

const projectCrew = buildReadOnly('projectCrew', 'projectcrew', 'Project Crew', [
	{
		displayName: 'Project Function (Path)',
		name: 'projectfunction',
		type: 'string',
		default: '',
		placeholder: '/projectfunctions/42',
		description: 'Filter by project function resource path',
		routing: { request: { qs: { function: '={{ $value }}' } } },
	},
]);
export const projectCrewOperations = projectCrew.operations;
export const projectCrewFields = projectCrew.fields;

const projectEquipment = buildReadOnly('projectEquipment', 'projectequipment', 'Project Equipment', [
	{
		displayName: 'Project Equipment Group (Path)',
		name: 'projectequipmentgroup',
		type: 'string',
		default: '',
		placeholder: '/projectequipmentgroup/42',
		description: 'Filter by project equipment group resource path',
		routing: { request: { qs: { equipment_group: '={{ $value }}' } } },
	},
]);
withOperations(
	projectEquipment,
	'projectEquipment',
	[
		{
			name: 'Add to Combination',
			value: 'addToCombination',
			action: 'Add equipment to a planned combination',
			description: 'Add equipment to a combination planned in a project (API v1.22.0). The line follows the combination\'s times, has factor 0 and gets the quantity times the combination\'s quantity.',
			routing: { request: { method: 'POST', url: `=/projectequipment/${idSegment('projectequipment', 'projectEquipmentId')}/:addToCombination` }, output: dataOutput },
		},
		{
			name: 'Change Times',
			value: 'changeTimes',
			action: 'Change the times of a project equipment line',
			description: 'Link the usage and/or plan period of a project equipment line to a project time (API v1.22.0). Refused for combination content and comment lines.',
			routing: { request: { method: 'POST', url: `=/projectequipment/${idSegment('projectequipment', 'projectEquipmentId')}/:changeTimes` }, output: dataOutput },
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete a project equipment line',
			description: 'Delete a project equipment line by ID (API v1.22.0)',
			routing: { request: { method: 'DELETE' }, output: deletedOutput },
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update a project equipment line',
			description: 'Update a project equipment line (API v1.22.0). Adding or changing equipment does not reserve it: use Project → Reserve Equipment.',
			routing: { request: { method: 'PUT' }, output: dataOutput },
		},
	],
	[
		moduleIdField('projectEquipmentId', 'Project Equipment', 'projectequipment', 'projectEquipment', ['addToCombination', 'changeTimes']),
		{
			displayName: 'Update Fields',
			name: 'updateFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['projectEquipment'], operation: ['update'] } },
			default: {},
			options: [
				customField,
				{
					displayName: 'Debit Ledger (Path)',
					name: 'ledger_debit',
					type: 'string',
					default: '',
					placeholder: '/ledgercodes/2',
					description: 'Debit ledger code of the line, as ID or path',
					routing: { request: { body: { ledger_debit: toPath('ledgercodes', 'undefined') } } },
				},
				{
					displayName: 'Discount',
					name: 'discount',
					type: 'number',
					typeOptions: { numberPrecision: 4 },
					default: 0,
					description: 'Discount on the line as a fraction: 0.2 is 20%. Fixed for combination content.',
					routing: { request: { body: { discount: '={{ $value }}' } } },
				},
				{
					displayName: 'External Remark',
					name: 'external_remark',
					type: 'string',
					default: '',
					description: 'Note on financial documents',
					routing: { request: { body: { external_remark: '={{ $value }}' } } },
				},
				{
					displayName: 'Factor',
					name: 'factor',
					type: 'number',
					typeOptions: { numberPrecision: 4 },
					default: 1,
					description: 'Multiplies the price of the line, usually by the number of days of the usage period. Fixed for sale equipment and combination content.',
					routing: { request: { body: { factor: '={{ String($value) }}' } } },
				},
				{
					displayName: 'Internal Remark',
					name: 'internal_remark',
					type: 'string',
					default: '',
					description: 'Note on packing lists',
					routing: { request: { body: { internal_remark: '={{ $value }}' } } },
				},
				{
					displayName: 'Is Option',
					name: 'is_option',
					type: 'boolean',
					default: false,
					description: "Whether the line is an option. Options and their content are left out of the project's totals and costs.",
					routing: { request: { body: { is_option: '={{ $value }}' } } },
				},
				{
					displayName: 'Ledger (Path)',
					name: 'ledger',
					type: 'string',
					default: '',
					placeholder: '/ledgercodes/2',
					description: 'Ledger code the revenue of the line is booked on, as ID or path',
					routing: { request: { body: { ledger: toPath('ledgercodes', 'undefined') } } },
				},
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					description: 'Name of the line on documents',
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
				{
					displayName: 'Quantity',
					name: 'quantity',
					type: 'number',
					default: 1,
					description: 'Number of units on the line, more than 0 and at least the number booked in the warehouse. Whole except for a virtual combination and combination content; the content of a combination follows.',
					routing: { request: { body: { quantity: '={{ String($value) }}' } } },
				},
				{
					displayName: 'Unit Price',
					name: 'unit_price',
					type: 'number',
					typeOptions: { numberPrecision: 2 },
					default: 0,
					description: 'Price of one unit, before factor and discount. Fixed for combination content.',
					routing: { request: { body: { unit_price: '={{ $value }}' } } },
				},
			],
		},
		{
			displayName: 'Equipment',
			name: 'equipment',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['projectEquipment'], operation: ['addToCombination'] } },
			default: '',
			placeholder: '/equipment/12',
			description: 'ID (12) or path (/equipment/12) of the equipment to add. Surface articles are not supported. A path is sent as its ID.',
			routing: { request: { body: { equipment: toId('equipment') } } },
		},
		{
			displayName: 'Options',
			name: 'options',
			type: 'collection',
			placeholder: 'Add Option',
			displayOptions: { show: { resource: ['projectEquipment'], operation: ['addToCombination'] } },
			default: {},
			options: [
				{
					displayName: 'External Remark',
					name: 'external_remark',
					type: 'string',
					default: '',
					description: "Remark on financial documents. Defaults to the equipment's quotation text.",
					routing: { request: { body: { external_remark: '={{ $value }}' } } },
				},
				{
					displayName: 'Internal Remark',
					name: 'internal_remark',
					type: 'string',
					default: '',
					description: "Remark on packing lists. Defaults to the equipment's description.",
					routing: { request: { body: { internal_remark: '={{ $value }}' } } },
				},
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					description: "Name on the line. Defaults to the equipment's name.",
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
				{
					displayName: 'Quantity',
					name: 'quantity',
					type: 'number',
					typeOptions: { minValue: 1 },
					default: 1,
					description: 'Quantity per combination, at least 1',
					routing: { request: { body: { quantity: '={{ $value }}' } } },
				},
			],
		},
		{
			displayName: 'Options',
			name: 'options',
			type: 'collection',
			placeholder: 'Add Option',
			displayOptions: { show: { resource: ['projectEquipment'], operation: ['changeTimes'] } },
			default: {},
			options: [
				{
					displayName: 'Plan Period Project Time',
					name: 'planningperiod_projecttime',
					type: 'string',
					default: '',
					placeholder: '/projecttimes/7',
					description: 'ID or path of a project time of the same project that the plan period follows. It must contain the usage period.',
					routing: { request: { body: { planningperiod_projecttime: toId('projecttimes', true) } } },
				},
				{
					displayName: 'Update Factors',
					name: 'update_factors',
					type: 'options',
					options: [
						{ name: 'All', value: 'all', description: 'Recalculate the factor, also when it was set by hand' },
						{ name: 'Auto', value: 'auto', description: 'Recalculate the factor unless it was set by hand' },
						{ name: 'None', value: 'none', description: 'Keep the factor' },
					],
					default: 'auto',
					description: 'What happens to the factor of rental equipment when the usage period changes the number of days',
					routing: { request: { body: { update_factors: '={{ $value }}' } } },
				},
				{
					displayName: 'Usage Period Project Time',
					name: 'usageperiod_projecttime',
					type: 'string',
					default: '',
					placeholder: '/projecttimes/7',
					description: 'ID or path of a project time of the same project that the usage period follows. It must lie within the plan period.',
					routing: { request: { body: { usageperiod_projecttime: toId('projecttimes', true) } } },
				},
			],
		},
	],
	['update', 'delete'],
);
export const projectEquipmentOperations = projectEquipment.operations;
export const projectEquipmentFields = projectEquipment.fields;

const projectEquipmentGroup = buildReadOnly('projectEquipmentGroup', 'projectequipmentgroup', 'Project Equipment Group', [
	{
		displayName: 'Subproject (Path)',
		name: 'subproject',
		type: 'string',
		default: '',
		placeholder: '/subprojects/42',
		description: 'Filter by subproject resource path',
		routing: { request: { qs: { subproject: '={{ $value }}' } } },
	},
]);
withProjectCreate(projectEquipmentGroup, 'projectEquipmentGroup', 'projectequipmentgroup', 'project equipment group', []);
withOperations(
	projectEquipmentGroup,
	'projectEquipmentGroup',
	[
		{
			name: 'Add Equipment',
			value: 'addEquipment',
			action: 'Add equipment to a project equipment group',
			description: 'Add equipment to an equipment group of a project (API v1.22.0). Name, price, factor, discount, tax class, remarks and ledgers come from the equipment; a combination is added with its content, accessories are not.',
			routing: { request: { method: 'POST', url: `=/projectequipmentgroup/${idSegment('projectequipmentgroup', 'projectEquipmentGroupId')}/:addEquipment` }, output: dataOutput },
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete a project equipment group',
			description: 'Delete a project equipment group by ID (API v1.22.0)',
			routing: { request: { method: 'DELETE' }, output: deletedOutput },
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update a project equipment group',
			description: 'Update a project equipment group (API v1.22.0)',
			routing: { request: { method: 'PUT' }, output: dataOutput },
		},
	],
	[
		{
			displayName: 'Subproject (Path)',
			name: 'subprojectPath',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['projectEquipmentGroup'], operation: ['create', 'update'] } },
			default: '',
			placeholder: '/subprojects/1',
			description: 'ID or path of the subproject the group belongs to. Rentman requires it on Update too.',
			routing: { request: { body: { subproject: toPath('subprojects', 'undefined') } } },
		},
		{
			displayName: 'Additional Fields',
			name: 'additionalFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['projectEquipmentGroup'], operation: ['create'] } },
			default: {},
			options: [
				{
					displayName: 'In Price Calculation',
					name: 'in_price_calculation',
					type: 'boolean',
					default: true,
					description: 'Whether the group counts towards the price',
					routing: { request: { body: { in_price_calculation: '={{ $value }}' } } },
				},
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
				{
					displayName: 'Remark',
					name: 'remark',
					type: 'string',
					default: '',
					routing: { request: { body: { remark: '={{ $value }}' } } },
				},
			],
		},
		{
			displayName: 'Update Fields',
			name: 'updateFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['projectEquipmentGroup'], operation: ['update'] } },
			default: {},
			options: [
				{
					displayName: 'In Price Calculation',
					name: 'in_price_calculation',
					type: 'boolean',
					default: true,
					description: 'Whether the group counts towards the price',
					routing: { request: { body: { in_price_calculation: '={{ $value }}' } } },
				},
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
				{
					displayName: 'Remark',
					name: 'remark',
					type: 'string',
					default: '',
					routing: { request: { body: { remark: '={{ $value }}' } } },
				},
			],
		},
		moduleIdField('projectEquipmentGroupId', 'Project Equipment Group', 'projectequipmentgroup', 'projectEquipmentGroup', ['addEquipment']),
		{
			displayName: 'Equipment',
			name: 'equipment',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['projectEquipmentGroup'], operation: ['addEquipment'] } },
			default: '',
			placeholder: '/equipment/12',
			description: 'ID (12) or path (/equipment/12) of the equipment to add. Surface articles are not supported. A path is sent as its ID.',
			routing: { request: { body: { equipment: toId('equipment') } } },
		},
		{
			displayName: 'Options',
			name: 'options',
			type: 'collection',
			placeholder: 'Add Option',
			displayOptions: { show: { resource: ['projectEquipmentGroup'], operation: ['addEquipment'] } },
			default: {},
			options: [
				{
					displayName: 'Debit Ledger',
					name: 'ledger_debit',
					type: 'string',
					default: '',
					placeholder: '/ledgercodes/2',
					description: "ID or path of the debit ledger. Defaults to the equipment's; ignored when the workspace uses one ledger for both.",
					routing: { request: { body: { ledger_debit: toId('ledgercodes', true) } } },
				},
				{
					displayName: 'Discount',
					name: 'discount',
					type: 'number',
					typeOptions: { numberPrecision: 4 },
					default: 0,
					description: "Discount as a fraction, 0.25 for 25%. Defaults to the client's discount for the equipment's discount group.",
					routing: { request: { body: { discount: '={{ $value }}' } } },
				},
				{
					displayName: 'External Remark',
					name: 'external_remark',
					type: 'string',
					default: '',
					description: "Remark on financial documents. Defaults to the equipment's quotation text.",
					routing: { request: { body: { external_remark: '={{ $value }}' } } },
				},
				{
					displayName: 'Internal Remark',
					name: 'internal_remark',
					type: 'string',
					default: '',
					description: "Remark on packing lists. Defaults to the equipment's description.",
					routing: { request: { body: { internal_remark: '={{ $value }}' } } },
				},
				{
					displayName: 'Is Option',
					name: 'is_option',
					type: 'boolean',
					default: false,
					description: 'Whether the line is an option',
					routing: { request: { body: { is_option: '={{ $value }}' } } },
				},
				{
					displayName: 'Ledger',
					name: 'ledger',
					type: 'string',
					default: '',
					placeholder: '/ledgercodes/2',
					description: "ID or path of the credit ledger. Defaults to the equipment's.",
					routing: { request: { body: { ledger: toId('ledgercodes', true) } } },
				},
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					description: "Name on the line. Defaults to the equipment's name.",
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
				{
					displayName: 'Plan Period Project Time',
					name: 'planningperiod_projecttime',
					type: 'string',
					default: '',
					placeholder: '/projecttimes/7',
					description: "ID or path of a project time of the same project that the plan period follows; it must contain the usage period. Defaults to the subproject's plan period.",
					routing: { request: { body: { planningperiod_projecttime: toId('projecttimes', true) } } },
				},
				{
					displayName: 'Quantity',
					name: 'quantity',
					type: 'number',
					typeOptions: { minValue: 1 },
					default: 1,
					description: 'Quantity, at least 1',
					routing: { request: { body: { quantity: '={{ $value }}' } } },
				},
				{
					displayName: 'Unit Price',
					name: 'unit_price',
					type: 'number',
					typeOptions: { numberPrecision: 2 },
					default: 0,
					description: "Price per unit. Defaults to the equipment's rental price.",
					routing: { request: { body: { unit_price: '={{ $value }}' } } },
				},
				{
					displayName: 'Usage Period Project Time',
					name: 'usageperiod_projecttime',
					type: 'string',
					default: '',
					placeholder: '/projecttimes/7',
					description: "ID or path of a project time of the same project that the usage period follows. Defaults to the subproject's usage period.",
					routing: { request: { body: { usageperiod_projecttime: toId('projecttimes', true) } } },
				},
			],
		},
	],
	['update', 'delete'],
);
export const projectEquipmentGroupOperations = projectEquipmentGroup.operations;
export const projectEquipmentGroupFields = projectEquipmentGroup.fields;

const projectFunctionGroups = buildReadOnly('projectFunctionGroup', 'projectfunctiongroups', 'Project Function Group', [
	{
		displayName: 'Subproject (Path)',
		name: 'subproject',
		type: 'string',
		default: '',
		placeholder: '/subprojects/42',
		description: 'Filter by subproject resource path',
		routing: { request: { qs: { subproject: '={{ $value }}' } } },
	},
]);
withProjectCreate(projectFunctionGroups, 'projectFunctionGroup', 'projectfunctiongroups', 'project function group', [
	subprojectCreateField('projectFunctionGroup'),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['projectFunctionGroup'], operation: ['create'] } },
		default: {},
		options: [
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				routing: { request: { body: { name: '={{ $value }}' } } },
			},
			{
				displayName: 'Plan Period End',
				name: 'planperiod_end',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { planperiod_end: '={{ $value }}' } } },
			},
			{
				displayName: 'Plan Period Start',
				name: 'planperiod_start',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { planperiod_start: '={{ $value }}' } } },
			},
			{
				displayName: 'Remark',
				name: 'remark',
				type: 'string',
				default: '',
				routing: { request: { body: { remark: '={{ $value }}' } } },
			},
			{
				displayName: 'Usage Period End',
				name: 'usageperiod_end',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { usageperiod_end: '={{ $value }}' } } },
			},
			{
				displayName: 'Usage Period Start',
				name: 'usageperiod_start',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { usageperiod_start: '={{ $value }}' } } },
			},
		],
	},
]);
export const projectFunctionGroupOperations = projectFunctionGroups.operations;
export const projectFunctionGroupFields = projectFunctionGroups.fields;

const projectFunctions = buildReadOnly('projectFunction', 'projectfunctions', 'Project Function', [
	{
		displayName: 'Project Function Group (Path)',
		name: 'projectfunctiongroup',
		type: 'string',
		default: '',
		placeholder: '/projectfunctiongroups/42',
		description: 'Filter by project function group resource path',
		routing: { request: { qs: { group: '={{ $value }}' } } },
	},
]);
withProjectCreate(projectFunctions, 'projectFunction', 'projectfunctions', 'project function', [
	subprojectCreateField('projectFunction'),
	{
		displayName: 'Cost Rate (Path)',
		name: 'costRate',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['projectFunction'], operation: ['create'] } },
		default: '',
		placeholder: '/rates/1',
		description: 'Resource path of the rate used for the crew costs',
		routing: { request: { body: { cost_rate: '={{ $value }}' } } },
	},
	{
		displayName: 'Price Rate (Path)',
		name: 'priceRate',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['projectFunction'], operation: ['create'] } },
		default: '',
		placeholder: '/rates/1',
		description: 'Resource path of the rate used for the price',
		routing: { request: { body: { price_rate: '={{ $value }}' } } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['projectFunction'], operation: ['create'] } },
		default: {},
		options: [
			{
				displayName: 'Amount',
				name: 'amount',
				type: 'number',
				default: 0,
				routing: { request: { body: { amount: '={{ $value }}' } } },
			},
			{
				displayName: 'Cost Accommodation',
				name: 'cost_accommodation',
				type: 'number',
				default: 0,
				routing: { request: { body: { cost_accommodation: '={{ $value }}' } } },
			},
			{
				displayName: 'Cost Catering',
				name: 'cost_catering',
				type: 'number',
				default: 0,
				routing: { request: { body: { cost_catering: '={{ $value }}' } } },
			},
			{
				displayName: 'Cost Other',
				name: 'cost_other',
				type: 'number',
				default: 0,
				routing: { request: { body: { cost_other: '={{ $value }}' } } },
			},
			{
				displayName: 'Cost Travel',
				name: 'cost_travel',
				type: 'number',
				default: 0,
				routing: { request: { body: { cost_travel: '={{ $value }}' } } },
			},
			{
				displayName: 'Custom Fields',
				name: 'custom',
				type: 'json',
				default: '{}',
				description: 'Custom fields as JSON object, e.g. {"custom_1": "text", "custom_2": 5}. The field names are listed under Extra Input Field.',
				routing: { request: { body: { custom: "={{ typeof $value === 'string' ? JSON.parse($value || '{}') : $value }}" } } },
			},
			{
				displayName: 'External Name',
				name: 'name_external',
				type: 'string',
				default: '',
				description: 'Name on financial documents',
				routing: { request: { body: { name_external: '={{ $value }}' } } },
			},
			{
				displayName: 'Group (Path)',
				name: 'group',
				type: 'string',
				default: '',
				placeholder: '/projectfunctiongroups/0',
				routing: { request: { body: { group: '={{ $value }}' } } },
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Name on packing lists',
				routing: { request: { body: { name: '={{ $value }}' } } },
			},
			{
				displayName: 'Plan Period End',
				name: 'planperiod_end',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { planperiod_end: '={{ $value }}' } } },
			},
			{
				displayName: 'Plan Period Start',
				name: 'planperiod_start',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { planperiod_start: '={{ $value }}' } } },
			},
			{
				displayName: 'Plannable',
				name: 'is_plannable',
				type: 'boolean',
				default: false,
				description: 'Whether crew members scheduled on this shift are shown as available for other functions',
				routing: { request: { body: { is_plannable: '={{ $value }}' } } },
			},
			{
				displayName: 'Price Accommodation',
				name: 'price_accommodation',
				type: 'number',
				default: 0,
				routing: { request: { body: { price_accommodation: '={{ $value }}' } } },
			},
			{
				displayName: 'Price Catering',
				name: 'price_catering',
				type: 'number',
				default: 0,
				routing: { request: { body: { price_catering: '={{ $value }}' } } },
			},
			{
				displayName: 'Price Other',
				name: 'price_other',
				type: 'number',
				default: 0,
				routing: { request: { body: { price_other: '={{ $value }}' } } },
			},
			{
				displayName: 'Price Travel',
				name: 'price_travel',
				type: 'number',
				default: 0,
				routing: { request: { body: { price_travel: '={{ $value }}' } } },
			},
			{
				displayName: 'Type',
				name: 'type',
				type: 'options',
				options: [
					{ name: 'Crew Function', value: 'crew_function' },
					{ name: 'Remark', value: 'remark' },
					{ name: 'Shift', value: 'shift' },
					{ name: 'Transport Function', value: 'transport_function' },
				],
				default: 'crew_function',
				routing: { request: { body: { type: '={{ $value }}' } } },
			},
			{
				displayName: 'Usage Period End',
				name: 'usageperiod_end',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { usageperiod_end: '={{ $value }}' } } },
			},
			{
				displayName: 'Usage Period Start',
				name: 'usageperiod_start',
				type: 'dateTime',
				default: '',
				routing: { request: { body: { usageperiod_start: '={{ $value }}' } } },
			},
		],
	},
]);
withOperations(
	projectFunctions,
	'projectFunction',
	[
		{
			name: 'Change Times',
			value: 'changeTimes',
			action: 'Change the times of a project function',
			description: 'Change the usage and plan period of a crew or transport function and decide what happens to the crew and transport planned on it (API v1.22.0)',
			routing: { request: { method: 'POST', url: `=/projectfunctions/${idSegment('projectfunctions', 'projectFunctionId')}/:changeTimes` }, output: dataOutput },
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update a project function',
			description: 'Update the name, amount, rates or custom fields of a project function (API v1.22.0). Times: Change Times.',
			routing: { request: { method: 'PUT' }, output: dataOutput },
		},
	],
	[
		{
			displayName: 'Update Fields',
			name: 'updateFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['projectFunction'], operation: ['update'] } },
			default: {},
			options: [
				{
					displayName: 'Amount',
					name: 'amount',
					type: 'number',
					default: 1,
					description: 'How many of this function are needed, e.g. the number of crew members or vehicles',
					routing: { request: { body: { amount: '={{ $value }}' } } },
				},
				{
					displayName: 'Cost Rate (Path)',
					name: 'cost_rate',
					type: 'string',
					default: '',
					placeholder: '/rates/541',
					description: 'ID or path of the cost rate that sets the costs of the function: a global rate of type Cost that is active and not archived (Rate → Get Many)',
					routing: { request: { body: { cost_rate: toPath('rates', 'undefined') } } },
				},
				customField,
				{
					displayName: 'External Name',
					name: 'name_external',
					type: 'string',
					default: '',
					description: 'Name on financial documents',
					routing: { request: { body: { name_external: '={{ $value }}' } } },
				},
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					description: 'Name on internal documents',
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
				{
					displayName: 'Price Rate (Path)',
					name: 'price_rate',
					type: 'string',
					default: '',
					placeholder: '/rates/541',
					description: 'ID or path of the price rate that sets the price of the function: a global rate of type Price that is active and not archived (Rate → Get Many)',
					routing: { request: { body: { price_rate: toPath('rates', 'undefined') } } },
				},
			],
		},
		moduleIdField('projectFunctionId', 'Project Function', 'projectfunctions', 'projectFunction', ['changeTimes']),
		...periodFields('projectFunction', 'changeTimes', 'usageperiod', 'Usage Period', {
			displayName: 'Usage Period From',
			name: 'usagePeriodFrom',
			type: 'options',
			displayOptions: { show: { resource: ['projectFunction'], operation: ['changeTimes'] } },
			options: [
				{ name: 'Project Time', value: 'projectTime', description: 'Follow the start and end of a project time' },
				{ name: 'Start and End', value: 'dates', description: 'Set a start and an end' },
			],
			default: 'dates',
			description: 'Where the usage period (the time that is worked and charged) comes from',
		}),
		...periodFields('projectFunction', 'changeTimes', 'planningperiod', 'Plan Period', {
			displayName: 'Plan Period From',
			name: 'planningPeriodFrom',
			type: 'options',
			displayOptions: { show: { resource: ['projectFunction'], operation: ['changeTimes'] } },
			options: [
				{ name: 'Project Time', value: 'projectTime', description: 'Follow the start and end of a project time' },
				{ name: 'Same as Usage Period', value: 'usage', description: 'Use the usage period' },
				{ name: 'Start and End', value: 'dates', description: 'Set a start and an end' },
			],
			default: 'usage',
			description: 'Where the plan period (the time the crew member or vehicle is booked) comes from',
		}),
		{
			displayName: 'Options',
			name: 'options',
			type: 'collection',
			placeholder: 'Add Option',
			displayOptions: { show: { resource: ['projectFunction'], operation: ['changeTimes'] } },
			default: {},
			options: [
				{
					displayName: 'Crew Planning',
					name: 'crewplanning',
					type: 'options',
					options: [
						{ name: 'Keep', value: 'keep', description: 'Planned crew and transport keep their own times' },
						{ name: 'Remove', value: 'remove', description: 'Planned crew and transport are deleted' },
						{ name: 'Update', value: 'update', description: 'Planned crew and transport get the new plan period, with their travel time' },
					],
					default: 'update',
					description: 'What happens to the crew and transport planned on the function when the plan period changes',
					routing: { request: { body: { crewplanning: '={{ $value }}' } } },
				},
			],
		},
	],
	['update'],
);
export const projectFunctionOperations = projectFunctions.operations;
export const projectFunctionFields = projectFunctions.fields;

const projectTypes = buildReadOnly('projectType', 'projecttypes', 'Project Type');
export const projectTypeOperations = projectTypes.operations;
export const projectTypeFields = projectTypes.fields;

const projectVehicles = buildReadOnly('projectVehicle', 'projectvehicles', 'Project Vehicle');
export const projectVehicleOperations = projectVehicles.operations;
export const projectVehicleFields = projectVehicles.fields;

// ─── RATES & PRICING ─────────────────────────────────────────────────────────

const factorGroups = buildReadOnly('factorGroup', 'factorgroups', 'Factor Group');
export const factorGroupOperations = factorGroups.operations;
export const factorGroupFields = factorGroups.fields;

const factors = buildReadOnly('factor', 'factors', 'Factor');
export const factorOperations = factors.operations;
export const factorFields = factors.fields;

const rates = buildReadOnly('rate', 'rates', 'Rate');
const rateModuleOperations = ['update', 'archive', 'unarchive'];
withOperations(
	rates,
	'rate',
	[
		{
			name: 'Archive',
			value: 'archive',
			action: 'Archive a rate',
			description: 'Archive a global rate so it can no longer be chosen for new functions or crew (API v1.22.0). Refused while a default function or crew member rate uses it.',
			routing: { request: { method: 'POST', url: `=/rates/${idSegment('rates', 'rateId')}/:archive` }, output: dataOutput },
		},
		{
			name: 'Create',
			value: 'create',
			action: 'Create a rate',
			description: 'Create a global rate with its rate factors (API v1.22.0)',
			routing: { request: { method: 'POST', url: '/rates/:create' }, output: dataOutput },
		},
		{
			name: 'Unarchive',
			value: 'unarchive',
			action: 'Unarchive a rate',
			description: 'Unarchive an archived global rate (API v1.22.0)',
			routing: { request: { method: 'POST', url: `=/rates/${idSegment('rates', 'rateId')}/:unarchive` }, output: dataOutput },
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update a rate',
			description: "Update the name or rate factors of a global rate or a crew member's custom rate (API v1.22.0). Rentman saves a new version with a new ID, which it returns; crew rates and default functions move to it, projects keep the old version. Only the active version can be updated.",
			routing: { request: { method: 'POST', url: `=/rates/${idSegment('rates', 'rateId')}/:update` }, output: dataOutput },
		},
	],
	[
		moduleIdField('rateId', 'Rate', 'rates', 'rate', rateModuleOperations),
		{
			displayName: 'Name',
			name: 'name',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['rate'], operation: ['create'] } },
			default: '',
			description: 'Name of the rate',
			routing: { request: { body: { name: '={{ $value }}' } } },
		},
		{
			displayName: 'Type',
			name: 'type',
			type: 'options',
			required: true,
			displayOptions: { show: { resource: ['rate'], operation: ['create'] } },
			options: [
				{ name: 'Cost', value: 'cost', description: 'What the crew costs you' },
				{ name: 'Price', value: 'price', description: 'What you charge the client' },
			],
			default: 'cost',
			routing: { request: { body: { type: '={{ $value }}' } } },
		},
		rateFactorsField('rate', 'create', true),
		{
			displayName: 'Update Fields',
			name: 'updateFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['rate'], operation: ['update'] } },
			default: {},
			options: [
				{
					displayName: 'Name',
					name: 'name',
					type: 'string',
					default: '',
					description: 'New name of the rate',
					routing: { request: { body: { name: '={{ $value }}' } } },
				},
			],
		},
		rateFactorsField('rate', 'update', false),
	],
);
export const rateOperations = rates.operations;
export const rateFields = rates.fields;

const rateFactors = buildReadOnly('rateFactor', 'ratefactors', 'Rate Factor');
export const rateFactorOperations = rateFactors.operations;
export const rateFactorFields = rateFactors.fields;

const taxClasses = buildReadOnly('taxClass', 'taxclasses', 'Tax Class');
export const taxClassOperations = taxClasses.operations;
export const taxClassFields = taxClasses.fields;

const ledgerCodes = buildReadOnly('ledgerCode', 'ledgercodes', 'Ledger Code');
export const ledgerCodeOperations = ledgerCodes.operations;
export const ledgerCodeFields = ledgerCodes.fields;

const crewRates = buildReadOnly('crewRate', 'crewrates', 'Crew Rate');
withOperations(
	crewRates,
	'crewRate',
	[
		{
			name: 'Add Custom Rate',
			value: 'addCustomRate',
			action: 'Add a custom rate to a crew member',
			description: 'Make a cost rate for this crew member only and link it as a new crew rate (POST /crew/{ID}/:addCustomRate, API v1.22.0). Change it later with Rate → Update.',
			routing: { request: { method: 'POST', url: `=/crew/${idSegment('crew', 'crewId')}/:addCustomRate` }, output: dataOutput },
		},
		{
			name: 'Create',
			value: 'create',
			action: 'Create a crew rate',
			description: 'Link a cost rate to a crew member (POST /crew/{ID}/crewrates, API v1.22.0)',
			routing: { request: { method: 'POST' }, output: dataOutput },
		},
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete a crew rate',
			description: 'Delete a crew rate by ID (API v1.22.0)',
			routing: { request: { method: 'DELETE' }, output: deletedOutput },
		},
		{
			name: 'Set Default Rate',
			value: 'setDefaultRate',
			action: 'Set the default rate of a crew member',
			description: 'Make one of the crew rates of a crew member its default rate (POST /crew/{ID}/:setDefaultRate, API v1.22.0). Crew planned from now on gets its cost rate; crew already planned keeps theirs.',
			routing: { request: { method: 'POST', url: `=/crew/${idSegment('crew', 'crewId')}/:setDefaultRate` }, output: dataOutput },
		},
	],
	[
		{
			displayName: 'Crew Member ID',
			name: 'crewId',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['crewRate'], operation: ['create'] } },
			default: '',
			description: 'ID (42) or path (/crew/42) of the crew member',
			routing: { request: { url: `=/crew/${idSegment('crew', 'crewId')}/crewrates` } },
		},
		{
			displayName: 'Cost Rate (Path)',
			name: 'costRate',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['crewRate'], operation: ['create'] } },
			default: '',
			placeholder: '/rates/541',
			description: 'ID or path of a global cost rate that is active and not archived (Rate → Get Many). For a rate of this crew member only, use Add Custom Rate.',
			routing: { request: { body: { cost_rate: toPath('rates', 'undefined') } } },
		},
		moduleIdField('crewId', 'Crew Member', 'crew', 'crewRate', ['addCustomRate', 'setDefaultRate']),
		{
			displayName: 'Name',
			name: 'name',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['crewRate'], operation: ['addCustomRate'] } },
			default: '',
			description: 'Name of the rate',
			routing: { request: { body: { name: '={{ $value }}' } } },
		},
		rateFactorsField('crewRate', 'addCustomRate', true),
		{
			displayName: 'Options',
			name: 'options',
			type: 'collection',
			placeholder: 'Add Option',
			displayOptions: { show: { resource: ['crewRate'], operation: ['addCustomRate'] } },
			default: {},
			options: [
				{
					displayName: 'Make Default',
					name: 'default',
					type: 'boolean',
					default: false,
					description: 'Whether the new crew rate becomes the default rate of the crew member',
					routing: { request: { body: { default: '={{ $value }}' } } },
				},
			],
		},
		{
			displayName: 'Crew Rate',
			name: 'crewrate',
			type: 'string',
			required: true,
			displayOptions: { show: { resource: ['crewRate'], operation: ['setDefaultRate'] } },
			default: '',
			placeholder: '/crewrates/9',
			description: 'ID (9) or path (/crewrates/9) of a crew rate of this crew member. A path is sent as its ID.',
			routing: { request: { body: { crewrate: toId('crewrates') } } },
		},
	],
	['delete'],
);
export const crewRateOperations = crewRates.operations;
export const crewRateFields = crewRates.fields;

// ─── STATUSES ─────────────────────────────────────────────────────────────────

const statuses = buildReadOnly('status', 'statuses', 'Status');
export const statusOperations = statuses.operations;
export const statusFields = statuses.fields;

// API v1.15.0 split project lifecycle statuses (Inquiry, Concept, Option,
// Confirmed) from warehouse statuses (Confirmed, Prepped, On Location, Returned).
const projectStatuses = buildReadOnly('projectStatus', 'projectstatuses', 'Project Status');
export const projectStatusOperations = projectStatuses.operations;
export const projectStatusFields = projectStatuses.fields;

const warehouseStatuses = buildReadOnly('warehouseStatus', 'warehousestatuses', 'Warehouse Status');
export const warehouseStatusOperations = warehouseStatuses.operations;
export const warehouseStatusFields = warehouseStatuses.fields;

// ─── PROJECT TEMPLATES (API v1.17.0) ──────────────────────────────────────────

const projectTemplates = buildReadOnly('projectTemplate', 'projecttemplates', 'Project Template');
export const projectTemplateOperations = projectTemplates.operations;
export const projectTemplateFields = projectTemplates.fields;

// ─── STOCK & LOCATIONS ────────────────────────────────────────────────────────

const stockLocations = buildReadOnly('stockLocation', 'stocklocations', 'Stock Location');
export const stockLocationOperations = stockLocations.operations;
export const stockLocationFields = stockLocations.fields;

// ─── SUB-RENTALS ─────────────────────────────────────────────────────────────

const subRentals = buildReadOnly('subRental', 'subrentals', 'Sub Rental');
export const subRentalOperations = subRentals.operations;
export const subRentalFields = subRentals.fields;

const subRentalEquipment = buildReadOnly('subRentalEquipment', 'subrentalequipment', 'Sub Rental Equipment', [
	{
		displayName: 'Sub Rental Group (Path)',
		name: 'subrentalequipmentgroup',
		type: 'string',
		default: '',
		placeholder: '/subrentalequipmentgroup/42',
		description: 'Filter by sub rental equipment group resource path',
		routing: { request: { qs: { subrental_group: '={{ $value }}' } } },
	},
]);
export const subRentalEquipmentOperations = subRentalEquipment.operations;
export const subRentalEquipmentFields = subRentalEquipment.fields;

const subRentalEquipmentGroup = buildReadOnly('subRentalEquipmentGroup', 'subrentalequipmentgroup', 'Sub Rental Equipment Group', [
	{
		displayName: 'Sub Rental (Path)',
		name: 'subrental',
		type: 'string',
		default: '',
		placeholder: '/subrentals/42',
		description: 'Filter by sub rental resource path',
		routing: { request: { qs: { subrental: '={{ $value }}' } } },
	},
]);
export const subRentalEquipmentGroupOperations = subRentalEquipmentGroup.operations;
export const subRentalEquipmentGroupFields = subRentalEquipmentGroup.fields;

// ─── CREW EXTENDED ────────────────────────────────────────────────────────────

const invitations = buildReadOnly('invitation', 'invitations', 'Invitation');
export const invitationOperations = invitations.operations;
export const invitationFields = invitations.fields;

const timeRegistrationActivities = buildReadOnly('timeRegistrationActivity', 'timeregistrationactivities', 'Time Registration Activity');
export const timeRegistrationActivityOperations = timeRegistrationActivities.operations;
export const timeRegistrationActivityFields = timeRegistrationActivities.fields;

const leavetypes = buildReadOnly('leaveType', 'leavetypes', 'Leave Type');
export const leaveTypeOperations = leavetypes.operations;
export const leaveTypeFields = leavetypes.fields;

// ─── CONTRACTS ───────────────────────────────────────────────────────────────

const contracts = buildReadOnly('contract', 'contracts', 'Contract');
export const contractOperations = contracts.operations;
export const contractFields = contracts.fields;

// ─── API v1.22.0 ─────────────────────────────────────────────────────────────

const taxSchemas = buildReadOnly('taxSchema', 'taxschemas', 'Tax Schema');
export const taxSchemaOperations = taxSchemas.operations;
export const taxSchemaFields = taxSchemas.fields;

const defaultFunctions = buildReadOnly('defaultFunction', 'defaultfunctions', 'Default Function');
export const defaultFunctionOperations = defaultFunctions.operations;
export const defaultFunctionFields = defaultFunctions.fields;

const projectTimes = buildReadOnly('projectTime', 'projecttimes', 'Project Time');
withProjectCreate(projectTimes, 'projectTime', 'projecttimes', 'project time', [
	{
		displayName: 'Start',
		name: 'start',
		type: 'dateTime',
		required: true,
		displayOptions: { show: { resource: ['projectTime'], operation: ['create'] } },
		default: '',
		description: 'Start of the project time. Rentman requires a start and an end.',
		routing: { request: { body: { start: '={{ $value }}' } } },
	},
	{
		displayName: 'End',
		name: 'end',
		type: 'dateTime',
		required: true,
		displayOptions: { show: { resource: ['projectTime'], operation: ['create'] } },
		default: '',
		description: 'End of the project time',
		routing: { request: { body: { end: '={{ $value }}' } } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['projectTime'], operation: ['create'] } },
		default: {},
		options: [
			{
				displayName: 'External Documents',
				name: 'external_documents',
				type: 'boolean',
				default: false,
				description: 'Whether the time is shown on external documents. Rentman shows it when this is not set.',
				routing: { request: { body: { external_documents: '={{ $value }}' } } },
			},
			{
				displayName: 'Internal Documents',
				name: 'internal_documents',
				type: 'boolean',
				default: false,
				description: 'Whether the time is shown on internal documents. Rentman shows it when this is not set.',
				routing: { request: { body: { internal_documents: '={{ $value }}' } } },
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				routing: { request: { body: { name: '={{ $value }}' } } },
			},
			{
				displayName: 'Subproject (Path)',
				name: 'subproject',
				type: 'string',
				default: '',
				placeholder: '/subprojects/1',
				description: 'ID or path of the subproject the time belongs to; without it the time belongs to the project',
				routing: { request: { body: { subproject: toPath('subprojects', 'undefined') } } },
			},
		],
	},
]);
withOperations(
	projectTimes,
	'projectTime',
	[
		{
			name: 'Delete',
			value: 'delete',
			action: 'Delete a project time',
			description: 'Delete a project time by ID. Get Connected Items tells whether it can be deleted.',
			routing: { request: { method: 'DELETE' }, output: deletedOutput },
		},
		{
			name: 'Get Connected Items',
			value: 'getConnectedItems',
			action: 'Get the items that follow a project time',
			description: 'List the function groups, functions, tasks and planned equipment that take their schedule from a project time, and whether it can be deleted',
			routing: { request: { method: 'GET', url: `=/projecttimes/${idSegment('projecttimes', 'projectTimeId')}/:getConnectedItems` }, output: dataOutput },
		},
	],
	[moduleIdField('projectTimeId', 'Project Time', 'projecttimes', 'projectTime', ['getConnectedItems'])],
	['delete'],
);
export const projectTimeOperations = projectTimes.operations;
export const projectTimeFields = projectTimes.fields;

const receivedNoteBodyFields: INodeProperties[] = [
	{
		displayName: 'Handled',
		name: 'handled',
		type: 'boolean',
		default: false,
		description: 'Whether the note is handled. Rentman records the current time and the API user as handled time and handler (a date sent to it is ignored); false marks the note as not handled.',
		routing: { request: { body: { handled: '={{ $value ? $now.toISO() : null }}' } } },
	},
	{
		displayName: 'Note',
		name: 'note',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		routing: { request: { body: { note: '={{ $value }}' } } },
	},
];
const receivedNotes = buildReadOnly('receivedNote', 'receivednotes', 'Received Note');
withOperations(
	receivedNotes,
	'receivedNote',
	[
		{
			name: 'Create',
			value: 'create',
			action: 'Create a received note',
			description: 'Create a received note',
			routing: { request: { method: 'POST', url: '/receivednotes' }, output: dataOutput },
		},
		{
			name: 'Update',
			value: 'update',
			action: 'Update a received note',
			description: 'Update a received note',
			routing: { request: { method: 'PUT' }, output: dataOutput },
		},
	],
	[
		{
			displayName: 'Additional Fields',
			name: 'additionalFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['receivedNote'], operation: ['create'] } },
			default: {},
			options: receivedNoteBodyFields,
		},
		{
			displayName: 'Update Fields',
			name: 'updateFields',
			type: 'collection',
			placeholder: 'Add Field',
			displayOptions: { show: { resource: ['receivedNote'], operation: ['update'] } },
			default: {},
			options: receivedNoteBodyFields,
		},
	],
	['update'],
);
export const receivedNoteOperations = receivedNotes.operations;
export const receivedNoteFields = receivedNotes.fields;
