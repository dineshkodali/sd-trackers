import React, { useState, useEffect } from 'react';
import { usePagedRows } from '../common/Pagination';
import { pickActivePlacement } from '../../utils/placementSelection';
import { repositoryDocsForServiceUser } from '../../utils/repositoryDocuments';
import { getServiceUserRecords } from '../../utils/serviceUserRecords';
import { SUPeepTab } from './SUPeepTab';
import { SUExportModal } from './SUExportModal';
import { maskNhsNumber } from '../../utils/nhsNumber';
import type { ExportSection } from '../../utils/suExport';
import { SUAttendanceTab } from './SUAttendanceTab';
import { SUHealthcareCard } from './SUHealthcareCard';
import { RecordDetailModal } from '../common/RecordDetailModal';
import { IconEye as EyeIcon, IconClipboardCheck as ClipboardCheck } from '@tabler/icons-react';
import { SUIncidentsTab, SUReferralsTab, SUGpTab, SUTransportTab, SUOtherWelfareTable } from './SURecordTabs';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { IconArrowLeft as ArrowLeft, IconChevronRight as ChevronRight, IconBuilding as Building2, IconDoorEnter as DoorOpen, IconEdit as Edit3, IconArrowsLeftRight as ArrowRightLeft, IconFileText as FileText, IconUserMinus as UserMinus, IconTrash as Trash2, IconDownload as Download } from '@tabler/icons-react';
import { suPropertyService } from '../../services/suPropertyService';
import { suPropertyDetailsService } from '../../services/suPropertyDetailsService';
import { useApp } from '../../context/AppContext';
import { 
  ServiceUserMaster, 
  ServiceUserContact,
  PropertyMaster, 
  PropertyRoom, 
  Placement, 
  ServiceUserHouseholdMember, 
  ServiceUserSupportRecord, 
  ServiceUserDocument, 
  UnifiedActivityItem 
} from '../../types/masterData';
import { SUActivityTimeline } from './SUActivityTimeline';
import { SUArchivePanel } from './SUArchivePanel';
import { SUEducationTab } from './SUEducationTab';
import { SUHousehold } from './SUHousehold';
import { SUReportsHistoryTab } from './SUReportsHistoryTab';
import { reportHistoryService } from '../../services/reportHistoryService';
import { SuOysterUsage } from '../transport/OysterCardsSection';
import { isChildByDob } from '../../utils/suEnhancementsLogic';
import { MoveAccommodationModal } from './MoveAccommodationModal';
import { MasterDocumentModal } from '../common/MasterDocumentModal';
import { SUOnboardingTab } from '../onboarding/SUOnboardingTab';
import { isOnboardingComplete, onboardingProgress, onboardingFromRow, type ArrivalOnboarding } from '../../utils/arrivalOnboarding';
import { ArrivalOnboardingModal } from '../onboarding/ArrivalOnboardingModal';
import { SuProfileTabBar } from './SuProfileTabBar';
import { SuRegisterRecords } from './SuRegisterRecords';
import { SU_PROFILE_GROUPS } from '../../config/siteRegisters';
import { ensureSuContact } from '../../utils/arrivalServiceUserSync';
import { fillContactBlanks } from '../../utils/suContactSync';
import { suDetailSections } from '../../utils/suDetails';
import { canViewNhsNumber } from '../../utils/suTrackerAccess';
import { parseSUNeeds } from './ServiceUserSupportDocsSections';
import { SUAllDetails } from './SUAllDetails';
import { SUFoodIntakeTab } from './SUFoodIntakeTab';
import { canEditSuTrackers } from '../../utils/suTrackerAccess';
import { peepFromDisability } from '../../utils/arrivalOnboarding';
import { OnboardingRing } from '../onboarding/OnboardingRing';
import { suTrackerService } from '../../services/suTrackerService';
import { ensureDone } from '../../utils/writeFeedback';
import { 
  SUOverviewTab, 
  SUPersonalTab, 
  SUAccommodationTab, 
  SUHouseholdTab, 
  SUSupportTab, 
  SUDocumentsTab 
} from './SUProfileTabs';

interface ServiceUserProfileViewProps {
  serviceUser: ServiceUserMaster;
  initialTab?: string;
  /** Open another Service User's profile (used by the family group links). */
  onOpenServiceUser?: (suId: string) => void;
  onBack: () => void;
  onEditSU: (su: ServiceUserMaster) => void;
  onRefreshData: () => void;
}

/** The compliance tracker's record groups: Visits, Audits & Activities, Action Plans, Meeting Minutes. */
const SU_REGISTER_GROUPS = SU_PROFILE_GROUPS;

