import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BASE, CONTENT, EXTENT, fragmentFor, SHAPES, SPIN, VERTEX, type GlassShape } from './fluidGlassShaders';

// a 3D glass object that refracts what `paint` draws and follows the pointer. adapted from
// React Bits' Fluid Glass: raw WebGL2, no 3D library. it fades in while `active`, fades out
// after, then calls onHidden so the caller can unmount it and free the GPU

/** draws the content the glass sits on, in CSS pixels, onto a transparent canvas */
export type GlassPaint = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

export interface FluidGlassProps {
  paint: GlassPaint;
  /** change it to repaint, e.g. when the layout moves */
  paintKey?: string;
  active: boolean;
  /** client coords to appear at, usually where the pointer came in */
  start?: { x: number; y: number };
  /** first frame is on screen, the caller can hide what the canvas now covers */
  onShown?: () => void;
  /** faded out after `active` went false */
  onHidden?: () => void;
  shape?: GlassShape;
  shapes?: GlassShape[];
  size?: number;
  refraction?: number;
  dispersion?: number;
  reflection?: number;
  frost?: number;
  color?: string;
  tint?: number;
  shadow?: number;
  elevation?: number;
  smoothness?: number;
  wobble?: number;
  spin?: number;
  idle?: boolean;
  morphOnClick?: boolean;
  maxDevicePixelRatio?: number;
  className?: string;
  style?: CSSProperties;
}

const PIXEL_BUDGET = 5e6;
const SHADOW_SIZE = 160;

type Quat = [number, number, number, number];
type Mat3 = [number, number, number, number, number, number, number, number, number];
const UNIFORMS = [
  'uView', 'uRatio', 'uFocal', 'uCenter', 'uInverse', 'uScale', 'uBound', 'uMorph', 'uRipple', 'uTime', 'uIor',
  'uDispersion', 'uReflection', 'uFrost', 'uTint', 'uShadow', 'uLight', 'uPresence', 'uMedia', 'uMediaRect',
  'uMediaOn', 'uText', 'uTextOn', 'uBackground', 'uPass', 'uShadowMap', 'uShadowBox', 'uShadowSize',
] as const;
type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
type Program = { program: WebGLProgram; fragment: WebGLShader; uniforms: Uniforms | null; failed: boolean };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const parseColor = (value: string): [number, number, number, number] | null => {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())?.[1];
  if (!digits) return null;
  const full = digits.length === 3 ? digits.replace(/./g, (digit) => digit + digit) : digits;
  return [parseInt(full.slice(0, 2), 16) / 255, parseInt(full.slice(2, 4), 16) / 255, parseInt(full.slice(4, 6), 16) / 255, 1];
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

const smoother = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

const quaternion = (x: number, y: number, z: number): Quat => {
  const cx = Math.cos(x / 2);
  const sx = Math.sin(x / 2);
  const cy = Math.cos(y / 2);
  const sy = Math.sin(y / 2);
  const cz = Math.cos(z / 2);
  const sz = Math.sin(z / 2);
  return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz];
};

const multiply = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

const slerp = (a: Quat, b: Quat, t: number): Quat => {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const target = (dot < 0 ? b.map((value) => -value) : b) as Quat;
  dot = Math.abs(dot);
  if (dot > 0.9995) {
    const mixed = a.map((value, index) => value + (target[index]! - value) * t);
    const length = Math.hypot(...mixed);
    return mixed.map((value) => value / length) as Quat;
  }
  const theta = Math.acos(dot);
  const sin = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sin;
  const wb = Math.sin(t * theta) / sin;
  return a.map((value, index) => value * wa + target[index]! * wb) as Quat;
};

const driftAt = (clock: number, size: number): [number, number] => [
  Math.sin(clock * 0.37) * size * 0.35 + Math.sin(clock * 0.71 + 1.3) * size * 0.12,
  Math.sin(clock * 0.29 + 0.8) * size * 0.2 + Math.cos(clock * 0.53) * size * 0.08,
];

