// src/controllers/analytics.controller.js
const VehicleEvent = require("../models/Vehicle.model");
const logger = require("../utils/logger");

/**
 * GET /api/analytics/hourly?cameraId=cam-01&date=2026-02-19
 * Returns hourly traffic breakdown grouped by vehicle type.
 */
exports.getHourlyTraffic = async (req, res) => {
  try {
    const { cameraId = "cam-01", date } = req.query;
    const start = date ? new Date(date) : new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const pipeline = [
      {
        $match: {
          cameraId,
          timestamp: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: { hour: { $hour: "$timestamp" }, type: "$type" },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.hour": 1 } },
    ];

    const raw = await VehicleEvent.aggregate(pipeline);

    // Reshape into { hour: 0..23, car: N, bike: N, bus: N, truck: N }
    const hourly = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      car: 0,
      bike: 0,
      bus: 0,
      truck: 0,
    }));

    for (const row of raw) {
      const h = row._id.hour;
      const t = row._id.type;
      if (hourly[h] && t) hourly[h][t] = row.count;
    }

    return res.json({ success: true, data: hourly });
  } catch (err) {
    logger.error(`getHourlyTraffic error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/analytics/summary?cameraId=cam-01&date=2026-02-19
 * Returns daily totals per vehicle type and direction.
 */
exports.getDailySummary = async (req, res) => {
  try {
    const { cameraId = "cam-01", date } = req.query;
    const start = date ? new Date(date) : new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const pipeline = [
      { $match: { cameraId, timestamp: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { type: "$type", direction: "$direction" },
          count: { $sum: 1 },
          avgSpeed: { $avg: "$speed" },
        },
      },
    ];

    const raw = await VehicleEvent.aggregate(pipeline);
    return res.json({ success: true, data: raw });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/analytics/peak?cameraId=cam-01
 * Returns top 3 peak traffic hours (all time).
 */
exports.getPeakHours = async (req, res) => {
  try {
    const { cameraId = "cam-01" } = req.query;

    const pipeline = [
      { $match: { cameraId } },
      {
        $group: {
          _id: { $hour: "$timestamp" },
          total: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
      { $limit: 5 },
    ];

    const raw = await VehicleEvent.aggregate(pipeline);
    const peaks = raw.map((r) => ({ hour: r._id, total: r.total }));
    return res.json({ success: true, data: peaks });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/analytics/distribution?cameraId=cam-01
 * Returns overall count per vehicle type.
 */
exports.getTypeDistribution = async (req, res) => {
  try {
    const { cameraId = "cam-01" } = req.query;

    const pipeline = [
      { $match: { cameraId } },
      { $group: { _id: "$type", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ];

    const raw = await VehicleEvent.aggregate(pipeline);
    return res.json({ success: true, data: raw });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
