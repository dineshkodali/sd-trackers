import React from 'react';
import { DEPARTURE_STATUS_VALUES, DEPARTURE_STATUSES } from '../config/departureStatuses';
import { LANGUAGE_OPTIONS } from './languages';
import { GP_PRACTICE_OPTIONS, DISABILITY_CATEGORY_OPTIONS, DEFAULT_DISABILITY_TYPE_OPTIONS } from '../types/masterData';
import { arrivalFieldError, type FieldKey as ArrivalFieldKey } from '../utils/arrivalFormRules';
import { londonToday } from '../utils/operationsRules';
import { TableColumnConfig } from '../types/tableSchema';
import { TableAttachmentCell } from '../components/common/TableAttachmentCell';
import { 
  EscalationRecord, 
  GPAppointmentRecord, 
  RFAWelfareCheckRecord, 
  PublicTransportRecord, 
  DispersalRecord, 
  SDComplianceRecord, 
  BookletCollectionRecord, 
  SDVCSAgency,
  DocumentRecord,
  PropertyLaundryLog,
  PropertyFoodVendorBuffetLog,
  FinanceBill,
  IRRecord,
  FoodWastageRecord,
  DailyRegisterRoom,
  DailyRegisterRecord,
  NewArrivalRecord,
  EvictionRecord,
  WelfareCheckRecord,
  FoodSurveyRecord,
  RoomCheckRecord,
  MHComplaintWelfareRecord,
  DailyLaundryRecord,
  HousekeepingRecord,
  FoodConsumptionReport,
  FoodBoxRequest
} from '../types';

export const renderSchemaAttachmentCell = (val: any, row: any) =>
  React.createElement(TableAttachmentCell, {
    attachments: row?.attachments || (Array.isArray(val) ? val : undefined),
    attachmentUrl: row?.attachmentUrl || row?.attachment_url || row?.fileUrl || row?.file_url || (typeof val === 'string' ? val : undefined)
  });

