import { useCallback, useRef, useState } from "react";

const READ_IDS_KEY = "routeflow_notif_read_ids";
const CLEARED_IDS_KEY = "routeflow_notif_cleared_ids";

function loadIdSet(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveIdSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-200)));
  } catch {
    // Ignore storage errors
  }
}

export function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const seenAssignmentsRef = useRef(new Map());
  const readIdsRef = useRef(loadIdSet(READ_IDS_KEY));
  const clearedIdsRef = useRef(loadIdSet(CLEARED_IDS_KEY));
  const lastErrorRef = useRef(null);

  const processSyncResult = useCallback((assignments) => {
    const newItems = [];
    const seen = seenAssignmentsRef.current;
    const readIds = readIdsRef.current;
    const clearedIds = clearedIdsRef.current;

    for (const a of assignments) {
      const prevStatus = seen.get(a.id);
      if (prevStatus === undefined || prevStatus !== a.status) {
        seen.set(a.id, a.status);
        const notifId = `assign-${a.id}-${a.status}`;
        if (clearedIds.has(notifId)) continue;

        let title = `Order ${a.order_id} updated`;
        let description = `Status: ${a.status}.`;
        let type = "routed";

        if (a.status === "assigned") {
          type = "routed";
          title = `Order ${a.order_id} routed`;
          description = `Assigned to ${a.driver?.driver_id || "driver"} & ${
            a.truck?.truck_id || "truck"
          } at ${a.depot}.`;
        } else if (a.status === "completed") {
          type = "completed";
          title = `Order ${a.order_id} completed`;
          description = `Delivered by ${a.driver?.driver_id || "driver"} (${Number(
            a.estimated_hours
          ).toFixed(2)} h).`;
        } else if (a.status === "cancelled") {
          type = "cancelled";
          title = `Order ${a.order_id} cancelled`;
          description = `Assignment cancelled; ${
            a.driver?.driver_id || "driver"
          } and ${a.truck?.truck_id || "truck"} freed.`;
        }

        newItems.push({
          id: notifId,
          type,
          title,
          description,
          timestamp: a.updated_at || a.created_at || new Date().toISOString(),
          read: readIds.has(notifId),
        });
      }
    }

    lastErrorRef.current = null;
    if (newItems.length > 0) {
      setNotifications((prev) => {
        const existingIds = new Set(prev.map((n) => n.id));
        const uniqueNew = newItems.filter((n) => !existingIds.has(n.id));
        if (uniqueNew.length === 0) return prev;
        return [...uniqueNew, ...prev].slice(0, 50);
      });
    }
  }, []);

  const reportApiError = useCallback((message) => {
    if (!message || lastErrorRef.current === message) return;
    lastErrorRef.current = message;
    const notifId = `error-${message}`;
    if (clearedIdsRef.current.has(notifId)) return;

    setNotifications((prev) => {
      if (prev.some((n) => n.id === notifId)) return prev;
      return [
        {
          id: notifId,
          type: "error",
          title: "API Connection Error",
          description: message,
          timestamp: new Date().toISOString(),
          read: readIdsRef.current.has(notifId),
        },
        ...prev,
      ].slice(0, 50);
    });
  }, []);

  const markAsRead = useCallback((id) => {
    readIdsRef.current.add(id);
    saveIdSet(READ_IDS_KEY, readIdsRef.current);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => {
      prev.forEach((n) => readIdsRef.current.add(n.id));
      saveIdSet(READ_IDS_KEY, readIdsRef.current);
      return prev.map((n) => ({ ...n, read: true }));
    });
  }, []);

  const clearAll = useCallback(() => {
    setNotifications((prev) => {
      prev.forEach((n) => clearedIdsRef.current.add(n.id));
      saveIdSet(CLEARED_IDS_KEY, clearedIdsRef.current);
      return [];
    });
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    notifications,
    unreadCount,
    processSyncResult,
    reportApiError,
    markAsRead,
    markAllAsRead,
    clearAll,
  };
}
