// src/components/TrafficChart.jsx
import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
);

const TYPE_COLORS = {
  car: "rgba(74, 222, 128, 0.85)",
  bike: "rgba(251, 146, 60, 0.85)",
  bus: "rgba(96, 165, 250, 0.85)",
  truck: "rgba(167, 139, 250, 0.85)",
};

const OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: "top",
      labels: { color: "#9ca3af", boxWidth: 12, font: { size: 11 } },
    },
    tooltip: {
      backgroundColor: "#1f2937",
      titleColor: "#f9fafb",
      bodyColor: "#d1d5db",
    },
  },
  scales: {
    x: {
      stacked: true,
      ticks: { color: "#6b7280", font: { size: 10 } },
      grid: { color: "rgba(255,255,255,0.04)" },
    },
    y: {
      stacked: true,
      ticks: { color: "#6b7280", font: { size: 10 } },
      grid: { color: "rgba(255,255,255,0.06)" },
    },
  },
};

export default function TrafficChart({ hourlyData = [] }) {
  const labels = hourlyData.map((d) => `${String(d.hour).padStart(2, "0")}:00`);
  const datasets = ["car", "bike", "bus", "truck"].map((type) => ({
    label: type.charAt(0).toUpperCase() + type.slice(1),
    data: hourlyData.map((d) => d[type] || 0),
    backgroundColor: TYPE_COLORS[type],
    borderRadius: 3,
  }));

  return (
    <div className="glass p-4">
      <h2 className="text-sm font-semibold text-white mb-4">Hourly Traffic</h2>
      <div className="h-56">
        <Bar data={{ labels, datasets }} options={OPTIONS} />
      </div>
    </div>
  );
}
