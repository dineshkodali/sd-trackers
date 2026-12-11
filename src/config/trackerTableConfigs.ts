import React from 'react';
import { MAINTENANCE_PRIORITY_RULES, MAINTENANCE_TIMESCALES, getPriorityRule, getRuleForTimescale, calculateDueDate, reportedAt, closingFieldsFor } from '../utils/maintenancePriority';
import { TableColumnConfig } from '../types/tableSchema';
import { 
  MaintenanceRecord, 
  SGReferral, 
  VulnerableSU, 
  ChallengingSU, 
  SPCDRecord, 
  SiteInfo 
} from '../types';
import { TableAttachmentCell } from '../components/common/TableAttachmentCell';
import { ClosingTimerCell, OverdueDurationCell, EvidenceCountCell } from '../components/maintenance/MaintenanceCells';
import { closingTimer, overdueDuration } from '../utils/maintenancePriority';
import { getUserDropdownOptions } from '../utils/userSelectOptions';

export const renderAttachmentCell = (val: any, record: any) =>
  React.createElement(TableAttachmentCell, {
    attachments: record?.attachments || val,
    attachmentUrl: record?.attachmentUrl || record?.attachment_url || record?.fileUrl,
    recordTitle: record?.title || record?.suName || record?.residentName || record?.name
  });

export const resolveConfigSiteOptions = (ctx: any): string[] => {
  if (ctx?.allowedSites && Array.isArray(ctx.allowedSites) && ctx.allowedSites.length > 0) {
    return ctx.allowedSites.filter((s: string) => s && s !== 'All Sites' && s !== 'all');
  }
  if (ctx?.sites && Array.isArray(ctx.sites) && ctx.sites.length > 0) {
    return ctx.sites
      .filter((s: any) => s && s.status !== 'Decommissioned' && s.status !== 'Archived' && s.status !== 'Deleted')
      .map((s: any) => typeof s === 'string' ? s : s?.name)
      .filter(Boolean);
  }
  return [];
};

export const resolveConfigSiteDefault = (ctx: any): string => {
  if (ctx?.assignedSite && ctx.assignedSite !== 'All Sites' && ctx.assignedSite !== 'all') {
    return ctx.assignedSite;
  }
  if (ctx?.allowedSites && ctx.allowedSites.length > 0 && ctx.allowedSites[0] !== 'All Sites' && ctx.allowedSites[0] !== 'all') {
    return ctx.allowedSites[0];
  }
  if (ctx?.sites && ctx.sites.length > 0) {
    const first = typeof ctx.sites[0] === 'string' ? ctx.sites[0] : ctx.sites[0]?.name;
    if (first && first !== 'All Sites') return first;
  }
  return '';
};

/**
 * 1. MAINTENANCE & DEFECTS TRACKER CONFIGURATION
 * Single source of truth for table headers, Add form, View details, and Edit form.
 */
