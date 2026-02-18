"""
alert_engine.py

Detects advanced traffic violations:
  - Wrong-direction driving
  - Illegal parking (vehicle stationary beyond threshold)
"""

import time
import numpy as np
import logging
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)


@dataclass
class Alert:
    alert_type: str          # "wrong_direction" | "illegal_parking"
    track_id: int
    label: str
    bbox: list
    detail: str
    timestamp: float = field(default_factory=time.time)


class AlertEngine:
    """
    Analyses tracker output to detect:

    1. Wrong Direction
       Each camera has an "expected" flow direction (angle in degrees).
       If a vehicle's movement vector deviates > threshold, trigger alert.

    2. Illegal Parking
       If a vehicle's centroid does not move (< movement_threshold px)
       for > stationary_seconds, trigger a parking alert.
    """

    def __init__(
        self,
        expected_direction_deg: float = 0.0,
        direction_tolerance_deg: float = 45.0,
        stationary_seconds: float = 10.0,
        movement_threshold_px: float = 5.0,
        fps: float = 25.0,
    ):
        self.expected_direction_rad = np.deg2rad(expected_direction_deg)
        self.direction_tolerance_rad = np.deg2rad(direction_tolerance_deg)
        self.stationary_seconds = stationary_seconds
        self.movement_threshold_px = movement_threshold_px
        self.fps = fps

        # {track_id: first_timestamp_when_stationary}
        self._stationary_since: dict[int, float] = {}
        # Alerts already raised so we don't spam (cleared when track is gone)
        self._raised: dict[int, set[str]] = {}

    def update(
        self,
        tracks: list[dict],
        tracker_history: dict[int, list[tuple[int, int]]],
    ) -> list[Alert]:
        alerts: list[Alert] = []
        active_ids = {t["track_id"] for t in tracks}

        for track in tracks:
            tid  = track["track_id"]
            hist = tracker_history.get(tid, [])
            raised = self._raised.setdefault(tid, set())

            # ---- Wrong Direction ----
            if len(hist) >= 5:
                p1 = np.array(hist[-5])
                p2 = np.array(hist[-1])
                vec = p2 - p1
                if np.linalg.norm(vec) > self.movement_threshold_px:
                    angle = np.arctan2(vec[1], vec[0])
                    diff  = abs(angle - self.expected_direction_rad) % np.pi
                    if diff > self.direction_tolerance_rad and \
                       "wrong_direction" not in raised:
                        a = Alert(
                            alert_type="wrong_direction",
                            track_id=tid,
                            label=track["label"],
                            bbox=track["bbox"],
                            detail=f"Moving at {np.rad2deg(angle):.1f}°, "
                                   f"expected {np.rad2deg(self.expected_direction_rad):.1f}°",
                        )
                        alerts.append(a)
                        raised.add("wrong_direction")
                        logger.warning("WRONG DIRECTION: track %d", tid)

            # ---- Illegal Parking ----
            if len(hist) >= 2:
                displacement = np.linalg.norm(
                    np.array(hist[-1]) - np.array(hist[-2])
                )
                if displacement < self.movement_threshold_px:
                    if tid not in self._stationary_since:
                        self._stationary_since[tid] = time.time()
                    elif time.time() - self._stationary_since[tid] > self.stationary_seconds:
                        if "illegal_parking" not in raised:
                            a = Alert(
                                alert_type="illegal_parking",
                                track_id=tid,
                                label=track["label"],
                                bbox=track["bbox"],
                                detail=f"Stationary for "
                                       f"{time.time()-self._stationary_since[tid]:.1f}s",
                            )
                            alerts.append(a)
                            raised.add("illegal_parking")
                            logger.warning("ILLEGAL PARKING: track %d", tid)
                else:
                    self._stationary_since.pop(tid, None)
                    raised.discard("illegal_parking")   # reset if moved

        # Cleanup dead tracks
        dead = set(self._stationary_since.keys()) - active_ids
        for did in dead:
            self._stationary_since.pop(did, None)
        dead_raised = set(self._raised.keys()) - active_ids
        for did in dead_raised:
            del self._raised[did]

        return alerts
