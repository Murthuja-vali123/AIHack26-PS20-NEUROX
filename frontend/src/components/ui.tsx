import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  OctagonAlert,
  ShieldAlert,
} from 'lucide-react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  hover?: boolean;
  /** Enable interactive 3D cursor tilt (disable on map/table cards for pointer precision). */
  tilt?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hover = false,
  tilt = false,
  style,
  onMouseMove,
  onMouseLeave,
  ...props
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transformStyle, setTransformStyle] = useState<string>('');
  const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    onMouseMove?.(e);
    const reduced =
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !cardRef.current) return;

    const rect = cardRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    setSpotlight({ x: px, y: py, active: true });

    if (tilt) {
      const rotateY = ((px - 50) / 50) * 4.5;
      const rotateX = ((50 - py) / 50) * 4.5;
      setTransformStyle(
        `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(
          2
        )}deg) translateY(-3px)`
      );
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    onMouseLeave?.(e);
    setSpotlight((prev) => ({ ...prev, active: false }));
    setTransformStyle('');
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: transformStyle || undefined,
        transformStyle: 'preserve-3d',
        backgroundImage: spotlight.active
          ? `radial-gradient(250px circle at ${spotlight.x}% ${spotlight.y}%, rgba(255, 255, 255, 0.11), rgba(38, 166, 154, 0.13) 42%, transparent 74%)`
          : 'linear-gradient(145deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0) 55%)',
        ...style,
      }}
      className={`card-3d rounded-2xl bg-bg-card border border-border-subtle p-5 transition-all duration-200 will-change-transform ${
        hover || tilt
          ? 'hover:border-border-strong hover:shadow-[0_22px_44px_-12px_rgba(0,0,0,0.72)]'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'good' | 'moderate' | 'poor' | 'severe';
  className?: string;
}

const BADGE_STYLES: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-bg-elevated text-text-secondary border-border-subtle',
  accent: 'bg-accent-muted text-text-primary border-accent/45',
  good: 'bg-[#A3D977]/20 text-text-primary border-[#A3D977]/50',
  moderate: 'bg-[#F4C95D]/20 text-text-primary border-[#F4C95D]/55',
  poor: 'bg-[#E98248]/20 text-text-primary border-[#E98248]/55',
  severe: 'bg-[#D95757]/20 text-text-primary border-[#D95757]/60',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${BADGE_STYLES[variant]} ${className}`}
  >
    {children}
  </span>
);

/** Always pairs status colour with a semantic icon AND text label (WCAG 2.2 AA). */
export const StatusLabel: React.FC<{ category: string; className?: string }> = ({
  category,
  className = '',
}) => {
  const lower = category.toLowerCase();
  if (lower.includes('good') || lower.includes('satisfactory')) {
    return (
      <Badge variant="good" className={className}>
        <CheckCircle2 className="h-3.5 w-3.5 text-healthy shrink-0" aria-hidden="true" />
        <span>{category}</span>
      </Badge>
    );
  }
  if (lower.includes('moderate')) {
    return (
      <Badge variant="moderate" className={className}>
        <AlertTriangle className="h-3.5 w-3.5 text-caution shrink-0" aria-hidden="true" />
        <span>{category}</span>
      </Badge>
    );
  }
  if (lower.includes('poor') && !lower.includes('very')) {
    return (
      <Badge variant="poor" className={className}>
        <ShieldAlert className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
        <span>{category}</span>
      </Badge>
    );
  }
  if (lower.includes('sensitive') || lower === 'unhealthy') {
    return (
      <Badge variant="poor" className={className}>
        <ShieldAlert className="h-3.5 w-3.5 text-warning shrink-0" aria-hidden="true" />
        <span>{category}</span>
      </Badge>
    );
  }
  return (
    <Badge variant="severe" className={className}>
      <OctagonAlert className="h-3.5 w-3.5 text-serious shrink-0" aria-hidden="true" />
      <span>{category}</span>
    </Badge>
  );
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-accent text-accent-text font-semibold hover:bg-accent-hover shadow-[0_4px_0_0_rgba(12,56,52,0.75)] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_1px_0_0_rgba(12,56,52,0.75)] disabled:opacity-50',
  secondary:
    'bg-bg-elevated text-text-primary border border-border-subtle hover:border-border-strong hover:bg-bg-elevated/90 shadow-[0_3px_0_0_rgba(8,28,28,0.55)] hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50',
  ghost:
    'bg-transparent text-text-secondary hover:text-text-primary hover:bg-bg-elevated hover:-translate-y-0.5 disabled:opacity-50',
  danger:
    'bg-[#D95757]/20 text-text-primary border border-[#D95757]/50 hover:bg-[#D95757]/30 shadow-[0_3px_0_0_rgba(90,22,22,0.45)] hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50',
};

const BUTTON_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-xl',
  md: 'min-h-[42px] px-4 py-2 text-sm rounded-xl',
  lg: 'min-h-[46px] px-5 py-2.5 text-sm rounded-xl',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => (
  <button
    className={`inline-flex items-center justify-center gap-2 transition-all duration-150 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const LoadingSkeleton: React.FC<{ className?: string }> = ({
  className = 'h-24 w-full',
}) => (
  <div
    className={`animate-pulse rounded-2xl bg-bg-elevated/80 border border-border-subtle/60 ${className}`}
  />
);

export const ErrorBanner: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Unable to load information right now', message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#D95757]/50 bg-[#D95757]/15 p-4 text-sm text-text-primary"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="h-5 w-5 shrink-0 text-serious mt-0.5" aria-hidden="true" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-text-secondary text-xs mt-0.5">{message}</p>
      </div>
    </div>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);
