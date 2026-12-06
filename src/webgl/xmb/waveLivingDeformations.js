
/*
 * Living XMB deformations.
 *
 * Each alternative shape has its own motion field.
 *
 * The Classic PS3 wave is unchanged.
 *
 * uLivingMotion:
 * x = intensity
 * y = speed
 * z = detail
 * w = breathing
 */

export const XMB_LIVING_DEFORMATION_GLSL = String.raw`

uniform vec4 uLivingMotion;

const float LIVE_PI = 3.141592653589793;


/* ============================================================
   LIVING HELIX
============================================================ */

vec3 livingHelix(vec2 uv, float t) {

  float a =
    uv.x * 7.8539816 +
    t * 0.14;

  vec3 radial = vec3(
    cos(a),
    0.0,
    sin(a)
  );

  vec3 tangent = vec3(
    -sin(a),
    0.0,
    cos(a)
  );

  /*
   * Traveling ripple down the helix.
   */

  float traveling = sin(
    uv.x * 22.0 -
    t * 1.9 +
    0.55 * sin(
      uv.y * 7.0 +
      t * 0.52
    )
  );

  /*
   * Cross-running surface ripple.
   */

  float crossRipple = sin(
    uv.y * 17.0 +
    uv.x * 9.0 +
    t * 1.15
  );

  float fine = sin(
    uv.x * 47.0 -
    uv.y * 23.0 -
    t * 3.1
  );

  float breathing = sin(
    t * 0.73 +
    uv.x * 3.0
  );

  float radialDisplacement =
    0.060 * traveling +
    0.027 * crossRipple +
    uLivingMotion.z * 0.011 * fine +
    uLivingMotion.w * 0.040 * breathing;

  return
    radial * radialDisplacement +

    tangent * (
      0.024 * sin(
        uv.x * 11.0 +
        t * 0.9
      )
    ) +

    vec3(
      0.0,
      0.040 * sin(
        uv.x * 13.0 -
        t * 1.5
      ),
      0.0
    );
}


/* ============================================================
   LIVING TORUS
============================================================ */

vec3 livingTorus(vec2 uv, float t) {

  float a =
    (uv.x + 1.0) * LIVE_PI +
    t * 0.055;

  float b =
    (uv.y + 1.0) * LIVE_PI;

  /*
   * Surface-normal direction.
   */

  vec3 outward = vec3(
    cos(a) * cos(b),
    sin(b),
    sin(a) * cos(b)
  );

  vec3 around = vec3(
    -sin(a),
    0.0,
    cos(a)
  );

  /*
   * Integer winding frequencies help
   * preserve continuity around the ring.
   */

  float ripple = sin(
    a * 7.0 -
    b * 3.0 -
    t * 2.4
  );

  float counter = sin(
    a * 12.0 +
    b * 5.0 +
    t * 1.6
  );

  float fine = sin(
    a * 23.0 -
    b * 13.0 -
    t * 3.7
  );

  float breathing = sin(
    t * 0.85
  );

  float surface =
    0.050 * ripple +
    0.025 * counter +
    uLivingMotion.z * 0.009 * fine +
    uLivingMotion.w * 0.035 * breathing;

  return
    outward * surface +

    around * (
      0.016 * sin(
        a * 6.0 +
        b * 2.0 -
        t * 0.9
      )
    );
}


/* ============================================================
   LIVING FOLDED SHEET
============================================================ */

vec3 livingFold(vec2 uv, float t) {

  /*
   * Primary traveling deformation.
   */

  float traveling =
    uv.x * 15.0 -
    t * 2.0 +

    0.8 * sin(
      uv.y * 6.0 +
      t * 0.46
    );

  /*
   * Secondary diagonal flow.
   */

  float layered =
    uv.x * 8.0 +
    uv.y * 13.0 +
    t * 1.25;

  float fine = sin(
    uv.x * 35.0 -
    uv.y * 24.0 -
    t * 3.2
  );

  float breathing = sin(
    t * 0.68 +
    uv.x * 2.0
  );

  /*
   * Independent XYZ displacement.
   */

  float y =
    0.090 * sin(traveling) +
    0.044 * sin(layered) +
    uLivingMotion.z * 0.020 * fine +
    uLivingMotion.w * 0.040 * breathing;

  float z =
    0.083 * cos(traveling * 0.85) +
    0.043 * sin(
      layered * 1.13 -
      t * 0.45
    ) +
    uLivingMotion.z * 0.014 *
    cos(
      uv.y * 31.0 +
      t * 2.1
    );

  float x =
    0.039 * sin(
      uv.y * 8.0 -
      t * 0.7
    );

  return vec3(x, y, z);
}


/* ============================================================
   COMBINE THE THREE DEFORMATION FIELDS

   The existing morph weights determine
   how much each shape contributes.

   When Classic has full weight, the
   original geometry returns untouched.
============================================================ */

vec3 applyLivingXMB(
  vec3 originalPosition,
  vec2 uv,
  float originalTime,
  vec4 weights
) {

  if (
    weights.x > 0.99999 ||
    uLivingMotion.x <= 0.00001
  ) {
    return originalPosition;
  }

  float t =
    originalTime * uLivingMotion.y;

  vec3 displacement =
    weights.y * livingHelix(uv, t) +
    weights.z * livingTorus(uv, t) +
    weights.w * livingFold(uv, t);

  /*
   * Motion fades naturally according to
   * the existing geometry morph weights.
   */

  return
    originalPosition +
    uLivingMotion.x * displacement;
}

`;
