export class UnityRenderer {
  constructor(
    canvas,
    {
      alpha = true,
      antialias = false,
      depth = false,
      premultipliedAlpha = true,
      powerPreference = "high-performance",
    } = {},
  ) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError(
        "UnityRenderer requires an HTMLCanvasElement.",
      );
    }

    this.canvas = canvas;

    const contextAttributes = {
      alpha,
      antialias,
      depth,
      stencil: false,
      premultipliedAlpha,
      preserveDrawingBuffer: false,
      powerPreference,
    };

    /*
     * WebGL2 is now the intentional renderer.
     *
     * We are keeping the current rendering configuration
     * unchanged for this migration. 3D depth/camera work
     * comes in the next phase.
     */
    this.gl =
      canvas.getContext(
        "webgl2",
        contextAttributes,
      );

    if (!this.gl) {
      throw new Error(
        "WebGL2 is not available in this browser.",
      );
    }

    this.isWebGL2 = true;

    console.info(
      "Unity WebGL context: WebGL2",
    );

    console.info(
      "WebGL version:",
      this.gl.getParameter(
        this.gl.VERSION,
      ),
    );

    console.info(
      "GLSL version:",
      this.gl.getParameter(
        this.gl.SHADING_LANGUAGE_VERSION,
      ),
    );

    this.width = 1;
    this.height = 1;
    this.dpr = 1;

    this.resize(
      1,
      1,
      1,
    );

    this.setClearColor(
      0,
      0,
      0,
      alpha ? 0 : 1,
    );

    this.enablePointRendering();
  }

  resize(
    width,
    height,
    dpr = 1,
  ) {
    const safeWidth = Math.max(
      1,
      Number(width) || 1,
    );

    const safeHeight = Math.max(
      1,
      Number(height) || 1,
    );

    const safeDpr = Math.max(
      1,
      Number(dpr) || 1,
    );

    this.width = safeWidth;
    this.height = safeHeight;
    this.dpr = safeDpr;

    this.canvas.width =
      Math.round(
        safeWidth *
          safeDpr,
      );

    this.canvas.height =
      Math.round(
        safeHeight *
          safeDpr,
      );

    this.canvas.style.width =
      `${safeWidth}px`;

    this.canvas.style.height =
      `${safeHeight}px`;

    this.gl.viewport(
      0,
      0,
      this.canvas.width,
      this.canvas.height,
    );
  }

  setClearColor(
    r,
    g,
    b,
    a = 1,
  ) {
    this.gl.clearColor(
      r,
      g,
      b,
      a,
    );
  }

  clear() {
    if (!this.gl) {
      return;
    }

    this.gl.clear(
      this.gl.COLOR_BUFFER_BIT,
    );
  }

  enablePointRendering() {
    const gl = this.gl;

    /*
     * Depth rendering remains disabled for now.
     *
     * We will enable and configure true 3D depth
     * after the WebGL2 migration is verified.
     */
    gl.disable(
      gl.DEPTH_TEST,
    );

    gl.disable(
      gl.CULL_FACE,
    );

    gl.enable(
      gl.BLEND,
    );

    gl.blendFunc(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
    );
  }

