import React, { useState, useMemo } from 'react';
import { filterBySelectedExportIds, pickExportRecords } from '../../utils/exportSelection';
import { buildFullExportColumns, exportCellValue, extendColMapWithFullColumns } from '../../utils/fullRecordExport';
import { IconArchive as Archive } from '@tabler/icons-react';
import { useLifecycleActions } from '../../hooks/useLifecycleActions';
import { LifecycleDialog } from '../common/LifecycleDialog';
import { Pagination } from '../common/Pagination';
import { LifecycleNoticeBar, LifecycleRecordsPanel, LifecycleTabs, type LifecycleSection } from '../common/LifecycleRecordsPanel';
import { checkTransition } from '../../config/recordLifecycle';
import { BulkActionToolbar } from '../common/BulkActionToolbar';
import { IconUsers as Users, IconSearch as Search, IconCheck as Check, IconShieldExclamation as ShieldAlert, IconShieldCheck as ShieldCheck, IconStack2 as Layers, IconFolderPlus as FolderPlus, IconRefresh as RefreshCw, IconPencil as Edit2, IconTrash as Trash2, IconX as X, IconUserPlus as UserPlus, IconArrowsSort as ArrowUpDown, IconArrowUp as ArrowUp, IconArrowDown as ArrowDown, IconKey as KeyRound } from '@tabler/icons-react';
import { useApp } from '../../context/AppContext';
import { UserAccount, RoleType, UserGroup } from '../../types';
import { apiService } from '../../services/apiService';
import { ExportDropdown } from '../common/ExportDropdown';
import { ExportColumnOption, ExportFormat, ExportScope, ExportOrientation } from '../common/ExportModal';
import { exportTableToPdf } from '../../utils/pdfExport';
import { exportTableToCsv } from '../../utils/csvExport';
import { BulkUserActionModal, BulkActionType } from './BulkUserActionModal';
import { BulkUserImportModal } from './BulkUserImportModal';
import { IconUpload as Upload } from '@tabler/icons-react';

const usersExportColumnsBase: ExportColumnOption[] = [
  { id: 'name', label: 'Full Name' },
  { id: 'email', label: 'Email Address' },
  { id: 'role', label: 'Assigned Role' },
  { id: 'assignedSites', label: 'Assigned Hotels / Sites' },
  { id: 'status', label: 'Account Status' },
  { id: 'lastActive', label: 'Last Active' }
];

