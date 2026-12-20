/**
 * Site registers: orders and deliveries, inventory, visits, audits, defects, action plans and meeting minutes.
 *
 * One definition per register drives everything: the database table (see db/migrations/044_site_registers.sql, generated from
 * this file by scripts/generateSiteRegistersSql.ts), the server column map, the entity registry, the add/edit/view form and the
 * table. Registers live inside the pages they belong to (see HOST_GROUPS) and are also gathered on each Property profile.
 *
 * Plain TypeScript with no imports so the server and the browser can both use it.
 */

export type RegFieldType = 'text' | 'textarea' | 'date' | 'number' | 'select' | 'files' | 'images';

export interface RegField {
  key: string;
  label: string;
  type: RegFieldType;
  options?: string[];
  required?: boolean;
  /** Shown as a table column (default: every field except long text and files). */
  inTable?: boolean;
  helperText?: string;
  /** Form grouping heading. */
  section?: string;
}

export interface Register {
  /** Database table AND API entity name. */
  key: string;
  title: string;
  /** The page whose permission governs this register. */
  hostPage: string;
  /** Used for sorting, the date-range filter and "overdue" style logic. */
  dateKey: string;
  /** Field shown as a coloured status badge, and offered as a filter. */
  statusKey?: string;
  /** Names the thing being added, e.g. "Milk delivery". */
  noun: string;
  description: string;
  fields: RegField[];
  /** Rule that blocks a save: return a message, or null when the record is fine. */
  ruleKey?: 'defectClosure' | 'actionPlanCompletion' | 'receivedNeedsDate';
}

const f = (key: string, label: string, type: RegFieldType, extra: Partial<RegField> = {}): RegField => ({ key, label, type, ...extra });
const text = (key: string, label: string, extra: Partial<RegField> = {}) => f(key, label, 'text', extra);
const area = (key: string, label: string, extra: Partial<RegField> = {}) => f(key, label, 'textarea', { inTable: false, ...extra });
const date = (key: string, label: string, extra: Partial<RegField> = {}) => f(key, label, 'date', extra);
const num = (key: string, label: string, extra: Partial<RegField> = {}) => f(key, label, 'number', extra);
const sel = (key: string, label: string, options: string[], extra: Partial<RegField> = {}) => f(key, label, 'select', { options, ...extra });
const files = (key: string, label: string, extra: Partial<RegField> = {}) => f(key, label, 'files', { inTable: false, ...extra });
const images = (key: string, label: string, extra: Partial<RegField> = {}) => f(key, label, 'images', { inTable: false, ...extra });

export const RECEIVED_OPTIONS = ['Received', 'Not Received'];

// ---------------------------------------------------------------------------------------------------------------------
// 1. Orders & inventory
// ---------------------------------------------------------------------------------------------------------------------
/** Which kind of delivery was taken in; one column on every order / inventory register. */
export const DELIVERY_INTAKE_OPTIONS = ['Food', 'Milk', 'Water', 'Dry Stock (Booker)', 'Dry Stock (Amazon)', 'Cutlery', 'Bedding'];
const intake = () => sel('deliveryIntake', 'Delivery intake', DELIVERY_INTAKE_OPTIONS, { helperText: 'What was taken in on this delivery.' });
const received = () => sel('receivedStatus', 'Received or not received', RECEIVED_OPTIONS, { required: true });