export const maintenanceTableConfig: TableColumnConfig<MaintenanceRecord>[] = [
  {
    key: 'date',
    label: 'Date Reported',
    type: 'date',
    required: true,
    defaultValue: () => new Date().toISOString().slice(0, 10),
    onValueChange: (value, form) => ({ closeDueDate: calculateDueDate(form.priority, reportedAt(value, form.reportedTime), form.priorityTimeScale) }),
    section: 'Defect Details'
  },
  {
    key: 'reportedTime',
    label: 'Reported Time',
    type: 'text',
    placeholder: 'HH:MM e.g. 10:30',
    defaultValue: () => new Date().toTimeString().slice(0, 5),
    onValueChange: (value, form) => ({ closeDueDate: calculateDueDate(form.priority, reportedAt(form.date, value), form.priorityTimeScale) }),
    section: 'Defect Details'
  },
  {
    key: 'priority',
    label: 'Priority',
    type: 'select',
    required: true,
    fixedOptions: true,
    allowQuickAdd: false,
    options: MAINTENANCE_PRIORITY_RULES.map(r => ({ label: r.label, value: r.value })),
    defaultValue: 'CAT 1',
    onValueChange: (value, form) => {
      const rule = getPriorityRule(value);
      if (!rule) return;
      // Keep the chosen timescale if it already belongs to this priority (Cat 2 has several).
      const keepCurrent = getRuleForTimescale(form.priorityTimeScale)?.value === rule.value;
      const timescale = keepCurrent ? form.priorityTimeScale : rule.timescale;
      return {
        priorityTimeScale: timescale,
        closeDueDate: calculateDueDate(value, reportedAt(form.date, form.reportedTime), timescale)
      };
    },
    badgeColors: {
      'CAT 1': 'bg-red-100 text-red-800 border-red-200',
      'CAT 2': 'bg-amber-50 text-amber-700 border-amber-200',
      'CAT 3': 'bg-blue-100 text-blue-800 border-blue-200'
    },
    section: 'Defect Details'
  },
  {
    key: 'priorityTimeScale',
    label: 'Priority TimeScale',
    type: 'select',
    fixedOptions: true,
    allowQuickAdd: false,
    options: MAINTENANCE_TIMESCALES,
    placeholder: 'Set automatically from priority',
    defaultValue: 'Up to 4 Hours',
    // Choosing a timescale sets the matching priority and recalculates Complete By.
    onValueChange: (value, form) => {
      const rule = getRuleForTimescale(value);
      if (!rule) return;
      return {
        priority: rule.value,
        closeDueDate: calculateDueDate(rule.value, reportedAt(form.date, form.reportedTime), value)
      };
    },
    section: 'Defect Details'
  },
  {
    key: 'location',
    label: 'Location',
    type: 'text',
    placeholder: 'e.g. Brit Hotel - Room 104',
    section: 'Location & Reporting'
  },
  {
    key: 'site',
    label: 'Property / Site',
    type: 'select',
    required: true,
    options: resolveConfigSiteOptions,
    defaultValue: resolveConfigSiteDefault,
    section: 'Location & Reporting'
  },
  {
    key: 'room',
    label: 'Room / Unit',
    type: 'text',
    placeholder: 'e.g. Room 104, Kitchen',
    section: 'Location & Reporting'
  },
  {
    key: 'criteriaCode',
    label: 'HO Criteria Code',
    type: 'text',
    placeholder: 'e.g. H1, E2, P3',
    section: 'Defect Details'
  },
  {
    key: 'description',
    label: 'Defect Description',
    type: 'textarea',
    required: true,
    colSpan: 2,
    placeholder: 'Detailed explanation of the defect, damage or fault...',
    section: 'Defect Details'
  },
  {
    key: 'raisedBy',
    label: 'Raised By',
    type: 'text',
    defaultValue: (ctx) => ctx?.loggedInUserName || 'Duty Officer',
    section: 'Location & Reporting'
  },
  {
    key: 'closeDueDate',
    label: 'Complete By',
    type: 'text',
    placeholder: 'YYYY-MM-DD HH:MM',
    defaultValue: () => calculateDueDate('CAT 1'),
    helperText: 'Calculated automatically from the priority and reported time; can be overridden.',
    section: 'Status & Progression'
  },
  {
    key: 'closingTimer' as any,
    label: 'Closing Timer',
    type: 'text',
    viewOnly: true,
    viewValue: (r: any) => closingTimer(r).label,
    visibleInTable: true,
    renderCell: (_v: any, r: any) => React.createElement(ClosingTimerCell, { record: r }),
    section: 'Status & Progression'
  },
  {
    key: 'defectStatus',
    label: 'Current Status',
    type: 'select',
    required: true,
    optionCategory: 'maintenanceStatuses',
    allowQuickAdd: true,
    options: [
      { label: 'In Process', value: 'In Process' },
      { label: 'Completed', value: 'Completed' }
    ],
    defaultValue: 'In Process',
    // Completing a defect closes it and stamps the closing date and time; reopening clears them.
    onValueChange: (value, form) => {
      const action = value === 'Completed' ? 'Closed' : 'Open';
      return { action, ...closingFieldsFor({ ...form, defectStatus: value, action }) };
    },
    badgeColors: {
      'In Process': 'bg-sky-100 text-sky-800',
      'Completed': 'bg-emerald-100 text-emerald-800'
    },
    section: 'Status & Progression'
  },
  {
    key: 'overdueDuration' as any,
    label: 'Overdue Duration',
    type: 'text',
    viewOnly: true,
    viewValue: (r: any) => { const o = overdueDuration(r); return o.kind === 'none' ? '' : o.label; },
    visibleInTable: true,
    renderCell: (_v: any, r: any) => React.createElement(OverdueDurationCell, { record: r }),
    section: 'Status & Progression'
  },
  {
    key: 'action',
    label: 'Action',
    type: 'select',
    required: true,
    options: ['Open', 'Closed'],
    defaultValue: 'Open',
    onValueChange: (value, form) => {
      const defectStatus = value === 'Closed' ? 'Completed' : 'In Process';
      return { defectStatus, ...closingFieldsFor({ ...form, defectStatus, action: value }) };
    },
    badgeColors: {
      'Open': 'bg-amber-100 text-amber-800',
      'Closed': 'bg-neutral-100 text-neutral-600'
    },
    section: 'Status & Progression'
  },
  {
    key: 'progress',
    label: 'Progress',
    type: 'text',
    placeholder: 'e.g. Reported - Assessing issue, Contractor on site',
    defaultValue: 'Reported - Assessing issue',
    section: 'Status & Progression'
  },
  {
    key: 'actualClosedDate',
    label: 'Actual Closed Date',
    type: 'date',
    defaultValue: '',
    section: 'Status & Progression'
  },
  {
    key: 'actualClosedTime',
    label: 'Closure Time',
    type: 'text',
    placeholder: 'HH:MM e.g. 15:45',
    section: 'Status & Progression'
  },
  {
    key: 'originalDefect' as any,
    label: 'Original reported defect',
    type: 'textarea',
    viewOnly: true,
    viewValue: (r: any) => r?.description,
    section: 'Before Work'
  },
  {
    key: 'initialCondition',
    label: 'Initial condition',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Condition of the room or item when the defect was found',
    section: 'Before Work'
  },
  {
    key: 'beforeImages',
    label: 'Before work pictures',
    type: 'images',
    defaultValue: () => [],
    placeholder: 'No pictures yet. Add pictures of the defect before work begins.',
    helperText: 'Required: at least one before-work picture must be uploaded to log this job (and to close it).',
    visibleInTable: true,
    renderCell: (val: any, r: any) => React.createElement(EvidenceCountCell, { images: val, side: 'before', record: r }),
    section: 'Before Work'
  },
  {
    key: 'completedWorkDetails',
    label: 'Completed work details',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'What was done to fix the defect',
    section: 'After Work'
  },
  {
    key: 'finalCondition',
    label: 'Final condition',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Condition of the room or item once the work was finished',
    section: 'After Work'
  },
  {
    key: 'afterImages',
    label: 'After work pictures',
    type: 'images',
    defaultValue: () => [],
    placeholder: 'No pictures yet. Add pictures once the work is finished; at least one is needed to close the job.',
    helperText: 'Required to close: the job cannot be marked Completed or Closed without at least one after-work picture (and a before-work picture).',
    visibleInTable: true,
    renderCell: (val: any, r: any) => React.createElement(EvidenceCountCell, { images: val, side: 'after', record: r }),
    section: 'After Work'
  },
  {
    key: 'notes',
    label: 'Notes & Follow-up',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Action notes, parts ordered, contractor communication...',
    section: 'Status & Progression'
  },
  {
    key: 'attachments',
    label: 'Attached Files / Invoices',
    type: 'text',
    section: 'Photographs & Evidence',
    visibleInTable: true,
    renderCell: renderAttachmentCell
  },
  // System metadata fields (filtered out from Add/Edit/View by default)
  { key: 'id', label: 'ID', isSystemMetadata: true },
  { key: 'createdAt', label: 'Created At', isSystemMetadata: true },
  { key: 'updatedAt', label: 'Updated At', isSystemMetadata: true }
];

