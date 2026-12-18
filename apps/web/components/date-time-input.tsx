'use client';

import {
  addDaysIso,
  addMonthsIso,
  dateParts,
  formatDateDisplay,
  formatDateLong,
  formatTimeDisplay,
  monthGrid,
  monthTitle,
  nearestSlot,
  parseDateInput,
  parseTimeInput,
  timeSlots,
  toIsoDate,
  WEEKDAY_HEADERS,
} from '@parkbro/web-kit';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react';
import { todayLocal } from '../lib/booking';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon } from './icons';

/**
 * Date and time pickers that look the same on every browser (instead of the native ones), following the WAI-ARIA
 * combobox pattern: the labelled element is a real text input, so people can also type ("18 Dec", "9:30 pm"),
 * screen readers announce it with its label, and it works without a mouse. A hidden input carries the value the
 * forms read (YYYY-MM-DD or HH:MM). On phones the picker opens as a bottom sheet. No inline style attributes:
 * positioning goes through the CSSOM, which the strict CSP allows.
 */

interface BaseProps {
  /** id of the visible input; the existing <label htmlFor> points at it. */
  id: string;
  /** Form field name (a hidden input carries the value). Omit for controlled use. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

interface ValueProps extends BaseProps {
  value?: string | undefined;
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}

/** Controlled when `value` is given, otherwise uncontrolled from `defaultValue`. */
function useValue({ value, defaultValue, onValueChange }: ValueProps) {
  const [inner, setInner] = useState(defaultValue ?? '');
  const current = value ?? inner;
  const commit = (next: string) => {
    if (next === current) return;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  return [current, commit] as const;
}

/** Close on a pointer press outside the picker. */
function useOutsidePress(open: boolean, ref: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', onPress);
    return () => document.removeEventListener('pointerdown', onPress);
  }, [open, ref, close]);
}

const isSheet = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches;

/** Desktop dropdowns stay inside the viewport horizontally (phones use the bottom sheet instead). */
function useKeepInView(open: boolean, ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    el.style.removeProperty('--picker-shift');
    if (isSheet()) return;
    const overflow = el.getBoundingClientRect().right - (window.innerWidth - 8);
    if (overflow > 0) el.style.setProperty('--picker-shift', `${-Math.ceil(overflow)}px`);
  }, [open, ref]);
}

/* ------------------------------------------------------------------ date */