const ORDERS: Register[] = [
  {
    key: 'order_booker', title: 'Booker Orders', hostPage: 'food', dateKey: 'orderedDate', statusKey: 'receivedStatus', noun: 'Booker order',
    description: 'Booker orders: the ordered list, the requested delivery date and the delivery note once received.', ruleKey: 'receivedNeedsDate',
    fields: [
      intake(),
      date('orderedDate', 'Ordered date', { required: true }), date('requestedDeliveryDate', 'Requested delivery date'),
      received(), date('receivedDate', 'Received date'),
      files('orderedList', 'Ordered list'), files('deliveryNote', 'Delivery note')
    ]
  },
  {
    key: 'order_milk', title: 'Milk Delivery', hostPage: 'food', dateKey: 'orderedDate', statusKey: 'receivedStatus', noun: 'Milk delivery',
    description: 'Milk and bread deliveries with ordered and received quantities.', ruleKey: 'receivedNeedsDate',
    fields: [
      intake(),
      date('orderedDate', 'Ordered date', { required: true }), text('supplierName', 'Supplier name'),
      sel('item', 'Item', ['Brown bread', 'White bread', 'Whole milk', 'Semi-skimmed milk'], { required: true }),
      num('orderedQuantity', 'Ordered quantity', { required: true }), num('receivedQuantity', 'Received quantity'),
      date('requestedDeliveryDate', 'Requested delivery date'), date('receivedDate', 'Date received'),
      received(), files('deliveryNote', 'Delivery note')
    ]
  },
  {
    key: 'order_water', title: 'Water Delivery', hostPage: 'food', dateKey: 'requestDate', noun: 'Water delivery',
    description: 'Water deliveries: bottles ordered and received, and empty bottles returned.',
    fields: [
      intake(),
      date('requestDate', 'Date of request', { required: true }), date('receivedDate', 'Date received'),
      text('supplierName', 'Supplier name'), num('quantityOrdered', 'Quantity ordered', { required: true }),
      num('quantityReceived', 'Quantity received'), num('emptyBottlesReturned', 'Empty bottles returned')
    ]
  },
  {
    key: 'order_fruit_snacks', title: 'Fruits & Snacks', hostPage: 'food', dateKey: 'requestDate', statusKey: 'receivedStatus', noun: 'Fruit / snack order',
    description: 'Fruit and snack requests with quantities requested and received.', ruleKey: 'receivedNeedsDate',
    fields: [
      intake(),
      date('requestDate', 'Date of request', { required: true }), date('requestedDeliveryDate', 'Requested delivery date'),
      sel('itemName', 'Item name', ['Oranges', 'Apples', 'Pears', 'Bananas', 'Cakes', 'Olives', 'Yogurts', 'Ayran drinks'], { required: true }),
      num('quantityRequested', 'Quantity requested', { required: true }), num('quantityReceived', 'Quantity received'),
      date('receivedDate', 'Date received'), received()
    ]
  },
  {
    key: 'inventory_bedding', title: 'Bedding Inventory', hostPage: 'laundry', dateKey: 'requestDate', statusKey: 'receivedStatus', noun: 'Bedding request',
    description: 'Bedding requested for the property and what has arrived.', ruleKey: 'receivedNeedsDate',
    fields: [
      intake(),
      date('requestDate', 'Date of request', { required: true }), date('requestedDeliveryDate', 'Requested delivery date'),
      text('itemName', 'Item name', { required: true }), num('quantityOrdered', 'Quantity ordered', { required: true }),
      num('quantityReceived', 'Quantity received'), date('receivedDate', 'Date of receiving'), received()
    ]
  },
  {
    key: 'order_amazon', title: 'Amazon Orders', hostPage: 'financeDeliveryNotes', dateKey: 'requestDate', statusKey: 'receivedStatus', noun: 'Amazon order',
    description: 'Amazon orders for the property and their delivery.', ruleKey: 'receivedNeedsDate',
    fields: [
      intake(),
      date('requestDate', 'Date of request', { required: true }), date('requestedDeliveryDate', 'Requested delivery date'),
      text('itemName', 'Item name', { required: true }), num('quantityOrdered', 'Quantity ordered', { required: true }),
      num('quantityReceived', 'Quantity received'), date('receivedDate', 'Date of receiving'), received()
    ]
  },
  {
    key: 'inventory_cutlery', title: 'Cutlery Inventory', hostPage: 'food', dateKey: 'requestDate', statusKey: 'receivedStatus', noun: 'Cutlery request',
    description: 'Cutlery requested for the property and what has arrived.', ruleKey: 'receivedNeedsDate',
    fields: [
      intake(),
      date('requestDate', 'Date of request', { required: true }), date('requestedDeliveryDate', 'Requested delivery date'),
      text('itemName', 'Item name', { required: true }), num('quantityOrdered', 'Quantity ordered', { required: true }),
      num('quantityReceived', 'Quantity received'), date('receivedDate', 'Date of receiving'), received()
    ]
  }
];

