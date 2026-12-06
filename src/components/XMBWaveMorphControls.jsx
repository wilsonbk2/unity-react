
import {
  useEffect,
  useState,
} from "react";

import {
  WAVE_SHAPES,
  getSceneWaveMorph,
  updateSceneWaveMorph,
  resetSceneWaveMorph,
  subscribeWaveMorph,
} from "../webgl/xmb/waveMorphSettings";

export default function XMBWaveMorphControls({
  sceneId = "foundation",
}) {
  const [, setRevision] = useState(0);
  const settings = getSceneWaveMorph(sceneId);
  useEffect(() => subscribeWaveMorph(() => setRevision(value => value + 1)), []);

  const group = {
    marginTop: 18,
    padding: 16,
    borderRadius: 12,
    border:
      "1px solid rgba(143,210,215,0.24)",
    background: "rgba(11,27,36,0.45)",
  };

  const field = {
    display: "block",
    width: "100%",
    marginTop: 9,
  };

  return (
    <section style={group}>
      <strong>
        XMB Shape Morphing
      </strong>

      <p
        style={{
          fontSize: 12,
          opacity: 0.75,
          lineHeight: 1.6,
        }}
      >
        Preview geometry transformations
        without affecting the particle
        streams. The original PS3 wave
        remains the Foundation default.
      </p>

      <label
        style={{
          display: "block",
          marginTop: 12,
          fontSize: 12,
        }}
      >
        Target Geometry

        <select
          style={{
            ...field,
            padding: 9,
            borderRadius: 8,
            background: "#10242e",
            color: "#e9fbff",
          }}
          value={settings.shape}
          onChange={(event) =>
            updateSceneWaveMorph(
              sceneId,
              {
                shape: event.target.value,
              }
            )
          }
        >
          {WAVE_SHAPES.map((item) => (
            <option
              key={item.id}
              value={item.id}
            >
              {item.label}
            </option>
          ))}
        </select>
      </label>

      <label
        style={{
          display: "block",
          marginTop: 18,
          fontSize: 12,
        }}
      >
        <span
          style={{
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <span>Morph Duration</span>

          <output>
            {settings.duration.toFixed(1)}s
          </output>
        </span>

        <input
          style={{
            ...field,
            accentColor: "#72D4D0",
          }}
          type="range"
          min="0.3"
          max="8"
          step="0.1"
          value={settings.duration}
          onChange={(event) =>
            updateSceneWaveMorph(
              sceneId,
              {
                duration: Number(
                  event.target.value
                ),
              }
            )
          }
        />
      </label>

      <button
        type="button"
        onClick={() =>
          resetSceneWaveMorph(sceneId)
        }
        style={{
          marginTop: 16,
          padding: "9px 14px",
          borderRadius: 8,
          cursor: "pointer",
        }}
      >
        {sceneId === "chaos" ? "Restore Layered Shockwave" : sceneId === "home" ? "Restore Opening Flowing Veil" : "Return to Original PS3 Wave"}
      </button>
    </section>
  );
}
