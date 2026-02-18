// src/routes/analytics.routes.js
const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/analytics.controller");

router.get("/hourly", ctrl.getHourlyTraffic);
router.get("/summary", ctrl.getDailySummary);
router.get("/peak", ctrl.getPeakHours);
router.get("/distribution", ctrl.getTypeDistribution);

module.exports = router;