createShader(type, source) {
  const gl = this.gl;

  const shader = gl.createShader(type);

  /*
   * Normalize the shader source before WebGL sees it.
   *
   * This removes leading whitespace/newlines so that a
   * #version directive can legally appear on the first line.
   */
  const normalizedSource =
    String(source).trimStart();

  /*
   * WebGL2 requires GLSL ES 3.00.
   *
   * Only add the version directive when the shader does not
   * already provide one.
   *
   * This is important because the structural WebGL2 shaders
   * in shaders.js already contain:
   *
   *     #version 300 es
   */
  const shaderSource =
    this.isWebGL2 &&
    !normalizedSource.startsWith(
      "#version 300 es",
    )
      ? `#version 300 es\n${normalizedSource}`
      : normalizedSource;

  gl.shaderSource(
    shader,
    shaderSource,
  );

  gl.compileShader(
    shader,
  );

  if (
    !gl.getShaderParameter(
      shader,
      gl.COMPILE_STATUS,
    )
  ) {
    const info =
      gl.getShaderInfoLog(
        shader,
      );

    console.error(
      "WebGL shader compilation failed:",
      info,
    );

    console.error(
      "Shader source:",
      shaderSource,
    );

    gl.deleteShader(
      shader,
    );

    throw new Error(
      `WebGL shader compilation failed:\n${info}`,
    );
  }

  return shader;
}

  createProgram(
    vertexSource,
    fragmentSource,
  ) {
    const gl = this.gl;

    const vertexShader =
      this.createShader(
        gl.VERTEX_SHADER,
        vertexSource,
      );

    const fragmentShader =
      this.createShader(
        gl.FRAGMENT_SHADER,
        fragmentSource,
      );

    const program =
      gl.createProgram();

    if (!program) {
      gl.deleteShader(
        vertexShader,
      );

      gl.deleteShader(
        fragmentShader,
      );

      throw new Error(
        "WebGL failed to create shader program.",
      );
    }

    gl.attachShader(
      program,
      vertexShader,
    );

    gl.attachShader(
      program,
      fragmentShader,
    );

    gl.linkProgram(
      program,
    );

    const linked =
      gl.getProgramParameter(
        program,
        gl.LINK_STATUS,
      );

    if (!linked) {
      const info =
        gl.getProgramInfoLog(
          program,
        ) ||
        "No shader program linker log was returned.";

      console.error(
        "WebGL shader program linking failed:",
        info,
      );

      gl.deleteProgram(
        program,
      );

      gl.deleteShader(
        vertexShader,
      );

      gl.deleteShader(
        fragmentShader,
      );

      throw new Error(
        `WebGL shader program linking failed:\n${info}`,
      );
    }

    gl.deleteShader(
      vertexShader,
    );

    gl.deleteShader(
      fragmentShader,
    );

    return program;
  }

  createBuffer(
    data,
    usage = this.gl.STATIC_DRAW,
  ) {
    const gl = this.gl;

    if (
      !data ||
      typeof data.length !== "number"
    ) {
      throw new TypeError(
        "createBuffer requires a typed array.",
      );
    }

    const buffer =
      gl.createBuffer();

    if (!buffer) {
      throw new Error(
        "WebGL failed to create buffer.",
      );
    }

    gl.bindBuffer(
      gl.ARRAY_BUFFER,
      buffer,
    );

    gl.bufferData(
      gl.ARRAY_BUFFER,
      data,
      usage,
    );

    gl.bindBuffer(
      gl.ARRAY_BUFFER,
      null,
    );

    return buffer;
  }

  updateBuffer(
    buffer,
    data,
    usage = this.gl.DYNAMIC_DRAW,
  ) {
    const gl = this.gl;

    if (!buffer) {
      throw new Error(
        "Cannot update a missing WebGL buffer.",
      );
    }

    if (
      !data ||
      typeof data.length !== "number"
    ) {
      throw new TypeError(
        "updateBuffer requires a typed array.",
      );
    }

    gl.bindBuffer(
      gl.ARRAY_BUFFER,
      buffer,
    );

    gl.bufferData(
      gl.ARRAY_BUFFER,
      data,
      usage,
    );

    gl.bindBuffer(
      gl.ARRAY_BUFFER,
      null,
    );
  }

  getAttributeLocation(
    program,
    name,
  ) {
    return this.gl.getAttribLocation(
      program,
      name,
    );
  }

  getUniformLocation(
    program,
    name,
  ) {
    return this.gl.getUniformLocation(
      program,
      name,
    );
  }

  bindAttribute(
    buffer,
    location,
    size,
    type = this.gl.FLOAT,
    normalized = false,
    stride = 0,
    offset = 0,
  ) {
    const gl = this.gl;

    if (
      location < 0
    ) {
      return;
    }

    gl.bindBuffer(
      gl.ARRAY_BUFFER,
      buffer,
    );

    gl.enableVertexAttribArray(
      location,
    );

    gl.vertexAttribPointer(
      location,
      size,
      type,
      normalized,
      stride,
      offset,
    );
  }

  drawPoints(count) {
    this.gl.drawArrays(
      this.gl.POINTS,
      0,
      count,
    );
  }

  destroyProgram(
    program,
  ) {
    if (
      this.gl &&
      program
    ) {
      this.gl.deleteProgram(
        program,
      );
    }
  }

  destroyBuffer(
    buffer,
  ) {
    if (
      this.gl &&
      buffer
    ) {
      this.gl.deleteBuffer(
        buffer,
      );
    }
  }

  destroy() {
    /*
     * Do NOT call WEBGL_lose_context here.
     *
     * React Strict Mode intentionally performs an
     * effect cleanup followed by a second mount in
     * development. Explicitly losing the context here
     * destroys the canvas context that the second mount
     * is trying to use.
     *
     * Resource cleanup happens through deleteProgram()
     * and deleteBuffer(). The browser owns the context.
     */
    this.gl = null;
    this.canvas = null;
  }
}