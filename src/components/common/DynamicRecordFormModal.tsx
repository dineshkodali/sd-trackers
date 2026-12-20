import { sanitizeRecord } from '../../utils/sanitizeInput';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { IconX as X, IconAlertCircle as AlertCircle, IconLoader2 as Loader2, IconLock as Lock, IconBuilding as Building2, IconUserCheck as UserCheck, IconPlus as Plus, IconSettings2 as Settings2 } from '@tabler/icons-react';
import { TableColumnConfig, SelectOption } from '../../types/tableSchema';
import { FieldOptionCategory } from '../../types';
import { useApp } from '../../context/AppContext';
import { AttachmentsSection } from './AttachmentsSection';
import { EvidenceImagesSection } from './EvidenceImagesSection';
import { QuickOptionModal } from './QuickOptionModal';
import { PropertyRelativeSUSelector } from './PropertyRelativeSUSelector';
import { useSiteRooms } from '../../hooks/useSiteRooms';
import { isUserAssignmentField, getUserDropdownOptions } from '../../utils/userSelectOptions';

interface DynamicRecordFormModalProps<T = any> {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  columns: TableColumnConfig<T>[];
  initialValues?: Partial<T> | null;
  onSave?: (record: any) => Promise<void> | void;
  onSubmit?: (record: any) => Promise<void> | void;
  /**
   * Edit mode only: called as soon as a file is removed from the record, with the remaining files,
   * so the removal is stored immediately instead of waiting for "Save Changes".
   */
  onAttachmentRemoved?: (remaining: any[]) => void;
  isEdit?: boolean;
  submitLabel?: string;
  contextData?: Record<string, any>;
  /** Called when a Service User is picked from the list (or cleared by typing a custom name). */
  onServiceUserChange?: (su: { id: string; firstName: string; lastName: string } | null) => void;
  /** Extra content shown between the fields and the attachments (e.g. details fetched for the chosen resident). */
  slotAfterFields?: React.ReactNode | ((formData: Record<string, any>) => React.ReactNode);
  /** Extra check on submit (for content in `slotAfterFields`): return a message to block the save, or null. */
  extraValidate?: (formData: Record<string, any>) => string | null;
}

