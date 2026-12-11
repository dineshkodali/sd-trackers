/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { ConfirmationModal } from './components/common/ConfirmationModal';
import { OperationsDashboardView } from './components/operations/OperationsDashboardView';
import { ReferralsView } from './components/referrals/ReferralsView';
import { VulnerableView } from './components/vulnerable/VulnerableView';
import { ChallengingView } from './components/challenging/ChallengingView';
import { LaundryView } from './components/laundry/LaundryView';
import { FoodView } from './components/food/FoodView';
import { HostWithRegisters } from './components/siteRegisters/SiteRegistersPanel';
import { EscalationsView } from './components/escalations/EscalationsView';
import { DocumentsView } from './components/documents/DocumentsView';
import { ReportsView } from './components/reports/ReportsView';
import { AuditView } from './components/audit/AuditView';
import { RolesView } from './components/roles/RolesView';
import { PageAccessView } from './components/roles/PageAccessView';
import { SettingsView } from './components/settings/SettingsView';
import { PropertiesView } from './components/properties/PropertiesView';
import { UsersView } from './components/users/UsersView';
import { MaintenanceTrackerView } from './components/maintenance/MaintenanceTrackerView';
import { SPCDTrackerView } from './components/spcd/SPCDTrackerView';
import { PublicTransportTrackerView } from './components/transport/PublicTransportTrackerView';
import { SDComplianceTrackerView } from './components/compliance/SDComplianceTrackerView';
import { IRTrackerView } from './components/ir/IRTrackerView';
import { FoodWastageView } from './components/food/FoodWastageView';
import { LiveDailyRegistersView } from './components/registers/LiveDailyRegistersView';
import { GPAppointmentsView } from './components/gp/GPAppointmentsView';
import { PEEPTrackerView } from './components/peep/PEEPTrackerView';
import { SUAttendanceTrackerView } from './components/attendance/SUAttendanceTrackerView';
import { RFAWelfareChecksView } from './components/welfare/RFAWelfareChecksView';
import { DispersalSheetView } from './components/dispersal/DispersalSheetView';
import { BookletCollectionView } from './components/booklets/BookletCollectionView';
import { SDVCSDirectoryView } from './components/vcs/SDVCSDirectoryView';
import { RequestsApprovalsView } from './components/requests/RequestsApprovalsView';
import { FieldOptionsSetupView } from './components/setup/FieldOptionsSetupView';
import { NotificationsManagementView } from './components/notifications/NotificationsManagementView';
import { LoginView } from './components/auth/LoginView';
import { ResetPasswordView } from './components/auth/ResetPasswordView';
import { QuickJumpModal } from './components/common/QuickJumpModal';
import { AuthenticationBlockedView } from './components/auth/AuthenticationBlockedView';
import { DiagnosticInspectorModal } from './components/auth/DiagnosticInspectorModal';
import { DocumentPreviewHost } from './components/common/DocumentPreviewHost';
import { LiveDataBanner } from './components/common/LiveDataBanner';
import { AccessDeniedView } from './components/common/AccessDeniedView';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { VendorInvoicesView } from './components/finance/VendorInvoicesView';
import { CreditCardBillsView } from './components/finance/CreditCardBillsView';
import { DeliveryNotesView } from './components/finance/DeliveryNotesView';
import { FinanceApprovalsView } from './components/finance/FinanceApprovalsView';
import { DocumentBuilderView } from './components/documentBuilder/DocumentBuilderView';
import { WelfareChecksView } from './components/welfare/WelfareChecksView';
import { FoodSurveysView } from './components/food/FoodSurveysView';
import { RoomChecksView } from './components/room/RoomChecksView';
import { ServiceUsersView } from './components/serviceUsers/ServiceUsersView';
import { PropertyManagementView } from './components/propertyManagement/PropertyManagementView';
import { MHComplaintWelfareChecksView } from './components/welfare/MHComplaintWelfareChecksView';
import { HousekeepingView } from './components/housekeeping/HousekeepingView';
import { FoodConsumptionView } from './components/food/FoodConsumptionView';
import { PageMaintenanceView } from './components/common/PageMaintenanceView';
import { SuperAdminMaintenanceBanner } from './components/common/SuperAdminMaintenanceBanner';
import { getPageTitle, APP_PAGES_REGISTRY } from './config/pageRegistry';
import { PageMaintenanceManagerView } from './components/maintenance/PageMaintenanceManagerView';


