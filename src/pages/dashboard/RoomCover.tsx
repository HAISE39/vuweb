import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';

/**
 * Cover gambar room. Kalau foto room belum/tidak tersedia, pakai artwork
 * placeholder yang konsisten (`/room-placeholder.png`) — gampang diganti
 * cukup dengan menimpa file tersebut.
 */
export function RoomCover({
  image,
  alt,
  className = '',
  iconSize = 30,
  onError,
}: {
  image?: string | null;
  alt: string;
  className?: string;
  iconSize?: number;
  onError?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const [placeholderFailed, setPlaceholderFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  const src = image && !failed ? image : placeholderFailed ? null : '/room-placeholder.png';

  if (!src) {
    return (
      <span
        className={`flex items-center justify-center ${className}`}
        style={{ background: 'linear-gradient(150deg, rgb(176 108 255 / 0.3), rgb(21 16 32) 70%)' }}
        aria-label={alt}
        role="img"
      >
        <Radio size={iconSize} className="text-accent" />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`object-cover ${className}`}
      loading="lazy"
      draggable={false}
      onError={() => {
        if (image && !failed) {
          setFailed(true);
          onError?.();
        } else {
          setPlaceholderFailed(true);
        }
      }}
    />
  );
}