// ---------------------------------------------------------------------------------------------------------------------
// 2. Visits, audits & inspections
// ---------------------------------------------------------------------------------------------------------------------
const visitDate = () => date('visitDate', 'Date of visit', { required: true });
const purpose = () => area('purpose', 'Purpose of visit', { required: true, inTable: true });
const visitor = () => text('visitorName', 'Name of visitor', { required: true });
const visiting = () => text('visitingPersonName', "Visiting person's name", { required: true });
const room = () => text('roomNumber', 'Room number');
const cad = () => text('cadReference', 'CAD reference');
const visitingSu = () => text('visitingSuName', 'Visiting SU name', { required: true });

const VISITS: Register[] = [
  { key: 'visit_nhs', title: 'NHS', hostPage: 'compliance', dateKey: 'visitDate', noun: 'NHS visit', description: 'NHS visits to the property.',
    fields: [visitDate(), visitor(), visiting(), room(), purpose()] },
  { key: 'visit_police', title: 'Police', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Police visit', description: 'Police visits, with the CAD reference.',
    fields: [visitDate(), visiting(), room(), visitingSu(), cad(), purpose()] },
  { key: 'visit_ambulance', title: 'Ambulance', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Ambulance visit', description: 'Ambulance call-outs, with the CAD reference.',
    fields: [visitDate(), visitingSu(), room(), cad(), purpose()] },
  { key: 'visit_social_worker', title: 'Social Worker', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Social worker visit', description: 'Social worker visits.',
    fields: [visitDate(), visitor(), visiting(), room(), purpose()] },
  { key: 'visit_contractors', title: 'Contractors', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Contractor visit', description: 'Contractor visits.',
    fields: [visitDate(), text('companyName', 'Company name', { required: true }), purpose()] },
  { key: 'visit_routine_service', title: 'Routine Service Visit', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Routine service visit', description: 'Planned routine service visits.',
    fields: [visitDate(), text('companyName', 'Company name', { required: true }), purpose()] },
  { key: 'visit_occupational_therapist', title: 'Occupational Therapist', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Occupational therapist visit', description: 'Occupational therapist visits.',
    fields: [visitDate(), text('visitorName', 'Visitor name', { required: true }), visiting(), room(), purpose()] },
  { key: 'visit_other', title: 'Other', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Visit', description: 'Any other visit.',
    fields: [visitDate(), text('visitorName', 'Visitor name', { required: true }), text('organisation', 'Organisation'), purpose()] }
];

const CRH_CATEGORIES = ['Electrical', 'Plumbing', 'Heating / Hot water', 'Fire safety', 'Fixtures & fittings', 'Decoration', 'Security', 'Other'];
const VISIT_TYPES = ['Assurance Audit', 'Inspection', 'BAU Audit'];

const AUDITS: Register[] = [
  { key: 'crh_visits', title: 'CRH Visits', hostPage: 'compliance', dateKey: 'visitDate', statusKey: 'visitType', noun: 'CRH visit', description: 'CRH visits and audits, with their reports.',
    fields: [visitDate(), text('name', 'Name', { required: true }), text('company', 'Company'), purpose(), sel('visitType', 'Visit type', VISIT_TYPES, { required: true }), files('reports', 'Reports')] },
  { key: 'ukvi_audits', title: 'UKVI Audit / Inspection', hostPage: 'compliance', dateKey: 'visitDate', noun: 'UKVI audit', description: 'UKVI audits and inspections with the report, recommendations and action plan.',
    fields: [visitDate(), text('name', 'Name', { required: true }), purpose(), files('inspectionReport', 'Inspection report'),
      area('recommendations', 'Suggestions and Recommendations'), files('actionPlans', 'Action plans')] },
  { key: 'council_audits', title: 'Council Audit', hostPage: 'compliance', dateKey: 'visitDate', noun: 'Council audit', description: 'Council audits with the report, recommendations and action plan.',
    fields: [visitDate(), text('name', 'Name', { required: true }), purpose(), files('report', 'Report'),
      area('recommendations', 'Suggestions and Recommendations'), files('actionPlans', 'Action plans')] },
  { key: 'site_activities', title: 'Site Activities', hostPage: 'compliance', dateKey: 'dateHeld', noun: 'Activity', description: 'Activities held at the site, with the report and pictures.',
    fields: [date('dateHeld', 'Date held', { required: true }), text('activityName', 'Activity name', { required: true }),
      files('activityReports', 'Site activities report (PDF)', { helperText: 'PDF documents. You can add more than one.' }),
      images('activityPictures', 'Activity pictures')] }
];

