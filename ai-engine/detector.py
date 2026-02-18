"""
detector.py
YOLOv8-based vehicle detector.
Wraps Ultralytics YOLO and returns normalized detections
ready for DeepSORT ingestion.
"""

from ultralytics import YOLO
import numpy as np
import logging

logger = logging.getLogger(__name__)

# COCO class IDs that correspond to vehicles
VEHICLE_CLASS_IDS = {
    2: "car",
    3: "bike",       # motorbike in COCO
    5: "bus",
    7: "truck",
}

# Map COCO label names to our canonical names
COCO_LABEL_MAP = {
    "car":        "car",
    "motorbike":  "bike",
    "bus":        "bus",
    "truck":      "truck",
    "bicycle":    "bike",
}


class VehicleDetector:
    """
    Runs YOLOv8 inference on a frame and returns vehicle detections.

    Each detection is a dict:
        {
            "bbox":       [x1, y1, x2, y2],   # absolute pixel coords
            "confidence": float,
            "class_id":   int,
            "label":      str                  # "car" | "bike" | "bus" | "truck"
        }
    """

    def __init__(self, model_path: str = "models/yolov8n.pt", confidence: float = 0.4):
        logger.info("Loading YOLO model from %s", model_path)
        self.model = YOLO(model_path)
        self.confidence = confidence
        logger.info("YOLOv8 detector ready (conf=%.2f)", confidence)

    def detect(self, frame: np.ndarray) -> list[dict]:
        """
        Run detection on a single BGR frame.

        Returns a list of vehicle detection dicts.
        """
        results = self.model(frame, verbose=False)[0]
        detections = []

        for box in results.boxes:
            cls_id = int(box.cls[0])
            conf   = float(box.conf[0])

            # Filter to vehicle classes only
            if cls_id not in VEHICLE_CLASS_IDS and \
               results.names.get(cls_id, "") not in COCO_LABEL_MAP:
                continue

            if conf < self.confidence:
                continue

            label_raw = results.names.get(cls_id, "")
            label = VEHICLE_CLASS_IDS.get(cls_id) or COCO_LABEL_MAP.get(label_raw)
            if label is None:
                continue

            x1, y1, x2, y2 = map(int, box.xyxy[0])
            detections.append({
                "bbox":       [x1, y1, x2, y2],
                "confidence": round(conf, 3),
                "class_id":   cls_id,
                "label":      label,
            })

        return detections
