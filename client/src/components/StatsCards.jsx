// src/components/StatsCards.jsx
import React from "react";
import { Car, Bike, Bus, Truck, TrendingUp, TrendingDown } from "lucide-react";
import clsx from "clsx";

const ICONS = {
  car: { icon: Car, color: "text-green-400", bg: "bg-green-500/10" },
  bike: { icon: Bike, color: "text-orange-400", bg: "bg-orange-500/10" },
  bus: { icon: Bus, color: "text-blue-400", bg: "bg-blue-500/10" },
  truck: { icon: Truck, color: "text-purple-400", bg: "bg-purple-500/10" },
};

function StatCard({ type, entry = 0, exit = 0 }) {
  const { icon: Icon, color, bg } = ICONS[type] ?? ICONS.car;
  const net = entry - exit;

  return (
    <div className="glass p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400 capitalize">{type}</span>
        <div className={clsx("p-1.5 rounded-lg", bg)}>
          <Icon size={16} className={color} />
        </div>
      </div>

      <div className="flex gap-4">
        <div>
          <p className="text-2xl font-bold text-white">{entry}</p>
          <p className="text-xs text-gray-500 flex items-center gap-0.5">
            <TrendingUp size={10} className="text-green-400" /> Entry
          </p>
        </div>
        <div>
          <p className="text-2xl font-bold text-white">{exit}</p>
          <p className="text-xs text-gray-500 flex items-center gap-0.5">
            <TrendingDown size={10} className="text-red-400" /> Exit
          </p>
        </div>
      </div>

      <div
        className={clsx(
          "text-xs px-2 py-0.5 rounded-full w-fit font-medium",
          net >= 0
            ? "bg-green-500/10 text-green-400"
            : "bg-red-500/10 text-red-400",
        )}
      >
        Net {net >= 0 ? "+" : ""}
        {net}
      </div>
    </div>
  );
}

export default function StatsCards({ liveCounts = {} }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {["car", "bike", "bus", "truck"].map((type) => (
        <StatCard
          key={type}
          type={type}
          entry={liveCounts[type]?.entry ?? 0}
          exit={liveCounts[type]?.exit ?? 0}
        />
      ))}
    </div>
  );
}
