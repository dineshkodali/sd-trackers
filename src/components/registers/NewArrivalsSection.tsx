import React, { useState, useMemo, useEffect } from 'react';
import { IconUserPlus as UserPlus, IconPlus as Plus, IconEdit as Edit3, IconEye as Eye, IconBed as BedDouble, IconRefresh as RefreshCw, IconClipboardCheck as ClipboardCheck, IconTrash as Trash2 } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { NewArrivalRecord } from '../../types';
import { Pagination } from '../common/Pagination';
import { useTableSchema } from '../../hooks/useTableSchema';
import { NEW_ARRIVALS_TABLE_COLUMNS } from '../../data/defaultTableSchemas';
import { TableSchemaEditorModal } from '../common/TableSchemaEditorModal';
import { DynamicRecordFormModal } from '../common/DynamicRecordFormModal';
import { DynamicRecordViewModal } from '../common/DynamicRecordViewModal';
import { TableColumnConfig } from '../../types/tableSchema';
import { exportTableToCsv } from '../../utils/csvExport';
import { exportTableToPdf } from '../../utils/pdfExport';
import { evaluateRegisterAllocation, isArrivalAllocated } from '../../utils/roomAllocation';
import { roomChoices } from '../../utils/interconnectingRooms';
import { syncArrivalToServiceUser, syncArrivalContactEdit } from '../../utils/arrivalServiceUserSync';
import { applyArrivalProfileDetails } from '../../services/arrivalProfileService';
import { hasAnyDetail, type ArrivalProfileDetails } from '../../utils/arrivalProfileSync';
import { sanitizeArrival, arrivalFormErrors, arrivalCreateErrors } from '../../utils/arrivalFormRules';
import { londonToday } from '../../utils/operationsRules';
import { RecordExportButton } from '../common/RecordExportButton';
import { RowActions } from '../common/RowActions';
import { registerEntryId, dedupeArrivals, arrivalsWithoutProfile } from '../../utils/registerEntry';
import type { ServiceUserMaster } from '../../types/masterData';
import {
  isDraftArrival, isOnboardingComplete, onboardingProgress, checklistOnlyFields, mergeArrivalFormIntoOnboarding, saveOnboarding, emptyOnboarding,
  type ArrivalOnboarding
} from '../../utils/arrivalOnboarding';
import { OnboardingFormFields } from '../onboarding/OnboardingFormFields';
import { suTrackerService } from '../../services/suTrackerService';
import { suPropertyService } from '../../services/suPropertyService';

/** Form fields that belong to the Service User's profile, not to the arrival record. */
const INTAKE_KEYS = ['gender', 'disabilityCategory', 'disabilityType', 'suComments', 'dietaryRequirements', 'availableToBook', 'gpRegistered', 'gpPractice', 'pharmacy', 'nhsNumber'];

interface NewArrivalsSectionProps {
  selectedSite: string;
  searchQuery?: string;
  createTrigger?: number;
  exportTrigger?: { format: 'csv' | 'pdf'; ts: number } | null;
  customizeTrigger?: number;
}