/**
 * 2. SAFEGUARDING REFERRALS CONFIGURATION
 */
export const referralsTableConfig: TableColumnConfig<SGReferral>[] = [
  {
    key: 'site',
    label: 'Property / Site',
    type: 'select',
    required: true,
    options: resolveConfigSiteOptions,
    defaultValue: resolveConfigSiteDefault,
    section: 'Property & Council'
  },
  {
    key: 'referralCouncil',
    label: 'Referral Council',
    type: 'select',
    required: true,
    optionCategory: 'councils',
    allowQuickAdd: true,
    options: (ctx) => (ctx?.councilOptions || ['Westminster City Council', 'Lambeth Council', 'Newham Council', 'Croydon Council', 'Camden Council']),
    defaultValue: 'Westminster City Council',
    section: 'Property & Council'
  },
  {
    key: 'suName',
    label: 'Service User Name',
    type: 'text',
    required: true,
    placeholder: 'Full resident name',
    section: 'Service User Identification'
  },
  {
    key: 'portRef',
    label: 'Port / NASS Ref',
    type: 'text',
    required: true,
    placeholder: 'e.g. 10/123456 or PR-001',
    section: 'Service User Identification'
  },
  {
    key: 'mosaicId',
    label: 'Mosaic ID',
    type: 'text',
    placeholder: 'Mosaic system reference',
    section: 'Service User Identification'
  },
  {
    key: 'dob',
    label: 'Date of Birth',
    type: 'date',
    section: 'Service User Identification'
  },
  {
    key: 'referralType',
    label: 'Referral Type',
    type: 'select',
    required: true,
    optionCategory: 'referralTypes',
    allowQuickAdd: true,
    options: (ctx) => (ctx?.referralTypeOptions || ['Safeguarding Adult', 'Safeguarding Child', 'Mental Health Crisis', 'Modern Slavery / NRM', 'Domestic Abuse', 'Care', 'OT', 'Housing Needs', 'Wheelchair']),
    defaultValue: 'Safeguarding Adult',
    badgeColors: {
      'Safeguarding Adult': 'bg-blue-100 text-blue-800 border-blue-200',
      'Safeguarding Child': 'bg-purple-100 text-purple-800 border-purple-200',
      'Mental Health Crisis': 'bg-amber-100 text-amber-800 border-amber-200',
      'Mental Health': 'bg-amber-100 text-amber-800 border-amber-200',
      'Domestic Abuse': 'bg-red-100 text-red-800 border-red-200',
      'Social Care': 'bg-teal-100 text-teal-800 border-teal-200',
      'Care': 'bg-teal-100 text-teal-800 border-teal-200',
      'OT': 'bg-indigo-100 text-indigo-800 border-indigo-200',
      'Housing Needs': 'bg-emerald-100 text-emerald-800 border-emerald-200',
      'Wheelchair': 'bg-cyan-100 text-cyan-800 border-cyan-200',
      'Modern Slavery / NRM': 'bg-rose-100 text-rose-800 border-rose-200',
      'Modern Slavery': 'bg-rose-100 text-rose-800 border-rose-200'
    },
    section: 'Referral Details'
  },
  {
    key: 'urgency',
    label: 'Urgency / Priority',
    type: 'select',
    required: true,
    optionCategory: 'riskLevels',
    allowQuickAdd: true,
    options: [
      { label: 'Critical / Immediate Risk', value: 'Critical' },
      { label: 'High Priority', value: 'High' },
      { label: 'Medium Priority', value: 'Medium' },
      { label: 'Low Priority', value: 'Low' }
    ],
    defaultValue: 'Medium',
    badgeColors: {
      'Critical': 'bg-red-100 text-red-800 border-red-200',
      'High': 'bg-amber-100 text-amber-800 border-amber-200',
      'Medium': 'bg-blue-100 text-blue-800 border-blue-200',
      'Low': 'bg-neutral-100 text-neutral-800 border-neutral-200'
    },
    section: 'Referral Details'
  },
  {
    key: 'status',
    label: 'Referral Status',
    type: 'select',
    required: true,
    optionCategory: 'referralStatuses',
    allowQuickAdd: true,
    options: ['Open', 'In Progress', 'Awaiting LA Response', 'Allocated', 'Completed', 'Closed'],
    defaultValue: 'Open',
    badgeColors: {
      'Open': 'bg-emerald-100 text-emerald-800',
      'In Progress': 'bg-blue-100 text-blue-800',
      'Awaiting LA Response': 'bg-amber-100 text-amber-800',
      'Allocated': 'bg-purple-100 text-purple-800',
      'Completed': 'bg-neutral-100 text-neutral-700',
      'Closed': 'bg-neutral-100 text-neutral-500'
    },
    section: 'Referral Details'
  },
  {
    key: 'dateReferred',
    label: 'Date Referred',
    type: 'date',
    required: true,
    defaultValue: () => new Date().toISOString().slice(0, 10),
    section: 'Communication & Handling'
  },
  {
    key: 'methodOfReferral',
    label: 'Method of Referral',
    type: 'select',
    optionCategory: 'referralMethods',
    allowQuickAdd: true,
    options: ['Mosaic Portal', 'Secure Email', 'Telephone Crisis Line', 'Multi-Agency Safeguarding Hub (MASH)', 'Direct Portal'],
    defaultValue: 'Mosaic Portal',
    section: 'Communication & Handling'
  },
  {
    key: 'acknowledgementReceived',
    label: 'LA Acknowledgement',
    type: 'select',
    options: ['Yes', 'No', 'Pending'],
    defaultValue: 'Pending',
    section: 'Communication & Handling'
  },
  {
    key: 'responseReceivedFromLA',
    label: 'LA Response',
    type: 'select',
    options: ['Yes', 'No', 'Awaiting Allocation'],
    defaultValue: 'Awaiting Allocation',
    section: 'Communication & Handling'
  },
  {
    key: 'laOfficerLeading',
    label: 'LA Officer Leading',
    type: 'text',
    placeholder: 'Named Social Worker / Contact',
    section: 'Communication & Handling'
  },
  {
    key: 'officerLeadingHotel',
    label: 'Duty Officer (Site)',
    type: 'text',
    editable: false,
    defaultValue: (ctx) => ctx?.loggedInUserName || 'Staff Member',
    section: 'Communication & Handling'
  },
  {
    key: 'notesActionTaken',
    label: 'Actions Taken & Case Details',
    type: 'textarea',
    required: true,
    colSpan: 2,
    placeholder: 'Actions taken, emergency measures implemented, communication summary...',
    section: 'Case Notes & Review'
  },
  {
    key: 'sgReview',
    label: 'Safeguarding Review Notes',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Review comments, outcomes, follow-up dates...',
    section: 'Case Notes & Review'
  },
  {
    key: 'furtherUpdates',
    label: 'Further Updates & Information Received',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Add new information, ongoing updates, contact logs, statutory changes...',
    section: 'Case Notes & Review'
  },
  {
    key: 'attachments',
    label: 'Attached Files',
    type: 'text',
    section: 'Case Notes & Review',
    visibleInTable: true,
    renderCell: renderAttachmentCell
  },
  // System metadata
  { key: 'id', label: 'ID', isSystemMetadata: true },
  { key: 'srNo', label: 'Sr. No', isSystemMetadata: true },
  { key: 'createdAt', label: 'Created At', isSystemMetadata: true },
  { key: 'updatedAt', label: 'Updated At', isSystemMetadata: true },
  { key: 'lastUpdatedBy', label: 'Last Updated By', isSystemMetadata: true }
];

