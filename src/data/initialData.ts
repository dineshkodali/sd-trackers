import { 
  SiteInfo, 
  SGReferral, 
  VulnerableSU, 
  ChallengingSU, 
  LaundryRecord, 
  FoodRecord, 
  EscalationRecord, 
  DocumentRecord, 
  AuditLog, 
  UserAccount, 
  AppSettings, 
  RoleType, 
  RolePermissions, 
  MaintenanceRecord, 
  SPCDRecord, 
  DataChangeRequest,
  UserGroup,
  PublicTransportRecord,
  SDComplianceRecord,
  GPAppointmentRecord,
  RFAWelfareCheckRecord,
  DispersalRecord,
  BookletCollectionRecord,
  SDVCSAgency,
  TransportFeedbackRecord,
  TransportChallengeRecord,
  TransportFundingRequestRecord,
  TransportRoomMoveRecord
} from '../types';

/**
 * Lead officers that older installs were seeded with. They were placeholders, not real staff, so
 * they are treated as unassigned when matching a property to an account.
 */
export const LEGACY_PLACEHOLDER_LEAD_OFFICERS: string[] = ["Michael Thorne","Sarah Jenkins","David Miller","Amina Begum","Rachel O'Connor","James Wilson","Priya Sharma","Robert Clarke","Gareth Edwards","Chloe Taylor","Thomas Evans","Hannah Foster","Liam Davis","Arjun Patel","Sophie Green"];

export const INITIAL_SITES: SiteInfo[] = [
  { id: 'site-519', pid: '519', name: 'Brit Hotel', address: '35 Hampton Street', city: 'London', capacity: 0, activeResidents: 0, council: 'Barnet Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-712', pid: '712', name: 'Leigham Court Hotel', address: '18 Leigham Crt Rd, London', city: 'Streatham, London', capacity: 0, activeResidents: 0, council: 'Lambeth Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-483', pid: '483', name: 'Maida Vale Aparthotel', address: 'Kilburn, London', city: 'Maida Vale, London', capacity: 0, activeResidents: 0, council: 'Westminster Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-640', pid: '640', name: 'Clapham South Dudley Hotel', address: '79-81 Clapham Common South Side', city: 'Clapham, London', capacity: 0, activeResidents: 0, council: 'Wandsworth Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-443', pid: '443', name: 'Holiday Inn Lambeth', address: '87 S Lambeth Rd', city: 'Lambeth, London', capacity: 0, activeResidents: 0, council: 'Lambeth Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-632', pid: '632', name: 'Stansted Hotel (Ibis Budget Bisop Stortford)', address: 'Birchanger Lane', city: 'Bishop\'s Stortford / Stansted', capacity: 0, activeResidents: 0, council: 'East Herts Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-449', pid: '449', name: 'Holiday Inn Old Street', address: '275 Old St', city: 'Islington, London', capacity: 0, activeResidents: 0, council: 'Islington Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-546', pid: '546', name: 'Holiday Inn Swiss Cottage', address: '152 – 156 Finchley Road', city: 'Camden, London', capacity: 0, activeResidents: 0, council: 'Camden Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-715', pid: '715', name: 'Ibis Cardiff City Centre', address: 'Churchill Way, Cardiff', city: 'Cardiff', capacity: 0, activeResidents: 0, council: 'Cardiff Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-665', pid: '665', name: 'Hilton Hampton - Ealing', address: '111 Uxbridge Rd, Ealing, London', city: 'Ealing, London', capacity: 0, activeResidents: 0, council: 'Ealing Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-562', pid: '562', name: 'Ibis Styles - Seven Kings', address: 'Cameron Rd, Ilford', city: 'Seven Kings, Redbridge', capacity: 0, activeResidents: 0, council: 'Redbridge Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-741', pid: '741', name: 'Clacton Pier Avenue', address: '107 – 111 Pier Avenue, Clacton', city: 'Clacton-on-Sea', capacity: 0, activeResidents: 0, council: 'Tendring District Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-776', pid: '776', name: 'Lea Halls', address: '70 Bute Street, Luton', city: 'Luton', capacity: 0, activeResidents: 0, council: 'Luton Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-820', pid: '820', name: 'Mercure Heathrow Hotel', address: 'Hayes', city: 'Heathrow, Hillingdon', capacity: 0, activeResidents: 0, council: 'Hillingdon Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-545', pid: '545', name: 'Parmiter PDA', address: 'Seth Court, 23 Parmiter Street', city: 'London', capacity: 0, activeResidents: 0, council: 'Tower Hamlets Council', leadOfficer: '', contactNumber: '', status: 'Active' },
  { id: 'site-burrows', pid: '—', name: 'Burrows Court', address: 'Windmill Lane, Notthingam', city: 'Nottingham', capacity: 0, activeResidents: 0, council: 'Nottingham City Council', leadOfficer: '', contactNumber: '', status: 'Active' }
];

