'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface WmsDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  closedby?: 'any' | 'closerequest' | 'none';
  children: React.ReactNode;
}

export function WmsDialog({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  closedby = 'closerequest',
  children,
}: WmsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  // Progressive fallback for light-dismiss when browser lacks HTMLDialogElement.prototype.closedBy
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || !open || closedby !== 'any') return;
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close();
    };
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('pointerup', onUp);
    return () => {
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('pointerup', onUp);
    };
  }, [open, closedby]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby } as any)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} max-h-[90vh] rounded-lg border border-[#d2d6de] bg-white p-0 text-xs text-slate-800 shadow-2xl overflow-hidden`}
    >
      <div className="flex flex-col max-h-[90vh]">
        <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
          <div>
            <h1 id={titleId} className="text-sm font-bold text-slate-900">
              {title}
            </h1>
            {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
            className="p-1.5 rounded hover:bg-slate-200 text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 flex-1">{children}</div>
      </div>
    </dialog>
  );
}
