
/*
 * gradientRenderer.js
 *
 * UNITY — XMB-Style WebGL2 Gradient Renderer
 *
 * Phase 4 / Step 1
 *
 * - Smoothstep gradient blending inspired by
 *   the open-source PlayStation-3-XMB renderer
 * - Original monthly gradient angles
 * - Adjustable gradient balance
 * - Smooth scene-to-scene crossfades
 * - No continuous animation loop
 *
 * SceneGradientBackground.jsx controls
 * transitions and redraws.
 */

const VERTEX_SHADER = `#version 300 es
precision highp float;

out vec2 vUv;

void main() {
  vec2 position = vec2(
    float((gl_VertexID << 1) & 2),
    float(gl_VertexID & 2)
  );

  vUv = position;

  gl_Position = vec4(
    position * 2.0 - 1.0,
    0.0,
    1.0
  );
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;

uniform vec3 uFromTop;
uniform vec3 uFromBottom;

uniform vec3 uToTop;
uniform vec3 uToBottom;

uniform float uFromAngle;
uniform float uToAngle;

uniform float uFromIntensity;
uniform float uToIntensity;

uniform float uFromBalance;
uniform float uToBalance;

uniform float uBlend;

out vec4 outColor;

/*
 * Angle convention:
 *
 * 0 degrees  = left to right
 * 90 degrees = top to bottom
 *
 * vUv uses WebGL's bottom-left origin,
 * so the direction's Y component is
 * inverted to match XMB's Y-down gradient.
 */

vec3 sampleGradient(
  vec3 topColor,
  vec3 bottomColor,
  float angle,
  float intensity,
  float balance
) {
  float angleRad = radians(angle);

  vec2 direction = vec2(
    cos(angleRad),
    -sin(angleRad)
  );

  vec2 centeredUV = vUv - 0.5;

  /*
   * Normalize the directional range
   * to cover the viewport corners.
   */
  float span =
    abs(direction.x) +
    abs(direction.y);

  float t = dot(
    centeredUV,
    direction
  ) / max(span, 0.000001) + 0.5;

  t = clamp(t, 0.0, 1.0);

  /*
   * Original recreation's smoothstep:
   *
   * g = t * t * (3.0 - 2.0 * t)
   *
   * This produces a softer color transition
   * than a simple linear interpolation.
   */
  float g = t * t * (3.0 - 2.0 * t);

  /*
   * Adjustable gradient balance.
   *
   * balance = 0:
   *   Original smoothstep distribution.
   *
   * balance > 0:
   *   Starting color extends farther down.
   *
   * balance < 0:
   *   Ending color appears earlier.
   *
   * The endpoints themselves stay anchored.
   */
  float curve = exp(
    clamp(balance, -1.0, 1.0) * 1.35
  );

  g = pow(g, curve);

  vec3 color = mix(
    topColor,
    bottomColor,
    g
  );

  return color * max(intensity, 0.0);
}

void main() {
  vec3 fromColor = sampleGradient(
    uFromTop,
    uFromBottom,
    uFromAngle,
    uFromIntensity,
    uFromBalance
  );

  vec3 toColor = sampleGradient(
    uToTop,
    uToBottom,
    uToAngle,
    uToIntensity,
    uToBalance
  );

  vec3 finalColor = mix(
    fromColor,
    toColor,
    clamp(uBlend, 0.0, 1.0)
  );

  outColor = vec4(finalColor, 1.0);
}
`;

/* ============================================================
   DEFAULT GRADIENT
============================================================ */

const FALLBACK_GRADIENT = {
  top: "#050911",
  bottom: "#14243B",
  angle: 90,
  intensity: 1,
  balance: 0,
};

/* ============================================================
   HELPERS
============================================================ */

function clamp(value, min, max) {
  return Math.max(
    min,
    Math.min(max, value)
  );
}

function hexToRgb(hex) {
  if (typeof hex !== "string") {
    return [0, 0, 0];
  }

  let value = hex.trim().replace(
    /^#/,
    ""
  );

  if (/^[0-9a-f]{3}$/i.test(value)) {
    value = value
      .split("")
      .map((character) =>
        character + character
      )
      .join("");
  }

  if (!/^[0-9a-f]{6}$/i.test(value)) {
    return [0, 0, 0];
  }

  return [
    parseInt(value.slice(0, 2), 16) / 255,
    parseInt(value.slice(2, 4), 16) / 255,
    parseInt(value.slice(4, 6), 16) / 255,
  ];
}

function normalizeGradient(gradient) {
  const value = gradient || FALLBACK_GRADIENT;

  const angle = Number(value.angle);
  const intensity = Number(value.intensity);
  const balance = Number(value.balance ?? 0);

  return {
    top:
      typeof value.top === "string"
        ? value.top
        : FALLBACK_GRADIENT.top,

    bottom:
      typeof value.bottom === "string"
        ? value.bottom
        : FALLBACK_GRADIENT.bottom,

    angle: Number.isFinite(angle)
      ? angle
      : FALLBACK_GRADIENT.angle,

    intensity: Number.isFinite(intensity)
      ? clamp(intensity, 0, 4)
      : FALLBACK_GRADIENT.intensity,

    balance: Number.isFinite(balance)
      ? clamp(balance, -1, 1)
      : 0,
  };
}

