import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { cloudinaryPlaceholder } from '@/lib/cloudinary';

interface ProgressiveImageProps {
  src: string;
  alt: string;
  /** Classes for the wrapper; it fills its positioned parent by default. */
  className?: string;
  /** e.g. "object-top" to choose which part of the image stays in view. */
  imageClassName?: string;
  priority?: boolean;
  onLoad?: () => void;
}

/**
 * Image that develops from a blur: a tiny blurred version shows straight away, then the
 * full image fades in over it and sharpens. The placeholder comes from Cloudinary, so
 * it costs a few hundred bytes. Non-Cloudinary images just fade in.
 */
export function ProgressiveImage({ src, alt, className, imageClassName, priority = false, onLoad }: ProgressiveImageProps) {
  const placeholder = cloudinaryPlaceholder(src);
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  // A cached image can finish loading before React attaches onLoad.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) {
      setLoaded(true);
      onLoad?.();
    }
    // Only when the source changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <div className={cn('absolute inset-0 overflow-hidden', className)}>
      {placeholder && (
        <img
          src={placeholder}
          alt=""
          aria-hidden="true"
          className={cn(
            'absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-[1600ms] ease-out',
            imageClassName,
            loaded && 'opacity-0',
          )}
        />
      )}
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={() => {
          setLoaded(true);
          onLoad?.();
        }}
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-[opacity,filter,transform] duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          loaded ? 'scale-100 opacity-100 blur-0' : 'scale-[1.03] opacity-0 blur-md',
          imageClassName,
        )}
      />
    </div>
  );
}
