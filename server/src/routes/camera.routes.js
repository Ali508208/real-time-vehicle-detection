// src/routes/camera.routes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/camera.controller");

router.get("/", ctrl.getAllCameras);
router.get("/:id", ctrl.getCamera);
router.post("/", ctrl.createCamera);
router.put("/:id", ctrl.updateCamera);
router.delete("/:id", ctrl.deleteCamera);

module.exports = router;
