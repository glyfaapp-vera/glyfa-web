import '../ui/motion.css';
import { Fragment } from 'react';

interface BlurTextProps {
  text: string;
  /** Gap between words starting, in ms. */
  stagger?: number;
  /** Wait before the first word, in ms. */
  delay?: number;
}

/**
 * Soft-focus reveal: each word starts blurred and resolves crisply, one after another.
 * CSS only (no animation library). The words stay plain text, so screen readers and
 * copy-paste read the sentence normally. Off with reduced motion.
 */
export function BlurText({ text, stagger = 120, delay = 80 }: BlurTextProps) {
  const words = text.split(' ');
  return (
    <>
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          <span className="blur-word" style={{ animationDelay: `${delay + index * stagger}ms` }}>
            {word}
          </span>
          {index < words.length - 1 && ' '}
        </Fragment>
      ))}
    </>
  );
}
