import React, { Suspense, useEffect, useRef } from 'react';
import { Route, Routes, useLocation, useNavigationType, Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import AuroraBackground from './components/AuroraBackground';
import EmptyState from './components/ui/EmptyState';
import ErrorBoundary from './components/ErrorBoundary';
import AdminRoute from './components/AdminRoute';
import AdminLayout from './pages/admin/AdminLayout';
import { PageLoader } from './components/ui/Skeleton';
import PointerGlow from './components/PointerGlow';

const Landing = React.lazy(() => import('./pages/Landing'));
const Login = React.lazy(() => import('./pages/Login'));
const Register = React.lazy(() => import('./pages/Register'));
const ForgotPassword = React.lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = React.lazy(() => import('./pages/ResetPassword'));
const ParticleWave = React.lazy(() => import('./components/ParticleWave'));
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Repositories = React.lazy(() => import('./pages/Repositories'));
const NewRepository = React.lazy(() => import('./pages/NewRepository'));
const RepositoryLayout = React.lazy(() => import('./pages/RepositoryLayout'));
const RepositoryOverview = React.lazy(() => import('./pages/repository/Overview'));
const CodeExplorer = React.lazy(() => import('./pages/repository/CodeExplorer'));
const Chat = React.lazy(() => import('./pages/repository/Chat'));
const Architecture = React.lazy(() => import('./pages/repository/Architecture'));
const Relationships = React.lazy(() => import('./pages/repository/Relationships'));
const Tests = React.lazy(() => import('./pages/repository/Tests'));
const Conversations = React.lazy(() => import('./pages/Conversations'));
const Settings = React.lazy(() => import('./pages/Settings'));
const ActivityPage = React.lazy(() => import('./pages/Activity'));
const GitHub = React.lazy(() => import('./pages/GitHub'));
const WorkspaceAnalytics = React.lazy(() => import('./pages/WorkspaceAnalytics'));
const Profile = React.lazy(() => import('./pages/Profile'));

const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers = React.lazy(() => import('./pages/admin/AdminUsers'));
const AdminProjects = React.lazy(() => import('./pages/admin/AdminProjects'));
const AdminAnalysis = React.lazy(() => import('./pages/admin/AdminAnalysis'));
const AdminAnalytics = React.lazy(() => import('./pages/admin/AdminAnalytics'));
const AdminActivity = React.lazy(() => import('./pages/admin/AdminActivity'));
const AdminDesign = React.lazy(() => import('./pages/admin/AdminDesign'));
const AdminSettings = React.lazy(() => import('./pages/admin/AdminSettings'));

const SCROLL_STORE_KEY = 'cm_scroll_positions';

function readScrollStore() {
  try {
    return JSON.parse(sessionStorage.getItem(SCROLL_STORE_KEY) || '{}');
  } catch {
    return {};
  }
}

function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousKey = useRef(location.key);

  useEffect(() => {
    const content = document.querySelector('.app-content');
    const store = readScrollStore();

    if (navigationType === 'POP') {
      const saved = store[location.key];
      if (content && typeof saved === 'number') {
        content.scrollTop = saved;
      } else {
        if (content) content.scrollTop = 0;
        window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
      }
    } else {
      const previousScroll = content ? content.scrollTop : window.scrollY;
      store[previousKey.current] = previousScroll;
      try {
        sessionStorage.setItem(SCROLL_STORE_KEY, JSON.stringify(store));
      } catch {
        // Storage may be unavailable; scroll reset still applies.
      }
      if (content) content.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    }

    previousKey.current = location.key;
  }, [location.key, location.pathname, navigationType]);

  return null;
}

function NotFound() {
  return (
    <div className="not-found">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you were looking for does not exist or has moved."
        action={
          <Link to="/dashboard" className="btn btn-primary btn-sm">
            Back to dashboard
          </Link>
        }
      />
    </div>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const showGlobalWave = pathname === '/';

  useEffect(() => {
    const root = document.documentElement;
    const updateMotion = () => {
      root.dataset.motion = document.visibilityState === 'hidden' ? 'paused' : 'running';
    };

    updateMotion();
    document.addEventListener('visibilitychange', updateMotion);
    return () => {
      document.removeEventListener('visibilitychange', updateMotion);
      delete root.dataset.motion;
    };
  }, []);

  return (
    <>
      <AuroraBackground />
      {showGlobalWave ? (
        <Suspense fallback={null}>
          <ParticleWave className="particle-wave--global" />
        </Suspense>
      ) : null}
      <PointerGlow />
      <ScrollToTop />
      <ErrorBoundary>
        <Suspense fallback={<PageLoader label="Loading page" />}>
          <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/repositories" element={<Repositories />} />
                <Route path="/repositories/new" element={<NewRepository />} />
                <Route path="/conversations" element={<Conversations />} />
                <Route path="/activity" element={<ActivityPage />} />
                <Route path="/github" element={<GitHub />} />
                <Route path="/analytics" element={<WorkspaceAnalytics />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />

                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminLayout />
                    </AdminRoute>
                  }
                >
                  <Route index element={<AdminDashboard />} />
                  <Route path="users" element={<AdminUsers />} />
                  <Route path="projects" element={<AdminProjects />} />
                  <Route path="analysis" element={<AdminAnalysis />} />
                  <Route path="analytics" element={<AdminAnalytics />} />
                  <Route path="activity" element={<AdminActivity />} />
                  <Route path="design" element={<AdminDesign />} />
                  <Route path="settings" element={<AdminSettings />} />
                </Route>

                <Route path="/repositories/:id" element={<RepositoryLayout />}>
                  <Route index element={<RepositoryOverview />} />
                  <Route path="code" element={<CodeExplorer />} />
                  <Route path="chat" element={<Chat />} />
                  <Route path="architecture" element={<Architecture />} />
                  <Route path="relationships" element={<Relationships />} />
                  <Route path="tests" element={<Tests />} />
                </Route>
              </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
