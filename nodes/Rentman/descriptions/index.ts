// ─── SHARED HELPERS ───────────────────────────────────────────────────────────
export { expandField, withWriteHooks } from './shared';
export { withParentListings } from './ParentListing';

// ─── EXISTING RESOURCES ───────────────────────────────────────────────────────
export { appointmentOperations, appointmentFields } from './AppointmentDescription';
export { contactOperations, contactFields } from './ContactDescription';
export { crewOperations, crewFields } from './CrewDescription';
export { equipmentOperations, equipmentFields } from './EquipmentDescription';
export { invoiceOperations, invoiceFields } from './InvoiceDescription';
export { projectOperations, projectFields } from './ProjectDescription';
export { quoteOperations, quoteFields } from './QuoteDescription';
export { stockMovementOperations, stockMovementFields } from './StockMovementDescription';
export { subprojectOperations, subprojectFields } from './SubprojectDescription';
export { timeRegistrationOperations, timeRegistrationFields } from './TimeRegistrationDescription';
export { workspaceOperations, workspaceFields } from './WorkspaceDescription';

// ─── NEW: CONTACTS ────────────────────────────────────────────────────────────
export { contactPersonOperations, contactPersonFields } from './ContactPersonDescription';

// ─── NEW: CREW & SCHEDULING ───────────────────────────────────────────────────
export { appointmentCrewOperations, appointmentCrewFields } from './AppointmentCrewDescription';
export { crewAvailabilityOperations, crewAvailabilityFields } from './CrewAvailabilityDescription';
export {
	leaveMutationOperations, leaveMutationFields,
	leaveRequestOperations, leaveRequestFields,
} from './LeaveDescription';

// ─── NEW: PROJECTS & REQUESTS ─────────────────────────────────────────────────
export {
	projectRequestOperations, projectRequestFields,
	projectRequestEquipmentOperations, projectRequestEquipmentFields,
} from './ProjectRequestDescription';

// ─── NEW: FINANCIAL ───────────────────────────────────────────────────────────
export { costOperations, costFields } from './CostDescription';
export { paymentOperations, paymentFields } from './PaymentDescription';
export { invoiceLineOperations, invoiceLineFields } from './InvoiceLineDescription';

// ─── NEW: EQUIPMENT EXTENDED ──────────────────────────────────────────────────
export {
	accessoryOperations, accessoryFields,
	actualContentOperations, actualContentFields,
	equipmentAssignedSerialOperations, equipmentAssignedSerialFields,
	equipmentSetsContentOperations, equipmentSetsContentFields,
	repairOperations, repairFields,
	serialNumberOperations, serialNumberFields,
} from './EquipmentExtendedDescription';
export { alternativeOperations, alternativeFields } from './AlternativeDescription';
export { supplierOperations, supplierFields } from './SupplierDescription';
export { vehicleOperations, vehicleFields } from './VehicleDescription';

// ─── NEW (v1.12.0): TASKS ─────────────────────────────────────────────────────
export { taskOperations, taskFields } from './TaskDescription';
export {
	taskStatusOperations, taskStatusFields,
	subtaskOperations, subtaskFields,
	taskAssignmentOperations, taskAssignmentFields,
} from './TaskExtendedDescription';

// ─── NEW (v1.12.0): PURCHASE ORDERS & EXTRA INPUT FIELDS ─────────────────────
export {
	purchaseOrderOperations, purchaseOrderFields,
	purchaseOrderCostOperations, purchaseOrderCostFields,
	purchaseOrderGlobalCostOperations, purchaseOrderGlobalCostFields,
	extraInputFieldOperations, extraInputFieldFields,
} from './PurchaseOrderDescription';

// ─── NEW: FILES ───────────────────────────────────────────────────────────────
export {
	fileOperations, fileFields,
	fileFolderOperations, fileFolderFields,
	folderOperations, folderFields,
} from './FileDescription';

// ─── NEW: LOOKUP / READ-ONLY ──────────────────────────────────────────────────
export {
	// Project sub-resources
	projectCrewOperations, projectCrewFields,
	projectEquipmentOperations, projectEquipmentFields,
	projectEquipmentGroupOperations, projectEquipmentGroupFields,
	projectFunctionGroupOperations, projectFunctionGroupFields,
	projectFunctionOperations, projectFunctionFields,
	projectTypeOperations, projectTypeFields,
	projectVehicleOperations, projectVehicleFields,
	// Rates & pricing
	factorGroupOperations, factorGroupFields,
	factorOperations, factorFields,
	rateOperations, rateFields,
	rateFactorOperations, rateFactorFields,
	taxClassOperations, taxClassFields,
	ledgerCodeOperations, ledgerCodeFields,
	crewRateOperations, crewRateFields,
	// Status
	statusOperations, statusFields,
	projectStatusOperations, projectStatusFields,
	warehouseStatusOperations, warehouseStatusFields,
	// Project templates
	projectTemplateOperations, projectTemplateFields,
	// Stock & locations
	stockLocationOperations, stockLocationFields,
	// Sub-rentals
	subRentalOperations, subRentalFields,
	subRentalEquipmentOperations, subRentalEquipmentFields,
	subRentalEquipmentGroupOperations, subRentalEquipmentGroupFields,
	// Crew extended
	invitationOperations, invitationFields,
	timeRegistrationActivityOperations, timeRegistrationActivityFields,
	leaveTypeOperations, leaveTypeFields,
	// Contracts
	contractOperations, contractFields,
	// API v1.22.0
	defaultFunctionOperations, defaultFunctionFields,
	projectTimeOperations, projectTimeFields,
	receivedNoteOperations, receivedNoteFields,
	taxSchemaOperations, taxSchemaFields,
} from './LookupDescription';
