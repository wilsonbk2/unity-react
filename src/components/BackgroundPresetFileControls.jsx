
/*
 * BackgroundPresetFileControls.jsx
 *
 * Phase 3 — Export / Import Background Presets
 *
 * - Save browser background settings as JSON
 * - Import saved presets
 * - Preserve unrelated browser settings
 * - Validate files before applying them
 * - Support additional Unity background storage keys
 *
 * No changes to the WebGL renderers.
 */

import { useRef, useState } from "react";
import {
  WAVE_MORPH_KEY,
  WAVE_MORPH_EVENT,
} from "../webgl/xmb/waveMorphSettings";
import {
  WAVE_LIVING_STORAGE_KEY,
  WAVE_LIVING_EVENT,
} from "../webgl/xmb/waveLivingSettings";

/* ============================================================
   STORAGE CONFIGURATION
============================================================ */

const FILE_FORMAT = "unity-background-presets";
const FILE_VERSION = 1;
const MAX_FILE_SIZE = 1024 * 1024;

/*
 * Known storage keys from our background system.
 */
const KNOWN_STORAGE_KEYS = [
  "unity-xmb-gradient-settings-v1",
  "unity-scene-gradients-v1",
];



/*
 * Add an explicit key here if your custom per-scene
 * animation system uses a different storage name.
 */

const EXTRA_STORAGE_KEYS = [
  "unity-xmb-wave-appearance-v1",
  "unity-particle-appearance-v1",
  "unity-scene-spatial-v1",
    "unity-foundation-stream-motion-v1",
  WAVE_MORPH_KEY,
  WAVE_LIVING_STORAGE_KEY,
];
/*
 * Only export/import keys belonging to the
 * Unity background environment.
 */
function isBackgroundKey(key) {
  if (
    KNOWN_STORAGE_KEYS.includes(key) ||
    EXTRA_STORAGE_KEYS.includes(key)
  ) {
    return true;
  }

  return (
    key.startsWith("unity-") &&
    /gradient|background|environment|effect/i.test(key)
  );
}

function getBackgroundStorageKeys() {
  const keys = new Set([
    ...KNOWN_STORAGE_KEYS,
    ...EXTRA_STORAGE_KEYS,
  ]);

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);

    if (key && isBackgroundKey(key)) {
      keys.add(key);
    }
  }

  return [...keys];
}

/* ============================================================
   EXPORT
============================================================ */

function exportBackgroundSettings() {
  const settings = {};

  for (const key of getBackgroundStorageKeys()) {
    const stored = localStorage.getItem(key);

    if (stored === null) {
      continue;
    }

    try {
      const parsed = JSON.parse(stored);

      if (
        parsed !== null &&
        typeof parsed === "object"
      ) {
        settings[key] = parsed;
      }
    } catch {
      console.warn(
        "Skipping invalid background storage:",
        key
      );
    }
  }

  if (Object.keys(settings).length === 0) {
    throw new Error(
      "No saved background settings were found."
    );
  }

  const payload = {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
  };

  const content = JSON.stringify(
    payload,
    null,
    2
  );

  const blob = new Blob(
    [content],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  link.href = url;

  link.download =
    `unity-background-presets-${date}.json`;

  document.body.appendChild(link);

  link.click();
  link.remove();

  /*
   * Release the generated download URL.
   */
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return Object.keys(settings);
}

/* ============================================================
   IMPORT
============================================================ */

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validateImport(payload) {
  if (!isPlainObject(payload)) {
    throw new Error("Invalid preset file.");
  }

  if (payload.format !== FILE_FORMAT) {
    throw new Error(
      "This file is not a Unity background preset."
    );
  }

  if (payload.version !== FILE_VERSION) {
    throw new Error(
      "Unsupported background preset version."
    );
  }

  if (!isPlainObject(payload.settings)) {
    throw new Error(
      "The file contains no valid settings object."
    );
  }

  const entries = Object.entries(
    payload.settings
  );

  if (entries.length === 0) {
    throw new Error(
      "The preset file contains no saved settings."
    );
  }

  for (const [key, value] of entries) {
    if (!isBackgroundKey(key)) {
      throw new Error(
        `Unrecognized background storage key: ${key}`
      );
    }

    if (!isPlainObject(value)) {
      throw new Error(
        `Invalid configuration for: ${key}`
      );
    }

    if (
      key === "unity-xmb-gradient-settings-v1"
    ) {
      if (
        !isPlainObject(value.assignments) ||
        !isPlainObject(value.overrides)
      ) {
        throw new Error(
          "Invalid XMB gradient configuration."
        );
      }
    }
  }

  return entries;
}

function importBackgroundSettings(payload) {
  const entries = validateImport(payload);

  /*
   * Snapshot existing values before making changes.
   * If a write fails, restore the previous values.
   */
  const backup = new Map();

  for (const [key] of entries) {
    backup.set(
      key,
      localStorage.getItem(key)
    );
  }

  try {
    for (const [key, value] of entries) {
      localStorage.setItem(
        key,
        JSON.stringify(value)
      );
    }
  } catch (error) {
    for (const [key, value] of backup) {
      try {
        if (value === null) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, value);
        }
      } catch {
        // Storage recovery is best-effort.
      }
    }

    throw error;
  }

  /*
   * Notify the existing gradient subscribers.
   */
  window.dispatchEvent(
    new Event("unity-scene-gradients-changed")
  );

  // Storage events do not fire in the same tab that performed the write.
  // Notify both XMB editors so imported settings become visible immediately.
  const importedKeys = new Set(entries.map(([key]) => key));
  if (importedKeys.has(WAVE_MORPH_KEY)) {
    window.dispatchEvent(new Event(WAVE_MORPH_EVENT));
  }
  if (importedKeys.has(WAVE_LIVING_STORAGE_KEY)) {
    window.dispatchEvent(new Event(WAVE_LIVING_EVENT));
  }

  return entries.map(([key]) => key);
}