export const NewArrivalsSection: React.FC<NewArrivalsSectionProps> = ({ 
  selectedSite,
  searchQuery: externalSearchQuery,
  createTrigger,
  exportTrigger,
  customizeTrigger
}) => {
  const {
    newArrivalsRecords,
    addNewArrivalRecord,
    updateNewArrivalRecord,
    addDailyRegisterRecord,
    dailyRegisterRooms,
    dailyRegisterRecords,
    canCreateRecord,
    canEditRecord,
    currentUserRole,
    assignedSite,
    syncFromDatabase,
    liveDataStatus,
    isSitePermitted,
    currentUserName,
    sites,
    deleteNewArrivalRecord,
    canDeleteRecord,
    navigateToRecord,
    users: appUsers
  } = useApp();

  // One save at a time: a double click (or Enter twice) must not create two arrivals or two profile updates.
  const savingRef = React.useRef(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await syncFromDatabase();
    } finally {
      setIsSyncing(false);
    }
  };

  const {
    columns,
    visibleColumns,
    saveColumns,
    resetToDefault
  } = useTableSchema<NewArrivalRecord>('newArrivals', NEW_ARRIVALS_TABLE_COLUMNS);

  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : localSearchQuery;
  const [allocationFilter, setAllocationFilter] = useState<'pending' | 'allocated' | 'all'>('pending');

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortKey, setSortKey] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<NewArrivalRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<NewArrivalRecord | null>(null);

  // Sync with external triggers
  useEffect(() => {
    if (createTrigger && createTrigger > 0 && canCreateRecord()) {
      setIsCreateModalOpen(true);
    }
  }, [createTrigger]);

  useEffect(() => {
    if (customizeTrigger && customizeTrigger > 0 && currentUserRole === 'Super Admin') {
      setIsSchemaModalOpen(true);
    }
  }, [customizeTrigger]);

  const defaultSite = useMemo(() => {
    if (selectedSite && selectedSite !== 'all' && selectedSite !== 'All Sites') return selectedSite;
    if (assignedSite && assignedSite !== 'all' && assignedSite !== 'All Sites') return assignedSite;
    return 'Brit Hotel';
  }, [selectedSite, assignedSite]);

  const queue = useMemo(() => dedupeArrivals(newArrivalsRecords), [newArrivalsRecords]);

  // Arrivals recorded without a Service User profile do not appear in the Service Users list: offer to create them.
  const [profiles, setProfiles] = useState<ServiceUserMaster[] | null>(null);
  const [isCreatingProfiles, setIsCreatingProfiles] = useState(false);
  const loadProfiles = React.useCallback(async () => {
    const res = await suPropertyService.getServiceUsers(undefined, { includeArchived: true });
    if (res.success) setProfiles(res.data);
  }, []);
  useEffect(() => {
    void loadProfiles();
    const onChange = () => { void loadProfiles(); };
    window.addEventListener('sdtracker:masterDataUpdated', onChange);
    return () => window.removeEventListener('sdtracker:masterDataUpdated', onChange);
  }, [loadProfiles]);
  const missingProfiles = useMemo(
    () => profiles ? arrivalsWithoutProfile(newArrivalsRecords, profiles).filter(a => isSitePermitted(a.hotel, selectedSite)) : [],
    [profiles, newArrivalsRecords, selectedSite, isSitePermitted]
  );
  const createMissingProfiles = async () => {
    if (savingRef.current) return;
    const names = missingProfiles.slice(0, 10).map(a => `- ${a.name} (${a.portReference || 'no Port Ref'})`).join('\n');
    if (!window.confirm(`Create a Service User profile for ${missingProfiles.length} arrival(s)?\n\n${names}${missingProfiles.length > 10 ? '\n- ...' : ''}`)) return;
    savingRef.current = true;
    setIsCreatingProfiles(true);
    const problems: string[] = [];
    try {
      // One at a time, so room capacity is checked against the placements just made.
      for (const a of missingProfiles) {
        const sync = await syncArrivalToServiceUser({
          portReference: a.portReference, name: a.name, dob: a.dob, country: a.country, language: a.language,
          contactNumber: a.contactNumber, email: a.email, hotel: a.hotel, room: a.room, checkInDate: a.checkInDate
        }, sites as any);
        problems.push(...sync.warnings.map(w => `${a.name}: ${w}`));
      }
    } finally {
      await loadProfiles();
      savingRef.current = false;
      setIsCreatingProfiles(false);
    }
    if (problems.length) alert(problems.join('\n'));
  };

  const arrivalCounts = useMemo(() => {
    let pending = 0;
    let allocated = 0;
    queue.forEach(r => {
      if (isOnboardingComplete(r) || r.status === 'Onboarded') return;
      if (isSitePermitted(r.hotel, selectedSite)) {
        if (isArrivalAllocated(r, dailyRegisterRecords).allocated) {
          allocated++;
        } else {
          pending++;
        }
      }
    });
    return { pending, allocated, total: pending + allocated };
  }, [queue, dailyRegisterRecords, selectedSite, isSitePermitted]);

  const filteredArrivals = useMemo(() => {
    return queue.filter(r => {
      if (isOnboardingComplete(r) || r.status === 'Onboarded') return false;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        r.name?.toLowerCase().includes(q) ||
        r.portReference?.toLowerCase().includes(q) ||
        (r.hotel && r.hotel.toLowerCase().includes(q)) ||
        (r.room && r.room.toLowerCase().includes(q)) ||
        (r.country && r.country.toLowerCase().includes(q));

      const matchesSite = isSitePermitted(r.hotel, selectedSite);
      if (!matchesSearch || !matchesSite) return false;

      const isAlloc = isArrivalAllocated(r, dailyRegisterRecords).allocated;
      if (allocationFilter === 'pending') return !isAlloc;
      if (allocationFilter === 'allocated') return isAlloc;
      return true;
    });
  }, [queue, searchQuery, selectedSite, isSitePermitted, allocationFilter, dailyRegisterRecords]);

  const sortedArrivals = useMemo(() => {
    return [...filteredArrivals].sort((a: any, b: any) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      return sortOrder === 'asc' 
        ? String(valA).localeCompare(String(valB)) 
        : String(valB).localeCompare(String(valA));
    });
  }, [filteredArrivals, sortKey, sortOrder]);

  const paginatedArrivals = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedArrivals.slice(startIndex, startIndex + pageSize);
  }, [sortedArrivals, currentPage, pageSize]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
  };

  // Room is a dropdown limited to the selected hotel's rooms that still have a free bed, so a room
  // from another property can never be typed in. The room being edited stays selectable.
  const formColumns = useMemo<TableColumnConfig<NewArrivalRecord>[]>(() => columns.map(col => {
    if (col.key === 'hotel') {
      return { ...col, onValueChange: () => ({ room: '' }) };
    }
    if (col.key !== 'room') return col;
    return {
      ...col,
      type: 'select',
      placeholder: 'Select a room',
      helperText: 'Only rooms in the selected hotel with a free bed are listed. For a family, any room of an interconnecting group can be chosen.',
      options: (ctx?: any) => {
        const form = ctx?.formData || {};
        const hotel = String(form.hotel || '');
        if (!hotel) return [];
        // Interconnecting rooms name the rooms they connect to and whether the group still has space.
        return roomChoices(dailyRegisterRooms, dailyRegisterRecords, hotel, String(form.room || '')).map(({ label, value }) => ({ label, value }));
      }
    };
  }), [columns, dailyRegisterRooms, dailyRegisterRecords]);

  // Editing an arrival changes the arrival only; the intake details live on the profile, so they are not offered here.
  const editColumns = useMemo(() => formColumns.filter(c => !INTAKE_KEYS.includes(String(c.key))), [formColumns]);

  // Registering an arrival collects the contact details and the hotel + room together (all mandatory); the onboarding
  // checklist is then completed from the Service User profile, where the person stays a Draft until it is 100%.
  const MANDATORY_ON_CREATE = ['dob', 'gender', 'country', 'language', 'contactNumber', 'email', 'hotel', 'room', 'aspenCard', 'dietaryRequirements', 'gpRegistered'];
  const createColumns = useMemo(() => formColumns.map(c => MANDATORY_ON_CREATE.includes(String(c.key)) ? { ...c, required: true } : c), [formColumns]);
  const editColumnsFor = (_a: NewArrivalRecord) => editColumns;

  const handleCreateSubmit = async (data: Partial<NewArrivalRecord>) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      await createArrival(data);
    } finally {
      savingRef.current = false;
    }
  };

  // The onboarding checklist is part of the form: its answers are kept here until the form is saved.
  const [checklist, setChecklist] = useState<ArrivalOnboarding>(() => emptyOnboarding());
  const [showChecklistProblems, setShowChecklistProblems] = useState(false);
  const [gpPractices, setGpPractices] = useState<string[]>([]);
  useEffect(() => {
    if (!isCreateModalOpen) return;
    setChecklist(emptyOnboarding());
    setShowChecklistProblems(false);
    suTrackerService.listGpRegistrations().then(res => {
      if ((res as any).success === false) return;
      setGpPractices(Array.from(new Set(((res as any).data || []).map((r: any) => String(r.gpPractice || '').trim()).filter(Boolean))).sort() as string[]);
    }).catch(() => undefined);
  }, [isCreateModalOpen]);
  const welfareOfficers = useMemo(() => Array.from(new Set((appUsers || []).filter(u => u.status === 'Active').map(u => u.name).filter(Boolean))).sort(), [appUsers]);

  /** Everything the checklist needs that is already typed in the form is merged in, so nothing is asked twice. */
  const checklistFor = (form: Record<string, any>) => mergeArrivalFormIntoOnboarding(form as any, checklist);
  const checklistProblem = (form: Record<string, any>): string | null => {
    const res = saveOnboarding(checklistFor(form), currentUserName, new Date().toISOString());
    if (res.complete) return null;
    setShowChecklistProblems(true);
    return `The onboarding checklist is not complete (${res.problems.length} item${res.problems.length === 1 ? '' : 's'} left):\n- ${res.problems.slice(0, 6).join('\n- ')}${res.problems.length > 6 ? '\n- ...' : ''}`;
  };

  const checklistSlot = (form: Record<string, any>) => {
    const merged = checklistFor(form);
    const p = onboardingProgress(merged);
    return (
      <div className="space-y-3 border-t-2 border-[#0d9488] pt-4">
        <div>
          <h4 className="text-xs font-bold text-[#0f766e] uppercase tracking-wider">Onboarding checklist (all mandatory)</h4>
          <p className="text-[11px] text-[#605e5c] mt-0.5">Contact details, Aspen card, dietary needs and GP above are used here too, so they are not asked again. {p.done} of {p.total} items done ({p.percent}%).</p>
          <div className="h-1.5 mt-1.5 bg-[#e2e8f0] rounded-full overflow-hidden"><div className="h-full bg-[#0d9488]" style={{ width: `${p.percent}%` }} /></div>
        </div>
        <OnboardingFormFields
          fields={checklistOnlyFields()}
          draft={checklist}
          onChange={setChecklist}
          actorName={currentUserName}
          gpPractices={gpPractices}
          welfareOfficers={welfareOfficers}
          showProblems={showChecklistProblems}
        />
      </div>
    );
  };

  const createArrival = async (raw: Partial<NewArrivalRecord>) => {
    // Clean every value, then check the whole form once more (the form already showed field messages; this is the safety net).
    const data = sanitizeArrival(raw as any) as Partial<NewArrivalRecord>;
    const problems = { ...arrivalCreateErrors(data as any), ...arrivalFormErrors(data as any, londonToday()) };
    if (Object.keys(problems).length) throw new Error(`Please correct: ${Object.values(problems).join(' ')}`);
    const checklistIssue = checklistProblem(data as any);
    if (checklistIssue) throw new Error(checklistIssue);

    const finalHotel = (data.hotel && data.hotel !== 'All Sites' && data.hotel !== 'all') ? data.hotel : defaultSite;
    if (!isSitePermitted(finalHotel)) throw new Error('You are not permitted to add arrival records for this property.');

    const checkInDate = data.checkInDate || new Date().toISOString().slice(0, 10);
    // The room is chosen now: check it is free before anything is saved.
    const roomCheck = evaluateRegisterAllocation({
      rooms: dailyRegisterRooms, records: dailyRegisterRecords, hotel: finalHotel, roomNo: String(data.room || '').trim(), portRef: data.portReference || ''
    });
    if (!roomCheck.ok) throw new Error(roomCheck.error);
    const allocatedRoom = roomCheck.room!;

    // One save: the Service User profile (with its room), the health / GP details and the completed checklist.
    const sync = await syncArrivalToServiceUser({
      portReference: data.portReference, name: data.name || '', dob: data.dob, gender: data.gender, country: data.country, language: data.language,
      contactNumber: data.contactNumber, email: data.email, hotel: allocatedRoom.hotel, room: allocatedRoom.roomNo, checkInDate,
      disabilityCategory: data.disabilityCategory, disabilityType: data.disabilityType
    }, sites as any);
    if (!sync.serviceUser) throw new Error(`The Service User could not be created: ${sync.warnings.join(' ') || 'unknown error'}`);
    const su = sync.serviceUser;

    const lines: string[] = [...sync.warnings];
    const gpNo = data.gpRegistered === 'No';
    const details: ArrivalProfileDetails = {
      suComments: data.suComments, dietaryRequirements: data.dietaryRequirements,
      gpRegistered: data.gpRegistered, gpPractice: gpNo ? '' : data.gpPractice, pharmacy: data.pharmacy, nhsNumber: data.nhsNumber,
      disabilityCategory: data.disabilityCategory, disabilityType: data.disabilityType
    };
    if (hasAnyDetail(details)) {
      const res = await applyArrivalProfileDetails(su.id, details, currentUserName);
      if (!res.ok) lines.push(`The extra health details were NOT saved to the profile: ${res.error}`);
    }

    const stamped = saveOnboarding(checklistFor(data as any), currentUserName, new Date().toISOString());
    const saved = await suTrackerService.saveOnboardingForSu({ suId: su.id, portReference: data.portReference || '', onboarding: stamped.value }, currentUserName);
    if (!saved.success) throw new Error(`The Service User was created, but the checklist could not be saved: ${(saved as any).error}. Open their profile and complete the checklist there.`);

    // Occupy the room in the Live Daily Register. The person is now a Service User, so no arrival-queue record is kept.
    checkIntoRegister({
      hotel: allocatedRoom.hotel, roomNo: allocatedRoom.roomNo, floor: allocatedRoom.floor, portRef: data.portReference || '', name: data.name || '',
      checkInDate, contactNo: data.contactNumber, email: data.email, aspenCard: data.aspenCard || '', gender: data.gender, dob: data.dob, nationality: data.country, language: data.language
    });
    if (lines.length) alert(lines.join('\n'));
    navigateToRecord('suUsers', su.id, data.portReference || '');
  };

  // Anyone who can see an arrival's property may edit it (arrival details are corrected by frontline staff).
  // Mistakes and pending entries can be deleted (with confirmation) by roles allowed to delete records.
  const canEditArrival = (a: NewArrivalRecord) => isSitePermitted(a.hotel, 'all') || canEditRecord(a.hotel);

  const handleEditSubmit = (raw: Partial<NewArrivalRecord>) => {
    if (!editingRecord) return;
    const data = sanitizeArrival(raw as any) as Partial<NewArrivalRecord>;
    const problems = arrivalFormErrors({ ...(editingRecord as any), ...data }, londonToday(), ['portReference', 'name', 'dob', 'country', 'language', 'contactNumber', 'email', 'checkInDate', 'hotel', 'room', 'aspenCard']);
    if (Object.keys(problems).length) {
      alert(`The changes were not saved. Please correct:\n- ${Object.values(problems).join('\n- ')}`);
      return;
    }
    updateNewArrivalRecord(editingRecord.id, { ...editingRecord, ...data });
    syncArrivalContactEdit(editingRecord, { ...editingRecord, ...data }).then(warning => { if (warning) alert(warning); }).catch(() => undefined);
    setEditingRecord(null);
  };

  /** Puts the person in the Live Daily Register for their room (the room list then shows it as occupied). */
  const checkIntoRegister = (p: { hotel: string; roomNo: string; floor?: string; portRef: string; name: string; checkInDate: string; contactNo?: string; email?: string; aspenCard?: string; dob?: string; nationality?: string; language?: string; gender?: string }) => {
    addDailyRegisterRecord({
      id: registerEntryId(p.portRef, p.name, p.checkInDate),
      hotel: p.hotel, roomNo: p.roomNo, floor: p.floor || undefined, registerDate: p.checkInDate,
      dailyOccupancy: { [p.checkInDate]: 'Occupied' }, portRef: p.portRef, name: p.name, checkInDate: p.checkInDate,
      contactNo: p.contactNo, email: p.email, aspenCard: p.aspenCard || '', gender: p.gender, dob: p.dob, nationality: p.nationality, language: p.language,
      singleBed: 1, doubleBed: 0, singleBunk: 0, doubleBunk: 0, cot: 0, occupied: 'Yes', isVoid: 'No', availableToBook: 'No'
    } as any);
  };

  /** Opens the Service User profile (and its onboarding checklist) for an arrival. */
  const openProfile = async (arrival: NewArrivalRecord) => {
    const ref = (arrival.portReference || '').trim().toLowerCase();
    const res = await suPropertyService.getServiceUsers(undefined, { includeArchived: true });
    let su = (res.data || []).find(u => [u.externalReference, u.suReference, u.caseReference].some(r => (r || '').trim().toLowerCase() === ref));
    if (!su) {
      // The profile was never created (or failed at registration): create it now from the arrival, then open it.
      const sync = await syncArrivalToServiceUser({
        portReference: arrival.portReference, name: arrival.name, dob: arrival.dob, country: arrival.country, language: arrival.language,
        contactNumber: arrival.contactNumber, email: arrival.email, hotel: arrival.hotel, room: arrival.room, checkInDate: arrival.checkInDate
      }, sites as any);
      su = sync.serviceUser;
      if (!su) { alert(`A Service User profile could not be created for ${arrival.name}: ${sync.warnings.join(' ') || 'unknown error'}`); return; }
      if (sync.warnings.length) alert(sync.warnings.join('\n'));
    }
    navigateToRecord('suUsers', su.id, arrival.portReference);
  };

  // Quick Action: Assign to Daily Register
  const handleAssignToDailyRegister = (arrival: NewArrivalRecord) => {
    if (!arrival.room) {
      alert(`Please assign a room number to ${arrival.name} first.`);
      setEditingRecord(arrival);
      return;
    }

    if (!isSitePermitted(arrival.hotel)) {
      alert('You are not permitted to check residents into this property.');
      return;
    }

    const check = evaluateRegisterAllocation({
      rooms: dailyRegisterRooms,
      records: dailyRegisterRecords,
      hotel: arrival.hotel,
      roomNo: arrival.room.trim(),
      portRef: arrival.portReference
    });
    if (!check.ok) {
      alert(`Cannot check in ${arrival.name}: ${check.error}`);
      setEditingRecord(arrival);
      return;
    }
    const allocatedRoom = check.room!;
    const checkInDate = arrival.checkInDate || new Date().toISOString().slice(0, 10);

    checkIntoRegister({
      hotel: allocatedRoom.hotel, roomNo: allocatedRoom.roomNo, floor: allocatedRoom.floor, portRef: arrival.portReference, name: arrival.name,
      checkInDate, contactNo: arrival.contactNumber, email: arrival.email, aspenCard: arrival.aspenCard || '', dob: arrival.dob, nationality: arrival.country, language: arrival.language
    });

    // Store the canonical room number so the arrival, register and room list always line up.
    updateNewArrivalRecord(arrival.id, { status: 'Checked In', room: allocatedRoom.roomNo, hotel: allocatedRoom.hotel, checkInDate });
  };

  const handleExportCsv = () => {
    const headers = ['Port Ref', 'Name', 'D.O.B.', 'Country', 'Language', 'Contact No.', 'Check-in Date', 'Hotel', 'Room', 'Email', 'Aspen Card', 'Status'];
    const rows = sortedArrivals.map(r => [
      r.portReference, r.name, r.dob || '', r.country || '', r.language || '',
      r.contactNumber || '', r.checkInDate || '', r.hotel, r.room || '', r.email || '', r.aspenCard || '', r.status || 'Arrived'
    ]);
    exportTableToCsv({ filename: 'New_Arrivals_Queue.xlsx', headers, rows });
  };

  const handleExportPdf = () => {
    const headers = ['Port Ref', 'Name', 'D.O.B.', 'Country', 'Language', 'Contact No.', 'Check-in Date', 'Hotel', 'Room', 'Status'];
    const rows = sortedArrivals.map(r => [
      r.portReference, r.name, r.dob || '', r.country || '', r.language || '',
      r.contactNumber || '', r.checkInDate || '', r.hotel, r.room || '', r.status || 'Arrived'
    ]);
    exportTableToPdf({
      filename: `New_Arrivals_${new Date().toISOString().slice(0, 10)}.pdf`,
      title: 'New Arrivals Intake Register',
      subtitle: `Arrivals roster for ${selectedSite === 'all' ? 'All Permitted Sites' : selectedSite}`,
      headers,
      rows,
      orientation: 'landscape'
    });
  };

  useEffect(() => {
    if (exportTrigger && exportTrigger.ts > 0) {
      if (exportTrigger.format === 'csv') {
        handleExportCsv();
      } else {
        handleExportPdf();
      }
    }
  }, [exportTrigger]);

  return (
    <div className="space-y-3">
      {/* Subheader Toolbar with Live Sync & Create Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#faf9f8] p-2.5 border border-[#e1dfdd] rounded-xs">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#0d9488]" />
          <span className="font-bold text-xs text-[#242424]">Intake Queue</span>
          <span className="bg-teal-50 text-[#0d9488] font-bold px-2 py-0.5 rounded text-[11px] border border-teal-200">
            {filteredArrivals.length} {filteredArrivals.length === 1 ? 'Resident' : 'Residents'}
          </span>
          {liveDataStatus?.lastSyncAt && (
            <span className="text-[11px] text-[#605e5c] hidden sm:inline">
              · Live Synced {new Date(liveDataStatus.lastSyncAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleManualSync}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-[#edebe9] text-[#323130] border border-[#8a8886] rounded-xs shadow-2xs cursor-pointer transition-colors"
            title="Refresh database records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#0d9488]' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Live DB'}</span>
          </button>

          {canCreateRecord() && missingProfiles.length > 0 && (
            <button
              onClick={createMissingProfiles}
              disabled={isCreatingProfiles}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xs cursor-pointer"
              title="These arrivals have no Service User profile, so they are not in the Service Users list"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isCreatingProfiles ? 'Creating...' : `Add ${missingProfiles.length} to Service Users`}</span>
            </button>
          )}

          {canCreateRecord() && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs shadow-2xs cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Arrival</span>
            </button>
          )}
        </div>
      </div>

      {/* Allocation Status Tabs */}
      <div className="flex items-center gap-2 border-b border-[#edebe9] pb-2 text-xs">
        <button
          type="button"
          onClick={() => { setAllocationFilter('pending'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
            allocationFilter === 'pending'
              ? 'bg-amber-500 text-white shadow-xs'
              : 'bg-neutral-100 text-[#605e5c] hover:bg-neutral-200'
          }`}
        >
          <span>Awaiting Room Allocation</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${allocationFilter === 'pending' ? 'bg-amber-700 text-white' : 'bg-neutral-200 text-[#323130]'}`}>
            {arrivalCounts.pending}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setAllocationFilter('allocated'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
            allocationFilter === 'allocated'
              ? 'bg-[#0d9488] text-white shadow-xs'
              : 'bg-neutral-100 text-[#605e5c] hover:bg-neutral-200'
          }`}
        >
          <span>Allocated to Rooms</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${allocationFilter === 'allocated' ? 'bg-teal-800 text-white' : 'bg-neutral-200 text-[#323130]'}`}>
            {arrivalCounts.allocated}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setAllocationFilter('all'); setCurrentPage(1); }}
          className={`px-3 py-1.5 rounded-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
            allocationFilter === 'all'
              ? 'bg-neutral-800 text-white shadow-xs'
              : 'bg-neutral-100 text-[#605e5c] hover:bg-neutral-200'
          }`}
        >
          <span>All Arrivals History</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${allocationFilter === 'all' ? 'bg-neutral-950 text-white' : 'bg-neutral-200 text-[#323130]'}`}>
            {arrivalCounts.total}
          </span>
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e1dfdd] shadow-xs rounded-xs overflow-hidden min-h-[500px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs border-collapse min-w-[1100px]">
            <thead>
              <tr className="bg-[#faf9f8] border-b border-[#edebe9] text-[#605e5c] font-semibold select-none whitespace-nowrap">
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('portReference')}>Port Ref</th>
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('name')}>Name</th>
                <th className="p-2.5">D.O.B.</th>
                <th className="p-2.5">Country</th>
                <th className="p-2.5">Language</th>
                <th className="p-2.5">Contact No.</th>
                <th className="p-2.5 cursor-pointer hover:bg-[#edebe9]" onClick={() => handleSort('checkInDate')}>Check-in Date</th>
                <th className="p-2.5">Hotel</th>
                <th className="p-2.5">Allocated Room</th>
                <th className="p-2.5">Aspen Card</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right w-36 sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edebe9] text-[#323130]">
              {paginatedArrivals.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-[#605e5c]">
                    <UserPlus className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                    <p className="font-semibold text-sm text-[#242424]">
                      {allocationFilter === 'pending'
                        ? 'No pending arrivals awaiting room allocation'
                        : allocationFilter === 'allocated'
                          ? 'No allocated arrivals found'
                          : 'No new arrivals recorded'}
                    </p>
                    <p className="text-xs text-[#605e5c] mt-0.5">
                      {allocationFilter === 'pending'
                        ? 'All registered service users have been onboarded and allocated to rooms.'
                        : "Click '+ Record Arrival' to log new incoming residents."}
                    </p>
                    {canCreateRecord() && (
                      <button
                        onClick={() => setIsCreateModalOpen(true)}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-semibold rounded-xs transition-colors shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Record New Arrival</span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedArrivals.map(arrival => {
                  const allocInfo = isArrivalAllocated(arrival, dailyRegisterRecords);
                  return (
                    <tr key={arrival.id} className="hover:bg-[#f0fdf4] transition-colors">
                      <td className="p-2.5 font-mono font-bold text-indigo-700">{arrival.portReference}</td>
                      <td className="p-2.5 font-semibold text-[#242424]">{arrival.name}</td>
                      <td className="p-2.5 text-[#605e5c]">{arrival.dob || '—'}</td>
                      <td className="p-2.5">{arrival.country || '—'}</td>
                      <td className="p-2.5">{arrival.language || '—'}</td>
                      <td className="p-2.5 text-[#605e5c]">{arrival.contactNumber || '—'}</td>
                      <td className="p-2.5 whitespace-nowrap">{arrival.checkInDate || '—'}</td>
                      <td className="p-2.5 font-medium">{arrival.hotel}</td>
                      <td className="p-2.5 font-mono font-semibold text-[#0f766e]">
                        {allocInfo.roomNo || arrival.room || <span className="text-amber-700 italic font-normal">Awaiting Room</span>}
                      </td>
                      <td className="p-2.5 font-mono">{arrival.aspenCard || '—'}</td>
                      <td className="p-2.5">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold ${
                          allocInfo.allocated 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {allocInfo.allocated
                            ? `Allocated (${allocInfo.roomNo || arrival.room})`
                            : 'Awaiting room'}
                        </span>
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-xs shadow-[-2px_0_4px_rgba(0,0,0,0.04)]">
                        <RowActions className="flex items-center justify-end gap-1.5">
                          {isDraftArrival(arrival) && (
                            <button
                              onClick={() => openProfile(arrival)}
                              className="p-1 hover:bg-amber-50 text-amber-800 rounded-xs flex items-center gap-0.5 text-[11px] font-semibold cursor-pointer"
                              title="Draft: open the Service User profile to complete the onboarding checklist"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              <span>Draft {onboardingProgress(arrival.onboarding).percent}%</span>
                            </button>
                          )}
                          {!allocInfo.allocated && canEditArrival(arrival) && (
                            <button
                              onClick={() => handleAssignToDailyRegister(arrival)}
                              className="p-1 hover:bg-emerald-50 text-emerald-700 rounded-xs flex items-center gap-0.5 text-[11px] font-semibold cursor-pointer"
                              title="Assign to Room & Check-In"
                            >
                              <BedDouble className="w-3.5 h-3.5" />
                              <span>Allocate</span>
                            </button>
                          )}
                          <RecordExportButton record={arrival as any} />
                          <button
                            onClick={() => setViewingRecord(arrival)}
                            className="p-1 hover:bg-[#edebe9] text-[#605e5c] hover:text-[#242424] rounded-xs"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canEditArrival(arrival) && (
                            <button
                              onClick={() => setEditingRecord(arrival)}
                              className="p-1 hover:bg-teal-50 text-[#0d9488] rounded-xs"
                              title="Edit Arrival"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteRecord() && (
                            <button
                              onClick={() => deleteNewArrivalRecord(arrival.id)}
                              className="p-1 hover:bg-rose-50 text-rose-600 rounded-xs"
                              title="Delete this arrival (mistakes and pending entries)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </RowActions>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredArrivals.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={size => { setPageSize(size); setCurrentPage(1); }}
        />
      </div>

      {/* Dynamic Create Modal */}
      <DynamicRecordFormModal<NewArrivalRecord>
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Record New Arrival and Onboard"
        columns={createColumns}
        slotAfterFields={checklistSlot}
        extraValidate={checklistProblem}
        initialValues={{
          hotel: defaultSite,
          portReference: '',
          name: '',
          status: 'Arrived'
        }}
        onSubmit={handleCreateSubmit}
        submitLabel="Save and Onboard"
      />

      {/* Dynamic Edit Modal */}
      {editingRecord && (
        <DynamicRecordFormModal<NewArrivalRecord>
          isOpen={Boolean(editingRecord)}
          onClose={() => setEditingRecord(null)}
          title={`Edit Arrival: ${editingRecord.name}`}
          columns={editColumnsFor(editingRecord)}
          initialValues={editingRecord}
          onSubmit={handleEditSubmit}
          submitLabel="Save Changes"
        />
      )}

      {/* Dynamic View Modal */}
      {viewingRecord && (
        <DynamicRecordViewModal<NewArrivalRecord>
          isOpen={Boolean(viewingRecord)}
          onClose={() => setViewingRecord(null)}
          title={`New Arrival Details: ${viewingRecord.name} (${viewingRecord.portReference})`}
          columns={columns}
          record={viewingRecord}
          onEdit={() => {
            const rec = viewingRecord;
            setViewingRecord(null);
            setEditingRecord(rec);
          }}
          canEdit={canEditArrival(viewingRecord)}
        />
      )}

      {/* Super Admin Schema Customizer */}
      <TableSchemaEditorModal<NewArrivalRecord>
        isOpen={isSchemaModalOpen}
        onClose={() => setIsSchemaModalOpen(false)}
        moduleTitle="New Arrivals Table"
        columns={columns}
        onSaveColumns={saveColumns}
        onResetToDefault={resetToDefault}
        currentUserRole={currentUserRole}
      />
    </div>
  );
};
