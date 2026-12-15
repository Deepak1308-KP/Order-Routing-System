import { useEffect } from "react";
import {
  Award,
  Clock,
  Flame,
  MapPin,
  ShieldCheck,
  Star,
  User,
  X,
} from "lucide-react";
import "./DriverDetailModal.css";

export default function DriverDetailModal({ driver, onClose }) {
  useEffect(() => {
    if (!driver) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [driver, onClose]);

  if (!driver) return null;

  const remainingHours = Math.max(
    0,
    9 - Number(driver.hours_driven_today || 0)
  ).toFixed(1);

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-modal-title"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <User size={20} />
            </div>
            <div>
              <h2 id="driver-modal-title" className="modal-title">
                {driver.name} ({driver.driver_id})
              </h2>
              <span className="modal-subtitle">
                Driver profile &amp; shift eligibility
              </span>
            </div>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close driver details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-badges-row">
            <span
              className={`badge ${
                driver.is_available ? "badge-completed" : "badge-cancelled"
              }`}
            >
              {driver.is_available ? "Available" : "Unavailable"}
            </span>
            <span
              className={`badge ${
                driver.on_duty ? "badge-assigned" : "badge-standard"
              }`}
            >
              {driver.on_duty ? "On Duty" : "Off Duty"}
            </span>
            {driver.hazmat_certified && (
              <span className="badge badge-req-hazmat">
                <Flame size={12} /> Hazmat Certified
              </span>
            )}
          </div>

          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">
                <MapPin size={13} /> Home Depot
              </span>
              <strong className="detail-value">{driver.depot}</strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <ShieldCheck size={13} /> Licence Class
              </span>
              <strong className="detail-value">{driver.licence_class}</strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Clock size={13} /> Hours Driven Today
              </span>
              <strong className="detail-value">
                {Number(driver.hours_driven_today).toFixed(1)} / 9.0 h
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Award size={13} /> Remaining Shift Limit
              </span>
              <strong className="detail-value">{remainingHours} h</strong>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">
                <Star size={13} /> Driver Rating
              </span>
              <strong className="detail-value">
                {Number(driver.rating).toFixed(1)} / 5.0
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
