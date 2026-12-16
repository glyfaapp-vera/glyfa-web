import { useEffect, useRef, useState } from 'react';

// the next section's colour rises into the one above as you scroll, with a gooey edge: a
// wobbling surface, drops pulling away from it and merging back. it follows the scroll both
// ways and is empty until the section below starts coming up.
// sits on top of the section above, its bottom edge on the top of the section it belongs to.
// one small WebGL strip that only draws while the scroll is moving it

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;     // strip size in css px
uniform float uRatio;   // device pixels per css px
uniform float uP;       // 0..1, how far the rise has gone
uniform vec3 uColor;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

float noise(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}

void main() {
  vec2 px = gl_FragCoord.xy / uRatio; // y counts up from the strip's bottom
  float h = uSize.y;
  float p = uP;
  // narrower screens get smaller drops and a calmer surface
  float k = clamp(uSize.x / 1200.0, 0.45, 1.0);

  // the surface: rises with the scroll, wobbling as it goes
  float level = p * h * 0.62;
  float wobble = ((noise(px.x * 0.011 + p * 3.0) - 0.5) * 34.0 + (noise(px.x * 0.037 - p * 5.0) - 0.5) * 12.0) * k;
  float surface = level + wobble * smoothstep(0.0, 0.15, p);
  // 2 deep inside, 0 well above, crossing the threshold (1) right at the surface
  float field = 2.0 / (1.0 + exp(-(surface - px.y) / 7.0));

  // drops: they pull up off the surface, stretch and merge back as the scroll moves
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    float lane = hash(fi + 1.3);
    float x = lane * uSize.x;
    float start = hash(fi + 7.7) * 0.55;
    float t = clamp((p - start) / 0.45, 0.0, 1.0);
    float lift = sin(t * 3.14159) * (18.0 + hash(fi + 3.1) * 48.0) * k;
    float y = level + lift;
    float r = (7.0 + hash(fi + 5.9) * 16.0) * k * smoothstep(0.0, 0.2, t) * (1.0 - 0.35 * t);
    vec2 d = (px - vec2(x, y)) / vec2(1.0, 1.25);
    field += (r * r) / (dot(d, d) + 1.0);
  }

  float edge = 0.05;
  float a = smoothstep(1.0 - edge, 1.0 + edge, field);
  if (p <= 0.0) a = 0.0;
  gl_FragColor = vec4(uColor * a, a);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16) / 255) as [number, number, number];
}

interface GooeyRiseProps {
  /** colour of the section rising up, the one this sits on top of */
  color: string;
  /** how far up into the section above the goo reaches, any css length */
  reach?: string;
  className?: string;
}

export function GooeyRise({ color, reach = 'clamp(140px, 17vw, 240px)', className }: GooeyRiseProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [generation, setGeneration] = useState(0);

  // the browser can take the WebGL context away (graphics reset, too many canvases). a lost
  // canvas shows as a white box with a sad face, so hide it and set up again once it's back
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onLost = (event: Event) => {
      event.preventDefault(); // without this the browser never restores it
      canvas.style.visibility = 'hidden';
      restart(); // stops the drawing, setup waits until the context is back
    };
    const restart = () => setGeneration((value) => value + 1);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', restart);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', restart);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl || gl.isContextLost()) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram()!;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    canvas.style.visibility = '';

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const uSize = gl.getUniformLocation(program, 'uSize');
    const uRatio = gl.getUniformLocation(program, 'uRatio');
    const uP = gl.getUniformLocation(program, 'uP');
    gl.uniform3fv(gl.getUniformLocation(program, 'uColor'), hexToRgb(color));

    let shown = -1;
    let target = 0;
    let frame = 0;
    const size = { width: 1, height: 1, ratio: 1 };

    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uSize, size.width, size.height);
      gl.uniform1f(uRatio, size.ratio);
      gl.uniform1f(uP, Math.max(0, shown));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      // layout size, then the screen pixels it covers (the desktop page can be zoomed)
      const box = canvas.getBoundingClientRect();
      size.width = canvas.offsetWidth || 1;
      size.height = canvas.offsetHeight || 1;
      const zoom = box.width / size.width || 1;
      size.ratio = Math.min(window.devicePixelRatio || 1, 1.5) * zoom;
      canvas.width = Math.round(size.width * size.ratio);
      canvas.height = Math.round(size.height * size.ratio);
      draw();
    };

    // where the rise should be: starts as the section below comes up from the bottom of the
    // screen, full once its top is 15% down
    const measure = () => {
      const top = canvas.getBoundingClientRect().bottom;
      const height = window.innerHeight;
      target = Math.min(1, Math.max(0, (height - top) / (height * 0.85)));
    };

    // eases toward the scroll so it feels liquid, then stops drawing
    const step = () => {
      frame = 0;
      const next = shown < 0 ? target : shown + (target - shown) * 0.2;
      shown = Math.abs(target - next) < 0.0005 ? target : next;
      draw();
      if (shown !== target) frame = requestAnimationFrame(step);
    };
    const onScroll = () => {
      measure();
      if (!frame) frame = requestAnimationFrame(step);
    };

    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          window.addEventListener('scroll', onScroll, { passive: true });
          onScroll();
        } else {
          window.removeEventListener('scroll', onScroll);
          onScroll();
        }
      },
      { rootMargin: '300px 0px' },
    );
    near.observe(canvas);
    const sizer = new ResizeObserver(() => {
      resize();
      onScroll();
    });
    sizer.observe(canvas);

    return () => {
      near.disconnect();
      sizer.disconnect();
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteBuffer(buffer);
    };
  }, [color, generation]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', width: '100%', height: reach, pointerEvents: 'none', zIndex: 1 }}
    />
  );
}
