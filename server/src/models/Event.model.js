// src/models/Event.model.js
const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    type: { type: String, required: true }, // "crossing", "alert", etc.
    cameraId: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

eventSchema.index({ cameraId: 1, timestamp: -1 });

module.exports = mongoose.model("Event", eventSchema);
