import { useOutletContext } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Package,
  RefreshCw,
  Truck,
  Users,
} from "lucide-react";
import FleetCharts from "../components/FleetCharts";
import RecentAssignmentsTable from "../components/RecentAssignmentsTable";
import StatCard from "../components/StatCard";
import "./OverviewPage.css";

export default function OverviewPage({ dashboard }) {
  const { searchQuery = "", theme = "light" } = useOutletContext() || {};
  const {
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
    loading,
    refreshing,
    error,
    lastUpdated,
    refresh,
  } = dashboard;

  const totalOrdersCount = orders.length;
  const routedOrdersCount = new Set(
    [...activeAssignments, ...completedAssignments].map((a) => a.order_id)
  ).size;
  const unroutedOrdersCount = Math.max(0, totalOrdersCount - routedOrdersCount);

  return (
    <div className="overview-page">
      <div className="overview-toolbar">
        <div className="overview-status-group">
          <span
            className={`health-pill ${
              health?.status === "ok" ? "health-pill-ok" : "health-pill-down"
            }`}
          >
            <Activity size={14} />
            {health?.status === "ok" ? "Backend API Online" : "API Status Unknown"}
          </span>
          {lastUpdated && (
            <span className="last-updated">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
        </div>

        <button
          type="button"
          className="refresh-btn"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh Data"}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <div className="error-banner-text">
            <strong>Failed to load live metrics:</strong> {error}
          </div>
          <button type="button" className="error-retry-btn" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      <div className="kpi-grid">
        <StatCard
          label="Total Orders"
          value={totalOrdersCount}
          subtitle={`${unroutedOrdersCount} awaiting routing`}
          icon={Package}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Successfully Routed"
          value={routedOrdersCount}
          subtitle={
            totalOrdersCount > 0
              ? `${Math.round((routedOrdersCount / totalOrdersCount) * 100)}% of total orders`
              : "Active & completed orders"
          }
          icon={CheckCircle2}
          accent="teal"
          loading={loading}
        />
        <StatCard
          label="Available Drivers"
          value={availableDrivers.length}
          subtitle={`of ${drivers.length} total drivers`}
          icon={Users}
          accent="teal"
          loading={loading}
        />
        <StatCard
          label="Available Trucks"
          value={availableTrucks.length}
          subtitle={`of ${trucks.length} total trucks`}
          icon={Truck}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Active Assignments"
          value={activeAssignments.length}
          subtitle="Currently dispatched"
          icon={Activity}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="Completed Assignments"
          value={completedAssignments.length}
          subtitle={`${cancelledAssignments.length} cancelled`}
          icon={ClipboardCheck}
          accent="green"
          loading={loading}
        />
      </div>

      <FleetCharts
        drivers={drivers}
        trucks={trucks}
        activeCount={activeAssignments.length}
        completedCount={completedAssignments.length}
        cancelledCount={cancelledAssignments.length}
        totalAssignments={assignments.length}
        loading={loading}
        theme={theme}
      />

      <RecentAssignmentsTable
        assignments={assignments}
        loading={loading}
        searchQuery={searchQuery}
      />
    </div>
  );
}
