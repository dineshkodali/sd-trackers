export type RoleType = 
  | 'Super Admin'
  | 'Admin'
  | 'Regional Manager'
  | 'General Manager'
  | 'Area Manager'
  | 'Staff';

export * from './finance';

export type StatusType = 'Open' | 'In progress' | 'Completed' | 'Pending' | 'Archived';
export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface RecordAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  dataUrl?: string;
  url?: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface PropertyInfo {
  id: string;
  pid?: string;
  name: string;
  city: string;
  address?: string;
  capacity: number;
  activeResidents?: number;
  council?: string;
  leadOfficer?: string;
  contactNumber?: string;
  status: 'Active' | 'Under Maintenance';
}

export type SiteInfo = PropertyInfo;

export interface RolePermissions {
  canViewAllProperties: boolean;
  canCreateRecords: boolean;
  canEditRecords: boolean;
  canDeleteRecords: boolean;
  canArchiveRestore: boolean;
  canExportData: boolean;
  canManageProperties: boolean;
  canManageFiles: boolean; // Full CRUD for files (upload & delete)
  canManageUsers: boolean;
  canManageSettings: boolean;
  canManageFinance?: boolean;
  /** Full control (create, edit, delete) of the Service Users Master page. On for every role until a Super Admin turns it off. */
  canManageSuUsers?: boolean;
}


export interface SGReferral {
  id: string;
  srNo: number;
  site: string;
  referralCouncil: string;
  suName: string;
  mosaicId: string;
  portRef: string;
  dob: string;
  officerLeadingHotel: string;
  raisedBy?: string;
  referralType: 'Safeguarding Adult' | 'Safeguarding Child' | 'Mental Health' | 'Domestic Abuse' | 'Social Care' | 'Emergency Medical' | 'Care' | 'OT' | 'Housing Needs' | 'Wheelchair' | string;
  status: StatusType;
  dateReferred: string;
  methodOfReferral: 'Mosaic Portal' | 'Encrypted Email' | 'Phone / Portal Follow-up' | 'LA Direct Case Management' | string;
  acknowledgementReceived: 'Yes' | 'No' | 'Pending' | string;
  responseReceivedFromLA: 'Yes' | 'No' | 'Awaiting Allocation' | string;
  laOfficerLeading: string;
  notesActionTaken: string;
  sgReview: string;
  furtherUpdates?: string;
  urgency: RiskLevel;
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
  lastUpdatedBy: string;
}