/**
 * 3. VULNERABLE RESIDENTS TRACKER CONFIGURATION
 */
/** Selections in the Vulnerable SU dropdowns that imply a gender (e.g. pregnancy), so staff do not have to re-enter it. */
export const impliedGenderForVulnerableSelection = (value: unknown): 'Female' | undefined =>
  /pregnan|newborn|maternity/i.test(String(value ?? '')) ? 'Female' : undefined;

export const vulnerableTableConfig: TableColumnConfig<VulnerableSU>[] = [
  {
    key: 'site',
    label: 'Property / Site',
    type: 'select',
    required: true,
    options: resolveConfigSiteOptions,
    defaultValue: resolveConfigSiteDefault,
    section: 'Service User Identification'
  },
  {
    key: 'roomOrFlatNo',
    label: 'Room or Flat No',
    type: 'text',
    placeholder: 'e.g. 102, Flat 4',
    section: 'Service User Identification'
  },
  {
    key: 'suName',
    label: 'Service User Name',
    type: 'text',
    required: true,
    placeholder: 'Full resident name',
    section: 'Service User Identification'
  },
  {
    key: 'dob',
    label: 'Date of Birth',
    type: 'date',
    section: 'Service User Identification'
  },
  {
    key: 'portOrNassRef',
    label: 'Port / NASS Ref',
    type: 'text',
    placeholder: 'e.g. 10/123456 or PR-001',
    section: 'Service User Identification'
  },
  {
    key: 'group',
    label: 'Demographic Group',
    type: 'select',
    optionCategory: 'welfareResidentGroups',
    allowQuickAdd: true,
    options: ['Single Adult', 'Family', 'Pregnant Woman', 'Elderly', 'Young Adult (18-21)', 'Medical Need'],
    defaultValue: 'Single Adult',
    onValueChange: (value) => { const g = impliedGenderForVulnerableSelection(value); return g ? { gender: g } : undefined; },
    section: 'Classification & Vulnerability'
  },
  {
    key: 'gender',
    label: 'Gender',
    type: 'select',
    options: ['Male', 'Female', 'Other', 'Prefer not to say'],
    defaultValue: 'Female',
    section: 'Classification & Vulnerability'
  },
  {
    key: 'vulnerability',
    label: 'Vulnerability Category',
    type: 'select',
    required: true,
    optionCategory: 'vulnerabilities',
    allowQuickAdd: true,
    options: ['Medical & Physical Disability', 'Mental Health & Wellbeing', 'Elderly / Frail', 'Pregnancy & Newborn', 'Trauma & PTSD', 'Substance Dependency', 'Language & Complex Needs'],
    defaultValue: 'Medical & Physical Disability',
    onValueChange: (value) => { const g = impliedGenderForVulnerableSelection(value); return g ? { gender: g } : undefined; },
    section: 'Classification & Vulnerability'
  },
  {
    key: 'riskLevel',
    label: 'Risk Level',
    type: 'select',
    required: true,
    optionCategory: 'riskLevels',
    allowQuickAdd: true,
    options: ['Critical', 'High', 'Medium', 'Low'],
    defaultValue: 'Medium',
    badgeColors: {
      'Critical': 'bg-red-100 text-red-800 border-red-200',
      'High': 'bg-amber-100 text-amber-800 border-amber-200',
      'Medium': 'bg-blue-100 text-blue-800 border-blue-200',
      'Low': 'bg-neutral-100 text-neutral-800 border-neutral-200'
    },
    section: 'Classification & Vulnerability'
  },
  {
    key: 'status',
    label: 'Care Status',
    type: 'select',
    required: true,
    optionCategory: 'vulnerableStatuses',
    allowQuickAdd: true,
    options: ['Active', 'Monitoring Required', 'Stable Under Care', 'Discharged / Closed'],
    defaultValue: 'Active',
    badgeColors: {
      'Active': 'bg-emerald-100 text-emerald-800',
      'Monitoring Required': 'bg-amber-100 text-amber-800',
      'Stable Under Care': 'bg-blue-100 text-blue-800',
      'Discharged / Closed': 'bg-neutral-100 text-neutral-600'
    },
    section: 'Care & Management'
  },
  {
    key: 'allocatedWorker',
    label: 'Allocated Worker',
    type: 'text',
    placeholder: 'Named key worker or officer',
    section: 'Care & Management'
  },
  {
    key: 'reviewDate',
    label: 'Next Review Date',
    type: 'date',
    section: 'Care & Management'
  },
  {
    key: 'raisedBy',
    label: 'Raised By',
    type: 'text',
    defaultValue: (ctx) => ctx?.loggedInUserName || 'Duty Officer',
    section: 'Care & Management'
  },
  {
    key: 'notesActionTaken',
    label: 'Notes / Action Taken',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Summary of clinical conditions, support needs, actions taken...',
    section: 'Notes & Updates'
  },
  {
    key: 'sgTeamUpdate',
    label: 'SG Team Update',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Safeguarding review updates, outcomes, observations...',
    section: 'Notes & Updates'
  },
  {
    key: 'attachments',
    label: 'Attached Files',
    type: 'text',
    section: 'Notes & Updates',
    visibleInTable: true,
    renderCell: renderAttachmentCell
  },
  // System metadata
  { key: 'id', label: 'ID', isSystemMetadata: true },
  { key: 'createdAt', label: 'Created At', isSystemMetadata: true },
  { key: 'updatedAt', label: 'Updated At', isSystemMetadata: true }
];

