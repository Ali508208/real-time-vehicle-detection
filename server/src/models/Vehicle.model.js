// src/models/Vehicle.model.js
const mongoose = require("mongoose");

const vehicleEventSchema = new mongoose.Schema(
  {
    vehicleId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ["car", "bike", "bus", "truck"],
      required: true,
    },
    direction: { type: String, enum: ["entry", "exit"], required: true },
    speed: { type: Number, default: 0 },
    cameraId: { type: String, required: true, index: true },
    lineName: { type: String, default: "entry_line" },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

// Compound index for analytics queries
vehicleEventSchema.index({ cameraId: 1, timestamp: -1 });
vehicleEventSchema.index({ type: 1, timestamp: -1 });

module.exports = mongoose.model("VehicleEvent", vehicleEventSchema);