const OTHER_VCS: Register = {
  key: 'other_vcs_visits', title: 'Other VCS Visits', hostPage: 'vcsDirectory', dateKey: 'visitDate', noun: 'VCS visit', description: 'Visits by other voluntary and community sector organisations.',
  fields: [visitDate(), text('name', 'Name', { required: true }), text('company', 'Company'), purpose()]
};

const DEFECTS: Register = {
  key: 'crh_maintenance_defects', title: 'CRH / HO Maintenance Defects', hostPage: 'maintenance', dateKey: 'dateRaised', statusKey: 'defectStatus', noun: 'Defect',
  description: 'Defects raised by CRH / the Home Office: record, monitor and close them. Before and after pictures are needed to close.', ruleKey: 'defectClosure',
  fields: [
    date('dateRaised', 'Date raised', { required: true }), text('defectNumber', 'Defect number', { required: true }),
    area('defectDescription', 'Defect description', { required: true, inTable: true }), text('raisedBy', 'Raised by'),
    sel('category', 'Category', CRH_CATEGORIES), date('closeDueDate', 'Close due date'), date('closedDate', 'Closed date'),
    images('beforePictures', 'Before picture'), images('afterPictures', 'After picture')
  ]
};

// ---------------------------------------------------------------------------------------------------------------------
// 3. Action plans
// ---------------------------------------------------------------------------------------------------------------------
export const ACTION_PLAN_CATEGORIES = [
  'Assurance', 'FRA (Fire Risk Assessment)', 'FRA Door Survey', 'Legionella', 'Health & Safety – Peninsula', 'Food Safety – Peninsula', 'EHO (Environmental Health Officer)'
];
export const ACTION_PLAN_STATUSES = ['Open', 'In Progress', 'Completed'];

const ACTION_PLANS: Register = {
  key: 'action_plans', title: 'Action Plans', hostPage: 'compliance', dateKey: 'dateRaised', statusKey: 'status', noun: 'Action plan',
  description: 'Action plans arising from audits and compliance checks, by category.', ruleKey: 'actionPlanCompletion',
  fields: [
    sel('category', 'Action plan category', ACTION_PLAN_CATEGORIES, { required: true }), date('dateRaised', 'Date raised', { required: true }),
    area('issue', 'Action / issue identified', { required: true, inTable: true }), area('actionRequired', 'Action required', { required: true, inTable: true }),
    text('personResponsible', 'Person responsible'), date('targetDate', 'Target completion date'),
    sel('status', 'Status', ACTION_PLAN_STATUSES, { required: true }), date('completionDate', 'Completion date'),
    files('evidence', 'Supporting evidence')
  ]
};

// ---------------------------------------------------------------------------------------------------------------------
// 4. Meeting minutes
// ---------------------------------------------------------------------------------------------------------------------
const MEETINGS: Register[] = [
  { key: 'meeting_staff', title: 'Staff Meetings', hostPage: 'compliance', dateKey: 'meetingDate', noun: 'Staff meeting', description: 'Minutes of staff meetings.',
    fields: [date('meetingDate', 'Meeting date', { required: true }), text('meetingTitle', 'Meeting title', { required: true }), area('attendees', 'Attendees', { inTable: true }),
      area('minutes', 'Meeting notes / minutes', { required: true }), area('actionsAgreed', 'Actions agreed'), text('personResponsible', 'Person responsible'),
      files('documents', 'Supporting documents')] },
  { key: 'meeting_residential', title: 'Residential Meetings', hostPage: 'compliance', dateKey: 'meetingDate', noun: 'Residential meeting', description: 'Minutes of residents’ meetings.',
    fields: [date('meetingDate', 'Meeting date', { required: true }), text('meetingTitle', 'Meeting title', { required: true }), area('attendees', 'Attendees', { inTable: true }),
      area('minutes', 'Meeting notes / minutes', { required: true }), area('actionsAgreed', 'Actions agreed'), files('documents', 'Supporting documents')] },
  { key: 'meeting_mdt', title: 'MDT Meetings', hostPage: 'compliance', dateKey: 'dateHeld', noun: 'MDT meeting', description: 'Multi-disciplinary team meetings: reason, discussion, decisions and actions.',
    fields: [date('dateHeld', 'Date held', { required: true }), text('reason', 'Reason for meeting', { required: true }), area('notes', 'Notes / discussions', { required: true }),
      area('decisions', 'Decisions made'), area('actionsAgreed', 'Actions agreed'), files('documents', 'Supporting documents / attachments')] }
];

