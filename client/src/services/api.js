// src/services/api.js
import axios from "axios";

const BASE = import.meta.env.VITE_API_BASE || "/api";

const api = axios.create({ baseURL: BASE, timeout: 10_000 });

// ---- Vehicles ----
export const getLiveCounts = (cameraId = "cam-01") =>
  api.get("/vehicles/live", { params: { cameraId } }).then((r) => r.data.data);

export const getRecentEvents = (cameraId = "cam-01", limit = 20) =>
  api
    .get("/vehicles/recent", { params: { cameraId, limit } })
    .then((r) => r.data.data);

// ---- Analytics ----
export const getHourlyTraffic = (cameraId = "cam-01", date) =>
  api
    .get("/analytics/hourly", { params: { cameraId, date } })
    .then((r) => r.data.data);

export const getDailySummary = (cameraId = "cam-01", date) =>
  api
    .get("/analytics/summary", { params: { cameraId, date } })
    .then((r) => r.data.data);

export const getPeakHours = (cameraId = "cam-01") =>
  api.get("/analytics/peak", { params: { cameraId } }).then((r) => r.data.data);

export const getTypeDistribution = (cameraId = "cam-01") =>
  api
    .get("/analytics/distribution", { params: { cameraId } })
    .then((r) => r.data.data);

// ---- Reports ----
export const getDailyReport = (cameraId = "cam-01", date) =>
  api
    .get("/reports/daily", { params: { cameraId, date } })
    .then((r) => r.data.data);

export const getWeeklyReport = (cameraId = "cam-01") =>
  api.get("/reports/weekly", { params: { cameraId } }).then((r) => r.data.data);

// ---- Cameras ----
export const getCameras = () => api.get("/cameras").then((r) => r.data.data);

export const createCamera = (payload) =>
  api.post("/cameras", payload).then((r) => r.data.data);

export const deleteCamera = (id) =>
  api.delete(`/cameras/${id}`).then((r) => r.data);