const toMatrix = ([x, y, z, w]: Quat): Mat3 => [
  1 - 2 * (y * y + z * z),
  2 * (x * y + z * w),
  2 * (x * z - y * w),
  2 * (x * y - z * w),
  1 - 2 * (x * x + z * z),
  2 * (y * z + x * w),
  2 * (x * z + y * w),
  2 * (y * z - x * w),
  1 - 2 * (x * x + y * y),
];

export function FluidGlass({
  paint,
  paintKey = '',
  active,
  start,
  onShown,
  onHidden,
  shape = 'prism',
  shapes,
  size = 200,
  refraction = 1.05,
  dispersion = 1,
  reflection = 1,
  frost = 0,
  color = '#ffffff',
  tint = 0,
  shadow = 0.5,
  elevation = 0.4,
  smoothness = 0.5,
  wobble = 0.5,
  spin = 0.3,
  idle = true,
  morphOnClick = true,
  maxDevicePixelRatio = 2,
  className,
  style,
}: FluidGlassProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wakeRef = useRef<(() => void) | null>(null);
  const [generation, setGeneration] = useState(0);

  const cycle = shapes?.length ? shapes.filter((name) => SHAPES.includes(name)) : [...SHAPES];
  const settings = {
    paint,
    paintKey,
    active,
    onShown,
    onHidden,
    shape: SHAPES.includes(shape) ? shape : 'prism',
    cycle: cycle.length ? cycle : [...SHAPES],
    size: Math.max(16, size),
    ior: 1 + 0.5 * clamp(refraction, 0, 2),
    dispersion: clamp(dispersion, 0, 1),
    reflection: clamp(reflection, 0, 2),
    frost: clamp(frost, 0, 1),
    color: parseColor(color) ?? [1, 1, 1, 1],
    tint: clamp(tint, 0, 1),
    shadow: clamp(shadow, 0, 1),
    elevation: clamp(elevation, 0, 3),
    smoothness: clamp(smoothness, 0, 1),
    wobble: clamp(wobble, 0, 1),
    spin,
    idle,
    morphOnClick,
    maxRatio: clamp(maxDevicePixelRatio, 0.5, 3),
  };
  const settingsRef = useRef(settings);
  const startRef = useRef(start);

  // the render loop reads the latest props from here, then gets a frame to show them
  useLayoutEffect(() => {
    settingsRef.current = settings;
    wakeRef.current?.();
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      settingsRef.current.onHidden?.();
      return;
    }

    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const programs = new Map<string, Program>();
    const view = { width: 1, height: 1, ratio: 1 };

    const request = (name: string) => {
      const key = name === 'content' ? name : `${name}>${view.ratio < 1.75 ? 1 : 0}`;
      const existing = programs.get(key);
      if (existing) return existing;
      const [a, b, sampled] = key.split('>');
      const fragment = compile(gl, gl.FRAGMENT_SHADER, key === 'content' ? CONTENT : fragmentFor(a as GlassShape, b as GlassShape, sampled === '1'));
      const program = gl.createProgram();
      if (!fragment || !vertex || !program) {
        const failed = { program: program!, fragment: fragment!, uniforms: null, failed: true };
        programs.set(key, failed);
        return failed;
      }
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      const entry: Program = { program, fragment, uniforms: null, failed: false };
      programs.set(key, entry);
      return entry;
    };

    const ready = (entry: Program) => {
      if (entry.failed) return false;
      if (entry.uniforms) return true;
      if (parallel && !gl.getProgramParameter(entry.program, parallel.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(entry.program, gl.LINK_STATUS)) {
        console.error(gl.getShaderInfoLog(entry.fragment) || gl.getProgramInfoLog(entry.program));
        entry.failed = true;
        return false;
      }
      // inactive names come back null, and gl.uniform* ignores a null location
      entry.uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(entry.program, name)])) as Uniforms;
      return true;
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vao = gl.createVertexArray();
    const makeTexture = () => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    };
    // unused, the shaders still sample it
    const mediaTexture = makeTexture();
    const textTexture = makeTexture();
    const shadowMap = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW_SIZE, SHADOW_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const shadowTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowMap, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const textCanvas = document.createElement('canvas');
    const textState = { key: '', ready: false };
    const pointer = { x: 0, y: 0, inside: false, down: false, startX: 0, startY: 0 };
    const body = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, ripple: 0, dirX: 1, dirY: 0, anchorX: 0, anchorY: 0 };
    const spring = { stretch: 1, vstretch: 0, tiltX: 0, vtiltX: 0, tiltY: 0, vtiltY: 0, scale: 0, vscale: 0 };
    let placed = false;
    const morph = { from: settingsRef.current.shape, to: settingsRef.current.shape, t: 1, pending: null as GlassShape | null };
    let requested = settingsRef.current.shape;
    let presence = 0;
    let shown = false;
    let hidden = false;
    let time = 0;
    let idleClock = Math.random() * 20;
    let raf = 0;
    let disposed = false;
    let last = 0;
    let visible = true;
    let pageVisible = document.visibilityState !== 'hidden';
    let lost = false;
    let current: Program | null = null;

    const drawText = () => {
      const s = settingsRef.current;
      const width = canvas.width;
      const height = canvas.height;
      const key = [s.paintKey, width, height].join('|');
      if (key === textState.key) return;
      textState.key = key;
      textCanvas.width = width;
      textCanvas.height = height;
      const ctx = textCanvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
      s.paint(ctx, view.width, view.height);
      gl.bindTexture(gl.TEXTURE_2D, textTexture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      textState.ready = true;
    };

    let resizePending = false;
    const applyResize = () => {
      const s = settingsRef.current;
      const rect = container.getBoundingClientRect();
      const cssWidth = Math.max(1, rect.width);
      const cssHeight = Math.max(1, rect.height);
      const ratio = Math.min(window.devicePixelRatio || 1, s.maxRatio, Math.sqrt(PIXEL_BUDGET / (cssWidth * cssHeight)));
      const width = Math.max(1, Math.round(cssWidth * ratio));
      const height = Math.max(1, Math.round(cssHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      view.width = cssWidth;
      view.height = cssHeight;
      view.ratio = width / cssWidth;
      if (!placed) {
        const from = startRef.current;
        body.x = from ? from.x - rect.left : cssWidth / 2;
        body.y = from ? from.y - rect.top : cssHeight / 2;
        body.anchorX = body.x;
        body.anchorY = body.y;
        pointer.x = body.x;
        pointer.y = body.y;
        pointer.inside = Boolean(from);
        placed = true;
      }
      drawText();
    };

    const resize = () => {
      resizePending = true;
      wake();
    };

    const radius = () => Math.min(settingsRef.current.size / 2, Math.min(view.width, view.height) * 0.36);

    const bindContent = (u: Uniforms) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, mediaTexture);
      gl.uniform1i(u.uMedia, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textTexture);
      gl.uniform1i(u.uText, 1);
      gl.uniform2f(u.uView, view.width, view.height);
      gl.uniform1f(u.uRatio, view.ratio);
      gl.uniform4f(u.uMediaRect, 0, 0, 1, 1);
      gl.uniform1f(u.uMediaOn, 0);
      gl.uniform1f(u.uTextOn, textState.ready ? 1 : 0);
      gl.uniform4f(u.uBackground, 0, 0, 0, 0);
    };

    const step = (key: 'stretch' | 'tiltX' | 'tiltY' | 'scale', target: number, omega: number, zeta: number, dt: number) => {
      const velocity = `v${key}` as 'vstretch' | 'vtiltX' | 'vtiltY' | 'vscale';
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let index = 0; index < steps; index++) {
        spring[velocity] += (omega * omega * (target - spring[key]) - 2 * zeta * omega * spring[velocity]) * h;
        spring[key] += spring[velocity] * h;
      }
      const settled = Math.abs(target - spring[key]) < 0.0005 && Math.abs(spring[velocity]) < 0.002;
      if (settled) {
        spring[key] = target;
        spring[velocity] = 0;
      }
      return !settled;
    };

    const frame = (now: number) => {
      raf = 0;
      if (resizePending) {
        resizePending = false;
        applyResize();
      }
      if (lost) return;
      const s = settingsRef.current;
      const dt = clamp((now - last) / 1000 || 0, 0, 0.05);
      last = Math.max(last, now);
      time += dt;
      let busy = false;

      if (s.shape !== requested) {
        requested = s.shape;
        morph.pending = s.shape;
      }
      if (morph.pending && morph.t >= 1) {
        const entry = request(`${morph.to}>${morph.pending}`);
        if (ready(entry)) {
          request(`${morph.pending}>${morph.pending}`);
          morph.from = morph.to;
          morph.to = morph.pending;
          morph.pending = null;
          morph.t = 0;
          spring.vstretch -= 2.5 * s.wobble;
        }
        busy = true;
      }
      if (morph.t < 1) {
        morph.t = Math.min(1, morph.t + dt / (reduced ? 0.35 : 0.85));
        busy = true;
      }
      // warm the next shape's program so a click morphs without a stall
      if (s.morphOnClick && s.cycle.length > 1 && !morph.pending) {
        const index = s.cycle.indexOf(morph.to);
        request(`${morph.to}>${s.cycle[(index + 1) % s.cycle.length]}`);
      }

      const glassRadius = radius();
      const drifting = s.idle && !reduced && !pointer.inside;
      if (drifting) {
        idleClock += dt;
        busy = true;
      }
      const drift: [number, number] = drifting ? driftAt(idleClock, glassRadius * 0.25) : [0, 0];
      let goalX = body.anchorX + drift[0];
      let goalY = body.anchorY + drift[1];
      if (pointer.inside) {
        goalX = pointer.x;
        goalY = pointer.y;
        // stay put when the pointer leaves
        body.anchorX = pointer.x;
        body.anchorY = pointer.y;
      }
      const omega = 24 * Math.pow(0.18, s.smoothness) * (reduced ? 1.6 : 1);
      const substeps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / substeps;
      for (let index = 0; index < substeps; index++) {
        body.vx += (omega * omega * (goalX - body.x) - 2 * 0.86 * omega * body.vx) * h;
        body.vy += (omega * omega * (goalY - body.y) - 2 * 0.86 * omega * body.vy) * h;
        body.x += body.vx * h;
        body.y += body.vy * h;
      }
      if (Math.abs(goalX - body.x) + Math.abs(goalY - body.y) > 0.05 || Math.hypot(body.vx, body.vy) > 0.5) busy = true;

      const speed = Math.hypot(body.vx, body.vy);
      if (speed > 1) {
        body.dirX = body.vx / speed;
        body.dirY = body.vy / speed;
      }
      const stretchTarget = 1 + clamp(speed / 1800, 0, 0.55) * s.wobble * (reduced ? 0 : 1);
      busy = step('stretch', stretchTarget, 13, 0.32, dt) || busy;
      const tiltGain = reduced ? 0 : 0.00045;
      busy = step('tiltX', clamp(body.vy * tiltGain, -0.7, 0.7), 9, 0.5, dt) || busy;
      busy = step('tiltY', clamp(body.vx * tiltGain, -0.7, 0.7), 9, 0.5, dt) || busy;
      if (!reduced && (morph.to === 'blob' || (morph.from === 'blob' && morph.t < 1))) busy = true;
      if (!reduced && s.spin) {
        body.spin += dt * s.spin;
        busy = true;
      }

      const entry = request(morph.t < 1 ? `${morph.from}>${morph.to}` : `${morph.to}>${morph.to}`);
      if (ready(entry)) current = entry;
      else busy = true;

      // fade with `active`; scale springs toward 0 on the way out too
      const target = s.active ? 1 : 0;
      if (current && presence !== target) {
        presence = target > presence ? Math.min(1, presence + dt / 0.45) : Math.max(0, presence - dt / 0.35);
        busy = true;
      }
      if (current) busy = step('scale', s.active ? 1 : 0.6, 11, 0.52, dt) || busy;

      body.ripple += ((morph.t < 1 ? 0.05 * s.wobble * Math.sin(Math.PI * morph.t) : 0) - body.ripple) * (1 - Math.exp(-dt / 0.08));

      if (!current) {
        // shape program still compiling: draw the content flat so nothing jumps
        const fallback = request('content');
        if (ready(fallback) && fallback.uniforms) {
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(fallback.program);
          gl.bindVertexArray(vao);
          bindContent(fallback.uniforms);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (!shown) {
            shown = true;
            s.onShown?.();
          }
        }
        // left before the glass ever appeared
        if (!s.active && !hidden) {
          hidden = true;
          s.onHidden?.();
          return;
        }
        if (visible && pageVisible) raf = requestAnimationFrame(frame);
        return;
      }

      const eased = smoother(morph.t);
      const extent = EXTENT[morph.from] + (EXTENT[morph.to] - EXTENT[morph.from]) * eased;
      const unit = glassRadius / extent;
      const scale = Math.max(0.001, spring.scale);
      const qa = quaternion(...BASE[morph.from]);
      const qb = quaternion(...BASE[morph.to]);
      let orientation = slerp(qa, qb, eased);
      const tumble = SPIN[morph.from][0] + (SPIN[morph.to][0] - SPIN[morph.from][0]) * eased;
      const sway = SPIN[morph.from][1] + (SPIN[morph.to][1] - SPIN[morph.from][1]) * eased;
      const angle = body.spin % (Math.PI * 2);
      const turnY = slerp([0, 0, 0, 1], quaternion(0, angle, 0), tumble);
      const turnZ = slerp([0, 0, 0, 1], quaternion(0, 0, angle), sway);
      orientation = multiply(multiply(quaternion(Math.sin(body.spin * 0.6) * 0.18 * tumble, 0, 0), turnY), orientation);
      orientation = multiply(turnZ, orientation);
      orientation = multiply(quaternion(spring.tiltX, spring.tiltY, 0), orientation);
      const r = toMatrix(orientation);
      const sx = Math.max(0.2, spring.stretch);
      const q = 1 / Math.sqrt(sx);
      const ux = body.dirX;
      const uy = -body.dirY;
      const inv: Mat3 = [1 / q + (1 / sx - 1 / q) * ux * ux, (1 / sx - 1 / q) * ux * uy, 0, (1 / sx - 1 / q) * ux * uy, 1 / q + (1 / sx - 1 / q) * uy * uy, 0, 0, 0, 1 / q];
      const transposeR: Mat3 = [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]];
      const combined = new Float32Array(9);
      for (let col = 0; col < 3; col++) {
        for (let row = 0; row < 3; row++) {
          let sum = 0;
          for (let k = 0; k < 3; k++) sum += transposeR[k * 3 + row]! * inv[col * 3 + k]!;
          combined[col * 3 + row] = sum / (unit * scale);
        }
      }
      const minScale = Math.min(sx, q);
      const maxScale = Math.max(sx, q);
      const focal = Math.max(view.width, view.height) * 1.6;
      const height = unit * (0.35 + s.elevation);
      const worldY = view.height - body.y;
      const cx = view.width / 2 + (body.x - view.width / 2) * ((focal - height) / focal);
      const cy = view.height / 2 + (worldY - view.height / 2) * ((focal - height) / focal);

      const u = current.uniforms!;
      gl.useProgram(current.program);
      gl.bindVertexArray(vao);
      bindContent(u);
      gl.uniform1f(u.uFocal, focal);
      gl.uniform3f(u.uCenter, cx, cy, height);
      gl.uniformMatrix3fv(u.uInverse, false, combined);
      gl.uniform1f(u.uScale, unit * scale * minScale);
      const bound = glassRadius * scale * maxScale * 1.08 + 2;
      gl.uniform1f(u.uBound, bound);
      gl.uniform1f(u.uMorph, eased);
      gl.uniform1f(u.uRipple, body.ripple);
      gl.uniform1f(u.uTime, reduced ? 0 : time);
      gl.uniform1f(u.uIor, s.ior);
      gl.uniform1f(u.uDispersion, s.dispersion);
      gl.uniform1f(u.uReflection, s.reflection);
      gl.uniform1f(u.uFrost, s.frost);
      gl.uniform4f(u.uTint, s.color[0], s.color[1], s.color[2], s.tint * 1.6);
      gl.uniform1f(u.uShadow, s.shadow);
      const light: [number, number, number] = [-0.42, 0.55, 1];
      const length = Math.hypot(...light);
      gl.uniform3f(u.uLight, light[0] / length, light[1] / length, light[2] / length);
      gl.uniform1f(u.uPresence, presence);
      const footprint = bound * 1.6 * (SHADOW_SIZE / (SHADOW_SIZE - 6)) + 1;
      const footX = cx + (light[0] / light[2]) * height;
      const footY = cy + (light[1] / light[2]) * height;
      gl.uniform4f(u.uShadowBox, footX - footprint, footY - footprint, footprint * 2, footprint * 2);
      gl.uniform2f(u.uShadowSize, SHADOW_SIZE, SHADOW_SIZE);
      gl.uniform1i(u.uShadowMap, 2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      if (s.shadow > 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
        gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
        gl.uniform1f(u.uPass, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.uPass, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!shown) {
        shown = true;
        s.onShown?.();
      }
      if (!s.active && presence <= 0 && !hidden) {
        hidden = true;
        s.onHidden?.();
        return;
      }
      if (s.active) hidden = false;
      if (busy && visible && pageVisible) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (raf || lost || !visible || !pageVisible) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    wakeRef.current = () => {
      drawText();
      wake();
    };

    const locate = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        inside: event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom,
      };
    };
    const onPointerMove = (event: PointerEvent) => {
      const spot = locate(event);
      pointer.x = spot.x;
      pointer.y = spot.y;
      pointer.inside = spot.inside;
      wake();
    };
    const onPointerDown = (event: PointerEvent) => {
      const spot = locate(event);
      if (!spot.inside) return;
      pointer.down = true;
      pointer.startX = spot.x;
      pointer.startY = spot.y;
    };
    const onPointerUp = (event: PointerEvent) => {
      const s = settingsRef.current;
      if (!pointer.down) return;
      pointer.down = false;
      const spot = locate(event);
      const moved = Math.hypot(spot.x - pointer.startX, spot.y - pointer.startY) > 6;
      const near = Math.hypot(spot.x - body.x, spot.y - body.y) < radius() * 1.1;
      if (!moved && near && spot.inside) {
        spring.vstretch -= 3 * s.wobble;
        if (s.morphOnClick && s.cycle.length > 1) {
          const index = s.cycle.indexOf(morph.pending || morph.to);
          morph.pending = s.cycle[(index + 1) % s.cycle.length] ?? null;
        }
      }
      wake();
    };
    const onLeave = () => {
      pointer.inside = false;
      pointer.down = false;
      wake();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onLeave, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    const onLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onRestored = () => setGeneration((value) => value + 1);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersection = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      wake();
    });
    intersection.observe(container);
    const onVisibility = () => {
      pageVisible = document.visibilityState !== 'hidden';
      wake();
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        textState.key = '';
        drawText();
        wake();
      });
    }

    resize();
    request('content');
    request(`${settingsRef.current.shape}>${settingsRef.current.shape}`);
    wake();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      wakeRef.current = null;
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onLeave);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (!gl.isContextLost()) {
        programs.forEach((entry) => {
          gl.deleteProgram(entry.program);
          gl.deleteShader(entry.fragment);
        });
        gl.deleteShader(vertex);
        gl.deleteTexture(mediaTexture);
        gl.deleteTexture(textTexture);
        gl.deleteTexture(shadowMap);
        gl.deleteFramebuffer(shadowTarget);
        gl.deleteVertexArray(vao);
      }
      // give the context back once the canvas has really left the page, browsers only allow about
      // 16 at a time. checked a moment later because StrictMode remounts with the same canvas,
      // which would get a dead context
      setTimeout(() => {
        if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext();
      }, 0);
    };
  }, [generation]);

  return (
    <div ref={containerRef} aria-hidden="true" className={className} style={{ pointerEvents: 'none', ...style }}>
      <canvas ref={canvasRef} className="absolute inset-0 block size-full" />
    </div>
  );
}
