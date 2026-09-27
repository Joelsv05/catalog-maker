import React, { useState } from 'react';

interface ImageWithFallbackProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt = 'Product image',
  className = '',
  fallbackSrc = 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=80',
  ...props
}) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  const isPlaceholder = 
       !src || 
       src.includes('placehold.co') || 
       src.includes('image-placeholder');

const finalSrc = error || isPlaceholder ? fallbackSrc : src;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Skeleton placeholder while loading */}
      {!loaded && !error && (
        <div className="absolute inset-0 bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200 animate-pulse" />
      )}
      <img
        src={finalSrc}
        srcSet={!error && src?.includes('images.unsplash.com') ? [320, 640, 960].map(w => `${src.replace(/([?&])w=\d+/, '$1w=' + w)} ${w}w`).join(', ') : undefined}
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 400px"
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!error) {
            setError(true);
            setLoaded(true);
          }
        }}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          loaded || error || !src ? 'opacity-100' : 'opacity-0'
        }`}
        {...props}
      />
    </div>
  );
};
