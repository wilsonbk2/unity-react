import Foundation3DEditor from "./Foundation3DEditor";

import { useEffect, useState } from "react";


import {
  STORY_SCENES,
  getSceneAtProgress,
  subscribeSceneGradients,
} from "../scenes/scenePresets";

import ParticleAppearanceControls from
  "./ParticleAppearanceControls";

import {
  XMB_GRADIENT_PRESETS,
  DEFAULT_SCENE_XMB_PRESETS,
  loadXMBGradientConfig,
  getSceneGradient,
  getSceneXMBSettings,
  assignXMBPreset,
  overrideXMBSettings,
  resetXMBScene,
} from "../webgl/background/xmbGradientPresets";

import BackgroundPresetFileControls from
  "./BackgroundPresetFileControls";

import XMBWaveAppearanceControls from
  "./XMBWaveAppearanceControls";

import Scene3DControls from "./Scene3DControls";

/* ============================================================
   STYLES
============================================================ */

const panelStyle = {
  position: "absolute",
  right: 18,
  bottom: 68,
  zIndex: 200,
  width: "min(360px, calc(100vw - 36px))",
  maxHeight: "76vh",
  overflowX: "hidden",
  overflowY: "auto",
  overscrollBehaviorY: "contain",
  touchAction: "pan-y",
  pointerEvents: "auto",
  padding: 18,
  color: "#EDF7F8",
  background: "rgba(6, 15, 24, 0.95)",
  border: "1px solid rgba(139,211,218,0.28)",
  borderRadius: 14,
  backdropFilter: "blur(24px)",
  boxShadow: "0 18px 60px rgba(0,0,0,0.35)",
  fontFamily: "inherit",
};

const fieldStyle = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: 7,
  border: "1px solid rgba(143,210,215,0.25)",
  background: "#10242E",
  color: "#EDF7F8",
};

const buttonStyle = {
  padding: "9px 12px",
  borderRadius: 7,
  border: "1px solid rgba(143,210,215,0.30)",
  background: "#14303A",
  color: "#EDF7F8",
  cursor: "pointer",
};

/* ============================================================
   REUSABLE SLIDER
============================================================ */

