"""
main.py
AI Engine entry point.

Starts a FastAPI server that:
  - Processes frames from an RTSP / video source in a background thread
  - Exposes a WebSocket endpoint (/ws/stream) that pushes annotated JPEG frames
    and detection events to connected clients (e.g., the Node.js backend)
  - Exposes REST endpoints for health checks and current stats

Usage:
    uvicorn main:app --host 0.0.0.0 --port 8001 --reload

Environment variables (or .env file):
    VIDEO_SOURCE   - RTSP URL or path to a video file (default 0 for webcam)
    NODE_BACKEND   - Node.js backend base URL (default http://localhost:3001)
    YOLO_MODEL     - Path to YOLO weights (default models/yolov8n.pt)
    CONFIDENCE     - Detection confidence threshold (default 0.4)
    FPS            - Source stream FPS for speed calculation (default 25)
    CAMERA_ID      - Logical camera identifier (default cam-01)
    LOG_LEVEL      - Logging verbosity (default INFO)
"""

import asyncio
import os
import threading
import time
import logging
from contextlib import asynccontextmanager

import cv2
import httpx
import numpy as np
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from detector       import VehicleDetector
from tracker        import VehicleTracker
from line_counter   import LineCounter, VirtualLine
from speed_estimator import SpeedEstimator
from alert_engine   import AlertEngine, Alert
from utils          import (
    draw_tracks,
    draw_virtual_lines,
    draw_counts,
    encode_frame_jpeg,
    HeatmapAccumulator,
    setup_logging,
)

load_dotenv()

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
VIDEO_SOURCE   = os.getenv("VIDEO_SOURCE", "0")
NODE_BACKEND   = os.getenv("NODE_BACKEND",  "http://localhost:3001")
YOLO_MODEL     = os.getenv("YOLO_MODEL",    "models/yolov8n.pt")
CONFIDENCE     = float(os.getenv("CONFIDENCE", "0.4"))
FPS            = float(os.getenv("FPS",        "25"))
CAMERA_ID      = os.getenv("CAMERA_ID",    "cam-01")
LOG_LEVEL      = os.getenv("LOG_LEVEL",    "INFO")
FRAME_WIDTH    = int(os.getenv("FRAME_WIDTH",  "1280"))
FRAME_HEIGHT   = int(os.getenv("FRAME_HEIGHT", "720"))

setup_logging(LOG_LEVEL)
logger = logging.getLogger("main")

# ---------------------------------------------------------------------------
# Virtual lines — adjust coordinates to your camera's resolution
# ---------------------------------------------------------------------------
VIRTUAL_LINES = [
    VirtualLine("entry_line", (0, FRAME_HEIGHT // 2), (FRAME_WIDTH, FRAME_HEIGHT // 2), direction="entry"),
    VirtualLine("exit_line",  (0, int(FRAME_HEIGHT * 0.75)), (FRAME_WIDTH, int(FRAME_HEIGHT * 0.75)), direction="exit"),
]

# ---------------------------------------------------------------------------
# Global shared state
# ---------------------------------------------------------------------------
shared: dict = {
    "latest_frame":  None,      # bytes: latest annotated JPEG
    "stats":         {
        "active_vehicles": 0,
        "counts_by_type":  {},
        "line_counts":     {},
        "speeds":          {},
        "alerts":          [],
    },
    "running": False,
}
state_lock = threading.Lock()
connected_websockets: list[WebSocket] = []


# ---------------------------------------------------------------------------
# Processing pipeline (runs in a background thread)
# ---------------------------------------------------------------------------

def process_stream():
    """Main processing loop — runs in a daemon thread."""
    logger.info("Initialising pipeline components …")

    detector  = VehicleDetector(model_path=YOLO_MODEL, confidence=CONFIDENCE)
    tracker   = VehicleTracker(max_age=30, n_init=3)
    counter   = LineCounter(lines=VIRTUAL_LINES)
    speed_est = SpeedEstimator(fps=FPS, pixels_per_meter=8.0)
    alert_eng = AlertEngine(
        expected_direction_deg=0.0,
        direction_tolerance_deg=60.0,
        stationary_seconds=8.0,
        fps=FPS,
    )

    source = int(VIDEO_SOURCE) if VIDEO_SOURCE.isdigit() else VIDEO_SOURCE
    cap    = cv2.VideoCapture(source)
    if not cap.isOpened():
        logger.error("Cannot open video source: %s", source)
        return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH,  FRAME_WIDTH)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, FRAME_HEIGHT)

    heatmap = HeatmapAccumulator((FRAME_HEIGHT, FRAME_WIDTH))

    prev_time = time.time()
    frame_idx = 0

    with state_lock:
        shared["running"] = True

    logger.info("Pipeline running. Source: %s", VIDEO_SOURCE)

    while shared["running"]:
        ret, frame = cap.read()
        if not ret:
            if isinstance(source, str):
                logger.info("End of video file; looping …")
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                continue
            logger.error("Frame capture failed")
            break

        frame_idx += 1

        # 1. Detection
        detections = detector.detect(frame)

        # 2. Tracking
        tracks = tracker.update(frame, detections)

        # 3. Line counting
        new_events = counter.update(tracks)

        # 4. Speed estimation
        speeds = speed_est.update(tracker.history)

        # 5. Alert detection
        alerts: list[Alert] = alert_eng.update(tracks, tracker.history)

        # 6. Heatmap accumulation (every 3rd frame to save CPU)
        if frame_idx % 3 == 0:
            heatmap.update(tracks)

        # 7. Annotate frame
        annotated = frame.copy()
        draw_virtual_lines(annotated, VIRTUAL_LINES)
        draw_tracks(annotated, tracks, speeds=speeds, alerts=alerts)
        draw_counts(annotated, counter.counts, fps=1.0 / (time.time() - prev_time + 1e-9))
        prev_time = time.time()

        # 8. Encode for streaming
        jpeg_bytes = encode_frame_jpeg(annotated)

        # 9. Build counts_by_type
        type_counts: dict[str, int] = {}
        for t in tracks:
            type_counts[t["label"]] = type_counts.get(t["label"], 0) + 1

        # 10. Update shared state
        with state_lock:
            shared["latest_frame"] = jpeg_bytes
            shared["stats"] = {
                "active_vehicles": len(tracks),
                "counts_by_type":  type_counts,
                "line_counts":     counter.counts,
                "speeds":          {str(k): v for k, v in speeds.items()},
                "alerts":          [
                    {
                        "type":      a.alert_type,
                        "track_id":  a.track_id,
                        "label":     a.label,
                        "detail":    a.detail,
                        "timestamp": a.timestamp,
                    }
                    for a in alerts
                ],
            }

        # 11. Post events to Node.js backend
        if new_events:
            _send_events_to_backend(new_events, speeds)

    cap.release()
    logger.info("Processing loop exited.")


