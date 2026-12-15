import { ClipboardList } from "lucide-react";
import "./RecentAssignmentsTable.css";

export default function RecentAssignmentsTable({ assignments, loading, searchQuery }) {
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? assignments.filter((a) => {
        const haystack = [
          a.order_id,
          a.customer,
          a.depot,
          a.status,
          a.priority,
          a.driver?.driver_id,
          a.driver?.name,
          a.truck?.truck_id,
          a.truck?.truck_type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      })
    : assignments;

  const rows = filtered.slice(0, 10);

  return (
    <section className="panel-card table-card">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Recent Assignments</h2>
          <p className="panel-subtitle">
            {query
              ? `Showing ${rows.length} matching record(s) for "${searchQuery}"`
              : `Latest ${rows.length} of ${assignments.length} assignment record(s)`}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="table-state">Loading recent assignments...</div>
      ) : rows.length === 0 ? (
        <div className="table-empty">
          <ClipboardList size={30} className="table-empty-icon" />
          <p className="table-empty-title">
            {query ? "No matching assignments found" : "No assignments yet"}
          </p>
          <p className="table-empty-sub">
            {query
              ? "Try clearing the search bar or searching by a different order ID, driver, or depot."
              : "Routed orders will appear here once dispatched through the API."}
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
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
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
                      <span className="cell-strong">{item.driver?.driver_id}</span>
                      <span className="cell-muted">{item.driver?.name}</span>
                    </div>
                  </td>
                  <td>
                    <div className="cell-stack">
                      <span className="cell-strong">{item.truck?.truck_id}</span>
                      <span className="cell-muted">{item.truck?.truck_type}</span>
                    </div>
                  </td>
                  <td>{Number(item.distance_km).toFixed(1)} km</td>
                  <td>{Number(item.estimated_hours).toFixed(2)} h</td>
                  <td>
                    <span className={`badge badge-${item.status}`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
