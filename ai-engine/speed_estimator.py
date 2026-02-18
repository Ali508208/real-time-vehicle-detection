"""
speed_estimator.py

Estimates vehicle speed from pixel displacement between frames.

Calibration:
    You supply a "pixels_per_meter" ratio for the camera scene.
    Along with the FPS of the stream, the estimator converts
    pixel/frame velocity → km/h.

    pixels_per_meter can be measured by placing a reference object
    of known real-world size in the camera field of view.
"""

import numpy as np
import logging

logger = logging.getLogger(__name__)


class SpeedEstimator:
    """
    Estimates instantaneous speed (km/h) for each tracked vehicle.

    Uses a smoothing window over recent positions to reduce noise.
    """

    def __init__(
        self,
        fps: float = 25.0,
        pixels_per_meter: float = 8.0,
        smoothing_window: int = 5,
    ):
        """
        Args:
            fps:               Frames per second of the source stream.
            pixels_per_meter:  Perspective calibration factor.
            smoothing_window:  Number of recent frames to average.
        """
        self.fps = fps
        self.pixels_per_meter = pixels_per_meter
        self.smoothing_window = smoothing_window
        # Stores last N pixel displacements per track
        self._displacements: dict[int, list[float]] = {}
        # Latest computed speeds
        self.speeds: dict[int, float] = {}

    def update(self, tracker_history: dict[int, list[tuple[int, int]]]) -> dict[int, float]:
        """
        Compute speed for each active track from its positional history.

        Args:
            tracker_history: {track_id: [(cx, cy), ...]}

        Returns:
            {track_id: speed_kmh}
        """
        for tid, history in tracker_history.items():
            if len(history) < 2:
                self._displacements.setdefault(tid, [])
                continue

            p1 = np.array(history[-2])
            p2 = np.array(history[-1])
            pixel_dist = float(np.linalg.norm(p2 - p1))

            disp_list = self._displacements.setdefault(tid, [])
            disp_list.append(pixel_dist)
            if len(disp_list) > self.smoothing_window:
                disp_list.pop(0)

            avg_disp  = np.mean(disp_list)           # pixels / frame
            meters_s  = (avg_disp / self.pixels_per_meter) * self.fps
            kmh       = meters_s * 3.6

            self.speeds[tid] = round(kmh, 1)

        # Remove stale IDs
        active_ids = set(tracker_history.keys())
        stale = set(self.speeds.keys()) - active_ids
        for sid in stale:
            del self.speeds[sid]
            self._displacements.pop(sid, None)

        return dict(self.speeds)

    def get_speed(self, track_id: int) -> float:
        return self.speeds.get(track_id, 0.0)
