// src/pages/Dashboard.jsx
import React, { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";
import LiveFeed from "../components/LiveFeed";
import StatsCards from "../components/StatsCards";
import TrafficChart from "../components/TrafficChart";
import VehicleTable from "../components/VehicleTable";
import HeatMap from "../components/HeatMap";
import {
  getLiveCounts,
  getRecentEvents,
  getHourlyTraffic,
} from "../services/api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:3001";

export default function Dashboard() {
  const [liveCounts, setLiveCounts] = useState({});
  const [recentEvts, setRecentEvts] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [activeCount, setActiveCount] = useState(0);
  const socketRef = useRef(null);

  const refresh = async () => {
    try {
      const [counts, events, hourly] = await Promise.all([
        getLiveCounts(),
        getRecentEvents(),
        getHourlyTraffic(),
      ]);
      setLiveCounts(counts || {});
      setRecentEvts(events || []);
      setHourlyData(hourly || []);
    } catch {
      // silently handle when backend is offline
    }
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 10_000);

    // Socket.io for real-time event push
    const socket = io(SOCKET_URL, { transports: ["websocket"] });
    socketRef.current = socket;

    socket.on("vehicle:event", (evt) => {
      setRecentEvts((prev) => [evt, ...prev].slice(0, 50));
      setActiveCount((n) => n + 1);
      // Refresh live counts on each event
      getLiveCounts()
        .then(setLiveCounts)
        .catch(() => {});
    });

    return () => {
      clearInterval(interval);
      socket.disconnect();
    };
  }, []);

  const totalToday = Object.values(liveCounts).reduce(
    (sum, v) => sum + (v?.entry ?? 0) + (v?.exit ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-6 max-w-screen-xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Dashboard</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Real-time vehicle monitoring
          </p>
        </div>
        <div className="glass px-4 py-2 text-xs text-gray-300">
          Today's total:{" "}
          <span className="text-white font-bold">{totalToday}</span> events
        </div>
      </div>

      {/* Stats */}
      <StatsCards liveCounts={liveCounts} />

      {/* Feed + Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <LiveFeed />
        <HeatMap events={recentEvts} />
      </div>

      {/* Traffic chart */}
      <TrafficChart hourlyData={hourlyData} />

      {/* Recent events */}
      <VehicleTable events={recentEvts} />
    </div>
  );
}
