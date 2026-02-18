// src/services/report.service.js
/**
 * Generates structured daily and weekly traffic reports
 * by querying the VehicleEvent collection.
 */
const VehicleEvent = require("../models/Vehicle.model");
const logger = require("../utils/logger");

/**
 * Build a daily report for a given camera and date.
 * @param {string} cameraId
 * @param {Date}   date  - any moment within the target day
 * @returns {object}
 */
const buildDailyReport = async (cameraId, date = new Date()) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const [totalByType, directional, peakHour, avgSpeed] = await Promise.all([
    // Totals by type
    VehicleEvent.aggregate([
      { $match: { cameraId, timestamp: { $gte: start, $lt: end } } },
      { $group: { _id: "$type", count: { $sum: 1 } } },
    ]),

    // Entry vs exit by type
    VehicleEvent.aggregate([
      { $match: { cameraId, timestamp: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { type: "$type", direction: "$direction" },
          count: { $sum: 1 },
        },
      },
    ]),

    // Peak hour
    VehicleEvent.aggregate([
      { $match: { cameraId, timestamp: { $gte: start, $lt: end } } },
      { $group: { _id: { $hour: "$timestamp" }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 1 },
    ]),

    // Average speed (entry events with speed > 0)
    VehicleEvent.aggregate([
      {
        $match: {
          cameraId,
          timestamp: { $gte: start, $lt: end },
          speed: { $gt: 0 },
        },
      },
      { $group: { _id: null, avg: { $avg: "$speed" } } },
    ]),
  ]);

  return {
    cameraId,
    reportDate: start.toISOString().split("T")[0],
    totalByType,
    directional,
    peakHour: peakHour[0] ?? null,
    avgSpeedKmh: avgSpeed[0]?.avg?.toFixed(1) ?? null,
    generatedAt: new Date().toISOString(),
  };
};

/**
 * Build comparison of last 7 days total traffic.
 */
const buildWeeklyReport = async (cameraId) => {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const end = new Date(d.getTime() + 86400000);

    const total = await VehicleEvent.countDocuments({
      cameraId,
      timestamp: { $gte: d, $lt: end },
    });

    days.push({ date: d.toISOString().split("T")[0], total });
  }
  return { cameraId, days, generatedAt: new Date().toISOString() };
};

module.exports = { buildDailyReport, buildWeeklyReport };
