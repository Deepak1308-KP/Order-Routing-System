import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useDashboardData } from "./hooks/useDashboardData";
import { useNotifications } from "./hooks/useNotifications";
import { useTheme } from "./hooks/useTheme";
import DashboardLayout from "./layouts/DashboardLayout";
import AssignmentsPage from "./pages/AssignmentsPage";
import DriversPage from "./pages/DriversPage";
import OrdersPage from "./pages/OrdersPage";
import OverviewPage from "./pages/OverviewPage";
import RouteOrdersPage from "./pages/RouteOrdersPage";
import SettingsPage from "./pages/SettingsPage";
import TrucksPage from "./pages/TrucksPage";

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    notifications,
    unreadCount,
    processSyncResult,
    reportApiError,
    markAsRead,
    markAllAsRead,
    clearAll,
  } = useNotifications();

  const dashboard = useDashboardData({
    onSyncAssignments: processSyncResult,
    onApiError: reportApiError,
  });

  const apiHealthy = dashboard.health?.status === "ok";

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <DashboardLayout
              apiHealthy={apiHealthy}
              theme={theme}
              onToggleTheme={toggleTheme}
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkAsRead={markAsRead}
              onMarkAllAsRead={markAllAsRead}
              onClearNotifications={clearAll}
            />
          }
        >
          <Route index element={<OverviewPage dashboard={dashboard} />} />
          <Route path="orders" element={<OrdersPage dashboard={dashboard} />} />
          <Route
            path="route-orders"
            element={<RouteOrdersPage dashboard={dashboard} />}
          />
          <Route
            path="drivers"
            element={<DriversPage dashboard={dashboard} />}
          />
          <Route
            path="trucks"
            element={<TrucksPage dashboard={dashboard} />}
          />
          <Route
            path="assignments"
            element={<AssignmentsPage dashboard={dashboard} />}
          />
          <Route
            path="settings"
            element={
              <SettingsPage
                dashboard={dashboard}
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
