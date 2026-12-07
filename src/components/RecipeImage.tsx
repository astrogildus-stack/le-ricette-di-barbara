import React, { useState } from 'react';

interface RecipeImageProps {
  src?: string;
  alt: string;
  className?: string;
  isDark?: boolean;
}

export const RecipeImage: React.FC<RecipeImageProps> = ({ src, alt, className = '' }) => {
  const [errored, setErrored] = useState(false);
  const fallback = './assets/images/recipe_fallback_dark.webp';

  const displaySrc = !src || errored ? fallback : src;

  return (
    <img
      src={displaySrc}
      alt={alt}
      loading="lazy"
      onError={() => setErrored(true)}
      className={`object-cover ${className}`}
    />
  );
};