export const SITE_REGISTERS: Register[] = [...ORDERS, ...VISITS, ...AUDITS, OTHER_VCS, DEFECTS, ACTION_PLANS, ...MEETINGS];
export const SITE_REGISTER_BY_KEY: Record<string, Register> = Object.fromEntries(SITE_REGISTERS.map(r => [r.key, r]));

// ---------------------------------------------------------------------------------------------------------------------
// Where the registers appear
// ---------------------------------------------------------------------------------------------------------------------
export interface RegisterView {
  id: string;
  label: string;
  register: string;
  /** Pre-selects (and filters on) a field value, e.g. one action-plan category. */
  preset?: Record<string, string>;
}
export interface RegisterGroup { id: string; title: string; views: RegisterView[] }

const view = (r: Register): RegisterView => ({ id: r.key, label: r.title, register: r.key });
const byKey = (...keys: string[]) => keys.map(k => SITE_REGISTER_BY_KEY[k]);

const ACTION_PLAN_VIEWS: RegisterView[] = ACTION_PLAN_CATEGORIES.map(c => ({ id: `action_plans:${c}`, label: c, register: 'action_plans', preset: { category: c } }));

/** The groups added as tabs on each existing page, keyed by the page id. */
export const HOST_GROUPS: Record<string, RegisterGroup[]> = {
  food: [{ id: 'orders', title: 'Orders & Inventory', views: byKey('order_booker', 'order_milk', 'order_water', 'order_fruit_snacks', 'inventory_cutlery').map(view) }],
  laundry: [{ id: 'bedding', title: 'Bedding Inventory', views: byKey('inventory_bedding').map(view) }],
  financeDeliveryNotes: [{ id: 'amazon', title: 'Amazon Orders', views: byKey('order_amazon').map(view) }],
  maintenance: [{ id: 'defects', title: 'CRH / HO Defects', views: byKey('crh_maintenance_defects').map(view) }],
  vcsDirectory: [{ id: 'vcsVisits', title: 'Other VCS Visits', views: byKey('other_vcs_visits').map(view) }],
  compliance: [
    { id: 'visits', title: 'Visits', views: VISITS.map(view) },
    { id: 'audits', title: 'Audits & Activities', views: AUDITS.map(view) },
    { id: 'actionPlans', title: 'Action Plans', views: ACTION_PLAN_VIEWS },
    { id: 'meetings', title: 'Meeting Minutes', views: MEETINGS.map(view) }
  ]
};

/**
 * Service User profile tabs. Only the registers that are about a resident are listed there (the rest, such as contractor
 * visits, audits and action plans, are about the property). They show a short read-only list; the full register stays on
 * the SD-Compliance Tracker page.
 */
export interface SuProfileGroup { id: string; title: string; registers: string[] }
export const SU_PROFILE_GROUPS: SuProfileGroup[] = [
  { id: 'visits', title: 'Visits', registers: ['visit_nhs', 'visit_police', 'visit_ambulance', 'visit_social_worker', 'visit_occupational_therapist'] },
  { id: 'meetings', title: 'Meeting Minutes', registers: ['meeting_mdt', 'meeting_residential'] }
];

/** Property profile tabs: the same registers, gathered by subject and limited to that property. */
export const PROFILE_GROUPS: RegisterGroup[] = [
  { id: 'orders', title: 'Orders & Inventory', views: byKey('order_booker', 'order_milk', 'order_water', 'order_fruit_snacks', 'order_amazon', 'inventory_bedding', 'inventory_cutlery').map(view) },
  { id: 'visits', title: 'Visits', views: VISITS.map(view) },
  { id: 'audits', title: 'Audits & Activities', views: [...AUDITS, OTHER_VCS].map(view) },
  { id: 'defects', title: 'CRH / HO Defects', views: [view(DEFECTS)] },
  { id: 'actionPlans', title: 'Action Plans', views: ACTION_PLAN_VIEWS },
  { id: 'meetings', title: 'Meeting Minutes', views: MEETINGS.map(view) }
];

