// src/controllers/vehicle.controller.js
const VehicleEvent = require("../models/Vehicle.model");
const Event = require("../models/Event.model");
const redisService = require("../services/redis.service");
const logger = require("../utils/logger");

/**
 * POST /api/vehicles/event
 * Receives a crossing event from the AI engine.
 */
exports.ingestEvent = async (req, res) => {
  try {
    const { vehicleId, type, direction, speed, cameraId, lineName } = req.body;

    // Persist to MongoDB
    const doc = await VehicleEvent.create({
      vehicleId,
      type,
      direction,
      speed: speed || 0,
      cameraId: cameraId || "cam-01",
      lineName: lineName || "entry_line",
    });

    // Update Redis live counters
    const key = `live:${cameraId}:${type}:${direction}`;
    await redisService.incr(key);
    await redisService.expire(key, 86400); // 24 h TTL

    // Also store a rolling list of recent events (last 100)
    const recentKey = `recent:${cameraId}`;
    await redisService.lpush(recentKey, JSON.stringify(doc));
    await redisService.ltrim(recentKey, 0, 99);

    // Broadcast via Socket.io (attached to app)
    const io = req.app.get("io");
    if (io) {
      io.emit("vehicle:event", doc);
    }

    logger.info(`Event ingested: ${type} ${direction} on ${cameraId}`);
    return res.status(201).json({ success: true, data: doc });
  } catch (err) {
    logger.error(`ingestEvent error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/vehicles/recent?cameraId=cam-01&limit=20
 * Returns most recent events from Redis cache.
 */
exports.getRecentEvents = async (req, res) => {
  try {
    const { cameraId = "cam-01", limit = 20 } = req.query;
    const key = `recent:${cameraId}`;
    const raw = await redisService.lrange(key, 0, parseInt(limit) - 1);
    const events = raw.map((r) => JSON.parse(r));
    return res.json({ success: true, data: events });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * GET /api/vehicles/live?cameraId=cam-01
 * Returns current live counters from Redis.
 */
exports.getLiveCounts = async (req, res) => {
  try {
    const { cameraId = "cam-01" } = req.query;
    const types = ["car", "bike", "bus", "truck"];
    const directions = ["entry", "exit"];
    const counts = {};

    for (const type of types) {
      counts[type] = {};
      for (const dir of directions) {
        const key = `live:${cameraId}:${type}:${dir}`;
        counts[type][dir] = parseInt((await redisService.get(key)) || "0");
      }
    }

    return res.json({ success: true, data: counts });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
