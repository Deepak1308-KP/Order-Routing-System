import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  Snowflake,
  Zap,
} from "lucide-react";
import OrderDetailModal from "../components/OrderDetailModal";
import StatCard from "../components/StatCard";
import "./OrdersPage.css";

const PAGE_SIZE = 10;

export default function OrdersPage({ dashboard }) {
  const { searchQuery: topbarSearch = "" } = useOutletContext() || {};
  const { orders = [], loading, refreshing, error, refresh } = dashboard;

  const [localSearch, setLocalSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [tempFilter, setTempFilter] = useState("all");
  const [hazmatFilter, setHazmatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState({
    key: "created_at",
    direction: "desc",
  });
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const expressCount = useMemo(
    () => orders.filter((o) => o.priority === "express").length,
    [orders]
  );
  const standardCount = useMemo(
    () => orders.filter((o) => o.priority === "standard").length,
    [orders]
  );
  const tempCount = useMemo(
    () => orders.filter((o) => o.temp_controlled).length,
    [orders]
  );
  const hazmatCount = useMemo(
    () => orders.filter((o) => o.hazmat).length,
    [orders]
  );

  const effectiveSearch = (localSearch || topbarSearch).trim().toLowerCase();

  const filteredAndSorted = useMemo(() => {
    const filtered = orders.filter((o) => {
      if (effectiveSearch) {
        const matchId = o.order_id.toLowerCase().includes(effectiveSearch);
        const matchCustomer = o.customer.toLowerCase().includes(effectiveSearch);
        if (!matchId && !matchCustomer) return false;
      }
      if (priorityFilter !== "all" && o.priority !== priorityFilter) {
        return false;
      }
      if (tempFilter !== "all") {
        const wantTemp = tempFilter === "true";
        if (Boolean(o.temp_controlled) !== wantTemp) return false;
      }
      if (hazmatFilter !== "all") {
        const wantHazmat = hazmatFilter === "true";
        if (Boolean(o.hazmat) !== wantHazmat) return false;
      }
      if (statusFilter !== "all") {
        const orderStatus = o.assignment_status || "unassigned";
        if (orderStatus !== statusFilter) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      const { key, direction } = sortConfig;
      const cmp =
        key === "weight_kg" || key === "volume_m3"
          ? Number(a[key]) - Number(b[key])
          : String(a[key] || "").localeCompare(String(b[key] || ""));
      return direction === "asc" ? cmp : -cmp;
    });

    return sorted;
  }, [
    orders,
    effectiveSearch,
    priorityFilter,
    tempFilter,
    hazmatFilter,
    statusFilter,
    sortConfig,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const paginatedOrders = filteredAndSorted.slice(
    pageStart,
    pageStart + PAGE_SIZE
  );

  const hasActiveFilters =
    localSearch.trim() !== "" ||
    priorityFilter !== "all" ||
    tempFilter !== "all" ||
    hazmatFilter !== "all" ||
    statusFilter !== "all";

  const handleSort = (key) => {
    setPage(1);
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const handleResetFilters = () => {
    setLocalSearch("");
    setPriorityFilter("all");
    setTempFilter("all");
    setHazmatFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={13} />;
    return sortConfig.direction === "asc" ? (
      <ArrowUp size={13} />
    ) : (
      <ArrowDown size={13} />
    );
  };

  return (
    <div className="orders-page">
      <div className="orders-header">
        <div>
          <h2 className="orders-heading">Orders Management</h2>
          <p className="orders-subheading">
            Inspect incoming delivery orders, cargo specifications, and special
            handling requirements.
          </p>
        </div>

        <button
          type="button"
          className="refresh-btn"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh Orders"}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <div className="error-banner-text">
            <strong>Failed to load orders:</strong> {error}
          </div>
          <button type="button" className="error-retry-btn" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      <div className="orders-kpi-grid">
        <StatCard
          label="Total Orders"
          value={orders.length}
          subtitle="Stored in database"
          icon={Package}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Express Orders"
          value={expressCount}
          subtitle="High-priority dispatch"
          icon={Zap}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="Standard Orders"
          value={standardCount}
          subtitle="Regular SLA window"
          icon={Package}
          accent="teal"
          loading={loading}
        />
        <StatCard
          label="Temp-Controlled"
          value={tempCount}
          subtitle="Requires refrigerated truck"
          icon={Snowflake}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="Hazmat Orders"
          value={hazmatCount}
          subtitle="Certified driver & truck"
          icon={Flame}
          accent="green"
          loading={loading}
        />
      </div>

      <section className="panel-card orders-table-panel">
        <div className="orders-toolbar">
          <div className="orders-search-box">
            <Search size={15} className="orders-search-icon" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => {
                setLocalSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Order ID or Customer..."
              aria-label="Search orders by ID or customer"
            />
          </div>

          <div className="orders-filters">
            <label className="filter-group">
              <span>Priority</span>
              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="express">Express</option>
                <option value="standard">Standard</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Temp Control</span>
              <select
                value={tempFilter}
                onChange={(e) => {
                  setTempFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="true">Required</option>
                <option value="false">Not Required</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Hazmat</span>
              <select
                value={hazmatFilter}
                onChange={(e) => {
                  setHazmatFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="true">Hazmat Only</option>
                <option value="false">Non-Hazmat</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Assignment</span>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="unassigned">Unassigned</option>
                <option value="assigned">Assigned</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                className="reset-filters-btn"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="orders-skeleton-list">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="orders-skeleton-row" />
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="table-empty">
            <Package size={30} className="table-empty-icon" />
            <p className="table-empty-title">No matching orders found</p>
            <p className="table-empty-sub">
              {hasActiveFilters || effectiveSearch
                ? "Try adjusting your search or filter criteria."
                : "No orders are currently stored in the database."}
            </p>
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table orders-table">
                <thead>
                  <tr>
                    <th>
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSort("order_id")}
                      >
                        Order ID {renderSortIcon("order_id")}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSort("customer")}
                      >
                        Customer {renderSortIcon("customer")}
                      </button>
                    </th>
                    <th>Pickup Coordinates</th>
                    <th>Drop Coordinates</th>
                    <th>
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSort("weight_kg")}
                      >
                        Weight (kg) {renderSortIcon("weight_kg")}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSort("volume_m3")}
                      >
                        Volume (m³) {renderSortIcon("volume_m3")}
                      </button>
                    </th>
                    <th>
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSort("priority")}
                      >
                        Priority {renderSortIcon("priority")}
                      </button>
                    </th>
                    <th>Special Requirements</th>
                    <th>Assignment Status</th>
                    <th>Assigned Fleet</th>
                    <th className="th-actions">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedOrders.map((order) => (
                    <tr
                      key={order.order_id}
                      className="orders-row-clickable"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <td className="cell-strong">{order.order_id}</td>
                      <td>{order.customer}</td>
                      <td className="cell-coords">
                        {Number(order.pickup_lat).toFixed(4)},{" "}
                        {Number(order.pickup_lon).toFixed(4)}
                      </td>
                      <td className="cell-coords">
                        {Number(order.drop_lat).toFixed(4)},{" "}
                        {Number(order.drop_lon).toFixed(4)}
                      </td>
                      <td>{Number(order.weight_kg).toLocaleString()} kg</td>
                      <td>{Number(order.volume_m3).toFixed(1)} m³</td>
                      <td>
                        <span className={`badge badge-${order.priority}`}>
                          {order.priority}
                        </span>
                      </td>
                      <td>
                        <div className="req-badges">
                          {order.temp_controlled && (
                            <span className="badge badge-req-temp">
                              <Snowflake size={12} /> Temp
                            </span>
                          )}
                          {order.hazmat && (
                            <span className="badge badge-req-hazmat">
                              <Flame size={12} /> Hazmat
                            </span>
                          )}
                          {!order.temp_controlled && !order.hazmat && (
                            <span className="req-none">None</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            order.assignment_status &&
                            order.assignment_status !== "unassigned"
                              ? `badge-${order.assignment_status}`
                              : "badge-standard"
                          }`}
                        >
                          {order.assignment_status || "unassigned"}
                        </span>
                      </td>
                      <td>
                        {order.assigned_driver && order.assigned_truck ? (
                          <div className="cell-stack">
                            <span className="cell-strong">
                              {order.assigned_driver.driver_id} •{" "}
                              {order.assigned_truck.truck_id}
                            </span>
                            <span className="cell-muted">
                              {order.assigned_driver.name}
                            </span>
                          </div>
                        ) : (
                          <span className="req-none">—</span>
                        )}
                      </td>
                      <td className="td-actions">
                        <button
                          type="button"
                          className="view-order-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOrder(order);
                          }}
                          aria-label={`View details for ${order.order_id}`}
                        >
                          <Eye size={14} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="pagination-info">
                Showing {pageStart + 1}–
                {Math.min(pageStart + PAGE_SIZE, filteredAndSorted.length)} of{" "}
                {filteredAndSorted.length} order(s)
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={15} />
                  Prev
                </button>
                <span className="page-indicator">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
    </div>
  );
}
