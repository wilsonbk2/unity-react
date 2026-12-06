
import {
  useEffect,
  useState,
} from "react";

import {
  LIVING_LIMITS,
  getXMBLivingMotion,
  updateXMBLivingMotion,
  resetXMBLivingMotion,
  subscribeXMBLivingMotion,
} from "../webgl/xmb/waveLivingSettings";

const sliders = [
  [
    "intensity",
    "Ripple & deformation intensity",
    "0 disables the added deformation",
  ],

  [
    "speed",
    "Motion speed",
    "0 pauses the new motion",
  ],

  [
    "detail",
    "Fine surface detail",
    "Additional small traveling ripples",
  ],

  [
    "breathing",
    "Sculptural breathing",
    "Slow expansion and contraction",
  ],
];

export default function XMBWaveLivingControls({
  sceneId = "foundation",
}) {
  const [motion, setMotion] = useState(
    () => getXMBLivingMotion(sceneId)
  );

  useEffect(() => {
    setMotion(
      getXMBLivingMotion(sceneId)
    );

    return subscribeXMBLivingMotion(() => {
      setMotion(
        getXMBLivingMotion(sceneId)
      );
    });
  }, [sceneId]);

  return (
    <section
      style={{
        marginTop: 18,
        padding: 16,
        borderRadius: 12,
        border:
          "1px solid rgba(143,210,215,0.25)",
        background:
          "rgba(11,27,36,0.45)",
      }}
    >
      <strong>
        Living Geometry — Phase 5A
      </strong>

      <p
        style={{
          fontSize: 12,
          opacity: 0.75,
          lineHeight: 1.6,
        }}
      >
        Animates the helix, torus and
        folded sheet independently of
        the particle system. Classic PS3
        geometry remains unchanged.
      </p>

      {sliders.map(
        ([name, label, hint]) => (
          <label
            key={name}
            style={{
              display: "block",
              marginTop: 16,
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
              <span>{label}</span>

              <output>
                {motion[name].toFixed(2)}
              </output>
            </span>

            <input
              type="range"
              min={LIVING_LIMITS[name][0]}
              max={LIVING_LIMITS[name][1]}
              step="0.05"
              value={motion[name]}
              onChange={(event) =>
                updateXMBLivingMotion(
                  sceneId,
                  {
                    [name]: Number(
                      event.target.value
                    ),
                  }
                )
              }
              style={{
                width: "100%",
                accentColor: "#72D4D0",
                marginTop: 7,
              }}
            />

            <small
              style={{
                display: "block",
                opacity: 0.6,
              }}
            >
              {hint}
            </small>
          </label>
        )
      )}

      <button
        type="button"
        onClick={() =>
          resetXMBLivingMotion(sceneId)
        }
        style={{
          marginTop: 18,
          padding: "9px 12px",
          borderRadius: 8,
          cursor: "pointer",
        }}
      >
        Reset Living Geometry
      </button>
    </section>
  );
}
