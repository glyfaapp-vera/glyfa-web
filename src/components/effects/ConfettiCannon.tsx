import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';

// Hand-rolled canvas confetti: paper ribbons burst out in an arc, slow down under air
// drag to a terminal velocity, fall under gravity, and flutter as they turn on two
// axes. The animation loop only runs while pieces are still on screen.
// With reduced motion turned on it fires nothing, so always pair it with a visible
// success message.

export interface FireOptions {
  /** Launch point in page pixels. Defaults to bottom-centre. */
  x?: number;
  y?: number;
  /** Direction in degrees: -90 is straight up, 0 is right. */
  angle?: number;
  /** How wide the burst fans out, in degrees. */
  spread?: number;
  count?: number;
  /** Launch speed in px/second. */
  velocity?: number;
}

export interface ConfettiApi {
  fire: (options?: FireOptions) => void;
  /** Two cannons from the bottom corners, aimed up and inward. */
  celebrate: () => void;
}

export interface ConfettiCannonProps {
  /** Run celebrate() once when the component appears. */
  fireOnMount?: boolean;
  /** Optional handle to fire it yourself: apiRef.current?.fire({...}). */
  apiRef?: Ref<ConfettiApi>;
  colors?: string[];
  /** Downward pull in px/s². */
  gravity?: number;
}

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  /** Spin around the facing axis. */
  rotation: number;
  spin: number;
  /** Flip around the long axis: drives the "paper turning" squash. */
  flip: number;
  flipSpeed: number;
  /** Side-to-side sway while falling. */
  sway: number;
  swaySpeed: number;
  /** Each ribbon has its own top falling speed, so they spread out. */
  terminal: number;
  age: number;
}

const DEFAULT_COLORS = ['#eeff00', '#67e8f9', '#0e7c86', '#0b0f19', '#ffffff', '#f97066', '#a6f4c5'];
const DRAG = 1.9; // per second
const MAX_AGE = 7; // simulated seconds, safety cap
/**
 * Plays the whole simulation slower than real time, like a gentle slow-motion shot.
 * 1 = real speed. Lower = floatier. Keeps the same arc and spread at any value.
 */
const TIME_SCALE = 0.62;

const random = (min: number, max: number) => min + Math.random() * (max - min);

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ConfettiCannon({
  fireOnMount = false,
  apiRef,
  colors = DEFAULT_COLORS,
  gravity = 1500,
}: ConfettiCannonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pieces = useRef<Piece[]>([]);
  const frame = useRef<number | null>(null);
  const lastTime = useRef(0);

  function resize() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * ratio;
    canvas.height = window.innerHeight * ratio;
    canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function tick(now: number) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    // Clamp the step so a backgrounded tab doesn't make pieces teleport.
    const dt = Math.min((now - lastTime.current) / 1000, 1 / 30) * TIME_SCALE;
    lastTime.current = now;
    const width = window.innerWidth;
    const height = window.innerHeight;

    context.clearRect(0, 0, width, height);

    const alive: Piece[] = [];
    for (const piece of pieces.current) {
      piece.age += dt;

      // Air drag slows both directions; gravity pulls down until terminal velocity.
      const dragFactor = Math.exp(-DRAG * dt);
      piece.vx *= dragFactor;
      piece.vy = Math.min(piece.vy * dragFactor + gravity * dt, piece.terminal);

      piece.sway += piece.swaySpeed * dt;
      piece.flip += piece.flipSpeed * dt;
      piece.rotation += piece.spin * dt;

      // Flutter: sway grows as the ribbon slows, like paper catching the air.
      const flutter = Math.sin(piece.sway) * 45 * (1 - Math.min(Math.abs(piece.vy) / 900, 1) * 0.6);
      piece.x += (piece.vx + flutter) * dt;
      piece.y += piece.vy * dt;

      if (piece.y > height + 40 || piece.age > MAX_AGE) continue;
      alive.push(piece);

      // Two-axis turn: squash the ribbon by the flip angle, darken its back side.
      const squash = Math.cos(piece.flip);
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.scale(1, squash);
      context.globalAlpha = piece.age > MAX_AGE - 1 ? MAX_AGE - piece.age : 1;
      context.fillStyle = piece.color;
      context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
      if (squash < 0) {
        context.fillStyle = 'rgba(11, 15, 25, 0.18)';
        context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
      }
      context.restore();
    }
    pieces.current = alive;

    frame.current = alive.length ? requestAnimationFrame(tick) : null;
    if (!alive.length) context.clearRect(0, 0, width, height);
  }

  function fire(options: FireOptions = {}) {
    if (prefersReducedMotion()) return;
    const {
      x = window.innerWidth / 2,
      y = window.innerHeight,
      angle = -90,
      spread = 50,
      count = 90,
      velocity = 1500,
    } = options;

    for (let index = 0; index < count; index += 1) {
      const direction = ((angle + random(-spread / 2, spread / 2)) * Math.PI) / 180;
      const speed = velocity * random(0.55, 1.05);
      pieces.current.push({
        x,
        y,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        width: random(7, 11),
        height: random(12, 20),
        color: colors[Math.floor(Math.random() * colors.length)] ?? '#eeff00',
        rotation: random(0, Math.PI * 2),
        spin: random(-6, 6),
        flip: random(0, Math.PI * 2),
        flipSpeed: random(5, 11),
        sway: random(0, Math.PI * 2),
        swaySpeed: random(2.5, 5),
        terminal: random(160, 280),
        age: 0,
      });
    }

    if (frame.current === null) {
      lastTime.current = performance.now();
      frame.current = requestAnimationFrame(tick);
    }
  }

  function celebrate() {
    const { innerWidth: width, innerHeight: height } = window;
    const count = width < 640 ? 60 : 95;
    fire({ x: width * 0.04, y: height + 10, angle: -62, spread: 34, count, velocity: height * 1.75 });
    fire({ x: width * 0.96, y: height + 10, angle: -118, spread: 34, count, velocity: height * 1.75 });
  }

  useImperativeHandle(apiRef, () => ({ fire, celebrate }));

  useEffect(() => {
    resize();
    window.addEventListener('resize', resize);
    // Small delay so the screen it celebrates has appeared first.
    const timer = fireOnMount ? window.setTimeout(celebrate, 450) : undefined;
    return () => {
      window.removeEventListener('resize', resize);
      window.clearTimeout(timer);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      pieces.current = [];
    };
    // Mount-only: fire/celebrate read refs, not props that change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] h-full w-full" />;
}