export const INITIAL_REFERRALS: SGReferral[] = [];

export const INITIAL_VULNERABLE: VulnerableSU[] = [];

export const INITIAL_CHALLENGING: ChallengingSU[] = [];

export const INITIAL_LAUNDRY: LaundryRecord[] = [];

export const INITIAL_FOOD: FoodRecord[] = [];

export const INITIAL_ESCALATIONS: EscalationRecord[] = [];

export const INITIAL_DOCUMENTS: DocumentRecord[] = [];

export const INITIAL_MAINTENANCE_RECORDS: MaintenanceRecord[] = [];

export const INITIAL_SPCD_RECORDS: SPCDRecord[] = [];

export const INITIAL_CHANGE_REQUESTS: DataChangeRequest[] = [];

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'ce98b46b-4a6a-4a66-a70a-72e6c56d7691',
    name: 'Stack Master',
    email: 'stackmaster@sdcommercial.co.uk',
    role: 'Super Admin',
    assignedSites: ['All Sites'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: 'f9857dea-3bf4-4be4-8157-e24b97e5a4d4',
    name: 'Amplify Tester',
    email: 'aws@sdcommercial.co.uk',
    role: 'Super Admin',
    assignedSites: ['All Sites'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: '40a6fef4-6ad6-4ab4-b7cc-9821b646e0da',
    name: 'IT Support',
    email: 'itsupport@sdcommercial.co.uk',
    role: 'Admin',
    assignedSites: ['All Sites'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: '1c6508c5-ee2a-498c-a265-b324b03f0a1b',
    name: 'Dinesh Kodali',
    email: 'dineshkodali16@gmail.com',
    role: 'General Manager',
    assignedSites: ['Parmiter PDA', 'Holiday Inn Lambeth', 'Brit Hotel'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: 'd74df452-3a4f-43aa-a7af-fb545c379d2c',
    name: 'tahir',
    email: 'tahir@sdcommercial.co.uk',
    role: 'General Manager',
    assignedSites: ['Clacton Pier Avenue'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: 'cf7dac16-f306-491f-b268-9fd01ecccbd5',
    name: 'manoj',
    email: 'manoj@sdcommercial.co.uk',
    role: 'Regional Manager',
    assignedSites: ['All Sites'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: 'b43eb3af-766a-4b7b-becc-fa7131f40605',
    name: 'Dinesh Kodali (UK)',
    email: 'dineshkodali.uk@gmail.com',
    role: 'Regional Manager',
    assignedSites: ['All Sites'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: '82c079dd-ac07-48c8-84de-9ef2bb7d3260',
    name: 'dineshkodali7',
    email: 'dineshkodali7@gmail.com',
    role: 'Staff',
    assignedSites: ['Hilton Hampton - Ealing'],
    status: 'Active',
    lastActive: 'Recently'
  },
  {
    id: 'cf952765-33aa-4ba9-8261-3c3d4c66ade8',
    name: 'sdt-swetha',
    email: 'sdt-swetha@sdcommercial.co.uk',
    role: 'Staff',
    assignedSites: ['Clacton Pier Avenue'],
    status: 'Active',
    lastActive: 'Recently'
  }
];

export const INITIAL_USER_GROUPS: UserGroup[] = [
  {
    id: 'grp-1',
    name: 'Brit Hotel Team',
    description: 'Operations group for Brit Hotel',
    assignedProperty: 'Brit Hotel',
    assignedProperties: ['Brit Hotel'],
    userIds: []
  },
  {
    id: 'grp-2',
    name: 'Leigham Court Hotel Team',
    description: 'Operations group for Leigham Court Hotel',
    assignedProperty: 'Leigham Court Hotel',
    assignedProperties: ['Leigham Court Hotel'],
    userIds: []
  },
  {
    id: 'grp-3',
    name: 'Maida Vale Aparthotel Team',
    description: 'Operations group for Maida Vale Aparthotel',
    assignedProperty: 'Maida Vale Aparthotel',
    assignedProperties: ['Maida Vale Aparthotel'],
    userIds: []
  },
  {
    id: 'grp-4',
    name: 'Clapham South Dudley Hotel Team',
    description: 'Operations group for Clapham South Dudley Hotel',
    assignedProperty: 'Clapham South Dudley Hotel',
    assignedProperties: ['Clapham South Dudley Hotel'],
    userIds: []
  },
  {
    id: 'grp-5',
    name: 'Holiday Inn Lambeth Team',
    description: 'Operations group for Holiday Inn Lambeth',
    assignedProperty: 'Holiday Inn Lambeth',
    assignedProperties: ['Holiday Inn Lambeth'],
    userIds: []
  },
  {
    id: 'grp-6',
    name: 'Stansted Hotel Team',
    description: 'Operations group for Stansted Hotel (Ibis Budget Bisop Stortford)',
    assignedProperty: 'Stansted Hotel (Ibis Budget Bisop Stortford)',
    assignedProperties: ['Stansted Hotel (Ibis Budget Bisop Stortford)'],
    userIds: []
  },
  {
    id: 'grp-7',
    name: 'Holiday Inn Old Street Team',
    description: 'Operations group for Holiday Inn Old Street',
    assignedProperty: 'Holiday Inn Old Street',
    assignedProperties: ['Holiday Inn Old Street'],
    userIds: []
  },
  {
    id: 'grp-8',
    name: 'Holiday Inn Swiss Cottage Team',
    description: 'Operations group for Holiday Inn Swiss Cottage',
    assignedProperty: 'Holiday Inn Swiss Cottage',
    assignedProperties: ['Holiday Inn Swiss Cottage'],
    userIds: []
  },
  {
    id: 'grp-9',
    name: 'Ibis Cardiff City Centre Team',
    description: 'Operations group for Ibis Cardiff City Centre',
    assignedProperty: 'Ibis Cardiff City Centre',
    assignedProperties: ['Ibis Cardiff City Centre'],
    userIds: []
  },
  {
    id: 'grp-10',
    name: 'Hilton Hampton - Ealing Team',
    description: 'Operations group for Hilton Hampton - Ealing',
    assignedProperty: 'Hilton Hampton - Ealing',
    assignedProperties: ['Hilton Hampton - Ealing'],
    userIds: []
  },
  {
    id: 'grp-11',
    name: 'Ibis Styles - Seven Kings Team',
    description: 'Operations group for Ibis Styles - Seven Kings',
    assignedProperty: 'Ibis Styles - Seven Kings',
    assignedProperties: ['Ibis Styles - Seven Kings'],
    userIds: []
  },
  {
    id: 'grp-12',
    name: 'Clacton Pier Avenue Team',
    description: 'Operations group for Clacton Pier Avenue',
    assignedProperty: 'Clacton Pier Avenue',
    assignedProperties: ['Clacton Pier Avenue'],
    userIds: []
  },
  {
    id: 'grp-13',
    name: 'Lea Halls Team',
    description: 'Operations group for Lea Halls',
    assignedProperty: 'Lea Halls',
    assignedProperties: ['Lea Halls'],
    userIds: []
  },
  {
    id: 'grp-14',
    name: 'Mercure Heathrow Hotel Team',
    description: 'Operations group for Mercure Heathrow Hotel',
    assignedProperty: 'Mercure Heathrow Hotel',
    assignedProperties: ['Mercure Heathrow Hotel'],
    userIds: []
  },
  {
    id: 'grp-15',
    name: 'Parmiter PDA Team',
    description: 'Operations group for Parmiter PDA',
    assignedProperty: 'Parmiter PDA',
    assignedProperties: ['Parmiter PDA'],
    userIds: []
  },
  {
    id: 'grp-16',
    name: 'Burrows Court Team',
    description: 'Operations group for Burrows Court',
    assignedProperty: 'Burrows Court',
    assignedProperties: ['Burrows Court'],
    userIds: []
  }
];

export const INITIAL_AUDIT: AuditLog[] = [
  {
    id: 'aud-sys-init',
    timestamp: new Date().toISOString(),
    action: 'SETTINGS_UPDATE',
    module: 'Settings',
    targetItem: 'Clean Production Database Initialized',
    performedByRole: 'Super Admin',
    performedByUser: 'System',
    site: 'All Sites',
    details: 'System initialized in clean state ready for live operational data input across all 16 accommodation properties.'
  }
];

export const INITIAL_SETTINGS: AppSettings = {
  pageSize: 10,
  enableFastCache: true,
  compactView: false,
  reduceAnimations: false,
  autoSaveDrafts: true,
  enableColumnPinning: true,
  autoLogoutMinutes: 15,
  strictSiteIsolation: true,
  requireConfirmForEdits: true,
  requireConfirmForDeletes: true,
  requireConfirmForCreates: true,
  requireConfirmForArchives: true,
  sharePointSyncIntervalMinutes: 15,
  lastSharePointSync: 'Never',
  autoArchiveDaysCompleted: 30,
  sharePointWorkbookUrl: 'https://commercialtrackers.sharepoint.com/:x:/r/sites/SD-Operations/Shared%20Documents/SD_Commercial_Trackers_Master.xlsx',
  sharePointWorkbookName: 'SD_Commercial_Trackers_Master.xlsx',
  sharePointTargetFolder: 'sites/SD-Operations/Shared Documents/Master Workbooks',
  sharePointDefaultSheet: 'Referrals_Master',
  sharePointAutoSyncEnabled: true,
  pageMaintenance: {},
  maintenanceMessage: 'This page is currently undergoing scheduled maintenance and updates. It will be restored shortly.'
};

export const INITIAL_ROLE_PERMISSIONS: Record<RoleType, RolePermissions> = {
  'Super Admin': {
    canViewAllProperties: true,
    canCreateRecords: true,
    canEditRecords: true,
    canDeleteRecords: true,
    canArchiveRestore: true,
    canExportData: true,
    canManageProperties: true,
    canManageFiles: true,
    canManageUsers: true,
    canManageSettings: true,
    canManageFinance: true,
    canManageSuUsers: true
  },
  'Admin': {
    canViewAllProperties: true,
    canCreateRecords: true,
    canEditRecords: true,
    canDeleteRecords: true,
    canArchiveRestore: true,
    canExportData: true,
    canManageProperties: true,
    canManageFiles: true,
    canManageUsers: true,
    canManageSettings: true,
    canManageFinance: true,
    canManageSuUsers: true
  },
  'Regional Manager': {
    canViewAllProperties: true,
    canCreateRecords: true,
    canEditRecords: true,
    canDeleteRecords: false,
    canArchiveRestore: true,
    canExportData: true,
    canManageProperties: false,
    canManageFiles: true,
    canManageUsers: false,
    canManageSettings: false,
    canManageFinance: false,
    canManageSuUsers: true
  },
  'General Manager': {
    canViewAllProperties: false,
    canCreateRecords: true,
    canEditRecords: true,
    canDeleteRecords: false,
    canArchiveRestore: true,
    canExportData: true,
    canManageProperties: false,
    canManageFiles: false,
    canManageUsers: false,
    canManageSettings: false,
    canManageFinance: false,
    canManageSuUsers: true
  },
  'Area Manager': {
    canViewAllProperties: false,
    canCreateRecords: true,
    canEditRecords: true,
    canDeleteRecords: false,
    canArchiveRestore: true,
    canExportData: true,
    canManageProperties: false,
    canManageFiles: false,
    canManageUsers: false,
    canManageSettings: false,
    canManageFinance: false,
    canManageSuUsers: true
  },
  'Staff': {
    canViewAllProperties: false,
    canCreateRecords: true,
    canEditRecords: true,
    canDeleteRecords: false,
    canArchiveRestore: false,
    canExportData: false,
    canManageProperties: false,
    canManageFiles: false,
    canManageUsers: false,
    canManageSettings: false,
    canManageFinance: false,
    canManageSuUsers: true
  }
};
// 1. Initial Public Transport Records
export const INITIAL_PUBLIC_TRANSPORT_RECORDS: PublicTransportRecord[] = [];

// 2. Initial SD-Compliance Records
export const INITIAL_COMPLIANCE_RECORDS: SDComplianceRecord[] = [];

// 3. Initial GP Appointment Records
export const INITIAL_GP_APPOINTMENT_RECORDS: GPAppointmentRecord[] = [];

// 4. Initial RFA Welfare Check Records
export const INITIAL_RFA_WELFARE_RECORDS: RFAWelfareCheckRecord[] = [];

// 5. Initial Dispersal Sheet Records
export const INITIAL_DISPERSAL_RECORDS: DispersalRecord[] = [];

// IA Hotel Names for Booklet Tracker
export const IA_HOTEL_NAMES: string[] = [
  'IBIS Seven kings',
  'Leigham Court',
  'HI Lambeth',
  'Mercure Heathrow',
  'Brit castle Hotel',
  'Lea Halls',
  'BW Atlantic Hotel',
  'Pier Avenue',
  'IBIS Bishop Stortford Stansted',
  'HI Old Street',
  'Maida Vale Apt Hotel',
  'IBIS Cardiff',
  'HI Swiss Cottage',
  'Clapham South Dudley',
  'Parmiter - Seth Court',
  'Hilton By Hampton'
];

// Initial Booklet Collection Data across all requested booklets & languages
export const INITIAL_BOOKLET_RECORDS: BookletCollectionRecord[] = [];

// SD VCS Hotel Names
export const SD_VCS_HOTEL_NAMES: string[] = [
  'Seven Kings',
  'Parmiter St.',
  'Old St.',
  'Brit Hotel',
  'Swiss Cottage',
  'Maida Vale',
  'Leigham Court',
  'Lambeth',
  'Clapham',
  'Mercure Heathrow',
  'Clacton Pier',
  'Stanstead',
  'Lea Halls',
  'BW Atlantic',
  'Ibis Cardiff',
  'Hampton Hilton'
];

// Initial SD VCS Support Agencies (Organized by Hotel)
export const INITIAL_VCS_AGENCIES: SDVCSAgency[] = [];

// =====================================================================
// Public Transport Module Enhancement Seed Data
// =====================================================================

export const INITIAL_TRANSPORT_FEEDBACK: TransportFeedbackRecord[] = [];

export const INITIAL_TRANSPORT_CHALLENGES: TransportChallengeRecord[] = [];

export const INITIAL_TRANSPORT_FUNDING_REQUESTS: TransportFundingRequestRecord[] = [];

export const INITIAL_TRANSPORT_ROOM_MOVES: TransportRoomMoveRecord[] = [];
