# Real-Time Vehicle Detection & Analytics System

A production-style computer vision system that detects, tracks, and analyses
vehicles from live RTSP camera feeds — and presents results through a live
React dashboard.

---

## Overview

The system captures frames from any RTSP stream or webcam, runs YOLOv8
object detection, assigns persistent IDs via DeepSORT, counts entry and exit
events across configurable virtual lines, estimates vehicle speed, and streams
annotated video to a React dashboard over WebSocket.

All detection events are persisted in MongoDB and exposed through REST and
Socket.io endpoints. Redis caches live counters for sub-millisecond reads by
the dashboard.

---

## Architecture

```
Camera (RTSP / Webcam)
        │
        ▼
┌──────────────────────────────┐
│     Python AI Engine         │  YOLOv8 · DeepSORT · FastAPI · WebSocket
│  detector → tracker →        │
│  line_counter → speed_est →  │
│  alert_engine                │
└────────────┬─────────────────┘
             │ POST /api/vehicles/event
             ▼
┌──────────────────────────────┐
│     Node.js Backend          │  Express · Socket.io · MongoDB · Redis
│  REST API · Real-time events │
└────────────┬─────────────────┘
             │ WebSocket / REST
             ▼
┌──────────────────────────────┐
│     React Dashboard          │  Vite · Tailwind · Chart.js · Socket.io
│  Live feed · Stats · Reports │
└──────────────────────────────┘
```

---

## Features

| Feature                   | Implementation                                         |
| ------------------------- | ------------------------------------------------------ |
| Vehicle detection         | YOLOv8n (car, bike, bus, truck)                        |
| Multi-object tracking     | DeepSORT — persistent IDs across frames                |
| Virtual line counting     | Configurable pixel-space lines; entry/exit events      |
| Speed estimation          | Pixel displacement × FPS ÷ calibration factor          |
| Wrong-direction detection | Movement vector vs expected flow direction             |
| Illegal parking detection | Stationary > N seconds → alert                         |
| Live dashboard            | Annotated WebSocket stream @ ~25 fps                   |
| Real-time event push      | Socket.io from Node backend to browser                 |
| Historical analytics      | MongoDB aggregation — hourly, daily, weekly            |
| Heatmap                   | Accumulated centroid positions rendered as SVG overlay |
| Camera management         | CRUD via Settings page                                 |
| Docker                    | Full stack with one `docker-compose up`                |

---

## Tech Stack

**AI Engine** — Python 3.11, YOLOv8 (Ultralytics), OpenCV, DeepSORT,
FastAPI, Uvicorn, NumPy

**Backend** — Node.js 20, Express, Mongoose, Socket.io, Redis (ioredis),
Winston, Helmet, Morgan

**Frontend** — React 18, Vite, Tailwind CSS, Chart.js, Socket.io-client,
React Router, date-fns, Lucide icons

**Infrastructure** — Docker, Docker Compose, MongoDB 7, Redis 7, Nginx

---

## Project Structure

```
vehicle-detection-analytics/
├── ai-engine/
│   ├── main.py              # FastAPI server + processing loop
│   ├── detector.py          # YOLOv8 wrapper
│   ├── tracker.py           # DeepSORT wrapper
│   ├── line_counter.py      # Virtual line crossing logic
│   ├── speed_estimator.py   # Pixel velocity → km/h
│   ├── alert_engine.py      # Wrong direction & illegal parking
│   ├── utils.py             # Annotation, heatmap, logging
│   ├── models/              # Put yolov8n.pt here
│   ├── requirements.txt
│   └── Dockerfile
│
├── server/
│   ├── src/
│   │   ├── app.js           # Express + Socket.io entry point
│   │   ├── config/db.js     # MongoDB connection
│   │   ├── models/          # Mongoose models
│   │   ├── controllers/     # Route handlers
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Redis service, report generator
│   │   └── utils/logger.js  # Winston logger
│   ├── package.json
│   └── Dockerfile
│
├── client/
│   ├── src/
│   │   ├── App.jsx          # Router + sidebar layout
│   │   ├── pages/           # Dashboard, Reports, Settings
│   │   ├── components/      # LiveFeed, StatsCards, TrafficChart, …
│   │   └── services/api.js  # Axios API layer
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
│
├── docker-compose.yml
└── README.md
```

---

## Quick Start

### Option A — Docker (recommended)

```bash
git clone <repo-url>
cd vehicle-detection-analytics
docker-compose up --build
```

