import { FOUNDATION_RESET_GROUPS, resetFoundationSetting, resetEntireFoundation } from "../author/foundationReset.js";
import { useRef, useState } from "react";
import Scene3DControls from "./Scene3DControls";
import XMBWaveLivingControls from "./XMBWaveLivingControls";
import XMBWaveMorphControls from "./XMBWaveMorphControls";
import { resetSceneWaveMorph } from "../webgl/xmb/waveMorphSettings";
import FoundationParticleMotionControls from "./FoundationParticleMotionControls";
import { getSceneComposition } from "../scene-runtime/SceneComposer";

const options = [
  { id: "wave", name: "XMB wave" },
  { id: "particles", name: "Particles 3D" },
  { id: "streams", name: "Two stream motions" },
];

/*
 * Phase 5 Delivery 3: UNIVERSAL scene 3D editor.
 * Both spatial control sets are editable and saved independently for every
 * journey scene. Foundation-specific stream physics is NOT silently applied
 * to other scenes; those motion controls remain scoped to Foundation.
 *
 * The old 4-shape selector stays available in an explicit experimental lab:
 *   ?waveLab=1
 * It is not part of the production scene-authoring workflow.
 */
export default function Foundation3DEditor({ sceneId = "foundation" }) {
  const [active, setActive] = useState("wave");
  const resetButton = useRef(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetStatus, setResetStatus] = useState('');
  const [resetGroup, setResetGroup] = useState('particles');
  const [resetKey, setResetKey] = useState('brightness');
  const composition = getSceneComposition(sceneId);
  const waveActive = composition.wave.enabled;
  const streamMotionActive = sceneId === "foundation";
  const authoredOpening = sceneId === 'home';
  const screenAlignedChaos = sceneId === 'chaos';
  const labEnabled = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("waveLab") === "1";

  return (
    <div>
      {sceneId === 'foundation' && <div style={{ marginBottom: 16 }}>
        <button ref={resetButton} type="button" onClick={() => setConfirmReset(true)}>Reset entire Foundation</button>
        {confirmReset && <div role="group" aria-label="Confirm Foundation reset">
          <p>Restore all Foundation visual settings to the authored defaults? Other chapters are kept.</p>
          <button type="button" onClick={() => {
            try { resetEntireFoundation(); setResetStatus('Foundation restored to authored defaults.'); }
            catch { setResetStatus('Reset could not finish. Browser storage may be unavailable.'); }
            setConfirmReset(false); resetButton.current?.focus();
          }}>Confirm reset entire Foundation</button>
          <button type="button" onClick={() => { setConfirmReset(false); resetButton.current?.focus(); }}>Cancel</button>
        </div>}
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: 'pointer', paddingBlock: 10 }}>Reset one Foundation setting</summary>
          <label>Setting group <select aria-label="Foundation reset group" value={resetGroup} onChange={event => {
            const value = event.target.value; setResetGroup(value); setResetKey(Object.keys(FOUNDATION_RESET_GROUPS[value].defaults())[0]);
          }}>{Object.entries(FOUNDATION_RESET_GROUPS).map(([id, group]) => <option value={id} key={id}>{group.label}</option>)}</select></label>
          <label>Parameter <select aria-label="Foundation reset parameter" value={resetKey} onChange={event => setResetKey(event.target.value)}>
            {Object.keys(FOUNDATION_RESET_GROUPS[resetGroup].defaults()).map(key => <option key={key}>{key}</option>)}
          </select></label>
          <button type="button" onClick={() => {
            try { resetFoundationSetting(resetGroup, resetKey); setResetStatus(`${resetKey} restored to its authored default.`); }
            catch { setResetStatus('Setting reset could not finish. Browser storage may be unavailable.'); }
          }}>Reset selected parameter</button>
        </details>
        <p role="status">{resetStatus}</p>
      </div>}
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 12, lineHeight: 1.5 }}>
        Scene: <strong>{sceneId.toUpperCase()}</strong> — independent transforms
        are stored for each scene and each visual system.
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={active === option.id}
            onClick={() => setActive(option.id)}
            style={{
              flex: "1 1 125px", cursor: "pointer", padding: "9px 10px",
              borderRadius: 9, border: "1px solid rgba(143,210,215,0.3)",
              color: "#e9fbff", background: active === option.id ? "#23535f" : "#10242e",
            }}
          >
            {option.name}
          </button>
        ))}
      </div>

      {active === "wave" && (
        <>
          {!waveActive && (
            <p style={{ fontSize: 12, opacity: 0.75, lineHeight: 1.5 }}>
              This scene has no XMB surface assigned yet. Your 3D settings will
              be saved now and applied when this scene enables a wave structure.
              This scene will use the appropriate wave engine when enabled.
            </p>
          )}
          {authoredOpening && <p style={{ fontSize: 12, opacity: 0.75 }}>
            Opening uses its authored composition. Saved spatial and morph settings
            are retained; their editor adapters will return after scene art is finished.
          </p>}
          <fieldset disabled={authoredOpening} style={{ border: 0, padding: 0, margin: 0, opacity: authoredOpening ? 0.5 : 1 }}>
          <Scene3DControls sceneId={sceneId} target="wave" />
          {waveActive && (
            <>
              <XMBWaveLivingControls sceneId={sceneId} />
              {sceneId === "foundation" && (
                <button
                  type="button"
                  onClick={() => resetSceneWaveMorph("foundation")}
                  style={{ cursor: "pointer", marginTop: 10, padding: "8px 12px" }}
                >
                  Restore original PS3 wave shape
                </button>
              )}
              {(sceneId !== "foundation" || labEnabled) && <XMBWaveMorphControls sceneId={sceneId} />}
            </>
          )}
          </fieldset>
        </>
      )}

      {active === "particles" && (
        <>
          <p style={{ fontSize: 12, opacity: 0.7, lineHeight: 1.5 }}>
            {authoredOpening ? 'Opening placement is authored; saved controls are retained for a later adapter.'
              : screenAlignedChaos ? 'Chaos particles currently follow the screen-aligned optical shell. Independent placement will return with its 3D composition.'
                : 'Rotate, move and scale structural particles independently of the XMB surface.'}
          </p>
          <fieldset disabled={authoredOpening || screenAlignedChaos} style={{ border: 0, padding: 0, margin: 0,
            opacity: authoredOpening || screenAlignedChaos ? 0.5 : 1 }}>
          <Scene3DControls sceneId={sceneId} target="particles" />
          </fieldset>
        </>
      )}

      {active === "streams" && (
        streamMotionActive
          ? <FoundationParticleMotionControls />
          : <p style={{ fontSize: 12, opacity: 0.75, lineHeight: 1.5 }}>
              The two-stream sine/cosine motion editor currently belongs to
              Foundation. Other scenes have universal particle 3D transforms;
              scene-specific particle motion comes with the choreography API.
            </p>
      )}
    </div>
  );
}
