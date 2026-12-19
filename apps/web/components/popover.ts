'use client';

import { useEffect, useLayoutEffect, type RefObject } from 'react';

/**
 * Shared behaviour for the custom pickers, selects and dialogs (D-177, D-180). No inline style attributes: positioning
 * goes through the CSSOM, which the strict CSP allows.
 */

/** Close on a pointer press outside the element. */
export function useOutsidePress(open: boolean, ref: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', onPress);
    return () => document.removeEventListener('pointerdown', onPress);
  }, [open, ref, close]);
}

/** Phones show popups as a bottom sheet. */
export const isSheet = () =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches;

/** Desktop dropdowns stay inside the viewport horizontally (phones use the bottom sheet instead). */
export function useKeepInView(open: boolean, ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    el.style.removeProperty('--picker-shift');
    if (isSheet()) return;
    const overflow = el.getBoundingClientRect().right - (window.innerWidth - 8);
    if (overflow > 0) el.style.setProperty('--picker-shift', `${-Math.ceil(overflow)}px`);
  }, [open, ref]);
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keep Tab and Shift+Tab inside a modal. Call from the modal's keydown handler. */
export function trapTab(
  event: { key: string; shiftKey: boolean; preventDefault(): void },
  root: HTMLElement | null,
) {
  if (event.key !== 'Tab' || !root) return;
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
