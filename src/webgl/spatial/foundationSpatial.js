import { getSceneSettingsId } from "../../scenes/sceneRegistry";
/*
 * foundationSpatial.js
 *
 * Universal, scene-specific structural-particle transforms.
 *
 * The XMB wave retains its independent "wave" spatial target.
 * Structural particles use each scene's "particles" target.
 *
 * In development, read the latest saved particle configuration on demand,
 * preserving Foundation's existing live-edit behavior for every scene.
 * In production, use the published/default/session spatial configuration.
 *
 * Neutral settings preserve the original projection.
 */

import {
  SPATIAL_STORAGE_KEY,
  getSceneSpatialTransform,
  subscribeSceneSpatialSettings,
} from "./sceneSpatialSettings";

// Cache live settings per scene instead of repeatedly parsing localStorage
// for every structural/dust draw call. Editor updates and cross-tab storage
// events invalidate the cache through the existing settings subscription.
const spatialCache = new Map();
let spatialCacheSubscription = null;

function ensureLiveSettingsSubscription() {
  if (!spatialCacheSubscription && typeof window !== "undefined") {
    spatialCacheSubscription = subscribeSceneSpatialSettings(() => {
      spatialCache.clear();
    });
  }
}

// Vite HMR must never accumulate old window listeners.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    spatialCacheSubscription?.();
    spatialCacheSubscription = null;
    spatialCache.clear();
  });
}

function getSceneParticleTransform(sceneId) {
  sceneId = getSceneSettingsId(sceneId);
  ensureLiveSettingsSubscription();
  if (spatialCache.has(sceneId)) return spatialCache.get(sceneId);
  const result = resolveSceneParticleTransform(sceneId);
  spatialCache.set(sceneId, result);
  return result;
}

function resolveSceneParticleTransform(sceneId) {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(SPATIAL_STORAGE_KEY);

      if (raw) {
        const saved = JSON.parse(raw);
        const particles = saved?.scenes?.[sceneId]?.particles;

        if (
          particles !== null &&
          typeof particles === "object" &&
          !Array.isArray(particles)
        ) {
          // Validate the current saved particle target rather than relying on
          // a possibly stale settings snapshot. Keep wave settings independent.
          return getSceneSpatialTransform(sceneId, "particles", {
            scenes: {
              [sceneId]: { particles },
            },
          });
        }
      }
    } catch (error) {
      console.warn("Scene particle settings fallback:", error);
    }
  }

  return getSceneSpatialTransform(sceneId, "particles");
}

export function foundationSpatialForScene(sceneId) {
  // All 11 scenes use the same particle 3D controls. Unconfigured scenes
  // retain their neutral transforms, preserving existing scene visuals.
  return getSceneParticleTransform(sceneId);
}

/*
 * Column-major rotation matrix.
 * Preserves the original XYZ rotation order used by spline.js.
 */
export function foundationRotationMatrix(t, output = new Float32Array(9)) {
  const d = Math.PI / 180;

  const x = t.rotationX * d;
  const y = t.rotationY * d;
  const z = t.rotationZ * d;

  const cx = Math.cos(x);
  const sx = Math.sin(x);

  const cy = Math.cos(y);
  const sy = Math.sin(y);

  const cz = Math.cos(z);
  const sz = Math.sin(z);

  output[0] = cz * cy;
  output[1] = sz * cy;
  output[2] = -sy;
  output[3] = cz * sy * sx - sz * cx;
  output[4] = sz * sy * sx + cz * cx;
  output[5] = cy * sx;
  output[6] = cz * sy * cx + sz * sx;
  output[7] = sz * sy * cx - cz * sx;
  output[8] = cy * cx;
  return output;
}
