import React, { Suspense, useEffect } from 'react';
import { Route, Routes, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Compass } from 'lucide-react';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Repositories from './pages/Repositories';
import NewRepository from './pages/NewRepository';
import RepositoryLayout from './pages/RepositoryLayout';
import RepositoryOverview from './pages/repository/Overview';
import CodeExplorer from './pages/repository/CodeExplorer';
import Chat from './pages/repository/Chat';
import Architecture from './pages/repository/Architecture';
import Relationships from './pages/repository/Relationships';
import Tests from './pages/repository/Tests';
import Conversations from './pages/Conversations';
import Settings from './pages/Settings';
import ActivityPage from './pages/Activity';
import GitHub from './pages/GitHub';
import WorkspaceAnalytics from './pages/WorkspaceAnalytics';
import Profile from './pages/Profile';
import AuroraBackground from './components/AuroraBackground';
import ParticleWave from './components/ParticleWave';
import { pageVariants } from './components/ui/motion';
import EmptyState from './components/ui/EmptyState';
import ErrorBoundary from './components/ErrorBoundary';
import AdminRoute from './components/AdminRoute';
import AdminLayout from './pages/admin/AdminLayout';
import { PageLoader } from './components/ui/Skeleton';

const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsers = React.lazy(() => import('./pages/admin/AdminUsers'));
const AdminProjects = React.lazy(() => import('./pages/admin/AdminProjects'));
const AdminAnalysis = React.lazy(() => import('./pages/admin/AdminAnalysis'));
const AdminAnalytics = React.lazy(() => import('./pages/admin/AdminAnalytics'));
const AdminActivity = React.lazy(() => import('./pages/admin/AdminActivity'));
const AdminDesign = React.lazy(() => import('./pages/admin/AdminDesign'));
const AdminSettings = React.lazy(() => import('./pages/admin/AdminSettings'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    const content = document.querySelector('.app-content');
    if (content) content.scrollTop = 0;
  }, [pathname]);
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
  const reduceMotion = useReducedMotion();

  return (
    <>
      <AuroraBackground />
      <ParticleWave className="particle-wave--global" />
      <ScrollToTop />
      <ErrorBoundary>
        <Suspense fallback={<PageLoader label="Loading page" />}>
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              className="route-view"
              variants={reduceMotion ? undefined : pageVariants}
              initial={reduceMotion ? false : 'hidden'}
              animate={reduceMotion ? false : 'show'}
              exit={reduceMotion ? false : 'exit'}
            >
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
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
