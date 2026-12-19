'use client';

import { useEffect, useState } from 'react';

/**
 * Phones and tablets: the price and a jump to the booking box, pinned above the tab bar (D-182). It steps aside
 * while the booking box itself is on screen, so it never covers the form.
 */
export function BookBar({ from, amount, per }: { from: boolean; amount: string; per: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const target = document.getElementById('book');
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setHidden(entry?.isIntersecting ?? false), {
      rootMargin: '0px 0px -20% 0px',
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={hidden ? 'book-bar is-hidden' : 'book-bar'} aria-hidden={hidden || undefined}>
      <p>
        {from ? <span className="small muted">From</span> : null}
        <strong>{amount}</strong> <span className="muted">{per}</span>
      </p>
      <a className="button" href="#book" tabIndex={hidden ? -1 : undefined}>
        Choose a time
      </a>
    </div>
  );
}
