import React, { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeHexColor } from '../engine/geometry';

interface ColorInputProps {
  value: string | undefined;
  fallback?: string;
  onChange: (hex: string) => void;
  onPreview?: (hex: string) => void;
  className?: string;
  'aria-label'?: string;
  title?: string;
}

export const ColorInput: React.FC<ColorInputProps> = ({
  value,
  fallback = '#000000',
  onChange,
  onPreview,
  className,
  'aria-label': ariaLabel,
  title,
}) => {
  const normalizedProp = normalizeHexColor(value, fallback);
  const [localHex, setLocalHex] = useState(normalizedProp);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const onChangeRef = useRef(onChange);
  const onPreviewRef = useRef(onPreview);
  onChangeRef.current = onChange;
  onPreviewRef.current = onPreview;

  const isInteractingRef = useRef(false);
  const lastExternalRef = useRef(normalizedProp);
  const pendingCommitRef = useRef<string | null>(null);
  const commitTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isInteractingRef.current && normalizedProp !== lastExternalRef.current) {
      lastExternalRef.current = normalizedProp;
      setLocalHex(normalizedProp);
    }
  }, [normalizedProp]);

  const flushCommit = useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const next = pendingCommitRef.current;
    pendingCommitRef.current = null;
    isInteractingRef.current = false;
    if (next) {
      lastExternalRef.current = next;
      onChangeRef.current(next);
    }
  }, []);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const onNativeChange = () => flushCommit();
    el.addEventListener('change', onNativeChange);
    return () => {
      el.removeEventListener('change', onNativeChange);
      if (commitTimerRef.current !== null) window.clearTimeout(commitTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [flushCommit]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = normalizeHexColor(e.target.value, fallback);
    if (next === localHex && pendingCommitRef.current === next) return;

    isInteractingRef.current = true;
    setLocalHex(next);
    pendingCommitRef.current = next;

    if (onPreviewRef.current) {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        if (pendingCommitRef.current) {
          onPreviewRef.current?.(pendingCommitRef.current);
        }
      });
    }

    if (commitTimerRef.current !== null) window.clearTimeout(commitTimerRef.current);
    commitTimerRef.current = window.setTimeout(() => {
      commitTimerRef.current = null;
      flushCommit();
    }, 220);
  };

  return (
    <input
      ref={inputRef}
      type="color"
      value={localHex}
      aria-label={ariaLabel}
      title={title}
      onChange={handleInput}
      onBlur={flushCommit}
      className={className}
    />
  );
};

interface TransparentSwatchButtonProps {
  active: boolean;
  onClick: () => void;
  title?: string;
  'aria-label': string;
  sizeClass?: string;
  roundedClass?: string;
}

export const TransparentSwatchButton: React.FC<TransparentSwatchButtonProps> = ({
  active,
  onClick,
  title = 'Transparent (No Color)',
  'aria-label': ariaLabel,
  sizeClass = 'w-4 h-4',
  roundedClass = 'rounded-full',
}) => (
  <button
    type="button"
    title={title}
    aria-label={ariaLabel}
    aria-pressed={active}
    onClick={onClick}
    className={`${sizeClass} ${roundedClass} relative overflow-hidden border transition-transform hover:scale-110 shrink-0 ${
      active
        ? 'ring-2 ring-blue-500 ring-offset-1 border-blue-500'
        : 'border-slate-300 dark:border-slate-600'
    }`}
  >
    <svg viewBox="0 0 16 16" className="w-full h-full block pointer-events-none">
      <rect width="16" height="16" fill="#ffffff" />
      <rect x="0" y="0" width="4" height="4" fill="#cbd5e1" />
      <rect x="8" y="0" width="4" height="4" fill="#cbd5e1" />
      <rect x="4" y="4" width="4" height="4" fill="#cbd5e1" />
      <rect x="12" y="4" width="4" height="4" fill="#cbd5e1" />
      <rect x="0" y="8" width="4" height="4" fill="#cbd5e1" />
      <rect x="8" y="8" width="4" height="4" fill="#cbd5e1" />
      <rect x="4" y="12" width="4" height="4" fill="#cbd5e1" />
      <rect x="12" y="12" width="4" height="4" fill="#cbd5e1" />
      <line
        x1="2"
        y1="14"
        x2="14"
        y2="2"
        stroke="#ef4444"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  </button>
);
