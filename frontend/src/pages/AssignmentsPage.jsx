import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Eye,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { cancelAssignment, completeAssignment } from "../api/routingApi";
import AssignmentDetailModal from "../components/AssignmentDetailModal";
import StatCard from "../components/StatCard";
import "./AssignmentsPage.css";

export default function AssignmentsPage({ dashboard }) {
  const { searchQuery: topbarSearch = "" } = useOutletContext() || {};
  const {
    assignments = [],
    activeAssignments = [],
    completedAssignments = [],
    cancelledAssignments = [],
    loading,
    refreshing,
    error,
    refresh,
  } = dashboard;

  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'complete'|'cancel', assignment }
  const [actionLoading, setActionLoading] = useState(false);
  const [actionBanner, setActionBanner] = useState(null); // { kind: 'success'|'error', text }

  const effectiveSearch = (localSearch || topbarSearch).trim().toLowerCase();

  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) {
        return false;
      }
      if (effectiveSearch) {
        const haystack = [
          a.order_id,
          a.customer,
          a.depot,
          a.driver?.driver_id,
          a.driver?.name,
          a.truck?.truck_id,
          a.truck?.truck_type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [assignments, statusFilter, effectiveSearch]);

  const hasActiveFilters = localSearch.trim() !== "" || statusFilter !== "all";

  const handleExecuteAction = async () => {
    if (!confirmAction) return;
    const { type, assignment } = confirmAction;
    setActionLoading(true);
    setActionBanner(null);

    try {
      const resp =
        type === "complete"
          ? await completeAssignment(assignment.order_id)
          : await cancelAssignment(assignment.order_id);

      setActionBanner({
        kind: "success",
        text: resp?.message || `Assignment ${assignment.order_id} updated.`,
      });
      setConfirmAction(null);
      await refresh();
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "Failed to update assignment.";
      setActionBanner({ kind: "error", text: msg });
      setConfirmAction(null);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="assignments-page">
      <div className="assignments-header">
        <div>
          <h2 className="assignments-heading">Assignments Console</h2>
          <p className="assignments-subheading">
            Track active dispatches, complete deliveries, cancel assignments, and
            inspect full assignment history.
          </p>
        </div>

        <button
          type="button"
          className="refresh-btn"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh Assignments"}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <div className="error-banner-text">
            <strong>Failed to load assignments:</strong> {error}
          </div>
          <button type="button" className="error-retry-btn" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      {actionBanner && (
        <div
          className={
            actionBanner.kind === "success" ? "success-banner" : "error-banner"
          }
          role="status"
        >
          {actionBanner.kind === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          <div className="error-banner-text">{actionBanner.text}</div>
          <button
            type="button"
            className="banner-dismiss-btn"
            onClick={() => setActionBanner(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="assignments-kpi-grid">
        <StatCard
          label="Total Assignments"
          value={assignments.length}
          subtitle="All lifecycle records"
          icon={ClipboardList}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Currently Assigned"
          value={activeAssignments.length}
          subtitle="Active in transit"
          icon={Activity}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="Completed"
          value={completedAssignments.length}
          subtitle="Delivered & hours logged"
          icon={CheckCircle2}
          accent="green"
          loading={loading}
        />
        <StatCard
          label="Cancelled"
          value={cancelledAssignments.length}
          subtitle="Preserved in history"
          icon={XCircle}
          accent="teal"
          loading={loading}
        />
      </div>

      <section className="panel-card assignments-table-panel">
        <div className="assignments-toolbar">
          <div className="assignments-search-box">
            <Search size={15} className="assignments-search-icon" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search by Order ID, Customer, Driver, or Truck..."
              aria-label="Search assignments"
            />
          </div>

          <div className="assignments-filters">
            <label className="filter-group">
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="assigned">Assigned</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                className="reset-filters-btn"
                onClick={() => {
                  setLocalSearch("");
                  setStatusFilter("all");
                }}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="assignments-skeleton-list">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="assignments-skeleton-row" />
            ))}
          </div>
        ) : filteredAssignments.length === 0 ? (
          <div className="table-empty">
            <ClipboardList size={30} className="table-empty-icon" />
            <p className="table-empty-title">No assignments found</p>
            <p className="table-empty-sub">
              {hasActiveFilters || effectiveSearch
                ? "Try adjusting your search or status filter."
                : "Route an order on the Route Orders page to create an assignment."}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Priority</th>
                  <th>Depot</th>
                  <th>Driver</th>
                  <th>Truck</th>
                  <th>Distance</th>
                  <th>Est. Hours</th>
                  <th>Status</th>
                  <th className="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((item) => (
                  <tr
                    key={item.id}
                    className="assignments-row-clickable"
                    onClick={() => setSelectedAssignment(item)}
                  >
                    <td className="cell-strong">{item.order_id}</td>
                    <td>{item.customer}</td>
                    <td>
                      <span className={`badge badge-${item.priority}`}>
                        {item.priority}
                      </span>
                    </td>
                    <td>
                      <span className="depot-tag">{item.depot}</span>
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span className="cell-strong">
                          {item.driver?.driver_id}
                        </span>
                        <span className="cell-muted">{item.driver?.name}</span>
                      </div>
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span className="cell-strong">
                          {item.truck?.truck_id}
                        </span>
                        <span className="cell-muted">
                          {item.truck?.truck_type}
                        </span>
                      </div>
                    </td>
                    <td>{Number(item.distance_km).toFixed(1)} km</td>
                    <td>{Number(item.estimated_hours).toFixed(2)} h</td>
                    <td>
                      <span className={`badge badge-${item.status}`}>
                        {item.status}
                      </span>
                    </td>
                    <td
                      className="td-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="row-actions-group">
                        {item.status === "assigned" && (
                          <>
                            <button
                              type="button"
                              className="action-btn action-btn-complete"
                              onClick={() =>
                                setConfirmAction({
                                  type: "complete",
                                  assignment: item,
                                })
                              }
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              className="action-btn action-btn-cancel"
                              onClick={() =>
                                setConfirmAction({
                                  type: "cancel",
                                  assignment: item,
                                })
                              }
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="view-order-btn"
                          onClick={() => setSelectedAssignment(item)}
                          aria-label={`View details for ${item.order_id}`}
                        >
                          <Eye size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AssignmentDetailModal
        assignment={selectedAssignment}
        onClose={() => setSelectedAssignment(null)}
      />

      {confirmAction && (
        <div
          className="modal-backdrop"
          onClick={() => !actionLoading && setConfirmAction(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-action-title"
        >
          <div className="modal-card confirm-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 id="confirm-action-title" className="modal-title">
                {confirmAction.type === "complete"
                  ? "Confirm Delivery Completion"
                  : "Confirm Assignment Cancellation"}
              </h3>
            </div>
            <div className="modal-body">
              <p className="confirm-text">
                {confirmAction.type === "complete" ? (
                  <>
                    Mark order <strong>{confirmAction.assignment.order_id}</strong>{" "}
                    as <strong>completed</strong>? This will free truck{" "}
                    <strong>{confirmAction.assignment.truck?.truck_id}</strong> and
                    add{" "}
                    <strong>
                      {Number(confirmAction.assignment.estimated_hours).toFixed(2)}{" "}
                      h
                    </strong>{" "}
                    to driver{" "}
                    <strong>{confirmAction.assignment.driver?.driver_id}</strong>.
                  </>
                ) : (
                  <>
                    Cancel the active assignment for order{" "}
                    <strong>{confirmAction.assignment.order_id}</strong>? Both
                    driver{" "}
                    <strong>{confirmAction.assignment.driver?.driver_id}</strong>{" "}
                    and truck{" "}
                    <strong>{confirmAction.assignment.truck?.truck_id}</strong>{" "}
                    will be freed immediately.
                  </>
                )}
              </p>
            </div>
            <div className="modal-footer confirm-footer">
              <button
                type="button"
                className="modal-done-btn"
                disabled={actionLoading}
                onClick={() => setConfirmAction(null)}
              >
                Keep Active
              </button>
              <button
                type="button"
                className={
                  confirmAction.type === "complete"
                    ? "primary-btn"
                    : "danger-confirm-btn"
                }
                disabled={actionLoading}
                onClick={handleExecuteAction}
              >
                {actionLoading ? (
                  <>
                    <Loader2 size={15} className="spin" />
                    <span>Processing...</span>
                  </>
                ) : confirmAction.type === "complete" ? (
                  "Confirm Complete"
                ) : (
                  "Confirm Cancel"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
