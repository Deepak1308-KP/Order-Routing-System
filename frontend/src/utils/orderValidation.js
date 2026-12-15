export const EMPTY_ORDER_FORM = {
  order_id: "",
  customer: "",
  pickup_lat: "",
  pickup_lon: "",
  drop_lat: "",
  drop_lon: "",
  weight_kg: "",
  volume_m3: "",
  temp_controlled: false,
  hazmat: false,
  priority: "standard",
};

export function validateOrderForm(form) {
  const errors = {};

  if (!form.order_id.trim()) {
    errors.order_id = "Order ID is required.";
  } else if (form.order_id.trim().length > 64) {
    errors.order_id = "Order ID must be 64 characters or fewer.";
  }

  if (!form.customer.trim()) {
    errors.customer = "Customer name is required.";
  } else if (form.customer.trim().length > 120) {
    errors.customer = "Customer name must be 120 characters or fewer.";
  }

  const plat = Number(form.pickup_lat);
  if (form.pickup_lat === "" || Number.isNaN(plat) || plat < -90 || plat > 90) {
    errors.pickup_lat = "Enter a valid latitude between -90 and 90.";
  }

  const plon = Number(form.pickup_lon);
  if (form.pickup_lon === "" || Number.isNaN(plon) || plon < -180 || plon > 180) {
    errors.pickup_lon = "Enter a valid longitude between -180 and 180.";
  }

  const dlat = Number(form.drop_lat);
  if (form.drop_lat === "" || Number.isNaN(dlat) || dlat < -90 || dlat > 90) {
    errors.drop_lat = "Enter a valid latitude between -90 and 90.";
  }

  const dlon = Number(form.drop_lon);
  if (form.drop_lon === "" || Number.isNaN(dlon) || dlon < -180 || dlon > 180) {
    errors.drop_lon = "Enter a valid longitude between -180 and 180.";
  }

  const weight = Number(form.weight_kg);
  if (form.weight_kg === "" || Number.isNaN(weight) || weight < 0.01) {
    errors.weight_kg = "Weight must be at least 0.01 kg.";
  }

  const volume = Number(form.volume_m3);
  if (form.volume_m3 === "" || Number.isNaN(volume) || volume < 0.01) {
    errors.volume_m3 = "Volume must be at least 0.01 m³.";
  }

  if (form.priority !== "standard" && form.priority !== "express") {
    errors.priority = "Priority must be Standard or Express.";
  }

  return errors;
}

export function toOrderPayload(form) {
  return {
    order_id: form.order_id.trim(),
    customer: form.customer.trim(),
    pickup_lat: Number(form.pickup_lat),
    pickup_lon: Number(form.pickup_lon),
    drop_lat: Number(form.drop_lat),
    drop_lon: Number(form.drop_lon),
    weight_kg: Number(form.weight_kg),
    volume_m3: Number(form.volume_m3),
    temp_controlled: Boolean(form.temp_controlled),
    hazmat: Boolean(form.hazmat),
    priority: form.priority,
  };
}
