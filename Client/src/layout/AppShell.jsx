import { roleLabel } from "../components/Common";
import { NatijaLogo } from "../components/NatijaLogo";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import {
  FlaskConical,
  LayoutDashboard,
  Users,
  ClipboardList,
  FileText,
  CreditCard,
  TestTube2,
  Activity,
  LogOut,
  KeyRound,
  ShieldAlert,
  Settings,
  LifeBuoy,
  Menu,
  X,
  Megaphone,
} from "lucide-react";
import AnnouncementBanner from "../components/AnnouncementBanner";

const links = [
  ["/", "Dashboard", LayoutDashboard],
  ["/patients", "Patients", Users],
  ["/orders", "Test Orders", ClipboardList],
  ["/results", "Result Entry", FlaskConical],
  ["/reports", "Reports", FileText],
  ["/payments", "Payments", CreditCard],
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const closeMobileNav = () => setMobileNavOpen(false);

  const handleLogout = () => {
    closeMobileNav();
    logout();
    navigate("/login");
  };

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileNavOpen]);

  // Give every table cell its column name (data-label) so that, on small
  // screens, CSS can show each row as a card of "label: value" lines.
  useEffect(() => {
    const root = document.querySelector(".workspace-content");
    if (!root) return undefined;
    const label = () => {
      root.querySelectorAll("table.clean-table, table.rx-table").forEach((table) => {
        const heads = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
        if (!heads.length) return;
        table.querySelectorAll("tbody tr").forEach((row) => {
          [...row.children].forEach((cell, i) => {
            if (cell.colSpan > 1) cell.dataset.label = "";
            else if (cell.dataset.label !== heads[i]) cell.dataset.label = heads[i] ?? "";
          });
        });
      });
    };
    label();
    const observer = new MutationObserver(label);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const userDisplayName = user?.name || user?.email?.split("@")[0] || "Staff Member";
  const userInitials = (userDisplayName || "US")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const laboratory =
    user?.role === "SUPERADMIN" ? null : user?.laboratory || null;
  const laboratoryAddress = laboratory?.address;
  const laboratoryContact = laboratory?.phone || laboratory?.contactNumber;
  const laboratoryEmail = laboratory?.email || laboratory?.contactEmail;

  return (
    <div className={`app-shell ${mobileNavOpen ? "mobile-nav-open" : ""}`}>
      {/* Top bar for tablets and phones (hidden on desktop). */}
      <header className="mobile-topbar">
        <button
          type="button"
          className="mobile-nav-trigger"
          aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileNavOpen}
          aria-controls="app-sidebar"
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <NatijaLogo size={26} onDark />
        {laboratory?.name && <span className="mobile-topbar-title">{laboratory.name}</span>}
      </header>

      <div
        className={`sidebar-backdrop ${mobileNavOpen ? "open" : ""}`}
        aria-hidden="true"
        onClick={closeMobileNav}
      />

      <aside
        id="app-sidebar"
        className={`sidebar ${mobileNavOpen ? "open" : ""}`}
        aria-label="Primary sidebar"
      >
        {/* Brand Header */}
        <div className="brand">
          <NatijaLogo size={36} onDark animated />
          {laboratory?.name && <span className="brand-lab">{laboratory.name}</span>}
        </div>

        {/* Primary Navigation */}
        <nav className="sidebar-nav" aria-label="Main navigation">
          {links
            .filter(([to]) => {
              if (user?.role === "SUPPORT_STAFF") return false;
              if (user?.role === "LAB_TECH") {
                return to === "/" || to === "/results" || to === "/orders";
              }
              return true;
            })
            .map(([to, label, Icon]) => (
              <NavLink
                end={to === "/"}
                to={to}
                key={to}
                className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                onClick={closeMobileNav}
                title={label}
              >
                <Icon size={18} className="nav-icon" />
                <span>{label}</span>
              </NavLink>
            ))}

          {(user?.role === "SUPERADMIN" || user?.role === "LAB_ADMIN") && (
            <div className="nav-group">
              <span className="nav-group-title">Administration</span>
              {user?.role === "SUPERADMIN" && (
                <NavLink
                  to="/admin/laboratories"
                  className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                  onClick={closeMobileNav}
                  title="Laboratories"
                >
                  <Activity size={18} className="nav-icon" />
                  <span>Laboratories</span>
                </NavLink>
              )}
              {user?.role === "SUPERADMIN" && (
                <>
                  <NavLink
                    to="/admin/subscriptions"
                    className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                    title="Subscriptions"
                    onClick={closeMobileNav}
                  >
                    <CreditCard size={18} className="nav-icon" />
                    <span>Subscriptions</span>
                  </NavLink>
                  <NavLink
                    to="/admin/announcements"
                    className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                    title="Announcements"
                    onClick={closeMobileNav}
                  >
                    <Megaphone size={18} className="nav-icon" />
                    <span>Announcements</span>
                  </NavLink>
                </>
              )}
              <NavLink
                to="/admin/users"
                className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                onClick={closeMobileNav}
                title="Users"
              >
                <Users size={18} className="nav-icon" />
                <span>Users</span>
              </NavLink>
              <NavLink
                to="/admin/tests"
                className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                onClick={closeMobileNav}
                title="Tests Catalog"
              >
                <TestTube2 size={18} className="nav-icon" />
                <span>Tests Catalog</span>
              </NavLink>
            </div>
          )}
          {user?.role === "LAB_ADMIN" && (
            <NavLink
              to="/settings"
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              onClick={closeMobileNav}
              title="Settings"
            >
              <Settings size={18} className="nav-icon" />
              <span>Settings</span>
            </NavLink>
          )}
          {(user?.role === "LAB_ADMIN" || user?.role === "LAB_TECH") && (
            <NavLink
              to="/announcements/past"
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              title="Past notices"
              onClick={closeMobileNav}
            >
              <Megaphone size={18} className="nav-icon" />
              <span>Past notices</span>
            </NavLink>
          )}

          <NavLink
            to="/support"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            onClick={closeMobileNav}
            title="Support"
          >
            <LifeBuoy size={18} className="nav-icon" />
            <span>
              {user?.role === "SUPERADMIN" || user?.role === "SUPPORT_STAFF"
                ? "Support Desk"
                : "Support"}
            </span>
          </NavLink>
        </nav>

        {/* Sidebar Footer */}
        <div className="sidebar-footer">
          {(laboratoryAddress || laboratoryContact || laboratoryEmail) && (
            <div className="sidebar-address">
              {laboratoryAddress && <p>{laboratoryAddress}</p>}
              {(laboratoryContact || laboratoryEmail) && (
                <p>
                  {laboratoryContact && `Contact: ${laboratoryContact}`}
                  {laboratoryContact && laboratoryEmail && " · "}
                  {laboratoryEmail}
                </p>
              )}
            </div>
          )}

          <div className="sidebar-user">
            <div className="user-avatar-badge" title={user?.email}>
              {userInitials}
            </div>
            <div className="user-details">
              <span className="user-name">{userDisplayName}</span>
              <span className="user-role-badge">
                {roleLabel(user?.role)}
              </span>
            </div>
            <NavLink
              to="/account/password"
              className="sidebar-logout-btn"
              title="Password and devices"
              aria-label="Password and devices"
            >
              <KeyRound size={16} />
            </NavLink>
            <button
              className="sidebar-logout-btn"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <main className="workspace-main">
        {(user?.role === "LAB_ADMIN" || user?.role === "LAB_TECH") && (
          <AnnouncementBanner />
        )}
        <div className="workspace-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
