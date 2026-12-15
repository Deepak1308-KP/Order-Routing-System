import { NavLink } from "react-router-dom";
import {
  ClipboardList,
  LayoutDashboard,
  Navigation,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Truck,
  Users,
  X,
} from "lucide-react";
import "./Sidebar.css";

const NAV_ITEMS = [
  { label: "Overview", to: "/", icon: LayoutDashboard },
  { label: "Orders", to: "/orders", icon: Package },
  { label: "Route Orders", to: "/route-orders", icon: Navigation },
  { label: "Drivers", to: "/drivers", icon: Users },
  { label: "Trucks", to: "/trucks", icon: Truck },
  { label: "Assignments", to: "/assignments", icon: ClipboardList },
  { label: "Settings", to: "/settings", icon: Settings },
];

export default function Sidebar({
  isOpen,
  onClose,
  collapsed,
  onToggleCollapse,
}) {
  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside
        className={`sidebar ${isOpen ? "sidebar-open" : ""} ${
          collapsed ? "sidebar-is-collapsed" : ""
        }`}
      >
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Navigation size={20} strokeWidth={2.4} />
          </div>
          {!collapsed && (
            <div className="brand-text">
              <span className="brand-name">RouteFlow</span>
              <span className="brand-sub">Dispatch Console</span>
            </div>
          )}
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={onClose}
              title={collapsed ? label : undefined}
              data-tooltip={collapsed ? label : undefined}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
              }
            >
              <Icon size={18} className="sidebar-link-icon" />
              {!collapsed && <span className="sidebar-link-label">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {collapsed ? (
            <div className="depot-pill depot-pill-compact" title="4 Active Depots: DEL, BOM, BLR, HYD">
              4D
            </div>
          ) : (
            <>
              <div className="depot-pill">4 Active Depots</div>
              <p className="sidebar-footer-text">DEL • BOM • BLR • HYD</p>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