// ---------------------------------------------------------------------------------------------------------------------
// Helpers shared by the server and the browser
// ---------------------------------------------------------------------------------------------------------------------
export const toSnake = (s: string) => s.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);

export const isFileField = (t: RegFieldType) => t === 'files' || t === 'images';

/** Defect lifecycle shown as the status badge on the defects register. */
export function defectStatusOf(r: { closedDate?: string; closeDueDate?: string }, today: string): string {
  if (r.closedDate) return 'Closed';
  if (r.closeDueDate && r.closeDueDate < today) return 'Overdue';
  return 'Open';
}

/** Returns a message when the record breaks one of the register's rules; null when it can be saved. */
export function registerRuleViolation(reg: Register, r: Record<string, any>): string | null {
  const has = (v: any) => (Array.isArray(v) ? v.length > 0 : !!String(v ?? '').trim());
  switch (reg.ruleKey) {
    case 'defectClosure':
      if (has(r.closedDate) && !(has(r.beforePictures) && has(r.afterPictures))) {
        return 'A defect cannot be closed without both a before picture and an after picture.';
      }
      return null;
    case 'actionPlanCompletion':
      if (r.status === 'Completed' && !has(r.completionDate)) return 'Enter the completion date to mark this action plan Completed.';
      return null;
    case 'receivedNeedsDate':
      if (r.receivedStatus === 'Received' && !has(r.receivedDate)) return 'Enter the date it was received.';
      return null;
    default:
      return null;
  }
}

export const registerStatusOptions = (reg: Register): string[] => {
  const field = reg.fields.find(x => x.key === reg.statusKey);
  if (field?.options) return field.options;
  return reg.key === 'crh_maintenance_defects' ? ['Open', 'Overdue', 'Closed'] : [];
};

/** The date an item was due (or requested for) and the label used in alerts, per register. */
export function registerDueDate(reg: Register, r: Record<string, any>): string {
  if (reg.key === 'crh_maintenance_defects') return String(r.closeDueDate || '');
  if (reg.key === 'action_plans') return String(r.targetDate || '');
  return String(r.requestedDeliveryDate || '');
}

/** Past its due date and still not done (defect not closed, action plan not completed, order not received). */
export function isRegisterItemOverdue(reg: Register, r: Record<string, any>, today: string): boolean {
  const due = registerDueDate(reg, r).slice(0, 10);
  if (!due || due >= today) return false;
  switch (reg.key) {
    case 'crh_maintenance_defects': return !r.closedDate;
    case 'action_plans': return r.status !== 'Completed';
    default: return r.receivedStatus === 'Not Received';
  }
}

/** Registers that can become overdue, and the alert each raises. */
export const REGISTER_OVERDUE_EVENTS: Record<string, string> = {
  crh_maintenance_defects: 'defect.overdue',
  action_plans: 'action_plan.overdue',
  order_booker: 'order.not_received_overdue', order_milk: 'order.not_received_overdue', order_fruit_snacks: 'order.not_received_overdue',
  inventory_bedding: 'order.not_received_overdue', order_amazon: 'order.not_received_overdue', inventory_cutlery: 'order.not_received_overdue'
};

export function registerItemSummary(reg: Register, r: Record<string, any>): string {
  const pick = (...keys: string[]) => keys.map(k => String(r[k] ?? '').trim()).find(Boolean) || '';
  switch (reg.key) {
    case 'crh_maintenance_defects': return `CRH / HO defect ${pick('defectNumber')}: ${pick('defectDescription').slice(0, 80)}`.trim();
    case 'action_plans': return `${pick('category')} action: ${pick('issue', 'actionRequired').slice(0, 80)}`;
    default: return `${reg.title}: ${pick('itemName', 'item') || 'order'}${pick('supplierName') ? ` (${pick('supplierName')})` : ''}`;
  }
}
