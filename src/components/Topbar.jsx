import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Info,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
} from "lucide-react";
import NotificationPanel from "./NotificationPanel";
import "./Topbar.css";

export default function Topbar({
  title,
  breadcrumb,
  searchQuery,
  onSearchChange,
  onMenuClick,
  apiHealthy,
  theme,
  onToggleTheme,
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearNotifications,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifWrapperRef = useRef(null);
  const profileWrapperRef = useRef(null);

  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    const handlePointerDown = (event) => {
      if (
        notifOpen &&
        notifWrapperRef.current &&
        !notifWrapperRef.current.contains(event.target)
      ) {
        setNotifOpen(false);
      }
      if (
        profileOpen &&
        profileWrapperRef.current &&
        !profileWrapperRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notifOpen, profileOpen]);

  const handleToggleNotif = () => {
    setProfileOpen(false);
    setNotifOpen((prev) => !prev);
  };

  const handleToggleProfile = () => {
    setNotifOpen(false);
    setProfileOpen((prev) => !prev);
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-menu-btn"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <div className="topbar-breadcrumb">
            <span>RouteFlow</span>
            <ChevronRight size={14} />
            <span className="topbar-breadcrumb-current">{breadcrumb}</span>
          </div>
          <h1 className="topbar-title">{title}</h1>
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-search">
          <Search size={16} className="topbar-search-icon" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search order, driver, truck, depot..."
            aria-label="Search dashboard"
          />
        </div>

        <button
          type="button"
          className="topbar-icon-btn"
          onClick={onToggleTheme}
          aria-label={
            theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
          title={
            theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
          }
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <div className="topbar-dropdown-anchor" ref={notifWrapperRef}>
          <button
            type="button"
            className={`topbar-icon-btn ${notifOpen ? "is-active" : ""}`}
            onClick={handleToggleNotif}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            aria-haspopup="dialog"
            title={
              apiHealthy
                ? "Notifications (API Connected)"
                : "Notifications (API Offline)"
            }
          >
            <Bell size={18} />
            {unreadCount > 0 ? (
              <span className="notif-badge">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : (
              <span
                className={`status-dot ${
                  apiHealthy ? "status-dot-online" : "status-dot-offline"
                }`}
              />
            )}
          </button>

          {notifOpen && (
            <NotificationPanel
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkAsRead={onMarkAsRead}
              onMarkAllAsRead={onMarkAllAsRead}
              onClearAll={onClearNotifications}
            />
          )}
        </div>

        <div className="topbar-dropdown-anchor" ref={profileWrapperRef}>
          <button
            type="button"
            className={`topbar-profile-btn ${profileOpen ? "is-active" : ""}`}
            onClick={handleToggleProfile}
            aria-label="Open workspace profile menu"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
          >
            <div className="profile-avatar">OP</div>
            <div className="profile-meta">
              <span className="profile-name">Dispatch Ops</span>
              <span className="profile-role">Fleet Coordinator • Local Workspace</span>
            </div>
            <ChevronDown
              size={15}
              className={`profile-chevron ${profileOpen ? "is-rotated" : ""}`}
            />
          </button>

          {profileOpen && (
            <div
              className="profile-dropdown"
              role="menu"
              aria-label="Workspace profile"
            >
              <div className="profile-dropdown-header">
                <div className="profile-avatar profile-avatar-lg">OP</div>
                <div className="profile-dropdown-identity">
                  <span className="profile-dropdown-name">Dispatch Ops</span>
                  <span className="profile-dropdown-role">
                    <ShieldCheck size={13} />
                    Fleet Coordinator • Local Workspace
                  </span>
                </div>
              </div>

              <div className="profile-dropdown-about">
                <div className="about-title-row">
                  <Info size={14} />
                  <span>About RouteFlow</span>
                </div>
                <p className="about-desc">
                  Order Routing &amp; Fleet Dispatch Console connected to the
                  Django REST API across 4 regional depots (DEL, BOM, BLR, HYD).
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
