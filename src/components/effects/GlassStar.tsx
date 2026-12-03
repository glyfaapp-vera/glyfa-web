import { useEffect, useRef, useState } from 'react';
import { GLYFA_MARK_URL } from '@/data/assets';
import { cn } from '@/lib/cn';

// the glyfa mark as raymarched glass: 12 rounded rays paired into 6 Vs.
// drawn on white, so the studio has coloured lights and dark flags to give the glass edges

const VERTEX_SHADER = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }`;

const FRAGMENT_SHADER = `
precision highp float;
uniform vec2 u_res;
uniform mat3 u_rot;
uniform mat3 u_inv;
uniform float u_press;
uniform float u_hover;

#define PI 3.14159265
const float R_IN = 0.3;
const float R_OUT = 1.0;
const float HALF_W = 0.085;
const float HALF_T = 0.075;
const float ROUND = 0.065;
const float IOR = 1.5;

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// fold into one 60 degree sector, mirror across its middle, then it's a single bar
float map(vec3 p) {
  float sector = PI / 3.0;
  float a = abs(mod(atan(p.y, p.x), sector) - sector * 0.5);
  vec2 q = vec2(cos(a), sin(a)) * length(p.xy);
  vec2 p0 = vec2(R_IN, 0.0);
  vec2 p1 = vec2(cos(PI / 12.0), sin(PI / 12.0)) * R_OUT;
  vec2 dir = normalize(p1 - p0);
  vec2 d = q - (p0 + p1) * 0.5;
  vec3 local = vec3(dot(d, dir), dot(d, vec2(-dir.y, dir.x)), p.z);
  return sdRoundBox(local, vec3(length(p1 - p0) * 0.5 + HALF_W, HALF_W, HALF_T), ROUND);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

float softbox(vec3 d, vec3 c, vec2 size) {
  float k = dot(d, c);
  if (k <= 0.0) return 0.0;
  vec3 up = abs(c.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 r = normalize(cross(up, c));
  vec3 u = cross(c, r);
  vec2 e = abs(vec2(dot(d, r), dot(d, u)) / k) - size;
  return 1.0 - smoothstep(0.0, 0.1, max(e.x, e.y));
}

vec3 env(vec3 d) {
  // bright studio with a dark floor, so what the glass bends has real contrast
  vec3 col = mix(vec3(0.9, 0.91, 0.94), vec3(1.0), smoothstep(-0.1, 0.7, d.y));
  col = mix(col, vec3(0.6, 0.64, 0.74), smoothstep(-0.05, -0.45, d.y));
  // in front: lights that show up as reflections
  col += vec3(1.0, 0.93, 0.2) * softbox(d, normalize(vec3(-0.75, 0.55, 0.5)), vec2(0.42, 0.22)) * 1.4;
  col += vec3(0.2, 0.42, 1.0) * softbox(d, normalize(vec3(0.85, 0.1, 0.45)), vec2(0.14, 0.6)) * 1.6;
  col += vec3(1.0) * softbox(d, normalize(vec3(0.0, 0.95, 0.3)), vec2(0.6, 0.12));
  // behind: what the glass bends and magnifies
  col = mix(col, vec3(1.0, 0.9, 0.15), 0.72 * softbox(d, normalize(vec3(-0.42, 0.18, -1.0)), vec2(0.2, 0.28)));
  col = mix(col, vec3(0.22, 0.45, 1.0), 0.75 * softbox(d, normalize(vec3(0.4, -0.12, -1.0)), vec2(0.18, 0.3)));
  col *= 1.0 - 0.35 * softbox(d, normalize(vec3(0.0, 0.32, -1.0)), vec2(0.7, 0.025));
  col *= 1.0 - 0.3 * softbox(d, normalize(vec3(0.0, -0.3, -1.0)), vec2(0.7, 0.02));
  col *= 1.0 - 0.25 * softbox(d, normalize(vec3(0.08, 0.0, -1.0)), vec2(0.02, 0.7));
  // dark flags left and right give the edges a crisp line, like a studio shot
  col *= 1.0 - 0.45 * softbox(d, normalize(vec3(-0.95, 0.05, 0.25)), vec2(0.12, 0.7));
  col *= 1.0 - 0.4 * softbox(d, normalize(vec3(0.7, 0.55, 0.3)), vec2(0.1, 0.35));
  return col;
}

vec3 glass(vec3 p, vec3 d) {
  vec3 n = calcNormal(p);
  float cosi = clamp(dot(-d, n), 0.0, 1.0);
  float fresnel = 0.04 + 0.96 * pow(1.0 - cosi, 5.0);
  vec3 refl = env(u_rot * reflect(d, n));

  vec3 inside = refract(d, n, 1.0 / IOR);
  vec3 q = p - n * 0.004;
  float travel = 0.0;
  for (int i = 0; i < 32; i++) {
    float s = -map(q);
    if (s < 0.0015) break;
    s = max(s, 0.008);
    q += inside * s;
    travel += s;
  }
  vec3 back = -calcNormal(q);
  float spread = 0.06 + 0.06 * u_press;
  vec3 trans;
  vec3 dr = refract(inside, back, IOR - spread);
  vec3 dg = refract(inside, back, IOR);
  vec3 db = refract(inside, back, IOR + spread);
  trans.r = env(u_rot * (dot(dr, dr) > 0.0 ? dr : reflect(inside, back))).r;
  trans.g = env(u_rot * (dot(dg, dg) > 0.0 ? dg : reflect(inside, back))).g;
  trans.b = env(u_rot * (dot(db, db) > 0.0 ? db : reflect(inside, back))).b;
  trans *= exp(-travel * vec3(0.12, 0.08, 0.02));

  vec3 col = mix(trans, refl, fresnel);
  // darker rims so the outline reads on white
  col *= mix(0.6, 1.0, smoothstep(0.0, 0.3, cosi));
  col += vec3(1.0) * u_hover * 0.08 * pow(1.0 - cosi, 2.0);
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  vec3 o = u_inv * vec3(0.0, 0.0, 4.6);
  vec3 d = u_inv * normalize(vec3(uv, -1.75));
  vec3 col = vec3(1.0);

  float b = dot(o, d);
  float h = b * b - (dot(o, o) - 1.3 * 1.3);
  bool hit = false;
  float t = 0.0;
  if (h > 0.0) {
    t = max(-b - sqrt(h), 0.0);
    float tEnd = -b + sqrt(h);
    for (int i = 0; i < 90; i++) {
      float s = map(o + d * t);
      if (s < 0.0012) { hit = true; break; }
      t += s;
      if (t > tEnd) break;
    }
  }

  if (hit) col = glass(o + d * t, d);
  // dither against banding
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn(gl.getShaderInfoLog(shader));
    return null;
  }
  return shader;
}

/** column-major, for uniformMatrix3fv */
function rotation(yaw: number, pitch: number, roll: number) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  // Ry(yaw) * Rx(pitch) * Rz(roll)
  const m = [
    [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp],
    [cp * sr, cp * cr, -sp],
    [-sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp],
  ];
  const columns = (rows: number[][]) => new Float32Array([0, 1, 2].flatMap((c) => rows.map((row) => row[c]!)));
  const transposed = [0, 1, 2].map((r) => [0, 1, 2].map((c) => m[c]![r]!));
  return { rot: columns(m), inv: columns(transposed) };
}

