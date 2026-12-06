
import {
  useEffect,
  useState,
} from "react";

import {
  DEFAULT_STREAM_MOTION,
  STREAM_LIMITS,
  getAllStreamMotion,
  resetStreamMotion,
  subscribeStreamMotion,
  updateStreamMotion,
} from "../webgl/particles/particleStreamMotion";

const ITEMS = [
  [
    "formationSize",
    "Formation Size",
    "Scales the entire XYZ formation, not individual particle dots",
  ],
  [
    "speed",
    "Animation speed",
    "All time-based motion, including depth movement",
  ],
  [
    "amplitude",
    "Main wave amplitude",
    "Height of the primary sine movement",
  ],
  [
    "oscillation",
    "Oscillation strength",
    "Overall wave size and oscillation",
  ],
  [
    "sineFrequency",
    "Sine frequency",
    "Number of horizontal sine-wave cycles",
  ],
  [
    "cosineFrequency",
    "Cosine / depth frequency",
    "Frequency of the depth oscillation",
  ],
  [
    "phase",
    "Phase offset",
    "Shift the stream forward or backward in its cycle",
  ],
];

const sectionStyle = {
  padding: 16,
  border:
    "1px solid rgba(143,210,215,0.22)",
  borderRadius: 14,
  marginBottom: 16,
  background: "rgba(11,27,36,0.45)",
};

function StreamGroup({
  stream,
  title,
  values,
}) {
  return (
    <section style={sectionStyle}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <strong>{title}</strong>

        <button
          type="button"
          onClick={() =>
            resetStreamMotion(stream)
          }
        >
          Reset stream
        </button>
      </div>

      {ITEMS.map(
        ([name, title, help]) => {
          const [min, max] =
            STREAM_LIMITS[name];

          const value =
            values[name] ??
            DEFAULT_STREAM_MOTION[name];

          return (
            <label
              key={name}
              style={{
                display: "block",
                marginTop: 14,
              }}
            >
              <span
                style={{
                  display: "flex",
                  justifyContent:
                    "space-between",
                  gap: 10,
                  fontSize: 12,
                }}
              >
                <span>{title}</span>

                <output
                  style={{
                    fontVariantNumeric:
                      "tabular-nums",
                  }}
                >
                  {Number(value).toFixed(2)}
                </output>
              </span>

              <input
                type="range"
                min={min}
                max={max}
                step={
                  name === "phase"
                    ? 0.02
                    : 0.01
                }
                value={value}
                onChange={(event) =>
                  updateStreamMotion(
                    stream,
                    {
                      [name]: Number(
                        event.target.value
                      ),
                    }
                  )
                }
                style={{
                  display: "block",
                  width: "100%",
                  marginTop: 6,
                  accentColor: "#72D4D0",
                }}
              />

              <small
                style={{
                  display: "block",
                  opacity: 0.63,
                  marginTop: 2,
                }}
              >
                {help}
              </small>
            </label>
          );
        }
      )}
    </section>
  );
}

export default function FoundationParticleMotionControls() {
  const [config, setConfig] =
    useState(getAllStreamMotion);

  useEffect(
    () => subscribeStreamMotion(setConfig),
    []
  );

  return (
    <div>
      <p
        style={{
          fontSize: 12,
          opacity: 0.75,
          marginBottom: 16,
        }}
      >
        Each particle stream has independent
        motion. Neutral values reproduce
        the original animations.
      </p>

      <StreamGroup
        stream="main"
        title="Primary particle stream"
        values={config.main}
      />

      <StreamGroup
        stream="secondary"
        title="Secondary intertwined stream"
        values={config.secondary}
      />
    </div>
  );
}
