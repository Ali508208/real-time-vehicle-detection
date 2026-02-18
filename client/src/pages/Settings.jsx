// src/pages/Settings.jsx
import React, { useEffect, useState } from "react";
import { Plus, Trash2, Camera } from "lucide-react";
import { getCameras, createCamera, deleteCamera } from "../services/api";

export default function Settings() {
  const [cameras, setCameras] = useState([]);
  const [form, setForm] = useState({ name: "", rtspUrl: "", location: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = () =>
    getCameras()
      .then(setCameras)
      .catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.name || !form.rtspUrl) return;
    setSaving(true);
    try {
      await createCamera(form);
      setForm({ name: "", rtspUrl: "", location: "" });
      setMsg("Camera added successfully.");
      await load();
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    }
    setSaving(false);
    setTimeout(() => setMsg(""), 3000);
  };

  const handleDelete = async (id) => {
    if (!confirm("Remove this camera?")) return;
    await deleteCamera(id).catch(() => {});
    await load();
  };

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-white">Settings</h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Manage cameras and system configuration
        </p>
      </div>

      {/* Add camera form */}
      <div className="glass p-5">
        <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Camera size={14} /> Add Camera
        </h2>
        <form onSubmit={handleAdd} className="flex flex-col gap-3">
          {[
            { field: "name", placeholder: "Camera name", label: "Name *" },
            {
              field: "rtspUrl",
              placeholder: "rtsp://...",
              label: "RTSP URL *",
            },
            {
              field: "location",
              placeholder: "e.g. Main Gate",
              label: "Location",
            },
          ].map(({ field, placeholder, label }) => (
            <div key={field}>
              <label className="text-xs text-gray-400 mb-1 block">
                {label}
              </label>
              <input
                type="text"
                placeholder={placeholder}
                value={form[field]}
                onChange={(e) =>
                  setForm((p) => ({ ...p, [field]: e.target.value }))
                }
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2
                           text-sm text-white placeholder-gray-600 outline-none
                           focus:border-brand-500 transition-colors"
              />
            </div>
          ))}

          {msg && (
            <p
              className={`text-xs ${msg.startsWith("Error") ? "text-red-400" : "text-green-400"}`}
            >
              {msg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700
                       text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50 w-fit"
          >
            <Plus size={14} />
            {saving ? "Adding…" : "Add Camera"}
          </button>
        </form>
      </div>

      {/* Camera list */}
      <div className="glass p-5">
        <h2 className="text-sm font-semibold text-white mb-4">
          Registered Cameras
        </h2>
        {cameras.length === 0 && (
          <p className="text-xs text-gray-600">No cameras registered yet.</p>
        )}
        <ul className="flex flex-col gap-2">
          {cameras.map((cam) => (
            <li
              key={cam._id}
              className="flex items-center justify-between bg-white/5 rounded-lg px-4 py-3"
            >
              <div>
                <p className="text-sm text-white font-medium">{cam.name}</p>
                <p className="text-xs text-gray-500 mt-0.5 font-mono">
                  {cam.rtspUrl}
                </p>
                {cam.location && (
                  <p className="text-xs text-gray-600 mt-0.5">{cam.location}</p>
                )}
              </div>
              <button
                onClick={() => handleDelete(cam._id)}
                className="p-1.5 text-gray-500 hover:text-red-400 transition-colors"
                title="Remove camera"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Environment info */}
      <div className="glass p-5 text-xs text-gray-500 space-y-1">
        <p className="font-medium text-gray-400 mb-2">Environment</p>
        <p>
          API Base:{" "}
          <code className="text-gray-300">
            {import.meta.env.VITE_API_BASE || "/api"}
          </code>
        </p>
        <p>
          AI WS:{" "}
          <code className="text-gray-300">
            {import.meta.env.VITE_AI_WS || "ws://localhost:8001/ws/stream"}
          </code>
        </p>
        <p>
          Socket:{" "}
          <code className="text-gray-300">
            {import.meta.env.VITE_SOCKET_URL || "http://localhost:3001"}
          </code>
        </p>
      </div>
    </div>
  );
}