/**
 * 4. CHALLENGING BEHAVIOUR TRACKER CONFIGURATION
 */
export const challengingTableConfig: TableColumnConfig<ChallengingSU>[] = [
  {
    key: 'date',
    label: 'Date',
    type: 'date',
    required: true,
    defaultValue: () => new Date().toISOString().slice(0, 10),
    section: 'Incident Details'
  },
  {
    key: 'site',
    label: 'Property / Site',
    type: 'select',
    required: true,
    options: resolveConfigSiteOptions,
    defaultValue: resolveConfigSiteDefault,
    section: 'Service User'
  },
  {
    key: 'name',
    label: 'Service User Name',
    type: 'text',
    required: true,
    placeholder: 'Full resident name',
    section: 'Service User'
  },
  {
    key: 'portRef',
    label: 'Port / NASS Ref',
    type: 'text',
    required: true,
    placeholder: 'e.g. 10/123456 or PR-001',
    section: 'Service User'
  },
  {
    key: 'dob',
    label: 'Date of Birth',
    type: 'date',
    section: 'Service User'
  },
  {
    key: 'group',
    label: 'Demographic Group',
    type: 'select',
    optionCategory: 'welfareResidentGroups',
    allowQuickAdd: true,
    options: ['Single Adult', 'Family', 'Young Adult (18-21)', 'Other'],
    defaultValue: 'Single Adult',
    section: 'Service User'
  },
  {
    key: 'gender',
    label: 'Gender',
    type: 'select',
    options: ['Male', 'Female', 'Other'],
    defaultValue: 'Male',
    section: 'Service User'
  },
  {
    key: 'raisedBy',
    label: 'Raised By',
    type: 'text',
    defaultValue: (ctx) => ctx?.loggedInUserName || 'Duty Officer',
    section: 'Incident Details'
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    required: true,
    optionCategory: 'challengingStatuses',
    allowQuickAdd: true,
    options: ['Open', 'Under Review', 'Resolved', 'Archived'],
    defaultValue: 'Open',
    badgeColors: {
      'Open': 'bg-amber-100 text-amber-800',
      'Under Review': 'bg-blue-100 text-blue-800',
      'Resolved': 'bg-emerald-100 text-emerald-800',
      'Archived': 'bg-neutral-100 text-neutral-600'
    },
    section: 'Incident Details'
  },
  {
    key: 'typeOfIssue',
    label: 'Type of Issue',
    type: 'select',
    required: true,
    optionCategory: 'incidentTypes',
    allowQuickAdd: true,
    options: ['Verbal Aggression', 'Curfew Non-compliance', 'Room Damage', 'Substance Misuse', 'Dispute with Resident', 'Other'],
    defaultValue: 'Verbal Aggression',
    section: 'Incident Details'
  },
  {
    key: 'incidentDescription',
    label: 'Incident Description',
    type: 'textarea',
    required: true,
    colSpan: 2,
    placeholder: 'Detailed narrative of the incident...',
    section: 'Incident Details'
  },
  {
    key: 'dateOfIncident',
    label: 'Date of Incident',
    type: 'date',
    required: true,
    defaultValue: () => new Date().toISOString().slice(0, 10),
    section: 'Incident Details'
  },
  {
    key: 'actionTaken',
    label: 'Action Taken',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'De-escalation tactics, separation, security intervention...',
    section: 'Actions & Review'
  },
  {
    key: 'adviceGivenBySGTeam',
    label: 'Advice Given by SG Team',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Advice given and name of officer...',
    section: 'Actions & Review'
  },
  {
    key: 'followUpRequired',
    label: 'Follow-Up Required',
    type: 'select',
    options: ['Yes', 'No'],
    defaultValue: 'Yes',
    section: 'Actions & Review'
  },
  {
    key: 'riskFactor',
    label: 'Risk Factor',
    type: 'select',
    required: true,
    optionCategory: 'incidentRiskFactors',
    allowQuickAdd: true,
    options: ['Critical', 'High', 'Medium', 'Low'],
    defaultValue: 'Medium',
    badgeColors: {
      'Critical': 'bg-red-100 text-red-800 border-red-200',
      'High': 'bg-amber-100 text-amber-800 border-amber-200',
      'Medium': 'bg-blue-100 text-blue-800 border-blue-200',
      'Low': 'bg-neutral-100 text-neutral-800 border-neutral-200'
    },
    section: 'Actions & Review'
  },
  {
    key: 'followUpNotes',
    label: 'Follow-Up Notes',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Follow-up actions and ongoing monitoring...',
    section: 'Actions & Review'
  },
  {
    key: 'comments',
    label: 'Comments',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Additional commentary or observations...',
    section: 'Actions & Review'
  },
  {
    key: 'reviewBySGTeam',
    label: 'Review by SG Team / Site Team',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Safeguarding review summary and final signoff...',
    section: 'Actions & Review'
  },
  {
    key: 'attachments',
    label: 'Attached Files',
    type: 'text',
    section: 'Actions & Review',
    visibleInTable: true,
    renderCell: renderAttachmentCell
  },
  // System metadata
  { key: 'id', label: 'ID', isSystemMetadata: true },
  { key: 'createdAt', label: 'Created At', isSystemMetadata: true },
  { key: 'updatedAt', label: 'Updated At', isSystemMetadata: true }
];