| Service   | URL                   |
| --------- | --------------------- |
| Dashboard | http://localhost:5173 |
| Node API  | http://localhost:3001 |
| AI Engine | http://localhost:8001 |
| MongoDB   | localhost:27017       |
| Redis     | localhost:6379        |

---

### Option B — Local development

**1. AI Engine**

```bash
cd ai-engine
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
# Download weights (auto on first run, or manually copy yolov8n.pt to models/)
uvicorn main:app --port 8001 --reload
```

Environment variables (edit `.env`):

| Variable       | Default                 | Description              |
| -------------- | ----------------------- | ------------------------ |
| `VIDEO_SOURCE` | `0`                     | Webcam index or RTSP URL |
| `NODE_BACKEND` | `http://localhost:3001` | Node.js server           |
| `YOLO_MODEL`   | `models/yolov8n.pt`     | Weights path             |
| `CONFIDENCE`   | `0.4`                   | Detection threshold      |
| `FPS`          | `25`                    | Source stream FPS        |
| `CAMERA_ID`    | `cam-01`                | Logical camera name      |

---

**2. Node.js Backend**

```bash
cd server
npm install
# Edit .env — set MONGO_URI and REDIS_URL if not using defaults
npm run dev
```

---

**3. React Dashboard**

```bash
cd client
npm install
# Edit .env if needed
npm run dev
```

Navigate to http://localhost:5173.

---

## API Reference

### Vehicle Events

| Method | Endpoint               | Description                          |
| ------ | ---------------------- | ------------------------------------ |
| POST   | `/api/vehicles/event`  | Ingest crossing event from AI engine |
| GET    | `/api/vehicles/recent` | Last N events (Redis cache)          |
| GET    | `/api/vehicles/live`   | Live counters by type & direction    |

### Analytics

| Method | Endpoint                      | Description                      |
| ------ | ----------------------------- | -------------------------------- |
| GET    | `/api/analytics/hourly`       | Hourly breakdown by vehicle type |
| GET    | `/api/analytics/summary`      | Daily totals                     |
| GET    | `/api/analytics/peak`         | Top-5 peak traffic hours         |
| GET    | `/api/analytics/distribution` | Count per vehicle type           |

### Reports

| Method | Endpoint              | Description                                  |
| ------ | --------------------- | -------------------------------------------- |
| GET    | `/api/reports/daily`  | Full day report (type, direction, avg speed) |
| GET    | `/api/reports/weekly` | 7-day daily totals                           |

### Cameras

| Method | Endpoint           | Description       |
| ------ | ------------------ | ----------------- |
| GET    | `/api/cameras`     | List all cameras  |
| POST   | `/api/cameras`     | Register a camera |
| PUT    | `/api/cameras/:id` | Update camera     |
| DELETE | `/api/cameras/:id` | Remove camera     |

---

## Calibration

### Virtual lines

Edit `VIRTUAL_LINES` in `ai-engine/main.py`:

```python
VIRTUAL_LINES = [
    VirtualLine("entry_line", (0, 360), (1280, 360), direction="entry"),
    VirtualLine("exit_line",  (0, 540), (1280, 540), direction="exit"),
]
```

### Speed calibration

Set `pixels_per_meter` in `SpeedEstimator` to the number of pixels that
correspond to one metre in your camera's field of view. Measure a reference
object of known real-world size in the frame to calculate this value.

---

## Advanced Detection

### Wrong-direction alert

Configure `expected_direction_deg` (0 = left→right, 90 = top→bottom) and
`direction_tolerance_deg` in `AlertEngine`.

### Illegal parking

Set `stationary_seconds` — vehicles stationary beyond this threshold trigger
an `illegal_parking` alert.

---

## Edge Deployment

The AI engine runs independently of the Node backend.
On a Jetson Nano or similar edge device:

1. Install `jetpack` or an ARM-compatible Python 3.11 environment.
2. Install `requirements.txt` (use `torch` wheels from NVIDIA for Jetson).
3. Set `VIDEO_SOURCE` to the local camera device or RTSP URL.
4. Set `NODE_BACKEND` to the remote server.
5. Run `uvicorn main:app --host 0.0.0.0 --port 8001`.

---

## Future Improvements

- Automatic Number Plate Recognition (ANPR) integration
- Multi-camera clustering and unified counting
- AI-based congestion prediction (LSTM/Transformer)
- Cloud deployment (AWS ECS / Azure Container Apps)
- Mobile alert push notifications (FCM)
- GPU-accelerated inference (TensorRT)

---

## License

MIT
