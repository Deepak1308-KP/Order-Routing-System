import { useEffect } from "react";
import {
  Box,
  Flame,
  Gauge,
  MapPin,
  ShieldCheck,
  Snowflake,
  Truck,
  Weight,
  X,
} from "lucide-react";
import "./TruckDetailModal.css";

export default function TruckDetailModal({ truck, onClose }) {
  useEffect(() => {
    if (!truck) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [truck, onClose]);

  if (!truck) return null;

  const requiresHmv = Number(truck.gvw_kg) > 7500;
  const statusLabel =
    truck.status !== "available"
      ? "Maintenance"
      : truck.is_available
      ? "Available"
      : "Assigned";
  const statusClass =
    truck.status !== "available"
      ? "badge-express"
      : truck.is_available
      ? "badge-completed"
      : "badge-assigned";

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="truck-modal-title"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <Truck size={20} />
            </div>
            <div>
              <h2 id="truck-modal-title" className="modal-title">
                Truck {truck.truck_id} ({truck.truck_type})
              </h2>
              <span className="modal-subtitle">
                Vehicle specifications &amp; fleet eligibility
              </span>
            </div>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close truck details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-badges-row">
            <span className={`badge ${statusClass}`}>{statusLabel}</span>
            {truck.refrigerated && (
              <span className="badge badge-req-temp">
                <Snowflake size={12} /> Refrigerated
              </span>
            )}
            {truck.hazmat_approved && (
              <span className="badge badge-req-hazmat">
                <Flame size={12} /> Hazmat Approved
              </span>
            )}
          </div>

          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">
                <MapPin size={13} /> Home Depot
              </span>
              <strong className="detail-value">{truck.depot}</strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Truck size={13} /> Vehicle Class
              </span>
              <strong className="detail-value">{truck.truck_type}</strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Weight size={13} /> Load Capacity
              </span>
              <strong className="detail-value">
                {Number(truck.capacity_kg).toLocaleString()} kg
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Box size={13} /> Volume Capacity
              </span>
              <strong className="detail-value">
                {Number(truck.capacity_m3).toFixed(1)} m³
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Gauge size={13} /> Gross Vehicle Weight
              </span>
              <strong className="detail-value">
                {Number(truck.gvw_kg).toLocaleString()} kg
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <ShieldCheck size={13} /> Licence Required
              </span>
              <strong className="detail-value">
                {requiresHmv ? "HMV (>7,500 kg)" : "LMV or HMV"}
              </strong>
            </div>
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
