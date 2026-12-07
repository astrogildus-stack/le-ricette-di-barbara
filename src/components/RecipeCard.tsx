import React from 'react';
import { Clock, Heart, Star } from 'lucide-react';
import { Recipe } from '../types';
import { formatDuration } from '../utils/measurements';
import { RecipeImage } from './RecipeImage';

interface RecipeCardProps {
  recipe: Recipe;
  onClick: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
  variant?: 'rail' | 'grid';
  isDark?: boolean;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  onClick,
  onToggleFavorite,
  variant = 'grid',
  isDark,
}) => {
  const isRail = variant === 'rail';

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`group card-surface rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg text-left ${
        isRail ? 'w-56 sm:w-60 shrink-0' : 'w-full'
      }`}
    >
      <div className={`relative overflow-hidden bg-[var(--surface-alt)] ${isRail ? 'h-36' : 'h-44'}`}>
        <RecipeImage
          src={recipe.image}
          alt={recipe.title}
          isDark={isDark}
          className="w-full h-full transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-80" />

        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={recipe.isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/35 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/55 transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 transition-transform ${
              recipe.isFavorite ? 'fill-rose-500 text-rose-500 scale-110' : 'text-white'
            }`}
          />
        </button>

        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-black/50 backdrop-blur-md text-white">
            <Clock className="w-3 h-3" />
            {formatDuration(recipe.totalMinutes)}
          </span>
          {recipe.cookHistory.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-600/85 backdrop-blur-md text-white">
              {recipe.cookHistory.length}×
            </span>
          )}
        </div>
      </div>

      <div className="p-3.5">
        <h3 className="font-semibold text-[15px] leading-snug line-clamp-2 text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
          {recipe.title}
        </h3>
        <div className="mt-2 flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>Porzioni: {recipe.servings}</span>
          {recipe.rating && recipe.rating > 0 ? (
            <span className="inline-flex items-center gap-0.5 text-amber-500 font-medium">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {recipe.rating}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
};
