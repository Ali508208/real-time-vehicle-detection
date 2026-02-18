"""
line_counter.py
Virtual line crossing detector.

Define one or more virtual lines (segments) in pixel space.
For each tracked vehicle, determine whether it crossed a line
from a specific direction (entry / exit).
"""

import numpy as np
import logging
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)


@dataclass
class VirtualLine:
    """A directed virtual line in pixel coordinates."""
    name: str                       # e.g. "entry_line", "exit_line"
    pt1: tuple[int, int]            # start point (x, y)
    pt2: tuple[int, int]            # end  point  (x, y)
    direction: str = "both"        # "entry" | "exit" | "both"


def _side(pt1, pt2, point) -> float:
    """
    Determine which side of the line (pt1 → pt2) a point lies on.
    Positive => left side, Negative => right side.
    """
    return (pt2[0] - pt1[0]) * (point[1] - pt1[1]) - \
           (pt2[1] - pt1[1]) * (point[0] - pt1[0])


def _segments_intersect(p1, p2, p3, p4) -> bool:
    """Return True if segment p1-p2 intersects segment p3-p4."""
    d1 = _side(p3, p4, p1)
    d2 = _side(p3, p4, p2)
    d3 = _side(p1, p2, p3)
    d4 = _side(p1, p2, p4)

    if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and \
       ((d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)):
        return True
    return False


class LineCounter:
    """
    Counts vehicles crossing one or more virtual lines.

    counts structure:
        {
            "<line_name>": {
                "entry": int,
                "exit":  int
            }
        }
    """

    def __init__(self, lines: list[VirtualLine]):
        self.lines = lines
        # Remember the last known position per track so we can detect crossing
        self._prev_centers: dict[int, tuple[int, int]] = {}
        # Track IDs that already crossed a particular line (avoid double-count)
        self._crossed: dict[str, set] = {line.name: set() for line in lines}

        self.counts: dict[str, dict[str, int]] = {
            line.name: {"entry": 0, "exit": 0} for line in lines
        }
        self.events: list[dict] = []   # Running log of crossing events
        logger.info("LineCounter initialised with %d line(s)", len(lines))

    def update(self, tracks: list[dict]) -> list[dict]:
        """
        Check each track against all lines.
        Returns a list of new crossing events this frame.

        Event structure:
            {
                "track_id":  int,
                "label":     str,
                "line_name": str,
                "direction": "entry" | "exit"
            }
        """
        new_events = []

        for track in tracks:
            tid = track["track_id"]
            curr = track["center"]

            if tid not in self._prev_centers:
                self._prev_centers[tid] = curr
                continue

            prev = self._prev_centers[tid]
            self._prev_centers[tid] = curr

            for line in self.lines:
                if tid in self._crossed[line.name]:
                    continue  # Already crossed; skip until re-appears

                if not _segments_intersect(prev, curr, line.pt1, line.pt2):
                    continue

                # Determine direction by checking which side the current
                # center is on relative to the line vector
                side_now = _side(line.pt1, line.pt2, curr)
                direction = "entry" if side_now < 0 else "exit"

                self.counts[line.name][direction] += 1
                self._crossed[line.name].add(tid)

                event = {
                    "track_id":  tid,
                    "label":     track["label"],
                    "line_name": line.name,
                    "direction": direction,
                }
                self.events.append(event)
                new_events.append(event)
                logger.info("Crossing: %s", event)

        # Remove stale track IDs
        active_ids = {t["track_id"] for t in tracks}
        stale_ids = set(self._prev_centers.keys()) - active_ids
        for sid in stale_ids:
            del self._prev_centers[sid]
            # Also allow re-counting if the track disappears and comes back
            for line in self.lines:
                self._crossed[line.name].discard(sid)

        return new_events

    def reset(self):
        """Reset all counts."""
        for line in self.lines:
            self.counts[line.name] = {"entry": 0, "exit": 0}
        self.events.clear()
        logger.info("LineCounter reset")