/**
 * 5. SPCD TRACKER CONFIGURATION
 */
export const spcdTableConfig: TableColumnConfig<SPCDRecord>[] = [
  {
    key: 'date',
    label: 'Date',
    type: 'date',
    required: true,
    defaultValue: () => new Date().toISOString().slice(0, 10),
    section: 'Case Details'
  },
  {
    key: 'siteName',
    label: 'Site Name',
    type: 'select',
    required: true,
    options: resolveConfigSiteOptions,
    defaultValue: resolveConfigSiteDefault,
    section: 'Service User & Location'
  },
  {
    key: 'roomNumber',
    label: 'Room Number',
    type: 'text',
    placeholder: 'e.g. 204',
    section: 'Service User & Location'
  },
  {
    key: 'staffReporting',
    label: 'Raised By',
    type: 'text',
    defaultValue: (ctx) => ctx?.loggedInUserName || 'Staff Officer',
    section: 'Service User & Location'
  },
  {
    key: 'suName',
    label: "SU's Name",
    type: 'text',
    required: true,
    placeholder: 'Full resident name',
    section: 'Service User & Location'
  },
  {
    key: 'suPortReference',
    label: "SU's Port Reference",
    type: 'text',
    suField: 'portRef',
    required: true,
    placeholder: 'e.g. 10/123456 or PR-001',
    section: 'Service User & Location'
  },
  {
    key: 'suDob',
    label: "SU's DOB",
    type: 'date',
    suField: 'dob',
    section: 'Service User & Location'
  },
  {
    key: 'briefDescriptionActionTaken',
    label: 'Brief Description / Action Taken',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Case description and actions taken...',
    section: 'Case Details'
  },
  {
    key: 'followUpNotes',
    label: 'Follow Up Notes',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Follow up notes and observations...',
    section: 'Case Details'
  },
  {
    key: 'updates',
    label: 'Updates',
    type: 'textarea',
    colSpan: 2,
    placeholder: 'Case updates...',
    section: 'Case Details'
  },
  {
    key: 'sgReview',
    label: 'SG Review',
    type: 'select',
    optionCategory: 'referralStatuses',
    allowQuickAdd: true,
    options: ['Pending Safeguarding Lead Review', 'Reviewed - Compliant', 'Reviewed - Action Required', 'Closed'],
    defaultValue: 'Pending Safeguarding Lead Review',
    badgeColors: {
      'Pending Safeguarding Lead Review': 'bg-amber-100 text-amber-800',
      'Reviewed - Compliant': 'bg-emerald-100 text-emerald-800',
      'Reviewed - Action Required': 'bg-red-100 text-red-800',
      'Closed': 'bg-neutral-100 text-neutral-600'
    },
    section: 'Case Details'
  },
  {
    key: 'attachments',
    label: 'Attached Files',
    type: 'text',
    section: 'Case Details',
    visibleInTable: true,
    renderCell: renderAttachmentCell
  },
  // System metadata
  { key: 'id', label: 'ID', isSystemMetadata: true },
  { key: 'createdAt', label: 'Created At', isSystemMetadata: true },
  { key: 'updatedAt', label: 'Updated At', isSystemMetadata: true }
];

