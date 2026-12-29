import React, { Suspense, lazy } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  type Location,
} from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { PreferencesProvider, usePreferences } from './contexts/PreferencesContext';
import { FeedbackProvider } from './contexts/FeedbackContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LoadingScreen } from './components/LoadingScreen';
import { GlassPopup } from './components/GlassPopup';
import { NAV_ITEMS } from './utils/navigation';

// Route-level code splitting for lean initial bundle size
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ModulePlaceholderPage = lazy(() => import('./pages/ModulePlaceholderPage').then((m) => ({ default: m.ModulePlaceholderPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const ArtistsPage = lazy(() => import('./pages/ArtistsPage').then((m) => ({ default: m.ArtistsPage })));
const ArtistFormPage = lazy(() => import('./pages/ArtistFormPage').then((m) => ({ default: m.ArtistFormPage })));
const ArtistProfilePage = lazy(() => import('./pages/ArtistProfilePage').then((m) => ({ default: m.ArtistProfilePage })));
const GenresPage = lazy(() => import('./pages/GenresPage').then((m) => ({ default: m.GenresPage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const ProjectFormPage = lazy(() => import('./pages/ProjectFormPage').then((m) => ({ default: m.ProjectFormPage })));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })));
const DailyQueuePage = lazy(() => import('./pages/DailyQueuePage').then((m) => ({ default: m.DailyQueuePage })));
const AppointmentFormPage = lazy(() => import('./pages/AppointmentFormPage').then((m) => ({ default: m.AppointmentFormPage })));
const AppointmentDetailPage = lazy(() => import('./pages/AppointmentDetailPage').then((m) => ({ default: m.AppointmentDetailPage })));
const UnscheduledProjectsPage = lazy(() => import('./pages/UnscheduledProjectsPage').then((m) => ({ default: m.UnscheduledProjectsPage })));
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const FinancialReportsPage = lazy(() => import('./pages/FinancialReportsPage').then((m) => ({ default: m.FinancialReportsPage })));
const BackupsPage = lazy(() => import('./pages/BackupsPage').then((m) => ({ default: m.BackupsPage })));
const ActivityLogsPage = lazy(() => import('./pages/ActivityLogsPage').then((m) => ({ default: m.ActivityLogsPage })));
const SystemHealthPage = lazy(() => import('./pages/SystemHealthPage').then((m) => ({ default: m.SystemHealthPage })));
const SecurityDashboardPage = lazy(() => import('./pages/SecurityDashboardPage').then((m) => ({ default: m.SecurityDashboardPage })));
const AboutUsPage = lazy(() => import('./pages/AboutUsPage').then((m) => ({ default: m.AboutUsPage })));

const LIVE_IDS = new Set([
  'dashboard',
  'register-artist',
  'artists',
  'music-projects',
  'music-genres',
  'recording-queue',
  'calendar',
  'notifications',
  'settings',
  'payments',
  'expenses',
  'financial-reports',
  'about',
]);

/** Single reusable About Us route: integrates inside DashboardLayout when signed in,
 *  and renders full-screen standalone when opened directly while signed out. */
const AboutUsRoute: React.FC = () => {
  const { isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) {
    return <LoadingScreen message="Loading MaM App Studio..." />;
  }
  if (isAuthenticated) {
    return (
      <DashboardLayout>
        <AboutUsPage />
      </DashboardLayout>
    );
  }
  return <AboutUsPage standalone />;
};
const placeholderModules = NAV_ITEMS.filter((item) => !LIVE_IDS.has(item.id));

function resolvePopupMeta(pathname: string, t: (k: string, fb?: string) => string) {
  if (pathname === '/artists/new') return { title: t('nav.register-artist'), size: 'xl' as const, accent: 'emerald' as const };
  if (pathname.startsWith('/artists/') && pathname.endsWith('/edit')) return { title: t('common.edit'), size: 'xl' as const, accent: 'purple' as const };
  if (pathname.startsWith('/artists/')) return { title: t('nav.artists'), size: '2xl' as const, accent: 'brand' as const };
  if (pathname === '/appointments/new') return { title: t('workflow.scheduleNew'), size: 'xl' as const, accent: 'emerald' as const };
  if (pathname.startsWith('/appointments/') && pathname.endsWith('/edit')) return { title: t('workflow.reschedule'), size: 'xl' as const, accent: 'purple' as const };
  if (pathname.startsWith('/appointments/')) return { title: t('nav.appointments'), size: 'xl' as const, accent: 'emerald' as const };
  if (pathname === '/projects/new') return { title: t('nav.create-project'), size: 'xl' as const, accent: 'emerald' as const };
  if (pathname.startsWith('/projects/')) return { title: t('nav.music-projects'), size: '2xl' as const, accent: 'brand' as const };
  if (pathname === '/payments') return { title: t('nav.payments'), size: '2xl' as const, accent: 'emerald' as const };
  if (pathname === '/expenses') return { title: t('payments.expensesNav'), size: '2xl' as const, accent: 'brand' as const };
  if (pathname === '/financial-reports') return { title: t('payments.reportsNav'), size: '2xl' as const, accent: 'emerald' as const };
  if (pathname === '/music-genres') return { title: t('nav.music-genres'), size: 'xl' as const, accent: 'purple' as const };
  if (pathname === '/music-projects') return { title: t('nav.music-projects'), size: '2xl' as const, accent: 'brand' as const };
  if (pathname === '/notifications') return { title: t('nav.notifications'), size: 'xl' as const, accent: 'emerald' as const };
  if (pathname === '/workflow/unscheduled') return { title: t('nav.unscheduled'), size: '2xl' as const, accent: 'purple' as const };
  if (pathname === '/system/backups') return { title: t('backups.title'), size: 'xl' as const, accent: 'purple' as const };
  if (pathname === '/system/activity-logs') return { title: t('logs.title'), size: '2xl' as const, accent: 'brand' as const };
  if (pathname === '/system/health') return { title: t('health.title'), size: 'xl' as const, accent: 'emerald' as const };
  if (pathname === '/system/security') return { title: t('security.title'), size: 'xl' as const, accent: 'brand' as const };
  if (pathname === '/profile') return { title: t('nav.admin-profile'), size: 'xl' as const, accent: 'brand' as const };
  return { title: 'Adi Music Studio', size: 'xl' as const, accent: 'brand' as const };
}

const AppRoutes: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = usePreferences();

  const state = location.state as { backgroundLocation?: Location } | null;
  const backgroundLocation = state?.backgroundLocation;

  const closePopup = () => {
    if (backgroundLocation) {
      navigate(
        `${backgroundLocation.pathname}${backgroundLocation.search || ''}${backgroundLocation.hash || ''}`,
        { replace: true }
      );
    } else {
      navigate(-1);
    }
  };

  const popupMeta = resolvePopupMeta(location.pathname, t);

  return (
    <Suspense fallback={<LoadingScreen message="Loading studio module..." />}>
      {/* Primary page routes (stays mounted underneath when a GlassPopup is open!) */}
      <Routes location={backgroundLocation || location}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/about" element={<AboutUsRoute />} />

        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          {/* Artist / Client Management */}
          <Route path="/artists" element={<ArtistsPage />} />
          <Route path="/artists/new" element={<ArtistFormPage />} />
          <Route path="/artists/:id" element={<ArtistProfilePage />} />
          <Route path="/artists/:id/edit" element={<ArtistFormPage />} />

          {/* Music Genres, Single & Album Projects */}
          <Route path="/music-genres" element={<GenresPage />} />
          <Route path="/music-projects" element={<ProjectsPage />} />
          <Route path="/projects/new" element={<ProjectFormPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/projects/:id/edit" element={<ProjectFormPage />} />

          {/* Daily Recording Queue, Workflow & Appointments */}
          <Route path="/recording-queue" element={<DailyQueuePage />} />
          <Route path="/workflow/unscheduled" element={<UnscheduledProjectsPage />} />
          <Route path="/appointments/new" element={<AppointmentFormPage />} />
          <Route path="/appointments/:id" element={<AppointmentDetailPage />} />
          <Route path="/appointments/:id/edit" element={<AppointmentFormPage />} />

          {/* Dual Calendar & Settings */}
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/settings" element={<SettingsPage />} />

          {/* Notifications */}
          <Route path="/notifications" element={<NotificationsPage />} />

          {/* Payments, Expenses & Financial Reports */}
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/financial-reports" element={<FinancialReportsPage />} />

          {/* System Backup/Restore, Audit Logs, Health & Single-Admin Security */}
          <Route path="/system/backups" element={<BackupsPage />} />
          <Route path="/system/activity-logs" element={<ActivityLogsPage />} />
          <Route path="/system/health" element={<SystemHealthPage />} />
          <Route path="/system/security" element={<SecurityDashboardPage />} />

          {placeholderModules.map((module) => (
            <Route
              key={module.id}
              path={module.path}
              element={<ModulePlaceholderPage module={module} />}
            />
          ))}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Transparent Musical Glassmorphism Popup Window for Sub-Page Routes */}
      {backgroundLocation && (
        <GlassPopup
          open
          onClose={closePopup}
          title={popupMeta.title}
          size={popupMeta.size}
          accent={popupMeta.accent}
          icon={<Sparkles className="h-4 w-4 text-rose-300" />}
          closeLabel={t('common.cancel')}
        >
          <Suspense
            fallback={
              <div className="py-16 text-center text-sm text-zinc-400">
                {t('common.loading')}
              </div>
            }
          >
            <Routes>
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/artists/new" element={<ArtistFormPage />} />
              <Route path="/artists/:id" element={<ArtistProfilePage />} />
              <Route path="/artists/:id/edit" element={<ArtistFormPage />} />
              <Route path="/music-genres" element={<GenresPage />} />
              <Route path="/music-projects" element={<ProjectsPage />} />
              <Route path="/projects/new" element={<ProjectFormPage />} />
              <Route path="/projects/:id" element={<ProjectDetailPage />} />
              <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
              <Route path="/workflow/unscheduled" element={<UnscheduledProjectsPage />} />
              <Route path="/appointments/new" element={<AppointmentFormPage />} />
              <Route path="/appointments/:id" element={<AppointmentDetailPage />} />
              <Route path="/appointments/:id/edit" element={<AppointmentFormPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/financial-reports" element={<FinancialReportsPage />} />
              <Route path="/system/backups" element={<BackupsPage />} />
              <Route path="/system/activity-logs" element={<ActivityLogsPage />} />
              <Route path="/system/health" element={<SystemHealthPage />} />
              <Route path="/system/security" element={<SecurityDashboardPage />} />
            </Routes>
          </Suspense>
        </GlassPopup>
      )}
    </Suspense>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <FeedbackProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </FeedbackProvider>
      </PreferencesProvider>
    </AuthProvider>
  );
};

export default App;
