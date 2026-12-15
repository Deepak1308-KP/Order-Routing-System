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
  ShieldCheck,
  Star,
  UserCheck,
  Users,
} from "lucide-react";
import DriverDetailModal from "../components/DriverDetailModal";
import StatCard from "../components/StatCard";
import "./DriversPage.css";

export default function DriversPage({ dashboard }) {
  const { searchQuery: topbarSearch = "" } = useOutletContext() || {};
  const { drivers = [], loading, refreshing, error, refresh } = dashboard;

  const [localSearch, setLocalSearch] = useState("");
  const [depotFilter, setDepotFilter] = useState("all");
  const [dutyFilter, setDutyFilter] = useState("all");
  const [licenceFilter, setLicenceFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [selectedDriver, setSelectedDriver] = useState(null);

  const availableCount = useMemo(
    () => drivers.filter((d) => d.is_available).length,
    [drivers]
  );
  const onDutyCount = useMemo(
    () => drivers.filter((d) => d.on_duty).length,
    [drivers]
  );
  const hmvCount = useMemo(
    () => drivers.filter((d) => d.licence_class === "HMV").length,
    [drivers]
  );
  const hazmatCount = useMemo(
    () => drivers.filter((d) => d.hazmat_certified).length,
    [drivers]
  );

  const depots = useMemo(() => {
    const set = new Set(drivers.map((d) => d.depot).filter(Boolean));
    return Array.from(set).sort();
  }, [drivers]);

  const effectiveSearch = (localSearch || topbarSearch).trim().toLowerCase();

  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      if (effectiveSearch) {
        const matchId = d.driver_id.toLowerCase().includes(effectiveSearch);
        const matchName = d.name.toLowerCase().includes(effectiveSearch);
        if (!matchId && !matchName) return false;
      }
      if (depotFilter !== "all" && d.depot !== depotFilter) {
        return false;
      }
      if (dutyFilter !== "all") {
        const wantOnDuty = dutyFilter === "on_duty";
        if (Boolean(d.on_duty) !== wantOnDuty) return false;
      }
      if (licenceFilter !== "all" && d.licence_class !== licenceFilter) {
        return false;
      }
      if (availabilityFilter !== "all") {
        const wantAvail = availabilityFilter === "available";
        if (Boolean(d.is_available) !== wantAvail) return false;
      }
      return true;
    });
  }, [
    drivers,
    effectiveSearch,
    depotFilter,
    dutyFilter,
    licenceFilter,
    availabilityFilter,
  ]);

  const hasActiveFilters =
    localSearch.trim() !== "" ||
    depotFilter !== "all" ||
    dutyFilter !== "all" ||
    licenceFilter !== "all" ||
    availabilityFilter !== "all";

  const handleResetFilters = () => {
    setLocalSearch("");
    setDepotFilter("all");
    setDutyFilter("all");
    setLicenceFilter("all");
    setAvailabilityFilter("all");
  };

  return (
    <div className="drivers-page">
      <div className="drivers-header">
        <div>
          <h2 className="drivers-heading">Drivers Directory</h2>
          <p className="drivers-subheading">
            Monitor driver availability, depot assignments, licence classes, and
            daily shift hours.
          </p>
        </div>

        <button
          type="button"
          className="refresh-btn"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh Drivers"}
        </button>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <AlertCircle size={18} />
          <div className="error-banner-text">
            <strong>Failed to load drivers:</strong> {error}
          </div>
          <button type="button" className="error-retry-btn" onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      <div className="drivers-kpi-grid">
        <StatCard
          label="Total Drivers"
          value={drivers.length}
          subtitle="Registered in fleet"
          icon={Users}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Available Drivers"
          value={availableCount}
          subtitle="On duty & unassigned"
          icon={CheckCircle2}
          accent="teal"
          loading={loading}
        />
        <StatCard
          label="On-Duty Drivers"
          value={onDutyCount}
          subtitle={`${drivers.length - onDutyCount} off duty`}
          icon={UserCheck}
          accent="blue"
          loading={loading}
        />
        <StatCard
          label="HMV Licensed"
          value={hmvCount}
          subtitle="Eligible for >7,500 kg GVW"
          icon={ShieldCheck}
          accent="navy"
          loading={loading}
        />
        <StatCard
          label="Hazmat Certified"
          value={hazmatCount}
          subtitle="Approved for hazmat cargo"
          icon={Flame}
          accent="green"
          loading={loading}
        />
      </div>

      <section className="panel-card drivers-table-panel">
        <div className="drivers-toolbar">
          <div className="drivers-search-box">
            <Search size={15} className="drivers-search-icon" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search by Driver ID or Name..."
              aria-label="Search drivers by ID or name"
            />
          </div>

          <div className="drivers-filters">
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
              <span>Duty Status</span>
              <select
                value={dutyFilter}
                onChange={(e) => setDutyFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="on_duty">On Duty</option>
                <option value="off_duty">Off Duty</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Licence</span>
              <select
                value={licenceFilter}
                onChange={(e) => setLicenceFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="HMV">HMV</option>
                <option value="LMV">LMV</option>
              </select>
            </label>

            <label className="filter-group">
              <span>Availability</span>
              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
              >
                <option value="all">All</option>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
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
          <div className="drivers-skeleton-list">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="drivers-skeleton-row" />
            ))}
          </div>
        ) : filteredDrivers.length === 0 ? (
          <div className="table-empty">
            <Users size={30} className="table-empty-icon" />
            <p className="table-empty-title">No matching drivers found</p>
            <p className="table-empty-sub">
              {hasActiveFilters || effectiveSearch
                ? "Try adjusting your search or filter criteria."
                : "No drivers are currently stored in the database."}
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table drivers-table">
              <thead>
                <tr>
                  <th>Driver ID</th>
                  <th>Driver Name</th>
                  <th>Depot</th>
                  <th>Licence</th>
                  <th>Duty Status</th>
                  <th>Working Hours</th>
                  <th>Rating</th>
                  <th>Hazmat</th>
                  <th>Availability</th>
                  <th className="th-actions">Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrivers.map((driver) => (
                  <tr
                    key={driver.driver_id}
                    className="drivers-row-clickable"
                    onClick={() => setSelectedDriver(driver)}
                  >
                    <td className="cell-strong">{driver.driver_id}</td>
                    <td className="cell-strong">{driver.name}</td>
                    <td>
                      <span className="depot-tag">{driver.depot}</span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          driver.licence_class === "HMV"
                            ? "badge-assigned"
                            : "badge-standard"
                        }`}
                      >
                        {driver.licence_class}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          driver.on_duty ? "badge-completed" : "badge-standard"
                        }`}
                      >
                        {driver.on_duty ? "On Duty" : "Off Duty"}
                      </span>
                    </td>
                    <td>
                      {Number(driver.hours_driven_today).toFixed(1)} / 9.0 h
                    </td>
                    <td>
                      <span className="rating-cell">
                        <Star size={13} className="rating-star" />
                        {Number(driver.rating).toFixed(1)}
                      </span>
                    </td>
                    <td>
                      {driver.hazmat_certified ? (
                        <span className="badge badge-req-hazmat">
                          <Flame size={12} /> Certified
                        </span>
                      ) : (
                        <span className="req-none">No</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          driver.is_available
                            ? "badge-completed"
                            : "badge-cancelled"
                        }`}
                      >
                        {driver.is_available ? "Available" : "Unavailable"}
                      </span>
                    </td>
                    <td className="td-actions">
                      <button
                        type="button"
                        className="view-order-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDriver(driver);
                        }}
                        aria-label={`View details for ${driver.driver_id}`}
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
        )}
      </section>

      <DriverDetailModal
        driver={selectedDriver}
        onClose={() => setSelectedDriver(null)}
      />
    </div>
  );
}
