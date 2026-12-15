import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import "./DashboardLayout.css";

const ROUTE_META = {
  "/": { title: "Operations Overview", breadcrumb: "Overview" },
  "/orders": { title: "Orders", breadcrumb: "Orders" },
  "/route-orders": { title: "Route Orders", breadcrumb: "Route Orders" },
  "/drivers": { title: "Drivers", breadcrumb: "Drivers" },
  "/trucks": { title: "Trucks", breadcrumb: "Trucks" },
  "/assignments": { title: "Assignments", breadcrumb: "Assignments" },
  "/settings": { title: "Settings", breadcrumb: "Settings" },
};

const SIDEBAR_STORAGE_KEY = "routeflow_sidebar_collapsed";

function getInitialCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export default function DashboardLayout({
  apiHealthy,
  theme,
  onToggleTheme,
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearNotifications,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const [searchQuery, setSearchQuery] = useState("");
  const location = useLocation();

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const meta = ROUTE_META[location.pathname] || {
    title: "RouteFlow",
    breadcrumb: "Dashboard",
  };

  return (
    <div
      className={`dashboard-shell ${
        collapsed ? "dashboard-shell-collapsed" : ""
      }`}
    >
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className="dashboard-main">
        <Topbar
          title={meta.title}
          breadcrumb={meta.breadcrumb}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onMenuClick={() => setSidebarOpen(true)}
          apiHealthy={apiHealthy}
          theme={theme}
          onToggleTheme={onToggleTheme}
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkAsRead={onMarkAsRead}
          onMarkAllAsRead={onMarkAllAsRead}
          onClearNotifications={onClearNotifications}
        />
        <main className="dashboard-content">
          <Outlet context={{ searchQuery, theme }} />
        </main>
      </div>
    </div>
  );
}
