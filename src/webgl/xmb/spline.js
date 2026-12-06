import { createCrestSpray } from './crestSpray.js';
import { ECOSYSTEM_OCEAN_GLSL } from './ecosystemOcean.js';
import { SHOCKWAVE_GLSL } from './shockwaveGeometry.js';
import { shockwaveFrame } from '../chaos/shockwaveAxis.js';
import { OPENING_VEIL_GLSL } from './openingVeilGeometry.js';



'use strict';


import { XMB_LIVING_DEFORMATION_GLSL } from "./waveLivingDeformations";


import { getXMBLivingMotion, subscribeXMBLivingMotion } from "./waveLivingSettings";





import {


  getSceneWaveMorph,


  subscribeWaveMorph,


} from './waveMorphSettings';





/*


 * spline.js


 *


 * Authentic XMB spline wave renderer.


 *


 * Features:


 * - Original XMB spline geometry and animation


 * - Independent XYZ transforms


 * - Camera-compatible perspective


 * - Live scene-specific 3D controls


 * - Live wave appearance controls


 * - Proper GPU resource cleanup


 */





import {


  loadSceneSpatialConfig,


  getSceneSpatialTransform,


  subscribeSceneSpatialSettings,


} from "../spatial/sceneSpatialSettings";





import {


  getSceneWaveAppearance,


  subscribeWaveAppearance,


} from "./waveAppearance";





