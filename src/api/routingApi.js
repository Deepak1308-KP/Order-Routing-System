import api from "./axios";

export const getHealth = async () => {
  const { data } = await api.get("/health");
  return data;
};

export const getOrders = async () => {
  const { data } = await api.get("/orders");
  return data;
};

export const getDrivers = async (availableOnly = false) => {
  const params = availableOnly ? { available: "true" } : undefined;
  const { data } = await api.get("/drivers", { params });
  return data;
};

export const getTrucks = async (availableOnly = false) => {
  const params = availableOnly ? { available: "true" } : undefined;
  const { data } = await api.get("/trucks", { params });
  return data;
};

export const getAssignments = async (status = null) => {
  const params = status ? { status } : undefined;
  const { data } = await api.get("/assignments", { params });
  return data;
};

export const routeSingleOrder = async (orderPayload) => {
  const { data } = await api.post("/orders/route", orderPayload);
  return data;
};

export const routeBatchOrders = async (orders) => {
  const { data } = await api.post("/orders/route-batch", orders);
  return data;
};

export const cancelAssignment = async (orderId) => {
  const { data } = await api.delete(`/assignments/${encodeURIComponent(orderId)}`);
  return data;
};

export const completeAssignment = async (orderId) => {
  const { data } = await api.post(
    `/assignments/${encodeURIComponent(orderId)}/complete`
  );
  return data;
};