export const ServiceUserProfileView: React.FC<ServiceUserProfileViewProps> = ({
  serviceUser,
  initialTab,
  onOpenServiceUser,
  onBack,
  onEditSU,
  onRefreshData
}) => {
  const {
    sites, welfareChecks, foodSurveys, roomChecks, canManageSuUsers, requestConfirmation, canAccessPage, canPageAction, dailyRegisterRecords, navigateToRecord,
    irRecords, challengingSUs, referrals, rfaWelfareRecords, mhComplaintWelfareRecords,
    gpAppointmentRecords, publicTransportRecords, documents: repositoryDocuments, newArrivalsRecords,
    updateNewArrivalRecord, users: appUsers, currentUserName, currentUserRole
  } = useApp();
  // An archived record is read-only for routine edits; it changes only through an approved restore request
  const isArchived = serviceUser.status === 'Archived' || serviceUser.archiveStatus === 'Archived';
  const canCRUD = canManageSuUsers() && !isArchived;

  const [activeTab, setActiveTab] = useState<string>(initialTab || 'overview');
  const [contact, setContact] = useState<ServiceUserContact | null>(null);
  const [activePlacement, setActivePlacement] = useState<Placement | null>(null);
  const [placementHistory, setPlacementHistory] = useState<Placement[]>([]);
  const [currentProperty, setCurrentProperty] = useState<PropertyMaster | null>(null);
  const [currentRoom, setCurrentRoom] = useState<PropertyRoom | null>(null);
  const [household, setHousehold] = useState<ServiceUserHouseholdMember[]>([]);
  const [supportRecords, setSupportRecords] = useState<ServiceUserSupportRecord[]>([]);
  const [documents, setDocuments] = useState<ServiceUserDocument[]>([]);
  const [reportsCount, setReportsCount] = useState<number>(0);
  const [activityItems, setActivityItems] = useState<UnifiedActivityItem[]>([]);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  // A saved record opened for reading without leaving the profile
  const [viewing, setViewing] = useState<{ heading: string; record: any; page?: string } | null>(null);

  // Sub-record modals
  const [showAddSupport, setShowAddSupport] = useState(false);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [docToEdit, setDocToEdit] = useState<ServiceUserDocument | undefined>();
  const [newSupportCat, setNewSupportCat] = useState('General Support');
  const [newSupportDesc, setNewSupportDesc] = useState('');

  const loadProfileData = async (suId: string) => {
    setLoading(true);
    try {
      const [plcsRes, cts, hhRes, spRes, docRes, actRes, repRes] = await Promise.all([
        suPropertyService.getPlacements({ suId }),
        suPropertyDetailsService.getSUContacts(suId),
        suPropertyDetailsService.getSUHousehold(suId),
        suPropertyDetailsService.getSUSupport(suId),
        suPropertyDetailsService.getSUDocuments(suId),
        suPropertyDetailsService.getUnifiedSUActivity(suId, serviceUser.externalReference),
        reportHistoryService.fetchSUReports(suId, { includeArchived: true })
      ]);

      const plcs = plcsRes.success && plcsRes.data ? plcsRes.data : [];
      setPlacementHistory(plcs);
      setContact(cts?.[0] || null);
      if (Array.isArray(hhRes)) setHousehold(hhRes);
      if (Array.isArray(spRes)) setSupportRecords(spRes);
      if (Array.isArray(docRes)) setDocuments(docRes);
      if (Array.isArray(actRes)) setActivityItems(actRes);
      if (repRes.success && Array.isArray(repRes.data)) setReportsCount(repRes.data.length);

      const active = pickActivePlacement(plcs);
      setActivePlacement(active);

      if (active?.propertyId) {
        const propRes = await suPropertyService.getProperty(active.propertyId);
        if (propRes.success && propRes.data) setCurrentProperty(propRes.data);
      } else {
        setCurrentProperty(null);
      }

      if (active?.roomId) {
        const rmRes = await suPropertyService.getRoom(active.roomId);
        if (rmRes.success && rmRes.data) setCurrentRoom(rmRes.data);
      } else {
        setCurrentRoom(null);
      }
    } catch (err) {
      console.error('Failed to load SU profile data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (serviceUser) {
      loadProfileData(serviceUser.id);
    }
  }, [serviceUser]);

  const currentSite = sites.find(s => s.id === (activePlacement?.siteId || serviceUser.siteId));

  const suWelfare = welfareChecks.filter(w => 
    w.suId === serviceUser.id || 
    (serviceUser.externalReference && w.portReference === serviceUser.externalReference)
  );

  const suRecords = React.useMemo(() => getServiceUserRecords(serviceUser, {
    irRecords, challengingSUs, referrals, welfareChecks, rfaWelfareRecords, mhComplaintWelfareRecords,
    gpAppointmentRecords, publicTransportRecords
  }), [serviceUser, irRecords, challengingSUs, referrals, welfareChecks, rfaWelfareRecords, mhComplaintWelfareRecords, gpAppointmentRecords, publicTransportRecords]);

  const suFood = foodSurveys.filter(f => 
    f.suId === serviceUser.id || 
    (serviceUser.externalReference && f.portReference === serviceUser.externalReference)
  );

  const suRooms = roomChecks.filter(r => 
    r.suId === serviceUser.id || 
    (activePlacement?.roomId && r.roomId === activePlacement.roomId)
  );

  const handleCreateSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupportDesc.trim()) return;
    await suPropertyDetailsService.addSUSupport({
      suId: serviceUser.id,
      category: newSupportCat,
      description: newSupportDesc.trim(),
      priority: 'Medium',
      startDate: new Date().toISOString(),
      status: 'Open'
    });
    setNewSupportDesc('');
    setShowAddSupport(false);
    loadProfileData(serviceUser.id);
  };

  const handleDischarge = () => {
    requestConfirmation({
      title: 'Discharge Service User',
      message: `Are you sure you want to discharge ${serviceUser.firstName} ${serviceUser.lastName}? Their current room placement will be closed and the room released.`,
      isDanger: false,
      onConfirm: async () => {
        try {
          const res = await suPropertyService.updateServiceUser(serviceUser.id, { status: 'Discharged' });
          if (res.success) {
            onRefreshData();
            loadProfileData(serviceUser.id);
          }
        } catch (err) {
          console.error('Failed to discharge SU:', err);
        }
      }
    });
  };

  const handleDeleteSU = () => {
    requestConfirmation({
      title: 'Delete Service User',
      message: `Are you sure you want to permanently delete ${serviceUser.firstName} ${serviceUser.lastName} (${serviceUser.suReference})? Placements, household members, and support records will be deleted.`,
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await suPropertyService.deleteServiceUser(serviceUser.id, serviceUser.suReference, `${serviceUser.firstName} ${serviceUser.lastName}`);
          if (res.success) {
            onRefreshData();
            onBack();
          }
        } catch (err) {
          console.error('Failed to delete SU:', err);
        }
      }
    });
  };

  const handleEndPlacement = (placementId: string) => {
    requestConfirmation({
      title: 'End Accommodation Placement',
      message: 'Are you sure you want to end this active placement? The room will be released immediately.',
      isDanger: false,
      onConfirm: async () => {
        try {
          const res = await suPropertyService.endPlacement(placementId, 'Manually ended by staff');
          if (res.success) {
            onRefreshData();
            loadProfileData(serviceUser.id);
          }
        } catch (err) {
          console.error('Failed to end placement:', err);
        }
      }
    });
  };

  const handleDeletePlacement = (placementId: string) => {
    requestConfirmation({
      title: 'Delete Placement Record',
      message: 'Are you sure you want to delete this accommodation placement record?',
      isDanger: true,
      onConfirm: async () => {
        try {
          const res = await suPropertyService.deletePlacement(placementId);
          if (res.success) {
            onRefreshData();
            loadProfileData(serviceUser.id);
          }
        } catch (err) {
          console.error('Failed to delete placement:', err);
        }
      }
    });
  };

  const handleAddHouseholdMember = async (memberData: Partial<ServiceUserHouseholdMember>) => {
    try {
      const res = await suPropertyDetailsService.addSUHouseholdMember({
        ...memberData,
        suId: serviceUser.id
      });
      if (res.success) {
        loadProfileData(serviceUser.id);
      }
    } catch (err) {
      console.error('Failed to add household member:', err);
    }
  };

  const handleDeleteHouseholdMember = (memberId: string) => {
    requestConfirmation({
      title: 'Delete Household Member',
      message: 'Are you sure you want to remove this household member?',
      isDanger: true,
      onConfirm: async () => {
        try {
          if (ensureDone(await suPropertyDetailsService.deleteSUHouseholdMember(memberId), 'Deleting the household member')) loadProfileData(serviceUser.id);
        } catch (err) {
          console.error('Failed to delete household member:', err);
        }
      }
    });
  };

  const handleDeleteSupport = (supportId: string) => {
    requestConfirmation({
      title: 'Delete Support Record',
      message: 'Are you sure you want to remove this support ticket?',
      isDanger: true,
      onConfirm: async () => {
        try {
          if (ensureDone(await suPropertyDetailsService.deleteSUSupport(supportId), 'Deleting the support record')) loadProfileData(serviceUser.id);
        } catch (err) {
          console.error('Failed to delete support record:', err);
        }
      }
    });
  };

  const handleUpdateSupportStatus = async (supportId: string, newStatus: string) => {
    try {
      await suPropertyDetailsService.updateSUSupport(supportId, { status: newStatus as any });
      loadProfileData(serviceUser.id);
    } catch (err) {
      console.error('Failed to update support status:', err);
    }
  };

  // The arrival this Service User was registered from (matched on Port ref); holds the onboarding checklist.
  const arrivalRecord = (() => {
    const ref = (serviceUser.externalReference || serviceUser.suReference || '').trim().toLowerCase();
    return ref ? (newArrivalsRecords || []).find(a => (a.portReference || '').trim().toLowerCase() === ref) || null : null;
  })();
  // The checklist lives in su_onboarding (one row per Service User). Older arrivals that still carry it on the arrival record are read as a fallback.
  const [onbRow, setOnbRow] = useState<any | null>(null);
  const [onbLoaded, setOnbLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    setOnbLoaded(false);
    suTrackerService.getOnboardingForSu(serviceUser.id).then(res => { if (live) { setOnbRow((res as any).data || null); setOnbLoaded(true); } }).catch(() => live && setOnbLoaded(true));
    return () => { live = false; };
  }, [serviceUser.id]);
  const onboarding: ArrivalOnboarding | null = onboardingFromRow(onbRow) || (arrivalRecord?.onboarding as ArrivalOnboarding | undefined) || null;
  // A Service User is a Draft while a checklist exists and is not 100% complete.
  const isDraft = !!onboarding && !onboarding.completedAt;
  const obProgress = onboardingProgress(onboarding);
  const hasChecklist = !!onboarding;
  // A profile with no phone / email on its contact row is filled from what was typed on the arrival or its checklist (blanks only, once per profile).
  const contactBackfilled = React.useRef('');
  useEffect(() => {
    if (!onbLoaded || contactBackfilled.current === serviceUser.id) return;
    const mobile = onboarding?.values?.contactNumber || arrivalRecord?.contactNumber;
    const email = onboarding?.values?.email || arrivalRecord?.email;
    if (!mobile && !email) return;
    contactBackfilled.current = serviceUser.id;
    ensureSuContact(serviceUser.id, { mobile, email }).then(w => { if (!w) loadProfileData(serviceUser.id); }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onbLoaded, serviceUser.id]);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [gpRow, setGpRow] = useState<any | null>(null);
  useEffect(() => {
    let live = true;
    setGpRow(null);
    suTrackerService.getGpRegistrationForSu(serviceUser.id).then(res => { if (live) setGpRow((res as any).data || null); }).catch(() => undefined);
    return () => { live = false; };
  }, [serviceUser.id]);
  // This person's register rows (by Port Ref), newest first
  const suRegisterRows = (() => {
    const ref = (serviceUser.externalReference || serviceUser.suReference || '').trim().toLowerCase();
    return ref ? (dailyRegisterRecords || []).filter(r => (r.portRef || '').trim().toLowerCase() === ref).sort((a, b) => String(b.checkInDate || '').localeCompare(String(a.checkInDate || ''))) : [];
  })();
  // Phone / email typed on the checklist, arrival or register are shown when the profile's own are blank
  const shownContact = fillContactBlanks(serviceUser.id, contact?.suId === serviceUser.id ? contact : null, [
    { mobile: onboarding?.values?.contactNumber, email: onboarding?.values?.email },
    { mobile: arrivalRecord?.contactNumber, email: arrivalRecord?.email },
    ...suRegisterRows.map(r => ({ mobile: r.contactNo, email: r.email }))
  ]);
  const [gpPractices, setGpPractices] = useState<string[]>([]);
  const autoOpened = React.useRef(false);
  // A freshly registered arrival opens straight onto its checklist (once).
  useEffect(() => {
    if (onbLoaded && isDraft && obProgress.done === 0 && !autoOpened.current && canCRUD) { autoOpened.current = true; setChecklistOpen(true); }
  }, [onbLoaded, isDraft, obProgress.done, canCRUD]);
  useEffect(() => {
    if (!checklistOpen || gpPractices.length) return;
    suTrackerService.listGpRegistrations().then(res => {
      if ((res as any).ok === false) return;
      const rows: any[] = ((res as any).data || []);
      setGpPractices(Array.from(new Set(rows.map(r => String(r.gpPractice || '').trim()).filter(Boolean))).sort());
    }).catch(() => undefined);
  }, [checklistOpen]);
  const welfareOfficers = Array.from(new Set((appUsers || []).filter(u => u.status === 'Active').map(u => u.name).filter(Boolean))).sort();
  const saveChecklist = async (next: ArrivalOnboarding, complete: boolean) => {
    const res = await suTrackerService.saveOnboardingForSu({
      suId: serviceUser.id, portReference: serviceUser.externalReference || serviceUser.suReference || '', onboarding: next
    }, currentUserName);
    if (!(res as any).success) { alert(`The checklist was not saved: ${(res as any).error}`); return; }
    setOnbRow((res as any).data);
    setChecklistOpen(false);
    // Phone and email given in the checklist also go on the profile's contact details (blanks only)
    const contactWarning = await ensureSuContact(serviceUser.id, { mobile: next.values?.contactNumber, email: next.values?.email });
    if (contactWarning) alert(contactWarning); else loadProfileData(serviceUser.id);
    // Once onboarded, the person leaves the New Arrivals list.
    if (complete && arrivalRecord) updateNewArrivalRecord(arrivalRecord.id, { status: 'Onboarded', onboarding: next as any });
    if (complete) alert(`${serviceUser.firstName} ${serviceUser.lastName} is now fully onboarded (checklist 100% complete).`);
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    ...(onboarding ? [{ id: 'onboarding', label: `Onboarding${onboarding.completedAt ? ' ✓' : ` (${obProgress.percent}%)`}` }] : []),
    { id: 'personal', label: 'Personal & Contact' },
    { id: 'accommodation', label: 'Accommodation' },
    { id: 'household', label: `Household (${household.length})` },
    { id: 'support', label: `Support (${supportRecords.length})` },
    { id: 'documents', label: `Documents (${documents.length + repositoryDocsForServiceUser(repositoryDocuments, serviceUser).length})` },
    { id: 'reports', label: `Reports History (${reportsCount})` },
    { id: 'incidents', label: `Incident Reports (${suRecords.incidents.length})` },
    { id: 'referrals', label: `SG Referrals (${suRecords.referrals.length})` },
    { id: 'welfare', label: `Welfare Checks (${suWelfare.length + suRecords.otherWelfare.length})` },
    { id: 'gp', label: `GP Appointments (${suRecords.gp.length})` },
    { id: 'transport', label: `Public Transport (${suRecords.transport.length})` },
    { id: 'peep', label: 'PEEP' },
    ...(canAccessPage('suAttendance') ? [{ id: 'attendance', label: 'Attendance' }] : []),
    ...(canAccessPage('food') && canEditSuTrackers(currentUserRole) ? [{ id: 'foodIntake', label: 'Food Intake' }] : []),
    // Shown only when the date of birth says the person is under 18
    ...(isChildByDob(serviceUser.dateOfBirth) ? [{ id: 'education', label: 'Education' }] : []),
    { id: 'foodSurveys', label: `Food Surveys (${suFood.length})` },
    { id: 'roomChecks', label: `Room Checks (${suRooms.length})` },
    // Compliance tracker records (visits, audits, action plans, meetings) for the property this person lives in
    ...(canAccessPage('compliance') ? SU_REGISTER_GROUPS.map(g => ({ id: `reg:${g.id}`, label: g.title })) : []),
    { id: 'activity', label: 'Activity' }
  ];
  const activeRegisterGroup = SU_REGISTER_GROUPS.find(g => `reg:${g.id}` === activeTab);

  const pg1 = usePagedRows(suWelfare);

  // Export: null = closed; ids left out = every section ticked
  const [exporting, setExporting] = useState<{ ids?: string[] } | null>(null);
  const canExport = canPageAction('suUsers', 'export');
  /** Which export sections each tab shows. Register tabs and the rest match by id. */
  const EXPORT_IDS: Record<string, string[]> = {
    overview: ['profile'], personal: ['profile', 'details'], accommodation: ['accommodation'],
    household: ['household', 'family'], welfare: ['welfare', 'welfareRfa', 'welfareMh'],
    incidents: ['incidents', 'challenging'], gp: ['gpRegistration', 'gp'], transport: ['transport', 'oyster']
  };
  const tabExportIds = activeRegisterGroup ? ['registers'] : EXPORT_IDS[activeTab] || [activeTab];

  const exportSections = (): ExportSection[] => {
    const pairs = (items: [string, unknown][]) => items.map(([label, value]) => ({ label, value: String(value ?? '').trim() || '—' }));
    const rows = (id: string, title: string, dateKey: string, records: any[]): ExportSection => ({ id, title, kind: 'records', dateKey, records });
    const ids = (list: { id: string }[]) => new Set(list.map(r => r.id));
    const c: any = shownContact || {};
    const incidentIds = ids(suRecords.incidents);
    const otherIds = ids(suRecords.otherWelfare);
    const details = suDetailSections({
      arrival: arrivalRecord, register: suRegisterRows, onboarding, gp: gpRow,
      needs: parseSUNeeds(supportRecords), showNhs: canViewNhsNumber(currentUserRole)
    });
    // Health and needs share one section; the arrival, register and checklist keep their own
    const detailItems = (list: typeof details) => list.flatMap(d => d.items.map(i => ({
      label: list.length > 1 ? `${d.title}: ${i.label}` : i.label,
      value: [i.value, ...(i.files || []).map((x: any) => x.name)].filter(Boolean).join(', ')
    })));
    return [
      { id: 'profile', title: 'Personal & Contact', kind: 'fields', items: pairs([
        ['SU reference', serviceUser.suReference], ['Port reference', serviceUser.externalReference], ['Case reference', serviceUser.caseReference],
        ['First name', serviceUser.firstName], ['Middle name', serviceUser.middleName], ['Last name', serviceUser.lastName], ['Preferred name', serviceUser.preferredName],
        ['Status', serviceUser.status], ['Date of birth', serviceUser.dateOfBirth], ['Gender', serviceUser.gender], ['Nationality', serviceUser.nationality],
        ['Preferred language', serviceUser.preferredLanguage], ['Interpreter required', serviceUser.interpreterRequired ? 'Yes' : 'No'],
        ['Referral date', serviceUser.referralDate], ['Arrival date', serviceUser.arrivalDate], ['Vulnerable', serviceUser.vulnerable],
        ['Disability category', serviceUser.disabilityCategory], ['Disability type', serviceUser.disabilityType],
        ['Evacuation plan', serviceUser.personalEvacuationPlan], ['GP registration', serviceUser.gpRegistration],
        ['Property', currentProperty?.propertyName], ['Room', currentRoom?.roomNumber], ['Site', currentSite?.name],
        ['Mobile', c.mobile], ['Alternative phone', c.alternativePhone], ['Email', c.email], ['Preferred contact method', c.preferredContactMethod],
        ['Emergency contact name', c.emergencyContactName], ['Emergency contact relationship', c.emergencyContactRelationship],
        ['Emergency contact phone', c.emergencyContactPhone], ['Emergency contact email', c.emergencyContactEmail]
      ]) },
      { id: 'details', title: 'Health, Arrival & Register', kind: 'fields', items: detailItems(details.filter(d => d.title !== 'Onboarding checklist')) },
      ...(onboarding ? [{ id: 'onboarding', title: 'Onboarding Checklist', kind: 'fields' as const, items: detailItems(details.filter(d => d.title === 'Onboarding checklist')) }] : []),
      rows('accommodation', 'Accommodation', 'startDate', placementHistory),
      rows('household', 'Household', '', household),
      rows('support', 'Support', 'startDate', supportRecords),
      rows('documents', 'Documents', 'createdAt', [...documents, ...repositoryDocsForServiceUser(repositoryDocuments, serviceUser)]),
      rows('welfare', 'Welfare Checks', 'checkDatetime', suWelfare),
      rows('welfareRfa', 'RFA Welfare Checks', 'date', (rfaWelfareRecords || []).filter(r => otherIds.has(r.id))),
      rows('welfareMh', 'MH Complaint Welfare Checks', 'date', (mhComplaintWelfareRecords || []).filter(r => otherIds.has(r.id))),
      rows('incidents', 'Incident Reports', 'date', (irRecords || []).filter(r => incidentIds.has(r.id))),
      rows('challenging', 'Challenging Behaviour', 'dateOfIncident', (challengingSUs || []).filter(r => incidentIds.has(r.id))),
      rows('referrals', 'SG Referrals', 'dateReferred', suRecords.referrals),
      ...(gpRow ? [{ id: 'gpRegistration', title: 'GP Registration', kind: 'fields' as const, items: pairs([
        ['GP practice', gpRow.gpPractice], ['Pharmacy', gpRow.pharmacy],
        ['NHS number', canViewNhsNumber(currentUserRole) ? gpRow.nhsNumber : maskNhsNumber(gpRow.nhsNumber)]
      ]) }] : []),
      rows('gp', 'GP Appointments', 'appointmentDate', suRecords.gp),
      rows('transport', 'Public Transport', 'appointmentDate', suRecords.transport),
      rows('foodSurveys', 'Food Surveys', 'createdAt', suFood),
      rows('roomChecks', 'Room Checks', 'inspectionDate', suRooms),
      rows('activity', 'Activity', 'date', activityItems)
    ];
  };
  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Breadcrumb Navigation Bar */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs px-4 py-2.5 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="font-semibold text-neutral-600 hover:text-[#0d9488] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Service Users</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
          <span className="font-mono text-[11px] text-[#0f766e] bg-[#f0fdfa] border border-[#99f6e4] px-1.5 py-0.5 rounded-xs font-bold">
            {serviceUser.suReference}
          </span>
          <span className="font-bold text-[#242424]">
            {serviceUser.firstName} {serviceUser.lastName}
          </span>
          {serviceUser.externalReference && (
            <span className="text-[11px] text-neutral-500 font-mono">({serviceUser.externalReference})</span>
          )}
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-1 text-xs font-semibold text-neutral-700 hover:text-neutral-900 hover:bg-[#edebe9] rounded-xs border border-[#d1d1d1] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Service Users</span>
        </button>
      </div>

      {/* Main Profile In-Page Container */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs shadow-2xs overflow-hidden flex flex-col">
        {/* Profile Header */}
        <div className="p-5 border-b border-[#e5e5e5] bg-[#faf9f8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-mono text-xs bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4] px-2 py-0.5 rounded-xs font-bold">
                {serviceUser.suReference}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                serviceUser.status === 'Active' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-neutral-100 text-neutral-700 border-neutral-300'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${serviceUser.status === 'Active' ? 'bg-emerald-500' : 'bg-neutral-400'}`}></span>
                {serviceUser.status}
              </span>
              {onboarding && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${isDraft ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                  {isDraft ? `DRAFT · onboarding ${obProgress.percent}%` : 'Onboarded'}
                </span>
              )}
              {serviceUser.interpreterRequired && (
                <span className="text-[11px] font-semibold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-xs">
                  Interpreter Needed
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold text-[#242424] tracking-tight">
              {serviceUser.firstName} {serviceUser.middleName} {serviceUser.lastName}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500 mt-2">
              <span className="flex items-center gap-1 font-medium text-[#242424]">
                <Building2 className="w-3.5 h-3.5 text-[#0d9488]" />
                {currentSite?.name || 'Unassigned Site'}
              </span>
              <span className="flex items-center gap-1 font-medium text-[#242424]">
                <DoorOpen className="w-3.5 h-3.5 text-[#0d9488]" />
                {currentProperty ? currentProperty.propertyName : 'No Property'}
                {currentRoom ? ` — Room ${currentRoom.roomNumber}` : ''}
              </span>
              {serviceUser.dateOfBirth && (
                <span>DOB: <strong>{serviceUser.dateOfBirth}</strong></span>
              )}
              {serviceUser.nationality && (
                <span>Nationality: <strong>{serviceUser.nationality}</strong></span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <OnboardingRing percent={hasChecklist ? obProgress.percent : 0} onClick={() => setChecklistOpen(true)} title={!hasChecklist ? 'Onboarding checklist: not started' : undefined} />
            {canCRUD && (
              <button
                onClick={() => onEditSU(serviceUser)}
                className="px-3.5 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Service User</span>
              </button>
            )}
            {canCRUD && (
              <button
                onClick={() => setIsMoveModalOpen(true)}
                className="px-3 py-1.5 bg-white hover:bg-[#edebe9] text-neutral-700 border border-[#d1d1d1] rounded-xs text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-teal-700" />
                <span>Move Room</span>
              </button>
            )}
            {canExport && (
              <button
                type="button"
                onClick={() => setExporting({})}
                disabled={loading}
                className="px-3 py-1.5 bg-white hover:bg-[#edebe9] disabled:opacity-50 text-neutral-700 border border-[#d1d1d1] rounded-xs text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-teal-700" />
                <span>Export Records</span>
              </button>
            )}
            <button
              onClick={() => setIsDocModalOpen(true)}
              className="px-3 py-1.5 bg-white hover:bg-[#edebe9] text-neutral-700 border border-[#d1d1d1] rounded-xs text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-teal-700" />
              <span>Upload Document</span>
            </button>
            {canCRUD && serviceUser.status === 'Active' && (
              <button
                onClick={handleDischarge}
                className="px-3 py-1.5 bg-white hover:bg-amber-50 text-amber-700 border border-amber-300 rounded-xs text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Discharge Resident and release room"
              >
                <UserMinus className="w-3.5 h-3.5 text-amber-600" />
                <span>Discharge Resident</span>
              </button>
            )}
            {canCRUD && (
              <button
                onClick={handleDeleteSU}
                className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 rounded-xs text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Delete Service User record and cascade"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        {/* Archive workflow and family grouping */}
        <div className="px-4 py-3 border-b border-[#e5e5e5] space-y-2">
          <SUArchivePanel serviceUser={serviceUser} onChanged={onRefreshData} />
        </div>

        {/* Tab Navigation */}
        <SuProfileTabBar tabs={tabs} active={activeTab} onChange={setActiveTab} />

        {/* Tab Content Body */}
        <div className="p-6">
          {canExport && activeTab !== 'overview' && (
            <div className="flex justify-end mb-3">
              <button
                type="button"
                onClick={() => setExporting({ ids: tabExportIds })}
                disabled={loading}
                className="px-2.5 py-1 border border-[#d1d1d1] rounded-xs text-[11px] font-semibold text-[#0f766e] hover:bg-[#f0fdfa] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export this section
              </button>
            </div>
          )}
          {activeTab === 'overview' && (
            <SUOverviewTab
              serviceUser={serviceUser}
              currentRoom={currentRoom}
              currentProperty={currentProperty}
              suWelfareCount={suWelfare.length}
              lastWelfareDate={suWelfare[0]?.checkDatetime ? suWelfare[0].checkDatetime.split('T')[0] : undefined}
              supportRecords={supportRecords}
              documents={documents}
              activityItems={activityItems}
              loading={loading}
            />
          )}

          {activeTab === 'personal' && (
            <div className="space-y-4">
              <SUPersonalTab serviceUser={serviceUser} contact={shownContact} />
              <SUAllDetails sections={suDetailSections({
                arrival: arrivalRecord, register: suRegisterRows, onboarding, gp: gpRow,
                needs: parseSUNeeds(supportRecords), showNhs: canViewNhsNumber(currentUserRole)
              })} />
            </div>
          )}

          {activeTab === 'accommodation' && (
            <SUAccommodationTab
              currentProperty={currentProperty}
              currentRoom={currentRoom}
              currentSiteName={currentSite?.name || 'Unassigned'}
              activePlacement={activePlacement}
              placementHistory={placementHistory}
              onOpenMoveModal={() => setIsMoveModalOpen(true)}
              onEndPlacement={handleEndPlacement}
              onDeletePlacement={handleDeletePlacement}
              canCRUD={canCRUD}
            />
          )}

          {activeTab === 'household' && (
            <div className="space-y-6">
              <SUHousehold serviceUser={serviceUser} canManage={canCRUD} onOpenServiceUser={onOpenServiceUser} />
              <div className="pt-4 border-t border-neutral-200">
                <SUHouseholdTab
                  household={household}
                  onAddMember={handleAddHouseholdMember}
                  onDeleteMember={handleDeleteHouseholdMember}
                  canCRUD={canCRUD}
                />
              </div>
            </div>
          )}

          {activeTab === 'support' && (
            <SUSupportTab
              supportRecords={supportRecords}
              showAddSupport={showAddSupport}
              setShowAddSupport={setShowAddSupport}
              newSupportCat={newSupportCat}
              setNewSupportCat={setNewSupportCat}
              newSupportDesc={newSupportDesc}
              setNewSupportDesc={setNewSupportDesc}
              onCreateSupport={handleCreateSupport}
              onDeleteSupport={handleDeleteSupport}
              onUpdateSupportStatus={handleUpdateSupportStatus}
              canCRUD={canCRUD}
            />
          )}

          {activeTab === 'documents' && (
            <SUDocumentsTab
              documents={[...documents, ...repositoryDocsForServiceUser(repositoryDocuments, serviceUser)]}
              onOpenUploadModal={(doc) => { setDocToEdit(doc); setIsDocModalOpen(true); }}
              onDeleteDoc={async (id) => {
                if (typeof requestConfirmation !== 'undefined') {
                  requestConfirmation({
                    title: 'Delete Document',
                    message: 'Are you sure you want to delete this document? This action cannot be undone.',
                    isDanger: true,
                    onConfirm: async () => {
                      if (ensureDone(await suPropertyDetailsService.deleteSUDocument(id), 'Deleting the document')) loadProfileData(serviceUser.id);
                    }
                  });
                } else {
                  if (ensureDone(await suPropertyDetailsService.deleteSUDocument(id), 'Deleting the document')) loadProfileData(serviceUser.id);
                }
              }}
            />
          )}

          {activeTab === 'reports' && (
            <SUReportsHistoryTab
              serviceUser={serviceUser}
            />
          )}

          {activeTab === 'onboarding' && <SUOnboardingTab onboarding={onboarding} />}
          {activeRegisterGroup && (
            <SuRegisterRecords key={activeRegisterGroup.id} group={activeRegisterGroup} su={serviceUser} />
          )}
          {activeTab === 'incidents' && <SUIncidentsTab rows={suRecords.incidents} />}
          {activeTab === 'referrals' && <SUReferralsTab rows={suRecords.referrals} />}
          {activeTab === 'gp' && (
            <div className="space-y-4">
              <SUHealthcareCard serviceUser={serviceUser} />
              <SUGpTab rows={suRecords.gp} />
            </div>
          )}
          {activeTab === 'foodIntake' && canAccessPage('food') && canEditSuTrackers(currentUserRole) && <SUFoodIntakeTab suId={serviceUser.id} canEdit={!isArchived} />}

          {activeTab === 'attendance' && canAccessPage('suAttendance') && <SUAttendanceTab suId={serviceUser.id} reference={serviceUser.externalReference || serviceUser.suReference} />}
          {activeTab === 'peep' && <SUPeepTab suId={serviceUser.id} searchText={serviceUser.externalReference || serviceUser.suReference} />}
          {activeTab === 'transport' && (
            <div className="space-y-3">
              <SuOysterUsage suId={serviceUser.id} suName={`${serviceUser.firstName} ${serviceUser.lastName}`} />
              <SUTransportTab rows={suRecords.transport} />
            </div>
          )}
          {activeTab === 'education' && <SUEducationTab suId={serviceUser.id} suName={`${serviceUser.firstName} ${serviceUser.lastName}`} />}

          {activeTab === 'welfare' && (
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-neutral-800">Operational Welfare Records</h4>
              {suWelfare.length === 0 ? (
                <p className="text-neutral-400 italic">No welfare check logs recorded for this resident.</p>
              ) : (
                <>
                <div className="border border-neutral-200 rounded-xs overflow-hidden bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] font-bold text-neutral-500 uppercase">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Site / Room</th>
                        <th className="p-2.5">Welfare Status</th>
                        <th className="p-2.5">Officer</th>
                        <th className="p-2.5">Location</th>
                        <th className="p-2.5">Record</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200">
                      {pg1.rows.map(w => (
                        <tr key={w.id} className="hover:bg-neutral-50">
                          <td className="p-2.5 font-medium">{w.checkDatetime ? new Date(w.checkDatetime).toLocaleDateString('en-GB') : '—'}</td>
                          <td className="p-2.5">{w.siteName} (Room {w.flatNumber || '—'})</td>
                          <td className="p-2.5">
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xs font-semibold">
                              {w.status || 'Completed'}
                            </span>
                          </td>
                          <td className="p-2.5 text-neutral-600">{w.officerName || 'Staff'}</td>
                          <td className="p-2.5 text-neutral-500">{w.locationType || '—'}</td>
                          <td className="p-2.5"><button type="button" onClick={() => setViewing({ heading: `Welfare Check — ${w.checkDatetime ? new Date(w.checkDatetime).toLocaleDateString('en-GB') : ''}`, record: w, page: 'welfareChecks' })} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0f766e] bg-[#f0fdfa] hover:bg-[#ccfbf1] border border-[#99f6e4] rounded-xs"><EyeIcon className="w-3.5 h-3.5" /> View</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {pg1.footer}
                </>
              )}
            </div>
          )}

          {activeTab === 'welfare' && (
            <div className="mt-5">
              <SUOtherWelfareTable rows={suRecords.otherWelfare} />
            </div>
          )}

          {activeTab === 'foodSurveys' && (
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-neutral-800">Food Surveys Completed</h4>
              {suFood.length === 0 ? (
                <p className="text-neutral-400 italic">No food surveys recorded for this Service User.</p>
              ) : (
                <div className="space-y-2">
                  {suFood.map(f => (
                    <div key={f.id} className="p-3 bg-white border border-neutral-200 rounded-xs flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-neutral-800 text-xs">{f.siteName}</span>
                          <span className="text-neutral-400">• {f.createdAt ? new Date(f.createdAt).toLocaleDateString('en-GB') : ''}</span>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">Quality: {f.overallFoodQuality || 'Rated'} • Server: {f.serverQuality || 'N/A'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                          {f.overallFoodRating || 'Rated'}
                        </span>
                        <button type="button" onClick={() => setViewing({ heading: `Food Survey — ${f.createdAt ? new Date(f.createdAt).toLocaleDateString('en-GB') : ''}`, record: f, page: 'foodSurveys' })} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0f766e] bg-[#f0fdfa] hover:bg-[#ccfbf1] border border-[#99f6e4] rounded-xs"><EyeIcon className="w-3.5 h-3.5" /> View</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'roomChecks' && (
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-neutral-800">Room Inspections</h4>
              {suRooms.length === 0 ? (
                <p className="text-neutral-400 italic">No room check records found.</p>
              ) : (
                <div className="space-y-2">
                  {suRooms.map(r => (
                    <div key={r.id} className="p-3 bg-white border border-neutral-200 rounded-xs flex items-center justify-between">
                      <div>
                        <strong className="text-neutral-800 text-xs">Room {r.roomNumber} ({r.siteName})</strong>
                        <p className="text-[11px] text-neutral-500 mt-0.5">Inspector: {r.officerName || 'Staff'} • {r.inspectionDate}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${r.overallStatus === 'Passed' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                        {r.overallStatus}
                      </span>
                      <button type="button" onClick={() => setViewing({ heading: `Room Check — Room ${r.roomNumber} • ${r.inspectionDate}`, record: r, page: 'roomChecks' })} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#0f766e] bg-[#f0fdfa] hover:bg-[#ccfbf1] border border-[#99f6e4] rounded-xs"><EyeIcon className="w-3.5 h-3.5" /> View</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-neutral-800">Unified Activity Timeline</h4>
              <SUActivityTimeline items={activityItems} loading={loading} />
            </div>
          )}
        </div>
      </div>

      {checklistOpen && (
        <ArrivalOnboardingModal
          person={{
            name: `${serviceUser.firstName} ${serviceUser.lastName}`.trim(), portReference: arrivalRecord?.portReference || serviceUser.externalReference || serviceUser.suReference,
            hotel: arrivalRecord?.hotel || currentSite?.name, room: currentRoom?.roomNumber || arrivalRecord?.room,
            aspenCard: arrivalRecord?.aspenCard, contactNumber: arrivalRecord?.contactNumber || contact?.mobile, email: arrivalRecord?.email || contact?.email,
            peep: /^peep/i.test(serviceUser.personalEvacuationPlan || '') ? 'Completed' : peepFromDisability(serviceUser.disabilityCategory)
          }}
          onboarding={onboarding}
          actorName={currentUserName}
          gpPractices={gpPractices}
          welfareOfficers={welfareOfficers}
          onClose={() => setChecklistOpen(false)}
          onSave={saveChecklist}
        />
      )}
      {isMoveModalOpen && (
      <MoveAccommodationModal
          isOpen={isMoveModalOpen}
          onClose={() => setIsMoveModalOpen(false)}
          serviceUser={serviceUser}
          currentPlacement={activePlacement}
          currentProperty={currentProperty}
          currentRoom={currentRoom}
          onSuccess={() => {
            loadProfileData(serviceUser.id);
            onRefreshData();
          }}
        />
      )}

      {exporting && (
        <SUExportModal serviceUser={serviceUser} loaded={exportSections()} initialSectionIds={exporting.ids} onClose={() => setExporting(null)} />
      )}

      {viewing && (
        <RecordDetailModal
          title={viewing.heading}
          subtitle={`${serviceUser.firstName} ${serviceUser.lastName} • ${serviceUser.externalReference || serviceUser.suReference}`}
          record={viewing.record}
          onClose={() => setViewing(null)}
          openPage={viewing.page ? { label: 'Open this record on its page', onClick: () => { navigateToRecord(viewing.page!, String(viewing.record?.id || ''), serviceUser.externalReference || serviceUser.suReference); setViewing(null); } } : undefined}
        />
      )}

      {isDocModalOpen && (
        <MasterDocumentModal
          isOpen={isDocModalOpen}
          onClose={() => { setIsDocModalOpen(false); setDocToEdit(undefined); }}
          entityType="serviceUser"
          entityId={serviceUser.id}
          entityName={`${serviceUser.firstName} ${serviceUser.lastName} (${serviceUser.suReference})`}
          docToEdit={docToEdit}
          onSuccess={() => {
            loadProfileData(serviceUser.id);
            onRefreshData();
          }}
        />
      )}
    </div>
  );
};
