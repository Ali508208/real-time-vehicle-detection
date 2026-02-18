// src/components/VehicleTable.jsx
import React from "react";
import { format } from "date-fns";
import clsx from "clsx";

const TYPE_BADGE = {
  car: "bg-green-500/15  text-green-400",
  bike: "bg-orange-500/15 text-orange-400",
  bus: "bg-blue-500/15   text-blue-400",
  truck: "bg-purple-500/15 text-purple-400",
};

const DIR_BADGE = {
  entry: "bg-emerald-500/15 text-emerald-400",
  exit: "bg-red-500/15     text-red-400",
};

export default function VehicleTable({ events = [] }) {
  return (
    <div className="glass p-4">
      <h2 className="text-sm font-semibold text-white mb-3">Recent Events</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500 border-b border-white/5">
              {["ID", "Type", "Direction", "Speed", "Camera", "Time"].map(
                (h) => (
                  <th key={h} className="text-left py-2 pr-4 font-medium">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {events.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-gray-600">
                  No events yet
                </td>
              </tr>
            )}
            {events.map((evt, i) => (
              <tr
                key={evt._id || i}
                className="border-b border-white/5 hover:bg-white/5"
              >
                <td className="py-2 pr-4 font-mono text-gray-400">
                  {String(evt.vehicleId).slice(0, 8)}
                </td>
                <td className="py-2 pr-4">
                  <span
                    className={clsx(
                      "px-2 py-0.5 rounded-full capitalize",
                      TYPE_BADGE[evt.type],
                    )}
                  >
                    {evt.type}
                  </span>
                </td>
                <td className="py-2 pr-4">
                  <span
                    className={clsx(
                      "px-2 py-0.5 rounded-full capitalize",
                      DIR_BADGE[evt.direction],
                    )}
                  >
                    {evt.direction}
                  </span>
                </td>
                <td className="py-2 pr-4 text-gray-300">
                  {evt.speed > 0 ? `${evt.speed} km/h` : "—"}
                </td>
                <td className="py-2 pr-4 text-gray-400">{evt.cameraId}</td>
                <td className="py-2 pr-4 text-gray-500">
                  {evt.timestamp
                    ? format(new Date(evt.timestamp), "HH:mm:ss")
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
