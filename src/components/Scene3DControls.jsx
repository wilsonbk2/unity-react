
import {
  useEffect,
  useState,
} from "react";

import {
  SPATIAL_LIMITS,
  getSceneSpatialTransform,
  updateSceneSpatialTransform,
  resetSceneSpatialTransform,
  subscribeSceneSpatialSettings,
} from "../webgl/spatial/sceneSpatialSettings";

import { foundationSpatialDefaults } from "../author/foundationReset.js";

const headingStyle = {
  fontSize: 13,
  fontWeight: 600,
  marginTop: 20,
  marginBottom: 14,
  paddingTop: 16,
  borderTop:
    "1px solid rgba(143,210,215,0.20)",
};

const buttonStyle = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 7,
  border:
    "1px solid rgba(143,210,215,0.30)",
  background: "#14303A",
  color: "#EDF7F8",
  cursor: "pointer",
};

function SpatialSlider({
  label,
  name,
  value,
  onChange,
  onReset,
}) {
  const [min, max] = SPATIAL_LIMITS[name];

  const isRotation =
    name.startsWith("rotation");

  const step = isRotation ? 1 : 0.01;

  return (
    <div style={{ marginBottom: 14 }}>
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
        {onReset && <button type="button" onClick={onReset} aria-label={`Reset ${label} to authored default`}
          style={{ cursor: 'pointer', background: 'transparent', color: '#d8c7ff', border: 0, minHeight: 28 }}>Reset</button>}

        <span
          style={{
            color: "#88D7DC",
            fontVariantNumeric:
              "tabular-nums",
          }}
        >
          {isRotation
            ? `${Math.round(value)}°`
            : Number(value).toFixed(2)}
        </span>
      </div>

      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) =>
          onChange(
            Number(event.target.value)
          )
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

export default function Scene3DControls({
  sceneId = "foundation",
  target = "wave",
}) {
  const [, refresh] = useState(0);

  useEffect(() => {
    return subscribeSceneSpatialSettings(() => {
      refresh((value) => value + 1);
    });
  }, []);

  const settings = getSceneSpatialTransform(
    sceneId,
    target
  );

  const isWave = target === "wave";

  function update(name, value) {
    updateSceneSpatialTransform(
      sceneId,
      target,
      { [name]: value }
    );
  }

  function slider(name, label) {
    return (
      <SpatialSlider
        key={name}
        name={name}
        label={label}
        value={settings[name]}
        onChange={(value) => update(name, value)}
        onReset={sceneId === 'foundation' ? () => update(name, foundationSpatialDefaults(target)[name]) : undefined}
      />
    );
  }

  return (
    <div>
      <div
        style={{
          fontSize: 14,
          fontWeight: 600,
          marginBottom: 8,
        }}
      >
        {isWave
          ? "XMB Wave — 3D Transform"
          : "Structural Particles — 3D Transform"}
      </div>

      <div
        style={{
          fontSize: 11,
          opacity: 0.65,
          lineHeight: 1.6,
          marginBottom: 16,
        }}
      >
        Transform the entire 3D structure
        without modifying its underlying
        geometry or animation.
      </div>

      {/* POSITION */}

      <div style={headingStyle}>
        Position
      </div>

      {slider("positionX", "Position X")}
      {slider("positionY", "Position Y")}
      {slider("positionZ", "Position Z")}

      {/* ROTATION */}

      <div style={headingStyle}>
        Rotation
      </div>

      {slider("rotationX", "Rotation X")}
      {slider("rotationY", "Rotation Y")}
      {slider("rotationZ", "Rotation Z")}

      {/* SCALE */}

      <div style={headingStyle}>
        Scale
      </div>

      {slider("scaleX", "Scale X")}
      {slider("scaleY", "Scale Y")}
      {slider("scaleZ", "Scale Z")}

      {/* CAMERA */}

      <div style={headingStyle}>
        Camera & Perspective
      </div>

      {slider(
        "cameraDistance",
        "Camera Distance"
      )}

      {slider(
        "perspectiveStrength",
        "Perspective Strength"
      )}

      {/* DEPTH */}

      <div style={headingStyle}>
        Depth Range
      </div>

      {slider("minZ", "Minimum Z")}
      {slider("maxZ", "Maximum Z")}

      {/* RESET */}

      <div
        style={{
          marginTop: 20,
          paddingTop: 16,
          borderTop:
            "1px solid rgba(143,210,215,0.20)",
        }}
      >
        <button
          type="button"
          style={buttonStyle}
          onClick={() =>
            resetSceneSpatialTransform(
              sceneId,
              target
            )
          }
        >
          Reset 3D Transform
        </button>
      </div>

      <div
        style={{
          fontSize: 10,
          opacity: 0.55,
          lineHeight: 1.6,
          marginTop: 14,
        }}
      >
        {isWave
          ? "Wave transforms are scoped to the selected scene. A wave becomes visible when its scene composition enables it."
          : "Particle 3D transforms now apply in every scene; XMB wave and structural particles remain independent."}
      </div>
    </div>
  );
}
