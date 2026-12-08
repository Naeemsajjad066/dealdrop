/**
 * Deal image — 4:3, neutral placeholder on error.
 * Used on card (no border, controlled opacity) and detail page (with border).
 * design.md 8.6, 10.3
 */
import { useState } from 'react';
import { cn } from '@/lib/cn';

interface DealHeroProps {
  src: string;
  alt: string;
  /** Extra wrapper classes — e.g. add "border border-border rounded-lg" on the detail page. */
  className?: string;
  /** Opacity applied to the img element only (e.g. "opacity-55" for sold-out). */
  imgClassName?: string;
}

export function DealHero({ src, alt, className, imgClassName }: DealHeroProps) {
  const [error, setError] = useState(false);

  return (
    <div className={cn('w-full aspect-[4/3] bg-surface-subtle overflow-hidden rounded-t-lg', className)}>
      {!error && src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className={cn(
            'w-full h-full object-cover transition-[opacity,transform] duration-300 ease-out',
            imgClassName,
          )}
          onError={() => setError(true)}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <span className="text-xs text-text-subtle">No image</span>
        </div>
      )}
    </div>
  );
}
