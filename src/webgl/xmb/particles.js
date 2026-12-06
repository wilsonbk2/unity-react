import { XMB_SPARKLE_PROFILE_GLSL } from './sparkleProfile.js';
import { openingGLSL as g } from '../../scenes/openingArt.js';

'use strict';

/*
 * particles.js
 *
 * Based on the original PlayStation-3-XMB
 * sparkle renderer by linkev.
 *
 * Phase 2:
 * - Preserve original sparkle motion
 * - Preserve original additive appearance
 * - Follow the XMB wave's XYZ transformations
 * - Keep independent flow speed
 * - Support adjustable transform following
 * - Release WebGL resources on cleanup
 */

(function () {
  function compile(gl, source, type) {
    const shader = gl.createShader(type);

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error =
        gl.getShaderInfoLog(shader) ||
        'Sparkle shader compilation failed';

      gl.deleteShader(shader);
      throw new Error(error);
    }

    return shader;
  }

  function link(gl, vsSource, fsSource) {
    const program = gl.createProgram();

    const vertex = compile(
      gl,
      vsSource,
      gl.VERTEX_SHADER
    );

    const fragment = compile(
      gl,
      fsSource,
      gl.FRAGMENT_SHADER
    );

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);

    gl.linkProgram(program);

    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const error =
        gl.getProgramInfoLog(program) ||
        'Sparkle program linking failed';

      gl.deleteProgram(program);
      throw new Error(error);
    }

    return program;
  }

  function uniform(gl, program, name) {
    return gl.getUniformLocation(program, name);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function finiteValue(object, key, fallback) {
    const value = object?.[key];

    return Number.isFinite(value)
      ? value
      : fallback;
  }

  /*
   * Matches the rotation order and matrix layout
   * used by the XMB spline renderer:
   *
   * X -> Y -> Z
   */
  function buildRotationMatrix(transform, out) {
    const radians = Math.PI / 180;

    const x =
      finiteValue(transform, 'rotationX', 0) *
      radians;

    const y =
      finiteValue(transform, 'rotationY', 0) *
      radians;

    const z =
      finiteValue(transform, 'rotationZ', 0) *
      radians;

    const cx = Math.cos(x);
    const sx = Math.sin(x);

    const cy = Math.cos(y);
    const sy = Math.sin(y);

    const cz = Math.cos(z);
    const sz = Math.sin(z);

    out[0] = cz * cy;
    out[1] = sz * cy;
    out[2] = -sy;

    out[3] = cz * sy * sx - sz * cx;
    out[4] = sz * sy * sx + cz * cx;
    out[5] = cy * sx;

    out[6] = cz * sy * cx + sz * sx;
    out[7] = sz * sy * cx - cz * sx;
    out[8] = cy * cx;

    return out;
  }

  window.createParticlesLayer =
    function createParticlesLayer(gl, canvas) {
      const settings = window.PARTICLE_SETTINGS;

      if (!settings) {
        throw new Error('Missing PARTICLE_SETTINGS');
      }

      const program = link(
        gl,

        `#version 300 es
         precision highp float;

         in vec3 aSeed;

         uniform float uTime;
         uniform float flowSpeed;
         uniform float ratio;
         uniform float ptSizeBase;
         uniform float ptSizeVar;

         uniform vec3 uPosition;
         uniform vec3 uScale;
         uniform mat3 uRotationMatrix;

         uniform float uAspect;
         uniform float uCameraDistance;
         uniform float uPerspectiveStrength;
         uniform vec2 uDepthRange;
         uniform float uFollowWave;
         uniform float uHeroVeil;
         uniform float uHeroSide;

         out float vAlpha;
         out vec3 vHeroTint;

         void main() {
           /*
            * ORIGINAL XMB SPARKLE MOTION
            */
           gl_PointSize =
             aSeed.z * ptSizeVar + ptSizeBase;

           float time = uTime * flowSpeed;

           float x =
             fract(
               time * (aSeed.x - 0.5) / 15.0 +
               aSeed.y * 50.0
             ) * 2.0 - 1.0;

           float y =
             sin(
               sign(aSeed.y) *
               time * (aSeed.y + 1.5) / 4.0 +
               aSeed.x * 100.0
             ) /
             (
               (6.0 - aSeed.x * 4.0 * aSeed.y) /
               ratio
             );

           float opVar = mix(
             sin(
               time * (aSeed.x + 0.5) *
               12.0 + aSeed.y * 10.0
             ),
             sin(
               time * (aSeed.y + 1.5) *
               6.0 + aSeed.x * 4.0
             ),
             y * 0.5 + 0.5
           ) * aSeed.x + aSeed.y;

           vAlpha =
             opVar * opVar *
             (
               1.0 -
               fract(aSeed.x + time * 0.00285)
             );

           /*
            * PHASE 2 SPATIAL ALIGNMENT
            *
            * Convert the original screen-space
            * sparkle location into the same
            * world-space convention as XMB.
            */
           vec3 worldPosition = vec3(
             x * uAspect,
             y,
             0.0
           );

           // V8 keeps the original XMB sparkle motion but layers it onto the
           // authored opening veils. Most sparkles travel the veils; some stay
           // freer so the dark space retains premium ambient life.
           vHeroTint = vec3(1.0);
           if (uHeroVeil > 0.001) {
             float h = fract(abs(aSeed.y)*101.5 + aSeed.x*7.9 -
               uTime * (0.024 + abs(aSeed.x)*0.015));
             float approach = smoothstep(${g.approachStart},${g.approachEnd},h);
             float throat = exp(-pow((h-${g.throatU})/${g.throatWidth},2.0));
             float separation = ${g.sparkleSeparation} + ${g.sparkleGrowth} * approach + ${g.sparkleThroatGap} * throat;
             float center = ${g.centerY} + ${g.centerAmplitude}*sin(3.14159265*h*${g.centerFrequency}) - ${g.entryDrop}*smoothstep(.0,${g.entryEnd},h);
             float ripple = .044 * sin(13.5*h - uTime*.56 + aSeed.x*1.7);
             float face = aSeed.x * (.24 + .12*approach);
             vec3 hero = vec3(
               ${g.sparkleStartX} + ${g.sparkleLength}*h + uHeroSide * aSeed.x * .10 + .03*throat,
               center + uHeroSide*(separation + face + ripple),
               uHeroSide*.16 + aSeed.x*.44 +
               .09*sin(h*11.0-uTime*.34+aSeed.x*2.8)
             );
             float ambientMix = smoothstep(0.22,0.92,abs(aSeed.x));
             float heroMix = clamp(uHeroVeil,0.0,1.0) * mix(0.30, 1.0, ambientMix);
             worldPosition = mix(worldPosition,hero,heroMix);
             float fade = smoothstep(.0,.15,h) * (1.0-smoothstep(.94,1.0,h));
             float originalGlow = (.18 + .70 * vAlpha);
             float heroGlow = (.32 + .82 * abs(aSeed.x)) * fade * (.78+.68*throat);
             vAlpha = mix(originalGlow, heroGlow, heroMix);
             float tint = fract(aSeed.y*8.4 + aSeed.x*4.6);
             vHeroTint = tint < .35 ? vec3(.47,.81,1.0) :
               tint < .70 ? vec3(.75,.64,1.0) : vec3(.53,1.0,.91);
             gl_PointSize *= mix(1.0, 0.95 + .80*throat, heroMix);
           }

           worldPosition *= uScale;

           worldPosition =
             uRotationMatrix * worldPosition;

           worldPosition += uPosition;

           float z = clamp(
             worldPosition.z,
             uDepthRange.x,
             uDepthRange.y
           );

           float perspective =
             uCameraDistance /
             max(
               0.45,
               uCameraDistance - z
             );

           float perspectiveFactor = mix(
             1.0,
             perspective,
             clamp(
               uPerspectiveStrength,
               0.0,
               1.0
             )
           );

           vec2 projectedPosition = vec2(
             worldPosition.x /
               max(0.001, uAspect),
             worldPosition.y
           ) * perspectiveFactor;

           /*
            * Blend between original XMB sparkle
            * positions and transformed positions.
            *
            * Neutral transforms leave the original
            * appearance unchanged.
            */
           float follow = clamp(
             uFollowWave,
             0.0,
             1.0
           );

           vec2 finalPosition = mix(
             vec2(x, y),
             projectedPosition,
             follow
           );

           gl_Position = vec4(
             finalPosition,
             mix(
               0.0,
               -z / uCameraDistance,
               follow
             ),
             1.0
           );

           gl_PointSize *= mix(
             1.0,
             perspectiveFactor,
             follow
           );
         }`,

        `#version 300 es
         precision highp float;

         in float vAlpha;
         in vec3 vHeroTint;

         uniform float particleOpacity;

         out vec4 oColor;

         ${XMB_SPARKLE_PROFILE_GLSL}
         void main() {
           float sparkle=xmbSparkleProfile(gl_PointCoord);

           float a =
             vAlpha *
             particleOpacity *
             sparkle;

           /*
            * Transparent-canvas adaptation.
            *
            * Preserve the original additive
            * white sparkle appearance while
            * providing meaningful alpha.
            */
           oColor = vec4(
             vHeroTint * a,
             clamp(a, 0.0, 1.0)
           );
         }`
      );

      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();

      const seedLocation =
        gl.getAttribLocation(program, 'aSeed');

      if (seedLocation < 0) {
        throw new Error(
          'Missing sparkle attribute: aSeed'
        );
      }

      const rotationMatrix =
        new Float32Array(9);

      const uniforms = {
        time: uniform(gl, program, 'uTime'),
        flowSpeed: uniform(gl, program, 'flowSpeed'),
        ratio: uniform(gl, program, 'ratio'),
        opacity: uniform(
          gl,
          program,
          'particleOpacity'
        ),
        sizeBase: uniform(gl, program, 'ptSizeBase'),
        sizeVar: uniform(gl, program, 'ptSizeVar'),

        position: uniform(gl, program, 'uPosition'),
        scale: uniform(gl, program, 'uScale'),
        rotation: uniform(
          gl,
          program,
          'uRotationMatrix'
        ),
        aspect: uniform(gl, program, 'uAspect'),
        cameraDistance: uniform(
          gl,
          program,
          'uCameraDistance'
        ),
        perspectiveStrength: uniform(
          gl,
          program,
          'uPerspectiveStrength'
        ),
        depthRange: uniform(
          gl,
          program,
          'uDepthRange'
        ),
        heroVeil: uniform(gl, program, 'uHeroVeil'),
        heroSide: uniform(gl, program, 'uHeroSide'),
        followWave: uniform(
          gl,
          program,
          'uFollowWave'
        ),
      };

      let count = 0;
      let destroyed = false;

      function rebuildParticles(newCount) {
        count = Math.max(
          1,
          newCount | 0
        );

        const seeds =
          new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
          seeds[i * 3] = Math.random();

          seeds[i * 3 + 1] = Math.random();

          seeds[i * 3 + 2] =
            Math.pow(Math.random(), 8) + 0.1;
        }

        gl.bindVertexArray(vao);

        gl.bindBuffer(
          gl.ARRAY_BUFFER,
          buffer
        );

        gl.bufferData(
          gl.ARRAY_BUFFER,
          seeds,
          gl.STATIC_DRAW
        );

        gl.enableVertexAttribArray(
          seedLocation
        );

        gl.vertexAttribPointer(
          seedLocation,
          3,
          gl.FLOAT,
          false,
          0,
          0
        );

        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
      }

      rebuildParticles(settings.count);

      /*
       * Transform passed from the spline renderer.
       *
       * The sparkle simulation itself remains
       * independent of the spline simulation.
       */
      function render(timeSec, waveTransform = null, options = {}) {
        if (destroyed) {
          return;
        }

        const desiredCount = Math.max(
          1,
          options.heroVeil > 0.001 ? Math.max(3600, settings.count | 0)
            : (settings.count | 0)
        );

        if (desiredCount !== count) {
          rebuildParticles(desiredCount);
        }

        const aspect = Math.max(
          0.1,
          canvas.width / Math.max(1, canvas.height)
        );

        const transform =
          waveTransform ||
          window.XMB_TRANSFORM_SETTINGS ||
          {};

        buildRotationMatrix(
          transform,
          rotationMatrix
        );

        const cameraDistance = Math.max(
          0.45,
          finiteValue(
            transform,
            'cameraDistance',
            2.65
          )
        );

        const minZ = finiteValue(
          transform,
          'minZ',
          -0.85
        );

        const maxZ = finiteValue(
          transform,
          'maxZ',
          1.15
        );

        const follow = clamp(
          finiteValue(
            settings,
            'followWaveTransform',
            1
          ),
          0,
          1
        );

        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);

        gl.blendFuncSeparate(
          gl.ONE,
          gl.ONE,
          gl.ONE,
          gl.ONE_MINUS_SRC_ALPHA
        );

        gl.useProgram(program);

        gl.uniform1f(
          uniforms.time,
          timeSec
        );

        gl.uniform1f(
          uniforms.flowSpeed,
          settings.flowSpeed
        );

        gl.uniform1f(
          uniforms.ratio,
          clamp(aspect, 1, 2) * 0.375
        );

        gl.uniform1f(
          uniforms.opacity,
          options.heroVeil > 0.001 ? Math.max(0.72, settings.opacity)
            : settings.opacity
        );

        gl.uniform1f(
          uniforms.sizeBase,
          settings.sizeBase
        );

        gl.uniform1f(
          uniforms.sizeVar,
          settings.sizeVar
        );

        gl.uniform3f(
          uniforms.position,
          finiteValue(transform, 'positionX', 0),
          finiteValue(transform, 'positionY', 0),
          finiteValue(transform, 'positionZ', 0)
        );

        gl.uniform3f(
          uniforms.scale,
          finiteValue(transform, 'scaleX', 1),
          finiteValue(transform, 'scaleY', 1),
          finiteValue(transform, 'scaleZ', 1)
        );

        gl.uniformMatrix3fv(
          uniforms.rotation,
          false,
          rotationMatrix
        );

        gl.uniform1f(
          uniforms.aspect,
          aspect
        );

        gl.uniform1f(
          uniforms.cameraDistance,
          cameraDistance
        );

        gl.uniform1f(
          uniforms.perspectiveStrength,
          clamp(
            finiteValue(
              transform,
              'perspectiveStrength',
              0
            ),
            0,
            1
          )
        );

        gl.uniform2f(
          uniforms.depthRange,
          Math.min(minZ, maxZ),
          Math.max(minZ, maxZ)
        );

        gl.uniform1f(uniforms.heroVeil,
          Number.isFinite(options.heroVeil) ? clamp(options.heroVeil, 0, 1) : 0);
        gl.uniform1f(uniforms.heroSide, options.heroSide === -1 ? -1 : 1);
        gl.uniform1f(
          uniforms.followWave,
          options.heroVeil > 0.001 ? 1 : follow
        );

        gl.bindVertexArray(vao);

        gl.drawArrays(
          gl.POINTS,
          0,
          count
        );

        gl.bindVertexArray(null);
      }

      function destroy() {
        if (destroyed) {
          return;
        }

        destroyed = true;

        gl.bindVertexArray(null);

        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
      }

      return {
        render,
        destroy,
      };
    };
})();
