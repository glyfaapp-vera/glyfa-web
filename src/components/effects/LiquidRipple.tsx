import { useEffect, useRef, useState } from 'react';

// Liquid ripple over an image: as the cursor moves, it drops ripples that spread out
// like water and bend the picture underneath, with a soft glassy highlight on the crests.
//
// Runs on the graphics card (WebGL). It only switches on where it makes sense:
// a mouse or trackpad (not touch), reduced motion off, and WebGL available. Otherwise
// nothing is drawn and the plain image underneath shows. The render loop only runs
// while ripples are still moving.

const MAX_DROPS = 24;
/** Seconds a ripple lives. */
const DROP_LIFE = 3.6;
/** Minimum gap between drops, so fast moves don't flood the buffer. */
const DROP_INTERVAL_MS = 45;

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D u_image;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec4 u_drops[${MAX_DROPS}]; // xy = position (0-1), z = start time, w = strength
varying vec2 v_uv;

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / u_resolution.y;
  vec2 offset = vec2(0.0);
  float light = 0.0;

  for (int i = 0; i < ${MAX_DROPS}; i++) {
    vec4 drop = u_drops[i];
    if (drop.w <= 0.0) continue;
    float age = u_time - drop.z;
    if (age < 0.0 || age > ${DROP_LIFE.toFixed(1)}) continue;

    vec2 diff = uv - drop.xy;
    diff.x *= aspect;
    float dist = length(diff);

    // A ring that travels outward and fades with time and distance.
    float front = age * 0.2;
    float band = dist - front;
    float ring = exp(-band * band * 520.0);
    float fade = exp(-age * 1.15) * exp(-dist * 2.2) * drop.w;
    float wave = sin(band * 95.0) * ring * fade;

    vec2 dir = dist > 0.0001 ? diff / dist : vec2(0.0);
    dir.x /= aspect;
    offset += dir * wave * 0.014;
    light += wave;
  }

  vec4 color = texture2D(u_image, uv + offset);
  // Glassy highlight on the crests, slight shade in the troughs.
  color.rgb += max(light, 0.0) * 0.22 - max(-light, 0.0) * 0.06;
  gl_FragColor = color;
}`;

function canUseRipple() {
  if (typeof window === 'undefined') return false;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return finePointer && !reducedMotion;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('LiquidRipple shader error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function LiquidRipple({ src }: { src: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canUseRipple()) return;

    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
    if (!gl || gl.isContextLost()) return;

    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vertex || !fragment) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    // Full-screen quad.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uDrops = gl.getUniformLocation(program, 'u_drops');

    const drops = new Float32Array(MAX_DROPS * 4);
    let nextDrop = 0;
    let lastDropAt = 0;
    let frame: number | null = null;
    let disposed = false;
    const startedAt = performance.now();
    const now = () => (performance.now() - startedAt) / 1000;

    function render() {
      if (!gl || disposed) return;
      const time = now();
      gl.uniform1f(uTime, time);
      gl.uniform4fv(uDrops, drops);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Keep animating only while some ripple is still alive.
      let alive = false;
      for (let index = 0; index < MAX_DROPS; index += 1) {
        if (drops[index * 4 + 3]! > 0 && time - drops[index * 4 + 2]! < DROP_LIFE) alive = true;
      }
      frame = alive ? requestAnimationFrame(render) : null;
    }

    function resize() {
      if (!canvas || !gl) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      if (frame === null) render();
    }

    function addDrop(event: PointerEvent) {
      if (!canvas || event.pointerType !== 'mouse') return;
      const stamp = performance.now();
      if (stamp - lastDropAt < DROP_INTERVAL_MS) return;
      lastDropAt = stamp;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = 1 - (event.clientY - rect.top) / rect.height; // WebGL's y points up
      // Faster moves make stronger ripples, within limits.
      const strength = Math.min(1, 0.45 + Math.hypot(event.movementX, event.movementY) / 40);
      drops.set([x, y, now(), strength], nextDrop * 4);
      nextDrop = (nextDrop + 1) % MAX_DROPS;
      if (frame === null) frame = requestAnimationFrame(render);
    }

    // Load the image as a texture. Cloudinary allows cross-origin use; if a host
    // doesn't, loading fails quietly and the plain image stays visible.
    let texture: WebGLTexture | null = null;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (disposed) return;
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      // Images may not be power-of-two sizes: no mipmaps, clamp the edges.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      resize();
      setReady(true);
    };
    image.src = src;

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    canvas.addEventListener('pointermove', addDrop);

    return () => {
      disposed = true;
      observer.disconnect();
      canvas.removeEventListener('pointermove', addDrop);
      if (frame !== null) cancelAnimationFrame(frame);
      image.onload = null;
      // Free GPU resources but keep the context itself: the same canvas may be set up
      // again (React's development mode mounts components twice), and a deliberately
      // lost context would come back dead.
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    };
  }, [src]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      // Hidden until the texture is ready, so the blur-up image shows first.
      className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