/* ============================================================
   SHADER COMPILATION
============================================================ */

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);

  if (!shader) {
    throw new Error(
      "Unable to create gradient shader."
    );
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (
    !gl.getShaderParameter(
      shader,
      gl.COMPILE_STATUS
    )
  ) {
    const message = gl.getShaderInfoLog(shader);

    gl.deleteShader(shader);

    throw new Error(
      `Gradient shader compilation failed: ${message}`
    );
  }

  return shader;
}

function createProgram(gl) {
  const vertexShader = compileShader(
    gl,
    gl.VERTEX_SHADER,
    VERTEX_SHADER
  );

  const fragmentShader = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    FRAGMENT_SHADER
  );

  const program = gl.createProgram();

  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    throw new Error(
      "Unable to create gradient program."
    );
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);

  gl.linkProgram(program);

  const linked = gl.getProgramParameter(
    program,
    gl.LINK_STATUS
  );

  const message = linked
    ? ""
    : gl.getProgramInfoLog(program);

  gl.detachShader(program, vertexShader);
  gl.detachShader(program, fragmentShader);

  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!linked) {
    gl.deleteProgram(program);

    throw new Error(
      `Gradient program linking failed: ${message}`
    );
  }

  return program;
}

/* ============================================================
   WEBGL2 GRADIENT RENDERER
============================================================ */

export function createGradientRenderer(gl) {
  if (!gl) {
    throw new Error(
      "A WebGL2 context is required."
    );
  }

  const program = createProgram(gl);

  const vao = gl.createVertexArray();

  if (!vao) {
    gl.deleteProgram(program);

    throw new Error(
      "Unable to create gradient vertex array."
    );
  }

  const uniforms = {
    fromTop: gl.getUniformLocation(
      program,
      "uFromTop"
    ),

    fromBottom: gl.getUniformLocation(
      program,
      "uFromBottom"
    ),

    toTop: gl.getUniformLocation(
      program,
      "uToTop"
    ),

    toBottom: gl.getUniformLocation(
      program,
      "uToBottom"
    ),

    fromAngle: gl.getUniformLocation(
      program,
      "uFromAngle"
    ),

    toAngle: gl.getUniformLocation(
      program,
      "uToAngle"
    ),

    fromIntensity: gl.getUniformLocation(
      program,
      "uFromIntensity"
    ),

    toIntensity: gl.getUniformLocation(
      program,
      "uToIntensity"
    ),

    fromBalance: gl.getUniformLocation(
      program,
      "uFromBalance"
    ),

    toBalance: gl.getUniformLocation(
      program,
      "uToBalance"
    ),

    blend: gl.getUniformLocation(
      program,
      "uBlend"
    ),
  };

  let destroyed = false;

  function setColor(location, hex) {
    const [r, g, b] = hexToRgb(hex);

    gl.uniform3f(
      location,
      r,
      g,
      b
    );
  }

  /* ==========================================================
     RENDER ONE FRAME
  ========================================================== */

  function render(
    fromGradient,
    toGradient,
    blend = 1
  ) {
    if (
      destroyed ||
      gl.isContextLost()
    ) {
      return;
    }

    const from = normalizeGradient(
      fromGradient
    );

    const to = normalizeGradient(
      toGradient
    );

    gl.viewport(
      0,
      0,
      gl.drawingBufferWidth,
      gl.drawingBufferHeight
    );

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);

    gl.useProgram(program);
    gl.bindVertexArray(vao);

    setColor(
      uniforms.fromTop,
      from.top
    );

    setColor(
      uniforms.fromBottom,
      from.bottom
    );

    setColor(
      uniforms.toTop,
      to.top
    );

    setColor(
      uniforms.toBottom,
      to.bottom
    );

    gl.uniform1f(
      uniforms.fromAngle,
      from.angle
    );

    gl.uniform1f(
      uniforms.toAngle,
      to.angle
    );

    gl.uniform1f(
      uniforms.fromIntensity,
      from.intensity
    );

    gl.uniform1f(
      uniforms.toIntensity,
      to.intensity
    );

    gl.uniform1f(
      uniforms.fromBalance,
      from.balance
    );

    gl.uniform1f(
      uniforms.toBalance,
      to.balance
    );

    gl.uniform1f(
      uniforms.blend,
      clamp(
        Number(blend) || 0,
        0,
        1
      )
    );

    gl.drawArrays(
      gl.TRIANGLES,
      0,
      3
    );

    gl.bindVertexArray(null);
    gl.useProgram(null);
  }

  /* ==========================================================
     CLEANUP
  ========================================================== */

  function destroy() {
    if (destroyed) return;

    destroyed = true;

    if (!gl.isContextLost()) {
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    }
  }

  return {
    render,
    destroy,
  };
}
