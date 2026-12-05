import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardProvider } from './context/DashboardContext';
import { AlertsPage } from './pages/AlertsPage';
import { DashboardPage } from './pages/DashboardPage';
import { KPICategoriesPage } from './pages/KPICategoriesPage';
import { KPICategoryPage } from './pages/KPICategoryPage';
import { KPIDetailPage } from './pages/KPIDetailPage';
import { LoginPage } from './pages/LoginPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ProjectListByStatusPage } from './pages/ProjectListByStatusPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ReportsPage } from './pages/ReportsPage';
import { EmployeePortalPage } from './pages/roles/EmployeePortalPage';
import { HRPortalPage } from './pages/roles/HRPortalPage';
import { ManagerPortalPage } from './pages/roles/ManagerPortalPage';
import { TeamLeadPortalPage } from './pages/roles/TeamLeadPortalPage';
import { TasksPage } from './pages/TasksPage';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <DashboardProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/kpi-categories" element={<KPICategoriesPage />} />
              <Route path="/categories/:categoryId" element={<KPICategoryPage />} />
              <Route path="/kpi/:kpiId" element={<KPIDetailPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/all" element={<ProjectListByStatusPage view="all" />} />
              <Route path="/projects/active" element={<ProjectListByStatusPage view="active" />} />
              <Route path="/projects/completed" element={<ProjectListByStatusPage view="completed" />} />
              <Route path="/projects/delayed" element={<ProjectListByStatusPage view="delayed" />} />
              <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/milestones" element={<KPICategoryPage forcedCategoryId="time-schedule" />} />
              <Route path="/resources" element={<KPICategoryPage forcedCategoryId="team-productivity" />} />
              <Route path="/time-tracking" element={<TasksPage />} />
              <Route path="/budgets" element={<KPICategoryPage forcedCategoryId="cost-budget" />} />
              <Route path="/risks" element={<KPICategoryPage forcedCategoryId="quality" />} />
              <Route path="/kpi-overview" element={<KPICategoryPage forcedCategoryId="customer-business" />} />
              <Route path="/users" element={<ManagerPortalPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/audit-logs" element={<AlertsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<ReportsPage />} />
              <Route path="/role/manager" element={<ManagerPortalPage />} />
              <Route path="/role/hr" element={<HRPortalPage />} />
              <Route path="/role/team-lead" element={<TeamLeadPortalPage />} />
              <Route path="/role/employee" element={<EmployeePortalPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </DashboardProvider>
  );
}

export default App;
