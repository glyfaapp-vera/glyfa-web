import '../ui/motion.css';
import { Fragment } from 'react';

interface BlurTextProps {
  text: string;
  /** ms between words */
  stagger?: number;
  /** ms before the first word */
  delay?: number;
}

// per-word blur-in in CSS. words stay plain text for screen readers and copy-paste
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
