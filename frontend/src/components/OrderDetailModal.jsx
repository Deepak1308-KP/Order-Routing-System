import { useEffect } from "react";
import {
  Box,
  Calendar,
  Flame,
  MapPin,
  Package,
  Snowflake,
  User,
  Weight,
  X,
} from "lucide-react";
import "./OrderDetailModal.css";

export default function OrderDetailModal({ order, onClose }) {
  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <div className="modal-icon-box">
              <Package size={20} />
            </div>
            <div>
              <h2 id="order-modal-title" className="modal-title">
                Order {order.order_id}
              </h2>
              <span className="modal-subtitle">
                Full shipment specifications from database
              </span>
            </div>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close order details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-badges-row">
            <span className={`badge badge-${order.priority}`}>
              {order.priority} priority
            </span>
            <span
              className={`badge ${
                order.assignment_status && order.assignment_status !== "unassigned"
                  ? `badge-${order.assignment_status}`
                  : "badge-standard"
              }`}
            >
              {order.assignment_status || "unassigned"}
            </span>
            {order.temp_controlled && (
              <span className="badge badge-req-temp">
                <Snowflake size={12} />
                Temperature Controlled
              </span>
            )}
            {order.hazmat && (
              <span className="badge badge-req-hazmat">
                <Flame size={12} />
                Hazmat
              </span>
            )}
            {!order.temp_controlled && !order.hazmat && (
              <span className="badge badge-standard">Standard Handling</span>
            )}
          </div>

          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">
                <User size={13} /> Customer
              </span>
              <strong className="detail-value">{order.customer}</strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Calendar size={13} /> Created At
              </span>
              <strong className="detail-value">
                {order.created_at
                  ? new Date(order.created_at).toLocaleString()
                  : "—"}
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Weight size={13} /> Weight
              </span>
              <strong className="detail-value">
                {Number(order.weight_kg).toLocaleString()} kg
              </strong>
            </div>

            <div className="detail-item">
              <span className="detail-label">
                <Box size={13} /> Volume
              </span>
              <strong className="detail-value">
                {Number(order.volume_m3).toFixed(1)} m³
              </strong>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">
                <MapPin size={13} /> Pickup Coordinates
              </span>
              <strong className="detail-value detail-coords">
                {Number(order.pickup_lat).toFixed(4)},{" "}
                {Number(order.pickup_lon).toFixed(4)}
              </strong>
            </div>

            <div className="detail-item detail-item-full">
              <span className="detail-label">
                <MapPin size={13} /> Drop Coordinates
              </span>
              <strong className="detail-value detail-coords">
                {Number(order.drop_lat).toFixed(4)},{" "}
                {Number(order.drop_lon).toFixed(4)}
              </strong>
            </div>

            {order.assigned_driver && order.assigned_truck && (
              <div className="detail-item detail-item-full">
                <span className="detail-label">Assigned Fleet</span>
                <strong className="detail-value">
                  {order.assigned_driver.driver_id} ({order.assigned_driver.name}) •{" "}
                  {order.assigned_truck.truck_id} ({order.assigned_truck.truck_type})
                </strong>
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