export function DynamicRecordFormModal<T = any>({
  isOpen,
  onClose,
  title,
  columns,
  initialValues,
  onSave,
  onSubmit,
  onAttachmentRemoved,
  isEdit = false,
  submitLabel,
  contextData = {},
  onServiceUserChange,
  slotAfterFields,
  extraValidate
}: DynamicRecordFormModalProps<T>) {
  const {
    assignedSite,
    allowedSites,
    canAccessAllSites,
    selectedSite,
    sites,
    properties,
    users,
    authProfile,
    currentUserName,
    currentUserRole,
    getFieldOptions,
    dailyRegisterRecords,
    newArrivalsRecords,
    spcdRecords,
    vulnerableSUs
  } = useApp();

  const userAssignedHotel = useMemo(() => {
    // 1. Direct assignedSite from AppContext if set and not "All Sites"
    if (assignedSite && assignedSite !== 'All Sites' && assignedSite !== 'all') {
      return assignedSite;
    }
    // 2. From authProfile
    if (authProfile?.assignedSite && authProfile.assignedSite !== 'All Sites' && authProfile.assignedSite !== 'all') {
      return authProfile.assignedSite;
    }
    const profileAny = authProfile as any;
    if (profileAny?.assigned_site && profileAny.assigned_site !== 'All Sites' && profileAny.assigned_site !== 'all') {
      return profileAny.assigned_site;
    }
    if (profileAny?.hotel && profileAny.hotel !== 'All Sites' && profileAny.hotel !== 'all') {
      return profileAny.hotel;
    }
    // 3. From allowedSites
    if (allowedSites && allowedSites.length > 0 && allowedSites[0] !== 'All Sites' && allowedSites[0] !== 'all') {
      return allowedSites[0];
    }
    // 4. Currently selected site in filter bar (if not 'all')
    if (selectedSite && selectedSite !== 'all') {
      return selectedSite;
    }
    // 5. First real site name from sites list
    const firstRealSite = sites?.find(s => {
      const name = typeof s === 'string' ? s : s?.name;
      return name && name !== 'All Sites' && name !== 'all';
    });
    if (firstRealSite) {
      return typeof firstRealSite === 'string' ? firstRealSite : firstRealSite.name;
    }
    return '';
  }, [assignedSite, authProfile, allowedSites, selectedSite, sites]);

  const loggedInUserName = useMemo(() => {
    return authProfile?.name || authProfile?.email?.split('@')[0] || currentUserName || (currentUserRole ? `${currentUserRole} (Staff)` : 'Duty Officer');
  }, [authProfile, currentUserName, currentUserRole]);

  const userStaffPlace = useMemo(() => {
    return authProfile?.assignedSite || assignedSite || 'All Sites';
  }, [authProfile, assignedSite]);

  const resolveSiteManager = useCallback((siteIdentifier?: string): string => {
    if (!siteIdentifier) return 'Unassigned';
    const clean = String(siteIdentifier).trim().toLowerCase();
    const foundSite = (sites || []).find(s => {
      const name = typeof s === 'string' ? s : s?.name;
      const id = typeof s === 'object' ? s?.id : '';
      return (name && String(name).toLowerCase() === clean) || (id && String(id).toLowerCase() === clean);
    });
    if (foundSite && typeof foundSite === 'object' && foundSite.leadOfficer) {
      return foundSite.leadOfficer;
    }
    const foundProp = (properties || []).find(p => {
      const name = p?.name;
      const id = p?.id;
      return (name && String(name).toLowerCase() === clean) || (id && String(id).toLowerCase() === clean);
    });
    if (foundProp?.leadOfficer) return foundProp.leadOfficer;
    return 'Site Manager';
  }, [sites, properties]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isEditing = Boolean(isEdit || (initialValues as any)?.id);

  const allSiteNames = useMemo(() => {
    const fromAllowed = (allowedSites || []).filter(s => Boolean(s && s !== 'All Sites' && s !== 'all'));
    if (!canAccessAllSites()) {
      return fromAllowed.length > 0 ? fromAllowed : (userAssignedHotel ? [userAssignedHotel] : []);
    }
    const fromSites = (sites || [])
      .map(s => (typeof s === 'string' ? s : s?.name))
      .filter((n): n is string => Boolean(n && typeof n === 'string' && n.trim() !== '' && n !== 'All Sites' && n !== 'all'));
    const combined = Array.from(new Set([...fromAllowed, ...fromSites, ...(userAssignedHotel ? [userAssignedHotel] : [])]));
    return combined.length > 0 ? combined : (userAssignedHotel ? [userAssignedHotel] : []);
  }, [allowedSites, sites, userAssignedHotel, canAccessAllSites]);

  const effectiveContext = useMemo(() => ({
    assignedSite: userAssignedHotel,
    allowedSites: allSiteNames,
    sites,
    users,
    selectedSite,
    canAccessAllSites,
    ...contextData
  }), [userAssignedHotel, allSiteNames, sites, users, selectedSite, canAccessAllSites, contextData]);

  const isLoggedByColumn = (col: TableColumnConfig<T>): boolean => {
    // Non-text fields cannot be logged-by fields
    if (col.type === 'textarea' || col.type === 'date' || col.type === 'number' || col.type === 'currency' || col.type === 'checkbox' || col.type === 'select') {
      return false;
    }
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    // Explicit exclusions: These are NOT logged-by fields!
    if (
      key.includes('officerleadinghotel') ||
      key.includes('laofficer') ||
      key.includes('allocatedworker') ||
      key.includes('review') ||
      key.includes('contractor') ||
      key.includes('client') ||
      key.includes('lead') ||
      label.includes('officerleadinghotel') ||
      label.includes('laofficer') ||
      label.includes('allocatedworker') ||
      label.includes('review') ||
      label.includes('contractor') ||
      label.includes('client')
    ) {
      return false;
    }

    return (
      key === 'loggedby' ||
      key === 'raisedby' ||
      key === 'reportedby' ||
      key === 'submittedby' ||
      key === 'personreporting' ||
      key === 'staffreporting' ||
      key === 'reportingstaff' ||
      key === 'reportingstaffmember' ||
      key === 'reportingperson' ||
      key === 'auditedby' ||
      key === 'uploadedby' ||
      label === 'loggedby' ||
      label === 'raisedby' ||
      label === 'reportedby' ||
      label === 'submittedby' ||
      label === 'personreporting' ||
      label === 'staffreporting' ||
      label === 'reportingstaff' ||
      label === 'reportingstaffmember' ||
      label === 'reportingperson' ||
      label === 'auditedby' ||
      label === 'uploadedby'
    );
  };

  const isSiteManagerColumn = (col: TableColumnConfig<T>): boolean => {
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return (
      key === 'sitemanager' ||
      key === 'propertymanager' ||
      key === 'relatedmanagers' ||
      label === 'sitemanager' ||
      label === 'propertymanager' ||
      label === 'relatedmanagers'
    );
  };

  const isStaffPlaceColumn = (col: TableColumnConfig<T>): boolean => {
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return (
      key === 'staffplace' ||
      key === 'stafflocation' ||
      key === 'userassignedsite' ||
      label === 'staffplace' ||
      label === 'stafflocation'
    );
  };

  const isSiteColumn = (col: TableColumnConfig<T>): boolean => {
    // If it's a logged-by or manager field, it can NEVER be a site column
    if (isLoggedByColumn(col) || isSiteManagerColumn(col) || isStaffPlaceColumn(col)) {
      return false;
    }
    // Textareas, dates, numbers, currency, checkboxes can NEVER be a site column
    if (col.type === 'textarea' || col.type === 'date' || col.type === 'number' || col.type === 'currency' || col.type === 'checkbox') {
      return false;
    }
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    // Exclude any columns that merely mention site/hotel/property in notes, reviews, officers, dates, etc.
    if (
      key.includes('review') ||
      key.includes('team') ||
      key.includes('officer') ||
      key.includes('staff') ||
      key.includes('worker') ||
      key.includes('damage') ||
      key.includes('left') ||
      key.includes('depart') ||
      key.includes('contact') ||
      key.includes('website') ||
      key.includes('address') ||
      label.includes('review') ||
      label.includes('team') ||
      label.includes('officer') ||
      label.includes('staff') ||
      label.includes('worker') ||
      label.includes('damage') ||
      label.includes('left') ||
      label.includes('depart') ||
      label.includes('contact') ||
      label.includes('website') ||
      label.includes('address')
    ) {
      return false;
    }

    // Exact key matches for property/hotel
    if (
      key === 'site' ||
      key === 'sitename' ||
      key === 'hotel' ||
      key === 'hotelname' ||
      key === 'property' ||
      key === 'propertyname' ||
      key === 'assignedhotel'
    ) {
      return true;
    }

    // Exact label matches for facility/hotel/property
    return (
      label === 'site' ||
      label === 'sitename' ||
      label === 'property' ||
      label === 'propertyname' ||
      label === 'hotel' ||
      label === 'hotelname' ||
      label === 'hotelsite' ||
      label === 'sitehotel' ||
      label === 'propertysite' ||
      label === 'siteproperty' ||
      label === 'propertyhotel' ||
      label === 'hotelproperty' ||
      label === 'contractedproperty'
    );
  };

  const isRoomColumn = (col: TableColumnConfig<T>): boolean => {
    if (col.type && col.type !== 'text') return false;
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = col.label.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
    return ['roomno', 'roomnumber', 'flatnumber', 'flatroomnumber', 'room', 'roomorflatno'].includes(key) ||
      ['roomno', 'roomnumber', 'flatnumber', 'flatroomnumber', 'room', 'roomorflatno', 'flatroomno'].includes(label);
  };

  const isDobColumn = (col: TableColumnConfig<T>): boolean => {
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return (
      key === 'dob' ||
      key === 'sudob' ||
      key === 'dateofbirth' ||
      key === 'birthdate' ||
      label.includes('dob') ||
      label.includes('birth')
    );
  };

  const isServiceUserColumn = (col: TableColumnConfig<T>): boolean => {
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase();
    return (
      key === 'suname' ||
      key === 'sunames' ||
      key === 'serviceusername' ||
      key === 'serviceusernames' ||
      key === 'serviceuser' ||
      key === 'residentname' ||
      key === 'residentnames' ||
      key === 'resident' ||
      key === 'su' ||
      label.includes('service user') ||
      label.includes('resident name') ||
      label === 'resident' ||
      label.includes('resident(s)') ||
      label.includes('resident (s)') ||
      label.includes('su name')
    );
  };

  /**
   * Fields that come from the Service User's profile (port reference, date of birth, nationality, language).
   * Once the form has a single Service User picker these are filled in automatically and locked, never typed by hand.
   */
  const isSuProfileColumn = (col: TableColumnConfig<T>): boolean => {
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    return ['portref', 'portrefs', 'portreference', 'portornassref', 'suportnassref', 'suportreference', 'nassref',
      'dob', 'sudob', 'dateofbirth', 'nationality', 'preferredlanguage'].includes(key) || isDobColumn(col) || !!col.suField;
  };
  const singleSuColumn = (cols: TableColumnConfig<T>[]) => {
    const suCols = cols.filter(isServiceUserColumn);
    return suCols.length === 1 && !(String(suCols[0].key).toLowerCase() === 'sunames' || suCols[0].label.toLowerCase().includes('(s)'));
  };

  const isUserColumn = (col: TableColumnConfig<T>): boolean => {
    if (isLoggedByColumn(col)) return false;
    return isUserAssignmentField(String(col.key), col.label) || isSiteManagerColumn(col);
  };

  const findOccupantsForRoom = (hotelName: string, roomNumber: string) => {
    if (!roomNumber) return [];
    const normRoom = roomNumber.trim().toLowerCase();
    const normHotel = hotelName.trim().toLowerCase();
    const results: Array<{
      name: string;
      suId?: string;
      portRef?: string;
      dob?: string;
      nationality?: string;
      language?: string;
      roomNumber: string;
      hotel: string;
    }> = [];
    const seenNames = new Set<string>();

    const matchesHotel = (h?: string) => {
      if (!h) return false;
      const nh = h.trim().toLowerCase();
      if (!normHotel || normHotel === 'all' || normHotel === 'all sites') return true;
      if (nh === normHotel) return true;
      if (nh.includes(normHotel) || normHotel.includes(nh)) return true;
      const s = sites?.find(site => site.id?.toLowerCase() === normHotel || site.name?.toLowerCase() === normHotel);
      if (s && (nh === s.id?.toLowerCase() || nh === s.name?.toLowerCase())) return true;
      return false;
    };

    // 1. Check dailyRegisterRecords
    (dailyRegisterRecords || []).forEach(dr => {
      if (matchesHotel(dr.hotel) && String(dr.roomNo || '').trim().toLowerCase() === normRoom && dr.name) {
        const cleanName = dr.name.trim();
        if (!seenNames.has(cleanName.toLowerCase())) {
          seenNames.add(cleanName.toLowerCase());
          results.push({
            name: cleanName,
            portRef: dr.portRef || '',
            dob: dr.dob,
            nationality: dr.nationality,
            language: dr.language,
            roomNumber: dr.roomNo,
            hotel: dr.hotel
          });
        }
      }
    });

    // 2. Check newArrivalsRecords
    (newArrivalsRecords || []).forEach(na => {
      if (matchesHotel(na.hotel) && String(na.room || '').trim().toLowerCase() === normRoom && na.name) {
        const cleanName = na.name.trim();
        if (!seenNames.has(cleanName.toLowerCase())) {
          seenNames.add(cleanName.toLowerCase());
          results.push({
            name: cleanName,
            portRef: na.portReference || '',
            dob: na.dob,
            nationality: na.country,
            language: na.language,
            roomNumber: na.room,
            hotel: na.hotel
          });
        }
      }
    });

    // 3. Check spcdRecords
    (spcdRecords || []).forEach(sp => {
      if (matchesHotel(sp.site || sp.siteName) && String(sp.roomNumber || '').trim().toLowerCase() === normRoom && sp.suName) {
        const cleanName = sp.suName.trim();
        if (!seenNames.has(cleanName.toLowerCase())) {
          seenNames.add(cleanName.toLowerCase());
          results.push({
            name: cleanName,
            portRef: sp.suPortReference || '',
            roomNumber: sp.roomNumber,
            hotel: sp.site || sp.siteName || ''
          });
        }
      }
    });

    // 4. Check vulnerableSUs
    (vulnerableSUs || []).forEach(v => {
      if (matchesHotel(v.site) && String(v.roomOrFlatNo || '').trim().toLowerCase() === normRoom && v.suName) {
        const cleanName = v.suName.trim();
        if (!seenNames.has(cleanName.toLowerCase())) {
          seenNames.add(cleanName.toLowerCase());
          results.push({
            name: cleanName,
            portRef: v.portOrNassRef || '',
            dob: (v as any).dob,
            roomNumber: v.roomOrFlatNo,
            hotel: v.site
          });
        }
      }
    });

    return results;
  };

  const [formData, setFormData] = useState<Record<string, any>>({});

  // Room No fields become a dropdown of the chosen property's rooms when it has any on record.
  const roomLookupName = String(
    formData.siteName || formData.site || formData.siteId || formData.property || formData.propertyName ||
    formData.hotel || formData.hotelName || userAssignedHotel || ''
  );
  const siteRooms = useSiteRooms(roomLookupName);
  const siteRoomGroups = useMemo(() => {
    const groups = new Map<string, typeof siteRooms>();
    for (const room of siteRooms) groups.set(room.propertyName, [...(groups.get(room.propertyName) || []), room]);
    return groups;
  }, [siteRooms]);
  const hasSingleSu = useMemo(() => singleSuColumn(columns), [columns]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [quickManageCol, setQuickManageCol] = useState<TableColumnConfig<T> | null>(null);

  const prevOpenRef = useRef<boolean>(false);
  const prevRecordIdRef = useRef<string | null>(null);

  // Filter out internal system metadata fields, dedicated file attachment columns (managed by AttachmentsSection), and guarantee a locked Logged By field
  const formColumns = useMemo(() => {
    const activeCols = columns.filter(col => {
      if (col.isSystemMetadata || col.viewOnly) return false;
      const k = String(col.key).toLowerCase();
      if (
        k === 'attachments' ||
        k === 'attachmenturl' ||
        k === 'fileurl' ||
        k === 'attachment_url' ||
        k === 'file_url' ||
        k === 'storagepath' ||
        k === 'storage_path' ||
        k === 'filepath' ||
        k === 'file_path'
      ) {
        return false;
      }
      return true;
    });
    const hasLoggedBy = activeCols.some(isLoggedByColumn);
    if (!hasLoggedBy) {
      const injectedLoggedByCol: TableColumnConfig<T> = {
        key: 'loggedBy' as any,
        label: 'Logged By',
        type: 'text',
        section: 'Audit & Accountability',
        editable: false,
        required: false,
        placeholder: loggedInUserName
      };
      return [...activeCols, injectedLoggedByCol];
    }
    return activeCols;
  }, [columns, loggedInUserName]);

  // Group columns by section if specified
  const sections = useMemo(() => {
    const map = new Map<string, TableColumnConfig<T>[]>();
    formColumns.forEach(col => {
      const secName = col.section || 'General Information';
      if (!map.has(secName)) map.set(secName, []);
      map.get(secName)!.push(col);
    });
    const rank = (c: TableColumnConfig<T>) => isSiteColumn(c) ? 0 : isRoomColumn(c) ? 1 : isServiceUserColumn(c) ? 2 : isSuProfileColumn(c) ? 3 : 4;
    return Array.from(map.entries()).map(([name, cols]) => [name, [...cols].sort((a, b) => rank(a) - rank(b))] as [string, TableColumnConfig<T>[]]);
  }, [formColumns, hasSingleSu]);

  // Initialize form data only when modal opens or target record changes
  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      prevRecordIdRef.current = null;
      return;
    }

    const currentRecordId = (initialValues as any)?.id || null;
    const justOpened = !prevOpenRef.current;
    const recordChanged = currentRecordId !== null && currentRecordId !== prevRecordIdRef.current;

    if (!justOpened && !recordChanged) {
      return;
    }

    prevOpenRef.current = true;
    prevRecordIdRef.current = currentRecordId;

    const initial: Record<string, any> = initialValues ? { ...initialValues } : {};
    formColumns.forEach(col => {
      const key = String(col.key);
      const isSite = isSiteColumn(col);
      const isLoggedBy = isLoggedByColumn(col);
      const isSiteMgr = isSiteManagerColumn(col);
      const isStaffPlc = isStaffPlaceColumn(col);

      if (isSite) {
        const provided = initialValues ? (initialValues as any)[key] : undefined;
        if (provided && typeof provided === 'string' && provided.trim() !== '') {
          if (!canAccessAllSites() && !allSiteNames.includes(provided)) {
            initial[key] = (selectedSite && selectedSite !== 'all' && allSiteNames.includes(selectedSite)) ? selectedSite : (allSiteNames[0] || userAssignedHotel);
          } else {
            initial[key] = provided;
          }
        } else if (!canAccessAllSites() && allSiteNames.length <= 1) {
          initial[key] = userAssignedHotel || allSiteNames[0];
        } else if (selectedSite && selectedSite !== 'all' && (canAccessAllSites() || allSiteNames.includes(selectedSite))) {
          initial[key] = selectedSite;
        } else if (assignedSite && assignedSite !== 'All Sites' && (canAccessAllSites() || allSiteNames.includes(assignedSite))) {
          initial[key] = assignedSite;
        } else if (col.defaultValue !== undefined) {
          const resolved = typeof col.defaultValue === 'function' ? col.defaultValue(effectiveContext) : col.defaultValue;
          initial[key] = (canAccessAllSites() || allSiteNames.includes(resolved)) ? resolved : (allSiteNames[0] || userAssignedHotel);
        } else {
          initial[key] = allSiteNames[0] || userAssignedHotel;
        }
      } else if (isLoggedBy) {
        initial[key] = (initialValues && (initialValues as any)[key]) || loggedInUserName;
      } else if (isSiteMgr) {
        const targetSite = (initialValues && ((initialValues as any).siteName || (initialValues as any).site || (initialValues as any).siteId)) || initial.siteName || initial.site || initial.siteId || userAssignedHotel || allSiteNames[0] || '';
        initial[key] = resolveSiteManager(targetSite);
      } else if (isStaffPlc) {
        initial[key] = userStaffPlace;
      } else if (initialValues && initialValues[col.key as keyof T] !== undefined) {
        initial[key] = initialValues[col.key as keyof T];
      } else if (col.defaultValue !== undefined) {
        initial[key] = typeof col.defaultValue === 'function' ? col.defaultValue(effectiveContext) : col.defaultValue;
      } else {
        switch (col.type) {
          case 'number':
          case 'currency':
            initial[key] = 0;
            break;
          case 'checkbox':
            initial[key] = false;
            break;
          case 'date':
            initial[key] = isDobColumn(col) ? '' : todayStr;
            break;
          default:
            initial[key] = '';
        }
      }
    });

    // Ensure attachments array exists and normalize JSON string or legacy singleUrl
    let initialAtts: any[] = [];
    const rawAtts = (initialValues as any)?.attachments;
    if (Array.isArray(rawAtts)) {
      initialAtts = rawAtts;
    } else if (typeof rawAtts === 'string' && rawAtts.trim().startsWith('[')) {
      try {
        initialAtts = JSON.parse(rawAtts);
      } catch {
        initialAtts = [];
      }
    } else {
      // Legacy fallback: if record only had attachmentUrl / fileUrl that is a valid http link, populate it as an initial attachment so the user can see and delete it!
      const legacyUrl = (initialValues as any)?.attachmentUrl || (initialValues as any)?.attachment_url || (initialValues as any)?.fileUrl || (initialValues as any)?.file_url;
      if (typeof legacyUrl === 'string' && legacyUrl.trim() && (legacyUrl.startsWith('http://') || legacyUrl.startsWith('https://')) && !legacyUrl.includes('null') && !legacyUrl.includes('undefined')) {
        initialAtts = [{
          id: 'att-legacy',
          name: (initialValues as any)?.documentTitle || (initialValues as any)?.title || (initialValues as any)?.name || legacyUrl.split('/').pop()?.split('?')[0] || 'Attached Document',
          size: 0,
          type: legacyUrl.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream',
          url: legacyUrl,
          dataUrl: legacyUrl,
          uploadedBy: (initialValues as any)?.uploadedBy || (initialValues as any)?.loggedBy || loggedInUserName,
          uploadedAt: (initialValues as any)?.updatedAt || (initialValues as any)?.createdAt || todayStr
        }];
      }
    }
    initial.attachments = initialAtts;
    // Ensure standard loggedBy exists
    if (!initial.loggedBy) {
      initial.loggedBy = loggedInUserName;
    }

    // If editing, preserve the record ID and system metadata
    if (initialValues) {
      if ((initialValues as any).id) initial.id = (initialValues as any).id;
      if ((initialValues as any).createdAt) initial.createdAt = (initialValues as any).createdAt;
      if ((initialValues as any).updatedAt) initial.updatedAt = (initialValues as any).updatedAt;
      if ((initialValues as any).srNo) initial.srNo = (initialValues as any).srNo;
    }

    // Guard: Review notes or advice fields must NEVER contain hotel/property names. Keep them empty ('') if erroneously set to a hotel.
    formColumns.forEach(col => {
      const k = String(col.key);
      const val = initial[k];
      if (
        (k === 'reviewBySGTeam' || k.toLowerCase().includes('review') || k.toLowerCase().includes('advice')) &&
        typeof val === 'string' &&
        (val.toLowerCase().includes('hotel') || val.toLowerCase().includes('stansted') || val.toLowerCase().includes('ibis') || allSiteNames.includes(val))
      ) {
        initial[k] = '';
      }
    });

    setFormData(initial);
    setErrors({});
    setSubmitError(null);
  }, [isOpen, initialValues, assignedSite, selectedSite, canAccessAllSites, userAssignedHotel, allSiteNames, effectiveContext, formColumns, loggedInUserName, isEditing, todayStr]);

  const handleClearOrRevert = () => {
    if (isEditing && initialValues) {
      // Revert to original record values
      const initial: Record<string, any> = { ...initialValues };
      if (!canAccessAllSites()) {
        formColumns.forEach(col => {
          if (isSiteColumn(col)) {
            const isLocked = allSiteNames.length <= 1;
            const existing = (initialValues as any)?.[String(col.key)];
            initial[String(col.key)] = isLocked ? (userAssignedHotel || allSiteNames[0]) : (existing && allSiteNames.includes(existing) ? existing : (allSiteNames[0] || userAssignedHotel));
          }
        });
      }
      formColumns.forEach(col => {
        const k = String(col.key);
        const val = initial[k];
        if (
          (k === 'reviewBySGTeam' || k.toLowerCase().includes('review') || k.toLowerCase().includes('advice')) &&
          typeof val === 'string' &&
          (val.toLowerCase().includes('hotel') || val.toLowerCase().includes('stansted') || val.toLowerCase().includes('ibis') || allSiteNames.includes(val))
        ) {
          initial[k] = '';
        }
      });
      setFormData(initial);
    } else {
      // Clear/Reset to blank defaults
      const blank: Record<string, any> = {};
      formColumns.forEach(col => {
        const key = String(col.key);
        if (isSiteColumn(col)) {
          const isLocked = !canAccessAllSites() && allSiteNames.length <= 1;
          blank[key] = isLocked
            ? (userAssignedHotel || allSiteNames[0])
            : (selectedSite && selectedSite !== 'all' && (canAccessAllSites() || allSiteNames.includes(selectedSite))
                ? selectedSite
                : (allSiteNames[0] || userAssignedHotel));
        } else if (isLoggedByColumn(col)) {
          blank[key] = loggedInUserName;
        } else if (isSiteManagerColumn(col)) {
          const targetSite = blank.siteName || blank.site || (selectedSite && selectedSite !== 'all' ? selectedSite : (assignedSite || allSiteNames[0] || userAssignedHotel));
          blank[key] = resolveSiteManager(targetSite);
        } else if (isStaffPlaceColumn(col)) {
          blank[key] = userStaffPlace;
        } else if (col.defaultValue !== undefined) {
          blank[key] = typeof col.defaultValue === 'function' ? col.defaultValue(effectiveContext) : col.defaultValue;
        } else {
          switch (col.type) {
            case 'number':
            case 'currency':
              blank[key] = 0;
              break;
            case 'checkbox':
              blank[key] = false;
              break;
            case 'date':
              blank[key] = isDobColumn(col) ? '' : todayStr;
              break;
            default:
              blank[key] = '';
          }
        }
      });
      blank.attachments = [];
      blank.loggedBy = loggedInUserName;
      setFormData(blank);
    }
    setErrors({});
    setSubmitError(null);
  };

  if (!isOpen) return null;

  const handleChange = (key: string, value: any) => {
    setFormData(prev => {
      const next = { ...prev, [key]: value };
      const col = formColumns.find(c => String(c.key) === key);
      if (col?.onValueChange) {
        Object.assign(next, col.onValueChange(value, next) || {});
      }
      // When Site / Hotel changes, clear room, SU, and profile fields
      if (col && isSiteColumn(col) && prev[key] !== undefined && prev[key] !== value) {
        formColumns.forEach(c => {
          if (isRoomColumn(c) || isServiceUserColumn(c) || isSuProfileColumn(c)) next[String(c.key)] = '';
        });
        next.suId = '';
      }
      if (col && isSiteColumn(col)) {
        const mgr = resolveSiteManager(value);
        formColumns.forEach(c => {
          if (isSiteManagerColumn(c)) {
            next[String(c.key)] = mgr;
          }
        });
      }
      // When Room changes: look up occupants in that room at this property
      if (col && isRoomColumn(col)) {
        const currentHotel = String(
          next.siteName || next.site || next.siteId || next.property || next.propertyName ||
          next.hotel || next.hotelName || userAssignedHotel || ''
        ).trim();
        const selectedRoom = String(value || '').trim();

        if (!selectedRoom) {
          formColumns.forEach(c => {
            if (isServiceUserColumn(c) || isSuProfileColumn(c)) {
              next[String(c.key)] = '';
            }
          });
          next.suId = '';
        } else {
          const occupants = findOccupantsForRoom(currentHotel, selectedRoom);
          if (occupants.length === 1) {
            const occ = occupants[0];
            formColumns.forEach(c => {
              if (isServiceUserColumn(c)) {
                next[String(c.key)] = occ.name;
              }
              const ck = String(c.key).toLowerCase().replace(/[^a-z0-9]/g, '');
              if (['portref', 'portrefs', 'portreference', 'portornassref', 'suportnassref', 'suportreference', 'nassref'].includes(ck)) {
                next[String(c.key)] = occ.portRef || '';
              }
              if (['dob', 'dateofbirth', 'sudob'].includes(ck) && occ.dob) {
                next[String(c.key)] = occ.dob;
              }
              if (['nationality', 'country'].includes(ck) && occ.nationality) {
                next[String(c.key)] = occ.nationality;
              }
              if (['language', 'preferredlanguage'].includes(ck) && occ.language) {
                next[String(c.key)] = occ.language;
              }
            });
            next.suId = occ.suId || '';
          }
        }
      }
      return next;
    });
    if (errors[key]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const inferOptionCategory = (col: TableColumnConfig<T>): FieldOptionCategory | undefined => {
    if (col.fixedOptions) return undefined;
    if (col.optionCategory) return col.optionCategory;
    const key = String(col.key).toLowerCase().replace(/[^a-z0-9]/g, '');
    const label = String(col.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    if (key.includes('referraltype') || label.includes('referraltype')) return 'referralTypes';
    if (key.includes('referralcouncil') || key === 'council' || label.includes('council')) return 'councils';
    if (key.includes('referralmethod') || key.includes('methodofreferral')) return 'referralMethods';
    if (key.includes('vulnerability') || label.includes('vulnerability')) return 'vulnerabilities';
    if (key.includes('incidentriskfactor') || key === 'riskfactor') return 'incidentRiskFactors';
    if (key.includes('urgency') || key === 'risklevel') return 'riskLevels';
    if (key.includes('incidenttype') || key.includes('typeofissue')) return 'incidentTypes';
    if (key.includes('prioritytimescale')) return 'maintenanceTimeScales';
    if (key.includes('priority')) return 'maintenancePriorities';
    if (key.includes('defectstatus')) return 'maintenanceStatuses';
    if (key.includes('propertystatus')) return 'propertyStatuses';
    if (key.includes('wlissued')) return 'wlIssuedStatuses';
    if (key.includes('modeoftransport') || key.includes('transportmode')) return 'transportModes';
    if (key.includes('compliancetype')) return 'complianceTypes';
    if (key.includes('compliancestatus')) return 'complianceStatuses';
    if (key.includes('bookletstatus')) return 'bookletStatuses';
    if (key.includes('vcscategory')) return 'vcsCategories';
    if (key.includes('mealtype')) return 'mealTypes';
    if (key.includes('dietarytype')) return 'dietaryTypes';
    if (key.includes('foodvendor')) return 'foodVendors';
    if (key.includes('laundrystage')) return 'laundryStages';
    if (key.includes('laundryperiodtype') || key === 'periodtype') return 'laundryPeriodTypes';
    if (key.includes('discrepancystatus')) return 'discrepancyStatuses';
    if (key.includes('roomtype')) return 'propertyRoomTypes';
    if (key === 'group' || key === 'demographicgroup') return 'welfareResidentGroups';
    if (key === 'exitbriefing' || key === 'iaexitbriefingcompleted') return 'dispersalExitStatuses';
    if (key === 'dispersalletter' || key === 'hodispersalletterreceived') return 'dispersalLetterStatuses';
    if (key === 'dispersaltravel' || key === 'travelled') return 'dispersalTravelStatuses';
    if (key === 'incidentwarning' || key === 'incidentwarningcompleted') return 'dispersalWarningStatuses';

    if (key === 'status') {
      const allKeys = formColumns.map(c => String(c.key).toLowerCase());
      if (allKeys.some(k => k.includes('referral') || k.includes('mosaic'))) return 'referralStatuses';
      if (allKeys.some(k => k.includes('vulnerab'))) return 'vulnerableStatuses';
      if (allKeys.some(k => k.includes('challeng') || k.includes('incident'))) return 'challengingStatuses';
      if (allKeys.some(k => k.includes('defect') || k.includes('priority'))) return 'maintenanceStatuses';
      if (allKeys.some(k => k.includes('transport') || k.includes('urn'))) return 'transportApprovalStatuses';
      if (allKeys.some(k => k.includes('compliance') || k.includes('contractor'))) return 'complianceStatuses';
      if (allKeys.some(k => k.includes('booklet') || k.includes('collected'))) return 'bookletStatuses';
      if (allKeys.some(k => k.includes('food') || k.includes('meal'))) return 'foodStatuses';
      if (allKeys.some(k => k.includes('capacity') || k.includes('hotelcode') || k.includes('pid'))) return 'propertyStatuses';
    }

    return undefined;
  };

  const resolveOptions = (col: TableColumnConfig<T>): SelectOption[] => {
    if (isSiteColumn(col)) {
      return allSiteNames.map(name => ({ label: name, value: name }));
    }

    const category = inferOptionCategory(col);
    if (category) {
      const dynamic = getFieldOptions(category, false);
      const list: SelectOption[] = (dynamic || []).map(d => ({
        label: d.label,
        value: d.value,
        color: d.color,
        description: d.description
      }));

      // Only fallback to static col.options if this category has no dynamic options configured
      if (list.length === 0 && col.options) {
        const rawStatic = typeof col.options === 'function' ? col.options({ ...effectiveContext, formData }) : col.options;
        (rawStatic || []).forEach((opt: any) => {
          const val = typeof opt === 'string' ? opt : opt?.value;
          const lbl = typeof opt === 'string' ? opt : (opt?.label || opt?.value);
          if (val && !list.some(o => String(o.value).toLowerCase() === String(val).toLowerCase())) {
            list.push({ label: lbl, value: val, color: typeof opt === 'object' ? opt?.color : undefined });
          }
        });
      }

      // In edit mode: if current record has an existing value that is not in the active options list, retain it
      const currentVal = formData[String(col.key)];
      if (currentVal && !list.some(o => String(o.value) === String(currentVal))) {
        list.push({ label: `${currentVal} (Previous / Unlisted)`, value: currentVal });
      }

      return list;
    }

    if (isUserColumn(col) && !col.options) {
      // `name` identifies the site only on the property form itself; on other forms it is a
      // person or item, so it is used only when it matches a known site.
      const nameAsSite = allSiteNames.find(s => s.trim().toLowerCase() === String(formData.name || '').trim().toLowerCase());
      const siteForUser = nameAsSite || formData.siteName || formData.site || formData.siteId || effectiveContext.assignedSite;
      const userOpts = getUserDropdownOptions(users, { siteName: siteForUser, includeRoleInLabel: true, onlyActive: true });
      const currentVal = formData[String(col.key)];
      if (currentVal && !userOpts.some(o => String(o.value).toLowerCase() === String(currentVal).toLowerCase())) {
        return [{ label: `${currentVal} (Current Value)`, value: currentVal }, ...userOpts];
      }
      return userOpts;
    }

    if (!col.options) return [];
    const rawOptions = typeof col.options === 'function' ? col.options({ ...effectiveContext, formData }) : col.options;
    const list: SelectOption[] = (rawOptions || []).map(opt => {
      if (typeof opt === 'string') {
        return { label: opt, value: opt };
      }
      return opt;
    });

    const currentVal = formData[String(col.key)];
    if (currentVal && !list.some(o => String(o.value) === String(currentVal))) {
      list.push({ label: `${currentVal} (Previous / Unlisted)`, value: currentVal });
    }

    return list;
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    formColumns.forEach(col => {
      const key = String(col.key);
      const isSite = isSiteColumn(col);
      const isLocked = isSite && (!canAccessAllSites() && allSiteNames.length <= 1);
      const val = isLocked
        ? (userAssignedHotel || allSiteNames[0])
        : (formData[key] ?? (isSite ? (selectedSite && selectedSite !== 'all' && (canAccessAllSites() || allSiteNames.includes(selectedSite)) ? selectedSite : allSiteNames[0]) : ''));

      if (isSite && !canAccessAllSites() && !isLocked && val) {
        if (!allSiteNames.includes(val)) {
          newErrors[key] = `Please select an assigned site (${allSiteNames.join(', ')})`;
          return;
        }
      }

      if (col.validate) {
        const problem = col.validate(formData[key], formData);
        if (problem) { newErrors[key] = problem; return; }
      }

      if (col.required && !(hasSingleSu && !isServiceUserColumn(col) && !isRoomColumn(col) && isSuProfileColumn(col))) {
        if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
          newErrors[key] = `${col.label} is required`;
          return;
        }
      }
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const extraProblem = extraValidate ? extraValidate(formData) : null;
    if (extraProblem) { setSubmitError(extraProblem); return; }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // Coerce number and currency fields and keep initial extra fields
      const processed: Record<string, any> = { ...(initialValues || {}), ...formData };
      processed.attachments = Array.isArray(formData.attachments) ? formData.attachments : [];
      processed.loggedBy = formData.loggedBy || loggedInUserName;

      const primaryAtt = processed.attachments.length > 0 ? processed.attachments[0] : null;
      if (primaryAtt) {
        // Uploaded files already travel inside `attachments` as data URLs; repeating that base64
        // in four more fields multiplies the request/row size and gets large uploads rejected.
        const rawLink = primaryAtt.url || primaryAtt.dataUrl || '';
        const primaryLink = rawLink.startsWith('data:') ? '' : rawLink;
        processed.attachmentUrl = primaryLink;
        processed.attachment_url = primaryLink;
        processed.fileUrl = primaryLink;
        processed.file_url = primaryLink;
      } else {
        processed.attachmentUrl = '';
        processed.attachment_url = '';
        processed.fileUrl = '';
        processed.file_url = '';
        processed.storagePath = '';
        processed.storage_path = '';
        processed.filePath = '';
        processed.file_path = '';
      }

      formColumns.forEach(col => {
        const key = String(col.key);
        if (isSiteColumn(col)) {
          const isLocked = !canAccessAllSites() && allSiteNames.length <= 1;
          if (isLocked) {
            processed[key] = userAssignedHotel || allSiteNames[0];
          } else if (!canAccessAllSites()) {
            const chosen = processed[key];
            if (chosen && allSiteNames.includes(chosen)) {
              processed[key] = chosen;
            } else {
              processed[key] = (selectedSite && selectedSite !== 'all' && allSiteNames.includes(selectedSite))
                ? selectedSite
                : (allSiteNames[0] || userAssignedHotel);
            }
          } else if (!processed[key]) {
            processed[key] = selectedSite && selectedSite !== 'all' ? selectedSite : (assignedSite || allSiteNames[0] || userAssignedHotel);
          }
        }
        if (isLoggedByColumn(col)) {
          processed[key] = loggedInUserName;
          if (authProfile?.id) {
            processed[`${key}Id`] = authProfile.id;
          }
        }
        if (isSiteManagerColumn(col)) {
          const sVal = processed.siteName || processed.site || processed.siteId || userAssignedHotel;
          processed[key] = resolveSiteManager(sVal);
        }
        if (isStaffPlaceColumn(col)) {
          processed[key] = userStaffPlace;
        }
        if (col.type === 'number' || col.type === 'currency') {
          const val = processed[key];
          processed[key] = val !== '' && val !== null && val !== undefined ? Number(val) : 0;
        }
      });

      if (authProfile?.id) {
        processed.reportingPersonId = authProfile.id;
        processed.createdBy = authProfile.id;
      }

      const saveFn = onSave || onSubmit;
      if (saveFn) {
        await saveFn(sanitizeRecord(processed, { stripTags: true }));
      }
      onClose();
    } catch (err: any) {
      console.error('Record save error:', err);
      setSubmitError(err.message || 'Failed to save record. Please verify all required fields.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#e1dfdd] flex items-center justify-between bg-[#faf9f8]">
          <div>
            <h3 className="text-base font-semibold text-[#242424]">
              {title}
            </h3>
          </div>
          <button 
            onClick={onClose}
            disabled={isSubmitting}
            className="text-neutral-400 hover:text-neutral-700 p-1 rounded hover:bg-[#edebe9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {submitError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{submitError}</span>
            </div>
          )}

          {sections.map(([secName, secCols], secIdx) => (
            <div key={secName} className="space-y-3">
              {sections.length > 1 && (
                <div className="pb-1 border-b border-neutral-200">
                  <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">{secName}</h4>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {secCols.map(col => {
                  const key = String(col.key);
                  const isFullWidth = col.colSpan === 2 || col.type === 'textarea';
                  const isSite = isSiteColumn(col);
                  const isLoggedBy = isLoggedByColumn(col);
                  const isSiteManager = isSiteManagerColumn(col);
                  const isStaffPlace = isStaffPlaceColumn(col);
                  const displayLabel = isLoggedBy ? 'Reporting Staff Member' : isSiteManager ? 'Site Manager' : isStaffPlace ? 'Staff Place' : col.label;
                  const isLockedToSingleSite = isSite && (!canAccessAllSites() && allSiteNames.length <= 1);
                  const isSuProfile = hasSingleSu && !isServiceUserColumn(col) && !isRoomColumn(col) && isSuProfileColumn(col);
                  const isReadOnly = col.editable === false || isLockedToSingleSite || isLoggedBy || isSiteManager || isStaffPlace || isSuProfile;
                  const value = isLockedToSingleSite
                    ? (userAssignedHotel || allSiteNames[0])
                    : isLoggedBy
                      ? (formData[key] || loggedInUserName)
                      : isSiteManager
                        ? (formData[key] || resolveSiteManager(formData.siteName || formData.site || formData.siteId || userAssignedHotel))
                        : isStaffPlace
                          ? (formData[key] || userStaffPlace)
                          : isSite
                            ? (formData[key] ?? (selectedSite && selectedSite !== 'all' && (canAccessAllSites() || allSiteNames.includes(selectedSite)) ? selectedSite : allSiteNames[0]))
                            : (formData[key] ?? '');
                  const options = col.type === 'select' || isSite || isUserColumn(col) || isSiteManager ? resolveOptions(col) : [];

                  // A photograph gallery (e.g. maintenance before / after work): its own uploader, never merged with another gallery.
                  // Uploaded documents (delivery notes, reports, action plans...): its own uploader per field.
                  if (col.type === 'files') {
                    return (
                      <div key={key} className="sm:col-span-2">
                        <AttachmentsSection
                          title={col.label}
                          attachments={Array.isArray(formData[key]) ? formData[key] : []}
                          onChange={files => handleChange(key, files)}
                          readOnly={isReadOnly || isSubmitting}
                          entityName={col.label}
                        />
                        {col.helperText && <p className="text-[10px] text-neutral-500 mt-1">{col.helperText}</p>}
                      </div>
                    );
                  }

                  if (col.type === 'images') {
                    return (
                      <div key={key} className="sm:col-span-2">
                        <EvidenceImagesSection
                          title={col.label}
                          images={Array.isArray(formData[key]) ? formData[key] : []}
                          onChange={imgs => handleChange(key, imgs)}
                          disabled={isReadOnly || isSubmitting}
                          emptyText={col.placeholder}
                        />
                        {col.helperText && <p className="text-[10px] text-neutral-500 mt-1">{col.helperText}</p>}
                      </div>
                    );
                  }

                  return (
                    <div 
                      key={key} 
                      className={isFullWidth ? 'sm:col-span-2 space-y-1' : 'space-y-1'}
                    >
                      <label className="font-semibold text-[#605e5c] flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          {isSite && <Building2 className="w-3.5 h-3.5 text-teal-600 inline" />}
                          {isLoggedBy && <UserCheck className="w-3.5 h-3.5 text-teal-600 inline" />}
                          <span>{displayLabel} {col.required && <span className="text-red-500">*</span>}</span>
                        </span>
                        {isLoggedBy ? (
                          <span className="text-[10px] text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 text-teal-600" /> Logged-in User (Locked)
                          </span>
                        ) : isSiteManager ? (
                          <span className="text-[10px] text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 text-teal-600" /> Site Manager (Locked)
                          </span>
                        ) : isStaffPlace ? (
                          <span className="text-[10px] text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 text-teal-600" /> Staff Place (Locked)
                          </span>
                        ) : isLockedToSingleSite ? (
                          <span className="text-[10px] text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 text-teal-600" /> Assigned Property (Locked)
                          </span>
                        ) : isSuProfile ? (
                          <span className="text-[10px] text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5 text-teal-600" /> From Service User profile
                          </span>
                        ) : isReadOnly ? (
                          <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded font-medium flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5 text-amber-600" /> Auto
                          </span>
                        ) : (col.type === 'select' && !isSite && col.allowQuickAdd !== false) ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setQuickManageCol(col)}
                              className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-[#0f766e] hover:text-[#0d9488] hover:bg-teal-50 rounded border border-teal-200/70 transition-colors cursor-pointer"
                              title={`Quick add new choice to ${col.label}`}
                            >
                              <Plus className="w-2.5 h-2.5" />
                              <span>Add</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickManageCol(col)}
                              className="p-0.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded transition-colors cursor-pointer"
                              title={`Manage choices for ${col.label}`}
                            >
                              <Settings2 className="w-3 h-3" />
                            </button>
                          </div>
                        ) : null}
                      </label>

                      {/* Select input */}
                      {isLoggedBy ? (
                        <div className="relative">
                          <input
                            type="text"
                            value={value}
                            readOnly
                            disabled
                            className="w-full p-2 pr-8 border border-teal-200 rounded-xs bg-teal-50/50 text-teal-950 font-medium cursor-not-allowed text-xs"
                            title="Locked to logged-in user for accountability and audit logs."
                          />
                          <Lock className="w-3.5 h-3.5 text-teal-600 absolute right-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      ) : isSiteManager && col.editable === false ? (
                        <div className="relative">
                          <input
                            type="text"
                            value={value}
                            readOnly
                            disabled
                            className="w-full p-2 pr-8 border border-neutral-300 rounded-xs bg-neutral-100/70 text-neutral-800 font-medium cursor-not-allowed text-xs"
                            title="Automatically populated with the Site Manager assigned to the selected site."
                          />
                          <Lock className="w-3.5 h-3.5 text-neutral-500 absolute right-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      ) : isStaffPlace ? (
                        <div className="relative">
                          <input
                            type="text"
                            value={value}
                            readOnly
                            disabled
                            className="w-full p-2 pr-8 border border-neutral-300 rounded-xs bg-neutral-100/70 text-neutral-800 font-medium cursor-not-allowed text-xs"
                            title="Automatically populated with the logged-in staff member's assigned site."
                          />
                          <Lock className="w-3.5 h-3.5 text-neutral-500 absolute right-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      ) : isLockedToSingleSite ? (
                        <div className="relative">
                          <input
                            type="text"
                            value={userAssignedHotel || allSiteNames[0]}
                            readOnly
                            disabled
                            className="w-full p-2 pr-8 border border-teal-200 rounded-xs bg-teal-50/50 text-teal-950 font-medium cursor-not-allowed"
                          />
                          <Lock className="w-3.5 h-3.5 text-teal-600 absolute right-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                      ) : isServiceUserColumn(col) ? (
                        <PropertyRelativeSUSelector
                          siteOrPropertyName={
                            formData.siteName ||
                            formData.site ||
                            formData.siteId ||
                            formData.property ||
                            formData.propertyName ||
                            formData.propertyId ||
                            formData.hotel ||
                            formData.hotelName ||
                            formData.accommodationAddress ||
                            formData.address ||
                            effectiveContext.assignedSite ||
                            userAssignedHotel
                          }
                          roomNumber={
                            String(
                              formData.roomNo ||
                              formData.flatRoomNumber ||
                              formData.roomNumber ||
                              formData.roomOrFlatNo ||
                              formData.room ||
                              ''
                            )
                          }
                          value={String(value || '')}
                          isMulti={String(col.key).toLowerCase() === 'sunames' || col.label.toLowerCase().includes('(s)')}
                          placeholder={col.placeholder || `Select ${col.label}...`}
                          required={col.required}
                          disabled={isReadOnly || isSubmitting}
                          hasError={!!errors[key]}
                          onChange={(val, extra) => {
                            handleChange(key, val);
                            // Remember which Service User this record belongs to (by id, not by name)
                            const isMultiSelect = String(col.key).toLowerCase() === 'sunames' || col.label.toLowerCase().includes('(s)');
                            if (isMultiSelect) {
                              // Several people: keep every selected id (the names stay in the text field for display).
                              const realId = extra?.su?.id && !String(extra.su.id).startsWith('synth-') ? String(extra.su.id) : '';
                              const toggledName = extra?.su ? `${extra.su.firstName || ''} ${extra.su.lastName || ''}`.trim() : '';
                              const nowSelected = String(val || '').split(',').map(s => s.trim()).filter(Boolean);
                              let ids: string[] = Array.isArray(formData.suIds) ? [...formData.suIds] : [];
                              if (nowSelected.length === 0) ids = [];
                              else if (realId) ids = nowSelected.includes(toggledName) ? Array.from(new Set([...ids, realId])) : ids.filter(i => i !== realId);
                              handleChange('suIds', ids);
                            } else {
                              handleChange('suId', extra?.su?.id && !String(extra.su.id).startsWith('synth-') ? extra.su.id : '');
                            }
                            onServiceUserChange?.(extra?.su ? { id: extra.su.id, firstName: extra.su.firstName, lastName: extra.su.lastName } : null);
                            if (!extra && hasSingleSu) {
                              formColumns.forEach(c => { if (!isServiceUserColumn(c) && isSuProfileColumn(c)) handleChange(String(c.key), ''); });
                            }
                            if (extra) {
                              if (extra.portRef) {
                                formColumns.forEach(c => {
                                  const ck = String(c.key).toLowerCase().replace(/[^a-z0-9]/g, '');
                                  if (['portref', 'portrefs', 'portreference', 'portornassref', 'suportnassref', 'suportreference', 'nassref'].includes(ck)) {
                                    handleChange(String(c.key), extra.portRef);
                                  }
                                });
                              }
                              const derived: Record<string, string | undefined> = { dob: extra.dob, nationality: extra.nationality, language: extra.language };
                              // Columns that declare which profile value they hold are filled directly, whatever their key is called.
                              const byField: Record<string, string | undefined> = {
                                dob: extra.dob ? String(extra.dob).slice(0, 10) : undefined,
                                portRef: extra.portRef, room: extra.roomNumber, nationality: extra.nationality,
                                language: extra.language, address: extra.address
                              };
                              formColumns.forEach(c => { if (c.suField && byField[c.suField]) handleChange(String(c.key), byField[c.suField]); });
                              const derivedKeys: Record<string, string[]> = {
                                dob: ['dob', 'dateofbirth', 'sudob'],
                                nationality: ['nationality', 'country'],
                                language: ['language', 'preferredlanguage']
                              };
                              Object.entries(derivedKeys).forEach(([field, aliases]) => {
                                const v = derived[field];
                                if (!v) return;
                                formColumns.forEach(c => {
                                  const ck = String(c.key).toLowerCase().replace(/[^a-z0-9]/g, '');
                                  if (aliases.includes(ck)) handleChange(String(c.key), v);
                                });
                              });
                              if (extra.roomNumber) {
                                formColumns.forEach(c => {
                                  const ck = String(c.key).toLowerCase().replace(/[^a-z0-9]/g, '');
                                  if (['roomno', 'roomnumber', 'roomorflatno', 'flatnumber', 'flatroomnumber', 'room'].includes(ck)) {
                                    handleChange(String(c.key), extra.roomNumber);
                                  }
                                });
                              }
                              if (extra.address) {
                                formColumns.forEach(c => {
                                  const ck = String(c.key).toLowerCase().replace(/[^a-z0-9]/g, '');
                                  if (['accommodationaddress', 'address', 'propertyaddress'].includes(ck)) {
                                    handleChange(String(c.key), extra.address);
                                  }
                                });
                              }
                            }
                          }}
                        />
                      ) : col.type === 'select' || isSite || isUserColumn(col) || isSiteManager ? (
                        <select
                          value={value}
                          disabled={isReadOnly || isSubmitting}
                          onChange={e => {
                            if (e.target.value === '__ADD_NEW_OPTION__') {
                              setQuickManageCol(col);
                              return;
                            }
                            handleChange(key, e.target.value);
                          }}
                          className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors ${
                            errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                          } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed font-medium' : ''}`}
                        >
                          <option value="" disabled={Boolean(col.required)}>
                            {col.placeholder || (col.required ? `Select ${col.label}...` : `Select ${col.label}... (Unassigned)`)}
                          </option>
                          {options.map(opt => (
                            <option key={String(opt.value)} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                          {col.type === 'select' && !isSite && !isUserColumn(col) && !isSiteManager && col.allowQuickAdd !== false && (
                            <option value="__ADD_NEW_OPTION__" className="font-bold text-teal-800 bg-teal-50">
                              Add new option...
                            </option>
                          )}
                        </select>
                      ) : isRoomColumn(col) ? (
                        <select
                          value={value}
                          disabled={isReadOnly || isSubmitting}
                          onChange={e => handleChange(key, e.target.value)}
                          className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors ${
                            errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                          } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed' : ''}`}
                        >
                          <option value="" disabled={Boolean(col.required)}>
                            {roomLookupName ? `Select ${col.label}...` : 'Select Hotel first...'}
                          </option>
                          {value && !siteRooms.some(room => room.value === value) && <option value={value}>{value}</option>}
                          {siteRoomGroups.size > 1
                            ? Array.from(siteRoomGroups).map(([house, rooms]) => (
                                <optgroup key={house} label={house}>
                                  {rooms.map(room => <option key={`${house}-${room.value}`} value={room.value}>{room.label}</option>)}
                                </optgroup>
                              ))
                            : siteRooms.map(room => <option key={room.value} value={room.value}>{room.label}</option>)}
                        </select>
                      ) : col.type === 'textarea' ? (
                        <textarea
                          rows={3}
                          value={value}
                          readOnly={isReadOnly}
                          disabled={isSubmitting}
                          placeholder={col.placeholder}
                          onChange={e => handleChange(key, e.target.value)}
                          className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors resize-y ${
                            errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                          } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed' : ''}`}
                        />
                      ) : col.type === 'currency' ? (
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500 font-semibold">£</span>
                          <input
                            type="number"
                            step={col.step || '0.01'}
                            min={col.min || 0}
                            value={value}
                            readOnly={isReadOnly}
                            disabled={isSubmitting}
                            placeholder={col.placeholder || '0.00'}
                            onChange={e => handleChange(key, e.target.value)}
                            className={`w-full pl-6 pr-2 py-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors ${
                              errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                            } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed' : ''}`}
                          />
                        </div>
                      ) : col.type === 'number' ? (
                        <input
                          type="number"
                          step={col.step || '1'}
                          min={col.min}
                          max={col.max}
                          value={value}
                          readOnly={isReadOnly}
                          disabled={isSubmitting}
                          placeholder={col.placeholder}
                          onChange={e => handleChange(key, e.target.value)}
                          className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors ${
                            errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                          } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed' : ''}`}
                        />
                      ) : col.type === 'date' ? (
                        <div className="space-y-1">
                          <input
                            type="date"
                            value={value}
                            readOnly={isReadOnly}
                            disabled={isSubmitting}
                            min={col.min}
                            max={isDobColumn(col) ? todayStr : col.max}
                            onChange={e => handleChange(key, e.target.value)}
                            className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors ${
                              errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                            } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed' : ''}`}
                          />
                        </div>
                      ) : col.type === 'checkbox' ? (
                        <div className="flex items-center gap-2 pt-2">
                          <input
                            type="checkbox"
                            checked={!!value}
                            disabled={isReadOnly || isSubmitting}
                            onChange={e => handleChange(key, e.target.checked)}
                            className="w-4 h-4 text-[#0d9488] rounded border-neutral-300 focus:ring-[#0d9488]"
                          />
                          <span className="text-neutral-700">{col.placeholder || col.label}</span>
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={value}
                          readOnly={isReadOnly}
                          disabled={isSubmitting}
                          placeholder={col.placeholder}
                          onChange={e => handleChange(key, e.target.value)}
                          className={`w-full p-2 border rounded-xs bg-white text-[#323130] focus:ring-1 focus:ring-[#0d9488] focus:border-[#0d9488] transition-colors ${
                            errors[key] ? 'border-red-500 bg-red-50/20' : 'border-[#8a8886]'
                          } ${isReadOnly ? 'bg-neutral-100 text-neutral-600 cursor-not-allowed' : ''}`}
                        />
                      )}

                      {errors[key] && (
                        <p className="text-[11px] text-red-600">{errors[key]}</p>
                      )}
                      {col.helperText && !errors[key] && (
                        <p className="text-[10px] text-neutral-500">{col.helperText}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {typeof slotAfterFields === 'function' ? slotAfterFields(formData as Record<string, any>) : slotAfterFields}

          {/* Universal Proof & Document Attachments Section */}
          <AttachmentsSection
            attachments={formData.attachments || []}
            onChange={atts => {
              const before: any[] = Array.isArray(formData.attachments) ? formData.attachments : [];
              setFormData(prev => ({ ...prev, attachments: atts }));
              if (isEditing && onAttachmentRemoved && atts.length < before.length) onAttachmentRemoved(atts);
            }}
            allowUpload={true}
            entityName={title}
          />

          {/* Footer actions */}
          <div className="pt-4 border-t border-[#edebe9] flex items-center justify-between">
            <button
              type="button"
              onClick={handleClearOrRevert}
              disabled={isSubmitting}
              className="px-3 py-1.5 text-xs text-neutral-600 hover:text-neutral-900 border border-neutral-300 rounded-xs hover:bg-neutral-100 transition-colors"
              title={isEditing ? "Revert unsaved changes to original values" : "Clear all fields to defaults"}
            >
              {isEditing ? 'Revert Changes' : 'Clear Form'}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 border border-[#8a8886] rounded-xs hover:bg-[#edebe9] text-[#323130] font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{submitLabel || (isEditing ? 'Save Changes' : 'Create Record')}</span>
              </button>
            </div>
          </div>
        </form>

        {quickManageCol && (
          <QuickOptionModal
            isOpen={Boolean(quickManageCol)}
            onClose={() => setQuickManageCol(null)}
            categoryKey={inferOptionCategory(quickManageCol)}
            categoryName={quickManageCol.label}
            onOptionAdded={newOpt => {
              handleChange(String(quickManageCol.key), newOpt.value);
            }}
            customOptions={!inferOptionCategory(quickManageCol) ? (resolveOptions(quickManageCol) as any) : undefined}
          />
        )}
      </div>
    </div>
  );
}
