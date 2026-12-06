
import { useEffect, useState } from "react";

import {
  PARTICLE_APPEARANCE_LIMITS,
  getSceneParticleAppearance,
  overrideSceneParticleAppearance,
  resetSceneParticleAppearance,
  subscribeParticleAppearance,
} from "../webgl/particles/particleAppearance";

const buttonStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 7,
  border: "1px solid rgba(143,210,215,0.30)",
  background: "#14303A",
  color: "#EDF7F8",
  cursor: "pointer",
};

function Slider({
  label,
  value,
  min,
  max,
  step = 0.01,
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
          {step >= 1
            ? value.toLocaleString()
            : Number(value).toFixed(2)}
        </span>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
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

function ColorControl({
  label,
  value,
  onChange,
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        marginBottom: 15,
      }}
    >
      <div>
        <div style={{ fontSize: 12 }}>
          {label}
        </div>

        <div
          style={{
            fontSize: 11,
            opacity: 0.65,
            marginTop: 4,
          }}
        >
          {value}
        </div>
      </div>

      <input
        type="color"
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        style={{
          width: 60,
          height: 34,
          cursor: "pointer",
        }}
      />
    </div>
  );
}

export default function ParticleAppearanceControls({
  sceneId = "home",
}) {
  const [, setRevision] = useState(0);

  useEffect(() => {
    return subscribeParticleAppearance(() => {
      setRevision((revision) => revision + 1);
    });
  }, []);

  const appearance = getSceneParticleAppearance(
    sceneId
  );

  function update(patch) {
    overrideSceneParticleAppearance(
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
        Structural Particles
      </div>

      <div
        style={{
          fontSize: 11,
          opacity: 0.65,
          lineHeight: 1.5,
          marginBottom: 18,
        }}
      >
        Customize the structural particle system
        independently from XMB waves and sparkles.
      </div>

      {/* COLORS */}

      <ColorControl
        label="Primary particle color"
        value={appearance.color}
        onChange={(value) =>
          update({ color: value })
        }
      />

      <ColorControl
        label="Secondary particle color"
        value={appearance.accentColor}
        onChange={(value) =>
          update({ accentColor: value })
        }
      />

      <div
        style={{
          height: 48,
          borderRadius: 8,
          marginBottom: 20,
          background: `linear-gradient(
            90deg,
            ${appearance.color},
            ${appearance.accentColor}
          )`,
          border:
            "1px solid rgba(255,255,255,0.12)",
        }}
      />

      {/* PARTICLE COUNT */}

      <div
        style={{
          borderTop:
            "1px solid rgba(143,210,215,0.20)",
          paddingTop: 16,
          marginBottom: 14,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        Particle Density
      </div>

      <Slider
        label="Structural Particle Count"
        value={appearance.particleCount}
        min={PARTICLE_APPEARANCE_LIMITS.particleCount[0]}
        max={PARTICLE_APPEARANCE_LIMITS.particleCount[1]}
        step={1000}
        onChange={(value) =>
          update({ particleCount: value })
        }
      />

      <div
        style={{
          fontSize: 10,
          lineHeight: 1.5,
          opacity: 0.6,
          marginBottom: 20,
        }}
      >
        Default: 20,000. Increasing beyond the
        current buffer capacity may briefly
        rebuild the particle renderer.
      </div>

      {/* APPEARANCE */}

      <div
        style={{
          borderTop:
            "1px solid rgba(143,210,215,0.20)",
          paddingTop: 16,
          marginBottom: 14,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        Appearance
      </div>

      <Slider
        label="Brightness"
        value={appearance.brightness}
        min={0}
        max={2}
        onChange={(value) =>
          update({ brightness: value })
        }
      />

      <Slider
        label="Glow intensity"
        value={appearance.glow}
        min={0}
        max={2}
        onChange={(value) =>
          update({ glow: value })
        }
      />

      <Slider
        label="Particle size"
        value={appearance.pointSize}
        min={0.5}
        max={10}
        step={0.1}
        onChange={(value) =>
          update({ pointSize: value })
        }
      />

      <Slider
        label="Opacity"
        value={appearance.opacity}
        min={0}
        max={1}
        onChange={(value) =>
          update({ opacity: value })
        }
      />

      {/* INTERACTION */}

      <div
        style={{
          borderTop:
            "1px solid rgba(143,210,215,0.20)",
          paddingTop: 16,
          marginBottom: 14,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        Interaction
      </div>

      <Slider
        label="Mouse interaction strength"
        value={appearance.pointerStrength}
        min={0}
        max={3}
        onChange={(value) =>
          update({ pointerStrength: value })
        }
      />

      {/* RESET */}

      <button
        type="button"
        style={{
          ...buttonStyle,
          marginTop: 8,
        }}
        onClick={() =>
          resetSceneParticleAppearance(sceneId)
        }
      >
        Reset Particle Appearance
      </button>
    </div>
  );
}
