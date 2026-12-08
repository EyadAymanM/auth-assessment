import { cn } from '@/lib/utils';

interface BrandMarkProps {
  className?: string;
  inverted?: boolean;
  showWordmark?: boolean;
}

export function BrandMark({
  className,
  inverted = false,
  showWordmark = true,
}: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          className={inverted ? 'fill-[#24201C]' : 'fill-foreground'}
        />
        <circle
          cx="16"
          cy="16"
          r="7.25"
          stroke="#FC794B"
          strokeWidth="2.4"
        />
        <circle cx="16" cy="16" r="2.6" fill="#FC794B" />
        <path
          d="M16 4.75V7.5M16 24.5V27.25M4.75 16H7.5M24.5 16H27.25"
          className={inverted ? 'stroke-[#FAF8F5]' : 'stroke-background'}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={cn(
            'font-display text-[19px] font-semibold tracking-tight',
            inverted ? 'text-[#F5F2ED]' : 'text-foreground',
          )}
        >
          Solis
        </span>
      )}
    </span>
  );
}
