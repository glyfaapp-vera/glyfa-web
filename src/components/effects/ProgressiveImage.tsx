import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { cloudinaryPlaceholder } from '@/lib/cloudinary';

interface ProgressiveImageProps {
  src: string;
  alt: string;
  /** wrapper, fills its positioned parent by default */
  className?: string;
  /** applied to both imgs */
  imageClassName?: string;
  priority?: boolean;
  onLoad?: () => void;
}

// blur-up image. the placeholder is a tiny Cloudinary variant, other URLs just fade in
export function ProgressiveImage({ src, alt, className, imageClassName, priority = false, onLoad }: ProgressiveImageProps) {
  const placeholder = cloudinaryPlaceholder(src);
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  // cached images can finish before React attaches onLoad
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth > 0) {
      setLoaded(true);
      onLoad?.();
    }
    // only re-check when src changes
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
            'absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-[1600ms] ease-out motion-reduce:transition-none',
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
