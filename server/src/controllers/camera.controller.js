// src/controllers/camera.controller.js
const Camera = require("../models/Camera.model");
const logger = require("../utils/logger");

exports.getAllCameras = async (req, res) => {
  try {
    const cameras = await Camera.find().sort({ createdAt: -1 });
    return res.json({ success: true, data: cameras });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

exports.getCamera = async (req, res) => {
  try {
    const camera = await Camera.findById(req.params.id);
    if (!camera)
      return res
        .status(404)
        .json({ success: false, error: "Camera not found" });
    return res.json({ success: true, data: camera });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

exports.createCamera = async (req, res) => {
  try {
    const camera = await Camera.create(req.body);
    logger.info(`Camera created: ${camera.name}`);
    return res.status(201).json({ success: true, data: camera });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
};

exports.updateCamera = async (req, res) => {
  try {
    const camera = await Camera.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!camera)
      return res
        .status(404)
        .json({ success: false, error: "Camera not found" });
    return res.json({ success: true, data: camera });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
};

exports.deleteCamera = async (req, res) => {
  try {
    const camera = await Camera.findByIdAndDelete(req.params.id);
    if (!camera)
      return res
        .status(404)
        .json({ success: false, error: "Camera not found" });
    return res.json({ success: true, data: {} });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
