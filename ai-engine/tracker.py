"""
tracker.py
DeepSORT multi-object tracker wrapper.
Assigns persistent IDs to vehicle detections across frames.
"""

from deep_sort_realtime.deepsort_tracker import DeepSort
import numpy as np
import logging

logger = logging.getLogger(__name__)


class VehicleTracker:
    """
    Wraps DeepSORT to maintain vehicle identities over time.

    Output per track:
        {
            "track_id":   int,
            "bbox":       [x1, y1, x2, y2],
            "label":      str,
            "confidence": float,
            "center":     (cx, cy)
        }
    """

    def __init__(self, max_age: int = 30, n_init: int = 3):
        self.tracker = DeepSort(
            max_age=max_age,
            n_init=n_init,
            nms_max_overlap=1.0,
            max_cosine_distance=0.3,
            nn_budget=None,
            embedder="mobilenet",
            half=True,
            bgr=True,
        )
        # Map track_id -> label (labels are not natively stored by DeepSORT)
        self._label_map: dict[int, str] = {}
        # Map track_id -> frame positions (for speed / direction)
        self.history: dict[int, list[tuple[int, int]]] = {}
        logger.info("DeepSORT tracker initialised (max_age=%d)", max_age)

    def update(self, frame: np.ndarray, detections: list[dict]) -> list[dict]:
        """
        Feed detections into DeepSORT and return confirmed tracks.

        detections: list of dicts from VehicleDetector.detect()
        """
        # Convert to DeepSORT format: ([x, y, w, h], confidence, class_name)
        ds_input = []
        for d in detections:
            x1, y1, x2, y2 = d["bbox"]
            w, h = x2 - x1, y2 - y1
            ds_input.append(([x1, y1, w, h], d["confidence"], d["label"]))

        raw_tracks = self.tracker.update_tracks(ds_input, frame=frame)

        tracks = []
        for t in raw_tracks:
            if not t.is_confirmed():
                continue

            tid = t.track_id
            ltrb = t.to_ltrb()
            x1, y1, x2, y2 = map(int, ltrb)
            cx, cy = (x1 + x2) // 2, (y1 + y2) // 2

            label = t.det_class or self._label_map.get(tid, "vehicle")
            self._label_map[tid] = label

            # Update positional history (keep last 30 positions)
            hist = self.history.setdefault(tid, [])
            hist.append((cx, cy))
            if len(hist) > 30:
                hist.pop(0)

            tracks.append({
                "track_id":   tid,
                "bbox":       [x1, y1, x2, y2],
                "label":      label,
                "confidence": round(t.det_conf or 0.0, 3),
                "center":     (cx, cy),
            })

        # Prune history for dead tracks
        active_ids = {t["track_id"] for t in tracks}
        dead_ids = set(self.history.keys()) - active_ids
        for did in dead_ids:
            del self.history[did]

        return tracks

    def get_history(self, track_id: int) -> list[tuple[int, int]]:
        return self.history.get(track_id, [])
