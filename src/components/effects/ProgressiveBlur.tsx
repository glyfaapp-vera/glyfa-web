import { useEffect, useRef, type CSSProperties } from 'react';
import './progressiveBlur.css';

// stacked blur layers, each masked to a band, so the bottom of the screen goes frosty
// gradually instead of in one hard line. fades away at the end of the page so the
// footer reads clearly
const LAYERS = 5;

export function ProgressiveBlur() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      ref.current?.toggleAttribute('data-end', left < 40);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="progressive-blur">
      {Array.from({ length: LAYERS }, (_, index) => (
        <div key={index} className="progressive-blur-layer" style={{ '--layer': index } as CSSProperties} />
      ))}
    </div>
  );
}
