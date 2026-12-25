import fragment from "./glass.frag?raw";

export function startGlass(canvas: HTMLCanvasElement, motion: MediaQueryList) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
  });
  if (!gl) return;

  const program = gl.createProgram();
  if (!program) return;
  const vertex = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
      uv = p * 1.3;
    }`;

  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  };

  gl.useProgram(program);
  const time = gl.getUniformLocation(program, "time");
  const tilt = gl.getUniformLocation(program, "tilt");
  let frame = 0;
  let previous = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  const draw = (now: number) => {
    const ease = 1 - Math.exp(-(now - previous) / 350);
    previous = now;
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    gl.uniform1f(time, motion.matches ? now / 1000 : 0);
    gl.uniform2f(tilt, motion.matches ? x : 0, motion.matches ? y : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (motion.matches) frame = requestAnimationFrame(draw);
  };

  const resize = () => {
    cancelAnimationFrame(frame);
    const width = Math.min(2048, Math.round(canvas.clientWidth * devicePixelRatio));
    canvas.width = width;
    canvas.height = Math.round(width * canvas.clientHeight / canvas.clientWidth);
    gl.viewport(0, 0, width, canvas.height);
    draw(performance.now());
  };

  const events = new AbortController();
  const options = { signal: events.signal };
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || !motion.matches) return;
    targetX = event.clientX / innerWidth - 0.5;
    targetY = event.clientY / innerHeight - 0.5;
  }, options);
  document.documentElement.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
  }, options);
  motion.addEventListener("change", resize, options);
  window.addEventListener("resize", resize, options);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    events.abort();
    canvas.hidden = true;
    canvas.addEventListener("webglcontextrestored", () => startGlass(canvas, motion), { once: true });
  }, options);
  canvas.hidden = false;
  resize();
}
