import { Routes, Route, Navigate } from "react-router-dom";

import ProtectedRoute, { RequireRole } from "./components/ProtectedRoute";
import { useAuth } from "./auth/AuthContext";

import AppShell from "./layout/AppShell";

import Login from "./pages/Login";

import Dashboard from "./pages/Dashboard";
import PlatformDashboard from "./pages/PlatformDashboard";
import Subscriptions from "./pages/Subscriptions";
import AnnouncementsAdmin from "./pages/AnnouncementsAdmin";
import PastAnnouncements from "./pages/PastAnnouncements";

import Patients, { PatientForm, PatientDetail } from "./pages/Patients";

import Orders from "./pages/Orders";

import Results from "./pages/Results";

import Reports, { ReportDetail } from "./pages/Reports";

import Payments from "./pages/Payments";

import Dues from "./pages/Dues";

import Laboratories, {
  LaboratoryForm,
  LaboratoryDetail,
} from "./pages/Laboratories";

import Tests, { TestForm, TestDetail } from "./pages/Tests";

import Users, { UserForm, UserDetail } from "./pages/Users";
import LaboratorySettings from "./pages/LaboratorySettings";
import Support from "./pages/Support";
import SupportTickets, { SupportTicketView } from "./pages/SupportTickets";
import SupportInbox from "./pages/SupportInbox";
import SupportDeskTicketPage from "./pages/SupportDeskTicket";
import SupportTeam from "./pages/SupportTeam";
import RegisterLaboratory from "./pages/RegisterLaboratory";
import ChangePassword from "./pages/ChangePassword";
import VerifyReport from "./pages/VerifyReport";

// Support staff have no laboratory dashboard; their home is the support desk.
function Home() {
  const { user } = useAuth();
  if (user?.role === "SUPERADMIN") return <PlatformDashboard />;
  if (user?.role === "SUPPORT_STAFF") return <Navigate to="/support" replace />;
  // The dashboard shows revenue and the API allows LAB_ADMIN only; technicians start
  // on their work queue instead of an "not authorized" page.
  if (user?.role === "LAB_TECH") return <Navigate to="/orders" replace />;
  return <Dashboard />;
}

function SupportHome() {
  const { user } = useAuth();
  return user?.role === "SUPERADMIN" || user?.role === "SUPPORT_STAFF" ? (
    <SupportInbox />
  ) : (
    <Support />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/verify/:token" element={<VerifyReport />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/account/password" element={<ChangePassword />} />

          {/* Support desk: SUPERADMIN and SUPPORT_STAFF */}
          <Route
            element={<RequireRole roles={["SUPERADMIN", "SUPPORT_STAFF"]} />}
          >
            <Route
              path="/support/desk/:id"
              element={<SupportDeskTicketPage />}
            />
          </Route>

          <Route element={<RequireRole role="SUPERADMIN" />}>
            <Route path="/register-laboratory" element={<RegisterLaboratory />} />
            <Route path="/admin/subscriptions" element={<Subscriptions />} />
            <Route path="/admin/announcements" element={<AnnouncementsAdmin />} />
          </Route>

          <Route element={<RequireRole roles={["LAB_ADMIN", "LAB_TECH"]} />}>
            <Route path="/announcements/past" element={<PastAnnouncements />} />
          </Route>

          {/* Laboratory work: not available to support staff */}
          <Route
            element={
              <RequireRole roles={["SUPERADMIN", "LAB_ADMIN", "LAB_TECH"]} />
            }
          >
            <Route path="/patients" element={<Patients />} />
            <Route path="/patients/new" element={<PatientForm />} />
            <Route path="/patients/:id" element={<PatientDetail />} />
            <Route path="/patients/:id/edit" element={<PatientForm />} />

            <Route path="/orders" element={<Orders />} />

            <Route path="/results" element={<Results />} />

            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/:id" element={<ReportDetail />} />

            <Route path="/payments" element={<Payments />} />
          </Route>

          <Route
            element={
              <RequireRole
                roles={["SUPERADMIN", "SUPPORT_STAFF", "LAB_ADMIN", "LAB_TECH"]}
              />
            }
          >
            <Route path="/support" element={<SupportHome />} />
          </Route>

          {/* A laboratory's own tickets and the replies to them */}
          <Route element={<RequireRole roles={["LAB_ADMIN", "LAB_TECH"]} />}>
            <Route path="/support/tickets" element={<SupportTickets />} />
            <Route
              path="/support/tickets/:id"
              element={<SupportTicketView />}
            />
          </Route>

          {/* SUPERADMIN only routes */}
          <Route element={<RequireRole role="SUPERADMIN" />}>
            <Route path="/admin/laboratories" element={<Laboratories />} />
            <Route
              path="/admin/laboratories/new"
              element={<RegisterLaboratory />}
            />
            <Route
              path="/admin/laboratories/:id"
              element={<LaboratoryDetail />}
            />
            <Route
              path="/admin/laboratories/:id/edit"
              element={<LaboratoryForm />}
            />
            <Route path="/admin/support-team" element={<SupportTeam />} />
          </Route>

          {/* Admin routes accessible by SUPERADMIN and LAB_ADMIN */}
          {/* Dues are per laboratory, so only lab admins (server: /admin/dashboard/dues). */}
          <Route element={<RequireRole role="LAB_ADMIN" />}>
            <Route path="/payments/dues" element={<Dues />} />
          </Route>

          <Route element={<RequireRole roles={["SUPERADMIN", "LAB_ADMIN"]} />}>

            <Route path="/admin/users" element={<Users />} />
            <Route path="/admin/users/new" element={<UserForm />} />
            <Route path="/admin/users/:id" element={<UserDetail />} />
            <Route path="/admin/users/:id/edit" element={<UserForm />} />

            <Route path="/admin/tests" element={<Tests />} />
            <Route path="/admin/tests/new" element={<TestForm />} />
            <Route path="/admin/tests/:id" element={<TestDetail />} />
            <Route path="/admin/tests/:id/edit" element={<TestForm />} />
          </Route>

          <Route element={<RequireRole role="LAB_ADMIN" />}>
            <Route path="/settings" element={<LaboratorySettings />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