/**
 * 6. SITES & PROPERTIES CONFIGURATION
 */
export const sitesTableConfig: TableColumnConfig<SiteInfo>[] = [
  {
    key: 'pid',
    label: 'PID (Hotel Code)',
    type: 'text',
    placeholder: 'e.g. 519'
  },
  {
    key: 'name',
    label: 'Property Name',
    type: 'text',
    required: true,
    placeholder: 'e.g. Brit Hotel'
  },
  {
    key: 'city',
    label: 'City / Borough',
    type: 'text',
    required: true,
    placeholder: 'e.g. London (Redbridge)'
  },
  {
    key: 'address',
    label: 'Address',
    type: 'text',
    placeholder: 'e.g. 35 Hampton Street'
  },
  {
    key: 'capacity',
    label: 'Capacity (Residents / Rooms)',
    type: 'number',
    required: true,
    defaultValue: 100
  },
  {
    key: 'leadOfficer',
    label: 'Lead Contact Officer',
    type: 'select',
    allowQuickAdd: false,
    placeholder: 'Select Lead Contact Officer from Staff Accounts...',
    options: (ctx: any) => {
      const siteName = ctx?.formData?.name || ctx?.recordName || '';
      return getUserDropdownOptions(ctx?.users, {
        siteName,
        includeRoleInLabel: true,
        onlyActive: true
      });
    }
  },
  {
    key: 'contactNumber',
    label: 'Contact Phone',
    type: 'text',
    placeholder: 'e.g. +44 20 8599 0100'
  },
  {
    key: 'status',
    label: 'Operational Status',
    type: 'select',
    required: true,
    optionCategory: 'propertyStatuses',
    allowQuickAdd: true,
    options: ['Active', 'Under Maintenance'],
    defaultValue: 'Active',
    badgeColors: {
      'Active': 'bg-emerald-100 text-emerald-800',
      'Under Maintenance': 'bg-amber-100 text-amber-800'
    }
  },
  {
    key: 'attachments',
    label: 'Attached Files',
    type: 'text',
    visibleInTable: false,
    renderCell: renderAttachmentCell
  },
  // System metadata
  { key: 'id', label: 'ID', isSystemMetadata: true },
  { key: 'createdAt', label: 'Created At', isSystemMetadata: true },
  { key: 'updatedAt', label: 'Updated At', isSystemMetadata: true }
];
