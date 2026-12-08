import { taskForUser } from '../../../server/financeWorkflow';
import React, { useEffect, useState } from 'react';
import { IconCompass as Compass, IconFolderHeart as FolderHeart, IconFolder as FolderArchive, IconHeartHandshake as HeartHandshake, IconAlertTriangle as AlertTriangle, IconWaveSine as Waves, IconSoup as Soup, IconAlarm as Siren, IconFolderLock as FolderLock, IconHelmet as HardHat, IconFileText as ScrollText, IconCloudUpload as CloudUpload, IconFingerprint as Fingerprint, IconBuildingBank as Landmark, IconUsersGroup as UsersRound, IconKey as KeyRound, IconAdjustmentsHorizontal as SlidersHorizontal, IconChevronDown as ChevronDown, IconChevronRight as ChevronRight, IconMessageDots as MessageSquareQuote, IconFilter as ListFilter, IconBus as Bus, IconShieldCheck as ShieldCheck, IconStethoscope as Stethoscope, IconUserCheck as UserCheck, IconPlaneDeparture as PlaneTakeoff, IconBook as BookOpen, IconHeartHandshake as HandHeart, IconBellRinging as BellRing, IconReceipt as Receipt, IconCreditCard as CreditCard, IconTruck as Truck, IconScale as Scale, IconBuilding as Building2, IconClipboardList as ClipboardList, IconTrash as Trash2, IconX as X, IconFilePlus as FilePlus, IconTool as Wrench, IconSparkles as Sparkles, IconShieldExclamation as ShieldAlert, IconToolsKitchen2 as Utensils, IconAccessible as Accessibility, IconCalendarCheck as CalendarCheck } from '@tabler/icons-react';

import { useApp } from '../../context/AppContext';
import { useUnreadBadges } from '../../hooks/useUnreadBadges';
import { Logo } from './Logo';

interface NavItemProps {
  id: string;
  page: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  badge?: number | string | null;
  badgeClass?: string;
  active: boolean;
  onClick: (page: string) => void;
  extraBadge?: React.ReactNode;
}

