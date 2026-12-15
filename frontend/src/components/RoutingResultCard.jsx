import {
  Award,
  CheckCircle2,
  Clock,
  MapPin,
  Route,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import "./RoutingResultCard.css";

export default function RoutingResultCard({ result }) {
  if (!result) return null;

  if (!result.routed) {
    return (
      <div className="routing-result-card routing-result-fail">
        <div className="result-header">
          <div className="result-status-wrap">
            <XCircle size={20} className="result-icon-fail" />
            <div>
              <h3 className="result-title">
                Routing Failed — {result.order_id}
              </h3>
              <p className="result-subtitle">{result.message}</p>
            </div>
          </div>
          <span className="badge badge-cancelled">Unroutable</span>
        </div>

        {Array.isArray(result.failure_reasons) &&
          result.failure_reasons.length > 0 && (
            <div className="failure-reasons-box">
              <span className="failure-reasons-label">Blocking Rules</span>
              <ul className="failure-reasons-list">
                {result.failure_reasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
      </div>
    );
  }

  const a = result.assignment;
  return (
    <div className="routing-result-card routing-result-success">
      <div className="result-header">
        <div className="result-status-wrap">
          <CheckCircle2 size={20} className="result-icon-success" />
          <div>
            <h3 className="result-title">
              Order {a.order_id} Routed
            </h3>
            <p className="result-subtitle">{result.message}</p>
          </div>
        </div>
        <div className="result-header-badges">
          <span className={`badge badge-${a.priority}`}>{a.priority}</span>
          <span className="badge badge-completed">{a.status}</span>
        </div>
      </div>

      <div className="result-metrics-grid">
        <div className="result-metric">
          <span className="result-metric-label">
            <User size={13} /> Assigned Driver
          </span>
          <strong className="result-metric-val">
            {a.driver?.driver_id} — {a.driver?.name}
          </strong>
          <span className="result-metric-sub">
            {a.driver?.licence_class} • Rating {a.driver?.rating}
          </span>
        </div>

        <div className="result-metric">
          <span className="result-metric-label">
            <Truck size={13} /> Assigned Truck
          </span>
          <strong className="result-metric-val">
            {a.truck?.truck_id} ({a.truck?.truck_type})
          </strong>
          <span className="result-metric-sub">
            {a.truck?.capacity_kg} kg • {a.truck?.capacity_m3} m³
          </span>
        </div>

        <div className="result-metric">
          <span className="result-metric-label">
            <MapPin size={13} /> Depot
          </span>
          <strong className="result-metric-val">{a.depot}</strong>
          <span className="result-metric-sub">Dispatch hub</span>
        </div>

        <div className="result-metric">
          <span className="result-metric-label">
            <Route size={13} /> Distance
          </span>
          <strong className="result-metric-val">
            {Number(a.distance_km).toFixed(2)} km
          </strong>
          <span className="result-metric-sub">Depot → Pickup → Drop</span>
        </div>

        <div className="result-metric">
          <span className="result-metric-label">
            <Clock size={13} /> Estimated Hours
          </span>
          <strong className="result-metric-val">
            {Number(a.estimated_hours).toFixed(2)} h
          </strong>
          <span className="result-metric-sub">Includes 0.5h handling</span>
        </div>

        <div className="result-metric">
          <span className="result-metric-label">
            <Award size={13} /> Routing Score
          </span>
          <strong className="result-metric-val">
            {Number(a.score).toFixed(2)}
          </strong>
          <span className="result-metric-sub">Dispatcher rank score</span>
        </div>
      </div>

      {a.reason && (
        <div className="result-reason-box">
          <span className="result-reason-label">Selection Reason</span>
          <p className="result-reason-text">{a.reason}</p>
        </div>
      )}
    </div>
  );
}
