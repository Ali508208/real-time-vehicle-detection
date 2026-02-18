// src/app.js
require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const connectDB = require("./config/db");
const redisService = require("./services/redis.service");
const logger = require("./utils/logger");

const vehicleRoutes = require("./routes/vehicle.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const cameraRoutes = require("./routes/camera.routes");

// ---------------------------------------------------------------------------
// App & HTTP server
// ---------------------------------------------------------------------------
const app = express();
const server = http.createServer(app);

// ---------------------------------------------------------------------------
// Socket.io
// ---------------------------------------------------------------------------
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

app.set("io", io); // make io accessible in controllers

io.on("connection", (socket) => {
  logger.info(`Socket.io client connected: ${socket.id}`);
  socket.on("disconnect", () =>
    logger.info(`Socket.io client disconnected: ${socket.id}`),
  );
});

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "*" }));
app.use(express.json());
app.use(
  morgan("combined", { stream: { write: (m) => logger.info(m.trim()) } }),
);

// Rate limiting (100 req / 15 min per IP)
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    message: "Too many requests, please try again later.",
  }),
);

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/cameras", cameraRoutes);

// Report endpoints (inline — thin wrapper over report service)
const reportService = require("./services/report.service");

app.get("/api/reports/daily", async (req, res) => {
  try {
    const { cameraId = "cam-01", date } = req.query;
    const report = await reportService.buildDailyReport(
      cameraId,
      date ? new Date(date) : new Date(),
    );
    return res.json({ success: true, data: report });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get("/api/reports/weekly", async (req, res) => {
  try {
    const { cameraId = "cam-01" } = req.query;
    const report = await reportService.buildWeeklyReport(cameraId);
    return res.json({ success: true, data: report });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Health check
app.get("/health", (_, res) =>
  res.json({ status: "ok", timestamp: new Date() }),
);

// Global error handler
app.use((err, _req, res, _next) => {
  logger.error(err.stack);
  res.status(500).json({ success: false, error: "Internal server error" });
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
const PORT = process.env.PORT || 3001;

(async () => {
  await connectDB();
  await redisService.connect();

  server.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
    logger.info(`Socket.io ready`);
  });
})();

module.exports = { app, server };