function SettingSlider({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
}) {
  const decimals =
    step >= 1
      ? 0
      : step >= 0.01
        ? 2
        : 3;

  return (
    <div style={{ marginBottom: 13 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          fontSize: 12,
          marginBottom: 5,
        }}
      >
        <span>{label}</span>

        <span
          style={{
            color: "#88D7DC",
            fontVariantNumeric: "tabular-nums",
            flexShrink: 0,
          }}
        >
          {Number(value).toFixed(decimals)}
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

/* ============================================================
   UNITY VISUAL EDITOR
============================================================ */

export default function BackgroundControls({
  progress = 0,
  foundationOnly = false,
}) {
  const activeScene = getSceneAtProgress(
    progress
  ).id;

  const [open, setOpen] = useState(false);

  /*
   * Controls which editor panel is visible.
   *
   * Future tabs:
   * - Structural Particles
   * - Camera / 3D Transforms
   * - Scene Presets
   */
  const [activeTab, setActiveTab] = useState(
    "background"
  );

  const [selectedScene, setSelectedScene] =
    useState(activeScene);

  /*
   * Trigger an editor refresh whenever
   * gradient settings change.
   */
  const [, setRevision] = useState(0);

  /* ==========================================================
     CONFIGURATION SUBSCRIPTIONS
  ========================================================== */

  useEffect(() => {
    return subscribeSceneGradients(() => {
      setRevision((value) => value + 1);
    });
  }, []);

  /*
   * Automatically follow story navigation.
   */
  useEffect(() => {
    setSelectedScene(activeScene);
  }, [activeScene]);

  /* ==========================================================
     CURRENT SCENE GRADIENT
  ========================================================== */

  const config = loadXMBGradientConfig();

  const gradient = getSceneGradient(
    selectedScene,
    config
  );

  const xmbSettings = getSceneXMBSettings(
    selectedScene,
    config
  );

  const requestedPreset =
    config.assignments?.[selectedScene] ||
    DEFAULT_SCENE_XMB_PRESETS[selectedScene] ||
    "xmb-classic";

  const assignedPreset =
    Object.prototype.hasOwnProperty.call(
      XMB_GRADIENT_PRESETS,
      requestedPreset
    )
      ? requestedPreset
      : "xmb-classic";

  /* ==========================================================
     GRADIENT OPERATIONS
  ========================================================== */

  function updateGradient(patch) {
    overrideXMBSettings(
      selectedScene,
      patch
    );
  }

  function updatePreset(presetId) {
    assignXMBPreset(
      selectedScene,
      presetId
    );
  }

  function resetGradient() {
    resetXMBScene(selectedScene);
  }

  /* ==========================================================
     EDITOR TABS
  ========================================================== */

  const editorTabs = [
      {
        id: "background",
        label: "Background",
      },
      {
        id: "wave",
        label: "XMB Wave",
      },
      {
        id: "particles",
        label: "Particles",
      },
      {
        id: "wave-3d",
        label: "3D Studio",
      },
    ];

  /* ==========================================================
     RENDER
  ========================================================== */

  return (
    <div data-no-particle-burst onKeyDown={event => {
      if ([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) event.stopPropagation();
    }}>
      {/* =====================================================
          MAIN EDITOR BUTTON
      ===================================================== */}

      <button
        type="button"
        style={{
          ...buttonStyle,
          position: "absolute",
          right: 18,
          bottom: 18,
          zIndex: 201,
          background: "#163A44",
          fontWeight: 600,
        }}
        onClick={() =>
          setOpen((previous) => !previous)
        }
      >
        {open
          ? "Close Visual Editor"
          : "Visual Controls"}
      </button>

      {/* =====================================================
          EDITOR PANEL
      ===================================================== */}

      {open && (
        <div
          data-background-editor-scroll="true"
          style={panelStyle}
          onWheelCapture={(event) => {
            event.stopPropagation();
          }}
          onTouchMoveCapture={(event) => {
            event.stopPropagation();
          }}
        >
          {/* ===============================================
              HEADER
          =============================================== */}

          <div
            style={{
              fontSize: 15,
              fontWeight: 600,
              marginBottom: 5,
            }}
          >
            Unity Visual Editor
          </div>

          <div
            style={{
              fontSize: 11,
              opacity: 0.55,
              marginBottom: 18,
            }}
          >
            LIVE SCENE CONFIGURATION
          </div>

          {/* ===============================================
              SCENE SELECTION
          =============================================== */}

          <div style={{ marginBottom: 16 }}>
            <div
              style={{
                fontSize: 12,
                marginBottom: 6,
              }}
            >
              Journey point
            </div>

            <select
              value={selectedScene}
              onChange={(event) =>
                setSelectedScene(
                  event.target.value
                )
              }
              style={fieldStyle}
            >
              {STORY_SCENES.filter(scene => !foundationOnly || scene.id === 'foundation').map((scene) => (
                <option
                  key={scene.id}
                  value={scene.id}
                >
                  {scene.id.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {selectedScene !== activeScene && (
            <p style={{ fontSize: 11, lineHeight: 1.5, opacity: 0.78, marginBottom: 14 }}>
              Editing {selectedScene.toUpperCase()} while viewing {activeScene.toUpperCase()}.
              Navigate to the selected scene to preview its 3D changes.
            </p>
          )}

          {/* ===============================================
              EDITOR NAVIGATION TABS
          =============================================== */}

          
          {/* ===============================================
              EDITOR NAVIGATION TABS
          =============================================== */}

          <div
            role="tablist"
            aria-label="Visual editor controls"
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              marginBottom: 20,
              paddingBottom: 12,
              borderBottom:
                "1px solid rgba(143,210,215,0.20)",
            }}
          >
            {editorTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={
                  activeTab === tab.id
                }
                onClick={() =>
                  setActiveTab(tab.id)
                }
                style={{
                  ...buttonStyle,

                  flex: "1 1 45%",

                  padding: "9px 7px",
                  fontSize: 12,

                  fontWeight:
                    activeTab === tab.id
                      ? 600
                      : 400,

                  background:
                    activeTab === tab.id
                      ? "#23535F"
                      : "#10242E",

                  borderColor:
                    activeTab === tab.id
                      ? "#72D4D0"
                      : "rgba(143,210,215,0.22)",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>


          {/* ===============================================
              BACKGROUND TAB
          =============================================== */}

          {activeTab === "background" && (
            <div role="tabpanel">
              {/* GRADIENT PRESET SELECTION */}

              <div style={{ marginBottom: 16 }}>
                <div
                  style={{
                    fontSize: 12,
                    marginBottom: 6,
                  }}
                >
                  XMB gradient preset
                </div>

                <select
                  value={assignedPreset}
                  onChange={(event) =>
                    updatePreset(
                      event.target.value
                    )
                  }
                  style={fieldStyle}
                >
                  {Object.entries(
                    XMB_GRADIENT_PRESETS
                  ).map(([id, preset]) => (
                    <option
                      key={id}
                      value={id}
                    >
                      {preset.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* GRADIENT PREVIEW */}

              <div
                style={{
                  height: 110,
                  borderRadius: 9,
                  marginBottom: 18,

                  border:
                    "1px solid rgba(255,255,255,0.12)",

                  background: `linear-gradient(
                    ${(gradient.angle + 90) % 360}deg,
                    ${gradient.top},
                    ${gradient.bottom}
                  )`,
                }}
              />

              {/* ===========================================
                  RGB CONTROLS
              =========================================== */}

              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 14,
                }}
              >
                Base RGB Color
              </div>

              <SettingSlider
                label="Red"
                value={xmbSettings.colorR}
                min={0}
                max={255}
                step={1}
                onChange={(value) =>
                  updateGradient({
                    colorR: value,
                  })
                }
              />

              <SettingSlider
                label="Green"
                value={xmbSettings.colorG}
                min={0}
                max={255}
                step={1}
                onChange={(value) =>
                  updateGradient({
                    colorG: value,
                  })
                }
              />

              <SettingSlider
                label="Blue"
                value={xmbSettings.colorB}
                min={0}
                max={255}
                step={1}
                onChange={(value) =>
                  updateGradient({
                    colorB: value,
                  })
                }
              />

              {/* ===========================================
                  XMB GRADIENT MULTIPLIERS
              =========================================== */}

              <div
                style={{
                  borderTop:
                    "1px solid rgba(143,210,215,0.20)",

                  paddingTop: 16,
                  marginTop: 18,
                  marginBottom: 14,

                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                XMB Gradient Multipliers
              </div>

              <SettingSlider
                label="Gradient Top Multiplier"
                value={
                  xmbSettings.gradientTopMul
                }
                min={0}
                max={0.3}
                step={0.005}
                onChange={(value) =>
                  updateGradient({
                    gradientTopMul: value,
                  })
                }
              />

              <SettingSlider
                label="Gradient Bottom Multiplier"
                value={
                  xmbSettings.gradientBotMul
                }
                min={0.2}
                max={1.2}
                step={0.005}
                onChange={(value) =>
                  updateGradient({
                    gradientBotMul: value,
                  })
                }
              />

              {/* ===========================================
                  RESET GRADIENT
              =========================================== */}

              <button
                type="button"
                style={{
                  ...buttonStyle,
                  width: "100%",
                  marginTop: 8,
                }}
                onClick={resetGradient}
              >
                Reset Scene XMB Gradient
              </button>
            </div>
          )}

          {/* ===============================================
              XMB WAVE TAB
          =============================================== */}

          {activeTab === "wave" && (
            <div role="tabpanel">
              <XMBWaveAppearanceControls
                sceneId={selectedScene}
              />
            </div>
          )}

          {/* PARTICLE CONTROLS */}

          {activeTab === "particles" && (
            <div role="tabpanel">
              <ParticleAppearanceControls
                sceneId={selectedScene}
              />
            </div>
          )}

          {/* ===============================================
                3D WAVE TRANSFORM TAB
            =============================================== */}

            {activeTab === "wave-3d" && (
              <div role="tabpanel">
                <Foundation3DEditor sceneId={selectedScene} />
              </div>
            )}

          {/* ===============================================
              EXPORT / IMPORT CONFIGURATIONS
          =============================================== */}

          {import.meta.env.DEV && (
            <BackgroundPresetFileControls />
          )}

          {/* ===============================================
              FOOTER
          =============================================== */}

          <div
            style={{
              marginTop: 14,
              fontSize: 10,
              lineHeight: 1.5,
              opacity: 0.55,
            }}
          >
            {import.meta.env.DEV
              ? "Development mode: Settings save in this browser. Export JSON to publish your final scene defaults."
              : "Preview mode: Changes are temporary and reset when you refresh the page."}
          </div>
        </div>
      )}
    </div>
  );
}
