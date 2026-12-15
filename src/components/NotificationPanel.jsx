import {
  AlertTriangle,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  Navigation,
  Trash2,
  XCircle,
} from "lucide-react";
import "./NotificationPanel.css";

function getNotificationIcon(type) {
  switch (type) {
    case "routed":
      return <Navigation size={16} />;
    case "completed":
      return <CheckCircle2 size={16} />;
    case "cancelled":
      return <XCircle size={16} />;
    case "error":
    default:
      return <AlertTriangle size={16} />;
  }
}

function formatTimestamp(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function NotificationPanel({
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearAll,
}) {
  return (
    <div className="notification-panel" role="dialog" aria-label="Notifications">
      <div className="notification-panel-header">
        <div className="notification-panel-title-wrap">
          <h3 className="notification-panel-title">Notifications</h3>
          {unreadCount > 0 && (
            <span className="notification-count-pill">{unreadCount} new</span>
          )}
        </div>
        {notifications.length > 0 && (
          <div className="notification-panel-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="notif-action-btn"
                onClick={onMarkAllAsRead}
                title="Mark all as read"
              >
                <CheckCheck size={14} />
                <span>Read all</span>
              </button>
            )}
            <button
              type="button"
              className="notif-action-btn notif-action-clear"
              onClick={onClearAll}
              title="Clear all notifications"
            >
              <Trash2 size={14} />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      <div className="notification-panel-body">
        {notifications.length === 0 ? (
          <div className="notification-empty">
            <BellOff size={26} className="notification-empty-icon" />
            <p className="notification-empty-title">All caught up</p>
            <p className="notification-empty-sub">
              Real-time events for routed, completed, or cancelled orders and API
              alerts will appear here.
            </p>
          </div>
        ) : (
          <ul className="notification-list">
            {notifications.map((item) => (
              <li
                key={item.id}
                className={`notification-item ${item.read ? "is-read" : "is-unread"}`}
              >
                <div className={`notif-type-icon notif-type-${item.type}`}>
                  {getNotificationIcon(item.type)}
                </div>
                <div className="notif-content">
                  <div className="notif-top">
                    <span className="notif-title">{item.title}</span>
                    <span className="notif-time">
                      {formatTimestamp(item.timestamp)}
                    </span>
                  </div>
                  <p className="notif-desc">{item.description}</p>
                </div>
                {!item.read && (
                  <button
                    type="button"
                    className="notif-mark-btn"
                    onClick={() => onMarkAsRead(item.id)}
                    aria-label="Mark as read"
                    title="Mark as read"
                  >
                    <Check size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
