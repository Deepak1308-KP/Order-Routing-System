import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Flame,
  RefreshCw,
  RotateCcw,
  Search,
  Snowflake,
  Truck,
  Wrench,
} from "lucide-react";
import StatCard from "../components/StatCard";
import TruckDetailModal from "../components/TruckDetailModal";
import "./TrucksPage.css";

function getTruckAvailabilityState(truck) {
  if (truck.status !== "available") return "maintenance";
  return truck.is_available ? "available" : "assigned";
}

export default function TrucksPage({ dashboard }) {
  const { searchQuery: topbarSearch = "" } = useOutletContext() || {};
  const { trucks = [], loading, refreshing, error, refresh } = dashboard;

  const [localSearch, setLocalSearch] = useState("");
  const [depotFilter, setDepotFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reeferFilter, setReeferFilter] = useState("all");
  const [hazmatFilter, setHazmatFilter] = useState("all");
  const [selectedTruck, setSelectedTruck] = useState(null);

  const availableCount = useMemo(
    () => trucks.filter((t) => t.is_available).length,
    [trucks]
  );
  const maintenanceCount = useMemo(
    () => trucks.filter((t) => t.status === "maintenance").length,
    [trucks]
  );
  const refrigeratedCount = useMemo(
    () => trucks.filter((t) => t.refrigerated).length,
    [trucks]
  );
  const hazmatCount = useMemo(
    () => trucks.filter((t) => t.hazmat_approved).length,
    [trucks]
  );

  const depots = useMemo(() => {
    const set = new Set(trucks.map((t) => t.depot).filter(Boolean));
    return Array.from(set).sort();
  }, [trucks]);

  const effectiveSearch = (localSearch || topbarSearch).trim().toLowerCase();

  const filteredTrucks = useMemo(() => {
    return trucks.filter((t) => {
      if (effectiveSearch) {
        const matchId = t.truck_id.toLowerCase().includes(effectiveSearch);
        const matchType = t.truck_type.toLowerCase().includes(effectiveSearch);
        if (!matchId && !matchType) return false;
      }
      if (depotFilter !== "all" && t.depot !== depotFilter) {
        return false;
      }
      if (statusFilter !== "all") {
        if (getTruckAvailabilityState(t) !== statusFilter) return false;
      }
      if (reeferFilter !== "all") {
        const wantReefer = reeferFilter === "true";
        if (Boolean(t.refrigerated) !== wantReefer) return false;
      }
      if (hazmatFilter !== "all") {
        const wantHazmat = hazmatFilter === "true";
        if (Boolean(t.hazmat_approved) !== wantHazmat) return false;
      }
      return true;
    });
  }, [
    trucks,
    effectiveSearch,
    depotFilter,
    statusFilter,
    reeferFilter,
    hazmatFilter,
  ]);

  const hasActiveFilters =
    localSearch.trim() !== "" ||
    depotFilter !== "all" ||
    statusFilter !== "all" ||
    reeferFilter !== "all" ||
    hazmatFilter !== "all";

  const handleResetFilters = () => {
    setLocalSearch("");
    setDepotFilter("all");
    setStatusFilter("all");
    setReeferFilter("all");
    setHazmatFilter("all");
  };

  return (
    <div className="trucks-page">
      <div className="trucks-header">
        <div>
          <h2 className="trucks-heading">Fleet &amp; Trucks</h2>
          <p className="trucks-subheading">
            Inspect vehicle capacities, GVW limits, refrigeration, hazmat
            approvals, and live readiness.
          </p>
        </div>

        <button
          type="button"
          className="refresh-btn"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh Trucks"}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <div className="error-banner-text">
            <strong>Failed to load trucks:</strong> {error}
          </div>
          <button type="button" className="error-retry-btn" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      <div className="trucks-kpi-grid">
        <StatCard
          label="Total Trucks"
          value={trucks.length}
          subtitle="Registered in fleet"
          icon={Truck}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Available Trucks"
          value={availableCount}
          subtitle="Ready & unassigned"
          icon={CheckCircle2}
          accent="teal"
          loading={loading}
        />
        <StatCard
          label="Maintenance Trucks"
          value={maintenanceCount}
          subtitle="Temporarily offline"
          icon={Wrench}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="Refrigerated"
          value={refrigeratedCount}
          subtitle="Cold-chain capable"
          icon={Snowflake}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="Hazmat-Approved"
          value={hazmatCount}
          subtitle="Hazardous cargo eligible"
          icon={Flame}
          accent="green"
          loading={loading}
        />
      </div>

      <section className="panel-card trucks-table-panel">
        <div className="trucks-toolbar">
          <div className="trucks-search-box">
            <Search size={15} className="trucks-search-icon" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search by Truck ID or Type..."
              aria-label="Search trucks by ID or type"
            />
          </div>

          <div className="trucks-filters">
            <label className="filter-group">
              <span>Depot</span>
              <select
                value={depotFilter}
                onChange={(e) => setDepotFilter(e.target.value)}
              >
                <option value="all">All Depots</option>
                {depots.map((dep) => (
                  <option key={dep} value={dep}>
                    {dep}
                  </option>
                ))}
              </select>
            </label>

            <label className="filter-group">
              <span>Status</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="available">Available</option>
                <option value="assigned">Assigned</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Refrigerated</span>
              <select
                value={reeferFilter}
                onChange={(e) => setReeferFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Hazmat</span>
              <select
                value={hazmatFilter}
                onChange={(e) => setHazmatFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="true">Approved</option>
                <option value="false">Not Approved</option>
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
          <div className="trucks-skeleton-list">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="trucks-skeleton-row" />
            ))}
          </div>
        ) : filteredTrucks.length === 0 ? (
          <div className="table-empty">
            <Truck size={30} className="table-empty-icon" />
            <p className="table-empty-title">No matching trucks found</p>
            <p className="table-empty-sub">
              {hasActiveFilters || effectiveSearch
                ? "Try adjusting your search or filter criteria."
                : "No trucks are currently stored in the database."}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table trucks-table">
              <thead>
                <tr>
                  <th>Truck ID</th>
                  <th>Type</th>
                  <th>Depot</th>
                  <th>Capacity (kg)</th>
                  <th>Volume (m³)</th>
                  <th>GVW (kg)</th>
                  <th>Refrigerated</th>
                  <th>Hazmat</th>
                  <th>Status</th>
                  <th className="th-actions">Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrucks.map((truck) => {
                  const state = getTruckAvailabilityState(truck);
                  const statusBadgeClass =
                    state === "available"
                      ? "badge-completed"
                      : state === "assigned"
                      ? "badge-assigned"
                      : "badge-express";
                  const statusText =
                    state === "available"
                      ? "Available"
                      : state === "assigned"
                      ? "Assigned"
                      : "Maintenance";

                  return (
                    <tr
                      key={truck.truck_id}
                      className="trucks-row-clickable"
                      onClick={() => setSelectedTruck(truck)}
                    >
                      <td className="cell-strong">{truck.truck_id}</td>
                      <td className="cell-strong">{truck.truck_type}</td>
                      <td>
                        <span className="depot-tag">{truck.depot}</span>
                      </td>
                      <td>{Number(truck.capacity_kg).toLocaleString()} kg</td>
                      <td>{Number(truck.capacity_m3).toFixed(1)} m³</td>
                      <td>{Number(truck.gvw_kg).toLocaleString()} kg</td>
                      <td>
                        {truck.refrigerated ? (
                          <span className="badge badge-req-temp">
                            <Snowflake size={12} /> Yes
                          </span>
                        ) : (
                          <span className="req-none">No</span>
                        )}
                      </td>
                      <td>
                        {truck.hazmat_approved ? (
                          <span className="badge badge-req-hazmat">
                            <Flame size={12} /> Approved
                          </span>
                        ) : (
                          <span className="req-none">No</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${statusBadgeClass}`}>
                          {statusText}
                        </span>
                      </td>
                      <td className="td-actions">
                        <button
                          type="button"
                          className="view-order-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTruck(truck);
                          }}
                          aria-label={`View details for ${truck.truck_id}`}
                        >
                          <Eye size={14} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TruckDetailModal
        truck={selectedTruck}
        onClose={() => setSelectedTruck(null)}
      />
    </div>
  );
}
