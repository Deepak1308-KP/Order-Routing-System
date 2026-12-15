import { useEffect } from "react";
import {
  Award,
  Calendar,
  ClipboardList,
  Clock,
  MapPin,
  Route,
  Truck,
  User,
  X,
} from "lucide-react";
import "./AssignmentDetailModal.css";

export default function AssignmentDetailModal({ assignment, onClose }) {
  useEffect(() => {
    if (!assignment) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [assignment, onClose]);

  if (!assignment) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="assignment-modal-title"
    >
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <ClipboardList size={20} />
            </div>
            <div>
              <h2 id="assignment-modal-title" className="modal-title">
                Assignment — {assignment.order_id}
              </h2>
              <span className="modal-subtitle">
                {assignment.customer} • Dispatch record #{assignment.id}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close assignment details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-badges-row">
            <span className={`badge badge-${assignment.priority}`}>
              {assignment.priority} priority
            </span>
            <span className={`badge badge-${assignment.status}`}>
              {assignment.status}
            </span>
            <span className="depot-tag">{assignment.depot}</span>
          </div>

          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">
                <User size={13} /> Driver
              </span>
              <strong className="detail-value">
                {assignment.driver?.driver_id} — {assignment.driver?.name}
              </strong>
              <span className="cell-muted">
                {assignment.driver?.licence_class} • Rating{" "}
                {assignment.driver?.rating}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Truck size={13} /> Truck
              </span>
              <strong className="detail-value">
                {assignment.truck?.truck_id} ({assignment.truck?.truck_type})
              </strong>
              <span className="cell-muted">
                {assignment.truck?.capacity_kg} kg •{" "}
                {assignment.truck?.capacity_m3} m³
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Route size={13} /> Distance
              </span>
              <strong className="detail-value">
                {Number(assignment.distance_km).toFixed(2)} km
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Clock size={13} /> Estimated Hours
              </span>
              <strong className="detail-value">
                {Number(assignment.estimated_hours).toFixed(2)} h
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Award size={13} /> Routing Score
              </span>
              <strong className="detail-value">
                {Number(assignment.score).toFixed(2)}
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Calendar size={13} /> Last Updated
              </span>
              <strong className="detail-value">
                {assignment.updated_at
                  ? new Date(assignment.updated_at).toLocaleString()
                  : "—"}
              </strong>
            </div>

            {assignment.reason && (
              <div className="detail-item detail-item-full">
                <span className="detail-label">
                  <MapPin size={13} /> Selection Reason
                </span>
                <p className="assignment-reason-text">{assignment.reason}</p>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="modal-done-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