const NavItem: React.FC<NavItemProps> = ({ 
  id, page, label, icon: Icon, iconColor, badge, badgeClass, active, onClick, extraBadge
}) => {
  const { isPageUnderMaintenance, canAccessPage } = useApp();
  const inMaintenance = isPageUnderMaintenance(page);
  // Page Access Management: hide pages this user has been restricted from.
  if (!canAccessPage(page)) return null;

  return (
    <button
      id={id}
      type="button"
      onClick={() => onClick(page)}
      className={`w-full flex items-center justify-between px-2.5 py-2.5 lg:py-1.5 rounded-xs transition-all text-left cursor-pointer ${
        active ? 'bg-[#0d9488] text-white font-medium shadow-xs' : 'text-[#333333] hover:bg-[#f0efeb]'
      }`}
    >
      <div className="flex items-center gap-2.5 truncate">
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : iconColor || 'text-neutral-600'}`} />
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-center gap-1 shrink-0 ml-1.5">
        {inMaintenance && (
          <span 
            title="This page is currently under maintenance"
            className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase tracking-wider ${
              active 
                ? 'bg-amber-400 text-neutral-900 shadow-2xs' 
                : 'bg-amber-100 text-amber-900 border border-amber-300'
            }`}
          >
            Maint
          </span>
        )}
        {extraBadge}
        {badge !== undefined && badge !== null && badge !== 0 && (
          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
            active ? 'bg-white/20 text-white' : badgeClass || 'bg-[#eef3f7] text-[#0f766e]'
          }`}>
            {badge}
          </span>
        )}
      </div>
    </button>
  );
};

export const Sidebar: React.FC = () => {
  const { 
    activePage, 
    setActivePage, 
    referrals, 
    vulnerableSUs, 
    challengingSUs, 
    escalations,
    properties,
    maintenanceRecords,
    spcdRecords,
    users,
    currentUserName,
    currentUserRole,
    canAccessPage,
    dataChangeRequests,
    publicTransportRecords,
    complianceRecords,
    gpAppointmentRecords,
    rfaWelfareRecords,
    mhComplaintWelfareRecords,
    dispersalRecords,
    evictionRecords,
    bookletRecords,
    vcsAgencies,
    irRecords,
    foodWastageRecords,
    dailyRegisterRecords,
    welfareChecks,
    foodSurveys,
    roomChecks,
    housekeepingRecords,
    foodConsumptionReports,
    notificationRules,
    canManageSettings,
    canManageRoles,
    canManageProperties,
    canManageUsers,
    canAccessUsersPage,
    canAccessPropertiesPage,
    isFinanceUser,
    financeBills,
    authProfile,
    assignedSite,
    allowedSites,
    canAccessAllSites,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen
  } = useApp();

  const [openGroups, setOpenGroups] = useState<{ [key: string]: boolean }>({
    referrals: false,
    vulnerable: false,
    challenging: false
  });

  // Phone/tablet drawer: Escape closes it, and the page behind does not scroll while it is open
  useEffect(() => {
    if (!isMobileSidebarOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsMobileSidebarOpen(false); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileSidebarOpen, setIsMobileSidebarOpen]);

  const toggleGroup = (key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const siteFilterPredicate = (item: any) => {
    if (canAccessAllSites()) return true;
    const permitted = (allowedSites && allowedSites.length > 0 ? allowedSites : [assignedSite])
      .map(s => (s || '').toLowerCase().trim())
      .filter(s => s && s !== 'all sites' && s !== 'pending assignment' && s !== 'all');
    if (permitted.length === 0) return true;
    const itemSite = (item?.site || item?.siteName || item?.hotel || item?.hotelName || item?.site_name || '').toLowerCase().trim();
    if (!itemSite) return true;
    return permitted.some(s => itemSite === s || itemSite.includes(s) || s.includes(itemSite));
  };

  const scopedReferrals = referrals.filter(siteFilterPredicate);
  const scopedVulnerable = vulnerableSUs.filter(siteFilterPredicate);
  const scopedChallenging = challengingSUs.filter(siteFilterPredicate);
  const scopedEscalations = escalations.filter(siteFilterPredicate);
  const scopedMaintenance = maintenanceRecords.filter(siteFilterPredicate);
  const scopedSpcd = spcdRecords.filter(siteFilterPredicate);
  const scopedDailyRegisters = dailyRegisterRecords.filter(siteFilterPredicate);
  const scopedWelfareChecks = (welfareChecks || []).filter(siteFilterPredicate);
  const scopedRfaWelfare = rfaWelfareRecords.filter(siteFilterPredicate);
  const scopedMhComplaint = (mhComplaintWelfareRecords || []).filter(siteFilterPredicate);
  const scopedGpAppointments = gpAppointmentRecords.filter(siteFilterPredicate);
  const scopedIrRecords = irRecords.filter(siteFilterPredicate);
  const scopedTransport = publicTransportRecords.filter(siteFilterPredicate);
  const scopedDispersal = dispersalRecords.filter(siteFilterPredicate);
  const scopedEvictions = (evictionRecords || []).filter(siteFilterPredicate);
  const scopedBooklets = bookletRecords.filter(siteFilterPredicate);
  const scopedVcsAgencies = vcsAgencies.filter(siteFilterPredicate);
  const scopedHousekeeping = (housekeepingRecords || []).filter(siteFilterPredicate);
  const scopedFoodConsumption = (foodConsumptionReports || []).filter(siteFilterPredicate);
  const scopedFoodSurveys = (foodSurveys || []).filter(siteFilterPredicate);
  const scopedFoodWastage = foodWastageRecords.filter(siteFilterPredicate);
  const scopedRoomChecks = (roomChecks || []).filter(siteFilterPredicate);
  const scopedCompliance = complianceRecords.filter(siteFilterPredicate);
  const scopedChangeRequests = (dataChangeRequests || []).filter(siteFilterPredicate);

  // Menu badges mean "new or changed since you last opened this page" (read / unread), never a running total.
  const { unread } = useUnreadBadges(authProfile?.id || currentUserName, activePage, [currentUserName, authProfile?.email, authProfile?.id]);

  const openReferrals = unread('referrals', scopedReferrals, r => r.status !== 'Archived');
  const openVulnerable = unread('vulnerable', scopedVulnerable, v => v.status !== 'Archived');
  const openChallenging = unread('challenging', scopedChallenging, c => c.status !== 'Archived');
  const activeEscalations = unread('escalations', scopedEscalations, e => e.status !== 'Resolved');
  const openMaintenance = unread('maintenance', scopedMaintenance, m => m.defectStatus !== 'Completed');
  const cat1Count = unread('maintenance', scopedMaintenance, m => m.priority === 'CAT 1' && m.defectStatus !== 'Completed');
  const spcdCount = unread('spcd', scopedSpcd, s => !s.isArchived);

  const userSiteFilter = (b: any) => {
    if (canAccessAllSites()) return true;
    const permitted = (allowedSites && allowedSites.length > 0 ? allowedSites : [assignedSite])
      .map(s => (s || '').toLowerCase().trim())
      .filter(s => s && s !== 'all sites' && s !== 'pending assignment' && s !== 'all');
    if (permitted.length === 0) return true;
    const bSiteName = (b.siteName || '').toLowerCase().trim();
    const bSiteId = (b.siteId || '').toLowerCase().trim();
    return permitted.some(s => bSiteName === s || bSiteName.includes(s) || bSiteId === s);
  };

  const scopedBills = (financeBills || []).filter(userSiteFilter);
  const vendorInvoicesCount = unread('finance', scopedBills, b => b.billType === 'vendor_invoice');
  const creditCardBillsCount = unread('financeCreditCards', scopedBills, b => b.billType === 'credit_card_expense' || b.billType === 'other_expense');
  const deliveryNotesCount = unread('financeDeliveryNotes', scopedBills, b => b.billType === 'delivery_note');
  const financeApprovalsCount = isFinanceUser()
    ? unread('financeApprovals', scopedBills, b => b.status === 'awaiting_approval' || b.status === 'submitted' || b.status === 'under_review')
    : unread('financeApprovals', financeBills || [], b => taskForUser({ id: authProfile?.id, role: currentUserRole }, b) !== null);

  const isNavActive = (page: string) => activePage === page;

  const handleNavClick = (pageId: string) => {
    setActivePage(pageId as any);
    if (setIsMobileSidebarOpen) setIsMobileSidebarOpen(false);
  };

  return (
    <>
      {/* Mobile Drawer Backdrop Overlay */}
      <div 
        id="sidebar-mobile-backdrop"
        className={`fixed inset-0 bg-black/40 backdrop-blur-xs z-40 transition-opacity duration-300 lg:hidden ${
          isMobileSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsMobileSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Responsive Sidebar Drawer */}
      <aside 
        id="main-app-sidebar"
        className={`bg-[#fbfbfa] border-r border-[#e5e5e5] flex flex-col shrink-0 h-full select-none transition-transform duration-300 ease-in-out
          fixed top-0 bottom-0 left-0 z-50 w-72 max-w-[85vw] shadow-2xl
          lg:static lg:top-auto lg:bottom-auto lg:left-auto lg:z-20 lg:w-64 lg:shadow-none lg:translate-x-0 safe-top
          ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Mobile Header with Logo & Close Button */}
        <div className="flex lg:hidden items-center justify-between px-3.5 py-3 border-b border-[#e5e5e5] bg-white">
          <div className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="font-bold text-xs tracking-tight text-[#242424]">SD Trackers</span>
          </div>
          <button
            id="btn-close-mobile-sidebar"
            onClick={() => setIsMobileSidebarOpen(false)}
            className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-xs transition-colors cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5 text-neutral-600" />
          </button>
        </div>

        {/* Navigation List - Old Menu Model with Flat Sections */}
        <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto custom-scrollbar text-xs">
          
          {/* 1. Dashboard & Daily Operations */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Dashboard &amp; Daily Operations
            </div>
            <NavItem id="nav-dashboard" page="dashboard" label="Dashboard" icon={Compass} iconColor="text-[#0d9488]" badge={isNavActive('dashboard') ? 'ACTIVE' : null} badgeClass="bg-white/20 text-white text-[9px] font-semibold" active={isNavActive('dashboard')} onClick={handleNavClick} />
            <NavItem id="nav-operations" page="operations" label="Operations Dashboard" icon={ClipboardList} iconColor="text-[#a4262c]" active={isNavActive('operations')} onClick={handleNavClick} />
            <NavItem id="nav-daily-registers" page="dailyRegisters" label="Live Daily Registers" icon={Building2} iconColor="text-blue-600" badge={unread('dailyRegisters', scopedDailyRegisters) || null} badgeClass="bg-blue-50 text-blue-800" active={isNavActive('dailyRegisters')} onClick={handleNavClick} />
          </div>

          {/* 2. Service Users & Properties */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Service Users &amp; Properties
            </div>
            <NavItem 
              id="nav-su-users" 
              page="suUsers" 
              label="Service Users" 
              icon={UsersRound} 
              iconColor="text-indigo-600" 
              active={isNavActive('suUsers')} 
              onClick={handleNavClick} 
            />
            <NavItem 
              id="nav-property-management" 
              page="propertyManagement" 
              label="Property Management" 
              icon={Building2} 
              iconColor="text-indigo-600" 
              active={isNavActive('propertyManagement')} 
              onClick={handleNavClick} 
            />
            <NavItem id="nav-su-attendance" page="suAttendance" label="SU Attendance Tracker" icon={CalendarCheck} iconColor="text-emerald-700" active={isNavActive('suAttendance')} onClick={handleNavClick} />
          </div>

          {/* 3. Safeguarding & Welfare */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Safeguarding &amp; Welfare
            </div>

            {/* SG Referrals with Drawer */}
            {canAccessPage('referrals') && (
            <div>
              <div className="flex items-center">
                <button
                  id="nav-referrals-main"
                  onClick={() => handleNavClick('referrals')}
                  className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-xs transition-all text-left ${
                    isNavActive('referrals') ? 'bg-[#0d9488] text-white font-medium shadow-xs' : 'text-[#333333] hover:bg-[#f0efeb]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <FolderHeart className={`w-4 h-4 shrink-0 ${isNavActive('referrals') ? 'text-white' : 'text-teal-600'}`} />
                    <span className="truncate">SG Referrals</span>
                  </div>
                  {openReferrals > 0 && (<span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ml-1.5 ${
                    isNavActive('referrals') ? 'bg-white/20 text-white' : 'bg-[#eef3f7] text-[#0f766e]'
                  }`}>
                    {openReferrals}
                  </span>)}
                </button>
                <button
                  onClick={(e) => toggleGroup('referrals', e)}
                  title="Toggle Archive View"
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-[#f0efeb] rounded-xs transition-colors ml-0.5 cursor-pointer"
                >
                  {openGroups.referrals ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>

              {openGroups.referrals && (
                <div className="pl-6 pt-0.5 space-y-0.5">
                  <NavItem id="nav-referrals-archive" page="referralsArchive" label="Archived Referrals" icon={FolderArchive} iconColor="text-neutral-500" active={isNavActive('referralsArchive')} onClick={handleNavClick} />
                </div>
              )}
            </div>
            )}

            {/* Vulnerable SUs with Drawer */}
            {canAccessPage('vulnerable') && (
            <div>
              <div className="flex items-center">
                <button
                  id="nav-vulnerable-main"
                  onClick={() => handleNavClick('vulnerable')}
                  className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-xs transition-all text-left ${
                    isNavActive('vulnerable') ? 'bg-[#0d9488] text-white font-medium shadow-xs' : 'text-[#333333] hover:bg-[#f0efeb]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <HeartHandshake className={`w-4 h-4 shrink-0 ${isNavActive('vulnerable') ? 'text-white' : 'text-amber-600'}`} />
                    <span className="truncate">Vulnerable SUs</span>
                  </div>
                  {openVulnerable > 0 && (<span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ml-1.5 ${
                    isNavActive('vulnerable') ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}>
                    {openVulnerable}
                  </span>)}
                </button>
                <button
                  onClick={(e) => toggleGroup('vulnerable', e)}
                  title="Toggle Archive View"
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-[#f0efeb] rounded-xs transition-colors ml-0.5 cursor-pointer"
                >
                  {openGroups.vulnerable ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>

              {openGroups.vulnerable && (
                <div className="pl-6 pt-0.5 space-y-0.5">
                  <NavItem id="nav-vulnerable-archive" page="vulnerableArchive" label="Archived Vulnerable" icon={FolderArchive} iconColor="text-neutral-500" active={isNavActive('vulnerableArchive')} onClick={handleNavClick} />
                </div>
              )}
            </div>
            )}

            {/* Challenging SUs with Drawer */}
            {canAccessPage('challenging') && (
            <div>
              <div className="flex items-center">
                <button
                  id="nav-challenging-main"
                  onClick={() => handleNavClick('challenging')}
                  className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-xs transition-all text-left ${
                    isNavActive('challenging') ? 'bg-[#0d9488] text-white font-medium shadow-xs' : 'text-[#333333] hover:bg-[#f0efeb]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <AlertTriangle className={`w-4 h-4 shrink-0 ${isNavActive('challenging') ? 'text-white' : 'text-purple-600'}`} />
                    <span className="truncate">Challenging SUs</span>
                  </div>
                  {openChallenging > 0 && (<span className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ml-1.5 ${
                    isNavActive('challenging') ? 'bg-white/20 text-white' : 'bg-purple-50 text-purple-900 border border-purple-200'
                  }`}>
                    {openChallenging}
                  </span>)}
                </button>
                <button
                  onClick={(e) => toggleGroup('challenging', e)}
                  title="Toggle Archive View"
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-[#f0efeb] rounded-xs transition-colors ml-0.5 cursor-pointer"
                >
                  {openGroups.challenging ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>

              {openGroups.challenging && (
                <div className="pl-6 pt-0.5 space-y-0.5">
                  <NavItem id="nav-challenging-archive" page="challengingArchive" label="Archived Incidents" icon={FolderArchive} iconColor="text-neutral-500" active={isNavActive('challengingArchive')} onClick={handleNavClick} />
                </div>
              )}
            </div>
            )}

            <NavItem id="nav-spcd" page="spcd" label="SPCD Tracker" icon={ScrollText} iconColor="text-emerald-700" badge={spcdCount || null} badgeClass="bg-emerald-50 text-emerald-900 border border-emerald-200" active={isNavActive('spcd')} onClick={handleNavClick} />
            <NavItem id="nav-welfare-checks" page="welfareChecks" label="Welfare Checks" icon={HeartHandshake} iconColor="text-rose-600" badge={unread('welfareChecks', scopedWelfareChecks) || null} badgeClass="bg-rose-50 text-rose-800" active={isNavActive('welfareChecks')} onClick={handleNavClick} />
            <NavItem id="nav-rfa-welfare" page="rfaWelfare" label="RFA Welfare Checks" icon={UserCheck} iconColor="text-rose-600" badge={unread('rfaWelfare', scopedRfaWelfare) || null} badgeClass="bg-rose-50 text-rose-800" active={isNavActive('rfaWelfare')} onClick={handleNavClick} />
            <NavItem id="nav-mh-complaint" page="mhComplaintWelfare" label="MH-Complaint Welfare" icon={ShieldAlert} iconColor="text-rose-600" badge={unread('mhComplaintWelfare', scopedMhComplaint) || null} badgeClass="bg-rose-50 text-rose-800 font-semibold" active={isNavActive('mhComplaintWelfare')} onClick={handleNavClick} />
            <NavItem id="nav-gp-appointments" page="gpAppointments" label="GP Appointments" icon={Stethoscope} iconColor="text-blue-600" badge={unread('gpAppointments', scopedGpAppointments) || null} badgeClass="bg-blue-50 text-blue-800" active={isNavActive('gpAppointments')} onClick={handleNavClick} />
            <NavItem id="nav-peep-tracker" page="peepTracker" label="PEEP Tracker" icon={Accessibility} iconColor="text-rose-600" active={isNavActive('peepTracker')} onClick={handleNavClick} />
            <NavItem id="nav-escalations" page="escalations" label="Escalations Log" icon={Siren} iconColor="text-red-600" badge={activeEscalations || null} badgeClass="bg-red-100 text-red-800 font-bold" active={isNavActive('escalations')} onClick={handleNavClick} />
          </div>

          {/* 4. Facilities & Site Services */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Facilities &amp; Site Services
            </div>

            <NavItem id="nav-maintenance" page="maintenance" label="Maintenance Tracker" icon={HardHat} iconColor="text-amber-700" extraBadge={cat1Count > 0 ? (<span className="text-[9px] font-bold bg-red-100 text-red-800 px-1 py-0.5 rounded">{cat1Count} CAT 1</span>) : null} badge={openMaintenance || null} badgeClass="bg-amber-50 text-amber-900 border border-amber-200" active={isNavActive('maintenance')} onClick={handleNavClick} />
            <NavItem id="nav-room-checks" page="roomChecks" label="Room Checks" icon={Building2} iconColor="text-cyan-700" badge={unread('roomChecks', scopedRoomChecks) || null} badgeClass="bg-cyan-50 text-cyan-800" active={isNavActive('roomChecks')} onClick={handleNavClick} />
            <NavItem id="nav-housekeeping" page="housekeeping" label="Housekeeping Log" icon={Sparkles} iconColor="text-emerald-700" badge={unread('housekeeping', scopedHousekeeping) || null} badgeClass="bg-emerald-50 text-emerald-800" active={isNavActive('housekeeping')} onClick={handleNavClick} />
            <NavItem id="nav-ir-tracker" page="irTracker" label="IR Tracker" icon={ClipboardList} iconColor="text-teal-700" badge={unread('irTracker', scopedIrRecords) || null} badgeClass="bg-teal-50 text-teal-800" active={isNavActive('irTracker')} onClick={handleNavClick} />
            <NavItem id="nav-transport" page="publicTransport" label="Public Transport" icon={Bus} iconColor="text-teal-700" badge={unread('publicTransport', scopedTransport) || null} badgeClass="bg-teal-50 text-teal-800" active={isNavActive('publicTransport')} onClick={handleNavClick} />
            <NavItem id="nav-dispersal" page="dispersal" label="Dispersal Sheet" icon={PlaneTakeoff} iconColor="text-indigo-700" badge={unread('dispersal', [...scopedDispersal, ...scopedEvictions]) || null} badgeClass="bg-indigo-50 text-indigo-800" active={isNavActive('dispersal')} onClick={handleNavClick} />
            <NavItem id="nav-booklets" page="booklets" label="Booklet Inventory" icon={BookOpen} iconColor="text-amber-700" badge={unread('booklets', scopedBooklets) || null} badgeClass="bg-amber-50 text-amber-800" active={isNavActive('booklets')} onClick={handleNavClick} />
            <NavItem id="nav-laundry" page="laundry" label="Laundry Support" icon={Waves} iconColor="text-cyan-700" active={isNavActive('laundry')} onClick={handleNavClick} />
            <NavItem id="nav-food" page="food" label="Hot Meals Tracker" icon={Soup} iconColor="text-emerald-600" active={isNavActive('food')} onClick={handleNavClick} />
            <NavItem id="nav-food-consumption" page="foodConsumption" label="Food Consumption Log" icon={Utensils} iconColor="text-amber-700" badge={unread('foodConsumption', scopedFoodConsumption) || null} badgeClass="bg-amber-50 text-amber-800" active={isNavActive('foodConsumption')} onClick={handleNavClick} />
            <NavItem id="nav-food-surveys" page="foodSurveys" label="Food Surveys" icon={Soup} iconColor="text-emerald-600" badge={unread('foodSurveys', scopedFoodSurveys) || null} badgeClass="bg-emerald-50 text-emerald-800" active={isNavActive('foodSurveys')} onClick={handleNavClick} />
            <NavItem id="nav-food-wastage" page="foodWastage" label="Food Wastage Tracker" icon={Trash2} iconColor="text-amber-700" badge={unread('foodWastage', scopedFoodWastage) || null} badgeClass="bg-amber-50 text-amber-800" active={isNavActive('foodWastage')} onClick={handleNavClick} />
            <NavItem id="nav-documents" page="documents" label="Proof Documents" icon={FolderLock} iconColor="text-slate-600" active={isNavActive('documents')} onClick={handleNavClick} />
          </div>

          {/* 5. Finance & Procurement */}
          {/* Section: Finance Management */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider flex items-center justify-between">
              <span>Finance &amp; Procurement</span>
              {isFinanceUser() && (
                <span className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-semibold border border-emerald-200">
                  CENTRAL
                </span>
              )}
            </div>

            <NavItem id="nav-finance-invoices" page="finance" label="Vendor Invoices" icon={Receipt} iconColor="text-emerald-700" badge={vendorInvoicesCount || null} badgeClass="bg-emerald-50 text-emerald-800" active={isNavActive('finance')} onClick={handleNavClick} />
            <NavItem id="nav-finance-credit-cards" page="financeCreditCards" label="Credit Card Bills" icon={CreditCard} iconColor="text-purple-700" badge={creditCardBillsCount || null} badgeClass="bg-purple-50 text-purple-800" active={isNavActive('financeCreditCards')} onClick={handleNavClick} />
            <NavItem id="nav-finance-delivery-notes" page="financeDeliveryNotes" label="Delivery Notes" icon={Truck} iconColor="text-blue-700" badge={deliveryNotesCount || null} badgeClass="bg-blue-50 text-blue-800" active={isNavActive('financeDeliveryNotes')} onClick={handleNavClick} />
            <NavItem id="nav-finance-approvals" page="financeApprovals" label="Finance Approvals" icon={Scale} iconColor="text-teal-700" badge={financeApprovalsCount || null} badgeClass="bg-amber-100 text-amber-800 font-bold" active={isNavActive('financeApprovals')} onClick={handleNavClick} />
          </div>

          {/* 6. Compliance & Quality Assurance */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Compliance &amp; Quality Assurance
            </div>

            <NavItem id="nav-compliance" page="compliance" label="SD-Compliance Tracker" icon={ShieldCheck} iconColor="text-emerald-700" badge={unread('compliance', scopedCompliance) || null} badgeClass="bg-emerald-50 text-emerald-800" active={isNavActive('compliance')} onClick={handleNavClick} />
            <NavItem id="nav-document-builder" page="documentBuilder" label="HO Report Generator" icon={FilePlus} iconColor="text-[#0d9488]" active={isNavActive('documentBuilder')} onClick={handleNavClick} />
            <NavItem id="nav-reports" page="reports" label="Reports & SharePoint" icon={CloudUpload} iconColor="text-[#0d9488]" active={isNavActive('reports')} onClick={handleNavClick} />
          </div>

          {/* 7. Requests & Community */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Requests &amp; Community
            </div>

            <NavItem id="nav-vcs" page="vcsDirectory" label="SD VCS Directory" icon={HandHeart} iconColor="text-teal-700" badge={unread('vcsDirectory', scopedVcsAgencies) || null} badgeClass="bg-teal-50 text-teal-800" active={isNavActive('vcsDirectory')} onClick={handleNavClick} />
            <NavItem id="nav-requests" page="requests" label="Requests & Approvals" icon={MessageSquareQuote} iconColor="text-blue-600" badge={unread('requests', scopedChangeRequests, r => r.status === 'Pending') || null} badgeClass="bg-amber-100 text-amber-800 font-bold" active={isNavActive('requests')} onClick={handleNavClick} />
          </div>

          {/* 8. Security & Audit (open to every role by default; restricted per user in Page Access Management) */}
          <div className="space-y-1 not-has-[button]:hidden">
            <div className="px-2 text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
              Security &amp; Audit
            </div>

            <NavItem id="nav-audit" page="audit" label="Audit Security Trail" icon={Fingerprint} iconColor="text-amber-700" active={isNavActive('audit')} onClick={handleNavClick} />
          </div>

          {/* Section: Admin & Governance (Super Admin only) */}
          {currentUserRole === 'Super Admin' && (
            <div className="space-y-1 pt-2 border-t border-[#ecebe8] not-has-[button]:hidden">
              <div className="px-2 flex items-center justify-between text-[10px] font-semibold text-[#8c8c8c] uppercase tracking-wider">
                <span>Admin & Governance</span>
              </div>

              {canAccessPropertiesPage() && (
                <NavItem id="nav-properties" page="properties" label="Properties Directory" icon={Landmark} iconColor="text-[#0d9488]" badge={properties.length || null} badgeClass="bg-[#eef3f7] text-[#0f766e]" active={isNavActive('properties')} onClick={handleNavClick} />
              )}
              {canAccessUsersPage() && (
                <NavItem id="nav-users" page="users" label="Staff & User Accounts" icon={UsersRound} iconColor="text-teal-700" badge={users.length || null} badgeClass="bg-teal-50 text-teal-800" active={isNavActive('users')} onClick={handleNavClick} />
              )}
              {canManageRoles() && (
                <NavItem id="nav-roles" page="roles" label="Roles & RBAC Matrix" icon={KeyRound} iconColor="text-purple-700" active={isNavActive('roles')} onClick={handleNavClick} />
              )}
              {currentUserRole === 'Super Admin' && (
                <NavItem id="nav-page-access" page="pageAccess" label="Page Access Management" icon={KeyRound} iconColor="text-teal-700" active={isNavActive('pageAccess')} onClick={handleNavClick} />
              )}
              {canManageRoles() && (
                <NavItem id="nav-setup-options" page="setupOptions" label="Field Options & Setup" icon={ListFilter} iconColor="text-blue-600" active={isNavActive('setupOptions')} onClick={handleNavClick} />
              )}
              {canManageSettings() && (
                <NavItem id="nav-settings" page="settings" label="System Preferences" icon={SlidersHorizontal} iconColor="text-slate-700" active={isNavActive('settings')} onClick={handleNavClick} />
              )}
              {canManageSettings() && (
                <NavItem id="nav-notifications" page="notifications" label="Email Notifications" icon={BellRing} iconColor="text-[#0d9488]" badge={notificationRules.filter(r => r.enabled).length || null} badgeClass="bg-teal-50 text-teal-800" active={isNavActive('notifications')} onClick={handleNavClick} />
              )}
              {currentUserRole === 'Super Admin' && (
                <NavItem id="nav-page-maintenance" page="pageMaintenance" label="Page Maintenance" icon={Wrench} iconColor="text-amber-600" active={isNavActive('pageMaintenance')} onClick={handleNavClick} />
              )}
            </div>
          )}

        </nav>
      </aside>
    </>
  );
};
