import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, Info, X } from 'lucide-react';
import { METRIC_EXPLANATIONS, MetricExplanation } from '../data/metricInfo';

interface InfoButtonProps {
  metricKey?: keyof typeof METRIC_EXPLANATIONS;
  customInfo?: MetricExplanation;
  align?: 'left' | 'right';
  label?: string;
}

export const InfoButton: React.FC<InfoButtonProps> = ({
  metricKey,
  customInfo,
  align,
  label,
}) => {
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 16 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const info = customInfo || (metricKey ? METRIC_EXPLANATIONS[metricKey] : undefined);

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popoverWidth = Math.min(320, window.innerWidth - 24);
    const preferLeft = align === 'left' || rect.left < 340;
    let left = preferLeft ? rect.left : rect.right - popoverWidth;
    left = Math.max(12, Math.min(left, window.innerWidth - popoverWidth - 12));

    // Estimate height (~360px) and flip above if near bottom edge
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const estimatedHeight = dialogRef.current?.offsetHeight || 360;
    let top = rect.bottom + 8;
    if (spaceBelow < Math.min(estimatedHeight, 320) && rect.top > spaceBelow) {
      top = Math.max(12, rect.top - estimatedHeight - 8);
    }

    setCoords({ top, left });
  }, [align]);

  useEffect(() => {
    if (!open) {
      setShowMore(false);
      return;
    }
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        dialogRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [open, showMore, updatePosition]);

  if (!info) return null;

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Explain ${info.title}`}
        aria-expanded={open}
        className={`inline-flex items-center justify-center gap-1 rounded-full border transition-colors ${
          label ? 'px-2.5 py-1 text-[11px] font-medium' : 'h-6 w-6'
        } ${
          open
            ? 'border-accent bg-accent text-accent-text'
            : 'border-border-strong bg-bg-elevated text-text-secondary hover:text-text-primary hover:border-accent'
        }`}
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {label && <span>{label}</span>}
      </button>

      {open &&
        createPortal(
          <div
            ref={dialogRef}
            role="dialog"
            aria-label={`${info.title} explanation`}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: 'min(320px, calc(100vw - 24px))',
              maxHeight: 'calc(100vh - 24px)',
            }}
            className="glass-panel z-[2000] overflow-y-auto rounded-2xl border border-border-strong bg-bg-card p-4 shadow-2xl text-left text-text-primary"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <h4 className="text-sm font-semibold text-healthy">{info.title}</h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-text-muted hover:text-text-primary p-1 rounded-lg"
                aria-label={`Close ${info.title} explanation`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs leading-relaxed">
              <div>
                <span className="font-semibold text-text-primary">What is it? </span>
                <span className="text-text-secondary">{info.whatIsIt}</span>
              </div>
              <div>
                <span className="font-semibold text-text-primary">What the number means: </span>
                <span className="text-text-secondary">{info.whatNumberMeans}</span>
              </div>
              <div>
                <span className="font-semibold text-text-primary">Where it comes from: </span>
                <span className="text-text-secondary">{info.whereItComesFrom}</span>
              </div>
              <div>
                <span className="font-semibold text-text-primary">Unit used: </span>
                <span className="font-mono text-[11px] text-healthy">{info.unit}</span>
              </div>
              <div className="rounded-xl bg-bg-elevated border border-border-subtle p-2.5">
                <span className="font-semibold text-text-primary">Why it matters: </span>
                <span className="text-text-secondary">{info.whyItMatters}</span>
              </div>

              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline pt-1"
              >
                {showMore ? 'Hide technical details' : 'Learn more (technical details)'}
                {showMore ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showMore && (
                <div className="rounded-xl border border-border-subtle bg-bg-secondary p-2.5 text-[11px] text-text-secondary">
                  {info.learnMore}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