/* ============================================================
   UI
============================================================ */

const buttonStyle = {
  flex: 1,
  padding: "9px 10px",
  borderRadius: 7,
  border: "1px solid rgba(143,210,215,0.30)",
  background: "#14303A",
  color: "#EDF7F8",
  cursor: "pointer",
  fontSize: 12,
};

export default function BackgroundPresetFileControls() {
  const inputRef = useRef(null);

  const [message, setMessage] = useState("");
  const [imported, setImported] = useState(false);

  function handleExport() {
    try {
      const keys = exportBackgroundSettings();

      setMessage(
        `Exported ${keys.length} background storage ` +
        `group${keys.length === 1 ? "" : "s"}.`
      );
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleImport(event) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    try {
      if (file.size > MAX_FILE_SIZE) {
        throw new Error(
          "The selected preset file is too large."
        );
      }

      const text = await file.text();

      const payload = JSON.parse(text);

      const entries = validateImport(payload);

      const confirmed = window.confirm(
        `Import ${entries.length} background ` +
        "settings group(s)?\n\n" +
        "Matching saved settings will be replaced."
      );

      if (!confirmed) return;

      const keys = importBackgroundSettings(
        payload
      );

      setImported(true);

      setMessage(
        `Imported ${keys.length} background ` +
        `settings group${keys.length === 1 ? "" : "s"}. ` +
        "Reload to apply all settings."
      );
    } catch (error) {
      setImported(false);

      setMessage(
        error instanceof SyntaxError
          ? "Invalid JSON file."
          : error.message
      );
    }
  }

  return (
    <div
      style={{
        borderTop:
          "1px solid rgba(143,210,215,0.20)",
        paddingTop: 16,
        marginTop: 20,
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          marginBottom: 7,
        }}
      >
        Preset Backup
      </div>

      <div
        style={{
          fontSize: 11,
          opacity: 0.65,
          lineHeight: 1.5,
          marginBottom: 13,
        }}
      >
        Export your saved background presets,
        or import a previous configuration.
      </div>

      <div
        style={{
          display: "flex",
          gap: 8,
        }}
      >
        <button
          type="button"
          style={buttonStyle}
          onClick={handleExport}
        >
          Export JSON
        </button>

        <button
          type="button"
          style={buttonStyle}
          onClick={() =>
            inputRef.current?.click()
          }
        >
          Import JSON
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImport}
        style={{ display: "none" }}
      />

      {message && (
        <div
          role="status"
          style={{
            marginTop: 12,
            color: "#A1D9D9",
            fontSize: 11,
            lineHeight: 1.5,
          }}
        >
          {message}
        </div>
      )}

      {imported && (
        <button
          type="button"
          style={{
            ...buttonStyle,
            width: "100%",
            marginTop: 10,
            background: "#20505A",
          }}
          onClick={() =>
            window.location.reload()
          }
        >
          Reload & Apply Imported Settings
        </button>
      )}
    </div>
  );
}
