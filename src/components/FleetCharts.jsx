import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./FleetCharts.css";

function buildDepotDriverData(drivers) {
  const byDepot = {};
  drivers.forEach((d) => {
    const code = d.depot || "N/A";
    if (!byDepot[code]) {
      byDepot[code] = { depot: code, Available: 0, Assigned: 0, "Off Duty": 0 };
    }
    if (!d.on_duty) {
      byDepot[code]["Off Duty"] += 1;
    } else if (d.is_available) {
      byDepot[code].Available += 1;
    } else {
      byDepot[code].Assigned += 1;
    }
  });
  return Object.values(byDepot).sort((a, b) => a.depot.localeCompare(b.depot));
}

function buildDepotTruckData(trucks) {
  const byDepot = {};
  trucks.forEach((t) => {
    const code = t.depot || "N/A";
    if (!byDepot[code]) {
      byDepot[code] = { depot: code, Available: 0, Assigned: 0, Maintenance: 0 };
    }
    if (t.status !== "available") {
      byDepot[code].Maintenance += 1;
    } else if (t.is_available) {
      byDepot[code].Available += 1;
    } else {
      byDepot[code].Assigned += 1;
    }
  });
  return Object.values(byDepot).sort((a, b) => a.depot.localeCompare(b.depot));
}

export default function FleetCharts({
  drivers,
  trucks,
  activeCount,
  completedCount,
  cancelledCount,
  totalAssignments,
  loading,
  theme = "light",
}) {
  const driverData = buildDepotDriverData(drivers);
  const truckData = buildDepotTruckData(trucks);

  const isDark = theme === "dark";
  const gridColor = isDark ? "#1f2e47" : "#e2e8f0";
  const axisColor = isDark ? "#94a3b8" : "#64748b";
  const tooltipStyle = {
    backgroundColor: isDark ? "#162238" : "#ffffff",
    borderColor: isDark ? "#2d4061" : "#e2e8f0",
    borderRadius: "10px",
    color: isDark ? "#f1f5f9" : "#0f172a",
    boxShadow: isDark
      ? "0 8px 24px rgba(0,0,0,0.4)"
      : "0 4px 12px rgba(15,23,42,0.08)",
  };

  const routedTotal = activeCount + completedCount;
  const pct = (count) =>
    totalAssignments > 0 ? Math.round((count / totalAssignments) * 100) : 0;

  return (
    <div className="charts-grid">
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Driver Availability by Depot</h2>
            <p className="panel-subtitle">
              Live duty and assignment status ({drivers.length} drivers)
            </p>
          </div>
        </div>
        <div className="chart-container">
          {loading ? (
            <div className="chart-placeholder">Loading driver metrics...</div>
          ) : driverData.length === 0 ? (
            <div className="chart-placeholder">No driver records available.</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={driverData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridColor}
                  vertical={false}
                />
                <XAxis dataKey="depot" tick={{ fill: axisColor, fontSize: 12 }} />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: axisColor, fontSize: 12 }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: "12px", color: axisColor }} />
                <Bar dataKey="Available" stackId="a" fill="#0d9488" animationDuration={450} />
                <Bar
                  dataKey="Assigned"
                  stackId="a"
                  fill={isDark ? "#38bdf8" : "#1e3a5f"}
                  animationDuration={450}
                />
                <Bar
                  dataKey="Off Duty"
                  stackId="a"
                  fill={isDark ? "#475569" : "#cbd5e1"}
                  radius={[4, 4, 0, 0]}
                  animationDuration={450}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Truck Availability by Depot</h2>
            <p className="panel-subtitle">
              Fleet readiness and maintenance ({trucks.length} trucks)
            </p>
          </div>
        </div>
        <div className="chart-container">
          {loading ? (
            <div className="chart-placeholder">Loading truck metrics...</div>
          ) : truckData.length === 0 ? (
            <div className="chart-placeholder">No truck records available.</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={truckData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridColor}
                  vertical={false}
                />
                <XAxis dataKey="depot" tick={{ fill: axisColor, fontSize: 12 }} />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: axisColor, fontSize: 12 }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: "12px", color: axisColor }} />
                <Bar dataKey="Available" stackId="b" fill="#14b8a6" animationDuration={450} />
                <Bar
                  dataKey="Assigned"
                  stackId="b"
                  fill={isDark ? "#38bdf8" : "#0b1f33"}
                  animationDuration={450}
                />
                <Bar
                  dataKey="Maintenance"
                  stackId="b"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                  animationDuration={450}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="panel-card summary-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Order Routing Summary</h2>
            <p className="panel-subtitle">Assignment lifecycle breakdown</p>
          </div>
        </div>

        {loading ? (
          <div className="chart-placeholder">Loading routing summary...</div>
        ) : (
          <div className="summary-list">
            <div className="summary-highlight">
              <span className="summary-highlight-label">Active + Completed</span>
              <strong className="summary-highlight-value">{routedTotal}</strong>
            </div>

            <div className="summary-row">
              <div className="summary-row-top">
                <span>Active Assignments</span>
                <strong>
                  {activeCount} ({pct(activeCount)}%)
                </strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill progress-fill-navy"
                  style={{ width: `${pct(activeCount)}%` }}
                />
              </div>
            </div>

            <div className="summary-row">
              <div className="summary-row-top">
                <span>Completed Deliveries</span>
                <strong>
                  {completedCount} ({pct(completedCount)}%)
                </strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill progress-fill-teal"
                  style={{ width: `${pct(completedCount)}%` }}
                />
              </div>
            </div>

            <div className="summary-row">
              <div className="summary-row-top">
                <span>Cancelled Assignments</span>
                <strong>
                  {cancelledCount} ({pct(cancelledCount)}%)
                </strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill progress-fill-slate"
                  style={{ width: `${pct(cancelledCount)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
