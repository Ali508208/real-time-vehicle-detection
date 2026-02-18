# AI Engine Dockerfile
# Uses CPU-only PyTorch to keep image size manageable.
# For GPU support, replace base image with nvidia/cuda:12.x-runtime-ubuntu22.04

FROM python:3.11-slim

# Install system deps for OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Download YOLOv8n weights at build time if not already present
RUN python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')" \
    && mv yolov8n.pt models/yolov8n.pt 2>/dev/null || true

EXPOSE 8001
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001"]
