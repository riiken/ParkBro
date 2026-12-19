'use client';

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ChevronDownIcon } from './icons';
import { useKeepInView, useOutsidePress } from './popover';

/**
 * A dropdown that looks the same on every browser, replacing the native <select> (D-180). WAI-ARIA "select-only
 * combobox": a button with role=combobox (the existing <label htmlFor> names it) opens a listbox; focus stays on the
 * button and aria-activedescendant follows the highlighted option. Keys: arrows, Home/End, Page Up/Down, Enter/Space
 * to choose, Escape to close, letters to jump (also when closed, like the native control). On phones the list opens
 * as a bottom sheet. Options are written as ordinary <option> children. A hidden input carries the value for forms.
 */

interface OptionData {
  value: string;
  label: ReactNode;
  text: string;
  disabled: boolean;
}

type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode };

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

function readOptions(children: ReactNode): OptionData[] {
  return Children.toArray(children)
    .filter((c): c is ReactElement<OptionProps> => isValidElement(c) && c.type === 'option')
    .map((c) => {
      const text = textOf(c.props.children);
      return {
        value: c.props.value === undefined ? text : String(c.props.value),
        label: c.props.children,
        text,
        disabled: !!c.props.disabled,
      };
    });
}

export function Select({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  disabled,
  children,
  ...aria
}: {
  /** id of the button; the existing <label htmlFor> points at it. */
  id: string;
  /** Form field name (a hidden input carries the value). */
  name?: string;
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  disabled?: boolean;
  children: ReactNode;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}) {
  const options = readOptions(children);
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? '');
  const current = value ?? inner;
  const selected = options.find((o) => o.value === current) ?? (value === undefined ? options[0] : undefined);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [title, setTitle] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();
  const optionId = (i: number) => `${listId}-o${i}`;

  useOutsidePress(open, wrapRef, () => setOpen(false));
  useKeepInView(open, popRef);

  // Keep the highlighted option visible.
  const justOpened = useRef(false);
  useEffect(() => {
    if (!open || active < 0) return;
    document
      .getElementById(optionId(active))
      ?.scrollIntoView({ block: justOpened.current ? 'center' : 'nearest' });
    justOpened.current = false;
  });

  const enabled = (i: number) => !!options[i] && !options[i].disabled;
  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (enabled(i)) return i;
    return from;
  };
  const edge = (dir: 1 | -1) => step(dir === 1 ? -1 : options.length, dir);

  const commit = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    if (o.value !== current) {
      if (value === undefined) setInner(o.value);
      onValueChange?.(o.value);
    }
  };
  const openList = (at?: number) => {
    const sel = options.findIndex((o) => o.value === selected?.value);
    justOpened.current = true;
    setActive(at ?? (sel >= 0 ? sel : edge(1)));
    setTitle(document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim() ?? '');
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };
  const choose = (i: number) => {
    commit(i);
    close();
  };

  // Type to jump: letters build a short search, matched against option text.
  const typeAhead = (key: string) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at > 600 ? key : t.text + key;
    t.at = now;
    const from = open ? active : options.findIndex((o) => o.value === selected?.value);
    const search = t.text.toLowerCase();
    const order = [...options.keys()].map(
      (k) => (k + Math.max(from, 0) + (t.text.length === 1 ? 1 : 0)) % options.length,
    );
    const hit = order.find((i) => enabled(i) && options[i]?.text.toLowerCase().startsWith(search));
    if (hit === undefined) return;
    if (open) setActive(hit);
    else commit(hit);
  };

  const onKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const { key } = event;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        openList();
      } else if (key === 'Home' || key === 'End') {
        event.preventDefault();
        openList(edge(key === 'Home' ? 1 : -1));
      } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        typeAhead(key);
      }
      return;
    }
    switch (key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (event.altKey) return choose(active);
        return setActive(step(active, key === 'ArrowDown' ? 1 : -1));
      case 'Home':
      case 'End':
        event.preventDefault();
        return setActive(edge(key === 'Home' ? 1 : -1));
      case 'PageDown':
      case 'PageUp': {
        event.preventDefault();
        let i = active;
        for (let n = 0; n < 8; n++) i = step(i, key === 'PageDown' ? 1 : -1);
        return setActive(i);
      }
      case 'Enter':
      case ' ':
        event.preventDefault();
        return choose(active);
      case 'Escape':
        event.preventDefault();
        return close();
      case 'Tab':
        return setOpen(false);
      default:
        if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeAhead(key);
    }
  };

  return (
    <div className={`picker select${open ? ' is-open' : ''}`} ref={wrapRef}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        className="select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-describedby={aria['aria-describedby']}
        aria-invalid={aria['aria-invalid']}
        disabled={disabled}
        data-value={current}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
      >
        <span className="select-value">{selected?.label ?? ''}</span>
        <ChevronDownIcon size={18} />
      </button>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      {open ? (
        <>
          <div className="picker-backdrop" aria-hidden="true" onClick={close} />
          <div ref={popRef} className="picker-pop options">
            {title ? (
              <p className="sheet-title" aria-hidden="true">
                {title}
              </p>
            ) : null}
            <ul id={listId} role="listbox" aria-labelledby={id} className="time-list option-list">
              {options.map((o, i) => (
                <li
                  key={o.value}
                  id={optionId(i)}
                  role="option"
                  data-value={o.value}
                  aria-selected={o.value === selected?.value}
                  aria-disabled={o.disabled || undefined}
                  className={i === active ? 'is-active' : undefined}
                  // Keep focus on the button so the keyboard keeps working.
                  onPointerDown={(e) => e.preventDefault()}
                  onPointerMove={() => !o.disabled && i !== active && setActive(i)}
                  onClick={() => !o.disabled && choose(i)}
                >
                  {o.label}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}
