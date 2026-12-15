import { useState } from "react";
import {
  AlertCircle,
  Layers,
  Loader2,
  Navigation,
  Plus,
  RotateCcw,
  Send,
  Trash2,
} from "lucide-react";
import { routeBatchOrders, routeSingleOrder } from "../api/routingApi";
import RoutingResultCard from "../components/RoutingResultCard";
import {
  EMPTY_ORDER_FORM,
  toOrderPayload,
  validateOrderForm,
} from "../utils/orderValidation";
import "./RouteOrdersPage.css";

function OrderFieldsForm({ form, errors, onChange, disabled }) {
  return (
    <div className="order-form-grid">
      <div className="form-field">
        <label htmlFor="order_id">Order ID *</label>
        <input
          id="order_id"
          type="text"
          value={form.order_id}
          onChange={(e) => onChange("order_id", e.target.value)}
          placeholder="e.g. O1001"
          disabled={disabled}
        />
        {errors.order_id && <span className="field-error">{errors.order_id}</span>}
      </div>

      <div className="form-field">
        <label htmlFor="customer">Customer Name *</label>
        <input
          id="customer"
          type="text"
          value={form.customer}
          onChange={(e) => onChange("customer", e.target.value)}
          placeholder="e.g. Acme Retail"
          disabled={disabled}
        />
        {errors.customer && <span className="field-error">{errors.customer}</span>}
      </div>

      <div className="form-field">
        <label htmlFor="pickup_lat">Pickup Latitude *</label>
        <input
          id="pickup_lat"
          type="number"
          step="any"
          value={form.pickup_lat}
          onChange={(e) => onChange("pickup_lat", e.target.value)}
          placeholder="e.g. 28.6139"
          disabled={disabled}
        />
        {errors.pickup_lat && (
          <span className="field-error">{errors.pickup_lat}</span>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="pickup_lon">Pickup Longitude *</label>
        <input
          id="pickup_lon"
          type="number"
          step="any"
          value={form.pickup_lon}
          onChange={(e) => onChange("pickup_lon", e.target.value)}
          placeholder="e.g. 77.2090"
          disabled={disabled}
        />
        {errors.pickup_lon && (
          <span className="field-error">{errors.pickup_lon}</span>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="drop_lat">Drop Latitude *</label>
        <input
          id="drop_lat"
          type="number"
          step="any"
          value={form.drop_lat}
          onChange={(e) => onChange("drop_lat", e.target.value)}
          placeholder="e.g. 28.7041"
          disabled={disabled}
        />
        {errors.drop_lat && <span className="field-error">{errors.drop_lat}</span>}
      </div>

      <div className="form-field">
        <label htmlFor="drop_lon">Drop Longitude *</label>
        <input
          id="drop_lon"
          type="number"
          step="any"
          value={form.drop_lon}
          onChange={(e) => onChange("drop_lon", e.target.value)}
          placeholder="e.g. 77.1025"
          disabled={disabled}
        />
        {errors.drop_lon && <span className="field-error">{errors.drop_lon}</span>}
      </div>

      <div className="form-field">
        <label htmlFor="weight_kg">Weight (kg) *</label>
        <input
          id="weight_kg"
          type="number"
          step="any"
          min="0.01"
          value={form.weight_kg}
          onChange={(e) => onChange("weight_kg", e.target.value)}
          placeholder="e.g. 450"
          disabled={disabled}
        />
        {errors.weight_kg && (
          <span className="field-error">{errors.weight_kg}</span>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="volume_m3">Volume (m³) *</label>
        <input
          id="volume_m3"
          type="number"
          step="any"
          min="0.01"
          value={form.volume_m3}
          onChange={(e) => onChange("volume_m3", e.target.value)}
          placeholder="e.g. 2.5"
          disabled={disabled}
        />
        {errors.volume_m3 && (
          <span className="field-error">{errors.volume_m3}</span>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="priority">Priority *</label>
        <select
          id="priority"
          value={form.priority}
          onChange={(e) => onChange("priority", e.target.value)}
          disabled={disabled}
        >
          <option value="standard">Standard</option>
          <option value="express">Express</option>
        </select>
        {errors.priority && <span className="field-error">{errors.priority}</span>}
      </div>

      <div className="form-field form-checkboxes">
        <span className="checkbox-group-label">Special Requirements</span>
        <div className="checkbox-row">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.temp_controlled}
              onChange={(e) => onChange("temp_controlled", e.target.checked)}
              disabled={disabled}
            />
            <span>Temperature-controlled</span>
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.hazmat}
              onChange={(e) => onChange("hazmat", e.target.checked)}
              disabled={disabled}
            />
            <span>Hazmat</span>
          </label>
        </div>
      </div>
    </div>
  );
}

export default function RouteOrdersPage({ dashboard }) {
  const [mode, setMode] = useState("single");

  // Single order state
  const [singleForm, setSingleForm] = useState(EMPTY_ORDER_FORM);
  const [singleErrors, setSingleErrors] = useState({});
  const [singleLoading, setSingleLoading] = useState(false);
  const [singleApiError, setSingleApiError] = useState(null);
  const [singleResult, setSingleResult] = useState(null);

  // Batch order state
  const [batchForm, setBatchForm] = useState(EMPTY_ORDER_FORM);
  const [batchErrors, setBatchErrors] = useState({});
  const [batchQueue, setBatchQueue] = useState([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchApiError, setBatchApiError] = useState(null);
  const [batchResponse, setBatchResponse] = useState(null);

  const handleSingleChange = (field, value) => {
    setSingleForm((prev) => ({ ...prev, [field]: value }));
    if (singleErrors[field]) {
      setSingleErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleBatchFieldChange = (field, value) => {
    setBatchForm((prev) => ({ ...prev, [field]: value }));
    if (batchErrors[field]) {
      setBatchErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    setSingleApiError(null);
    setSingleResult(null);

    const validation = validateOrderForm(singleForm);
    if (Object.keys(validation).length > 0) {
      setSingleErrors(validation);
      return;
    }

    setSingleLoading(true);
    try {
      const data = await routeSingleOrder(toOrderPayload(singleForm));
      setSingleResult(data);
      if (data?.routed) {
        setSingleForm(EMPTY_ORDER_FORM);
        setSingleErrors({});
      }
      dashboard?.refresh?.();
    } catch (err) {
      const resp = err?.response;
      if (resp?.data && typeof resp.data.routed === "boolean") {
        setSingleResult(resp.data);
      } else {
        const msg =
          resp?.data?.error ||
          err?.message ||
          "Unable to route order. Please try again.";
        setSingleApiError(msg);
      }
    } finally {
      setSingleLoading(false);
    }
  };

  const handleAddToBatch = (e) => {
    e.preventDefault();
    setBatchApiError(null);

    const validation = validateOrderForm(batchForm);
    const trimmedId = batchForm.order_id.trim();
    if (
      trimmedId &&
      batchQueue.some((item) => item.order_id.toLowerCase() === trimmedId.toLowerCase())
    ) {
      validation.order_id = `Order '${trimmedId}' is already in the batch queue.`;
    }

    if (Object.keys(validation).length > 0) {
      setBatchErrors(validation);
      return;
    }

    setBatchQueue((prev) => [...prev, toOrderPayload(batchForm)]);
    setBatchForm(EMPTY_ORDER_FORM);
    setBatchErrors({});
  };

  const handleRemoveFromBatch = (orderId) => {
    setBatchQueue((prev) => prev.filter((item) => item.order_id !== orderId));
  };

  const handleSubmitBatch = async () => {
    if (batchQueue.length === 0) return;
    setBatchApiError(null);
    setBatchResponse(null);
    setBatchLoading(true);

    try {
      const data = await routeBatchOrders(batchQueue);
      setBatchResponse(data);
      dashboard?.refresh?.();
    } catch (err) {
      const resp = err?.response;
      const msg =
        resp?.data?.error ||
        err?.message ||
        "Batch routing failed. Please review your orders and try again.";
      setBatchApiError(msg);
    } finally {
      setBatchLoading(false);
    }
  };

  return (
    <div className="route-orders-page">
      <div className="route-orders-header">
        <div>
          <h2 className="route-orders-heading">Route Orders</h2>
          <p className="route-orders-subheading">
            Dispatch single orders or prioritized batches against the 8 hard
            routing rules and fleet availability.
          </p>
        </div>

        <div className="mode-tabs" role="tablist" aria-label="Routing mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "single"}
            className={`mode-tab-btn ${mode === "single" ? "is-active" : ""}`}
            onClick={() => setMode("single")}
          >
            <Navigation size={15} />
            <span>Single Order</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "batch"}
            className={`mode-tab-btn ${mode === "batch" ? "is-active" : ""}`}
            onClick={() => setMode("batch")}
          >
            <Layers size={15} />
            <span>Batch Routing ({batchQueue.length})</span>
          </button>
        </div>
      </div>

      {mode === "single" ? (
        <div className="route-single-layout">
          <form className="panel-card route-form-card" onSubmit={handleSingleSubmit} noValidate>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Single Order Dispatch</h3>
                <p className="panel-subtitle">
                  Submits directly to <code>POST /orders/route</code>
                </p>
              </div>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setSingleForm(EMPTY_ORDER_FORM);
                  setSingleErrors({});
                  setSingleApiError(null);
                  setSingleResult(null);
                }}
                disabled={singleLoading}
              >
                <RotateCcw size={14} />
                Reset
              </button>
            </div>

            <OrderFieldsForm
              form={singleForm}
              errors={singleErrors}
              onChange={handleSingleChange}
              disabled={singleLoading}
            />

            <div className="form-actions">
              <button
                type="submit"
                className="primary-btn"
                disabled={singleLoading}
              >
                {singleLoading ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    <span>Routing Order...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Route Order</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {singleApiError && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <div className="error-banner-text">
                <strong>Request Error:</strong> {singleApiError}
              </div>
            </div>
          )}

          {singleResult && <RoutingResultCard result={singleResult} />}
        </div>
      ) : (
        <div className="route-batch-layout">
          <form className="panel-card route-form-card" onSubmit={handleAddToBatch} noValidate>
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Add Order to Batch</h3>
                <p className="panel-subtitle">
                  Express and resource-constrained orders are prioritized
                  automatically on submission.
                </p>
              </div>
            </div>

            <OrderFieldsForm
              form={batchForm}
              errors={batchErrors}
              onChange={handleBatchFieldChange}
              disabled={batchLoading}
            />

            <div className="form-actions">
              <button
                type="submit"
                className="secondary-btn secondary-btn-teal"
                disabled={batchLoading}
              >
                <Plus size={16} />
                <span>Add to Batch Queue</span>
              </button>
            </div>
          </form>

          <section className="panel-card">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">
                  Batch Queue ({batchQueue.length} order{batchQueue.length === 1 ? "" : "s"})
                </h3>
                <p className="panel-subtitle">
                  Review queued orders before submitting to{" "}
                  <code>POST /orders/route-batch</code>
                </p>
              </div>

              <div className="batch-header-actions">
                {batchQueue.length > 0 && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      setBatchQueue([]);
                      setBatchResponse(null);
                      setBatchApiError(null);
                    }}
                    disabled={batchLoading}
                  >
                    Clear Queue
                  </button>
                )}
                <button
                  type="button"
                  className="primary-btn"
                  disabled={batchQueue.length === 0 || batchLoading}
                  onClick={handleSubmitBatch}
                >
                  {batchLoading ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      <span>Routing Batch...</span>
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      <span>Submit Batch</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {batchQueue.length === 0 ? (
              <div className="table-empty">
                <Layers size={28} className="table-empty-icon" />
                <p className="table-empty-title">Batch queue is empty</p>
                <p className="table-empty-sub">
                  Use the form above to validate and add multiple orders to this
                  batch.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Weight / Vol</th>
                      <th>Priority</th>
                      <th>Requirements</th>
                      <th className="th-actions">Remove</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchQueue.map((item) => (
                      <tr key={item.order_id}>
                        <td className="cell-strong">{item.order_id}</td>
                        <td>{item.customer}</td>
                        <td>
                          {item.weight_kg} kg • {item.volume_m3} m³
                        </td>
                        <td>
                          <span className={`badge badge-${item.priority}`}>
                            {item.priority}
                          </span>
                        </td>
                        <td>
                          {[
                            item.temp_controlled ? "Temp" : null,
                            item.hazmat ? "Hazmat" : null,
                          ]
                            .filter(Boolean)
                            .join(", ") || "Standard"}
                        </td>
                        <td className="td-actions">
                          <button
                            type="button"
                            className="remove-row-btn"
                            onClick={() => handleRemoveFromBatch(item.order_id)}
                            disabled={batchLoading}
                            aria-label={`Remove ${item.order_id}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {batchApiError && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <div className="error-banner-text">
                <strong>Batch Error:</strong> {batchApiError}
              </div>
            </div>
          )}

          {batchResponse && (
            <div className="batch-results-section">
              <div className="batch-summary-bar">
                <div className="batch-stat">
                  <span>Total</span>
                  <strong>{batchResponse.total}</strong>
                </div>
                <div className="batch-stat batch-stat-ok">
                  <span>Routed</span>
                  <strong>{batchResponse.routed_count}</strong>
                </div>
                <div className="batch-stat batch-stat-fail">
                  <span>Failed</span>
                  <strong>{batchResponse.failed_count}</strong>
                </div>
              </div>

              <div className="batch-results-list">
                {batchResponse.results.map((res, idx) => (
                  <RoutingResultCard
                    key={res.assignment?.order_id || res.order_id || idx}
                    result={res}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
