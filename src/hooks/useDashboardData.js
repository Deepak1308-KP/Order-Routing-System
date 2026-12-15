import { useCallback, useEffect, useState } from "react";
import {
  getAssignments,
  getDrivers,
  getHealth,
  getOrders,
  getTrucks,
} from "../api/routingApi";

async function loadAllEndpoints() {
  const [
    health,
    orders,
    drivers,
    availableDrivers,
    trucks,
    availableTrucks,
    assignments,
    activeAssignments,
    completedAssignments,
    cancelledAssignments,
  ] = await Promise.all([
    getHealth(),
    getOrders(),
    getDrivers(false),
    getDrivers(true),
    getTrucks(false),
    getTrucks(true),
    getAssignments(),
    getAssignments("assigned"),
    getAssignments("completed"),
    getAssignments("cancelled"),
  ]);

  return {
    health,
    orders,
    drivers,
    availableDrivers,
    trucks,
    availableTrucks,
    assignments,
    activeAssignments,
    completedAssignments,
    cancelledAssignments,
  };
}

export function useDashboardData({ onSyncAssignments, onApiError } = {}) {
  const [data, setData] = useState({
    health: null,
    orders: [],
    drivers: [],
    availableDrivers: [],
    trucks: [],
    availableTrucks: [],
    assignments: [],
    activeAssignments: [],
    completedAssignments: [],
    cancelledAssignments: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    let active = true;
    loadAllEndpoints()
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
        setLastUpdated(new Date());
        onSyncAssignments?.(result.assignments);
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err?.response?.data?.error ||
          err?.message ||
          "Unable to connect to the Order Routing API.";
        setError(msg);
        onApiError?.(msg);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onSyncAssignments, onApiError]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const result = await loadAllEndpoints();
      setData(result);
      setLastUpdated(new Date());
      onSyncAssignments?.(result.assignments);
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Unable to connect to the Order Routing API.";
      setError(msg);
      onApiError?.(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onSyncAssignments, onApiError]);

  return {
    ...data,
    loading,
    refreshing,
    error,
    lastUpdated,
    refresh,
  };
}
