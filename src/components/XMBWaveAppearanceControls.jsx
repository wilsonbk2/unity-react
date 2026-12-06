
import { useEffect, useState } from "react";

import {
  WAVE_APPEARANCE_LIMITS,
  getSceneWaveAppearance,
  overrideSceneWaveAppearance,
  resetSceneWaveAppearance,
  subscribeWaveAppearance,
} from "../webgl/xmb/waveAppearance";

const sectionStyle = {
  borderTop: "1px solid rgba(143,210,215,0.20)",
  paddingTop: 16,
  marginTop: 16,
};

const buttonStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 7,
  border: "1px solid rgba(143,210,215,0.30)",
  background: "#14303A",
  color: "#EDF7F8",
  cursor: "pointer",
};

function WaveSlider({
  label,
  value,
  min,
  max,
  onChange,
}) {
  return (
    <div style={{ marginBottom: 15 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 6,
          fontSize: 12,
        }}
      >
        <span>{label}</span>
        <span
          style={{
            color: "#88D7DC",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {Number(value).toFixed(2)}
        </span>
      </div>

      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={0.01}
        value={value}
        onChange={(event) =>
          onChange(Number(event.target.value))
        }
        style={{
          width: "100%",
          accentColor: "#72D4D0",
          cursor: "pointer",
        }}
      />
    </div>
  );
}

export default function XMBWaveAppearanceControls({
  sceneId = "foundation",
}) {
  const [, setRevision] = useState(0);

  useEffect(() => {
    return subscribeWaveAppearance(() => {
      setRevision((value) => value + 1);
    });
  }, []);

  const appearance = getSceneWaveAppearance(
    sceneId
  );

  function update(patch) {
    overrideSceneWaveAppearance(
      sceneId,
      patch
    );
  }

  return (
    <div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          marginBottom: 8,
        }}
      >
        XMB Wave Appearance
      </div>

      <div
        style={{
          fontSize: 11,
          opacity: 0.65,
          lineHeight: 1.5,
          marginBottom: 18,
        }}
      >
        Customize the wave surface independently
        from the background and structural particles.
      </div>

      {/* WAVE COLOR */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
          marginBottom: 18,
        }}
      >
        <div>
          <div style={{ fontSize: 12 }}>
            Wave color
          </div>

          <div
            style={{
              fontSize: 11,
              opacity: 0.65,
              marginTop: 3,
            }}
          >
            {appearance.color}
          </div>
        </div>

        <input
          type="color"
          value={appearance.color}
          onChange={(event) =>
            update({
              color: event.target.value,
            })
          }
          style={{
            width: 62,
            height: 35,
            cursor: "pointer",
          }}
        />
      </div>

      {/* WHITE PREVIEW */}

      <div
        style={{
          height: 44,
          borderRadius: 8,
          marginBottom: 18,
          background: `linear-gradient(
            120deg,
            rgba(255,255,255,0.08),
            ${appearance.color},
            rgba(255,255,255,0.08)
          )`,
          border:
            "1px solid rgba(255,255,255,0.12)",
        }}
      />

      {/* BRIGHTNESS */}

      <WaveSlider
        label="Wave brightness"
        value={appearance.brightness}
        min={WAVE_APPEARANCE_LIMITS.brightness[0]}
        max={WAVE_APPEARANCE_LIMITS.brightness[1]}
        onChange={(value) =>
          update({ brightness: value })
        }
      />

      {/* OPACITY */}

      <WaveSlider
        label="Wave opacity"
        value={appearance.opacity}
        min={WAVE_APPEARANCE_LIMITS.opacity[0]}
        max={WAVE_APPEARANCE_LIMITS.opacity[1]}
        onChange={(value) =>
          update({ opacity: value })
        }
      />

      {/* HIGHLIGHTS */}

      <WaveSlider
        label="White highlight intensity"
        value={appearance.highlights}
        min={WAVE_APPEARANCE_LIMITS.highlights[0]}
        max={WAVE_APPEARANCE_LIMITS.highlights[1]}
        onChange={(value) =>
          update({ highlights: value })
        }
      />

      {/* EDGE GLOW */}

      <WaveSlider
        label="Soft edge glow"
        value={appearance.glow}
        min={WAVE_APPEARANCE_LIMITS.glow[0]}
        max={WAVE_APPEARANCE_LIMITS.glow[1]}
        onChange={(value) =>
          update({ glow: value })
        }
      />

      {/* RESET */}

      <div style={sectionStyle}>
        <button
          type="button"
          style={buttonStyle}
          onClick={() =>
            resetSceneWaveAppearance(sceneId)
          }
        >
          Reset Wave Appearance
        </button>
      </div>

      <div
        style={{
          marginTop: 13,
          fontSize: 10,
          opacity: 0.55,
          lineHeight: 1.5,
        }}
      >
        Appearance edits apply to the selected scene’s XMB surfaces.
        Chaos uses the same appearance settings across its three sheets.
      </div>
    </div>
  );
}
