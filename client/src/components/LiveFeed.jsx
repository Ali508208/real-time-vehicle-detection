// src/components/LiveFeed.jsx
import React, { useEffect, useRef, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

const WS_URL = import.meta.env.VITE_AI_WS || "ws://localhost:8001/ws/stream";

export default function LiveFeed() {
  const imgRef = useRef(null);
  const wsRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let ws;
    const connect = () => {
      ws = new WebSocket(WS_URL);
      wsRef.current = ws;
      ws.binaryType = "arraybuffer";

      ws.onopen = () => {
        setConnected(true);
        setError(null);
      };
      ws.onclose = () => {
        setConnected(false);
        setTimeout(connect, 3000);
      };
      ws.onerror = () => setError("Stream unavailable");

      ws.onmessage = (evt) => {
        const blob = new Blob([evt.data], { type: "image/jpeg" });
        const url = URL.createObjectURL(blob);
        if (imgRef.current) {
          const old = imgRef.current.src;
          imgRef.current.src = url;
          if (old) URL.revokeObjectURL(old);
        }
      };
    };

    connect();
    return () => ws?.close();
  }, []);

  return (
    <div className="glass p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Live Feed</h2>
        <span
          className={`flex items-center gap-1 text-xs ${connected ? "text-green-400" : "text-red-400"}`}
        >
          {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
          {connected ? "Connected" : "Reconnecting…"}
        </span>
      </div>

      {error && (
        <div className="text-xs text-yellow-400 bg-yellow-400/10 rounded px-3 py-2">
          {error} — Make sure the AI Engine is running on port 8001.
        </div>
      )}

      <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden">
        <img
          ref={imgRef}
          alt="live stream"
          className="w-full h-full object-contain"
        />
        {!connected && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">
            Waiting for stream…
          </div>
        )}
      </div>
    </div>
  );
}
