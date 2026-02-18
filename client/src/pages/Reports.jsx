// src/pages/Reports.jsx
import React, { useEffect, useState } from "react";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { format } from "date-fns";
import {
  getDailyReport,
  getWeeklyReport,
  getTypeDistribution,
  getPeakHours,
} from "../services/api";

ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
);

const DONUT_COLORS = ["#4ade80", "#fb923c", "#60a5fa", "#a78bfa"];

export default function Reports() {
  const [daily, setDaily] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [distrib, setDistrib] = useState([]);
  const [peaks, setPeaks] = useState([]);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [d, w, dist, pk] = await Promise.all([
        getDailyReport("cam-01", date),
        getWeeklyReport("cam-01"),
        getTypeDistribution("cam-01"),
        getPeakHours("cam-01"),
      ]);
      setDaily(d);
      setWeekly(w);
      setDistrib(dist ?? []);
      setPeaks(pk ?? []);
    } catch {
      // backend offline
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [date]);

  /* ---- Weekly bar chart ---- */
  const weeklyChartData = {
    labels: weekly?.days.map((d) => d.date) ?? [],
    datasets: [
      {
        label: "Total Vehicles",
        data: weekly?.days.map((d) => d.total) ?? [],
        backgroundColor: "rgba(99,102,241,0.75)",
        borderRadius: 4,
      },
    ],
  };

  /* ---- Distribution doughnut ---- */
  const donutData = {
    labels: distrib.map((d) => d._id),
    datasets: [
      {
        data: distrib.map((d) => d.count),
        backgroundColor: DONUT_COLORS,
        borderWidth: 0,
      },
    ],
  };

  const chartOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: "#9ca3af", font: { size: 11 } } },
      tooltip: {
        backgroundColor: "#1f2937",
        titleColor: "#f9fafb",
        bodyColor: "#d1d5db",
      },
    },
    scales: {
      x: {
        ticks: { color: "#6b7280", font: { size: 10 } },
        grid: { color: "rgba(255,255,255,0.04)" },
      },
      y: {
        ticks: { color: "#6b7280", font: { size: 10 } },
        grid: { color: "rgba(255,255,255,0.06)" },
      },
    },
  };

  return (
    <div className="flex flex-col gap-6 max-w-screen-xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Reports</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Traffic analytics & historical data
          </p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="glass px-3 py-1.5 text-sm text-white bg-transparent outline-none cursor-pointer"
        />
      </div>

      {loading && (
        <p className="text-xs text-gray-500 animate-pulse">Loading report…</p>
      )}

      {/* Summary cards */}
      {daily && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Date", value: daily.reportDate },
            { label: "Camera", value: daily.cameraId },
            {
              label: "Peak Hour",
              value: daily.peakHour ? `${daily.peakHour._id}:00` : "—",
            },
            {
              label: "Avg Speed",
              value: daily.avgSpeedKmh ? `${daily.avgSpeedKmh} km/h` : "—",
            },
          ].map(({ label, value }) => (
            <div key={label} className="glass p-4">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-lg font-bold text-white mt-1">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 glass p-4">
          <h2 className="text-sm font-semibold text-white mb-4">
            7-Day Traffic
          </h2>
          <div className="h-52">
            <Bar data={weeklyChartData} options={chartOpts} />
          </div>
        </div>

        <div className="glass p-4">
          <h2 className="text-sm font-semibold text-white mb-4">
            Vehicle Distribution
          </h2>
          <div className="h-52">
            <Doughnut
              data={donutData}
              options={{
                ...chartOpts,
                scales: undefined,
                maintainAspectRatio: false,
              }}
            />
          </div>
        </div>
      </div>

      {/* Peak hours */}
      <div className="glass p-4">
        <h2 className="text-sm font-semibold text-white mb-3">
          Peak Traffic Hours
        </h2>
        <div className="flex flex-wrap gap-3">
          {peaks.map((p, i) => (
            <div
              key={i}
              className="bg-brand-600/20 border border-brand-600/30 rounded-lg px-4 py-2 text-center"
            >
              <p className="text-lg font-bold text-white">
                {String(p.hour).padStart(2, "0")}:00
              </p>
              <p className="text-xs text-gray-400">{p.total} vehicles</p>
            </div>
          ))}
          {peaks.length === 0 && (
            <p className="text-xs text-gray-600">No data yet</p>
          )}
        </div>
      </div>
    </div>
  );
}
