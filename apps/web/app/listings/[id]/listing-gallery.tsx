'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BoltIcon,
  CarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImagesIcon,
  XIcon,
} from '../../../components/icons';
import { trapTab } from '../../../components/popover';

export interface GalleryPhoto {
  url: string;
  kind: string;
  width: number;
  height: number;
}

const CAPTION: Record<string, string> = { SLOT: 'The space', CHARGER: 'The charger' };
/** Photos laid out in the desktop mosaic; the rest open in the viewer. */
const MOSAIC = 5;

/**
 * Listing photos (D-182): a swipeable strip on phones, a mosaic on wider screens, and a full-screen viewer for
 * every photo. Entrance photos never reach this page (the API keeps them for confirmed bookings). Plain <img>:
 * next/image emits an inline style the nonce CSP blocks (D-098).
 */
export function ListingGallery({
  photos,
  title,
  type,
}: {
  photos: GalleryPhoto[];
  title: string;
  type: 'PARKING' | 'EV_CHARGING';
}) {
  const [open, setOpen] = useState<number | null>(null);
  const n = photos.length;

  if (n === 0) {
    return (
      <div className={`gallery-empty ${type === 'EV_CHARGING' ? 'is-ev' : ''}`}>
        <span className="gallery-empty-icon" aria-hidden="true">
          {type === 'EV_CHARGING' ? <BoltIcon size={26} /> : <CarIcon size={26} />}
        </span>
        <p>
          <strong>No photos yet</strong>
          <span className="small muted">The host hasn&apos;t added photos of this space.</span>
        </p>
      </div>
    );
  }

  return (
    <div className="gallery">
      <ul
        className={`gallery-grid count-${Math.min(n, MOSAIC)}`}
        aria-label={`${n} photo${n === 1 ? '' : 's'}`}
      >
        {photos.map((photo, i) => (
          <li key={photo.url} className={i >= MOSAIC ? 'gallery-item extra' : 'gallery-item'}>
            <Photo photo={photo} alt={i === 0 ? `Photo of ${title}` : ''} eager={i === 0} type={type} />
            {/* A sibling, not a wrapper: the image keeps its own name for screen readers. */}
            <button
              type="button"
              className="gallery-open"
              aria-label={`Open photo ${i + 1} of ${n}${CAPTION[photo.kind] ? `: ${CAPTION[photo.kind]}` : ''}`}
              onClick={() => setOpen(i)}
            />
          </li>
        ))}
      </ul>
      {n > 1 ? (
        <button type="button" className="gallery-all" onClick={() => setOpen(0)}>
          <ImagesIcon size={18} /> {`Show all ${n} photos`}
        </button>
      ) : null}
      {open !== null ? (
        <PhotoViewer photos={photos} title={title} type={type} start={open} onClose={() => setOpen(null)} />
      ) : null}
    </div>
  );
}

function Photo({
  photo,
  alt,
  eager = false,
  type,
}: {
  photo: GalleryPhoto;
  alt: string;
  eager?: boolean;
  type: 'PARKING' | 'EV_CHARGING';
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="gallery-fallback" role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        {type === 'EV_CHARGING' ? <BoltIcon size={28} /> : <CarIcon size={28} />}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- photos come from the API's media route (D-098)
    <img
      src={photo.url}
      alt={alt}
      width={photo.width}
      height={photo.height}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

/** Full-screen photo viewer: a modal dialog with previous/next, arrow keys, Escape, and focus kept inside. */
function PhotoViewer({
  photos,
  title,
  type,
  start,
  onClose,
}: {
  photos: GalleryPhoto[];
  title: string;
  type: 'PARKING' | 'EV_CHARGING';
  start: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const n = photos.length;
  const photo = photos[index] ?? photos[0];
  const go = (step: number) => setIndex((i) => (i + step + n) % n);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.body.classList.add('dialog-open');
    return () => {
      document.body.classList.remove('dialog-open');
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  if (!photo) return null;
  const caption = CAPTION[photo.kind];
  return createPortal(
    <div
      ref={ref}
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Photos of ${title}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        } else if (event.key === 'ArrowLeft' && n > 1) go(-1);
        else if (event.key === 'ArrowRight' && n > 1) go(1);
        trapTab(event, ref.current);
      }}
    >
      <div className="viewer-bar">
        <p className="viewer-count" aria-live="polite">
          {index + 1} of {n}
          {caption ? <span> · {caption}</span> : null}
        </p>
        <button
          ref={closeRef}
          type="button"
          className="viewer-button"
          aria-label="Close photos"
          onClick={onClose}
        >
          <XIcon size={22} />
        </button>
      </div>
      <div className="viewer-stage">
        <Photo
          key={photo.url}
          photo={photo}
          alt={`${title}, photo ${index + 1} of ${n}${caption ? `: ${caption.toLowerCase()}` : ''}`}
          eager
          type={type}
        />
      </div>
      {n > 1 ? (
        <div className="viewer-nav">
          <button type="button" className="viewer-button" aria-label="Previous photo" onClick={() => go(-1)}>
            <ChevronLeftIcon size={24} />
          </button>
          <button type="button" className="viewer-button" aria-label="Next photo" onClick={() => go(1)}>
            <ChevronRightIcon size={24} />
          </button>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