def _send_events_to_backend(events: list[dict], speeds: dict[int, float]):
    """Fire-and-forget POST to Node.js backend for each crossing event."""
    for evt in events:
        payload = {
            "vehicleId":  str(evt["track_id"]),
            "type":       evt["label"],
            "direction":  evt["direction"],
            "speed":      speeds.get(evt["track_id"], 0),
            "cameraId":   CAMERA_ID,
        }
        try:
            with httpx.Client(timeout=2.0) as client:
                client.post(f"{NODE_BACKEND}/api/vehicles/event", json=payload)
        except Exception as exc:
            logger.debug("Backend post failed: %s", exc)


# ---------------------------------------------------------------------------
# WebSocket broadcaster (coroutine — runs in the event loop)
# ---------------------------------------------------------------------------

async def frame_broadcaster():
    """Push latest JPEG frame to all connected WebSocket clients at ~25 fps."""
    while True:
        await asyncio.sleep(0.04)   # ~25 fps
        with state_lock:
            frame = shared.get("latest_frame")
            stats = shared.get("stats", {})

        if frame is None:
            continue

        dead = []
        for ws in list(connected_websockets):
            try:
                await ws.send_bytes(frame)
            except Exception:
                dead.append(ws)

        for ws in dead:
            try:
                connected_websockets.remove(ws)
            except ValueError:
                pass


# ---------------------------------------------------------------------------
# FastAPI lifecycle
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start processing thread
    t = threading.Thread(target=process_stream, daemon=True)
    t.start()

    # Start frame broadcaster coroutine
    broadcaster_task = asyncio.create_task(frame_broadcaster())

    yield  # Application runs here

    shared["running"] = False
    broadcaster_task.cancel()


app = FastAPI(title="Vehicle Detection AI Engine", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# REST endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {"status": "ok", "camera_id": CAMERA_ID, "running": shared["running"]}


@app.get("/stats")
async def get_stats():
    with state_lock:
        return JSONResponse(content=shared["stats"])


@app.post("/reset-counts")
async def reset_counts():
    # Re-create counter's counts
    for line_name in shared["stats"].get("line_counts", {}):
        shared["stats"]["line_counts"][line_name] = {"entry": 0, "exit": 0}
    return {"status": "reset"}


# ---------------------------------------------------------------------------
# WebSocket endpoint — live MJPEG stream
# ---------------------------------------------------------------------------

@app.websocket("/ws/stream")
async def websocket_stream(ws: WebSocket):
    await ws.accept()
    connected_websockets.append(ws)
    logger.info("WebSocket client connected. Total: %d", len(connected_websockets))
    try:
        while True:
            await ws.receive_text()   # Keep alive; client can send anything
    except WebSocketDisconnect:
        pass
    finally:
        try:
            connected_websockets.remove(ws)
        except ValueError:
            pass
        logger.info("WebSocket client disconnected. Total: %d", len(connected_websockets))