export const UsersView: React.FC = () => {
  const { 
    users, 
    userGroups,
    addUserGroup,
    updateUserGroup,
    deleteUserGroup,
    properties, 
    updateUser, 
    canAccessUsersPage,
    deleteUser,
    authProfile,
    allowedSites,
    currentUserRole,
    syncFromDatabase
  , requestConfirmation } = useApp();

  const [activeMainTab, setActiveMainTab] = useState<'users' | 'groups'>('users');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');



  const [selectedRoles, setSelectedRoles] = useState<string[]>([
    'Super Admin',
    'Admin',
    'Regional Manager',
    'General Manager',
    'Area Manager',
    'Staff'
  ]);
  const [groupStatusFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');

  // Supabase Users list
  const displayedUsers = useMemo(() => {
    return (users || []).map((u) => {
      const sites = Array.isArray(u.assignedSites) && u.assignedSites.length > 0
        ? Array.from(new Set(u.assignedSites.filter(Boolean)))
        : [(u as any).assignedSite || 'All Sites'];

      return {
        ...u,
        name: u.name || u.email?.split('@')[0] || 'User',
        role: (u.role || 'Staff') as RoleType,
        assignedSites: sites,
        status: u.status === 'Inactive' ? ('Inactive' as const) : ('Active' as const),
        lastActive: u.lastActive || 'Recently'
      };
    }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [users]);

  // Modal states for Property Assignment
  const [assigningUser, setAssigningUser] = useState<UserAccount | null>(null);
  const [selectedSites, setSelectedSites] = useState<string[]>([]);
  const [isAllSitesSelected, setIsAllSitesSelected] = useState<boolean>(false);
  const [selectedRole, setSelectedRole] = useState<RoleType>('Staff');
  const [selectedStatus, setSelectedStatus] = useState<'Active' | 'Inactive'>('Active');
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // Modal states for Add User directly in Supabase
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [newUserFormData, setNewUserFormData] = useState<{
    name: string;
    email: string;
    password: string;
    /** Email a one-time setup link so the person chooses their own password (no password is typed or shown) */
    sendInvite: boolean;
    role: RoleType;
    assignedSite: string;
  }>({
    name: '',
    email: '',
    password: '',
    sendInvite: true,
    role: 'Staff',
    assignedSite: 'Pending Assignment'
  });
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccessNotice, setCreateSuccessNotice] = useState<string | null>(null);
  const [resettingEmail, setResettingEmail] = useState<string | null>(null);
  const [resetStatusNotice, setResetStatusNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSendPasswordReset = async (targetUser: UserAccount) => {
    if (!targetUser.email) return;
    setResettingEmail(targetUser.email);
    setResetStatusNotice(null);
    try {
      const res = await apiService.resetPassword(targetUser.email);
      if (res.error) {
        setResetStatusNotice({ type: 'error', text: `Failed to dispatch reset email to ${targetUser.email}: ${res.error}` });
      } else {
        setResetStatusNotice({ type: 'success', text: `Password recovery link successfully dispatched to ${targetUser.email}!` });
        setTimeout(() => setResetStatusNotice(null), 5000);
      }
    } catch (err: any) {
      setResetStatusNotice({ type: 'error', text: err.message || 'Failed to dispatch password recovery link.' });
    } finally {
      setResettingEmail(null);
    }
  };

  // Bulk Actions
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [bulkActionState, setBulkActionState] = useState<BulkActionType>(null);
  const [isBulkActionModalOpen, setIsBulkActionModalOpen] = useState(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);

  // Modal states for Group
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<UserGroup | null>(null);
  const [groupFormData, setGroupFormData] = useState<{
    name: string;
    description: string;
    assignedProperty: string;
    userIds: string[];
  }>({
    name: '',
    description: '',
    assignedProperty: properties[0]?.name || '',
    userIds: []
  });

  const hasAdminAuthority = canAccessUsersPage();
  const isAuthorized = canAccessUsersPage();
  const lifecycle = useLifecycleActions('users');
  const [section, setSection] = useState<LifecycleSection>('Active');
  const [lifecycleCounts, setLifecycleCounts] = useState<Partial<Record<LifecycleSection, number>>>({});
  // Whether the signed-in person may archive or delete this user (role rank and site scope; the server re-checks).
  const canActOn = (u: { id: string; role: string; assignedSites?: string[] }) =>
    checkTransition('users', 'archive', { id: authProfile?.id || '', role: currentUserRole, sites: allowedSites || [] }, { id: u.id, state: 'Active', role: u.role, sites: u.assignedSites || [] }).ok;

  const handleRefreshSupabase = async () => {
    setIsRefreshing(true);
    try {
      await syncFromDatabase();
    } catch (err) {
      console.warn('Sync error:', err);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const handleOpenAssignProperties = (user: UserAccount) => {
    setAssigningUser(user);
    const rawSites = Array.isArray(user.assignedSites) && user.assignedSites.length > 0
      ? user.assignedSites
      : [(user as any).assignedSite || 'All Sites'];

    const hasAll = rawSites.includes('All Sites') || rawSites.includes('All');
    setIsAllSitesSelected(hasAll);
    const validSites = rawSites.filter(s => s && s !== 'Pending Assignment' && s !== 'All Sites' && s !== 'All');
    setSelectedSites(hasAll ? properties.map(p => p.name) : validSites);
    setSelectedRole(user.role || 'Staff');
    setSelectedStatus(user.status === 'Inactive' ? 'Inactive' : 'Active');
    setSaveSuccessNotice(null);
  };

  const handleToggleProperty = (propName: string) => {
    if (isAllSitesSelected) {
      setIsAllSitesSelected(false);
      setSelectedSites([propName]);
      return;
    }
    const filtered = selectedSites.filter(s => s && s !== 'Pending Assignment');
    if (filtered.includes(propName)) {
      setSelectedSites(filtered.filter(s => s !== propName));
    } else {
      setSelectedSites([...filtered, propName]);
    }
  };

  const handleSelectAllSites = () => {
    setIsAllSitesSelected(true);
    setSelectedSites(properties.map(p => p.name));
  };

  const handleClearSites = () => {
    setIsAllSitesSelected(false);
    setSelectedSites([]);
  };

  const handleSavePropertyAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningUser) return;

    setIsSavingAssignment(true);
    try {
      const cleanSites = selectedSites.filter(s => s && s !== 'Pending Assignment');
      const finalSites = isAllSitesSelected
        ? ['All Sites']
        : (cleanSites.length > 0 ? cleanSites : ['Pending Assignment']);

      await updateUser(assigningUser.id, {
        assignedSites: finalSites,
        assignedSite: finalSites[0] || 'Pending Assignment',
        role: selectedRole,
        status: selectedStatus
      });

      // Instantly synchronize the latest state from Supabase
      await syncFromDatabase();

      setSaveSuccessNotice(`Role changed to "${selectedRole}" and property permissions updated for ${assigningUser.name || assigningUser.email}`);
      setTimeout(() => {
        setAssigningUser(null);
        setIsSavingAssignment(false);
        setSaveSuccessNotice(null);
      }, 900);
    } catch (err: any) {
      console.error('Failed to save assignment:', err);
      setIsSavingAssignment(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newUserFormData.name.trim() || !newUserFormData.email.trim() || (!newUserFormData.sendInvite && !newUserFormData.password)) {
      setCreateError(newUserFormData.sendInvite ? 'Please complete Name and Email.' : 'Please complete all required fields (Name, Email, and Password).');
      return;
    }
    if (!newUserFormData.sendInvite && newUserFormData.password.length < 12) {
      setCreateError('Password must be at least 12 characters long.');
      return;
    }

    setIsCreatingUser(true);
    try {
      const cleanAssignedSite = newUserFormData.assignedSite || 'Pending Assignment';
      const assignedSitesArray = cleanAssignedSite !== 'Pending Assignment' && cleanAssignedSite !== 'All Sites'
        ? [cleanAssignedSite]
        : (cleanAssignedSite === 'All Sites' ? ['All Sites'] : ['Pending Assignment']);

      const res = await apiService.registerUser({
        name: newUserFormData.name.trim(),
        email: newUserFormData.email.trim().toLowerCase(),
        ...(newUserFormData.sendInvite ? { sendInvite: true } : { password: newUserFormData.password }),
        role: newUserFormData.role,
        assignedSite: cleanAssignedSite,
        assignedSites: assignedSitesArray
      });

      if (res.error) {
        setCreateError(res.error);
        setIsCreatingUser(false);
        return;
      }

      const invite = (res as any).invite as { sent: boolean; error?: string } | null | undefined;
      setCreateSuccessNotice(
        newUserFormData.sendInvite
          ? (invite?.sent
              ? `User "${newUserFormData.name}" created. A setup email was sent to ${newUserFormData.email.trim().toLowerCase()}.`
              : `User "${newUserFormData.name}" created, but the setup email could not be sent${invite?.error ? ` (${invite.error})` : ''}. Use "Reset Password" on the user to send it again.`)
          : `User "${newUserFormData.name}" successfully created with role "${newUserFormData.role}"!`
      );
      await syncFromDatabase();
      setTimeout(() => {
        setIsCreatingUser(false);
        setIsAddUserModalOpen(false);
        setCreateSuccessNotice(null);
        setNewUserFormData({
          name: '',
          email: '',
          password: '',
          sendInvite: true,
          role: 'Staff',
          assignedSite: 'Pending Assignment'
        });
      }, 2600);
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create user account.');
      setIsCreatingUser(false);
    }
  };

  const handleOpenCreateGroup = () => {
    setEditingGroup(null);
    const assignedProps = (userGroups || []).map(g => g.assignedProperty || g.assignedProperties?.[0]).filter(Boolean);
    const unassignedProp = properties.find(p => !assignedProps.includes(p.name))?.name || properties[0]?.name || '';
    setGroupFormData({
      name: unassignedProp ? `${unassignedProp} Team` : '',
      description: unassignedProp ? `Operations group for ${unassignedProp}` : '',
      assignedProperty: unassignedProp,
      userIds: []
    });
    setIsGroupModalOpen(true);
  };

  const handleGenerateAllPropertyGroups = () => {
    properties.forEach(p => {
      const existing = userGroups.find(g => g.assignedProperty === p.name || g.assignedProperties?.includes(p.name));
      if (!existing) {
        addUserGroup({
          name: `${p.name} Team`,
          description: `Operations group for ${p.name} (${p.city})`,
          assignedProperty: p.name,
          assignedProperties: [p.name],
          userIds: []
        });
      }
    });
  };

  const handleOpenEditGroup = (group: UserGroup) => {
    setEditingGroup(group);
    setGroupFormData({
      name: group.name,
      description: group.description,
      assignedProperty: group.assignedProperty || group.assignedProperties?.[0] || properties[0]?.name || '',
      userIds: group.userIds || []
    });
    setIsGroupModalOpen(true);
  };

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupFormData.name.trim() || !groupFormData.assignedProperty) return;
    const payload = {
      name: groupFormData.name,
      description: groupFormData.description,
      assignedProperty: groupFormData.assignedProperty,
      assignedProperties: [groupFormData.assignedProperty],
      userIds: groupFormData.userIds
    };
    if (editingGroup) {
      updateUserGroup(editingGroup.id, payload);
    } else {
      addUserGroup(payload);
    }
    setIsGroupModalOpen(false);
  };

  const getRoleBadgeStyle = (role: RoleType | string) => {
    switch (role) {
      case 'Super Admin':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Admin':
        return 'bg-teal-50 text-teal-800 border-teal-200';
      case 'Regional Manager':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'General Manager':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Area Manager':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Staff':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      default:
        return 'bg-neutral-100 text-neutral-700 border-neutral-200';
    }
  };

  const filteredUsers = useMemo(() => {
    return (displayedUsers || []).filter(u => {
      const matchesRole = selectedRoles.length === 0 || selectedRoles.includes(u.role);
      const isAssignedToGroup = (userGroups || []).some(g => g.userIds?.includes(u.id));
      const matchesGroupStatus = 
        groupStatusFilter === 'all' ? true :
        groupStatusFilter === 'assigned' ? isAssignedToGroup :
        !isAssignedToGroup;

      if (!matchesRole || !matchesGroupStatus) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const sites = Array.isArray(u.assignedSites) && u.assignedSites.length > 0
        ? u.assignedSites
        : [(u as any).assignedSite || ''];
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        sites.some(s => typeof s === 'string' && s.toLowerCase().includes(q))
      );
    });
  }, [displayedUsers, userGroups, selectedRoles, groupStatusFilter, searchQuery]);

  // Sort State for Users
  const [userSortField, setUserSortField] = useState<string>('name');
  const [userSortAsc, setUserSortAsc] = useState<boolean>(true);

  const handleUserSort = (field: string) => {
    if (userSortField === field) {
      setUserSortAsc(!userSortAsc);
    } else {
      setUserSortField(field);
      setUserSortAsc(true);
    }
  };

  const sortedUsers = useMemo(() => {
    return [...filteredUsers].sort((a, b) => {
      let valA: any = '';
      let valB: any = '';
      if (userSortField === 'name') {
        valA = a.name || '';
        valB = b.name || '';
      } else if (userSortField === 'email') {
        valA = a.email || '';
        valB = b.email || '';
      } else if (userSortField === 'role') {
        valA = a.role || '';
        valB = b.role || '';
      } else if (userSortField === 'assignedSites') {
        valA = (Array.isArray(a.assignedSites) ? a.assignedSites : [(a as any).assignedSite || '']).join(', ');
        valB = (Array.isArray(b.assignedSites) ? b.assignedSites : [(b as any).assignedSite || '']).join(', ');
      } else if (userSortField === 'status') {
        valA = a.status || '';
        valB = b.status || '';
      } else if (userSortField === 'lastActive') {
        valA = a.lastActive || '';
        valB = b.lastActive || '';
      }
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return userSortAsc ? -1 : 1;
      if (valA > valB) return userSortAsc ? 1 : -1;
      return 0;
    });
  }, [filteredUsers, userSortField, userSortAsc]);

  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(10);
  const pagedUsers = useMemo(() => sortedUsers.slice((userPage - 1) * userPageSize, userPage * userPageSize), [sortedUsers, userPage, userPageSize]);
  // Back to page 1 whenever the filtered list changes
  React.useEffect(() => { setUserPage(1); }, [filteredUsers.length, userSortField, userSortAsc]);

  const dynamicPropertyGroups: UserGroup[] = useMemo(() => {
    return properties.map(p => {
      const teamUsers = users.filter(u => {
        if (Array.isArray(u.assignedSites) && u.assignedSites.includes(p.name)) return true;
        if (u.assignedSites && u.assignedSites.includes(p.name)) return true;
        return false;
      });

      return {
        id: `team-${p.id || p.name}`,
        name: `${p.name} Team`,
        description: `Auto-generated team for ${p.name}. Includes all staff assigned.`,
        assignedProperty: p.name,
        assignedProperties: [p.name],
        userIds: teamUsers.map(u => u.id)
      } as UserGroup;
    });
  }, [properties, users]);

  const allGroups = useMemo(() => {
    // We only show custom groups that are not already auto-generated properties to avoid duplicates,
    // or just show all. Auto-generated have 'team-' prefix.
    const customGroups = (userGroups || []).filter(g => !dynamicPropertyGroups.some(dg => dg.assignedProperty === g.assignedProperty));
    return [...dynamicPropertyGroups, ...customGroups];
  }, [dynamicPropertyGroups, userGroups]);

  const filteredGroups = useMemo(() => {
    return allGroups.filter(g => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (g.name || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        (g.assignedProperty && typeof g.assignedProperty === 'string' && g.assignedProperty.toLowerCase().includes(q)) ||
        (g.assignedProperties && g.assignedProperties.some(p => typeof p === 'string' && p.toLowerCase().includes(q)))
      );
    });
  }, [allGroups, searchQuery]);

  const getExportDataForScope = (scope: ExportScope) => {
    if (scope === 'selected') return filterBySelectedExportIds(displayedUsers);
    return scope === 'filtered' ? sortedUsers : displayedUsers;
  };

  const getExportColumnMap = (): Record<string, { label: string; getValue: (u: UserAccount) => string | number }> => ({
    name: { label: 'Full Name', getValue: u => u.name },
    email: { label: 'Email Address', getValue: u => u.email },
    role: { label: 'Assigned Role', getValue: u => u.role },
    assignedSites: { 
      label: 'Assigned Hotels / Sites', 
      getValue: u => {
        const sites = Array.isArray(u.assignedSites) && u.assignedSites.length > 0
          ? u.assignedSites
          : [(u as any).assignedSite || 'None'];
        return sites.join(', ') || 'None';
      } 
    },
    status: { label: 'Account Status', getValue: u => u.status },
    lastActive: { label: 'Last Active', getValue: u => u.lastActive || '—' }
  });

  // Base columns + every other saved field on the records (full record data)
  const usersExportColumns = buildFullExportColumns(displayedUsers, usersExportColumnsBase);

  const getExportPreviewData = ({
    scope,
    selectedColumns
  }: {
    scope: ExportScope;
    startDate?: string;
    endDate?: string;
    selectedColumns?: string[];
    orientation: ExportOrientation;
    isCompact: boolean;
  }) => {
    const dataToExport = getExportDataForScope(scope);
    const colMap = extendColMapWithFullColumns(getExportColumnMap(), usersExportColumns);
    const cols = selectedColumns && selectedColumns.length > 0 
      ? selectedColumns 
      : usersExportColumns.map(c => c.id);
    const activeCols = cols.filter(c => colMap[c]);
    const headers = activeCols.map(c => colMap[c].label);
    const rows = dataToExport.map(u => activeCols.map(c => colMap[c].getValue(u)));
    return { headers, rows };
  };

  const handlePerformExport = ({
    format,
    scope,
    orientation = 'landscape',
    selectedColumns,
    isCompact = false
  }: {
    format: ExportFormat;
    scope: ExportScope;
    orientation?: ExportOrientation;
    startDate?: string;
    endDate?: string;
    selectedColumns?: string[];
    isCompact?: boolean;
  }) => {
    const dataToExport = getExportDataForScope(scope);
    const cols = selectedColumns && selectedColumns.length > 0 
      ? selectedColumns 
      : usersExportColumns.map(c => c.id);

    const colMap = extendColMapWithFullColumns(getExportColumnMap(), usersExportColumns);
    const activeCols = cols.filter(c => colMap[c]);
    const headers = activeCols.map(c => colMap[c].label);
    const rows = dataToExport.map(u => activeCols.map(c => colMap[c].getValue(u)));

    const title = 'Staff Users & Property Assignments';
    const filename = `Users-Assignments-${scope}-${new Date().toISOString().slice(0, 10)}`;

    if (format === 'csv') {
      exportTableToCsv({
        filename: `${filename}.xlsx`,
        headers,
        rows
      });
    } else {
      exportTableToPdf({
        title,
        subtitle: `Generated on ${new Date().toLocaleDateString()} (${scope.toUpperCase()} scope)`,
        filename: `${filename}.pdf`,
        headers,
        rows,
        orientation,
        isCompact,
        metadata: [
          { label: 'Export Scope', value: scope === 'filtered' ? 'Filtered Users' : 'All Users' },
          { label: 'Total Exported', value: dataToExport.length }
        ]
      });
    }
  };

  if (!isAuthorized) {
    return (
      <div className="bg-white border border-[#e1dfdd] rounded-xs p-10 shadow-xs text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-4 text-red-600">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-[#242424] mb-2">Access Restricted</h2>
        <p className="text-xs text-[#605e5c] leading-relaxed mb-4">
          Property and user assignment operations are restricted to <strong>Super Admin</strong> and <strong>Admin</strong> roles only.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full animate-fade-in">
      {/* Top Header Card */}
      <div className="bg-white border border-[#e5e5e5] rounded-xs p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-teal-50 border border-teal-200 text-teal-700 rounded-xs">
              <Users className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-[#242424] tracking-tight">Staff Accounts & Role Assignments</h1>
                <span className="text-[11px] font-semibold bg-neutral-100 text-neutral-600 px-2 py-0.5 rounded-full">
                  {displayedUsers.length}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs text-[10px] font-semibold bg-[#f0fdfa] text-[#0f766e] border border-[#99f6e4]">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Directory Managed</span>
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">Assign roles and property access.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap sm:shrink-0 sm:whitespace-nowrap self-end sm:self-auto">
            {isAuthorized && (
              <button
                onClick={() => {
                  setCreateError(null);
                  setCreateSuccessNotice(null);
                  setIsAddUserModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                title="Create a new staff user account"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Add User</span>
              </button>
            )}

            {isAuthorized && (
              <button
                onClick={() => setIsBulkImportModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#f3f2f1] text-[#0d9488] border border-[#0d9488] rounded-xs text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                title="Bulk import users from a CSV file"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Users</span>
              </button>
            )}

            <button
              onClick={handleRefreshSupabase}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#f3f2f1] text-[#323130] border border-[#8a8886] rounded-xs text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
              title="Pull latest users and permissions from live database"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0d9488] ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Sync Database'}</span>
            </button>

            <ExportDropdown
              moduleName="Users & Assignments"
              totalRecordCount={displayedUsers.length}
              filteredRecordCount={sortedUsers.length}
              defaultOrientation="landscape"
              availableColumns={usersExportColumns}
              records={displayedUsers}
              getPreviewData={getExportPreviewData}
              onExport={handlePerformExport}
            />

            {hasAdminAuthority && activeMainTab === 'groups' && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleGenerateAllPropertyGroups}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f0fdfa] hover:bg-[#ccfbf1] text-[#0f766e] border border-[#5eead4] rounded-xs text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  title="Automatically create staff groups for all properties"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Generate Teams</span>
                </button>
                <button
                  onClick={handleOpenCreateGroup}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white rounded-xs text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>+ Create Team</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Subnav Mode Tabs */}
        <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-[#f5f5f5]">
          <button
            onClick={() => setActiveMainTab('users')}
            className={`px-3 py-1 text-xs font-medium rounded-xs transition-colors flex items-center gap-1.5 ${
              activeMainTab === 'users'
                ? 'bg-[#0d9488] text-white font-semibold shadow-xs'
                : 'bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 border border-neutral-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Staff Accounts ({displayedUsers.length})</span>
          </button>

          <button
            onClick={() => setActiveMainTab('groups')}
            className={`px-3 py-1 text-xs font-medium rounded-xs transition-colors flex items-center gap-1.5 ${
              activeMainTab === 'groups'
                ? 'bg-[#0d9488] text-white font-semibold shadow-xs'
                : 'bg-neutral-50 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 border border-neutral-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Property Teams & Staff Groups ({allGroups.length})</span>
          </button>
        </div>

        {/* Integrated Filter Row */}
        <div className="mt-3 pt-3 border-t border-[#f0f0f0] flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={activeMainTab === 'users' ? "Search by name, email, or property..." : "Search property teams..."}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs text-xs text-[#242424] placeholder-neutral-400 focus:bg-white focus:border-[#0d9488] focus:ring-1 focus:ring-[#0d9488] outline-hidden transition-all"
            />
          </div>

          {activeMainTab === 'users' && (
            <div className="flex items-center gap-1.5 bg-[#fbfbfa] border border-[#e5e5e5] rounded-xs px-2.5 py-1 text-xs flex-wrap">
              <span className="font-semibold text-neutral-500 mr-1 text-[11px]">Role Filter:</span>
              {['Super Admin', 'Admin', 'Regional Manager', 'General Manager', 'Area Manager', 'Staff'].map(r => {
                const isChecked = selectedRoles.includes(r);
                return (
                  <label key={r} className="flex items-center gap-1 cursor-pointer select-none px-1 py-0.5 hover:bg-neutral-200/60 rounded-xs">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={e => {
                        if (e.target.checked) {
                          setSelectedRoles([...selectedRoles, r]);
                        } else {
                          setSelectedRoles(selectedRoles.filter(item => item !== r));
                        }
                      }}
                      className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                    />
                    <span className="text-[#323130] text-[11px]">{r}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {activeMainTab === 'users' && (
        <>
          <LifecycleTabs value={section} onChange={setSection} counts={lifecycleCounts} />
          <LifecycleNoticeBar notice={lifecycle.notice} onDismiss={() => lifecycle.setNotice(null)} />
        </>
      )}

      {activeMainTab === 'users' && section !== 'Active' && (
        <div className="bg-white border border-[#e5e5e5] rounded-xs shadow-2xs overflow-hidden">
          <LifecycleRecordsPanel
            entity="users"
            state={section}
            role={currentUserRole}
            reloadKey={lifecycle.reloadKey}
            onRestore={row => lifecycle.ask('restore', { id: row.id, label: row.label })}
            onLoaded={(s, n) => setLifecycleCounts(c => (c[s] === n ? c : { ...c, [s]: n }))}
          />
        </div>
      )}

      {/* TAB CONTENT: USERS */}
      {activeMainTab === 'users' && section === 'Active' && (
        <div className="bg-white border border-[#e5e5e5] rounded-xs shadow-2xs overflow-hidden min-h-[500px] lg:min-h-[calc(100vh-270px)] flex flex-col justify-between">
          {selectedUserIds.length > 0 && hasAdminAuthority && (
            <div className="bg-[#f0fdfa] border-b border-[#ccfbf1] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <span className="text-sm font-semibold text-[#0f766e]">
                {selectedUserIds.length} user{selectedUserIds.length > 1 ? 's' : ''} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => { setBulkActionState('role'); setIsBulkActionModalOpen(true); }} className="px-3 py-1.5 text-xs font-semibold bg-white text-[#0f766e] border border-[#99f6e4] rounded-xs hover:bg-[#ccfbf1] shadow-xs transition-colors">Change Role</button>
                <button onClick={() => { setBulkActionState('status'); setIsBulkActionModalOpen(true); }} className="px-3 py-1.5 text-xs font-semibold bg-white text-[#0f766e] border border-[#99f6e4] rounded-xs hover:bg-[#ccfbf1] shadow-xs transition-colors">Set Status</button>
                <button onClick={() => { setBulkActionState('assign_sites'); setIsBulkActionModalOpen(true); }} className="px-3 py-1.5 text-xs font-semibold bg-white text-[#0f766e] border border-[#99f6e4] rounded-xs hover:bg-[#ccfbf1] shadow-xs transition-colors">Assign Properties</button>
                <button onClick={() => { setBulkActionState('remove_sites'); setIsBulkActionModalOpen(true); }} className="px-3 py-1.5 text-xs font-semibold bg-white text-[#0f766e] border border-[#99f6e4] rounded-xs hover:bg-[#ccfbf1] shadow-xs transition-colors">Remove Properties</button>
                <button onClick={() => { setBulkActionState('delete'); setIsBulkActionModalOpen(true); }} className="px-3 py-1.5 text-xs font-semibold bg-white text-red-700 border border-red-200 rounded-xs hover:bg-red-50 shadow-xs transition-colors">Delete</button>
              </div>
            </div>
          )}
          {resetStatusNotice && (
            <div className={`mx-4 my-2 p-3 rounded-xs text-xs flex items-center justify-between border ${
              resetStatusNotice.type === 'success'
                ? 'bg-teal-50 text-teal-800 border-teal-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{resetStatusNotice.type === 'success' ? 'Success:' : 'Warning:'}</span>
                <span>{resetStatusNotice.text}</span>
              </div>
              <button onClick={() => setResetStatusNotice(null)} className="text-neutral-500 hover:text-neutral-800 font-bold ml-2">×</button>
            </div>
          )}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#edebe9] text-[#605e5c] font-semibold bg-[#faf9f8] select-none whitespace-nowrap">
                  {hasAdminAuthority && (
                    <th className="p-3 w-12 cursor-pointer bg-[#faf9f8]" title="Select All">
                      <input 
                        type="checkbox" 
                        checked={sortedUsers.length > 0 && selectedUserIds.length === sortedUsers.length}
                        onChange={e => {
                          if (e.target.checked) setSelectedUserIds(sortedUsers.map(u => u.id));
                          else setSelectedUserIds([]);
                        }}
                        className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                      />
                    </th>
                  )}
                  <th onClick={() => handleUserSort('name')} className="p-3 cursor-pointer hover:bg-[#edebe9] transition-colors" title="Sort by Name">
                    <div className="flex items-center gap-1">
                      <span>User &amp; Email</span>
                      {userSortField === 'name' ? (userSortAsc ? <ArrowUp className="w-3 h-3 text-[#0d9488]" /> : <ArrowDown className="w-3 h-3 text-[#0d9488]" />) : <ArrowUpDown className="w-3 h-3 text-neutral-400 opacity-50" />}
                    </div>
                  </th>
                  <th onClick={() => handleUserSort('role')} className="p-3 cursor-pointer hover:bg-[#edebe9] transition-colors" title="Sort by Role">
                    <div className="flex items-center gap-1">
                      <span>Role</span>
                      {userSortField === 'role' ? (userSortAsc ? <ArrowUp className="w-3 h-3 text-[#0d9488]" /> : <ArrowDown className="w-3 h-3 text-[#0d9488]" />) : <ArrowUpDown className="w-3 h-3 text-neutral-400 opacity-50" />}
                    </div>
                  </th>
                  <th onClick={() => handleUserSort('assignedSites')} className="p-3 cursor-pointer hover:bg-[#edebe9] transition-colors" title="Sort by Assigned Properties">
                    <div className="flex items-center gap-1">
                      <span>Assigned Hotel Properties</span>
                      {userSortField === 'assignedSites' ? (userSortAsc ? <ArrowUp className="w-3 h-3 text-[#0d9488]" /> : <ArrowDown className="w-3 h-3 text-[#0d9488]" />) : <ArrowUpDown className="w-3 h-3 text-neutral-400 opacity-50" />}
                    </div>
                  </th>
                  <th onClick={() => handleUserSort('status')} className="p-3 cursor-pointer hover:bg-[#edebe9] transition-colors" title="Sort by Status">
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      {userSortField === 'status' ? (userSortAsc ? <ArrowUp className="w-3 h-3 text-[#0d9488]" /> : <ArrowDown className="w-3 h-3 text-[#0d9488]" />) : <ArrowUpDown className="w-3 h-3 text-neutral-400 opacity-50" />}
                    </div>
                  </th>
                  <th onClick={() => handleUserSort('lastActive')} className="p-3 cursor-pointer hover:bg-[#edebe9] transition-colors" title="Sort by Last Active">
                    <div className="flex items-center gap-1">
                      <span>Last Active</span>
                      {userSortField === 'lastActive' ? (userSortAsc ? <ArrowUp className="w-3 h-3 text-[#0d9488]" /> : <ArrowDown className="w-3 h-3 text-[#0d9488]" />) : <ArrowUpDown className="w-3 h-3 text-neutral-400 opacity-50" />}
                    </div>
                  </th>
                  <th className="p-3 text-right w-72 sticky right-0 bg-[#faf9f8] shadow-[-2px_0_4px_rgba(0,0,0,0.04)] z-10 select-none">Account &amp; Role Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edebe9]">
                {sortedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-neutral-400 italic">
                      No users found matching your search or filters.
                    </td>
                  </tr>
                ) : (
                  pagedUsers.map(u => (
                    <tr key={u.id || `${u.email}-${u.name}`} className="hover:bg-[#f3f8fd] group transition-colors">
                      {hasAdminAuthority && (
                        <td className="p-3 border-b border-[#edebe9]">
                          <input 
                            type="checkbox" 
                            checked={selectedUserIds.includes(u.id)}
                            onChange={e => {
                              if (e.target.checked) setSelectedUserIds(prev => [...prev, u.id]);
                              else setSelectedUserIds(prev => prev.filter(id => id !== u.id));
                            }}
                            className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                          />
                        </td>
                      )}
                      <td className="p-3">
                        <div className="font-bold text-[#242424] flex items-center gap-1.5">
                          <span>{u.name}</span>
                          <span className="text-[10px] bg-neutral-100 text-neutral-600 px-1.5 py-0.2 rounded font-mono">
                            Active Account
                          </span>
                        </div>
                        <div className="text-[11px] text-[#605e5c]">{u.email}</div>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${getRoleBadgeStyle(u.role)}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="p-3 text-[#323130]">
                        <div className="flex flex-wrap gap-1">
                          {Array.from(new Set(
                            (Array.isArray(u.assignedSites) && u.assignedSites.length > 0
                              ? u.assignedSites
                              : [(u as any).assignedSite || 'Pending Assignment']
                            ).filter((s): s is string => Boolean(s && typeof s === 'string'))
                          )).map((site, sIdx) => {
                            const isAll = site === 'All Sites' || site === 'All';
                            const isPending = site === 'Pending Assignment';
                            return (
                              <span 
                                key={`${u.id || u.email || 'user'}-${site}-${sIdx}`} 
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                  isAll 
                                    ? 'bg-purple-50 text-purple-700 border-purple-200 font-semibold' 
                                    : isPending
                                      ? 'bg-red-50 text-red-700 border-red-200 font-semibold'
                                      : 'bg-teal-50 text-teal-800 border-teal-200'
                                }`}
                              >
                                {site}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.status === 'Active' ? 'bg-[#f0fdfa] text-[#0d9488] border border-[#5eead4]' : 'bg-neutral-100 text-neutral-600 border border-neutral-300'
                        }`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="p-3 text-neutral-500 text-[11px]">
                        {u.lastActive || '—'}
                      </td>
                      <td className="p-3 text-right sticky right-0 bg-white group-hover:bg-[#f3f8fd] shadow-[-2px_0_4px_rgba(0,0,0,0.04)] z-10">
                        {hasAdminAuthority && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleSendPasswordReset(u)}
                              disabled={resettingEmail === u.email}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xs text-[11px] font-semibold transition-colors disabled:opacity-50 shadow-2xs cursor-pointer"
                              title={`Send password reset link directly to ${u.email}`}
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                              <span>{resettingEmail === u.email ? 'Sending...' : 'Reset Password'}</span>
                            </button>
                            <button
                              onClick={() => handleOpenAssignProperties(u)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0d9488]/10 hover:bg-[#0d9488]/20 text-[#0f766e] border border-[#0d9488]/40 hover:border-[#0d9488] rounded-xs text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer"
                              title="Assign role and property permissions to this user"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#0d9488]" />
                              <span>Assign Role</span>
                            </button>
                            {canActOn(u) && (
                              <>
                                <button
                                  onClick={() => lifecycle.ask('archive', { id: u.id, label: u.name || u.email })}
                                  className="p-1.5 text-neutral-600 hover:text-[#0d9488] hover:bg-neutral-100 rounded-xs transition-colors cursor-pointer"
                                  title="Archive user"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => deleteUser(u.id)}
                                  className="p-1.5 text-[#a4262c] hover:bg-[#fdf3f2] rounded-xs transition-colors cursor-pointer"
                                  title="Delete user"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={userPage}
            pageSize={userPageSize}
            totalItems={sortedUsers.length}
            onPageChange={setUserPage}
            onPageSizeChange={size => { setUserPageSize(size); setUserPage(1); }}
          />
        </div>
      )}

      {/* TAB CONTENT: GROUPS */}
      {activeMainTab === 'groups' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGroups.length === 0 ? (
            <div className="col-span-full bg-white border border-[#e1dfdd] rounded-xs p-12 text-center text-neutral-400 italic shadow-xs">
              No property teams created yet. Click "Create Team" to assign staff groups to properties.
            </div>
          ) : (
            filteredGroups.map(group => {
              const groupUsers = displayedUsers.filter(u => group.userIds?.includes(u.id));
              return (
                <div key={group.id} className="bg-white border border-[#e1dfdd] rounded-xs p-5 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xs bg-teal-50 text-[#0d9488] flex items-center justify-center font-bold">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#242424]">{group.name}</h3>
                          <p className="text-[11px] text-[#605e5c]">{group.description || 'No description provided.'}</p>
                        </div>
                      </div>
                      {hasAdminAuthority && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditGroup(group)}
                            className="p-1.5 hover:bg-[#edebe9] text-[#605e5c] rounded-xs"
                            title="Edit Team"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => deleteUserGroup(group.id)}
                            className="p-1.5 hover:bg-red-50 text-neutral-400 hover:text-red-600 rounded-xs"
                            title="Delete Team"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 space-y-3 text-xs">
                      <div>
                        <span className="font-semibold text-neutral-600 block mb-1">Assigned Property:</span>
                        <div className="flex flex-wrap gap-1">
                          {Array.isArray(group.assignedProperties) && group.assignedProperties.length > 0 ? (
                            group.assignedProperties.map(prop => (
                              <span key={prop} className="bg-neutral-100 text-neutral-800 px-2 py-0.5 rounded text-[11px] font-medium border border-neutral-200">
                                {prop}
                              </span>
                            ))
                          ) : group.assignedProperty ? (
                            <span className="bg-neutral-100 text-neutral-800 px-2 py-0.5 rounded text-[11px] font-medium border border-neutral-200">
                              {group.assignedProperty}
                            </span>
                          ) : (
                            <span className="text-neutral-400 italic">No property assigned</span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="font-semibold text-neutral-600 block mb-1">Assigned Members ({groupUsers.length}):</span>
                        <div className="max-h-28 overflow-y-auto divide-y divide-[#edebe9] border border-[#edebe9] rounded-xs p-1 bg-[#faf9f8]">
                          {Array.isArray(groupUsers) && groupUsers.length > 0 ? (
                            groupUsers.map(u => (
                              <div key={u.id} className="py-1 px-1.5 flex items-center justify-between text-[11px]">
                                <span className="font-medium text-[#242424]">{u.name}</span>
                                <span className="text-neutral-500">({u.role})</span>
                              </div>
                            ))
                          ) : (
                            <div className="py-2 text-center text-neutral-400 italic">No members assigned to this team</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#edebe9] flex items-center justify-between text-[11px] text-neutral-500">
                    <span>Team ID: {group.id}</span>
                    <span className="font-semibold text-teal-800">Operational Scope</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ASSIGN PROPERTIES MODAL */}
      {assigningUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#f8f9fa] border-b border-[#e1dfdd] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0d9488]" />
                <h3 className="text-sm font-semibold text-[#242424]">Assign Role &amp; Permissions</h3>
              </div>
              <button onClick={() => setAssigningUser(null)} className="text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePropertyAssignment} className="p-5 space-y-4 text-xs">
              {/* User Details (Read-Only from Supabase) */}
              <div className="bg-[#f8fafc] border border-[#e2e8f0] p-3 rounded-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-[#1e293b] text-sm">{assigningUser.name}</div>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-mono font-semibold">
                    Verified Staff
                  </span>
                </div>
                <div className="text-[#64748b] text-[11px]">Email: {assigningUser.email}</div>
                <div className="text-[10px] text-[#94a3b8]">User ID: {assigningUser.id}</div>
              </div>

              {/* Role Selection */}
              <div>
                <label className="block font-semibold text-[#323130] mb-1">Operational Role</label>
                <select
                  value={selectedRole}
                  onChange={e => setSelectedRole(e.target.value as RoleType)}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                >
                  <option value="Super Admin">Super Admin</option>
                  <option value="Admin">Admin</option>
                  <option value="Regional Manager">Regional Manager</option>
                  <option value="General Manager">General Manager</option>
                  <option value="Area Manager">Area Manager</option>
                  <option value="Staff">Staff</option>
                </select>
                <p className="text-[10px] text-neutral-500 mt-1">
                  Determines system permissions and view scope across modules.
                </p>
              </div>

              {/* Property / Hotel Assignments */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-semibold text-[#323130]">Assigned Hotel Properties</label>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={handleSelectAllSites}
                      className="text-[#0d9488] hover:underline font-medium"
                    >
                      Select All
                    </button>
                    <span className="text-neutral-300">|</span>
                    <button
                      type="button"
                      onClick={handleClearSites}
                      className="text-neutral-500 hover:underline font-medium"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {/* All Sites Option */}
                <div 
                  onClick={() => {
                    if (isAllSitesSelected) {
                      setIsAllSitesSelected(false);
                      setSelectedSites([]);
                    } else {
                      handleSelectAllSites();
                    }
                  }}
                  className={`p-2.5 rounded-xs border mb-2 cursor-pointer transition-colors flex items-center justify-between ${
                    isAllSitesSelected 
                      ? 'bg-[#f0fdfa] border-[#5eead4] text-[#0f766e]' 
                      : 'bg-[#faf9f8] border-[#e1dfdd] text-[#323130] hover:bg-neutral-100'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isAllSitesSelected}
                      onChange={() => {}} // Handled by div click
                      className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                    />
                    <span className="font-bold">System-Wide Access (All Properties)</span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider">
                    {properties.length} Properties
                  </span>
                </div>

                {/* Individual Properties Checkbox List */}
                <div className="max-h-48 overflow-y-auto border border-[#d2d0ce] rounded-xs p-2 divide-y divide-[#edebe9] bg-white">
                  {properties.map(p => {
                    const isChecked = isAllSitesSelected || selectedSites.includes(p.name);
                    return (
                      <label 
                        key={p.id || p.name} 
                        className="py-1.5 px-1 flex items-center justify-between hover:bg-[#f3f2f1] rounded-xs cursor-pointer select-none text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleProperty(p.name)}
                            className="rounded-xs text-[#0d9488] focus:ring-[#0d9488]"
                          />
                          <span className="font-medium text-[#242424]">{p.name}</span>
                        </div>
                        <span className="text-[10px] text-neutral-500">{p.city} ({p.capacity || 0} rooms)</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Status */}
              <div>
                <label className="block font-semibold text-[#323130] mb-1">Account Operational Status</label>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value as any)}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                >
                  <option value="Active">Active (Granted Access)</option>
                  <option value="Inactive">Inactive (Access Suspended)</option>
                </select>
              </div>

              {saveSuccessNotice && (
                <div className="p-2.5 rounded-xs text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{saveSuccessNotice}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[#edebe9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssigningUser(null)}
                  className="px-3.5 py-1.5 bg-[#edebe9] hover:bg-[#e1dfdd] text-[#323130] font-semibold rounded-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAssignment}
                  className="px-4 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white font-semibold rounded-xs shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSavingAssignment ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Role &amp; Access</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD USER MODAL */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in duration-150">
            <div className="px-5 py-3.5 bg-[#f8f9fa] border-b border-[#e1dfdd] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#0d9488]" />
                <h3 className="text-sm font-semibold text-[#242424]">Add New Staff User</h3>
              </div>
              <button 
                onClick={() => setIsAddUserModalOpen(false)} 
                className="text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#323130] mb-1">Full Name <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Johnson"
                  value={newUserFormData.name}
                  onChange={e => setNewUserFormData({ ...newUserFormData, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#323130] mb-1">Email Address <span className="text-red-500">*</span></label>
                <input
                  type="email"
                  required
                  placeholder="alex@sdcommercial.co.uk"
                  value={newUserFormData.email}
                  onChange={e => setNewUserFormData({ ...newUserFormData, email: e.target.value })}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                />
              </div>

              <label className="flex items-start gap-2 text-[#323130]">
                <input
                  type="checkbox"
                  checked={newUserFormData.sendInvite}
                  onChange={e => setNewUserFormData({ ...newUserFormData, sendInvite: e.target.checked, password: '' })}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-semibold">Email a setup link (recommended)</span>
                  <span className="block text-[#605e5c]">The person chooses their own password from a one-time link. No password is typed or shown to anyone.</span>
                </span>
              </label>

              {!newUserFormData.sendInvite && (
                <div>
                  <label className="block font-semibold text-[#323130] mb-1">Initial Password <span className="text-red-500">*</span></label>
                  <input
                    type="password"
                    required
                    minLength={12}
                    autoComplete="new-password"
                    placeholder="Minimum 12 characters"
                    value={newUserFormData.password}
                    onChange={e => setNewUserFormData({ ...newUserFormData, password: e.target.value })}
                    className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#323130] mb-1">Operational Role</label>
                  <select
                    value={newUserFormData.role}
                    onChange={e => setNewUserFormData({ ...newUserFormData, role: e.target.value as RoleType })}
                    className="w-full px-2.5 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                  >
                    <option value="Staff">Staff</option>
                    <option value="Area Manager">Area Manager</option>
                    <option value="General Manager">General Manager</option>
                    <option value="Regional Manager">Regional Manager</option>
                    <option value="Admin">Admin</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#323130] mb-1">Hotel Property</label>
                  <select
                    value={newUserFormData.assignedSite}
                    onChange={e => setNewUserFormData({ ...newUserFormData, assignedSite: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                  >
                    <option value="Pending Assignment">Pending Assignment</option>
                    <option value="All Sites">All Sites (Global)</option>
                    {properties.map(p => (
                      <option key={p.id || p.name} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {createError && (
                <div className="p-2.5 rounded-xs text-xs bg-red-50 text-red-700 border border-red-200">
                  {createError}
                </div>
              )}

              {createSuccessNotice && (
                <div className="p-2.5 rounded-xs text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{createSuccessNotice}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[#edebe9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="px-3.5 py-1.5 bg-[#edebe9] hover:bg-[#e1dfdd] text-[#323130] font-semibold rounded-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="px-4 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white font-semibold rounded-xs shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isCreatingUser ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating User...</span>
                    </>
                  ) : (
                    <span>Create User</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT STAFF GROUP MODAL */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xs border border-[#e1dfdd] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#f8f9fa] border-b border-[#e1dfdd] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0d9488]" />
                <h3 className="text-sm font-semibold text-[#242424]">
                  {editingGroup ? 'Edit Property Team' : 'Create New Property Team'}
                </h3>
              </div>
              <button onClick={() => setIsGroupModalOpen(false)} className="text-neutral-400 hover:text-neutral-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#323130] mb-1">Team Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. North London Operations Group"
                  value={groupFormData.name}
                  onChange={e => setGroupFormData({ ...groupFormData, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#323130] mb-1">Description</label>
                <input
                  type="text"
                  placeholder="e.g. Manages properties and welfare operations"
                  value={groupFormData.description}
                  onChange={e => setGroupFormData({ ...groupFormData, description: e.target.value })}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#323130] mb-1">Assigned Property *</label>
                <select
                  value={groupFormData.assignedProperty}
                  onChange={e => setGroupFormData({ ...groupFormData, assignedProperty: e.target.value })}
                  className="w-full px-3 py-1.5 border border-[#8a8886] rounded-xs bg-white focus:outline-hidden focus:border-[#0d9488]"
                >
                  {properties.map((p, pIdx) => {
                    const otherGroup = userGroups.find(g => (g.assignedProperty === p.name || g.assignedProperties?.includes(p.name)) && g.id !== editingGroup?.id);
                    const isAssignedElsewhere = Boolean(otherGroup);
                    return (
                      <option key={`${p.id || p.name}-${pIdx}`} value={p.name} disabled={isAssignedElsewhere}>
                        {p.name} {isAssignedElsewhere ? `(Already assigned: ${otherGroup?.name})` : `(${p.city})`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#323130] mb-1">Select Team Members</label>
                <div className="border border-[#8a8886] rounded-xs max-h-40 overflow-y-auto divide-y divide-[#edebe9] bg-white p-1">
                  {displayedUsers.map(u => {
                    const otherGroup = userGroups.find(g => g.id !== editingGroup?.id && g.userIds?.includes(u.id));
                    const isAssignedElsewhere = Boolean(otherGroup);
                    const isChecked = groupFormData.userIds.includes(u.id);
                    return (
                      <div key={u.id} className={`p-1.5 flex items-center justify-between text-xs hover:bg-[#f3f2f1] ${isAssignedElsewhere ? 'opacity-60 bg-neutral-50' : ''}`}>
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            disabled={isAssignedElsewhere}
                            checked={isChecked}
                            onChange={e => {
                              if (isAssignedElsewhere) return;
                              if (e.target.checked) {
                                setGroupFormData({
                                  ...groupFormData,
                                  userIds: [...groupFormData.userIds, u.id]
                                });
                              } else {
                                setGroupFormData({
                                  ...groupFormData,
                                  userIds: groupFormData.userIds.filter(id => id !== u.id)
                                });
                              }
                            }}
                            className="w-3.5 h-3.5 text-[#0d9488] rounded-xs border-neutral-300"
                          />
                          <span className="font-medium text-[#242424]">{u.name} <span className="text-[10px] text-neutral-500">({u.role})</span></span>
                        </div>
                        {isAssignedElsewhere ? (
                          <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded font-medium">
                            Assigned to: {otherGroup?.name}
                          </span>
                        ) : (
                          <span className="text-[10px] text-neutral-400">{u.email}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[#edebe9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsGroupModalOpen(false)}
                  className="px-3.5 py-1.5 bg-[#edebe9] hover:bg-[#e1dfdd] text-[#323130] font-semibold rounded-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0d9488] hover:bg-[#0f766e] text-white font-semibold rounded-xs shadow-xs"
                >
                  {editingGroup ? 'Update Team' : 'Save Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <BulkUserActionModal 
        isOpen={isBulkActionModalOpen}
        onClose={() => { setIsBulkActionModalOpen(false); setBulkActionState(null); }}
        selectedUserIds={selectedUserIds}
        actionType={bulkActionState}
        users={users}
        onSuccess={() => {
          setSelectedUserIds([]);
          handleRefreshSupabase();
        }}
      />
      <LifecycleDialog request={lifecycle.request} busy={lifecycle.busy} error={lifecycle.error} onClose={lifecycle.close} onConfirm={lifecycle.confirm} />
      <BulkUserImportModal
        isOpen={isBulkImportModalOpen}
        onClose={() => setIsBulkImportModalOpen(false)}
        onSuccess={() => {
          handleRefreshSupabase();
        }}
      />
    </div>
  );
};