(function () {


  const hasOwn = (object, key) =>


    Object.prototype.hasOwnProperty.call(object, key);





  /* ============================================================


     WEBGL UTILITIES


  ============================================================ */





  function compile(gl, source, type) {


    const shader = gl.createShader(type);





    gl.shaderSource(shader, source);


    gl.compileShader(shader);





    if (!gl.getShaderParameter(gl.COMPILE_STATUS ? shader : shader, gl.COMPILE_STATUS)) {


      const error =


        gl.getShaderInfoLog(shader) ||


        "Shader compilation failed";





      gl.deleteShader(shader);


      throw new Error(error);


    }





    return shader;


  }





  function link(gl, vertexSource, fragmentSource, feedbackVaryings = null) {


    const program = gl.createProgram();





    const vertexShader = compile(


      gl,


      vertexSource,


      gl.VERTEX_SHADER


    );





    const fragmentShader = compile(


      gl,


      fragmentSource,


      gl.FRAGMENT_SHADER


    );





    gl.attachShader(program, vertexShader);


    gl.attachShader(program, fragmentShader);





    if (feedbackVaryings) gl.transformFeedbackVaryings(program, feedbackVaryings, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);





    gl.deleteShader(vertexShader);


    gl.deleteShader(fragmentShader);





    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {


      const error =


        gl.getProgramInfoLog(program) ||


        "Program linking failed";





      gl.deleteProgram(program);


      throw new Error(error);


    }





    return program;


  }





  function uloc(gl, program, name) {


    return gl.getUniformLocation(program, name);


  }





  function aloc(gl, program, name) {


    const location = gl.getAttribLocation(


      program,


      name


    );





    if (location < 0) {


      throw new Error(


        "Missing shader attribute: " + name


      );


    }





    return location;


  }





  /* ============================================================


     FULLSCREEN QUAD


  ============================================================ */





  function createFullscreenQuad(gl, program) {


    const vao = gl.createVertexArray();


    const buffer = gl.createBuffer();





    gl.bindVertexArray(vao);


    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);





    gl.bufferData(


      gl.ARRAY_BUFFER,


      new Float32Array([


        -1, -1,


         1, -1,


        -1,  1,


         1,  1,


      ]),


      gl.STATIC_DRAW


    );





    const location = aloc(


      gl,


      program,


      "aPos"


    );





    gl.enableVertexAttribArray(location);





    gl.vertexAttribPointer(


      location,


      2,


      gl.FLOAT,


      false,


      0,


      0


    );





    gl.bindVertexArray(null);


    gl.bindBuffer(gl.ARRAY_BUFFER, null);





    return { vao, buffer };


  }





  /* ============================================================


     XMB WAVE GRID


  ============================================================ */





  function createGrid(gl, program, resolution) {


    const strips = resolution - 1;


    const verticesPerStrip = resolution * 2;





    const vertices = new Float32Array(


      strips * verticesPerStrip * 2


    );





    let vertexIndex = 0;





    for (let y = 0; y < strips; y++) {


      for (let x = 0; x < resolution; x++) {


        const fx =


          (x / (resolution - 1)) * 2 - 1;





        vertices[vertexIndex++] = fx;


        vertices[vertexIndex++] =


          ((y + 1) / (resolution - 1)) * 2 - 1;





        vertices[vertexIndex++] = fx;


        vertices[vertexIndex++] =


          (y / (resolution - 1)) * 2 - 1;


      }


    }





    const indices = new Uint16Array(


      strips * (verticesPerStrip + 2) - 2


    );





    let indexPosition = 0;


    let base = 0;





    for (let strip = 0; strip < strips; strip++) {


      if (strip > 0) {


        indices[indexPosition++] = base - 1;


        indices[indexPosition++] = base;


      }





      for (let i = 0; i < verticesPerStrip; i++) {


        indices[indexPosition++] = base + i;


      }





      base += verticesPerStrip;


    }





    const vao = gl.createVertexArray();





    gl.bindVertexArray(vao);





    const vertexBuffer = gl.createBuffer();





    gl.bindBuffer(


      gl.ARRAY_BUFFER,


      vertexBuffer


    );





    gl.bufferData(


      gl.ARRAY_BUFFER,


      vertices,


      gl.STATIC_DRAW


    );





    const positionLocation = aloc(


      gl,


      program,


      "aPos"


    );





    gl.enableVertexAttribArray(


      positionLocation


    );





    gl.vertexAttribPointer(


      positionLocation,


      2,


      gl.FLOAT,


      false,


      8,


      0


    );





    const indexBuffer = gl.createBuffer();





    gl.bindBuffer(


      gl.ELEMENT_ARRAY_BUFFER,


      indexBuffer


    );





    gl.bufferData(


      gl.ELEMENT_ARRAY_BUFFER,


      indices,


      gl.STATIC_DRAW


    );





    gl.bindVertexArray(null);


    gl.bindBuffer(gl.ARRAY_BUFFER, null);





    return {


      vao,


      indexCount: indexPosition,


      vertexBuffer,


      indexBuffer,


    };


  }





  /* ============================================================


     BACKGROUND GRADIENT HELPERS


  ============================================================ */





  function clamp01(value) {


    return Math.max(


      0,


      Math.min(1, value)


    );


  }





  function angleToDirection(angleDegrees) {


    const radians =


      (angleDegrees * Math.PI) / 180;





    return [


      Math.cos(radians),


      Math.sin(radians),


    ];


  }





  function computeDirectionRange(x, y) {


    const values = [


      0,


      x,


      y,


      x + y,


    ];





    const minimum = Math.min(...values);


    const maximum = Math.max(...values);





    return {


      tMin: minimum,


      tSpan: Math.max(


        0.000001,


        maximum - minimum


      ),


    };


  }





  function toRgb01(rgb) {


    return [


      clamp01((rgb[0] || 0) / 255),


      clamp01((rgb[1] || 0) / 255),


      clamp01((rgb[2] || 0) / 255),


    ];


  }





  function resolveBackgroundGradient(settings) {


    const presets =


      window.BG_GRADIENT_PRESETS || {};





    const presetKey = String(


      settings.gradientPreset || "default"


    );





    const preset = presets[presetKey];





    if (


      preset &&


      !preset.legacy &&


      preset.colorStart &&


      preset.colorEnd


    ) {


      const direction = angleToDirection(


        preset.angleDeg || 0


      );





      const range = computeDirectionRange(


        direction[0],


        direction[1]


      );





      return {


        startRgb: toRgb01(preset.colorStart),


        endRgb: toRgb01(preset.colorEnd),


        dir: direction,


        tMin: range.tMin,


        tSpan: range.tSpan,


      };


    }





    const red = settings.colorR / 255;


    const green = settings.colorG / 255;


    const blue = settings.colorB / 255;





    const top = [


      red * settings.gradientTopMul,


      green * settings.gradientTopMul,


      blue * settings.gradientTopMul * 1.2,


    ];





    const bottom = [


      red * settings.gradientBotMul,


      green * settings.gradientBotMul,


      blue * settings.gradientBotMul,


    ];





    return {


      startRgb: top,


      endRgb: bottom,


      dir: [0, 1],


      tMin: 0,


      tSpan: 1,


    };


  }





  /* ============================================================


     XYZ ROTATION MATRIX


  ============================================================ */





  function buildRotationMatrix(


    xDegrees,


    yDegrees,


    zDegrees,


    output


  ) {


    const factor = Math.PI / 180;





    const x = xDegrees * factor;


    const y = yDegrees * factor;


    const z = zDegrees * factor;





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





  /* ============================================================


     XMB SPLINE LAYER


  ============================================================ */





  window.createSplineLayer = function createSplineLayer(


    gl,


    canvas,


    options = {}


  ) {


    // Each spline instance owns its own morph/appearance state.  The default


    // is strictly Foundation to preserve the original PS3 rendering path.


    const sceneId = typeof options.sceneId === "string" ? options.sceneId : "foundation";


    const defaultMorphShape = sceneId === "home"
      ? (options.defaultMorphShape === "classic" ? "classic" : "fold") : sceneId === "chaos" ? "shockwave" : (options.defaultMorphShape || "classic");


    const settings = window.SPLINE_SETTINGS;





    if (!settings) {


      throw new Error(


        "Missing SPLINE_SETTINGS"


      );


    }





    if (!window.PS3SplineReverse) {


      throw new Error(


        "Missing PS3SplineReverse"


      );


    }





    /* ==========================================================


       TRANSFORM DEFAULTS


    ========================================================== */





    /*


     * IMPORTANT FIX:


     *


     * Every 3D slider must have a matching


     * property in the renderer.


     *


     * Older XMB settings may omit these values.


     * Without these defaults, setTransform()


     * silently ignores slider updates.


     */





    const transformDefaults = {


      positionX: 0,


      positionY: 0,


      positionZ: 0,





      rotationX: 0,


      rotationY: 0,


      rotationZ: 0,





      scaleX: 1,


      scaleY: 1,


      scaleZ: 1,





      cameraDistance: 2.65,


      perspectiveStrength: 0,





      minZ: -0.85,


      maxZ: 1.15,





      ...(window.XMB_TRANSFORM_SETTINGS || {}),


    };





    const transform = {


      ...transformDefaults,


    };





    const rotationMatrix =


      new Float32Array(9);





    let destroyed = false;





    /* ==========================================================


       BACKGROUND SHADER


    ========================================================== */





    const backgroundProgram = link(


      gl,





      `#version 300 es


       precision highp float;





       in vec2 aPos;


       out vec2 vUvYDown;





       void main() {


         vUvYDown = vec2(


           aPos.x * 0.5 + 0.5,


           1.0 - (aPos.y * 0.5 + 0.5)


         );





         gl_Position = vec4(


           aPos,


           0.0,


           1.0


         );


       }`,





      `#version 300 es


       precision highp float;





       in vec2 vUvYDown;


       out vec4 oColor;





       uniform vec3 uColorStart;


       uniform vec3 uColorEnd;


       uniform vec2 uDir;


       uniform float uTMin;


       uniform float uTSpan;





       void main() {


         float t = dot(


           vUvYDown,


           uDir


         );





         float u = clamp(


           (t - uTMin) /


             max(uTSpan, 0.000001),


           0.0,


           1.0


         );





         float gradient =


           u * u * (3.0 - 2.0 * u);





         oColor = vec4(


           mix(


             uColorStart,


             uColorEnd,


             gradient


           ),


           1.0


         );


       }`


    );





    /* ==========================================================


       XMB WAVE SHADER


    ========================================================== */





    const waveProgram = link(


      gl,





      `#version 300 es


       precision highp float;





       in vec2 aPos;





       uniform sampler2D uSplineTex;


       uniform float uTime;





       uniform float flowSpeed;


       uniform float tension;


       uniform float damping;


       uniform float length;


       uniform float spacing;


       uniform float perturbation;


       uniform float perturbationScale;


       uniform float timeStep;





       uniform float waveCosAmp;


       uniform float waveBias;


       uniform float waveHeightScale;


       uniform float waveSoftClip;





       uniform float ffdYAmp;


       uniform float ffdZAmp;


       uniform float zDetailScale;





       uniform vec3 ffdScale1;


       uniform vec3 ffdScale2;


       uniform vec3 ffdOffset;





       uniform vec3 uPosition;


       uniform vec3 uScale;


       uniform mat3 uRotationMatrix;





       uniform float uAspect;


       uniform float uCameraDistance;


       uniform float uPerspectiveStrength;


       uniform vec2 uDepthRange;





       /*


        * Phase 5 - GPU geometry morphing.


        *


        * These shapes reuse the existing


        * XMB surface geometry grid.


        *


        * The original spline is preserved


        * whenever classic weight = 1.


        */





       ${XMB_LIVING_DEFORMATION_GLSL}
${OPENING_VEIL_GLSL}





       uniform vec4 uMorphWeights;
       // Phase 6 Opening only. Foundation passes 0 and keeps original shader.
       uniform float uHeroVeil;
       uniform float uHeroSide;
       uniform float uChaosShock;
       uniform vec4 uShockAxis;
       uniform float uShockRadius;
       out float vShockAmount;
       out vec2 vShockUV;
       uniform float uShockLayer;
       uniform float uShockMorph;
       uniform float uOceanSurface,uOceanLayer,uOceanDistance,uOceanCorridor;
${ECOSYSTEM_OCEAN_GLSL}
       uniform float uJourneyChaos;
       ${SHOCKWAVE_GLSL}





       vec3 morphHelix(


         vec2 uv,


         float t


       ) {


         float angle =


           uv.x * 7.8539816 +


           t * 0.14;





         float radius =


           0.46 +


           uv.y * 0.20;





         return vec3(


           radius * cos(angle),





           uv.x * 0.78 +


           0.08 * sin(angle * 0.5),





           radius * sin(angle)


         );


       }





       vec3 morphTorus(


         vec2 uv,


         float t


       ) {


         float a =


           (uv.x + 1.0) * 3.14159265 +


           t * 0.055;





         float b =


           (uv.y + 1.0) * 3.14159265;





         float radius =


           0.57 +


           0.23 * cos(b);





         return vec3(


           radius * cos(a),


           0.23 * sin(b),


           radius * sin(a)


         );


       }





       vec3 morphFold(


         vec2 uv,


         float t


       ) {


         float fold =


           uv.x * 3.0 +


           uv.y * 3.6 +


           t * 0.20;





         return vec3(


           uv.x * 0.85,





           uv.y * 0.20 +


           sin(fold) * 0.26,





           uv.y * 0.52 +


           cos(fold * 1.16) * 0.30


         );


       }








       out vec4 vCrestSample;
       out vec3 vPos;
       out float vHeroVisibility;
       out float vHeroThroat;






       void main() {


         /*


          * ORIGINAL XMB SPLINE GEOMETRY


          */





         vec3 p = vec3(


           aPos.x,


           0.0,


           aPos.y


         );





         vec2 uv =


           (aPos + 1.0) * 0.5;





         p.y = texture(


           uSplineTex,


           uv


         ).r;





         vec3 ffd1 =


           p * ffdScale1 + ffdOffset;





         vec3 ffd2 =


           p * ffdScale2 + ffdOffset;





         p.y += sin(


           ffd1.x +


           uTime * flowSpeed


         ) * ffdYAmp;





         p.z += cos(


           ffd2.z +


           uTime * flowSpeed


         ) * ffdZAmp;





         float baseWave =


           cos(


             p.x * 2.0 -


             uTime * 0.5 * timeStep


           ) * waveCosAmp + waveBias;





         baseWave *=


           1.0 - damping;





         baseWave +=


           tension *


           sin(


             p.x * length +


             uTime *


               flowSpeed *


               timeStep *


               0.25


           );





         float structured =


           perturbation *


           perturbationScale *


           (


             sin(


               (


                 p.x * length * 6.0 +


                 p.z * 0.5


               ) *


               spacing * 0.01 +


               uTime *


                 flowSpeed *


                 timeStep *


                 0.7


             ) * 0.5


             +


             sin(


               (


                 p.x * length * 10.0 -


                 p.z * 0.8


               ) *


               spacing * 0.005 -


               uTime *


                 flowSpeed *


                 timeStep *


                 0.35


             ) * 0.25


           );





         float totalWave =


           (baseWave + structured) *


           waveHeightScale;





         totalWave =


           waveSoftClip *


           tanh(


             totalWave /


             max(


               waveSoftClip,


               0.0001


             )


           );





         p.y -= totalWave;





         vec2 uv2 = uv;





         uv2.x = fract(


           uv2.x -


           uTime *


             flowSpeed *


             0.04 *


             timeStep


         );





         p.z -= texture(


           uSplineTex,


           uv2


         ).r * zDetailScale;





         /*


          * INDEPENDENT WORLD TRANSFORM


          */








         /*


          * Blend alternative geometry targets


          * before the original XYZ transform.


          *


          * The original XMB wave remains


          * unchanged at classic weight 1.


          */





         vec3 originalSpline = p;
         if (uMorphWeights.x < 0.99999) {


           vec3 classic = p;





           p =


             classic * uMorphWeights.x +





             morphHelix(


               aPos,


               uTime


             ) * uMorphWeights.y +





             morphTorus(


               aPos,


               uTime


             ) * uMorphWeights.z +





             morphFold(


               aPos,


               uTime


             ) * uMorphWeights.w + morphShockwave(classic, aPos, uTime) * uShockMorph;


         }





         p = applyLivingXMB(p, aPos, uTime, uMorphWeights);

         p = mix(originalSpline, p, uJourneyChaos);
         p = applyOpeningVeil(p, aPos, uTime, uAspect, uHeroSide, uHeroVeil);
         float crestElevation = p.y;
         if(uOceanSurface>.5)p=ecosystemOcean(p,aPos,uTime,uAspect,uOceanLayer,uOceanDistance);
         if(uOceanCorridor>.5)p=ecosystemCorridor(p,uOceanDistance);




         vec3 worldPosition = vec3(


           p.x * uAspect,


           p.y,


           p.z


         );





         worldPosition *= uScale;





         worldPosition =


           uRotationMatrix *


           worldPosition;





         worldPosition += uPosition;
         vCrestSample = vec4(worldPosition, crestElevation);





         /*


          * CAMERA PROJECTION


          */





         float depthScale =


           max(


             0.01,


             uDepthRange.y - uDepthRange.x


           ) / 2.0;





         float depthCenter =


           (


             uDepthRange.x +


             uDepthRange.y


           ) * 0.5;





         /*


          * Depth range now remaps the actual


          * wave depth, instead of only clamping it.


          */





         float z = clamp(


           (


             worldPosition.z - 0.15


           ) * depthScale +


           depthCenter,





           uDepthRange.x,


           uDepthRange.y


         );





         if(uOceanSurface>.5)z=worldPosition.z;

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





         if(uOceanSurface>.5)perspectiveFactor=perspective;

         vec2 clipPosition = vec2(


           worldPosition.x /


             max(0.001, uAspect),


           worldPosition.y


         );





         clipPosition *=


           perspectiveFactor;





         /*


          * Shared camera framing.


          *


          * At the original camera distance,


          * this factor equals exactly 1.


          */





         clipPosition *=


           2.65 /


           max(


             0.45,


             uCameraDistance


           );





         gl_Position = vec4(


           clipPosition,


           uOceanSurface>.5?(-z/(uCameraDistance+abs(z))):-z / uCameraDistance,


           1.0


         );





         vShockUV = aPos;
         vShockAmount = uChaosShock;
         vPos = vec3(


           worldPosition.x /


             max(0.001, uAspect),


           worldPosition.y,


           z


         );
         // Fraction along sheet: brighten the throat; make tails airy.
         float heroH = clamp((aPos.x+1.0)*0.5,0.0,1.0);
         vHeroVisibility = uHeroVeil *
           smoothstep(0.0,0.18,heroH) * (1.0-smoothstep(0.91,1.0,heroH)) *
           (0.64+0.36*(1.0-abs(aPos.y)));
         vHeroThroat = exp(-pow((heroH-.405)/.115,2.0)) * uHeroVeil;



       }`,





      `#version 300 es


       precision highp float;





       in vec3 vPos;
       in float vHeroVisibility;
       in float vHeroThroat;


       uniform float uChaosShock;
       in float vShockAmount;
       in vec2 vShockUV;
       uniform float uLayerVisibility;
       uniform float uSharedDepthPass;


       out vec4 oColor;





       uniform float opacity;


       uniform float brightness;


       uniform float fresnelPower;


       uniform float fresnelScale;





       uniform vec3 uWaveTint;
       uniform vec3 uHeroThemeHighlight;


       uniform float uWhiteHighlights;


       uniform float uEdgeGlow;





       void main() {


         vec3 dx = dFdx(vPos);


         vec3 dy = dFdy(vPos);





         vec3 N = normalize(


           cross(dx, dy)


         );





         float F =


           fresnelScale *


           pow(


             1.0 +


             dot(


               vec3(0.0, 0.0, -1.0),


               N


             ),


             fresnelPower


           );





         float edge = clamp(


           F,


           0.0,


           1.0


         );





         float whiteMix = clamp(


           pow(edge, 1.6) *


             uWhiteHighlights,


           0.0,


           1.0


         );





         vec3 waveColor = mix(


           uWaveTint,


           vec3(1.0),


           whiteMix


         );





         float baseAlpha = clamp(


           F * opacity * brightness,


           0.0,


           1.0


         );





         float softEdge =


           sqrt(edge) *


           (1.0 - edge) *


           uEdgeGlow *


           opacity *


           0.35;





         float finalAlpha = clamp(


           baseAlpha + softEdge,


           0.0,


           1.0


         );





         // Front-facing XMB surfaces can have almost no Fresnel light.
         // For Opening ONLY, layer an art-directed translucent silk body,
         // fine-wave sheen and convergence glow. Foundation remains 1:1.
         float heroAlpha = vHeroVisibility *
           (0.56 + 0.22*clamp(vHeroThroat,0.0,1.0));
         float heroShimmer = 0.86 + .22*sin(vPos.x*13.0 - vPos.y*9.0);
         float heroEdge = 0.65 + 0.35*pow(abs(N.z), 0.55);
         finalAlpha = max(finalAlpha, heroAlpha*heroShimmer*heroEdge);
         waveColor = mix(waveColor,
           uHeroThemeHighlight,clamp(vHeroThroat*.55 + 0.16,0.0,1.0));

         if (vShockAmount > 0.0001) {
           float taper = 1.0-smoothstep(0.72,1.0,abs(vShockUV.x));
           float ridge = exp(-pow((abs(vShockUV.y)-0.70)/0.07,2.0));
           float core = exp(-pow(vShockUV.x/0.11,2.0)-pow(vShockUV.y/0.45,2.0));
           float body = (0.085 + ridge*0.38 + edge*0.22 + core*uEdgeGlow*0.45)
             * opacity * brightness * taper;
           finalAlpha = mix(finalAlpha, clamp(body,0.0,0.88),vShockAmount);
           waveColor = mix(waveColor, mix(uWaveTint,vec3(1.0),
             clamp((ridge*.45+core*.6)*uWhiteHighlights,0.0,1.0)),vShockAmount);
         }
         // Transparent wave edges should not hide particles in the shared pass.


         if (uSharedDepthPass > 0.5 && finalAlpha < 0.10) discard;


         oColor = vec4(


           waveColor,


           finalAlpha * uLayerVisibility


         );


       }`,
      sceneId === 'ecosystem' ? ['vCrestSample'] : null
    );
    const crestSpray = sceneId === 'ecosystem' ? createCrestSpray(gl, canvas, waveProgram) : null;





    /* ==========================================================


       GEOMETRY AND SPLINE TEXTURE


    ========================================================== */





    const backgroundQuad =


      createFullscreenQuad(


        gl,


        backgroundProgram


      );





    const grid = createGrid(


      gl,


      waveProgram,


      100


    );





    const TEXTURE_WIDTH = 256;


    const TEXTURE_HEIGHT = 64;





    const splineData = new Float32Array(


      TEXTURE_WIDTH * TEXTURE_HEIGHT


    );





    const splineTexture =


      gl.createTexture();





    gl.bindTexture(


      gl.TEXTURE_2D,


      splineTexture


    );





    gl.texParameteri(


      gl.TEXTURE_2D,


      gl.TEXTURE_WRAP_S,


      gl.CLAMP_TO_EDGE


    );





    gl.texParameteri(


      gl.TEXTURE_2D,


      gl.TEXTURE_WRAP_T,


      gl.CLAMP_TO_EDGE


    );





    gl.texParameteri(


      gl.TEXTURE_2D,


      gl.TEXTURE_MIN_FILTER,


      gl.LINEAR


    );





    gl.texParameteri(


      gl.TEXTURE_2D,


      gl.TEXTURE_MAG_FILTER,


      gl.LINEAR


    );





    gl.texImage2D(


      gl.TEXTURE_2D,


      0,


      gl.R32F,


      TEXTURE_WIDTH,


      TEXTURE_HEIGHT,


      0,


      gl.RED,


      gl.FLOAT,


      splineData


    );





    const reversePipeline =


      window.PS3SplineReverse.createPipeline();





    /* ==========================================================


       BACKGROUND UNIFORMS


    ========================================================== */





    const bgU = {


      colorStart: uloc(


        gl,


        backgroundProgram,


        "uColorStart"


      ),





      colorEnd: uloc(


        gl,


        backgroundProgram,


        "uColorEnd"


      ),





      dir: uloc(


        gl,


        backgroundProgram,


        "uDir"


      ),





      tMin: uloc(


        gl,


        backgroundProgram,


        "uTMin"


      ),





      tSpan: uloc(


        gl,


        backgroundProgram,


        "uTSpan"


      ),


    };





    /* ==========================================================


       WAVE UNIFORMS


    ========================================================== */





    const waveU = {


      sharedDepthPass: uloc(gl, waveProgram, "uSharedDepthPass"),


      livingMotion: uloc(gl, waveProgram, 'uLivingMotion'),


      chaosShock: uloc(gl, waveProgram, 'uChaosShock'),
      layerVisibility: uloc(gl, waveProgram, 'uLayerVisibility'),
      shockMorph: uloc(gl, waveProgram, 'uShockMorph'),
      shockLayer: uloc(gl, waveProgram, 'uShockLayer'),
      oceanCorridor:uloc(gl,waveProgram,'uOceanCorridor'),oceanDistance:uloc(gl,waveProgram,'uOceanDistance'),oceanSurface:uloc(gl,waveProgram,'uOceanSurface'),oceanLayer:uloc(gl,waveProgram,'uOceanLayer'),
      journeyChaos: uloc(gl, waveProgram, 'uJourneyChaos'),
      shockAxis: uloc(gl, waveProgram, 'uShockAxis'),
      shockRadius: uloc(gl, waveProgram, 'uShockRadius'),
      heroVeil: uloc(gl, waveProgram, 'uHeroVeil'),
      heroSide: uloc(gl, waveProgram, 'uHeroSide'),
      morphWeights: uloc(


        gl,


        waveProgram,


        'uMorphWeights'


      ),


      tex: uloc(


        gl,


        waveProgram,


        "uSplineTex"


      ),





      time: uloc(


        gl,


        waveProgram,


        "uTime"


      ),





      flowSpeed: uloc(


        gl,


        waveProgram,


        "flowSpeed"


      ),





      tension: uloc(


        gl,


        waveProgram,


        "tension"


      ),





      damping: uloc(


        gl,


        waveProgram,


        "damping"


      ),





      length: uloc(


        gl,


        waveProgram,


        "length"


      ),





      spacing: uloc(


        gl,


        waveProgram,


        "spacing"


      ),





      perturbation: uloc(


        gl,


        waveProgram,


        "perturbation"


      ),





      perturbationScale: uloc(


        gl,


        waveProgram,


        "perturbationScale"


      ),





      timeStep: uloc(


        gl,


        waveProgram,


        "timeStep"


      ),





      waveCosAmp: uloc(


        gl,


        waveProgram,


        "waveCosAmp"


      ),





      waveBias: uloc(


        gl,


        waveProgram,


        "waveBias"


      ),





      waveHeightScale: uloc(


        gl,


        waveProgram,


        "waveHeightScale"


      ),





      waveSoftClip: uloc(


        gl,


        waveProgram,


        "waveSoftClip"


      ),





      ffdScale1: uloc(


        gl,


        waveProgram,


        "ffdScale1"


      ),





      ffdScale2: uloc(


        gl,


        waveProgram,


        "ffdScale2"


      ),





      ffdOffset: uloc(


        gl,


        waveProgram,


        "ffdOffset"


      ),





      ffdYAmp: uloc(


        gl,


        waveProgram,


        "ffdYAmp"


      ),





      ffdZAmp: uloc(


        gl,


        waveProgram,


        "ffdZAmp"


      ),





      zDetailScale: uloc(


        gl,


        waveProgram,


        "zDetailScale"


      ),





      heroThemeHighlight: uloc(gl, waveProgram, "uHeroThemeHighlight"),
      tint: uloc(


        gl,


        waveProgram,


        "uWaveTint"


      ),





      whiteHighlights: uloc(


        gl,


        waveProgram,


        "uWhiteHighlights"


      ),





      edgeGlow: uloc(


        gl,


        waveProgram,


        "uEdgeGlow"


      ),





      opacity: uloc(


        gl,


        waveProgram,


        "opacity"


      ),





      brightness: uloc(


        gl,


        waveProgram,


        "brightness"


      ),





      fresnelPower: uloc(


        gl,


        waveProgram,


        "fresnelPower"


      ),





      fresnelScale: uloc(


        gl,


        waveProgram,


        "fresnelScale"


      ),





      position: uloc(


        gl,


        waveProgram,


        "uPosition"


      ),





      scale: uloc(


        gl,


        waveProgram,


        "uScale"


      ),





      rotationMatrix: uloc(


        gl,


        waveProgram,


        "uRotationMatrix"


      ),





      aspect: uloc(


        gl,


        waveProgram,


        "uAspect"


      ),





      cameraDistance: uloc(


        gl,


        waveProgram,


        "uCameraDistance"


      ),





      perspectiveStrength: uloc(


        gl,


        waveProgram,


        "uPerspectiveStrength"


      ),





      depthRange: uloc(


        gl,


        waveProgram,


        "uDepthRange"


      ),


    };





    /* ==========================================================


       LIVE WAVE APPEARANCE


    ========================================================== */








    /*


     * Continuous morph weights allow a new


     * shape selection while a prior transition


     * is still running.


     */





    const morphIds = [


      "classic",


      "helix",


      "torus",


      "fold",
      "shockwave",

    ];





    const shapeWeights = (shape) =>


      morphIds.map(


        (id) => Number(id === shape)


      );





    let morphSettings =


      getSceneWaveMorph(sceneId, defaultMorphShape);





    let morphWeights =


      shapeWeights(morphSettings.shape);





    let morphFrom = [...morphWeights];


    let morphTo = [...morphWeights];





    let morphStartTime = 0;


    let lastMorphTime = 0;





    const unsubscribeWaveMorph =


      subscribeWaveMorph(() => {


        if (destroyed) {


          return;


        }





        const updated =


          getSceneWaveMorph(sceneId, defaultMorphShape);





        if (


          updated.shape !==


          morphSettings.shape


        ) {


          morphFrom = [...morphWeights];





          morphTo =


            shapeWeights(updated.shape);





          morphStartTime =


            lastMorphTime;


        }





        morphSettings = updated;


      });





    // V5: in-memory story morph. No browser storage writes: the user's
    // Opening editor selection remains the authoritative HOME target.
    function setStoryMorphTarget(shape, seconds = 1.8) {
      if (destroyed || !morphIds.includes(shape)) return false;
      if (morphSettings.shape === shape && morphTo.every((n, i) => n === Number(morphIds[i] === shape))) return true;
      morphFrom = [...morphWeights];
      morphTo = shapeWeights(shape);
      morphStartTime = lastMorphTime;
      morphSettings = { ...morphSettings, shape, duration: Math.max(0.3, Math.min(8, seconds)) };
      return true;
    }

    function advanceWaveMorph(timeSec) {


      lastMorphTime = timeSec;





      const duration = Math.max(


        0.3,


        morphSettings.duration


      );





      const t = Math.max(


        0,


        Math.min(


          1,


          (timeSec - morphStartTime) /


            duration


        )


      );





      const eased =


        t * t * (3 - 2 * t);





      for (let i = 0; i < morphIds.length; i += 1) {


        morphWeights[i] =


          morphFrom[i] * (1 - eased) +


          morphTo[i] * eased;


      }


    }





    let livingMotion = getXMBLivingMotion(sceneId);


    const unsubscribeLivingMotion = subscribeXMBLivingMotion(() => {


      if (!destroyed) livingMotion = getXMBLivingMotion(sceneId);


    });





    let appearance =


      getSceneWaveAppearance(


        sceneId


      );





    const unsubscribeWaveAppearance =


      subscribeWaveAppearance(() => {


        if (destroyed) return;





        appearance =


          getSceneWaveAppearance(


            sceneId


          );


      });





    function waveColorToRgb(hex) {


      const color = hex.replace(


        "#",


        ""


      );





      return [


        parseInt(color.slice(0, 2), 16) / 255,


        parseInt(color.slice(2, 4), 16) / 255,


        parseInt(color.slice(4, 6), 16) / 255,


      ];


    }





    /* ==========================================================


       ORIGINAL SPLINE SIMULATION


    ========================================================== */





    function updateSplineTexture(timeSec) {


      const state =


        reversePipeline.writeDisplacementTexture(


          settings,


          timeSec,


          splineData,


          TEXTURE_WIDTH,


          TEXTURE_HEIGHT


        );





      gl.bindTexture(


        gl.TEXTURE_2D,


        splineTexture


      );





      gl.texSubImage2D(


        gl.TEXTURE_2D,


        0,


        0,


        0,


        TEXTURE_WIDTH,


        TEXTURE_HEIGHT,


        gl.RED,


        gl.FLOAT,


        splineData


      );





      window.__PS3_REVERSE_STATE =


        state;


    }





    /* ==========================================================


       LIVE TRANSFORM API


    ========================================================== */





    function setTransform(patch = {}) {


      if (destroyed) {


        return { ...transform };


      }





      const metadata =


        window.XMB_TRANSFORM_SETTINGS_META || {};





      for (const [key, raw] of Object.entries(patch)) {


        if (!hasOwn(transform, key)) {


          continue;


        }





        const value = Number(raw);





        if (!Number.isFinite(value)) {


          continue;


        }





        const limits = metadata[key];





        /*


         * Validate optional metadata.


         *


         * Missing limits must never prevent


         * a valid slider value from applying.


         */





        const minimum = Number(


          limits?.min


        );





        const maximum = Number(


          limits?.max


        );





        const validLimits =


          limits &&


          limits.min != null &&


          limits.max != null &&


          Number.isFinite(minimum) &&


          Number.isFinite(maximum) &&


          minimum <= maximum;





        transform[key] = validLimits


          ? Math.max(


              minimum,


              Math.min(maximum, value)


            )


          : value;


      }





      return { ...transform };


    }





    function getTransform() {


      return { ...transform };


    }





    function resetTransform() {


      return setTransform(


        transformDefaults


      );


    }





    /* ==========================================================


       LIVE SCENE SPATIAL SETTINGS


    ========================================================== */





    function applySceneSpatialSettings() {


      if (destroyed) return;





      const config =


        loadSceneSpatialConfig();





      const savedTransform =


        config.scenes?.[sceneId]?.wave;





      if (savedTransform) {


        /*


         * Restore original defaults first.


         * Then apply saved scene values.


         */





        setTransform(


          transformDefaults


        );





        setTransform(


          getSceneSpatialTransform(


            sceneId,


            "wave",


            config


          )


        );


      } else {


        resetTransform();


      }


    }





    /*


     * Initialize the spatial subscription


     * AFTER the transform API is defined.


     */





    applySceneSpatialSettings();





    const unsubscribeSceneSpatial =


      subscribeSceneSpatialSettings(


        applySceneSpatialSettings


      );





    /* ==========================================================


       APPLY 3D TRANSFORM UNIFORMS


    ========================================================== */





    function applyTransformUniforms() {


      const aspect = Math.max(


        0.1,


        canvas.width /


          Math.max(1, canvas.height)


      );





      buildRotationMatrix(


        transform.rotationX,


        transform.rotationY,


        transform.rotationZ,


        rotationMatrix


      );





      gl.uniform3f(


        waveU.position,


        transform.positionX,


        transform.positionY,


        transform.positionZ


      );





      gl.uniform3f(


        waveU.scale,


        transform.scaleX,


        transform.scaleY,


        transform.scaleZ


      );





      gl.uniformMatrix3fv(


        waveU.rotationMatrix,


        false,


        rotationMatrix


      );





      gl.uniform1f(


        waveU.aspect,


        aspect


      );





      gl.uniform1f(


        waveU.cameraDistance,


        transform.cameraDistance


      );





      gl.uniform1f(


        waveU.perspectiveStrength,


        transform.perspectiveStrength


      );





      gl.uniform2f(


        waveU.depthRange,


        Math.min(


          transform.minZ,


          transform.maxZ


        ),


        Math.max(


          transform.minZ,


          transform.maxZ


        )


      );


    }





    /* ==========================================================


       MAIN RENDER


    ========================================================== */





    let lastShockSimulation = -Infinity;
    function render(timeSec, options = {}) {
      const renderAppearance = options.appearance ?? appearance;


      if (destroyed) return;





      // The shared depth path draws this same wave twice.  Only the first


      // pass should advance/write the reverse-spline simulation.


      // Ordinary (legacy and parity) rendering still updates every frame.


      // The demo reuses its texture between 30 Hz simulation steps; geometry
      // still animates on the host clock. Other scenes keep their original rate.
      if (!options.colorOnly && (sceneId !== "chaos" || timeSec < lastShockSimulation ||
          timeSec - lastShockSimulation >= 1 / 30)) {
        updateSplineTexture(timeSec);
        if (sceneId === "chaos") lastShockSimulation = timeSec;
      }





      /* ========================================================


         OPTIONAL LEGACY GRADIENT


      ======================================================== */





      if (!window.XMB_WAVE_ONLY) {


        const gradient =


          resolveBackgroundGradient(


            settings


          );





        gl.disable(gl.DEPTH_TEST);


        gl.disable(gl.BLEND);





        gl.useProgram(


          backgroundProgram


        );





        gl.bindVertexArray(


          backgroundQuad.vao


        );





        gl.uniform3f(


          bgU.colorStart,


          ...gradient.startRgb


        );





        gl.uniform3f(


          bgU.colorEnd,


          ...gradient.endRgb


        );





        gl.uniform2f(


          bgU.dir,


          ...gradient.dir


        );





        gl.uniform1f(


          bgU.tMin,


          gradient.tMin


        );





        gl.uniform1f(


          bgU.tSpan,


          gradient.tSpan


        );





        gl.drawArrays(


          gl.TRIANGLE_STRIP,


          0,


          4


        );


      }





      /* ========================================================


         XMB WAVE RENDER


      ======================================================== */





      if (options.sharedDepth) {


        gl.enable(gl.DEPTH_TEST);


        gl.depthFunc(gl.LEQUAL);


        gl.depthMask(!options.colorOnly);


      } else {


        gl.disable(gl.DEPTH_TEST);


      }


      // Avoid alpha blending in the depth-only prepass.


      if (options.sharedDepth && !options.colorOnly) gl.disable(gl.BLEND);


      else gl.enable(gl.BLEND);





      gl.blendFuncSeparate(


        gl.SRC_ALPHA,


        gl.ONE_MINUS_SRC_ALPHA,


        gl.ONE,


        gl.ONE_MINUS_SRC_ALPHA


      );





      gl.useProgram(waveProgram);


      gl.uniform1f(waveU.sharedDepthPass, options.sharedDepth && !options.colorOnly ? 1 : 0);





      gl.activeTexture(gl.TEXTURE0);





      gl.bindTexture(


        gl.TEXTURE_2D,


        splineTexture


      );





      gl.uniform1i(


        waveU.tex,


        0


      );





      /* ========================================================


         ORIGINAL SPLINE PARAMETERS


      ======================================================== */





      gl.uniform1f(


        waveU.time,


        timeSec


      );





      gl.uniform1f(


        waveU.flowSpeed,


        settings.flowSpeed


      );





      gl.uniform1f(


        waveU.tension,


        settings.tension


      );





      gl.uniform1f(


        waveU.damping,


        settings.damping


      );





      gl.uniform1f(


        waveU.length,


        settings.length


      );





      gl.uniform1f(


        waveU.spacing,


        settings.spacing


      );





      gl.uniform1f(


        waveU.perturbation,


        settings.perturbation


      );





      gl.uniform1f(


        waveU.perturbationScale,


        settings.perturbationScale


      );





      gl.uniform1f(


        waveU.timeStep,


        settings.timeStep


      );





      gl.uniform1f(


        waveU.waveCosAmp,


        settings.waveCosAmp


      );





      gl.uniform1f(


        waveU.waveBias,


        settings.waveBias


      );





      gl.uniform1f(


        waveU.waveHeightScale,


        settings.waveHeightScale


      );





      gl.uniform1f(


        waveU.waveSoftClip,


        settings.waveSoftClip


      );





      gl.uniform3f(


        waveU.ffdScale1,


        settings.ffdScale1X,


        settings.ffdScale1Y,


        settings.ffdScale1Z


      );





      gl.uniform3f(


        waveU.ffdScale2,


        settings.ffdScale2X,


        settings.ffdScale2Y,


        settings.ffdScale2Z


      );





      gl.uniform3f(


        waveU.ffdOffset,


        settings.ffdOffsetX,


        settings.ffdOffsetY,


        settings.ffdOffsetZ


      );





      gl.uniform1f(


        waveU.ffdYAmp,


        settings.ffdYAmp


      );





      gl.uniform1f(


        waveU.ffdZAmp,


        settings.ffdZAmp


      );





      gl.uniform1f(


        waveU.zDetailScale,


        settings.zDetailScale


      );





      /* ========================================================


         LIVE APPEARANCE


      ======================================================== */





      gl.uniform1f(


        waveU.opacity,


        (renderAppearance.opacity + (1.0 - renderAppearance.opacity)
          * Math.max(0, Math.min(1, Number(options.heroVeil) || 0))
          + 0.18 * Math.max(0, Math.min(1, Number(options.heroVeil) || 0)))
          * (Number.isFinite(options.opacityScale)
          ? Math.max(0, Math.min(1, options.opacityScale)) : 1)


      );





      gl.uniform1f(


        waveU.brightness,


        (renderAppearance.brightness + (2.85 - renderAppearance.brightness)
          * Math.max(0, Math.min(1, Number(options.heroVeil) || 0)))


      );





      const [red, green, blue] = waveColorToRgb(renderAppearance.color);
      gl.uniform3f(waveU.heroThemeHighlight, options.heroHighlight?.[0] ?? 0.71, options.heroHighlight?.[1] ?? 0.92, options.heroHighlight?.[2] ?? 1.0);
      const heroTint = Math.max(0, Math.min(1, Number(options.heroVeil) || 0));
      const waveRed = red + ((options.heroTintColor?.[0] ?? 0.54) - red) * heroTint;
      const waveGreen = green + ((options.heroTintColor?.[1] ?? 0.84) - green) * heroTint;
      const waveBlue = blue + ((options.heroTintColor?.[2] ?? 1.0) - blue) * heroTint;





      gl.uniform3f(


        waveU.tint,


        waveRed,


        waveGreen,


        waveBlue


      );





      gl.uniform1f(


        waveU.whiteHighlights,


        renderAppearance.highlights


      );





      gl.uniform1f(


        waveU.edgeGlow,


        renderAppearance.glow


      );





      gl.uniform1f(


        waveU.fresnelPower,


        settings.fresnelPower


      );





      gl.uniform1f(


        waveU.fresnelScale,


        settings.fresnelScale


      );





      /* ========================================================


         LIVE 3D TRANSFORMS


      ======================================================== */





      applyTransformUniforms();





      /* ========================================================


         DRAW WAVE


      ======================================================== */





      gl.bindVertexArray(


        grid.vao


      );





      advanceWaveMorph(timeSec);
      if (options.reducedMotion) morphWeights = [...morphTo];
      const journeyChaos = Number.isFinite(options.journeyChaos) ? options.journeyChaos : 1;
      const hero = Number.isFinite(options.heroVeil) ? options.heroVeil : 0;
      gl.uniform1f(waveU.layerVisibility, options.layerVisibility ?? 1);
      gl.uniform1f(waveU.chaosShock, morphWeights[4] * journeyChaos * (1-hero));
      gl.uniform1f(waveU.shockMorph, morphWeights[4]);
      gl.uniform1f(waveU.shockLayer, options.shockLayer ?? 0);
      gl.uniform1f(waveU.journeyChaos, journeyChaos);
      gl.uniform1f(waveU.oceanSurface,options.oceanSurface?1:0);gl.uniform1f(waveU.oceanLayer,options.oceanLayer??0);gl.uniform1f(waveU.oceanDistance,options.oceanDistance??0);gl.uniform1f(waveU.oceanCorridor,options.oceanCorridor?1:0);
      const frame = shockwaveFrame(canvas.width / Math.max(1, canvas.height));
      gl.uniform4f(waveU.shockAxis, frame.center.x, frame.center.y, frame.x, frame.y);
      gl.uniform1f(waveU.shockRadius, frame.radius);
      gl.uniform1f(waveU.heroVeil, hero);
      gl.uniform1f(waveU.heroSide, options.heroSide === -1 ? -1 : 1);
      gl.uniform4fv(waveU.morphWeights, morphWeights.slice(0,4));
      gl.uniform4f(


        waveU.livingMotion,


        livingMotion.intensity,


        livingMotion.speed,


        livingMotion.detail,


        livingMotion.breathing


      );





      gl.drawElements(


        gl.TRIANGLE_STRIP,


        grid.indexCount,


        gl.UNSIGNED_SHORT,


        0


      );





      gl.bindVertexArray(null);
      if (crestSpray && options.oceanCorridor) crestSpray.render(timeSec, options, transform);

    }

    /* ==========================================================


       RESOURCE CLEANUP


    ========================================================== */





    function destroy() {


      if (destroyed) return;





      destroyed = true;
      crestSpray?.destroy();





      unsubscribeSceneSpatial();


      unsubscribeLivingMotion();


      unsubscribeWaveAppearance();


      unsubscribeWaveMorph();





      gl.bindVertexArray(null);





      gl.bindTexture(


        gl.TEXTURE_2D,


        null


      );





      gl.deleteTexture(


        splineTexture


      );





      gl.deleteBuffer(


        backgroundQuad.buffer


      );





      gl.deleteVertexArray(


        backgroundQuad.vao


      );





      gl.deleteBuffer(


        grid.vertexBuffer


      );





      gl.deleteBuffer(


        grid.indexBuffer


      );





      gl.deleteVertexArray(


        grid.vao


      );





      gl.deleteProgram(


        backgroundProgram


      );





      gl.deleteProgram(


        waveProgram


      );


    }





    /* ==========================================================


       PUBLIC API


    ========================================================== */





    return {


      getSplashStats: () => crestSpray?.getStats() ?? null,
      render,


      setStoryMorphTarget,


      setTransform,


      getTransform,


      resetTransform,


      destroy,


    };


  };


})();


