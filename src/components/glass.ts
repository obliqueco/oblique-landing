import { startCSS, watchLighting } from "./lighting";
import fragment from "./glass.frag?raw";

const performanceBudget = {
  idleFps: 24,
  idleDelayMs: 1800,
  minFps: 27,
  windowMs: 1500,
  slowWindows: 2,
  reducedScale: 0.65,
};

export function startGlass(canvas: HTMLCanvasElement, motion: MediaQueryList, pointer: { x: number; y: number }) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
  });
  if (!gl) return false;

  const program = gl.createProgram();
  if (!program) return false;
  const vertex = `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
      uv = p * 1.3;
    }`;

  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return false;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return false;
  }

  gl.useProgram(program);
  const keyLight = gl.getUniformLocation(program, "keyLight");
  const fillLight = gl.getUniformLocation(program, "fillLight");
  const lightAngle = gl.getUniformLocation(program, "lightAngle");
  const time = gl.getUniformLocation(program, "time");
  const tilt = gl.getUniformLocation(program, "tilt");
  const reveal = gl.getUniformLocation(program, "reveal");
  const started = performance.now();
  let hiddenSince = document.hidden ? started : null;
  let inView = true;
  let pausedMs = 0;
  let activeUntil = started;
  let nextIdleFrame = 0;
  const duration = 2000;
  const lens = canvas.parentElement!;
  const fallback = lens.querySelector<HTMLElement>(".fallback")!;
  const events = new AbortController();
  const options = { signal: events.signal };
  let frame = 0;
  let quality = 1;
  let previous = 0;
  let elapsed = 0;
  let frames = 0;
  let slowWindows = 0;

  const resetMonitor = () => {
    previous = elapsed = frames = slowWindows = 0;
  };

  // Measure sustained visible frame cadence, discounting isolated long stalls.
  const struggling = (now: number) => {
    if (now - pausedMs - started < duration || !motion.matches) return false;
    if (previous) {
      elapsed += Math.min(now - previous, 150);
      frames++;
    }
    previous = now;
    if (elapsed < performanceBudget.windowMs) return false;

    const fps = frames * 1000 / elapsed;
    slowWindows = fps < performanceBudget.minFps ? slowWindows + 1 : 0;
    frames = elapsed = 0;
    return slowWindows >= performanceBudget.slowWindows;
  };

  const switchToCSS = async () => {
    events.abort();
    cancelAnimationFrame(frame);
    startCSS(lens);
    if (motion.matches && !gl.isContextLost()) {
      // Keep the last composited frame while the matching CSS silhouette takes over.
      const timing = { duration: 1200, easing: "ease-in-out" };
      // Compensate for the starting rotation and compression of the CSS rim.
      const aligned = "rotate(4deg) scaleY(1.07)";
      const incoming = fallback.animate([
        { opacity: 0, transform: aligned },
        { opacity: .5, transform: aligned, offset: .5 },
        { opacity: 1, transform: "none" },
      ], timing);
      const outgoing = canvas.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: "forwards" });
      await Promise.allSettled([incoming.finished, outgoing.finished]);
    }
    canvas.hidden = true;
    if (!gl.isContextLost()) {
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  };

  const sizeBuffer = () => {
    const width = Math.max(1, Math.round(Math.min(2048, canvas.clientWidth * devicePixelRatio) * quality));
    const height = Math.max(1, Math.round(width * canvas.clientHeight / Math.max(1, canvas.clientWidth)));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
  };

  const draw = (now: number) => {
    if (hiddenSince !== null) return;
    // Measure browser frames before intentionally skipping idle GPU work.
    if (struggling(now)) {
      if (quality < 1) {
        void switchToCSS();
        return;
      }
      quality = performanceBudget.reducedScale;
      resetMonitor();
      sizeBuffer();
      nextIdleFrame = 0;
    }

    const clock = now - pausedMs;
    const progress = Math.min(1, (clock - started) / duration);
    if (motion.matches) {
      frame = requestAnimationFrame(draw);
      if (progress === 1 && now >= activeUntil) {
        if (now < nextIdleFrame) return;
        const interval = 1000 / performanceBudget.idleFps;
        // Keep a steady cadence across different display refresh rates.
        nextIdleFrame = (now - nextIdleFrame >= interval ? now : nextIdleFrame) + interval;
      }
    }

    gl.uniform1f(reveal, motion.matches ? progress : 1);
    gl.uniform1f(time, motion.matches ? clock / 1000 : 0);
    gl.uniform2f(tilt, motion.matches ? pointer.x : 0, motion.matches ? pointer.y : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const resize = () => {
    cancelAnimationFrame(frame);
    resetMonitor();
    if (hiddenSince !== null) return;
    nextIdleFrame = 0;
    sizeBuffer();
    draw(performance.now());
  };

  motion.addEventListener("change", resize, options);
  window.addEventListener("resize", resize, options);
  const updateVisibility = () => {
    if (document.hidden || !inView) {
      hiddenSince ??= performance.now();
      cancelAnimationFrame(frame);
    } else if (hiddenSince !== null) {
      pausedMs += performance.now() - hiddenSince;
      hiddenSince = null;
      resize();
    }
  };
  document.addEventListener("visibilitychange", updateVisibility, options);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= 0.001;
    updateVisibility();
  }, { threshold: 0.001 });
  observer.observe(lens.parentElement!);
  events.signal.addEventListener("abort", () => observer.disconnect());
  document.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "touch") activeUntil = performance.now() + performanceBudget.idleDelayMs;
  }, options);
  canvas.addEventListener("webglcontextlost", switchToCSS, options);
  canvas.hidden = false;
  lens.dataset.renderer = "webgl";
  watchLighting((light) => {
    gl.uniform3fv(keyLight, light.key);
    gl.uniform3fv(fillLight, light.fill);
    gl.uniform1f(lightAngle, light.angle);
    if (!motion.matches) draw(performance.now());
  }, events.signal);
  resize();
  return true;
}
