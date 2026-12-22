"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Props = {
  /** The button's content and look. */
  children: ReactNode;
  className: string;
  label: string;
  disabled?: boolean;
  title: string;
  detail: string;
  confirmLabel: string;
};

/** A submit button that asks first. Place it inside the form it submits. */
export function ConfirmSubmit({ children, className, label, disabled, title, detail, confirmLabel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { pending } = useFormStatus();
  const wasPending = useRef(false);

  // The row usually disappears with the thing deleted; when the action
  // refuses instead, close so its message can be read.
  useEffect(() => {
    if (wasPending.current && !pending) dialog.current?.close();
    wasPending.current = pending;
  }, [pending]);

  return (
    <>
      <button type="button" className={className} aria-label={label} disabled={disabled} onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog
        ref={dialog}
        className="confirm-sheet"
        aria-label={title}
        onClick={(event) => { if (event.target === dialog.current && !pending) dialog.current.close(); }}
      >
        <div className="p-5">
          <p className="text-lg font-bold">{title}</p>
          <p className="mt-1 text-sm text-slate-600">{detail}</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" autoFocus className="btn-secondary min-h-[48px]" disabled={pending} onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button type="submit" className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-red-fill px-4 font-semibold text-white" disabled={pending}>
              {pending ? "Deleting…" : confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
