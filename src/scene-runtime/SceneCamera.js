/**
 * Foundation camera contract, shared by the existing particle and XMB GLSL.
 * Both systems currently produce clip z = -worldZ / cameraDistance, with the
 * same reference distance. Their independent artist controls remain intact.
 * A later delivery can replace the two projection formulas with a full view /
 * projection matrix without changing SceneRuntime or RenderCoordinator.
 */
export const SCENE_CAMERA = Object.freeze({
  referenceDistance: 2.65,
  defaultMinZ: -0.85,
  defaultMaxZ: 1.15,
  depthFunction: 'LEQUAL',
});

export function validateSharedDepthContext(gl) {
  const bits = gl.getParameter(gl.DEPTH_BITS);
  if (bits < 16) {
    throw new Error(`Shared composition requires a depth buffer (received ${bits} bits).`);
  }
  return bits;
}
