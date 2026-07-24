import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HomeRedirect, RequireAuth } from './components/RequireAuth';
import { ToastHost } from './components/ui/ToastHost';
import GcLayout from './layouts/GcLayout';
import SubLayout from './layouts/SubLayout';
import GcLoginPage from './pages/GcLoginPage';
import SubLoginPage from './pages/SubLoginPage';
import ProjectsPage from './pages/ProjectsPage';
import SubPortalPage from './pages/SubPortalPage';
import GcSubEditPage from './pages/GcSubEditPage';
import WorkflowsPage from './pages/WorkflowsPage';
import WorkflowNewPage from './pages/WorkflowNewPage';
import WorkflowDetailPage from './pages/WorkflowDetailPage';

function LoginGate({ children }) {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated) {
    return <Navigate to={user?.role === 'sub' ? '/sub' : '/projects'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ToastHost />
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          <Route
            path="/login"
            element={
              <LoginGate>
                <GcLoginPage />
              </LoginGate>
            }
          />
          <Route
            path="/sub/login"
            element={
              <LoginGate>
                <SubLoginPage />
              </LoginGate>
            }
          />

          <Route element={<RequireAuth role="gc" />}>
            <Route element={<GcLayout />}>
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/:id" element={<ProjectsPage />} />
              <Route
                path="/projects/:projectId/subcontractors/:subId/edit"
                element={<GcSubEditPage />}
              />
              <Route path="/workflows" element={<WorkflowsPage />} />
              <Route path="/workflows/new" element={<WorkflowNewPage />} />
              <Route path="/workflows/:id" element={<WorkflowDetailPage />} />
            </Route>
          </Route>

          <Route element={<RequireAuth role="sub" />}>
            <Route element={<SubLayout />}>
              <Route path="/sub" element={<SubPortalPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