export function DateInput({
  min,
  max,
  ...props
}: ValueProps & {
  /** Earliest / latest selectable day (YYYY-MM-DD). */
  min?: string | undefined;
  max?: string | undefined;
}) {
  const { id, name, required, disabled } = props;
  const [value, commit] = useValue(props);
  const [text, setText] = useState(() => formatDateDisplay(value));
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(value);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  /** Focus follows the focused day after opening and grid keys, not after the month arrows. */
  const focusDay = useRef(false);
  const dialogId = useId();
  const titleId = useId();

  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  const clamp = (iso: string) => (min && iso < min ? min : max && iso > max ? max : iso);

  // Show the committed value unless the person is typing in the field.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setText(formatDateDisplay(value));
  }, [value]);

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) inputRef.current?.focus();
  };
  useOutsidePress(open, wrapRef, () => setOpen(false));
  useKeepInView(open, popRef);

  const openCalendar = () => {
    focusDay.current = true;
    setFocused(clamp(value || todayLocal()));
    setOpen(true);
  };

  // Move keyboard focus to the focused day after opening or moving with the keyboard.
  useEffect(() => {
    if (!open || !focusDay.current) return;
    popRef.current?.querySelector<HTMLButtonElement>(`button[data-day="${focused}"]`)?.focus();
  }, [open, focused]);

  const showMonth = (iso: string) => {
    focusDay.current = false;
    setFocused(clamp(iso));
  };

  const choose = (iso: string) => {
    commit(iso);
    setText(formatDateDisplay(iso));
    close(!isSheet());
  };

  const onType = (next: string) => {
    setText(next);
    const iso = parseDateInput(next, todayLocal());
    if (iso && inRange(iso)) commit(iso);
    else if (!next.trim() && !required) commit('');
  };

  const onBlur = () => setText(value ? formatDateDisplay(value) : '');

  const onInputKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && (event.altKey || !open)) {
      event.preventDefault();
      openCalendar();
    }
  };

  const onGridKey = (event: ReactKeyboardEvent) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDaysIso(focused, -1),
      ArrowRight: () => addDaysIso(focused, 1),
      ArrowUp: () => addDaysIso(focused, -7),
      ArrowDown: () => addDaysIso(focused, 7),
      Home: () => addDaysIso(focused, -new Date(`${focused}T00:00:00Z`).getUTCDay()),
      End: () => addDaysIso(focused, 6 - new Date(`${focused}T00:00:00Z`).getUTCDay()),
      PageUp: () => addMonthsIso(focused, event.shiftKey ? -12 : -1),
      PageDown: () => addMonthsIso(focused, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      focusDay.current = true;
      setFocused(clamp(move()));
    }
  };

  // Keep Tab inside the dialog; Escape closes it.
  const onDialogKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== 'Tab' || !popRef.current) return;
    const stops = [...popRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')].filter(
      (b) => b.tabIndex >= 0,
    );
    const first = stops[0];
    const last = stops.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const { year, month } = dateParts(focused || todayLocal());
  const today = todayLocal();
  const nextMonth = addMonthsIso(toIsoDate(year, month, 1), 1);
  const canPrev = !min || addDaysIso(toIsoDate(year, month, 1), -1) >= min;
  const canNext = !max || nextMonth <= max;

  return (
    <div className={`picker${open ? ' is-open' : ''}`} ref={wrapRef}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-describedby={props['aria-describedby']}
        aria-invalid={props['aria-invalid']}
        autoComplete="off"
        spellCheck={false}
        placeholder="e.g. 18 Dec"
        value={text}
        required={required}
        disabled={disabled}
        onChange={(e) => onType(e.target.value)}
        onBlur={onBlur}
        onKeyDown={onInputKey}
      />
      <button
        type="button"
        className="picker-toggle"
        aria-label="Open calendar"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => (open ? close(false) : openCalendar())}
      >
        <CalendarIcon size={20} />
      </button>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      {open ? (
        <>
          <div className="picker-backdrop" aria-hidden="true" onClick={() => close(false)} />
          <div
            ref={popRef}
            id={dialogId}
            className="picker-pop calendar"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onKeyDown={onDialogKey}
          >
            <div className="cal-head">
              <button
                type="button"
                className="cal-nav"
                aria-label="Previous month"
                disabled={!canPrev}
                onClick={() => showMonth(addMonthsIso(focused, -1))}
              >
                <ChevronLeftIcon size={20} />
              </button>
              <p id={titleId} className="cal-title" aria-live="polite">
                {monthTitle(year, month)}
              </p>
              <button
                type="button"
                className="cal-nav"
                aria-label="Next month"
                disabled={!canNext}
                onClick={() => showMonth(addMonthsIso(focused, 1))}
              >
                <ChevronRightIcon size={20} />
              </button>
            </div>
            <table role="grid" className="cal-grid" aria-labelledby={titleId} onKeyDown={onGridKey}>
              <thead>
                <tr>
                  {WEEKDAY_HEADERS.map((d) => (
                    <th key={d.long} scope="col" abbr={d.long}>
                      {d.short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthGrid(year, month).map((week, w) => (
                  <tr key={w}>
                    {week.map((day, i) =>
                      day ? (
                        <td key={day} aria-selected={day === value}>
                          <button
                            type="button"
                            className="cal-day"
                            data-day={day}
                            tabIndex={day === focused ? 0 : -1}
                            disabled={!inRange(day)}
                            aria-label={formatDateLong(day)}
                            aria-current={day === today ? 'date' : undefined}
                            aria-pressed={day === value}
                            onClick={() => choose(day)}
                          >
                            {dateParts(day).day}
                          </button>
                        </td>
                      ) : (
                        <td key={`pad-${i}`} aria-hidden="true" />
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="cal-foot">
              <button type="button" className="link" disabled={!inRange(today)} onClick={() => choose(today)}>
                Today
              </button>
              <button type="button" className="link" onClick={() => close(true)}>
                Close
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ time */

export function TimeInput({
  stepMinutes = 15,
  ...props
}: ValueProps & {
  /** Spacing of the suggested times; any typed minute is still accepted. */
  stepMinutes?: number;
}) {
  const { id, name, required, disabled } = props;
  const [value, commit] = useValue(props);
  const [text, setText] = useState(() => formatTimeDisplay(value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | undefined>();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const slots = timeSlots(stepMinutes);
  const optionId = (slot: string) => `${listId}-${slot.replace(':', '')}`;

  useEffect(() => {
    if (document.activeElement !== inputRef.current) setText(formatTimeDisplay(value));
  }, [value]);

  useOutsidePress(open, wrapRef, () => setOpen(false));
  useKeepInView(open, popRef);

  // Keep the highlighted time visible: centred when the list opens, then just in view as it moves.
  const justOpened = useRef(false);
  useEffect(() => {
    if (!open || !active) return;
    const el = document.getElementById(optionId(active));
    el?.scrollIntoView({ block: justOpened.current ? 'center' : 'nearest' });
    justOpened.current = false;
  });

  const openList = () => {
    justOpened.current = true;
    setActive(nearestSlot(slots, value || '09:00'));
    setOpen(true);
  };

  const choose = (slot: string) => {
    commit(slot);
    setText(formatTimeDisplay(slot));
    setOpen(false);
  };

  const onType = (next: string) => {
    setText(next);
    const hhmm = parseTimeInput(next);
    if (hhmm) {
      commit(hhmm);
      setActive(nearestSlot(slots, hhmm));
    } else if (!next.trim() && !required) {
      commit('');
    }
  };

  const onKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    const at = active ? slots.indexOf(active) : -1;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!open) return openList();
        const next = event.key === 'ArrowDown' ? at + 1 : at - 1;
        setActive(slots[(next + slots.length) % slots.length]);
        return;
      }
      case 'Enter':
        if (open && active) {
          event.preventDefault();
          choose(active);
        }
        return;
      case 'Escape':
        if (open) {
          event.preventDefault();
          setOpen(false);
        }
        return;
      case 'Tab':
        setOpen(false);
        return;
    }
  };

  return (
    <div className={`picker${open ? ' is-open' : ''}`} ref={wrapRef}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="none"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active ? optionId(active) : undefined}
        aria-describedby={props['aria-describedby']}
        aria-invalid={props['aria-invalid']}
        autoComplete="off"
        spellCheck={false}
        inputMode="text"
        placeholder="e.g. 9:30 am"
        value={text}
        required={required}
        disabled={disabled}
        onChange={(e) => onType(e.target.value)}
        onBlur={() => setText(formatTimeDisplay(value))}
        onKeyDown={onKey}
      />
      <button
        type="button"
        className="picker-toggle"
        aria-label="Show times"
        aria-expanded={open}
        tabIndex={-1}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
      >
        <ClockIcon size={20} />
      </button>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      {open ? (
        <>
          <div className="picker-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />
          <div ref={popRef} className="picker-pop times">
            <p className="sheet-title" aria-hidden="true">
              Choose a time
            </p>
            <ul id={listId} role="listbox" aria-label="Times" className="time-list">
              {slots.map((slot) => (
                <li
                  key={slot}
                  id={optionId(slot)}
                  role="option"
                  aria-selected={slot === value}
                  className={slot === active ? 'is-active' : undefined}
                  // Keep focus in the input so typing and arrow keys keep working.
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(slot)}
                >
                  {formatTimeDisplay(slot)}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}