const SPIN_SPEED = 0.35;
const DRAG_SENSITIVITY = 0.012;

export function GlassStar({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) {
      setFailed(true);
      return;
    }
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      setFailed(true);
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const [uRes, uRot, uInv, uPress, uHover] = ['u_res', 'u_rot', 'u_inv', 'u_press', 'u_hover'].map(uniform);

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = {
      spin: 0.3,
      time: 0,
      drag: { yaw: 0, pitch: 0, vYaw: 0, vPitch: 0 },
      tilt: { x: 0, y: 0, tx: 0, ty: 0 },
      press: 0,
      pressTarget: 0,
      lastMove: 0,
      hover: 0,
      hoverTarget: 0,
      pointer: null as null | { id: number; x: number; y: number },
      visible: true,
      frame: 0,
      last: performance.now(),
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const step = (now: number) => {
      const dt = Math.min((now - state.last) / 1000, 0.05);
      state.last = now;
      const ease = (k: number) => 1 - Math.exp(-k * dt);

      if (!reduceMotion) {
        state.time += dt;
        state.spin += SPIN_SPEED * dt;
      }
      const { drag, tilt } = state;
      if (!state.pointer) {
        // coast, then settle facing the screen (either side, the star is symmetric)
        drag.yaw += drag.vYaw * dt;
        drag.pitch += drag.vPitch * dt;
        drag.vYaw *= Math.exp(-2.2 * dt);
        drag.vPitch *= Math.exp(-2.2 * dt);
        if (Math.abs(drag.vYaw) + Math.abs(drag.vPitch) < 0.6) {
          drag.yaw += (Math.round(drag.yaw / Math.PI) * Math.PI - drag.yaw) * ease(2.5);
          drag.pitch += (Math.round(drag.pitch / Math.PI) * Math.PI - drag.pitch) * ease(2.5);
        }
      }
      tilt.x += (tilt.tx - tilt.x) * ease(6);
      tilt.y += (tilt.ty - tilt.y) * ease(6);
      state.press += (state.pressTarget - state.press) * ease(8);
      state.hover += (state.hoverTarget - state.hover) * ease(6);

      const wobble = reduceMotion ? 0 : 1;
      const yaw = drag.yaw + tilt.x + wobble * 0.32 * Math.sin(state.time * 0.53 + 1);
      const pitch = drag.pitch + tilt.y + wobble * 0.36 * Math.sin(state.time * 0.71);
      const { rot, inv } = rotation(yaw, pitch, state.spin);

      gl.uniform2f(uRes!, canvas.width, canvas.height);
      gl.uniformMatrix3fv(uRot!, false, rot);
      gl.uniformMatrix3fv(uInv!, false, inv);
      gl.uniform1f(uPress!, state.press);
      gl.uniform1f(uHover!, state.hover);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      state.frame = state.visible ? requestAnimationFrame(step) : 0;
    };
    state.frame = requestAnimationFrame(step);

    const restart = () => {
      if (state.frame || !state.visible) return;
      state.last = performance.now();
      state.frame = requestAnimationFrame(step);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      state.visible = Boolean(entry?.isIntersecting) && !document.hidden;
      restart();
    });
    visibility.observe(canvas);
    const onVisibility = () => {
      state.visible = !document.hidden;
      restart();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const local = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (event.clientX - rect.left) / rect.width - 0.5, y: (event.clientY - rect.top) / rect.height - 0.5 };
    };
    const onDown = (event: PointerEvent) => {
      state.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      state.drag.vYaw = 0;
      state.drag.vPitch = 0;
      state.pressTarget = 1;
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      const { x, y } = local(event);
      if (event.pointerType === 'mouse') {
        state.tilt.tx = x * 0.5;
        state.tilt.ty = y * 0.45;
        state.hoverTarget = 1;
      }
      const pointer = state.pointer;
      if (!pointer || pointer.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      state.drag.yaw += dx * DRAG_SENSITIVITY;
      state.drag.pitch += dy * DRAG_SENSITIVITY;
      const dt = Math.max(event.timeStamp - (state.lastMove || event.timeStamp - 16), 8) / 1000;
      state.lastMove = event.timeStamp;
      state.drag.vYaw = (dx * DRAG_SENSITIVITY) / dt;
      state.drag.vPitch = (dy * DRAG_SENSITIVITY) / dt;
    };
    const onUp = (event: PointerEvent) => {
      if (state.pointer?.id !== event.pointerId) return;
      // a pause before letting go means no fling
      if (event.timeStamp - state.lastMove > 80) {
        state.drag.vYaw = 0;
        state.drag.vPitch = 0;
      }
      state.pointer = null;
      state.pressTarget = 0;
    };
    const onLeave = () => {
      state.tilt.tx = 0;
      state.tilt.ty = 0;
      state.hoverTarget = 0;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);
    const onLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(state.frame);
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      cancelAnimationFrame(state.frame);
      state.visible = false;
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, []);

  if (failed) {
    return (
      <div aria-hidden="true" className={cn('flex items-center justify-center', className)}>
        <img src={GLYFA_MARK_URL} alt="" className="w-2/5 opacity-90" />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      // pan-y keeps page scrolling on phones; sideways drags turn the star
      className={cn('cursor-grab touch-pan-y select-none active:cursor-grabbing', className)}
    />
  );
}
