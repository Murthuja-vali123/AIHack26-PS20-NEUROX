import React from 'react';

interface LogoProps {
  compact?: boolean;
  showTagline?: boolean;
}

export const BreatheIQLogo: React.FC<LogoProps> = ({
  compact = false,
  showTagline = false,
}) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/20 border border-accent/50">
        <svg
          viewBox="0 0 28 28"
          className="h-5 w-5 text-healthy"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M4 15.5C6.8 15.5 7.5 10 10.5 10C13.5 10 14 19 17.2 19C20.2 19 21 12.5 24 12.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 20.5H13.5C15.4 20.5 17 22 17 23.5"
            stroke="#26A69A"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="22.5" cy="7.5" r="2.2" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className="text-base font-bold tracking-tight text-text-primary">
            Breathe<span className="text-healthy">IQ</span>
          </span>
          {showTagline && (
            <span className="text-[11px] text-text-muted tracking-wide">
              Forecast the air, simulate the policy.
            </span>
          )}
        </div>
      )}
    </div>
  );
};
