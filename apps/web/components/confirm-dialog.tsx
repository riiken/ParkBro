'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { trapTab } from './popover';

/**
 * Confirmation before an action that is hard to undo (D-180): cancel a booking, give notice, remove or archive.
 * A modal alertdialog: focus moves to the safe choice (keep), Tab stays inside, Escape or a press outside keeps
 * things as they were, and focus returns to the button that opened it. Rendered in a portal so sticky headers and
 * cards can't clip it. No inline styles (strict CSP).
 */
export interface ConfirmOptions {
  title: string;
  body?: ReactNode;
  /** The action, in words: "Cancel booking", "Remove KA 01 AB 1234". */
  confirmLabel: string;
  /** The safe choice: "Keep booking". */
  cancelLabel?: string;
  /** Red confirm button for destructive actions (default true). */
  danger?: boolean;
}

/**
 * `const [confirm, dialog] = useConfirm();` then render `{dialog}` and `if (await confirm({...})) doIt();`.
 * Resolves true only when the person chose the action.
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [request, setRequest] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    [],
  );
  const finish = (ok: boolean) => {
    request?.resolve(ok);
    setRequest(null);
  };
  const dialog = request ? (
    <ConfirmDialog {...request} onConfirm={() => finish(true)} onCancel={() => finish(false)} />
  ) : null;
  return [confirm, dialog];
}

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Keep',
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmOptions & { onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    document.body.classList.add('dialog-open');
    return () => {
      document.body.classList.remove('dialog-open');
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return createPortal(
    <>
      <div className="dialog-backdrop" aria-hidden="true" onClick={onCancel} />
      <div
        ref={ref}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
          }
          trapTab(event, ref.current);
        }}
      >
        <h2 id={titleId} className="dialog-title">
          {title}
        </h2>
        {body ? (
          <div id={bodyId} className="dialog-body">
            {body}
          </div>
        ) : null}
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={danger ? 'danger' : undefined} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
