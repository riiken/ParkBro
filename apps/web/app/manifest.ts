import type { MetadataRoute } from 'next';

// PWA manifest (D-020). Name is the working name until the brand decision (UX-2).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ParkBro',
    short_name: 'ParkBro',
    description: 'Private parking and EV charging near you.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f3ec',
    theme_color: '#1b1a17',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