export const resolveSiteOptions = (ctx: any) => {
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

export const resolveSiteDefault = (ctx: any) => {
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

export const ESCALATIONS_TABLE_COLUMNS: TableColumnConfig<EscalationRecord>[] = [
  { key: 'dateOfIncident', label: 'Date of Incident', type: 'date', required: true, section: 'Incident Details' },
  { key: 'siteName', label: 'Site / Property', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Incident Details' },
  { key: 'suName', label: 'Resident Name', type: 'text', required: true, section: 'Resident Information' },
  { key: 'suPortNassRef', label: 'Port / NASS Ref', type: 'text', section: 'Resident Information' },
  { key: 'personReporting', label: 'Submitted By', type: 'text', section: 'Incident Details' },
  { 
    key: 'incidentType', 
    label: 'Incident Type', 
    type: 'select', 
    optionCategory: 'incidentTypes',
    allowQuickAdd: true,
    options: ['Safeguarding Incident', 'Medical Emergency', 'Verbal / Physical Dispute', 'Missing Person / Absconded', 'Property Damage', 'Mental Health Crisis', 'Anti-Social Behaviour', 'Other'],
    section: 'Incident Details' 
  },
  { 
    key: 'urgency', 
    label: 'Urgency / Risk', 
    type: 'select', 
    optionCategory: 'riskLevels',
    allowQuickAdd: true,
    options: ['Critical', 'High', 'Medium', 'Low'],
    badgeColors: {
      Critical: 'bg-red-200 text-red-900 border border-red-300',
      High: 'bg-red-100 text-red-800 border border-red-200',
      Medium: 'bg-amber-100 text-amber-800 border border-amber-200',
      Low: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    },
    section: 'Incident Details'
  },
  { 
    key: 'wlIssued', 
    label: 'WL Issued', 
    type: 'select', 
    optionCategory: 'wlIssuedStatuses',
    allowQuickAdd: true,
    options: ['No', 'Yes', 'Warning Letter Issued', 'Notice to Quit', 'N/A'],
    badgeColors: {
      Yes: 'bg-red-100 text-red-800',
      'Warning Letter Issued': 'bg-amber-100 text-amber-800',
      'Notice to Quit': 'bg-purple-100 text-purple-800',
      No: 'bg-gray-100 text-gray-700',
      'N/A': 'bg-gray-100 text-gray-600'
    },
    section: 'Action & Multi-Agency'
  },
  { key: 'reportedAuthorities', label: 'Reported Authorities', type: 'text', section: 'Action & Multi-Agency' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    optionCategory: 'escalationStatuses',
    allowQuickAdd: true,
    options: ['Active', 'Under Investigation', 'Awaiting Multi-Agency Review', 'Resolved'],
    badgeColors: {
      Active: 'bg-amber-100 text-amber-800 border border-amber-200',
      'Under Investigation': 'bg-blue-100 text-blue-800 border border-blue-200',
      'Awaiting Multi-Agency Review': 'bg-purple-100 text-purple-800 border border-purple-200',
      Resolved: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    },
    section: 'Action & Multi-Agency'
  },
  { key: 'actionTaken', label: 'Action Taken', type: 'textarea', colSpan: 2, section: 'Action & Multi-Agency' },
  { key: 'incidentNotes', label: 'Incident Notes', type: 'textarea', colSpan: 2, section: 'Incident Details' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const GP_APPOINTMENTS_TABLE_COLUMNS: TableColumnConfig<GPAppointmentRecord>[] = [
  { key: 'roomNo', label: 'Room No', type: 'text', required: true, section: 'Resident & Room' },
  { key: 'portReference', label: 'Port Reference', type: 'text', required: true, section: 'Resident & Room' },
  { key: 'suName', label: 'Service User Name', type: 'text', section: 'Resident & Room' },
  { key: 'siteName', label: 'Hotel Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Resident & Room' },
  { key: 'referralSentOn', label: 'Referral Sent On', type: 'date', section: 'Consultation Details' },
  { key: 'appointmentDate', label: 'Appointment Date', type: 'date', required: true, section: 'Consultation Details' },
  { key: 'timeOfGp', label: 'Time of GP', type: 'text', placeholder: '10:00', section: 'Consultation Details' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    optionCategory: 'gpAppointmentStatuses',
    allowQuickAdd: true,
    options: ['Scheduled', 'Attended', 'Did Not Attend (DNA)', 'Cancelled', 'Rescheduled'],
    badgeColors: {
      Scheduled: 'bg-blue-100 text-blue-800 border border-blue-200',
      Attended: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'Did Not Attend (DNA)': 'bg-red-100 text-red-800 border border-red-200',
      Cancelled: 'bg-gray-100 text-gray-800 border border-gray-200',
      Rescheduled: 'bg-amber-100 text-amber-800 border border-amber-200'
    },
    section: 'Consultation Details'
  },
  { key: 'comments', label: 'Comments / Clinic Notes', type: 'textarea', colSpan: 2, section: 'Consultation Details' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const RFA_WELFARE_TABLE_COLUMNS: TableColumnConfig<RFAWelfareCheckRecord>[] = [
  { key: 'date', label: 'Date', type: 'date', required: true, section: 'Check Details' },
  { key: 'siteName', label: 'Hotel / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Location' },
  { key: 'roomOrFlatNo', label: 'Room / Flat No', type: 'text', required: true, section: 'Location' },
  { key: 'name', label: 'Resident Name', type: 'text', required: true, section: 'Resident Details' },
  { key: 'dob', label: 'Date of Birth', type: 'date', section: 'Resident Details' },
  { 
    key: 'group', 
    label: 'Group', 
    type: 'select', 
    optionCategory: 'welfareResidentGroups',
    allowQuickAdd: true,
    options: ['Single Adult', 'Family', 'Couple', 'Vulnerable Adult'],
    section: 'Resident Details'
  },
  { 
    key: 'gender', 
    label: 'Gender', 
    type: 'select', 
    options: ['Male', 'Female', 'Other'],
    section: 'Resident Details'
  },
  { key: 'portOrNassRef', label: 'Port / NASS Ref', type: 'text', section: 'Resident Details' },
  { key: 'vulnerability', label: 'Vulnerability / Issue', type: 'text', section: 'Check Details' },
  { key: 'actionTaken', label: 'Action Taken', type: 'textarea', colSpan: 2, section: 'Check Details' },
  { key: 'mhTicket', label: 'MH Ticket Ref', type: 'text', section: 'Check Details' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const PUBLIC_TRANSPORT_TABLE_COLUMNS: TableColumnConfig<PublicTransportRecord>[] = [
  { key: 'siteName', label: 'Hotel / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Facility & Staff Context' },
  { key: 'siteManager', label: 'Site Manager', type: 'text', section: 'Facility & Staff Context' },
  { key: 'staffPlace', label: 'Staff Place', type: 'text', section: 'Facility & Staff Context' },
  { key: 'reportingPerson', label: 'Reporting Staff Member', type: 'text', required: true, section: 'Facility & Staff Context' },
  { key: 'approvalUrn', label: 'Approval URN', type: 'text', required: true, section: 'Approval' },
  { key: 'suNames', label: 'Service User Name(s)', type: 'text', required: true, section: 'Traveler Details' },
  { key: 'portRefs', label: 'Port Ref(s)', type: 'text', section: 'Traveler Details' },
  { key: 'accommodationAddress', label: 'Accommodation Address', type: 'text', section: 'Traveler Details' },
  { key: 'appointmentDate', label: 'Appointment Date', type: 'date', required: true, section: 'Journey Details' },
  { key: 'appointmentTime', label: 'Appointment Time', type: 'text', section: 'Journey Details' },
  { key: 'appointmentLocation', label: 'Appointment Location', type: 'text', section: 'Journey Details' },
  { 
    key: 'modeOfTransport', 
    label: 'Mode of Transport', 
    type: 'select', 
    optionCategory: 'transportModes',
    allowQuickAdd: true,
    options: ['Bus', 'Train', 'Underground', 'Tram', 'Taxi', 'Walking'],
    badgeColors: {
      Bus: 'bg-blue-100 text-blue-800',
      Train: 'bg-purple-100 text-purple-800',
      Underground: 'bg-indigo-100 text-indigo-800',
      Tram: 'bg-teal-100 text-teal-800',
      Taxi: 'bg-amber-100 text-amber-800',
      Walking: 'bg-emerald-100 text-emerald-800'
    },
    section: 'Journey Details' 
  },
  { key: 'distanceMiles', label: 'Distance (Miles)', type: 'number', step: 0.1, section: 'Journey Details' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    optionCategory: 'transportApprovalStatuses',
    allowQuickAdd: true,
    options: ['Approved', 'Pending', 'Completed', 'Cancelled'],
    badgeColors: {
      Approved: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      Pending: 'bg-amber-100 text-amber-800 border border-amber-200',
      Completed: 'bg-blue-100 text-blue-800 border border-blue-200',
      Cancelled: 'bg-red-100 text-red-800 border border-red-200'
    },
    section: 'Approval' 
  },
  { key: 'exceptionalCircumstances', label: 'Exceptional Circumstances', type: 'textarea', colSpan: 2, section: 'Approval' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const DISPERSAL_TABLE_COLUMNS: TableColumnConfig<DispersalRecord>[] = [
  { key: 'sno', label: 'S.No', type: 'number', section: 'Dispersal Identification' },
  { key: 'siteName', label: 'Site / Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Dispersal Identification' },
  { key: 'flatRoomNumber', label: 'Flat / Room No', type: 'text', required: true, section: 'Dispersal Identification' },
  { key: 'suName', label: 'Service User Name', type: 'text', required: true, section: 'Dispersal Identification' },
  { key: 'suPortNassRef', label: 'SU Port / NASS Ref', type: 'text', required: true, section: 'Dispersal Identification' },
  { 
    key: 'typeOfDispersal', 
    label: 'Departure Status', 
    type: 'select', 
    required: true,
    optionCategory: 'dispersalTypes',
    allowQuickAdd: true,
    options: DEPARTURE_STATUS_VALUES,
    helperText: DEPARTURE_STATUSES.map(st => `${st.value}: ${st.description}`).join('  •  '),
    defaultValue: 'Dispersed',
    badgeColors: {
      'Absent': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Detained': 'bg-slate-200 text-slate-800 border border-slate-300',
      'Dispersed': 'bg-purple-100 text-purple-800 border border-purple-200',
      'Evicted': 'bg-red-100 text-red-800 border border-red-200',
      'Gone to Contact': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Booking-Social Services': 'bg-blue-100 text-blue-800 border border-blue-200',
      'Move on Completed': 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    },
    section: 'Departure Details' 
  },
  { key: 'reasonForDeparture', label: 'Reason for Departure', type: 'text', section: 'Departure Details' },
  { key: 'dateReceived', label: 'Date Received', type: 'text', section: 'Departure Details' },
  { key: 'dispersalDate', label: 'Dispersal Date', type: 'text', section: 'Departure Details' },
  { 
    key: 'iaExitBriefingCompleted', 
    label: 'IA Exit Briefing', 
    type: 'select', 
    optionCategory: 'dispersalExitStatuses',
    allowQuickAdd: true,
    options: ['Yes', 'No'],
    badgeColors: { Yes: 'bg-emerald-100 text-emerald-800', No: 'bg-red-100 text-red-800' },
    section: 'Compliance Check' 
  },
  { 
    key: 'hoDispersalLetterReceived', 
    label: 'HO Letter Received', 
    type: 'select', 
    optionCategory: 'dispersalLetterStatuses',
    allowQuickAdd: true,
    options: ['Yes', 'No'],
    badgeColors: { Yes: 'bg-emerald-100 text-emerald-800', No: 'bg-red-100 text-red-800' },
    section: 'Compliance Check' 
  },
  { 
    key: 'travelled', 
    label: 'Travelled', 
    type: 'select', 
    optionCategory: 'dispersalTravelStatuses',
    allowQuickAdd: true,
    options: ['Yes', 'No'],
    badgeColors: { Yes: 'bg-emerald-100 text-emerald-800', No: 'bg-red-100 text-red-800' },
    section: 'Departure Details' 
  },
  { key: 'dateLeftProperty', label: 'Date Left Property', type: 'text', section: 'Departure Details' },
  { 
    key: 'incidentWarningCompleted', 
    label: 'Incident Reporting', 
    type: 'select', 
    optionCategory: 'dispersalWarningStatuses',
    allowQuickAdd: false,
    options: ['Yes', 'No'],
    badgeColors: { Yes: 'bg-emerald-100 text-emerald-800', No: 'bg-red-100 text-red-800' },
    section: 'Compliance Check' 
  },
  { key: 'reasonFailedToTravel', label: 'Reason Failed to Travel', type: 'textarea', colSpan: 2, section: 'Exceptions' },
  { key: 'secondDispersalDate', label: '2nd Dispersal Date', type: 'text', section: '2nd Dispersal Cycle' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const SD_COMPLIANCE_TABLE_COLUMNS: TableColumnConfig<SDComplianceRecord>[] = [
  { key: 'srNo', label: 'Sr No', type: 'number', section: 'Audit' },
  { 
    key: 'complianceType', 
    label: 'Compliance Type', 
    type: 'select', 
    optionCategory: 'complianceTypes',
    allowQuickAdd: true,
    options: [
      'Fire Risk Assessment (FRA)',
      'Gas Safety Certificate (CP12)',
      'Electrical Installation Condition Report (EICR)',
      'Emergency Lighting Testing',
      'Fire Alarm & Detection Inspection',
      'Legionella Risk Assessment (LRA)',
      'PAT Testing',
      'Asbestos Management Survey',
      'Lift Inspection (LOLER)',
      'Building Insurance Certificate'
    ],
    required: true,
    section: 'Certification'
  },
  { key: 'siteName', label: 'Site / Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Certification' },
  { key: 'contractorName', label: 'Contractor Name', type: 'text', required: true, section: 'Contractor Information' },
  { key: 'contractorKeyContact', label: 'Contractor Contact', type: 'text', section: 'Contractor Information' },
  { key: 'contractorEmail', label: 'Contractor Email', type: 'text', section: 'Contractor Information' },
  { key: 'issuedDate', label: 'Issued Date', type: 'date', required: true, section: 'Validity & Schedule' },
  { key: 'expiryDate', label: 'Expiry Date', type: 'date', required: true, section: 'Validity & Schedule' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    optionCategory: 'complianceStatuses',
    allowQuickAdd: true,
    options: ['Compliant', 'Expiring Soon', 'Expired', 'In Progress', 'Overdue'],
    badgeColors: {
      Compliant: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'Expiring Soon': 'bg-amber-100 text-amber-800 border border-amber-200',
      Expired: 'bg-red-100 text-red-800 border border-red-200',
      'In Progress': 'bg-blue-100 text-blue-800 border border-blue-200',
      Overdue: 'bg-red-200 text-red-900 border border-red-300'
    },
    section: 'Validity & Schedule'
  },
  { key: 'actionTaken', label: 'Action Taken', type: 'textarea', colSpan: 2, section: 'Validity & Schedule' },
  { key: 'previousContractor', label: 'Previous Contractor', type: 'text', section: 'Contractor Information' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const BOOKLETS_TABLE_COLUMNS: TableColumnConfig<BookletCollectionRecord>[] = [
  { key: 'hotelName', label: 'Hotel / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Location & Agent' },
  { key: 'agentName', label: 'Agent / Provider', type: 'text', required: true, section: 'Location & Agent' },
  { key: 'bookletType', label: 'Booklet Type', type: 'text', required: true, section: 'Booklet Details' },
  { key: 'language', label: 'Language', type: 'select', options: LANGUAGE_OPTIONS, allowQuickAdd: false, required: true, section: 'Booklet Details' },
  { key: 'numberForCollection', label: 'Target / To Collect', type: 'number', required: true, section: 'Quantities' },
  { key: 'collectedBooklets', label: 'Collected Booklets', type: 'number', section: 'Quantities' },
  { key: 'bookletsReceived', label: 'Booklets Received', type: 'number', section: 'Quantities' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    optionCategory: 'bookletStatuses',
    allowQuickAdd: true,
    options: ['Pending Collection', 'Partially Collected', 'Received at Site'],
    badgeColors: {
      'Pending Collection': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Partially Collected': 'bg-blue-100 text-blue-800 border border-blue-200',
      'Received at Site': 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    },
    section: 'Quantities'
  },
  { key: 'notes', label: 'Notes', type: 'textarea', colSpan: 2, section: 'Booklet Details' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const VCS_AGENCIES_TABLE_COLUMNS: TableColumnConfig<SDVCSAgency>[] = [
  { key: 'agencyName', label: 'Agency / Organization', type: 'text', required: true, section: 'Organization' },
  { 
    key: 'category', 
    label: 'Category', 
    type: 'select', 
    optionCategory: 'vcsCategories',
    allowQuickAdd: true,
    options: [
      'Charity & Welfare',
      'Food & Nutrition',
      'Family & Children',
      'ESOL & Education',
      'Faith & Community',
      'Advocacy & Legal',
      'Statutory / Council'
    ],
    required: true,
    section: 'Organization'
  },
  { key: 'hotelName', label: 'Hotel / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Organization' },
  { key: 'servicesProvided', label: 'Services Provided', type: 'text', required: true, section: 'Services & Support' },
  { key: 'contactPerson', label: 'Contact Person', type: 'text', section: 'Contact Details' },
  { key: 'contactNumber', label: 'Contact Number', type: 'text', section: 'Contact Details' },
  { key: 'email', label: 'Email Address', type: 'text', section: 'Contact Details' },
  { key: 'address', label: 'Address', type: 'text', section: 'Contact Details' },
  { key: 'notes', label: 'Notes', type: 'textarea', colSpan: 2, section: 'Services & Support' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const DOCUMENTS_TABLE_COLUMNS: TableColumnConfig<DocumentRecord>[] = [
  { key: 'documentTitle', label: 'Document Title', type: 'text', required: true, section: 'Document Info' },
  { key: 'site', label: 'Hotel / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Document Info' },
  { key: 'suName', label: 'Resident / Property', type: 'text', section: 'Resident Association' },
  { key: 'refNumber', label: 'Port Ref / Property Ref', type: 'text', section: 'Resident Association' },
  { 
    key: 'category', 
    label: 'Category', 
    type: 'select', 
    optionCategory: 'documentCategories',
    allowQuickAdd: true,
    options: [
      'Risk Assessment',
      'Incident Report',
      'Medical Assessment',
      'Safeguarding Details',
      'Police Report',
      'Compliance Certificate',
      'Legal Notice'
    ],
    section: 'Document Info'
  },
  { 
    key: 'fileFormat', 
    label: 'Format', 
    type: 'select', 
    optionCategory: 'fileFormats',
    allowQuickAdd: true,
    options: ['PDF', 'DOCX', 'XLSX', 'JPG', 'PNG'],
    section: 'File Details'
  },
  { 
    key: 'confidentiality', 
    label: 'Confidentiality', 
    type: 'select', 
    optionCategory: 'documentConfidentialities',
    allowQuickAdd: true,
    options: ['General', 'Restricted', 'Strictly Confidential'],
    badgeColors: {
      General: 'bg-blue-100 text-blue-800',
      Restricted: 'bg-amber-100 text-amber-800',
      'Strictly Confidential': 'bg-red-100 text-red-800'
    },
    section: 'Security & Access'
  },
  { key: 'uploadedBy', label: 'Uploaded By', type: 'text', section: 'Audit' },
  { key: 'uploadDate', label: 'Upload Date', type: 'date', section: 'Audit' },
  { key: 'notes', label: 'Notes', type: 'textarea', colSpan: 2, section: 'Document Info' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const PROPERTY_LAUNDRY_TABLE_COLUMNS: TableColumnConfig<PropertyLaundryLog>[] = [
  { key: 'site', label: 'Property / Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Property & Period' },
  { 
    key: 'periodType', 
    label: 'Log Type', 
    type: 'select', 
    optionCategory: 'laundryPeriodTypes',
    allowQuickAdd: true,
    options: ['Weekly', 'Monthly'], 
    defaultValue: 'Weekly', 
    badgeColors: {
      Weekly: 'bg-teal-100 text-teal-900 border border-teal-200',
      Monthly: 'bg-purple-100 text-purple-900 border border-purple-200'
    },
    section: 'Property & Period' 
  },
  { key: 'periodLabel', label: 'Log Period', type: 'text', required: true, section: 'Property & Period' },
  { key: 'dirtyLaundrySent', label: 'Dirty Laundry Sent', type: 'number', required: true, section: 'Intake Figures' },
  { key: 'cleanLaundryReturned', label: 'Clean Laundry Returned', type: 'number', required: true, section: 'Intake Figures' },
  { key: 'discrepanciesCount', label: 'Discrepancies', type: 'number', section: 'Variance & Reconciliations' },
  { 
    key: 'hasDiscrepancy', 
    label: 'Discrepancy Status', 
    type: 'select', 
    optionCategory: 'discrepancyStatuses',
    allowQuickAdd: true,
    options: ['No', 'Yes'], 
    badgeColors: {
      Yes: 'bg-amber-100 text-amber-900 border border-amber-300',
      No: 'bg-emerald-50 text-emerald-800 border border-emerald-200'
    },
    section: 'Variance & Reconciliations' 
  },
  { key: 'discrepancyDetails', label: 'Discrepancy Details', type: 'textarea', colSpan: 2, section: 'Variance & Reconciliations' },
  { key: 'remarksActionsTaken', label: 'Remarks / Actions Taken', type: 'textarea', colSpan: 2, section: 'Variance & Reconciliations' },
  { key: 'loggedBy', label: 'Staff / Auditor', type: 'text', section: 'Audit Information' },
  { key: 'startDate', label: 'Date From', type: 'date', section: 'Period Dates' },
  { key: 'endDate', label: 'Date To', type: 'date', section: 'Period Dates' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const FOOD_VENDOR_BUFFET_TABLE_COLUMNS: TableColumnConfig<PropertyFoodVendorBuffetLog>[] = [
  { 
    key: 'vendor', 
    label: 'Food Vendor', 
    type: 'select', 
    optionCategory: 'foodVendors',
    allowQuickAdd: true,
    required: true, 
    options: ['A&M', 'Freshbite', '9 Cuisines', 'Sands'],
    defaultValue: 'A&M',
    badgeColors: {
      'A&M': 'bg-orange-100 text-orange-900 border border-orange-200',
      'Freshbite': 'bg-emerald-100 text-emerald-900 border border-emerald-200',
      '9 Cuisines': 'bg-blue-100 text-blue-900 border border-blue-200',
      'Sands': 'bg-purple-100 text-purple-900 border border-purple-200'
    },
    section: 'Vendor & Property'
  },
  { key: 'site', label: 'Property / Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Vendor & Property' },
  { key: 'weekRange', label: 'Week Range', type: 'text', required: true, section: 'Schedule Details' },
  { key: 'startDate', label: 'Date From', type: 'date', required: true, section: 'Schedule Details' },
  { key: 'endDate', label: 'Date To', type: 'date', required: true, section: 'Schedule Details' },
  { key: 'notes', label: 'Compliance & Quality Notes', type: 'textarea', colSpan: 2, section: 'Audit & Compliance' },
  { key: 'lastUpdatedBy', label: 'Audited By', type: 'text', section: 'Audit & Compliance' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Attachments & Evidence', renderCell: renderSchemaAttachmentCell }
];

export const FINANCE_STATUS_BADGE_CLASSES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-700 border-gray-300',
  submitted: 'bg-purple-100 text-purple-800 border-purple-300',
  under_review: 'bg-blue-100 text-blue-800 border-blue-300',
  verification_pending: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  query_raised: 'bg-amber-100 text-amber-800 border-amber-300',
  awaiting_approval: 'bg-violet-100 text-violet-800 border-violet-300',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  rejected: 'bg-rose-100 text-rose-800 border-rose-300',
  payment_pending: 'bg-sky-100 text-sky-800 border-sky-300',
  partially_paid: 'bg-cyan-100 text-cyan-800 border-cyan-300',
  paid: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  reconciliation_pending: 'bg-orange-100 text-orange-800 border-orange-300',
  reconciled: 'bg-teal-100 text-teal-800 border-teal-300',
  cancelled: 'bg-gray-200 text-gray-600 border-gray-400'
};

export const FINANCE_INVOICES_TABLE_COLUMNS: TableColumnConfig<FinanceBill>[] = [
  { key: 'billNumber', label: 'Bill / Invoice #', type: 'text', required: true, section: 'Invoice Details' },
  { key: 'siteId', label: 'Site / Property', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Property & Supplier' },
  { key: 'vendorName' as any, label: 'Supplier / Vendor', type: 'text', section: 'Property & Supplier' },
  { key: 'purchaseReference', label: 'PO / Ref #', type: 'text', section: 'Invoice Details' },
  { key: 'billDate', label: 'Invoice Date', type: 'date', required: true, section: 'Schedule & Amounts' },
  { key: 'dueDate', label: 'Due Date', type: 'date', section: 'Schedule & Amounts' },
  { key: 'subtotal', label: 'Subtotal (£)', type: 'number', section: 'Schedule & Amounts' },
  { key: 'taxAmount', label: 'VAT / Tax (£)', type: 'number', section: 'Schedule & Amounts' },
  { key: 'totalAmount', label: 'Total (£)', type: 'number', required: true, section: 'Schedule & Amounts' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    options: ['draft', 'submitted', 'under_review', 'verification_pending', 'query_raised', 'awaiting_approval', 'approved', 'rejected', 'payment_pending', 'partially_paid', 'paid', 'reconciled', 'cancelled'],
    badgeColors: FINANCE_STATUS_BADGE_CLASSES,
    section: 'Status & Governance'
  },
  { key: 'submitterName' as any, label: 'Submitted By', type: 'text', section: 'Status & Governance' },
  { key: 'finalApprovedByName' as any, label: 'Finance Sign-off', type: 'text', section: 'Status & Governance' }
];

export const FINANCE_CREDIT_CARD_TABLE_COLUMNS: TableColumnConfig<FinanceBill>[] = [
  { key: 'billNumber', label: 'Receipt / Ref #', type: 'text', section: 'Details' },
  { key: 'siteId', label: 'Site / Property', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Location' },
  { key: 'vendorName' as any, label: 'Merchant / Store', type: 'text', section: 'Merchant' },
  { key: 'billDate', label: 'Transaction Date', type: 'date', required: true, section: 'Details' },
  { key: 'totalAmount', label: 'Amount (£)', type: 'number', required: true, section: 'Details' },
  { key: 'description', label: 'Expense Reason', type: 'textarea', colSpan: 2, section: 'Details' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    options: ['draft', 'submitted', 'under_review', 'query_raised', 'awaiting_approval', 'approved', 'rejected', 'paid', 'reconciled'],
    badgeColors: FINANCE_STATUS_BADGE_CLASSES,
    section: 'Governance'
  },
  { key: 'submitterName' as any, label: 'Cardholder / Staff', type: 'text', section: 'Governance' }
];

export const FINANCE_DELIVERY_NOTES_TABLE_COLUMNS: TableColumnConfig<FinanceBill>[] = [
  { key: 'billNumber', label: 'Delivery Note #', type: 'text', required: true, section: 'Delivery Details' },
  { key: 'siteId', label: 'Delivery Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Location' },
  { key: 'vendorName' as any, label: 'Supplier / Courier', type: 'text', section: 'Delivery Details' },
  { key: 'purchaseReference', label: 'PO Reference', type: 'text', section: 'Delivery Details' },
  { key: 'billDate', label: 'Delivery Date', type: 'date', required: true, section: 'Delivery Details' },
  { key: 'totalAmount', label: 'Invoice Value (£)', type: 'number', section: 'Details' },
  { 
    key: 'status', 
    label: 'Verification Status', 
    type: 'select', 
    options: ['submitted', 'under_review', 'verification_pending', 'query_raised', 'awaiting_approval', 'approved', 'reconciled'],
    badgeColors: FINANCE_STATUS_BADGE_CLASSES,
    section: 'Verification'
  },
  { key: 'submitterName' as any, label: 'Received By', type: 'text', section: 'Verification' },
  { key: 'description', label: 'Goods / Condition Notes', type: 'textarea', colSpan: 2, section: 'Delivery Details' }
];

export const FINANCE_APPROVALS_TABLE_COLUMNS: TableColumnConfig<FinanceBill>[] = [
  { key: 'billNumber', label: 'Bill Reference', type: 'text', required: true, section: 'Invoice Details' },
  { key: 'siteId', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Property' },
  { key: 'vendorName' as any, label: 'Payee / Vendor', type: 'text', section: 'Payee' },
  { key: 'billType', label: 'Type', type: 'text', section: 'Invoice Details' },
  { key: 'billDate', label: 'Bill Date', type: 'date', section: 'Schedule' },
  { key: 'dueDate', label: 'Due Date', type: 'date', section: 'Schedule' },
  { key: 'totalAmount', label: 'Payable (£)', type: 'number', required: true, section: 'Amounts' },
  { 
    key: 'status', 
    label: 'Workflow Stage', 
    type: 'select', 
    options: ['submitted', 'under_review', 'verification_pending', 'query_raised', 'awaiting_approval', 'approved', 'rejected'],
    badgeColors: FINANCE_STATUS_BADGE_CLASSES,
    section: 'Approval Status'
  },
  { key: 'submitterName' as any, label: 'Submitted By', type: 'text', section: 'Submitter' },
  { key: 'finalApprovedByName' as any, label: 'Approved By', type: 'text', section: 'Approval Status' }
];

export const IR_TRACKER_TABLE_COLUMNS: TableColumnConfig<IRRecord>[] = [
  { key: 'site', label: 'SITE', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Incident Information' },
  { key: 'date', label: 'DATE', type: 'date', required: true, section: 'Incident Information' },
  { key: 'suName', label: 'SU NAME', type: 'text', required: true, section: 'Incident Information' },
  { key: 'portRef', label: 'Port Ref', type: 'text', section: 'Incident Information' },
  { key: 'incidentTime', label: 'Incident Time', type: 'text', placeholder: 'HH:MM e.g. 14:30', section: 'Incident Information' },
  { key: 'witnesses', label: 'Witnesses (Security, Welfare, Managers, SUs, etc.)', type: 'textarea', colSpan: 2, placeholder: 'Enter names & roles of witnesses (e.g. John Doe - Security, Jane Smith - Welfare, Sarah - Manager, SU Port Ref)', section: 'Incident Information' },
  { key: 'irSummary', label: 'IR SUMMARY', type: 'textarea', required: true, colSpan: 2, section: 'Incident Information' },
  { key: 'followUp', label: 'Follow-Up (actions taken after the incident)', type: 'textarea', colSpan: 2, section: 'Follow-Up & Updates' },
  { key: 'followUpDate', label: 'Follow-Up Date', type: 'date', section: 'Follow-Up & Updates' },
  { key: 'followUpBy', label: 'Follow-Up By (staff member)', type: 'text', section: 'Follow-Up & Updates' },
  { key: 'updates', label: 'Updates (further developments)', type: 'textarea', colSpan: 2, section: 'Follow-Up & Updates' },
  { key: 'updatesDate', label: 'Update Date', type: 'date', section: 'Follow-Up & Updates' },
  { key: 'updatesBy', label: 'Updated By (staff member)', type: 'text', section: 'Follow-Up & Updates' },
  { key: 'inFor1stReview', label: 'IN for 1st review', type: 'text', placeholder: 'YYYY-MM-DD HH:MM', section: 'First Review' },
  { key: 'ct1stReview', label: 'CT 1ST Review', type: 'text', placeholder: 'YYYY-MM-DD HH:MM', section: 'First Review' },
  { key: 'inFor2ndReview', label: 'In for 2nd review', type: 'text', placeholder: 'YYYY-MM-DD HH:MM', section: 'Second Review' },
  { key: 'ct2ndReview', label: 'CT 2nd review', type: 'text', placeholder: 'YYYY-MM-DD HH:MM', section: 'Second Review' },
  { 
    key: 'submittedToCrh', 
    label: 'Submitted to CRH', 
    type: 'select', 
    optionCategory: 'crhSubmissionStatuses',
    allowQuickAdd: true,
    options: ['Pending', 'Submitted', 'Under Review', 'CRH Approved', 'CRH Rejected', 'Not Applicable'],
    badgeColors: {
      'Submitted': 'bg-blue-100 text-blue-800 border border-blue-200',
      'CRH Approved': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'Pending': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Under Review': 'bg-purple-100 text-purple-800 border border-purple-200',
      'CRH Rejected': 'bg-red-100 text-red-800 border border-red-200',
      'Not Applicable': 'bg-gray-100 text-gray-700'
    },
    section: 'CRH Submission & Attachments'
  },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'CRH Submission & Attachments', renderCell: renderSchemaAttachmentCell }
];

export const FOOD_WASTAGE_TABLE_COLUMNS: TableColumnConfig<FoodWastageRecord>[] = [
  { key: 'site', label: 'SITE', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Wastage Information' },
  { key: 'date', label: 'DATE', type: 'date', required: true, section: 'Wastage Information' },
  { key: 'mealType' as any, label: 'MEAL TYPE', type: 'select', required: true, options: ['Breakfast', 'Lunch', 'Dinner'], defaultValue: 'Lunch', section: 'Wastage Information' },
  { key: 'foodWastage', label: 'FOOD ITEM', type: 'text', required: true, placeholder: 'e.g. Rice, Chicken Curry, Pasta', section: 'Wastage Information' },
  { key: 'quantity', label: 'QUANTITY WASTED', type: 'text', required: true, placeholder: 'e.g. 5 kg, 12 portions, 3 trays', section: 'Wastage Information' },
  { key: 'unit' as any, label: 'UNIT', type: 'select', options: ['kg', 'grams', 'litres', 'portions', 'trays'], defaultValue: 'kg', section: 'Wastage Information' },
  { key: 'comments', label: 'REMARKS', type: 'textarea', colSpan: 2, section: 'Wastage Information' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Wastage Information', renderCell: renderSchemaAttachmentCell }
];

export const ROOM_LIST_TABLE_COLUMNS: TableColumnConfig<DailyRegisterRoom>[] = [
  { key: 'date', label: 'Date', type: 'date', section: 'Room Inventory' },
  { key: 'hotel', label: 'Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Room Inventory' },
  { key: 'roomNo', label: 'Room No.', type: 'text', required: true, section: 'Room Inventory' },
  { key: 'floor', label: 'Floor', type: 'text', section: 'Room Inventory' },
  { key: 'roomType', label: 'Room Type', type: 'select', options: ['Single', 'Double', 'Twin', 'Family', 'Accessible', 'Studio'], section: 'Room Inventory' },
  { key: 'currentMaxOccupancy', label: 'Current Max Occupancy', type: 'number', section: 'Occupancy & Bedspaces' },
  { key: 'currentOccupancy', label: 'Current Occupancy', type: 'number', section: 'Occupancy & Bedspaces' },
  { key: 'suCohort', label: 'SU Cohort', type: 'select', options: ['Single Male', 'Single Female', 'Family', 'Couples', 'Mother & Baby', 'Vulnerable Adult'], section: 'Occupancy & Bedspaces' },
  { key: 'bedspacesAvailable', label: 'Bedspaces Available', type: 'number', section: 'Occupancy & Bedspaces' },
  { key: 'voidBedspaces', label: 'Void Bedspaces', type: 'number', section: 'Void Status' },
  { key: 'voidReason', label: 'Void Reason', type: 'textarea', section: 'Void Status' },
  { key: 'sizeSqm', label: 'Size of Room (sq. metre, excluding bathroom)', type: 'number', section: 'Capacity & Physical Specifications' },
  { key: 'maxRoomType', label: 'Max Room Type (Room Size & Inventory)', type: 'text', section: 'Capacity & Physical Specifications' },
  { key: 'potentialMaxCapacity', label: 'Potential Max Capacity', type: 'number', section: 'Capacity & Physical Specifications' },
  { key: 'stepsToIncreaseCapacity', label: 'Steps to Increase Capacity', type: 'textarea', colSpan: 2, section: 'Capacity & Physical Specifications' }
];

export const DAILY_REGISTER_TABLE_COLUMNS: TableColumnConfig<DailyRegisterRecord>[] = [
  { key: 'roomNo', label: 'Room No.', type: 'text', required: true, section: 'Room & Beds' },
  { key: 'floor', label: 'Floor', type: 'text', section: 'Room & Beds' },
  { key: 'roomMakeup', label: 'Room Makeup', type: 'text', section: 'Room & Beds' },
  { key: 'singleBed', label: 'Single Bed', type: 'number', section: 'Room & Beds' },
  { key: 'doubleBed', label: 'Double Bed', type: 'number', section: 'Room & Beds' },
  { key: 'singleBunk', label: 'Single Bunk', type: 'number', section: 'Room & Beds' },
  { key: 'doubleBunk', label: 'Double Bunk', type: 'number', section: 'Room & Beds' },
  { key: 'cot', label: 'Cot', type: 'number', section: 'Room & Beds' },
  { key: 'suMakeup', label: 'SU Make Up', type: 'text', section: 'Resident Profile' },
  { key: 'portRef', label: 'Port Ref', type: 'text', required: true, section: 'Resident Profile' },
  { key: 'name', label: 'Name', type: 'text', required: true, section: 'Resident Profile' },
  { key: 'checkInDate', label: 'Check In Date', type: 'date', required: true, section: 'Resident Profile' },
  { key: 'contactNo', label: 'Contact No.', type: 'text', section: 'Resident Profile' },
  { key: 'email', label: 'Email', type: 'text', section: 'Resident Profile' },
  { key: 'dob', label: 'D.O.B.', type: 'date', section: 'Demographics' },
  { key: 'age', label: 'Age', type: 'number', section: 'Demographics' },
  { key: 'ageGroup', label: 'Age Group', type: 'select', options: ['0-17', '18-25', '26-40', '41-60', '60+'], section: 'Demographics' },
  { key: 'nationality', label: 'Nationality', type: 'text', section: 'Demographics' },
  { key: 'language', label: 'Language', type: 'select', options: LANGUAGE_OPTIONS, allowQuickAdd: false, section: 'Demographics' },
  { key: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other', 'Prefer not to say'], section: 'Demographics' },
  { key: 'aspenCard', label: 'Aspen Card', type: 'text', helperText: 'Leave blank if the guest has no Aspen card. New Arrivals entries with the same Port Ref are used when this is blank.', section: 'Demographics' },
  { key: 'suComments', label: 'SU Comments', type: 'textarea', colSpan: 2, section: 'Operational Notes' },
  { key: 'availableToBook', label: 'Available to Book', type: 'select', options: ['Yes', 'No'], section: 'Occupancy Controls' },
  { key: 'isVoid', label: 'Void', type: 'select', options: ['Yes', 'No'], section: 'Occupancy Controls' },
  { key: 'voidReason', label: 'Void Reason', type: 'text', section: 'Occupancy Controls' },
  { key: 'maintenanceDateFrom', label: 'Maintenance Date From', type: 'date', section: 'Occupancy Controls' },
  { key: 'allocationToBeReviewed', label: 'Allocation to be Reviewed', type: 'select', options: ['Yes', 'No'], section: 'Occupancy Controls' },
  { key: 'occupied', label: 'Occupied', type: 'select', options: ['Yes', 'No'], required: true, section: 'Occupancy Controls' }
];

/**
 * New Arrival form, in the order staff work through it:
 *   1 Identity -> 2 Contact -> 3 Arrival & allocation -> 4 Disability -> 5 GP & healthcare -> 6 Safeguarding, diet & booking
 * Every field is checked by utils/arrivalFormRules.ts (the same rules clean the values on save). Sections 4-6 are saved to the
 * Service User's profile and are kept out of the arrivals table and view (see NewArrivalRecord).
 */
const arrivalCheck = (key: ArrivalFieldKey) => (value: any, form: Record<string, any>) => arrivalFieldError(key, value, form, londonToday());
const noneLike = (v: unknown) => ['', 'none', 'no', 'n/a', 'na', 'nil'].includes(String(v ?? '').trim().toLowerCase());
const PROFILE_ONLY = { visibleInTable: false, visibleInView: false } as const;

export const NEW_ARRIVALS_TABLE_COLUMNS: TableColumnConfig<NewArrivalRecord>[] = [
  // 1. Identity
  { key: 'portReference', label: 'Port Reference', type: 'text', required: true, placeholder: 'MST/9412027', section: '1. Identity', validate: arrivalCheck('portReference') },
  { key: 'name', label: 'Full Name', type: 'text', required: true, section: '1. Identity', validate: arrivalCheck('name') },
  { key: 'dob', label: 'Date of Birth', type: 'date', section: '1. Identity', validate: arrivalCheck('dob') },
  { key: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other', 'Prefer not to say'], fixedOptions: true, ...PROFILE_ONLY, section: '1. Identity' },
  { key: 'country', label: 'Country', type: 'text', section: '1. Identity', validate: arrivalCheck('country') },
  { key: 'language', label: 'Language', type: 'select', options: LANGUAGE_OPTIONS, allowQuickAdd: false, section: '1. Identity', validate: arrivalCheck('language') },
  // 2. Contact
  { key: 'contactNumber', label: 'Contact Number', type: 'text', placeholder: '07123 456789', section: '2. Contact', validate: arrivalCheck('contactNumber') },
  { key: 'email', label: 'Email', type: 'text', placeholder: 'name@example.com', section: '2. Contact', validate: arrivalCheck('email') },
  // 3. Arrival & allocation
  { key: 'checkInDate', label: 'Check-in Date', type: 'date', required: true, defaultValue: () => londonToday(), section: '3. Arrival & Allocation', validate: arrivalCheck('checkInDate') },
  { key: 'hotel', label: 'Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: '3. Arrival & Allocation' },
  { key: 'room', label: 'Room', type: 'text', section: '3. Arrival & Allocation', validate: arrivalCheck('room') },
  { key: 'aspenCard', label: 'Aspen Card', type: 'text', section: '3. Arrival & Allocation', validate: arrivalCheck('aspenCard') },
  {
    key: 'status',
    label: 'Arrival Status',
    type: 'select',
    options: ['Arrived', 'Pending Room Assignment', 'Checked In', 'Transferred', 'Cancelled'],
    badgeColors: {
      'Arrived': 'bg-blue-100 text-blue-800',
      'Pending Room Assignment': 'bg-amber-100 text-amber-800',
      'Checked In': 'bg-emerald-100 text-emerald-800',
      'Transferred': 'bg-purple-100 text-purple-800',
      'Cancelled': 'bg-gray-100 text-gray-700'
    },
    section: '3. Arrival & Allocation'
  },
  // 4. Disability (saved to the Service User profile: service_users.disability_category / disability_type)
  {
    key: 'disabilityCategory', label: 'Disability Category', type: 'select', options: [...DISABILITY_CATEGORY_OPTIONS], optionCategory: 'disabilityCategories', allowQuickAdd: true,
    defaultValue: 'None', ...PROFILE_ONLY, section: '4. Disability', helperText: 'Choose None if there is no disability. Saved to the Service User profile.',
    validate: arrivalCheck('disabilityCategory'),
    onValueChange: v => (noneLike(v) ? { disabilityType: '' } : undefined)
  },
  {
    key: 'disabilityType', label: 'Disability Type / Specification', type: 'select', options: [...DEFAULT_DISABILITY_TYPE_OPTIONS], optionCategory: 'disabilityTypes', allowQuickAdd: true,
    placeholder: 'Select type', ...PROFILE_ONLY, section: '4. Disability', helperText: 'Required when a category is chosen.', validate: arrivalCheck('disabilityType')
  },
  // 5. GP & healthcare
  { key: 'gpRegistered', label: 'GP Registered', type: 'select', options: ['Yes', 'No'], fixedOptions: true, ...PROFILE_ONLY, section: '5. GP & Healthcare', validate: arrivalCheck('gpRegistered'), onValueChange: v => (v === 'No' ? { gpPractice: '' } : undefined) },
  { key: 'gpPractice', label: 'GP Practice', type: 'select', options: [...GP_PRACTICE_OPTIONS], optionCategory: 'gpPractices', allowQuickAdd: true, placeholder: 'Select GP practice', ...PROFILE_ONLY, section: '5. GP & Healthcare', helperText: 'The surgery the resident is registered with. Fills the profile only if none is recorded.', validate: arrivalCheck('gpPractice') },
  { key: 'pharmacy', label: 'Registered Pharmacy', type: 'select', options: [], optionCategory: 'gpPharmacies', allowQuickAdd: true, placeholder: 'Select pharmacy', ...PROFILE_ONLY, section: '5. GP & Healthcare', helperText: 'A pharmacy, from its own list (not the GP list). Use + Add if it is not listed.', validate: arrivalCheck('pharmacy') },
  { key: 'nhsNumber', label: 'NHS Number', type: 'text', placeholder: '943 476 5919', ...PROFILE_ONLY, section: '5. GP & Healthcare', helperText: '10 digits with a valid check digit. Saved to the GP details and shown masked on the profile.', validate: arrivalCheck('nhsNumber') },
  // 6. Safeguarding, diet & booking
  { key: 'suComments', label: 'SU Comments (e.g. Safeguarding)', type: 'textarea', colSpan: 2, ...PROFILE_ONLY, section: '6. Safeguarding, Diet & Booking', helperText: 'Added to the Safeguarding notes on the profile. Existing notes are kept.', validate: arrivalCheck('suComments') },
  { key: 'dietaryRequirements', label: 'Dietary Requirements', type: 'textarea', colSpan: 2, ...PROFILE_ONLY, section: '6. Safeguarding, Diet & Booking', helperText: 'One per line, e.g. Halal, Nut allergy (up to 20). Added to the dietary requirements on the profile.', validate: arrivalCheck('dietaryRequirements') },
  { key: 'availableToBook', label: 'Available to Book', type: 'select', options: ['Yes', 'No'], fixedOptions: true, defaultValue: 'No', ...PROFILE_ONLY, section: '6. Safeguarding, Diet & Booking' }
];

export const EVICTION_TABLE_COLUMNS: TableColumnConfig<EvictionRecord>[] = [
  { key: 'hotel', label: 'Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Eviction Details' },
  { key: 'roomNo', label: 'Room No.', type: 'text', section: 'Eviction Details' },
  { key: 'suName', label: 'SU Name', type: 'text', required: true, section: 'Resident Details' },
  { key: 'portRef', label: 'Port Ref', type: 'text', required: true, section: 'Resident Details' },
  { key: 'noticeDate', label: 'Notice Date', type: 'date', section: 'Eviction Timeline' },
  { key: 'evictionDate', label: 'Eviction Date', type: 'date', required: true, section: 'Eviction Timeline' },
  { key: 'evictionReason', label: 'Eviction Reason', type: 'textarea', required: true, section: 'Eviction Details' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    options: ['Notice Issued', 'Pending Appeal', 'Evicted', 'Cancelled'],
    badgeColors: {
      'Notice Issued': 'bg-amber-100 text-amber-800',
      'Pending Appeal': 'bg-purple-100 text-purple-800',
      'Evicted': 'bg-red-100 text-red-800',
      'Cancelled': 'bg-gray-100 text-gray-700'
    },
    section: 'Eviction Timeline' 
  },
  { key: 'notes', label: 'Notes', type: 'textarea', colSpan: 2, section: 'Eviction Details' }
];

export const WELFARE_CHECKS_TABLE_COLUMNS: TableColumnConfig<WelfareCheckRecord>[] = [
  { key: 'checkDatetime', label: 'Date & Time', type: 'text', required: true, section: 'Check Details' },
  { key: 'portReference', label: 'Port Ref', type: 'text', required: true, section: 'Resident Details' },
  { key: 'flatNumber', label: 'Flat / Room No', type: 'text', section: 'Check Details' },
  { key: 'siteName', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Check Details' },
  { key: 'officerName', label: 'Conducting Officer', type: 'text', section: 'Check Details' },
  { key: 'locationType', label: 'Location', type: 'text', section: 'Contact & Engagement' },
  { key: 'contactMethod', label: 'Contact Method', type: 'text', section: 'Contact & Engagement' },
  { key: 'wantsWelfareEngagement', label: 'Engagement Agreed', type: 'checkbox', section: 'Contact & Engagement' },
  { key: 'familyOrIndividual', label: 'Family/Individual', type: 'text', section: 'Contact & Engagement' },
  { key: 'gpRegistered', label: 'GP Registered', type: 'checkbox', section: 'Health' },
  { key: 'physicalHealthChange', label: 'Health Change', type: 'checkbox', section: 'Health' },
  { key: 'mentalHealthChange', label: 'Mental Health Change', type: 'checkbox', section: 'Welfare' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    options: ['Completed', 'Issues Identified', 'Follow-up Required'],
    badgeColors: {
      'Completed': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'Issues Identified': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Follow-up Required': 'bg-red-100 text-red-800 border border-red-200'
    },
    section: 'General' 
  },
  { key: 'maintenanceIssues', label: 'Maintenance Issues', type: 'textarea', section: 'Maintenance' },
  { key: 'otherWelfareIssues', label: 'Welfare Notes', type: 'textarea', section: 'Welfare' }
];

export const FOOD_SURVEYS_TABLE_COLUMNS: TableColumnConfig<FoodSurveyRecord>[] = [
  { key: 'createdAt', label: 'Survey Date', type: 'date', section: 'Survey Details' },
  { key: 'siteName', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Survey Details' },
  { key: 'portReference', label: 'Port Ref', type: 'text', required: true, section: 'Survey Details' },
  { key: 'houseOfficerName', label: 'House Officer', type: 'text', section: 'Survey Details' },
  { 
    key: 'overallFoodRating', 
    label: 'Overall Rating', 
    type: 'select', 
    options: ['Excellent', 'Very good', 'Good', 'Fair', 'Poor'],
    badgeColors: {
      'Excellent': 'bg-emerald-100 text-emerald-800',
      'Very good': 'bg-teal-100 text-teal-800',
      'Good': 'bg-blue-100 text-blue-800',
      'Fair': 'bg-amber-100 text-amber-800',
      'Poor': 'bg-red-100 text-red-800'
    },
    section: 'Ratings' 
  },
  { key: 'overallFoodQuality', label: 'Food Quality', type: 'select', options: ['Excellent', 'Very good', 'Good', 'Fair', 'Poor'], section: 'Ratings' },
  { key: 'serverQuality', label: 'Server Quality', type: 'select', options: ['Excellent', 'Very good', 'Good', 'Fair', 'Poor'], section: 'Service' },
  { key: 'diningAreaCleanliness', label: 'Cleanliness', type: 'select', options: ['Excellent', 'Very good', 'Good', 'Fair', 'Poor'], section: 'Service' },
  { key: 'menuDiversity', label: 'Menu Diversity', type: 'select', options: ['Excellent', 'Very good', 'Good', 'Fair', 'Poor'], section: 'Ratings' },
  { key: 'favouriteDish', label: 'Liked Most', type: 'text', section: 'Feedback' },
  { key: 'leastFavouriteDish', label: 'Liked Least', type: 'text', section: 'Feedback' },
  { key: 'suggestedDishes', label: 'Suggestions', type: 'textarea', section: 'Feedback' },
  { key: 'dietaryRequirements', label: 'Dietary Requirements', type: 'text', section: 'Feedback' }
];

export const ROOM_CHECKS_TABLE_COLUMNS: TableColumnConfig<RoomCheckRecord>[] = [
  { key: 'inspectionDate', label: 'Date', type: 'date', required: true, section: 'Inspection Details' },
  { key: 'siteName', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Inspection Details' },
  { key: 'roomNumber', label: 'Room No', type: 'text', required: true, section: 'Inspection Details' },
  { key: 'aicReference', label: 'AIC Ref', type: 'text', section: 'Inspection Details' },
  { key: 'officerName', label: 'Inspector', type: 'text', section: 'Inspection Details' },
  { 
    key: 'overallStatus', 
    label: 'Overall Status', 
    type: 'select', 
    options: ['Passed', 'Issues', 'Attention Required'],
    badgeColors: {
      'Passed': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'Issues': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Attention Required': 'bg-red-100 text-red-800 border border-red-200 font-bold'
    },
    section: 'Inspection Details' 
  },
  { key: 'finalComments', label: 'Comments', type: 'textarea', section: 'Inspection Details' }
];

export const MH_COMPLAINT_WELFARE_TABLE_COLUMNS: TableColumnConfig<MHComplaintWelfareRecord>[] = [
  { key: 'date', label: 'Date', type: 'date', required: true, section: 'Complaint Details' },
  { key: 'siteName', label: 'Hotel / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Location' },
  { key: 'roomOrFlatNo', label: 'Room / Flat No', type: 'text', required: true, section: 'Location' },
  { key: 'name', label: 'Resident Name', type: 'text', required: true, section: 'Resident Details' },
  { key: 'dob', label: 'Date of Birth', type: 'date', section: 'Resident Details' },
  { key: 'portOrNassRef', label: 'Port / NASS Ref', type: 'text', required: true, section: 'Resident Details' },
  { key: 'mhTicketRef', label: 'MH Complaint / Ticket Ref', type: 'text', required: true, placeholder: 'e.g. MH-123456 or Portal Ref', section: 'Complaint Details' },
  { 
    key: 'complaintCategory', 
    label: 'Category of Complaint', 
    type: 'select', 
    optionCategory: 'mhComplaintCategories',
    allowQuickAdd: true,
    options: ['RFA', 'MH-Complaint (Service Centre)', 'MH-Complaint (AIRE)', 'Feedback', 'Escalations', 'HO Litigations'],
    defaultValue: 'RFA',
    section: 'Complaint Details'
  },
  { key: 'receivedDate', label: 'Received Date', type: 'date', section: 'Complaint Details' },
  { key: 'dueDate', label: 'Due Date', type: 'date', section: 'Complaint Details' },
  { key: 'closedDate', label: 'Closed Date', type: 'date', section: 'Investigation & Resolution' },
  { key: 'responsiblePerson', label: 'Responsible Person', type: 'text', section: 'Investigation & Resolution' },
  { key: 'responsibleEmail', label: 'Responsible Person Email (reminders)', type: 'text', section: 'Investigation & Resolution' },
  { key: 'complaintDetails', label: 'Complaint Details / Issue Description', type: 'textarea', required: true, colSpan: 2, section: 'Complaint Details' },
  { key: 'actionTaken', label: 'Action Taken / Site Remedies', type: 'textarea', colSpan: 2, section: 'Investigation & Resolution' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    optionCategory: 'mhComplaintStatuses',
    allowQuickAdd: true,
    options: ['Open', 'Under Review', 'Escalated to Home Office', 'Resolved', 'Closed'],
    defaultValue: 'Open',
    badgeColors: {
      'Open': 'bg-red-100 text-red-800 border border-red-200',
      'Under Review': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Escalated to Home Office': 'bg-purple-100 text-purple-800 border border-purple-200',
      'Resolved': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'Closed': 'bg-neutral-100 text-neutral-600 border border-neutral-200'
    },
    section: 'Investigation & Resolution'
  },
  { key: 'dutyStaff', label: 'Handled / Logged By', type: 'text', section: 'Investigation & Resolution' },
  { key: 'notes', label: 'Internal Notes', type: 'textarea', colSpan: 2, section: 'Investigation & Resolution' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Evidence & Documents', renderCell: renderSchemaAttachmentCell }
];

export const DAILY_LAUNDRY_TABLE_COLUMNS: TableColumnConfig<DailyLaundryRecord>[] = [
  { key: 'date', label: 'Date', type: 'date', required: true, defaultValue: () => new Date().toISOString().slice(0, 10), section: 'Laundry Details' },
  { key: 'site', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Location' },
  { key: 'house', label: 'House / Block', type: 'text', placeholder: 'e.g. Pier Avenue House, Main House', section: 'Location' },
  { key: 'roomNo', label: 'Room No.', type: 'text', required: true, placeholder: 'e.g. 101, Room 4', section: 'Location' },
  { key: 'quantityReceived', label: 'No of bags/ Quantity Received', type: 'text', required: true, placeholder: 'e.g. 2 bags, 5 items', section: 'Laundry Details' },
  { key: 'batches', label: 'No of Batches', type: 'text', required: true, placeholder: 'e.g. 1, 2', defaultValue: '1', section: 'Laundry Details' },
  { key: 'doneBy', label: 'Done by', type: 'text', required: true, placeholder: 'Staff / Operator name', section: 'Staff & Accountability' },
  { key: 'remarks', label: 'Remarks / Notes', type: 'textarea', colSpan: 2, section: 'Staff & Accountability' },
  { key: 'attachments' as any, label: 'Attached Files / Receipts', type: 'text', section: 'Staff & Accountability', renderCell: renderSchemaAttachmentCell }
];

export const HOUSEKEEPING_TABLE_COLUMNS: TableColumnConfig<HousekeepingRecord>[] = [
  { key: 'date', label: 'Date', type: 'date', required: true, defaultValue: () => new Date().toISOString().slice(0, 10), section: 'Housekeeping Log' },
  { key: 'site', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Housekeeping Log' },
  { key: 'communalAreasSweptMopped', label: 'All communal areas swept, vacuumed and mopped', type: 'checkbox', section: 'Daily Communal Checklist' },
  { key: 'windowsWiped', label: 'All windows are wiped down', type: 'checkbox', section: 'Daily Communal Checklist' },
  { key: 'furnitureDusted', label: 'All furniture is dusted and cleaned', type: 'checkbox', section: 'Daily Communal Checklist' },
  { key: 'staffToiletsCleaned', label: 'All staff toilets thoroughly cleaned and disinfected', type: 'checkbox', section: 'Daily Communal Checklist' },
  { key: 'mirrorsCleaned', label: 'All mirrors are cleaned and shined', type: 'checkbox', section: 'Daily Communal Checklist' },
  { key: 'fridgesCleaned', label: 'Communal fridges cleaned (Thu & Sun)', type: 'checkbox', section: 'Scheduled Communal Checks' },
  { key: 'liftsStairsCleaned', label: 'All Lifts and stairs cleaned (Sat & Sun)', type: 'checkbox', section: 'Scheduled Communal Checks' },
  { key: 'officesCleaned', label: 'All offices cleaned (Sun)', type: 'checkbox', section: 'Scheduled Communal Checks' },
  { key: 'inspectedBy', label: 'Inspected / Signed off by', type: 'text', required: true, section: 'Accountability & Signoff' },
  { key: 'notes', label: 'Remarks & Follow-up', type: 'textarea', colSpan: 2, section: 'Accountability & Signoff' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Accountability & Signoff', renderCell: renderSchemaAttachmentCell }
];

export const FOOD_CONSUMPTION_TABLE_COLUMNS: TableColumnConfig<FoodConsumptionReport>[] = [
  { key: 'date', label: 'Date', type: 'date', required: true, defaultValue: () => new Date().toISOString().slice(0, 10), section: 'Report Header' },
  { key: 'site', label: 'Property / Hotel', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Report Header' },
  { key: 'feedbackComments', label: 'Feedback / Comments', type: 'textarea', colSpan: 2, placeholder: 'e.g. Menu Satisfactory. Special diets fulfilled.', section: 'Report Summary' },
  { key: 'reportedBy', label: 'Reported / Inspected By', type: 'text', section: 'Report Summary' },
  { key: 'attachments' as any, label: 'Attached Files / Invoices', type: 'text', section: 'Report Summary', renderCell: renderSchemaAttachmentCell }
];

export const FOOD_BOX_REQUEST_TABLE_COLUMNS: TableColumnConfig<FoodBoxRequest>[] = [
  { key: 'date', label: 'Date', type: 'date', required: true, defaultValue: () => new Date().toISOString().slice(0, 10), section: 'Request Details' },
  { key: 'site', label: 'Property / Site', type: 'select', required: true, options: resolveSiteOptions, defaultValue: resolveSiteDefault, section: 'Request Details' },
  { key: 'roomNo', label: 'Room No.', type: 'text', required: true, placeholder: 'e.g. NF 2, Room 104', section: 'Resident & Room' },
  { 
    key: 'type', 
    label: 'Type', 
    type: 'select', 
    required: true,
    options: ['Request', 'Complaint', 'Special Box'],
    defaultValue: 'Request',
    badgeColors: {
      'Request': 'bg-blue-100 text-blue-800 border border-blue-200',
      'Complaint': 'bg-red-100 text-red-800 border border-red-200',
      'Special Box': 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    },
    section: 'Request Details'
  },
  { key: 'reason', label: 'Reason / Dietary Requirements', type: 'textarea', required: true, colSpan: 2, placeholder: 'e.g. Requested for a Special Box as he doesnt eat foods with salt / spicy foods', section: 'Request Details' },
  { 
    key: 'status', 
    label: 'Status', 
    type: 'select', 
    options: ['Pending', 'Active', 'Resolved'],
    defaultValue: 'Pending',
    badgeColors: {
      'Pending': 'bg-amber-100 text-amber-800 border border-amber-200',
      'Active': 'bg-blue-100 text-blue-800 border border-blue-200',
      'Resolved': 'bg-emerald-100 text-emerald-800 border border-emerald-200'
    },
    section: 'Resolution'
  },
  { key: 'loggedBy', label: 'Logged By', type: 'text', section: 'Resolution' },
  { key: 'remarks', label: 'Remarks / Action Taken', type: 'textarea', colSpan: 2, section: 'Resolution' },
  { key: 'attachments' as any, label: 'Attached Files', type: 'text', section: 'Resolution', renderCell: renderSchemaAttachmentCell }
];





