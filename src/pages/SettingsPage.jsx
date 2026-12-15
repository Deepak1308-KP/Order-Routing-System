import {
  Activity,
  Info,
  MapPin,
  Moon,
  RefreshCw,
  Server,
  Sun,
} from "lucide-react";
import api from "../api/axios";
import "./SettingsPage.css";

const DEPOTS = [
  { code: "DEL", city: "Delhi", lat: "28.6139", lon: "77.2090" },
  { code: "BOM", city: "Mumbai", lat: "19.0760", lon: "72.8777" },
  { code: "BLR", city: "Bengaluru", lat: "12.9716", lon: "77.5946" },
  { code: "HYD", city: "Hyderabad", lat: "17.3850", lon: "78.4867" },
];

export default function SettingsPage({ dashboard, theme, onToggleTheme }) {
  const { health, loading, refreshing, lastUpdated, refresh } = dashboard;
  const isOnline = health?.status === "ok";

  return (
    <div className="settings-page">
      <div className="settings-header">
        <div>
          <h2 className="settings-heading">Settings</h2>
          <p className="settings-subheading">
            Workspace configuration, backend health status, theme preferences,
            and depot reference coordinates.
          </p>
        </div>
        <button
          type="button"
          className="refresh-btn"
          onClick={refresh}
          disabled={loading || refreshing}
        >
          <RefreshCw size={15} className={refreshing ? "spin" : ""} />
          {refreshing ? "Checking..." : "Check Connection"}
        </button>
      </div>

      <div className="settings-grid">
        <section className="panel-card settings-card">
          <div className="panel-header">
            <div className="settings-card-title-wrap">
              <Server size={18} className="settings-icon" />
              <div>
                <h3 className="panel-title">Backend Connection</h3>
                <p className="panel-subtitle">Live status via GET /health</p>
              </div>
            </div>
            <span
              className={`health-pill ${
                isOnline ? "health-pill-ok" : "health-pill-down"
              }`}
            >
              <Activity size={13} />
              {isOnline ? "Connected" : "Unavailable"}
            </span>
          </div>

          <div className="settings-kv-list">
            <div className="settings-kv">
              <span>API Base URL</span>
              <code>{api.defaults.baseURL}</code>
            </div>
            <div className="settings-kv">
              <span>Health Response</span>
              <strong>{health?.status || "unknown"}</strong>
            </div>
            <div className="settings-kv">
              <span>Last Synced</span>
              <strong>
                {lastUpdated ? lastUpdated.toLocaleTimeString() : "—"}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel-card settings-card">
          <div className="panel-header">
            <div className="settings-card-title-wrap">
              {theme === "dark" ? (
                <Moon size={18} className="settings-icon" />
              ) : (
                <Sun size={18} className="settings-icon" />
              )}
              <div>
                <h3 className="panel-title">Appearance &amp; Theme</h3>
                <p className="panel-subtitle">
                  Persisted locally in your browser
                </p>
              </div>
            </div>
          </div>

          <div className="settings-theme-row">
            <button
              type="button"
              className={`settings-theme-option ${
                theme === "light" ? "is-selected" : ""
              }`}
              onClick={() => theme !== "light" && onToggleTheme()}
            >
              <Sun size={16} />
              <span>Light Theme</span>
            </button>
            <button
              type="button"
              className={`settings-theme-option ${
                theme === "dark" ? "is-selected" : ""
              }`}
              onClick={() => theme !== "dark" && onToggleTheme()}
            >
              <Moon size={16} />
              <span>Dark Theme</span>
            </button>
          </div>
        </section>

        <section className="panel-card settings-card settings-card-full">
          <div className="panel-header">
            <div className="settings-card-title-wrap">
              <MapPin size={18} className="settings-icon" />
              <div>
                <h3 className="panel-title">Fleet Depots</h3>
                <p className="panel-subtitle">
                  Regional dispatch hubs (100 km pickup radius • 40 km/h avg +
                  0.5h handling)
                </p>
              </div>
            </div>
          </div>

          <div className="depots-grid">
            {DEPOTS.map((d) => (
              <div key={d.code} className="depot-card">
                <div className="depot-card-top">
                  <span className="depot-tag">{d.code}</span>
                  <strong>{d.city}</strong>
                </div>
                <span className="depot-coords">
                  {d.lat}, {d.lon}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel-card settings-card settings-card-full">
          <div className="panel-header">
            <div className="settings-card-title-wrap">
              <Info size={18} className="settings-icon" />
              <div>
                <h3 className="panel-title">About RouteFlow</h3>
                <p className="panel-subtitle">
                  Application &amp; routing engine summary
                </p>
              </div>
            </div>
            <span className="badge badge-standard">Version 1.0.0</span>
          </div>

          <p className="settings-about-text">
            RouteFlow is a logistics order-routing console powered by Django
            REST Framework, SQLite, and React + Vite. Every dispatch enforces 8
            hard routing rules (availability, weight/volume capacity,
            refrigeration, hazmat certification, HMV licence above 7,500 kg GVW,
            same-depot pairing, 9-hour daily driving cap, and 100 km pickup
            radius) before scoring eligible pairs and persisting atomic
            assignments.
          </p>
        </section>
      </div>
    </div>
  );
}
