import type { INodeProperties } from 'n8n-workflow';
import { periodFields } from './LookupDescription';
import { customQueryParamsField, idSegment, rentmanPagination, sortByDisplayName, toId, toPath } from './shared';

/** Project ID of the Set and Update operations as a URL segment: an ID (42) or a path (/projects/42). */
const PROJECT_ID = idSegment('projects', 'projectId');

export const projectOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['project'],
			},
		},
		options: [
			{
				name: 'Add Function From Default',
				value: 'addFunctionFromDefault',
				action: 'Add a function from a default function',
				description: 'Add a crew or transport function to a project from a default function, with its fields, custom fields and tags (API v1.22.0)',
				routing: { request: { method: 'POST', url: `=/projects/${PROJECT_ID}/:addFunctionFromDefault` }, output: { postReceive: [{ type: 'rootProperty', properties: { property: 'data' } }] } },
			},
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel a project',
				description: 'Cancel a project: set the default cancelled status on all its subprojects, with optional clean-up (API v1.22.0)',
				routing: { request: { method: 'POST', url: `=/projects/${PROJECT_ID}/:cancel` }, output: { postReceive: [{ type: 'rootProperty', properties: { property: 'data' } }] } },
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create a project',
				description: 'Create a new project',
				routing: {
					request: {
						method: 'POST',
						url: '/projects',
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Create From Template',
				value: 'createFromTemplate',
				action: 'Create a project from a template',
				description: 'Create a new project based on a project template (API v1.18.0)',
				routing: {
					request: {
						method: 'POST',
						url: '/projects/:createFromTemplate',
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a project',
				description: 'Get a single project by ID',
				routing: {
					request: {
						method: 'GET',
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many projects',
				description: 'Get a list of projects',
				routing: {
					request: {
						method: 'GET',
						url: '/projects',
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Reserve Equipment',
				value: 'reserveEquipment',
				action: 'Reserve the planned equipment of a project',
				description: 'Reserve the planned equipment of a project in the warehouse, as Rentman does after saving a project (API v1.22.0). Adding or changing equipment through the API does not reserve it.',
				routing: { request: { method: 'POST', url: `=/projects/${PROJECT_ID}/:reserveEquipment` }, output: { postReceive: [{ type: 'rootProperty', properties: { property: 'data' } }] } },
			},
			{
				name: 'Set Client',
				value: 'setClient',
				action: 'Set the client of a project',
				description: 'Set the client (customer) of an existing project (API v1.19.0)',
				routing: {
					request: {
						method: 'POST',
						url: `=/projects/${PROJECT_ID}/:setClient`,
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Set Location',
				value: 'setLocation',
				action: 'Set the location of a project',
				description: 'Set the location of an existing project (API v1.19.0)',
				routing: {
					request: {
						method: 'POST',
						url: `=/projects/${PROJECT_ID}/:setLocation`,
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Set Status',
				value: 'setStatus',
				action: 'Set the status of a project',
				description: 'Set the status of all subprojects of a project (API v1.22.0)',
				routing: { request: { method: 'POST', url: `=/projects/${PROJECT_ID}/:setStatus` }, output: { postReceive: [{ type: 'rootProperty', properties: { property: 'data' } }] } },
			},
			{
				name: 'Set Type',
				value: 'setType',
				action: 'Set the project type of a project',
				description: 'Set the project type of an existing project (API v1.19.0)',
				routing: {
					request: {
						method: 'POST',
						url: `=/projects/${PROJECT_ID}/:setType`,
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a project',
				description: 'Update an existing project (API v1.20.0)',
				routing: {
					request: {
						method: 'PUT',
						url: `=/projects/${PROJECT_ID}`,
					},
					output: {
						postReceive: [
							{
								type: 'rootProperty',
								properties: { property: 'data' },
							},
						],
					},
				},
			},
		],
		default: 'getAll',
	},
];

/** Project body fields Rentman accepts since API v1.20.0, on Create and Update. */
function projectBodyFields(accountManagerEmpty: 'null' | 'undefined'): INodeProperties[] {
	return [
		{
			displayName: 'Account Manager',
			name: 'account_manager',
			type: 'string',
			default: '',
			placeholder: '/crew/33',
			description: accountManagerEmpty === 'null'
				? 'ID (33) or path (/crew/33) of the crew member. An ID is sent as its path. An empty value, also from an expression, removes the account manager.'
				: 'ID (33) or path (/crew/33) of the crew member. An ID is sent as its path.',
			routing: { request: { body: { account_manager: toPath('crew', accountManagerEmpty) } } },
		},
		{
			displayName: 'Color',
			name: 'color',
			type: 'color',
			default: '',
			description: 'Color of the project in the planner, e.g. #FD435D. Rentman stores it without the #. An empty value is not sent, so a color cannot be removed.',
			routing: { request: { body: { color: '={{ $value || undefined }}' } } },
		},
		{
			displayName: 'Conditions',
			name: 'conditions',
			type: 'string',
			typeOptions: { rows: 4 },
			default: '',
			description: 'Terms and conditions of the project, as HTML',
			routing: { request: { body: { conditions: '={{ $value }}' } } },
		},
		{
			displayName: 'Deposit Status',
			name: 'deposit_status',
			type: 'options',
			options: [
				{ name: 'Deposit Paid', value: 'deposit_paid' },
				{ name: 'Deposit Returned', value: 'deposit_returned' },
				{ name: 'No Deposit Paid', value: 'no_deposit_paid' },
			],
			default: 'no_deposit_paid',
			routing: { request: { body: { deposit_status: '={{ $value }}' } } },
		},
		{
			displayName: 'Refundable Deposit',
			name: 'refundabledeposit',
			type: 'number',
			typeOptions: { minValue: 0, numberPrecision: 2 },
			default: 0,
			description: 'Amount of the refundable deposit',
			routing: { request: { body: { refundabledeposit: '={{ $value }}' } } },
		},
	];
}

/** Body fields Create (as Additional Fields, 26.6.0) and Update share. */
const customField: INodeProperties = {
	displayName: 'Custom Fields',
	name: 'custom',
	type: 'json',
	default: '{}',
	description: 'Custom fields as JSON object, e.g. {"custom_1": "text", "custom_2": 5}. The field names are listed under Extra Input Field.',
	routing: { request: { body: { custom: "={{ typeof $value === 'string' ? JSON.parse($value || '{}') : $value }}" } } },
};
const referenceField: INodeProperties = {
	displayName: 'Custom Reference',
	name: 'reference',
	type: 'string',
	default: '',
	description: 'Custom reference field for the project',
	routing: { request: { body: { reference: '={{ $value }}' } } },
};
const numberField: INodeProperties = {
	displayName: 'Number',
	name: 'number',
	type: 'string',
	default: '',
	description: 'Project number, digits only. Leave empty to let Rentman assign the next number; Rentman also does that for a number with other characters.',
	routing: { request: { body: { number: '={{ $value }}' } } },
};

export const projectFields: INodeProperties[] = [
	// ─── GET / ───────────────────────────────────────────────────────────────
	{
		displayName: 'Project ID',
		name: 'projectId',
		type: 'string',
		required: true,
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['get'],
			},
		},
		default: '',
		description: 'The ID of the project',
		routing: {
			request: {
				url: '=/projects/{{$value}}',
			},
		},
	},
	{
		displayName: 'Project ID',
		name: 'projectId',
		type: 'string',
		required: true,
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['addFunctionFromDefault', 'cancel', 'reserveEquipment', 'setClient', 'setLocation', 'setStatus', 'setType', 'update'],
			},
		},
		default: '',
		description: 'ID (42) or path (/projects/42) of the project, e.g. the path Create From Template answers with',
	},

	// ─── GET ALL ─────────────────────────────────────────────────────────────
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['getAll'],
			},
		},
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		routing: {
			send: {
				paginate: true,
			},
			operations: {
				pagination: rentmanPagination,
			},
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['getAll'],
				returnAll: [false],
			},
		},
		typeOptions: {
			minValue: 1,
		},
		default: 50,
		description: 'Max number of results to return',
		routing: {
			request: {
				qs: {
					limit: '={{ $value }}',
				},
			},
		},
	},
	{
		displayName: 'Offset',
		name: 'offset',
		type: 'number',
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['getAll'],
				returnAll: [false],
			},
		},
		typeOptions: { minValue: 0 },
		default: 0,
		description: 'Number of results to skip for offset-based pagination',
		routing: {
			request: {
				qs: {
					offset: '={{ $value > 0 ? $value : undefined }}',
				},
			},
		},
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['getAll'],
			},
		},
		default: {},
		options: [
			{
			displayName: 'Created After',
			name: 'created_gt',
			type: 'dateTime',
			default: '',
			description: 'Return only records created after this date',
			routing: {
			request: {
			qs: {
			'created[gt]': '={{ $value }}',
			},
			},
			},
			},
			{
			displayName: 'Fields',
			name: 'fields',
			type: 'string',
			default: '',
			placeholder: 'ID,displayname,modified',
			description: 'Comma-separated list of fields to return. Custom fields can be requested as custom_N; together with Expand, dot notation limits an expanded record (e.g. equipment.name). Leave empty for all fields.',
			routing: {
			request: {
			qs: {
			fields: '={{ $value || undefined }}',
			},
			},
			},
			},
			{
			displayName: 'ID Greater Than',
			name: 'id_gt',
			type: 'number',
			default: 0,
			description: 'Return only records with ID greater than this value (useful for incremental sync)',
			routing: {
			request: {
			qs: {
			'id[gt]': '={{ $value > 0 ? $value : undefined }}',
			},
			},
			},
			},
			{
			displayName: 'Modified After',
			name: 'modified_gt',
			type: 'dateTime',
			default: '',
			description: 'Return only records modified after this date',
			routing: {
			request: {
			qs: {
			'modified[gt]': '={{ $value }}',
			},
			},
			},
			},
			{
			displayName: 'Modified Before',
			name: 'modified_lt',
			type: 'dateTime',
			default: '',
			description: 'Return only records modified before this date',
			routing: {
			request: {
			qs: {
			'modified[lt]': '={{ $value }}',
			},
			},
			},
			},
			{
			displayName: 'Name',
			name: 'name',
			type: 'string',
			default: '',
			description: 'Filter by project name',
			routing: {
			request: {
			qs: {
			name: '={{ $value }}',
			},
			},
			},
			},
			{
			displayName: 'Number',
			name: 'number',
			type: 'number',
			default: 0,
			description: 'Filter by project number',
			routing: {
			request: {
			qs: {
			number: '={{ $value }}',
			},
			},
			},
			},
			{
			displayName: 'Sort',
			name: 'sort',
			type: 'string',
			default: '+id',
			placeholder: '+name or -modified',
			description:
			'Sort field with direction prefix: + for ascending, - for descending',
			routing: {
			request: {
			qs: {
			sort: '={{ $value }}',
			},
			},
			},
			},
		],
	},

	// ─── CREATE ───────────────────────────────────────────────────────────────
	{
		displayName: 'Project Name',
		name: 'name',
		type: 'string',
		required: true,
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['create'],
			},
		},
		default: '',
		description: 'Name of the new project',
		routing: {
			request: {
				body: {
					name: '={{ $value }}',
				},
			},
		},
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['create'],
			},
		},
		default: {},
		description: 'Customer, location, project type and status are not set here: use Set Client, Set Location and Set Type, or Rentman itself',
		options: sortByDisplayName([customField, referenceField, numberField, ...projectBodyFields('undefined')]),
	},

	// ─── UPDATE (API v1.20.0) ────────────────────────────────────────────────
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: { show: { resource: ['project'], operation: ['update'] } },
		default: {},
		description: 'Only the fields added here are changed. Customer, location and project type are changed with Set Client, Set Location and Set Type.',
		options: sortByDisplayName([
			customField,
			referenceField,
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Name of the project',
				routing: { request: { body: { name: '={{ $value }}' } } },
			},
			{ ...numberField, description: 'Project number, digits only. Anything else is stopped: Rentman would give the project the next free number.' },
			...projectBodyFields('null'),
		]),
	},

	// ─── CREATE FROM TEMPLATE (API v1.18.0) ──────────────────────────────────
	{
		displayName: 'Project Template',
		name: 'template',
		type: 'string',
		required: true,
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['createFromTemplate'],
			},
		},
		default: '',
		placeholder: '/projecttemplates/13',
		description: 'ID (13) or path (/projecttemplates/13) of the project template. Templates are listed under Project Template → Get Many. A path is sent as its ID: Rentman answers HTTP 400 to a path here.',
		routing: {
			request: {
				body: {
					template: toId('projecttemplates'),
				},
			},
		},
	},
	{
		displayName: 'Start Date',
		name: 'start_date',
		type: 'dateTime',
		required: true,
		displayOptions: {
			show: {
				resource: ['project'],
				operation: ['createFromTemplate'],
			},
		},
		default: '',
		description: 'First date of the new project. Only the date counts, as written (a value without a date-time format is read in the workflow timezone); the template sets the times. Rentman answers with the path of the new project, e.g. {"path": "/projects/42"}.',
		routing: {
			request: {
				body: {
					start_date: '={{ $value }}',
				},
			},
		},
	},

	// ─── SET CLIENT / LOCATION / TYPE (API v1.19.0) ──────────────────────────
	{
		displayName: 'Client',
		name: 'client',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['project'], operation: ['setClient'] } },
		default: '',
		placeholder: '/contacts/12',
		description: 'ID (12) or path (/contacts/12) of the contact to set as client. A path is sent as its ID: Rentman answers HTTP 400 to a path here.',
		routing: { request: { body: { client: toId('contacts') } } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['project'], operation: ['setClient'] } },
		default: {},
		options: [
			{
				displayName: 'Contact Person',
				name: 'contact_person',
				type: 'string',
				default: '',
				placeholder: '/contactpersons/7',
				description: 'ID or path of the contact person. Must belong to the client.',
				routing: { request: { body: { contact_person: toId('contactpersons', true) } } },
			},
			{
				displayName: 'Copy Data',
				name: 'copy_data',
				type: 'boolean',
				default: false,
				description: "Whether to copy the client's tax schema, invoice moment, discounts and insurance percentage onto the project",
				routing: { request: { body: { copy_data: '={{ $value }}' } } },
			},
		],
	},
	{
		displayName: 'Location',
		name: 'location',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['project'], operation: ['setLocation'] } },
		default: '',
		placeholder: '/contacts/12',
		description: 'ID (12) or path (/contacts/12) of the contact to set as location. A path is sent as its ID: Rentman answers HTTP 400 to a path here.',
		routing: { request: { body: { location: toId('contacts') } } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['project'], operation: ['setLocation'] } },
		default: {},
		options: [
			{
				displayName: 'Apply Distances',
				name: 'apply_distances',
				type: 'boolean',
				default: false,
				description: 'Whether to re-derive the crew travel time and distance from the location',
				routing: { request: { body: { apply_distances: '={{ $value }}' } } },
			},
			{
				displayName: 'Contact Person',
				name: 'contact_person',
				type: 'string',
				default: '',
				placeholder: '/contactpersons/7',
				description: "ID or path of the contact person. Must belong to the location. Without it Rentman uses the location's default contact person.",
				routing: { request: { body: { contact_person: toId('contactpersons', true) } } },
			},
			{
				displayName: 'Copy Data',
				name: 'copy_data',
				type: 'boolean',
				default: false,
				description: "Whether to copy the location's tax schema onto the project",
				routing: { request: { body: { copy_data: '={{ $value }}' } } },
			},
		],
	},
	{
		displayName: 'Project Type',
		name: 'type',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['project'], operation: ['setType'] } },
		default: '',
		placeholder: '/projecttypes/3',
		description: 'ID (3) or path (/projecttypes/3) of the project type. Types are listed under Project Type → Get Many. A path is sent as its ID: Rentman answers HTTP 400 to a path here.',
		routing: { request: { body: { type: toId('projecttypes') } } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['project'], operation: ['setType'] } },
		default: {},
		options: [
			{
				displayName: 'Copy Terms and Conditions',
				name: 'copy_terms_and_conditions',
				type: 'boolean',
				default: false,
				description: "Whether to replace the project's terms and conditions with the type's default ones",
				routing: { request: { body: { copy_terms_and_conditions: '={{ $value }}' } } },
			},
		],
	},
	{
		displayName: 'Status',
		name: 'status',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['project'], operation: ['setStatus'] } },
		default: '',
		placeholder: '/statuses/3',
		description: 'ID (3) or path (/statuses/3) of the status to set on every subproject of the project. Statuses are listed under Status → Get Many. A path is sent as its ID.',
		routing: { request: { body: { status: toId('(?:statuses|projectstatuses)') } } },
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['project'], operation: ['cancel'] } },
		default: {},
		description: 'Without options Rentman only sets the cancelled status and cleans up nothing',
		options: [
			{
				displayName: 'Cancel Subrents',
				name: 'cancel_subrents',
				type: 'boolean',
				default: false,
				description: 'Whether to set every subrent connected to the project to cancelled',
				routing: { request: { body: { cancel_subrents: '={{ $value }}' } } },
			},
			{
				displayName: 'Complete Open Tasks',
				name: 'complete_open_tasks',
				type: 'boolean',
				default: false,
				description: 'Whether to complete the open tasks of the project once every subproject of the project is cancelled (ignored otherwise)',
				routing: { request: { body: { complete_open_tasks: '={{ $value }}' } } },
			},
			{
				displayName: 'Notification Text',
				name: 'notification_text',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				description: 'Extra text for the email to the crew members (with Notify Crew Members)',
				routing: { request: { body: { notification_text: '={{ $value || undefined }}' } } },
			},
			{
				displayName: 'Notify Crew Members',
				name: 'notify_crew_members',
				type: 'boolean',
				default: false,
				description: 'Whether to email the removed crew members their changed schedule. Only together with Remove Planned Crew.',
				routing: { request: { body: { notify_crew_members: '={{ $value }}' } } },
			},
			{
				displayName: 'Remove Planned Crew',
				name: 'remove_planned_crew',
				type: 'boolean',
				default: false,
				description: "Whether to delete the crew and transport planning of the project's functions",
				routing: { request: { body: { remove_planned_crew: '={{ $value }}' } } },
			},
			{
				displayName: 'Withdraw Invitations',
				name: 'withdraw_invitations',
				type: 'boolean',
				default: false,
				description: "Whether to expire the open invitations of the project's functions and delete the ones not sent yet",
				routing: { request: { body: { withdraw_invitations: '={{ $value }}' } } },
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['project'], operation: ['reserveEquipment'] } },
		default: {},
		options: [
			{
				displayName: 'Include Options',
				name: 'include_options',
				type: 'boolean',
				default: false,
				description: 'Whether to also reserve the equipment of subprojects whose status is an option',
				routing: { request: { body: { include_options: '={{ $value }}' } } },
			},
		],
	},
	// ─── ADD FUNCTION FROM DEFAULT (API v1.22.0) ─────────────────────────────
	{
		displayName: 'Subproject',
		name: 'subproject',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['project'], operation: ['addFunctionFromDefault'] } },
		default: '',
		placeholder: '/subprojects/5',
		description: 'ID (5) or path (/subprojects/5) of the subproject the function is added to. A path is sent as its ID.',
		routing: { request: { body: { subproject: toId('subprojects') } } },
	},
	{
		displayName: 'Default Function',
		name: 'defaultFunction',
		type: 'string',
		required: true,
		displayOptions: { show: { resource: ['project'], operation: ['addFunctionFromDefault'] } },
		default: '',
		placeholder: '/defaultfunctions/2',
		description: 'ID (2) or path (/defaultfunctions/2) of a crew or transport default function, listed under Default Function → Get Many. A path is sent as its ID.',
		routing: { request: { body: { defaultfunction: toId('defaultfunctions') } } },
	},
	...periodFields('project', 'addFunctionFromDefault', 'usageperiod', 'Usage Period', {
		displayName: 'Usage Period From',
		name: 'usagePeriodFrom',
		type: 'options',
		displayOptions: { show: { resource: ['project'], operation: ['addFunctionFromDefault'] } },
		options: [
			{ name: 'Default', value: 'none', description: "Rentman's default times (a function in a group starts with the group's times)" },
			{ name: 'Project Time', value: 'projectTime', description: 'Follow the start and end of a project time' },
			{ name: 'Start and End', value: 'dates', description: 'Set a start and an end' },
		],
		default: 'none',
		description: 'Where the usage period (the time that is worked and charged) comes from. Not together with Project Function Group: change the times afterwards with Project Function → Change Times.',
	}),
	...periodFields('project', 'addFunctionFromDefault', 'planningperiod', 'Plan Period', {
		displayName: 'Plan Period From',
		name: 'planningPeriodFrom',
		type: 'options',
		displayOptions: { show: { resource: ['project'], operation: ['addFunctionFromDefault'], usagePeriodFrom: ['dates', 'projectTime'] } },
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
		displayOptions: { show: { resource: ['project'], operation: ['addFunctionFromDefault'] } },
		default: {},
		options: [
			{
				displayName: 'Project Function Group',
				name: 'projectfunctiongroup',
				type: 'string',
				default: '',
				placeholder: '/projectfunctiongroups/4',
				description: 'ID or path of the function group (of the subproject) to place the function in. Without one the function is placed directly in the subproject.',
				routing: { request: { body: { projectfunctiongroup: toId('projectfunctiongroups', true) } } },
			},
			{
				displayName: 'Quantity',
				name: 'quantity',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				description: 'Quantity of the function, at least 1',
				routing: { request: { body: { quantity: '={{ $value }}' } } },
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		displayOptions: { show: { resource: ['project'], operation: ['createFromTemplate'] } },
		default: {},
		options: [
			{
				displayName: 'Account Manager',
				name: 'account_manager',
				type: 'string',
				default: '',
				placeholder: '/crew/33',
				description: 'ID (33) or path (/crew/33) of the crew member who becomes account manager; their role must allow editing projects. Without it the project has no account manager (API v1.22.0). A path is sent as its ID.',
				routing: { request: { body: { account_manager: toId('crew', true) } } },
			},
		],
	},
	customQueryParamsField('project'),
];
