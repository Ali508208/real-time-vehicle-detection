"""
utils.py
Shared utilities: frame annotation, heatmap generation, helpers.
"""

import cv2
import numpy as np
import logging
from collections import defaultdict

logger = logging.getLogger(__name__)

# Colour palette per vehicle type
LABEL_COLORS: dict[str, tuple[int, int, int]] = {
    "car":     (0,   255, 0),
    "bike":    (255, 165, 0),
    "bus":     (0,   0,   255),
    "truck":   (128, 0,   128),
    "vehicle": (200, 200, 200),
}


# ---------------------------------------------------------------------------
# Drawing helpers
# ---------------------------------------------------------------------------

def draw_tracks(
    frame: np.ndarray,
    tracks: list[dict],
    speeds: dict[int, float] | None = None,
    alerts: list | None = None,
) -> np.ndarray:
    """
    Draw bounding boxes, track IDs, labels, and speed on frame.
    Returns annotated frame (in-place edit).
    """
    alert_ids = {a.track_id for a in (alerts or [])}

    for track in tracks:
        tid   = track["track_id"]
        x1, y1, x2, y2 = track["bbox"]
        label = track["label"]
        color = LABEL_COLORS.get(label, (200, 200, 200))

        # Red border for alerted vehicles
        if tid in alert_ids:
            color = (0, 0, 255)

        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)

        speed_text = ""
        if speeds and tid in speeds:
            speed_text = f" {speeds[tid]:.0f}km/h"

        text = f"#{tid} {label}{speed_text}"
        (tw, th), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 1)
        cv2.rectangle(frame, (x1, y1 - th - 6), (x1 + tw + 4, y1), color, -1)
        cv2.putText(
            frame, text, (x1 + 2, y1 - 4),
            cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1, cv2.LINE_AA,
        )

    return frame


def draw_virtual_lines(frame: np.ndarray, lines: list) -> np.ndarray:
    """Draw virtual counting lines on frame."""
    for line in lines:
        cv2.line(frame, line.pt1, line.pt2, (0, 255, 255), 2)
        mid = (
            (line.pt1[0] + line.pt2[0]) // 2,
            (line.pt1[1] + line.pt2[1]) // 2,
        )
        cv2.putText(
            frame, line.name, (mid[0], mid[1] - 10),
            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2,
        )
    return frame


def draw_counts(frame: np.ndarray, counts: dict, fps: float | None = None) -> np.ndarray:
    """Overlay line counts in top-left corner."""
    y = 24
    for line_name, dirs in counts.items():
        text = f"{line_name}  IN:{dirs['entry']}  OUT:{dirs['exit']}"
        cv2.putText(
            frame, text, (10, y),
            cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 2, cv2.LINE_AA,
        )
        y += 28

    if fps is not None:
        cv2.putText(
            frame, f"FPS: {fps:.1f}", (10, y),
            cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 255, 0), 2, cv2.LINE_AA,
        )
    return frame


# ---------------------------------------------------------------------------
# Heatmap generator
# ---------------------------------------------------------------------------

class HeatmapAccumulator:
    """
    Accumulates vehicle centroid positions and generates a heatmap overlay.
    """

    def __init__(self, frame_shape: tuple[int, int]):
        """frame_shape: (height, width)"""
        self.h, self.w = frame_shape
        self._accumulator = np.zeros((self.h, self.w), dtype=np.float32)

    def update(self, tracks: list[dict], weight: float = 1.0):
        for track in tracks:
            cx, cy = track["center"]
            if 0 <= cx < self.w and 0 <= cy < self.h:
                cv2.circle(self._accumulator, (cx, cy), 20, weight, -1)

    def render(self, base_frame: np.ndarray, alpha: float = 0.5) -> np.ndarray:
        """Blend heatmap onto base_frame."""
        norm = cv2.normalize(self._accumulator, None, 0, 255, cv2.NORM_MINMAX)
        heatmap_uint8 = norm.astype(np.uint8)
        colormap = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
        blended  = cv2.addWeighted(base_frame, 1.0 - alpha, colormap, alpha, 0)
        return blended

    def save(self, path: str, base_frame: np.ndarray | None = None):
        if base_frame is not None:
            img = self.render(base_frame)
        else:
            norm = cv2.normalize(self._accumulator, None, 0, 255, cv2.NORM_MINMAX)
            img  = cv2.applyColorMap(norm.astype(np.uint8), cv2.COLORMAP_JET)
        cv2.imwrite(path, img)
        logger.info("Heatmap saved to %s", path)


# ---------------------------------------------------------------------------
# Misc helpers
# ---------------------------------------------------------------------------

def encode_frame_jpeg(frame: np.ndarray, quality: int = 80) -> bytes:
    """Encode a BGR frame to JPEG bytes for streaming."""
    _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return buf.tobytes()


def setup_logging(level: str = "INFO"):
    logging.basicConfig(
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        level=getattr(logging, level.upper(), logging.INFO),
    )
