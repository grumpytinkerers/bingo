import { useEffect, useRef } from "react";
import {
  FRAGMENT_SHADER,
  REDUCED_MOTION_QUERY,
  VERTEX_SHADER,
  hexToRgb,
  meshInternalSize,
  meshMotion,
  meshShouldAnimate,
  meshShouldPauseForVisibility,
  meshShouldSkipFrame,
  sampleDarkCanvasColor,
  splitMeshPalette,
  type Rgb,
} from "@/lib/mesh-gradient";

type Props = {
  colors: string[];
  speed?: number;
  meshStyle?: string;
};

type GlHandle = {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  buffer: WebGLBuffer;
  uniforms: Record<string, WebGLUniformLocation | null>;
};

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function releaseGl(gl: WebGLRenderingContext) {
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}

function mountGl(canvas: HTMLCanvasElement): GlHandle | null {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    releaseGl(gl);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    releaseGl(gl);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    releaseGl(gl);
    return null;
  }
  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    releaseGl(gl);
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const names = [
    "u_res",
    "u_time",
    "u_c0",
    "u_c1",
    "u_c2",
    "u_c3",
    "u_p0",
    "u_p1",
    "u_p2",
    "u_warp",
    "u_drift",
    "u_pulse",
    "u_glass",
    "u_shine",
    "u_grain",
    "u_darkCanvas",
  ];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of names) uniforms[name] = gl.getUniformLocation(program, name);
  return { gl, program, buffer, uniforms };
}

function drawGl(
  handle: GlHandle,
  width: number,
  height: number,
  time: number,
  base: Rgb[],
  prism: Rgb[],
  motion: ReturnType<typeof meshMotion>,
) {
  const { gl, program, buffer, uniforms } = handle;
  gl.viewport(0, 0, width, height);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const loc = gl.getAttribLocation(program, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(uniforms.u_res, width, height);
  gl.uniform1f(uniforms.u_time, time);
  const set3 = (name: string, rgb: Rgb) => gl.uniform3f(uniforms[name]!, rgb[0], rgb[1], rgb[2]);
  set3("u_c0", base[0]!);
  set3("u_c1", base[1]!);
  set3("u_c2", base[2]!);
  set3("u_c3", base[3]!);
  set3("u_p0", prism[0]!);
  set3("u_p1", prism[1]!);
  set3("u_p2", prism[2]!);
  gl.uniform1f(uniforms.u_warp, motion.warp);
  gl.uniform1f(uniforms.u_drift, motion.drift);
  gl.uniform1f(uniforms.u_pulse, motion.pulse);
  gl.uniform1f(uniforms.u_glass, motion.glass);
  gl.uniform1f(uniforms.u_shine, motion.shine);
  gl.uniform1f(uniforms.u_grain, motion.grain);
  gl.uniform1f(uniforms.u_darkCanvas, motion.darkCanvas);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function rgbCss(rgb: Rgb, alpha = 1): string {
  const r = Math.round(rgb[0] * 255);
  const g = Math.round(rgb[1] * 255);
  const b = Math.round(rgb[2] * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function draw2d(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  base: Rgb[],
  motion: ReturnType<typeof meshMotion>,
) {
  const dark = motion.darkCanvas > 0.5;
  if (dark) {
    // Normalized blob mix (never additive "lighter" / unclamped sum) — matches GLSL.
    const image = ctx.createImageData(width, height);
    const data = image.data;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const rgb = sampleDarkCanvasColor(
          (x + 0.5) / width,
          (y + 0.5) / height,
          time,
          base,
          motion.drift,
        );
        const i = (y * width + x) * 4;
        data[i] = Math.round(rgb[0] * 255);
        data[i + 1] = Math.round(rgb[1] * 255);
        data[i + 2] = Math.round(rgb[2] * 255);
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return;
  }

  ctx.fillStyle = rgbCss(base[0]!);
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      const phase = x * 1.7 + y * 2.3;
      const px = (x / 2 + Math.sin(time * 0.23 * motion.drift + phase) * 0.12) * width;
      const py = (y / 2 + Math.cos(time * 0.19 * motion.drift + phase * 1.3) * 0.12) * height;
      const tint = base[(x + y * 2) % 4]!;
      const radius = Math.max(width, height) * 0.55;
      const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
      g.addColorStop(0, rgbCss(tint, 0.9));
      g.addColorStop(1, rgbCss(tint, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
  }
}

export function MeshGradientBackground({ colors, speed = 1, meshStyle = "mesh" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorKey = colors.join("|");
  const safeSpeed = Number.isFinite(speed) ? speed : 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const palette = splitMeshPalette(colorKey.split("|").filter(Boolean));
    if (palette.base.length < 4) return;

    const media = window.matchMedia(REDUCED_MOTION_QUERY);
    const motion = meshMotion(meshStyle);
    let glHandle = mountGl(canvas);
    let ctx2d: CanvasRenderingContext2D | null = null;
    if (!glHandle) ctx2d = canvas.getContext("2d");
    let raf = 0;
    let running = true;
    let lastDraw = 0;
    const started = performance.now();

    const paint = (now: number) => {
      const cssW = window.innerWidth || canvas.clientWidth || 2;
      const cssH = window.innerHeight || canvas.clientHeight || 2;
      const { width, height } = meshInternalSize(cssW, cssH);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const animate = meshShouldAnimate(media.matches, safeSpeed);
      const t = animate ? ((now - started) / 1000) * safeSpeed : 0;
      if (glHandle) drawGl(glHandle, width, height, t, palette.base, palette.prism, motion);
      else if (ctx2d) draw2d(ctx2d, width, height, t, palette.base, motion);
    };

    const schedule = () => {
      if (!running) return;
      if (meshShouldPauseForVisibility(document.hidden)) return;
      if (!meshShouldAnimate(media.matches, safeSpeed)) return;
      raf = window.requestAnimationFrame(loop);
    };

    const loop = (now: number) => {
      if (!running) return;
      if (meshShouldPauseForVisibility(document.hidden)) return;
      if (!meshShouldAnimate(media.matches, safeSpeed)) {
        paint(now);
        return;
      }
      if (!meshShouldSkipFrame(now - lastDraw)) {
        lastDraw = now;
        paint(now);
      }
      schedule();
    };

    const onMotion = () => {
      window.cancelAnimationFrame(raf);
      raf = 0;
      if (meshShouldAnimate(media.matches, safeSpeed)) schedule();
      else paint(performance.now());
    };

    const onVisibility = () => {
      window.cancelAnimationFrame(raf);
      raf = 0;
      if (meshShouldPauseForVisibility(document.hidden)) return;
      if (meshShouldAnimate(media.matches, safeSpeed)) schedule();
      else paint(performance.now());
    };

    paint(started);
    lastDraw = started;
    schedule();
    media.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", onVisibility);
    const resize = new ResizeObserver(() => {
      paint(performance.now());
      lastDraw = performance.now();
    });
    resize.observe(canvas);

    return () => {
      running = false;
      window.cancelAnimationFrame(raf);
      media.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onVisibility);
      resize.disconnect();
      if (glHandle) {
        const { gl, program, buffer } = glHandle;
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        releaseGl(gl);
        glHandle = null;
      }
    };
  }, [colorKey, safeSpeed, meshStyle]);

  const motion = meshMotion(meshStyle);
  const fallbackHex = motion.darkCanvas > 0.5 ? "#030408" : colors[0] || "";
  const fallback = hexToRgb(fallbackHex);
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      style={fallback ? { backgroundColor: fallbackHex } : undefined}
      aria-hidden
    />
  );
}
