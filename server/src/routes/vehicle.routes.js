// src/routes/vehicle.routes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/vehicle.controller");

router.post("/event", ctrl.ingestEvent);
router.get("/recent", ctrl.getRecentEvents);
router.get("/live", ctrl.getLiveCounts);

module.exports = router;
