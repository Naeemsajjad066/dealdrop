/**
 * Large deal image — 4:3, 1px border, radius 8, neutral placeholder on error.
 * design.md 8.6, 10.3
 */
import { useState } from 'react';
import { cn } from '@/lib/cn';

interface DealHeroProps {
  src: string;
  alt: string;
  className?: string;
}

export function DealHero({ src, alt, className }: DealHeroProps) {
  const [error, setError] = useState(false);

  return (
    <div
      className={cn(
        'w-full aspect-[4/3] rounded-lg border border-border bg-surface-subtle overflow-hidden',
        className,
      )}
    >
      {!error && src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="w-full h-full object-cover"
          onError={() => setError(true)}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <span className="text-sm text-text-subtle">No image</span>
        </div>
      )}
    </div>
  );
}
