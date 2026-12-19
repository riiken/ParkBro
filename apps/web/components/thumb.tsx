'use client';

import { useState } from 'react';
import { BoltIcon, CarIcon } from './icons';

/**
 * A listing's cover photo, or a plain tile with the asset type's icon when there is none (or it stops loading,
 * e.g. after the listing was unpublished). Decorative: the card's text names the listing.
 */
export function Thumb({
  photo,
  type = 'PARKING',
  className = '',
}: {
  photo: { url: string; width: number; height: number } | null;
  type?: 'PARKING' | 'EV_CHARGING';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (photo && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos come from the API's media route (D-098)
      <img
        src={photo.url}
        alt=""
        width={photo.width}
        height={photo.height}
        loading="lazy"
        decoding="async"
        className={`thumb ${className}`}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      className={`thumb thumb-empty ${type === 'EV_CHARGING' ? 'is-ev' : ''} ${className}`}
      aria-hidden="true"
    >
      {type === 'EV_CHARGING' ? <BoltIcon size={26} /> : <CarIcon size={26} />}
    </span>
  );
}
