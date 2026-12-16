import { useEffect, useState } from 'react';

const ARCHITECTURAL_FALLBACK_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" fill="none">
      <rect width="800" height="500" fill="#EFEDE7"/>
      <rect x="140" y="130" width="520" height="260" fill="#E4E1D8" stroke="#D4D4D8" stroke-width="2"/>
      <rect x="200" y="180" width="90" height="120" fill="#F7F6F3" stroke="#C7C5BD" stroke-width="2"/>
      <rect x="355" y="180" width="90" height="120" fill="#F7F6F3" stroke="#C7C5BD" stroke-width="2"/>
      <rect x="510" y="180" width="90" height="120" fill="#F7F6F3" stroke="#C7C5BD" stroke-width="2"/>
      <path d="M110 130L400 70L690 130" stroke="#1F4E3D" stroke-width="3" fill="none"/>
      <line x1="80" y1="390" x2="720" y2="390" stroke="#18181B" stroke-width="2"/>
    </svg>`
  );

export default function HotelImage({ src, alt, className = '', style }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <img
      src={failed || !src ? ARCHITECTURAL_FALLBACK_SVG : src}
      alt={alt}
      className={className}
      style={style}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