export interface VulnerableSU {
  id: string;
  site: string;
  roomOrFlatNo: string;
  suName: string;
  dob: string;
  group: 'Single Adult' | 'Family' | 'Pregnant Woman' | 'Elderly' | 'Young Adult (18-21)' | 'Medical Need';
  gender: 'Male' | 'Female' | 'Other' | 'Prefer not to say';
  portOrNassRef: string;
  vulnerability: string;
  notesActionTaken: string;
  sgTeamUpdate: string;
  riskLevel: RiskLevel;
  status: StatusType;
  reviewDate: string;
  allocatedWorker: string;
  raisedBy?: string;
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface ChallengingSU {
  id: string;
  date: string;
  site: string;
  name: string;
  portRef: string;
  dob: string;
  group: string;
  gender: 'Male' | 'Female' | 'Other';
  typeOfIssue: 'Verbal Aggression' | 'Curfew Non-compliance' | 'Room Damage' | 'Substance Misuse' | 'Dispute with Resident' | 'Other';
  incidentDescription: string;
  dateOfIncident: string;
  actionTaken: string;
  adviceGivenBySGTeam: string;
  followUpRequired: 'Yes' | 'No';
  riskFactor: RiskLevel;
  followUpNotes: string;
  comments: string;
  reviewBySGTeam: string;
  status: StatusType;
  raisedBy?: string;
  loggedBy?: string;
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface LaundryRecord {
  id: string;
  site: string;
  roomNo: string;
  residentName: string;
  ref: string;
  date: string;
  tokensIssued: number;
  bagCount: number;
  dirtyLaundrySent?: number;
  cleanLaundryReturned?: number;
  discrepancies?: boolean | string;
  discrepancyCount?: number;
  remarksActionsTaken?: string;
  status: 'Queued' | 'Washing' | 'Drying' | 'Ready for Collection' | 'Collected';
  collectionTime?: string;
  staffInitials: string;
  notes?: string;
  createdAt: string;
}

export interface PropertyLaundryLog {
  id: string;
  site: string;
  periodType: 'Weekly' | 'Monthly';
  periodLabel: string; // e.g. "Week 27 (06th to 12th of July 26)", "July 2026"
  startDate: string;
  endDate: string;
  dirtyLaundrySent: number;
  cleanLaundryReturned: number;
  discrepanciesCount: number;
  hasDiscrepancy: boolean;
  discrepancyDetails?: string;
  remarksActionsTaken: string;
  loggedBy: string;
  createdAt: string;
  updatedAt: string;
}

// FoodVendorName is now dynamic - sourced from Field Options Setup (category: 'foodVendors')
// This allows admins to add/remove catering vendors without code changes.
export type FoodVendorName = string;

export interface FoodBuffetItemBreakdown {
  breakfast?: number;
  lunch: number;
  dinner: number;
  todlrLunch?: number; // Todlr(Lunch) or Chld / Todlr(Lunch)
  todlrDinner?: number; // Todlr(Dinner) or Chld / Todlr(Dinner)
  specialLunch?: number; // Special-Lunch
  specialDinner?: number; // Special-Dinner
  schoolMealLunch?: number; // School Meal/Child Lunch or School Meal(Included in Child meals-Lunch)
  childDinner?: number; // Child Dinner
  total?: number;
}

export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface PropertyFoodVendorBuffetLog {
  id: string;
  vendor: FoodVendorName;
  site: string; // e.g., 'Holiday Inn Lambeth', 'Leigham Court Hotel'
  weekRange: string; // e.g., '06th to 12th of July 26'
  startDate: string;
  endDate: string;
  // Day-by-day buffet line items
  dailyCounts: {
    [day in DayOfWeek]?: FoodBuffetItemBreakdown;
  };
  weeklyTotal?: FoodBuffetItemBreakdown;
  notes?: string;
  lastUpdatedBy: string;
  updatedAt: string;
}

export interface FoodRecord {
  id: string;
  site: string;
  roomNo: string;
  residentName: string;
  vendor?: FoodVendorName | string;
  dietaryRequirement: 'Standard Halal' | 'Vegetarian' | 'Diabetic' | 'Soft Diet' | 'Child / Infant' | 'Strict Allergy';
  mealType: 'Breakfast' | 'Lunch' | 'Dinner' | 'Late Intake Pack';
  servings: number;
  tempCheckedCelsius: number;
  deliveredBy: string;
  timeDelivered: string;
  residentSigned: boolean;
  status: 'Delivered' | 'Special Request' | 'Refused' | 'Pending';
  notes?: string;
  createdAt: string;
}

export interface EscalationRecord {
  id: string;
  dateOfIncident: string;
  suPortNassRef: string;
  suName: string;
  siteName: string;
  site: string; // for site isolation and filtering
  personReporting: string;
  submittedBy?: string;
  loggedBy?: string;
  incidentType: string;
  wlIssued: 'Yes' | 'No' | 'Warning Letter Issued' | 'Notice to Quit' | 'N/A';
  reportedAuthorities: string;
  incidentNotes: string;
  actionTaken: string;
  status: 'Active' | 'Under Investigation' | 'Awaiting Multi-Agency Review' | 'Resolved';
  urgency?: RiskLevel;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  // Backward compatibility fields
  incidentTitle?: string;
  refNumber?: string;
  reportedBy?: string;
  dateTime?: string;
  incidentSummary?: string;
  immediateAction?: string;
  escalatedTo?: string;
  resolutionSummary?: string;
}

export interface DocumentRecord {
  id: string;
  site: string;
  suName: string;
  refNumber: string;
  documentTitle: string;
  category: 'Safeguarding Plan' | 'Medical Assessment' | 'Incident Report' | 'Proof of Support' | 'Consent Form' | 'Risk Assessment';
  fileFormat: 'PDF' | 'DOCX' | 'XLSX' | 'SCAN';
  fileSizeKb: number;
  confidentiality: 'Restricted' | 'Confidential' | 'Official';
  uploadedBy: string;
  uploadDate?: string;
  uploadedDate?: string;
  notes?: string;
  /** What the document belongs to: a Service User, a property, or nothing in particular (general). */
  linkType?: 'service_user' | 'property' | 'general';
  suId?: string;
  propertyId?: string;
  propertyName?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  storagePath?: string;
  storage_path?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'ARCHIVE' | 'RESTORE' | 'ROLE_CHANGE' | 'SETTINGS_UPDATE' | 'BACKUP_EXPORT' | 'DATA_RESTORE';
  module: 'Referrals' | 'Vulnerable SUs' | 'Challenging SUs' | 'Laundry' | 'Hot Food' | 'Escalations' | 'Documents' | 'Roles' | 'Settings' | 'Properties' | 'Users';
  targetItem: string;
  performedByRole: RoleType;
  performedByUser: string;
  site: string;
  details: string;
}

export interface UserGroup {
  id: string;
  name: string;
  description: string;
  assignedProperty?: string;
  assignedProperties: string[];
  userIds: string[];
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  assignedSites: string[]; // ['Hotel A'] or ['All']
  assignedSite?: string;
  status: 'Active' | 'Inactive';
  lastActive: string;
}

export type MaintenancePriority = 'CAT 1' | 'CAT 2 - Interim' | 'CAT 2' | 'CAT 3';
export type DefectStatus = 'In Process' | 'Completed';
export type MaintenanceAction = 'Open' | 'Closed';

export interface MaintenanceRecord {
  id: string;
  date: string; // Report date
  reportedTime?: string; // Report time (HH:MM)
  priority: MaintenancePriority;
  priorityTimeScale: string; // e.g. "0 (4 Hours)", "1 (24 Hours - Interim)", "5 Working Days", "21 Working Days"
  location: string;
  site: string;
  room?: string;
  description: string;
  criteriaCode?: string;
  raisedBy: string;
  closeDueDate: string;
  defectStatus: DefectStatus;
  action: MaintenanceAction;
  progress: string;
  actualClosedDate?: string;
  actualClosedTime?: string; // Closure time (HH:MM)
  closureDateTime?: string; // Full closure ISO datetime or string
  beforePictures?: RecordAttachment[];
  beforePictureUrl?: string;
  beforePictureDate?: string;
  afterPictures?: RecordAttachment[];
  afterPictureUrl?: string;
  afterPictureDate?: string;
  /** Evidence photographs. Kept strictly apart: "before work" and "after work" are never one gallery. Each image records who uploaded it and when. */
  beforeImages?: RecordAttachment[];
  afterImages?: RecordAttachment[];
  initialCondition?: string;
  completedWorkDetails?: string;
  finalCondition?: string;
  notes?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SPCDRecord {
  id: string;
  date: string;
  siteName: string; // Atlantic BW / Site Name
  site?: string;
  roomNumber: string;
  staffReporting: string;
  raisedBy?: string;
  suName: string;
  suPortReference: string;
  suDob: string;
  briefDescriptionActionTaken: string;
  followUpNotes: string;
  updates: string;
  sgReview: string;
  isArchived: boolean;
  dateLeft?: string;
  reasonForLeaving?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DataChangeRequest {
  id: string;
  requestedBy: string;
  requestedByRole: RoleType;
  site: string;
  module: 'Referrals' | 'Vulnerable SUs' | 'Challenging SUs' | 'Maintenance' | 'SPCD' | 'Hot Food' | 'Laundry' | 'Escalations';
  recordId?: string;
  recordTitle: string;
  requestType: 'Edit Correction' | 'Deletion Request' | 'New Record Approval' | 'General Correction';
  reason: string;
  proposedChanges?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface AppSettings {
  // Performance & Fast Loading
  pageSize: number; // 10, 25, 50, 100
  enableFastCache: boolean;
  compactView: boolean;
  reduceAnimations: boolean;
  autoSaveDrafts: boolean;
  enableColumnPinning: boolean; // User preference to toggle sticky/pinned action columns on tables
  
  // Security & Governance
  autoLogoutMinutes: number; // Inactivity auto-logout timeout in minutes (0 = Disabled, 5, 10, 15, 30, 60)
  strictSiteIsolation: boolean;
  requireConfirmForEdits: boolean;
  requireConfirmForDeletes: boolean;
  requireConfirmForCreates: boolean;
  requireConfirmForArchives: boolean;

  // Sync & Backup
  sharePointSyncIntervalMinutes: number;
  lastSharePointSync: string;
  autoArchiveDaysCompleted: number;

  // SharePoint & Excel Online Workbook Configuration
  sharePointWorkbookUrl?: string;
  sharePointWorkbookName?: string;
  sharePointTargetFolder?: string;
  sharePointDefaultSheet?: string;
  sharePointAutoSyncEnabled?: boolean;

  // Page Maintenance Mode
  pageMaintenance?: Record<string, boolean>; // pageId -> boolean (true = in maintenance)
  maintenanceMessage?: string; // Optional custom message for maintenance banner/view
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: RoleType;
  assignedSite: string;
  assignedSites?: string[];
}

export interface AuthSession {
  token: string;
  user: AuthUser;
  expiresAt?: number;
}

export type FieldOptionCategory = 
  | 'referralTypes'
  | 'referralMethods'
  | 'referralStatuses'
  | 'vulnerabilities'
  | 'vulnerableStatuses'
  | 'incidentTypes'
  | 'incidentRiskFactors'
  // Urgency / risk grading matching the RiskLevel union. Distinct from
  // 'incidentRiskFactors', which grades incident severity on a different
  // vocabulary (Minor / Moderate / High / Critical).
  | 'riskLevels'
  | 'challengingStatuses'
  | 'escalationAuthorities'
  | 'escalationStatuses'
  | 'wlIssuedStatuses'
  | 'maintenancePriorities'
  | 'maintenanceTimeScales'
  | 'peepMobilityTypes'
  | 'peepCompanions'
  | 'peepAlarms'
  | 'peepAssistance'
  | 'gpPractices'
  | 'gpPharmacies'
  | 'disabilityCategories'
  | 'disabilityTypes'
  | 'maintenanceStatuses'
  | 'propertyRoomTypes'
  | 'propertyStatuses'
  | 'mealTypes'
  | 'dietaryTypes'
  | 'foodStatuses'
  | 'foodVendors'
  | 'foodItems'
  | 'foodBreakfastItems'
  | 'foodLunchItems'
  | 'foodDinnerItems'
  | 'wastageUnits'
  | 'laundryStages'
  | 'laundryPeriodTypes'
  | 'discrepancyStatuses'
  | 'gpAppointmentStatuses'
  | 'transportModes'
  | 'transportApprovalStatuses'
  | 'complianceTypes'
  | 'complianceStatuses'
  | 'documentCategories'
  | 'fileFormats'
  | 'documentConfidentialities'
  | 'vcsCategories'
  | 'bookletStatuses'
  | 'welfareResidentGroups'
  | 'dispersalExitStatuses'
  | 'dispersalLetterStatuses'
  | 'dispersalTravelStatuses'
  | 'dispersalWarningStatuses'
  | 'userRoles'
  | 'financeBillTypes'
  | 'financeBillStatuses'
  | 'financeAttachmentTypes'
  | 'financeVendorStatuses'
  | 'financeCardMerchants'
  | 'crhSubmissionStatuses'
  | 'councils'
  | 'dispersalTypes'
  | 'mhComplaintCategories'
  | 'mhComplaintStatuses';

export interface CustomFieldOption {
  id: string;
  category: FieldOptionCategory;
  label: string;
  value: string;
  color?: string; // e.g., 'blue', 'green', 'amber', 'red', 'purple', 'teal', 'slate'
  description?: string;
  isActive: boolean;
  isSystem?: boolean;
  order: number;
}

// 1. Public Transport Tracker Record
export interface PublicTransportRecord {
  id: string;
  approvalUrn: string; // Approval URN
  siteName?: string; // Associated Hotel / Site
  siteManager?: string; // Auto-retrieved site manager for selected site
  staffPlace?: string; // Logged-in staff member's assigned site
  reportingPerson?: string; // Reporting Staff Member (auto-populated logged-in user)
  reportingPersonId?: string; // Authenticated user ID
  suNames: string; // Service User Name(s)
  /** Ids of the Service Users selected (the names above are kept for display and older records) */
  suIds?: string[];
  portRefs: string; // Port Ref Number(s)
  accommodationAddress: string; // Accommodation Address
  appointmentDate: string; // Appointment Date
  appointmentTime: string; // Appointment Time
  appointmentLocation: string; // Appointment Location
  distanceMiles: number | string; // Distance (Miles)
  modeOfTransport: string; // Mode of Transport (e.g., Bus, Train, Tube, Taxi, Walking)
  exceptionalCircumstances: string; // Exceptional Circumstances
  status?: 'Approved' | 'Pending' | 'Completed' | 'Cancelled';
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt: string;
}

// 2. SD-Compliance Tracker Record
export interface SDComplianceRecord {
  id: string;
  srNo: number; // S NO.
  complianceType: string; // COMPLIANCE TYPE
  contractorName: string; // CONTRACTOR'S NAME
  contractorKeyContact: string; // CONTRACTOR KEY CONTACT
  contractorEmail: string; // CONTRACTOR E-MAIL ID
  issuedDate: string; // ISSUED DATE
  expiryDate: string; // EXPIRY DATE
  status: 'Compliant' | 'Expiring Soon' | 'Expired' | 'In Progress' | 'Overdue'; // STATUS
  actionTaken: string; // Action Taken
  previousContractor: string; // Previous Contractor
  siteName?: string; // Associated Hotel / Site
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt: string;
}

// 3. GP Appointments Record
export interface GPAppointmentRecord {
  id: string;
  roomNo: string; // Room No
  portReference: string; // Port Reference
  referralSentOn: string; // Referral sent on
  appointmentDate: string; // Appointment date
  timeOfGp: string; // Time of GP
  comments: string; // Comments
  status: 'Scheduled' | 'Attended' | 'Did Not Attend (DNA)' | 'Cancelled' | 'Rescheduled'; // Status
  siteName?: string;
  suName?: string;
  /** Canonical Service User id the appointment was booked for (set when the resident is picked from the list). */
  suId?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt: string;
}

// 4. RFA Welfare Checks Record
export interface RFAWelfareCheckRecord {
  id: string;
  date: string; // Date
  siteName: string; // Site Name
  roomOrFlatNo: string; // Room or Flat No
  name: string; // Name
  dob: string; // DOB
  group: string; // Group (Single Adult, Family, Pregnant Woman, Elderly, Young Adult, etc.)
  gender: string; // Gender
  portOrNassRef: string; // Port or Nass Ref
  vulnerability: string; // Vulnerability
  actionTaken: string; // Action Taken
  mhTicket: string; // MH ticket
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt: string;
}

// 5. Dispersal Sheet Record
export interface DispersalRecord {
  id: string;
  sno: number; // SNO
  siteName: string; // Site Name
  suName?: string; // Service User Name
  typeOfDispersal?: 'NTV (Move on Completed)' | 'Eviction' | 'Dispersal' | 'Self-Departure (Gone to Contact)' | string;
  dateReceived: string; // Date Received(MM/DD/YYYY)
  suPortNassRef: string; // SU Port/Nass Reference
  reasonForDeparture: string; // Reason for the Departure
  flatRoomNumber: string; // Flat/Room Number
  dispersalDate: string; // Dispersal Date (MM/DD/YYYY)
  dateLetterHandedToSu: string; // Date Dispersal Letter handed to SU (MM/DD/YYYY)
  iaExitBriefingCompleted: 'Yes' | 'No'; // IA Exit Briefing completed and signed (Yes/No)
  hoDispersalLetterReceived: 'Yes' | 'No'; // Home Office Dispersal letter received by SU (Yes/No)
  travelled: 'Yes' | 'No'; // Travelled (Yes / No)
  dateLeftProperty: string; // Date left property (MM/DD/YYYY)
  incidentWarningCompleted: 'Yes' | 'No need' | 'No'; // Incident/Warning completed (Yes/No need)
  reasonFailedToTravel: string; // Reason for failed to travel
  // 2nd Dispersal Cycle
  secondDispersalDate: string; // 2nd Dispersal Date(MM/DD/YYYY)
  dateSecondLetterHanded: string; // Date Second Dispersal Letter handed to SU (MM/DD/YYYY)
  secondIaExitBriefingCompleted: 'Yes' | 'No'; // 2nd IA Exit Briefing completed and signed
  secondDispersalTravelled: 'Yes' | 'No'; // 2nd DispersalTravelled (Yes / No)
  secondDateLeftProperty: string; // 2nd Date left property (MM/DD/YYYY)
  secondIncidentWarningCompleted: 'Yes' | 'No need' | 'No'; // 2ndIncident/Warning completed (Yes /No need)
  reasonFailedToTravelSecond: string; // Reason for failed to travel 2nd Insistance
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
  updatedAt: string;
}

// 6. Booklets to be Collected Record
export interface BookletCollectionRecord {
  id: string;
  hotelName: string; // IA Hotel Name
  agentName: 'Ready Homes' | 'SD Commercial' | string;
  bookletType: 'Migrant Help booklets' | 'Right & Expectation booklets' | 'Living In IA' | string;
  language: string;
  numberForCollection: number; // Number of booklets for collection
  collectedBooklets: number; // Collected Booklets
  bookletsReceived: number; // Booklets received
  status?: 'Pending Collection' | 'Partially Collected' | 'Collected' | 'Received at Site';
  notes?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  lastUpdated: string;
}

// 7. SD VCS Support Agencies Record
export interface SDVCSAgency {
  id: string;
  hotelName: string; // Seven Kings, Parmiter St., Old St., etc.
  agencyName: string; // Organization Name
  category?: 'General Support' | 'Charity & Welfare' | 'Food & Nutrition' | 'ESOL & Education' | 'Family & Children' | 'Faith & Community' | 'Advocacy & Legal' | 'Statutory / Council';
  servicesProvided?: string;
  contactPerson?: string;
  contactNumber?: string;
  email?: string;
  address?: string;
  notes?: string;
  isVerified?: boolean;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdAt: string;
}

// 8. IR Tracker Record (Incident Reports)
export interface IRRecord {
  id: string;
  site: string; // SITE
  date: string; // DATE
  suName: string; // SU NAME
  portRef?: string; // Port Ref
  irSummary: string; // IR SUMMARY
  incidentTime?: string; // Incident Time
  inFor1stReview?: string; // IN for 1st review
  ct1stReview?: string; // CT 1ST Review
  inFor2ndReview?: string; // In for 2nd review
  ct2ndReview?: string; // CT 2nd review
  submittedToCrh?: string; // Submitted to CRH
  witnesses?: string; // Witnesses (Security, Welfare, Managers, SUs, etc.)
  followUp?: string; // Actions taken after the initial incident / report
  followUpDate?: string;
  followUpBy?: string;
  updates?: string; // Further developments
  updatesDate?: string;
  updatesBy?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 9. Food Wastage Record
export interface FoodWastageItem {
  id?: string;
  foodItem: string;
  quantity: number | string;
  unit: string;
  remarks?: string;
}

export interface FoodWastageRecord {
  id: string;
  site: string; // SITE
  date: string; // DATE
  mealType?: 'Breakfast' | 'Lunch' | 'Dinner' | string; // MEAL TYPE
  foodWastage: string; // FOOD WASTAGE
  quantity: string; // QUANTITY
  unit?: string;
  items?: FoodWastageItem[];
  comments?: string; // COMMENTS / REMARKS
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 10. Live Daily Registers: Room List & Inventory
export interface DailyRegisterRoom {
  id: string;
  hotel: string; // Hotel / Site
  roomNo: string; // Room No.
  floor: string; // Floor
  roomType: string; // Room Type
  currentMaxOccupancy: number; // Current Max Occupancy
  currentOccupancy: number; // Current Occupancy
  suCohort?: string; // SU Cohort
  bedspacesAvailable: number; // Bedspaces Available
  voidBedspaces: number; // Void Bedspaces
  voidReason?: string; // Void Reason
  sizeSqm?: number; // Size of Room (sq. metre, excluding bathroom)
  maxRoomType?: string; // Max Room Type (Room Size & Inventory)
  potentialMaxCapacity: number; // Potential Max Capacity
  stepsToIncreaseCapacity?: string; // Steps to Increase Capacity
  roomCategory?: 'Standard' | 'Interconnecting' | string; // Standard Room / Interconnecting Room
  interconnectGroup?: string; // Shared id of rooms that connect to each other (same hotel)
  date?: string; // Date
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 11. Live Daily Registers: Daily Register Record (Service User & Occupancy)
export interface DailyRegisterRecord {
  id: string;
  hotel: string; // Hotel / Site
  roomNo: string; // Room No.
  floor?: string; // Floor
  roomMakeup?: string; // Room Makeup
  singleBed: number; // Single Bed
  doubleBed: number; // Double Bed
  singleBunk: number; // Single Bunk
  doubleBunk: number; // Double Bunk
  cot: number; // Cot
  suMakeup?: string; // SU Make Up
  portRef: string; // Port Ref
  name: string; // Name
  checkInDate: string; // Check In Date
  contactNo?: string; // Contact No.
  email?: string; // Email
  dob?: string; // D.O.B.
  age?: number; // Age
  ageGroup?: string; // Age Group
  nationality?: string; // Nationality
  language?: string; // Language
  gender?: string; // Gender
  aspenCard?: string; // Aspen Card (falls back to the New Arrivals entry for this Port Ref)
  suComments?: string; // SU Comments
  availableToBook?: string; // Available to Book (Yes/No)
  isVoid?: string; // Void (Yes/No)
  voidReason?: string; // Void Reason
  maintenanceDateFrom?: string; // Maintenance Date From
  allocationToBeReviewed?: string; // Allocation to be Reviewed (Yes/No)
  occupied: string; // Occupied (Yes/No)
  registerDate?: string; // Register Date
  dailyOccupancy?: Record<string, string>; // Historical daily occupancy status
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 12. Live Daily Registers: New Arrivals Record
export interface NewArrivalRecord {
  id: string;
  portReference: string; // Port Reference
  name: string; // Name
  dob?: string; // Date of Birth
  country?: string; // Country
  language?: string; // Language
  contactNumber?: string; // Contact Number
  hotel: string; // Hotel
  room?: string; // Room
  email?: string; // Email
  aspenCard?: string; // Aspen Card
  checkInDate?: string; // Check-in date (YYYY-MM-DD)
  status?: string; // Status (e.g. Arrived, Checked In)
  /**
   * Intake-only details typed in the New Arrivals form. They are saved to the Service User's profile (Support, GP and
   * booking sections) and are NOT stored on the arrival record, so sensitive details are not copied into a second place.
   */
  gender?: string;
  suComments?: string;
  dietaryRequirements?: string;
  availableToBook?: string;
  gpRegistered?: string;
  gpPractice?: string;
  pharmacy?: string;
  nhsNumber?: string;
  disabilityCategory?: string;
  disabilityType?: string;
  /** Onboarding checklist. A room cannot be allocated until it is completed (see utils/arrivalOnboarding). */
  onboarding?: import('../utils/arrivalOnboarding').ArrivalOnboarding;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 13. Live Daily Registers: Eviction Record
export interface EvictionRecord {
  id: string;
  hotel: string; // Hotel
  roomNo?: string; // Room No.
  portRef: string; // Port Ref
  suName: string; // SU Name
  noticeDate?: string; // Notice Date
  evictionDate: string; // Eviction Date
  evictionReason: string; // Eviction Reason
  status: string; // Notice Issued | Evicted | Appeal Pending | Cancelled
  notes?: string; // Notes
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  attachment_url?: string;
  fileUrl?: string;
  file_url?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 14. Centralized Email Notification Types & Rules
export type NotificationEventCode =
  | 'referral.created'
  | 'referral.urgent'
  | 'referral.status_changed'
  | 'vulnerable.created'
  | 'challenging.critical'
  | 'escalation.created'
  | 'escalation.critical'
  | 'compliance.created'
  | 'compliance.expiring_soon'
  | 'compliance.expired'
  | 'maintenance.created'
  | 'maintenance.cat1_emergency'
  | 'maintenance.completed'
  | 'transport.created'
  | 'transport.exceptional_circumstance'
  | 'gp.created'
  | 'gp.dna_missed'
  | 'welfare.created'
  | 'welfare.mental_health_ticket'
  | 'dispersal.created'
  | 'dispersal.failed_to_travel'
  | 'laundry.variance_flagged'
  | 'food.temp_breach'
  | 'change_request.created'
  | 'change_request.reviewed'
  | 'user.created'
  | 'user.role_changed';

export type NotificationModule =
  | 'Safeguarding'
  | 'Compliance'
  | 'Maintenance'
  | 'Transport'
  | 'Health & Welfare'
  | 'Operations'
  | 'Governance';

export type NotificationSeverityThreshold = 'All' | 'Low' | 'Medium' | 'High' | 'Critical';

export interface NotificationRule {
  id: string;
  eventCode: NotificationEventCode;
  module: NotificationModule | string;
  title: string;
  description: string;
  enabled: boolean;
  minSeverity: NotificationSeverityThreshold;
  recipientRoles: RoleType[];
  customRecipients: string[];
  customCc: string[];
  subjectTemplate: string;
  includeMetadata: boolean;
  lastDispatchedAt?: string | null;
  dispatchCount: number;
  createdAt: string;
  updatedAt: string;
  /** Email body with {{field}} tokens. Empty uses the standard layout. */
  bodyTemplate?: string;
  includeLink?: boolean;
  /** Record fields that make an update email send; empty means any meaningful change. */
  triggerFields?: string[];
  /** Specific user ids to notify, in addition to roles and custom addresses. */
  recipientUsers?: string[];
  notifySiteManager?: boolean;
  /** Server-set: expiry / overdue / alert rule whose property staff, managers and General Managers cannot be removed. */
  mandatoryProperty?: boolean;
  /** Set on per-module rules: the table the module saves to. */
  entityTable?: string;
  eventKind?: 'record_created' | 'record_updated';
  updatedBy?: string;
}

export interface EmailNotificationLog {
  id: string;
  ruleId?: string | null;
  eventCode: NotificationEventCode | string;
  module: NotificationModule | string;
  subject: string;
  recipients: string[];
  site?: string;
  status: 'delivered' | 'simulated' | 'failed';
  errorMessage?: string;
  dispatchedAt: string;
  entityId?: string;
  payloadSummary?: string;
}

// =====================================================================
// Welfare Checks Types
// =====================================================================
export interface WelfareCheckRecord {
  id: string;
  siteId?: string;
  siteName: string;
  serviceUserId?: string;
  portReference: string;
  flatNumber?: string;
  officerId?: string;
  officerName?: string;
  checkDatetime: string;
  safeguardingStatementAgreement: boolean;
  validPortReference: boolean;
  locationType: string;
  locationOther?: string;
  contactMethod: string;
  contactMethodOther?: string;
  wantsWelfareEngagement: boolean;
  familyOrIndividual: 'Family' | 'Individual';
  gpRegistered: boolean;
  gpDetails?: string;
  physicalHealthChange: boolean;
  physicalHealthDetails?: string;
  coronavirusAwareness: boolean;
  coronavirusSymptomsAwareness: boolean;
  previousCoronavirus: boolean;
  knowsSymptomAction: boolean;
  knowsWorseningContact: boolean;
  knowsAssistanceContact: boolean;
  mentalHealthChange: boolean;
  mentalHealthDetails?: string;
  otherWelfareIssues?: string;
  maintenanceIssues?: string;
  safeguardingConcerns?: string; // SENSITIVE: DO NOT SHARE WITH SU
  windowRestrictorsIntact: boolean;
  smokeAlarmsWorking: boolean;
  status: string;
  suId?: string;
  propertyId?: string;
  roomId?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  lastUpdatedBy?: string;
  updatedByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

// =====================================================================
// Food Survey Checks Types
// =====================================================================
export type MealRatingValue = 'Excellent' | 'Very good' | 'Good' | 'Fair' | 'Poor';

export interface FoodMealRating {
  id?: string;
  foodSurveyId?: string;
  dayOfWeek: string;
  mealType: 'Breakfast' | 'Lunch' | 'Dinner';
  rating: MealRatingValue;
  createdAt?: string;
}

export interface FoodSurveyRecord {
  id: string;
  siteId?: string;
  siteName: string;
  portReference: string;
  houseOfficerName?: string;
  overallFoodQuality?: MealRatingValue | string;
  serverQuality?: string;
  diningAreaCleanliness?: string;
  overallFoodRating?: MealRatingValue | string;
  menuDiversity?: string;
  favouriteDish?: string;
  leastFavouriteDish?: string;
  suggestedDishes?: string;
  foodAllergies?: string;
  portionSizes?: string;
  knownAllergies?: string;
  dietaryRequirements?: string;
  takeawayAwareness?: boolean;
  snackAwareness?: boolean;
  otherFeedback?: string;
  mealRatings?: FoodMealRating[];
  suId?: string;
  propertyId?: string;
  roomId?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  lastUpdatedBy?: string;
  updatedByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

// =====================================================================
// Room Checks Types
// =====================================================================
export type RoomCheckResponse = 'Yes' | 'No' | 'N/A';
export type RoomCheckOverallStatus = 'Passed' | 'Issues' | 'Attention Required';

export interface RoomCheckItem {
  id?: string;
  roomCheckId?: string;
  section: string;
  questionKey: string;
  questionText: string;
  response: RoomCheckResponse;
  comment?: string;
  sortOrder: number;
  createdAt?: string;
}

export interface RoomCheckRecord {
  id: string;
  siteId?: string;
  siteName: string;
  roomNumber: string;
  aicReference?: string;
  officerId?: string;
  officerName?: string;
  inspectionDate: string;
  overallStatus: RoomCheckOverallStatus;
  finalComments?: string;
  items?: RoomCheckItem[];
  suId?: string;
  propertyId?: string;
  roomId?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  lastUpdatedBy?: string;
  updatedByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

// =====================================================================
// Public Transport Enhancement Types
// =====================================================================

export type TransportImpactLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type TransportFeedbackType = 'Aspen' | 'OOH' | string;

export interface TransportFeedbackRecord {
  id: string;
  srNo?: number;
  siteName: string;
  siteManager?: string; // Auto-retrieved site manager
  staffPlace?: string; // Auto-retrieved staff place
  reportingPerson: string; // Reporting Staff Member
  reportingPersonId?: string; // Authenticated user ID
  /** The Service User affected (optional): stored by id, with the name and reference as they were when the report was made */
  suId?: string;
  suName?: string;
  suReference?: string;
  transportType: TransportFeedbackType;
  pickupLocation: string;
  dropLocation: string;
  travelDate: string;
  travelTime: string;
  issueCategory: string;
  issueDescription: string;
  impactLevel: TransportImpactLevel;
  impactExplanation: string;
  isResolved: boolean | 'Yes' | 'No';
  resolutionComments?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  fileUrl?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TransportChallengeRecord {
  id: string;
  recordNo?: number;
  siteName: string;
  siteManager: string; // Auto-retrieved site manager
  staffPlace?: string; // Auto-retrieved staff place
  reportingPerson?: string; // Reporting Staff Member
  reportingPersonId?: string; // Authenticated user ID
  reportingPeriod: string;
  guidanceShared: boolean | 'Yes' | 'No';
  trackerInUse: boolean | 'Yes' | 'No';
  publicTransportDefault: boolean | 'Yes' | 'No';
  taxiRestricted: boolean | 'Yes' | 'No';
  ptJourneysCount: number;
  taxiRequestsRaised: number;
  taxiRequestsApproved: number;
  taxiRequestsDeclined: number;
  siteChallenges: string;
  commonIssues: string;
  teamFeedback: string;
  hasSgConcerns: boolean | 'Yes' | 'No';
  sgDetails?: string;
  comments?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type FundingRequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Clarification Required'
  | 'Approved'
  | 'Rejected'
  | 'Issued'
  | 'Completed'
  | 'Cancelled';

export interface TransportFundingRequestRecord {
  id: string;
  siteName: string;
  siteManager?: string; // Auto-retrieved site manager
  staffPlace?: string; // Auto-retrieved staff place
  reportingPerson?: string; // Reporting Staff Member
  reportingPersonId?: string; // Authenticated user ID
  /** The Service User the request is for (id); mainAppRef / initials / groupMember are filled from their profile */
  suId?: string;
  mainAppRef: string;
  mainAppInitials: string;
  groupMember?: string;
  phone?: string;
  additionalTravellersCount: number;
  additionalTravellersReason?: string;
  childrenAges?: string;
  requestDatetime: string;
  appointmentDate: string;
  appointmentTime: string;
  evidenceUrl?: string;
  accommodationName: string;
  accommodationAddress: string;
  accommodationPostcode: string;
  appointmentAddress: string;
  appointmentPostcode: string;
  appointmentNature: string;
  distanceMiles: number | string;
  totalCost: number | string;
  transportMethod: string;
  hasAspen: boolean | 'Yes' | 'No';
  ticketsRequired: number;
  exceptionalCriteria?: string;
  exceptionalDetails?: string;
  status: FundingRequestStatus;

  // Restricted HO / Internal approval fields
  hoInitials?: string;
  decision?: string;
  rejectionReason?: string;
  approvedTransportMethod?: string;
  paymentAmount?: number | string;
  journeyUrn?: string;
  approvedBy?: string;
  approvalDate?: string;
  internalComments?: string;

  /** The Oyster card the site chose on the form (a choice only: the card is held when it is issued) */
  oysterCardId?: string;

  // Workflow trail (set only by the approval workflow)
  requestedById?: string;
  requestedBy?: string;
  submittedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  issuedBy?: string;
  issuedAt?: string;
  completedAt?: string;
  completionNotes?: string;

  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  fileUrl?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type RoomMoveApprovalStatus =
  | 'Draft'
  | 'Submitted'
  | 'Approved'
  | 'Transport Arranged'
  | 'Completed'
  | 'Cancelled';

export interface TransportRoomMoveRecord {
  id: string;
  requestId: string;
  siteName: string;
  /** The Service User being moved (id); occupantRef holds their reference as at the request */
  suId?: string;
  occupantName?: string;
  currentRoom: string;
  newRoom: string;
  occupantRef: string;
  requestingStaff: string;
  requestDate: string;
  requestedMoveDate: string;
  preferredTransportTime?: string;
  peopleCount: number;
  bagsCount: number;
  transportRequired: boolean | 'Yes' | 'No';
  transportType?: string;
  moveReason: string;
  accessibilityRequirements?: string;
  supportRequired?: string;
  estimatedCost?: number | string;
  approvalRequired: boolean | 'Yes' | 'No';
  approvalStatus: RoomMoveApprovalStatus;
  assignedTransport?: string;
  completionStatus?: 'Pending' | 'Completed' | 'Cancelled' | string;
  completionDate?: string;
  staffComments?: string;
  notes?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  fileUrl?: string;
  data?: Record<string, any>;
  createdBy?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

// 23. MH-Complaint Welfare Checks Record
export interface MHComplaintWelfareRecord {
  id: string;
  date: string;
  siteName: string;
  roomOrFlatNo: string;
  name: string;
  dob?: string;
  portOrNassRef: string;
  mhTicketRef: string;
  complaintCategory?: string;
  receivedDate?: string;
  dueDate?: string;
  closedDate?: string;
  responsiblePerson?: string;
  responsibleEmail?: string;
  complaintDetails: string;
  actionTaken?: string;
  status: 'Open' | 'Under Review' | 'Escalated' | 'Resolved' | 'Closed' | string;
  dutyStaff?: string;
  notes?: string;
  attachments?: RecordAttachment[];
  attachmentUrl?: string;
  fileUrl?: string;
  createdAt: string;
  updatedAt: string;
}

// 24. Daily Laundry Log Record (e.g. Clacton Pier Avenue Daily Laundry Log)
export interface DailyLaundryRecord {
  id: string;
  date: string;
  site: string; // Property / Hotel (e.g. Clacton - Pier Avenue)
  house?: string; // House / Block / Wing
  roomNo: string; // Room No.
  quantityReceived: string | number; // No of bags / Quantity Received
  batches: string | number; // No of Batches
  doneBy: string; // Done by
  remarks?: string;
  loggedBy?: string;
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
}

// 25. Housekeeping Log Record & Room Check Lines (e.g. Clacton Pier Avenue Housekeeping Log)
export interface HousekeepingRoomCheck {
  id?: string;
  roomNo: string;
  showerHeads: boolean | 'Yes' | 'No' | string;
  bedding: boolean | 'Yes' | 'No' | string;
  washroom: boolean | 'Yes' | 'No' | string;
  floor: boolean | 'Yes' | 'No' | string;
  cleanedBy: string;
  notes?: string;
}

export interface HousekeepingRecord {
  id: string;
  date: string;
  site: string;
  // Daily Communal Checks
  communalAreasSweptMopped: boolean;
  windowsWiped: boolean;
  furnitureDusted: boolean;
  staffToiletsCleaned: boolean;
  mirrorsCleaned: boolean;
  fridgesCleaned: boolean; // Thu & Sun
  liftsStairsCleaned: boolean; // Sat & Sun
  officesCleaned: boolean; // Sun
  inspectedBy: string;
  notes?: string;
  roomLogs?: HousekeepingRoomCheck[];
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
}

// 26. Daily Food Consumption Report & Box Requests (e.g. Pier Avenue Food Consumption In and Out)
export interface FoodConsumptionItem {
  id: string;
  meal: 'Breakfast' | 'Lunch' | 'Dinner';
  item: string;
  quantityVol: string;
  consumptionPercent: number | string; // e.g. 100%
  binnedPercent: number | string; // e.g. 0%
  rating: number | string; // 01 to 10
  remarks?: string;
}

export interface FoodConsumptionReport {
  id: string;
  date: string;
  site: string;
  items: FoodConsumptionItem[];
  feedbackComments?: string;
  reportedBy?: string;
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface FoodBoxRequest {
  id: string;
  date: string;
  site: string;
  roomNo: string;
  type: 'Request' | 'Complaint' | 'Special Box' | string;
  reason: string;
  status: 'Pending' | 'Active' | 'Resolved' | string;
  loggedBy?: string;
  remarks?: string;
  attachments?: RecordAttachment[];
  createdAt: string;
  updatedAt: string;
}

// Master Data Module re-exports
export * from './masterData';