function AppLayout() {
  const { 
    activePage, 
    setActivePage,
    isAuthenticated, 
    isAuthChecking, 
    authBlockedState, 
    clearAuthBlockedState, 
    diagnosticModalOpen, 
    setDiagnosticModalOpen,
    canManageSettings,
    canManageRoles,
    canAccessPage,
    pagePermsReady,
    canManageUsers,
    canManageProperties,
    canAccessUsersPage,
    canAccessPropertiesPage,
    currentUserRole,
    rolePermissions,
    isPageUnderMaintenance,
    setPageMaintenanceMode,
    settings,
    isPasswordRecoveryMode,
    setIsPasswordRecoveryMode
  } = useApp();
  const [isQuickJumpOpen, setIsQuickJumpOpen] = useState(false);

  const checkIsResetOrRecovery = () => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
    const hash = window.location.hash || '';
    const search = window.location.search || '';

    if (pathname === '/reset-password' || pathname === '/forgot-password') return true;
    if (hash.startsWith('#reset-password') || hash.startsWith('#forgot-password')) return true;
    if (hash.includes('type=recovery') || search.includes('type=recovery')) return true;
    if (hash.includes('token_hash') || search.includes('token_hash')) return true;
    if (search.includes('code=') || hash.includes('code=')) return true;
    if (hash.includes('otp_expired') || search.includes('otp_expired')) return true;
    if (hash.includes('expired') || search.includes('expired')) return true;

    return false;
  };

  const [isResetPasswordRoute, setIsResetPasswordRoute] = useState(checkIsResetOrRecovery);

  useEffect(() => {
    const checkRoute = () => {
      setIsResetPasswordRoute(checkIsResetOrRecovery());
    };
    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    return () => {
      window.removeEventListener('popstate', checkRoute);
      window.removeEventListener('hashchange', checkRoute);
    };
  }, []);

  useEffect(() => {
    const handleOpenQuickJump = () => setIsQuickJumpOpen(true);
    window.addEventListener('open-quick-jump', handleOpenQuickJump as EventListener);

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickJumpOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('open-quick-jump', handleOpenQuickJump as EventListener);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Page Access Management: if the current page is not permitted (stale stored page, refresh, deep link),
  // move to the first page this user may open instead of showing a blocked screen.
  useEffect(() => {
    if (!isAuthenticated || !pagePermsReady || activePage === 'pageAccess' || canAccessPage(activePage)) return;
    const firstAllowed = APP_PAGES_REGISTRY.find(p => canAccessPage(p.id));
    if (firstAllowed) setActivePage(firstAllowed.id);
  }, [isAuthenticated, pagePermsReady, activePage, canAccessPage, setActivePage]);

  if (isAuthChecking) {
    return (
      <div className="h-screen w-screen bg-[#f3f2f1] flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#0d9488]"></div>
        <p className="text-xs font-semibold text-[#323130] tracking-wider uppercase">Verifying Secure Session & Profile...</p>
      </div>
    );
  }

  // Clear UI state for users if authentication is blocked due to missing permissions or session invalidation
  if (authBlockedState) {
    return (
      <>
        <AuthenticationBlockedView
          blockedInfo={authBlockedState}
          onReturnToLogin={() => clearAuthBlockedState()}
        />
        <DiagnosticInspectorModal
          isOpen={diagnosticModalOpen}
          onClose={() => setDiagnosticModalOpen(false)}
        />
      </>
    );
  }

  // CRITICAL RECOVERY & RESET ROUTE GUARD:
  // If the user is in recovery mode or on a reset/forgot password route,
  // NEVER show the Login page and NEVER show the Dashboard!
  if (isPasswordRecoveryMode || isResetPasswordRoute) {
    return (
      <>
        <ResetPasswordView onBackToLogin={() => {
          setIsPasswordRecoveryMode(false);
          setIsResetPasswordRoute(false);
          window.history.pushState(null, '', '/');
        }} />
        <DiagnosticInspectorModal
          isOpen={diagnosticModalOpen}
          onClose={() => setDiagnosticModalOpen(false)}
        />
      </>
    );
  }

  // Strict tokenized session gate: Users cannot access app without logging in
  if (!isAuthenticated) {
    return (
      <>
        <LoginView onNavigateToResetPassword={() => {
          window.history.pushState(null, '', '/reset-password');
          setIsResetPasswordRoute(true);
        }} />
        <DiagnosticInspectorModal
          isOpen={diagnosticModalOpen}
          onClose={() => setDiagnosticModalOpen(false)}
        />
      </>
    );
  }

  const renderActiveView = () => {
    // Page Maintenance Mode Gate:
    // If the active page is under maintenance and the user is NOT Super Admin,
    // block access and show the dedicated PageMaintenanceView.
    // Super Admins retain full bypass access to view and work on the page.
    if (activePage !== 'settings' && activePage !== 'pageMaintenance' && isPageUnderMaintenance(activePage) && currentUserRole !== 'Super Admin') {
      return (
        <PageMaintenanceView 
          pageName={getPageTitle(activePage)} 
          customMessage={settings.maintenanceMessage} 
        />
      );
    }

    if (!pagePermsReady) {
      return <div className="p-8 text-xs text-[#605e5c]">Loading your access…</div>;
    }
    // Page Access Management: a user restricted from this page cannot open it, even by URL / stored state.
    if (!canAccessPage(activePage)) {
      return <AccessDeniedView pageName={getPageTitle(activePage)} requiredRole="Page access granted by a Super Admin" />;
    }

    switch (activePage) {
      case 'pageAccess':
        return currentUserRole === 'Super Admin'
          ? <PageAccessView />
          : <AccessDeniedView pageName="Page Access Management" requiredRole="Super Admin" />;
      case 'dashboard':
      case 'operations':
        return <OperationsDashboardView />;
      case 'referrals':
        return <ReferralsView isArchive={false} />;
      case 'referralsArchive':
        return <ReferralsView isArchive={true} />;
      case 'vulnerable':
        return <VulnerableView isArchive={false} />;
      case 'vulnerableArchive':
        return <VulnerableView isArchive={true} />;
      case 'challenging':
        return <ChallengingView isArchive={false} />;
      case 'challengingArchive':
        return <ChallengingView isArchive={true} />;
      case 'suUsers':
        return <ServiceUsersView />;
      case 'propertyManagement':
        return <PropertyManagementView />;
      case 'welfareChecks':
        return <WelfareChecksView />;
      case 'foodSurveys':
        return <FoodSurveysView />;
      case 'roomChecks':
        return <RoomChecksView />;
      case 'rfaWelfare':
        return <RFAWelfareChecksView />;
      case 'mhComplaintWelfare':
        return <MHComplaintWelfareChecksView />;
      case 'gpAppointments':
        return <GPAppointmentsView />;
      case 'peepTracker':
        return <PEEPTrackerView />;
      case 'suAttendance':
        return <SUAttendanceTrackerView />;
      case 'maintenance':
        return <HostWithRegisters pageId="maintenance" pageTitle="Maintenance Tracker"><MaintenanceTrackerView /></HostWithRegisters>;
      case 'spcd':
        return <SPCDTrackerView />;
      case 'publicTransport':
        return <PublicTransportTrackerView />;
      case 'dispersal':
        return <DispersalSheetView />;
      case 'booklets':
        return <BookletCollectionView />;
      case 'compliance':
        return <HostWithRegisters pageId="compliance" pageTitle="SD-Compliance Tracker"><SDComplianceTrackerView /></HostWithRegisters>;
      case 'vcsDirectory':
        return <HostWithRegisters pageId="vcsDirectory" pageTitle="SD VCS Directory"><SDVCSDirectoryView /></HostWithRegisters>;
      case 'laundry':
        return <HostWithRegisters pageId="laundry" pageTitle="Commercial Laundry Support"><LaundryView /></HostWithRegisters>;
      case 'housekeeping':
        return <HousekeepingView />;
      case 'food':
        return <HostWithRegisters pageId="food" pageTitle="Hot Meals Tracker"><FoodView initialTab="vendor_buffet" /></HostWithRegisters>;
      case 'foodConsumption':
        return <FoodView initialTab="consumption" />;
      case 'foodWastage':
        return <FoodWastageView />;
      case 'dailyRegisters':
        return <LiveDailyRegistersView />;
      case 'escalations':
        return <EscalationsView />;
      case 'irTracker':
        return <IRTrackerView />;
      case 'finance':
        return <VendorInvoicesView />;
      case 'financeCreditCards':
        return <CreditCardBillsView />;
      case 'financeDeliveryNotes':
        return <HostWithRegisters pageId="financeDeliveryNotes" pageTitle="Delivery Notes"><DeliveryNotesView /></HostWithRegisters>;
      case 'financeApprovals':
        return <FinanceApprovalsView />;
      case 'documents':
        return <DocumentsView />;
      case 'documentBuilder':
        return <DocumentBuilderView />;
      case 'properties':
        return canAccessPropertiesPage()
          ? <PropertiesView />
          : <AccessDeniedView pageName="Properties Directory" requiredRole="Super Admin" />;
      case 'users':
        return canAccessUsersPage()
          ? <UsersView />
          : <AccessDeniedView pageName="Staff & User Accounts" requiredRole="Super Admin" />;
      case 'reports':
        // Open to every role by default; a Super Admin restricts it per user in Page Access Management.
        return <ReportsView />;
      case 'audit':
        return <AuditView />;
      case 'requests':
        return <RequestsApprovalsView />;
      case 'roles':
        return canManageRoles()
          ? <RolesView />
          : <AccessDeniedView pageName="Roles & Security Permissions" requiredRole="Super Admin" />;
      case 'setupOptions':
        return canManageRoles()
          ? <FieldOptionsSetupView />
          : <AccessDeniedView pageName="Field Options & Setup" requiredRole="Super Admin" />;
      case 'notifications':
        return canManageSettings()
          ? <NotificationsManagementView />
          : <AccessDeniedView pageName="Email Notifications Management" requiredRole="Super Admin" />;
      case 'pageMaintenance':
        return currentUserRole === 'Super Admin'
          ? <PageMaintenanceManagerView />
          : <AccessDeniedView pageName="Page Maintenance Mode" requiredRole="Super Admin" />;
      case 'settings':
        return canManageSettings()
          ? <SettingsView />
          : <AccessDeniedView pageName="System Settings & Preferences" requiredRole="Super Admin" />;
      default:
        return <OperationsDashboardView />;
    }
  };

  return (
    <div className="h-dvh bg-[#f3f2f1] text-[#242424] flex flex-col font-sans antialiased overflow-hidden">
      {/* Top Application Header - Sticky and fixed */}
      <Header />

      {/* Main Container with Sticky/Static Sidebar and Scrollable Content View */}
      <div className="flex flex-1 overflow-hidden relative min-h-0">
        {/* Navigation Sidebar - Static & pinned, will not move or scroll with main content */}
        <Sidebar />

        {/* Viewport Content Area - Dedicated scrolling container */}
        <main className={`flex-1 min-w-0 overflow-y-auto overflow-x-hidden h-full pb-20 lg:pb-0 ${
          activePage.startsWith('finance')
            ? 'p-2.5 sm:p-4 md:p-6 w-full max-w-none'
            : 'p-2.5 sm:p-4 md:p-6 lg:p-8 max-w-[1700px] mx-auto w-full'
        }`}>
          <LiveDataBanner />
          {activePage !== 'settings' && activePage !== 'pageMaintenance' && isPageUnderMaintenance(activePage) && currentUserRole === 'Super Admin' && (
            <SuperAdminMaintenanceBanner
              pageId={activePage}
              pageName={getPageTitle(activePage)}
              onTurnOff={() => setPageMaintenanceMode(activePage, false)}
            />
          )}
          <ErrorBoundary key={activePage} fallbackTitle={`Display Issue in ${activePage}`}>
            {renderActiveView()}
          </ErrorBoundary>
        </main>
      </div>

      {/* Fixed bottom navigation for phones and tablets */}
      <MobileBottomNav />

      {/* Global CRUD Confirmation Modal */}
      <ConfirmationModal />
      {/* Shows any uploaded document on the page instead of downloading it */}
      <DocumentPreviewHost />
      <QuickJumpModal isOpen={isQuickJumpOpen} onClose={() => setIsQuickJumpOpen(false)} />
      <DiagnosticInspectorModal isOpen={diagnosticModalOpen} onClose={() => setDiagnosticModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary fallbackTitle="Application Error">
      <AppProvider>
        <ErrorBoundary fallbackTitle="Application Layout Error">
          <AppLayout />
        </ErrorBoundary>
      </AppProvider>
    </ErrorBoundary>
  );
}
