import React, { useState } from 'react';
import { Car } from 'lucide-react';
import { CAR_IMAGE_MAP, ImageKey } from '../types/autochronicle';

interface CarImageProps {
  imageKey: ImageKey;
  alt: string;
  className?: string;
}

export const CarImage: React.FC<CarImageProps> = ({ imageKey, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const src = CAR_IMAGE_MAP[imageKey] || CAR_IMAGE_MAP.executive;

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#121A29] via-[#0E1420] to-[#080C14] text-slate-400 ${className}`}
      >
        <Car className="w-8 h-8 text-[#D4AF37]/70 mb-2" />
        <span className="text-xs text-slate-400 px-3 text-center">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
