import React from 'react';
import { Star } from 'lucide-react';

/** Nota de 1 a 5 em estrelas. Zero = ainda sem nota. */
export const RatingField: React.FC<{ value: number; onChange: (rating: number) => void }> = ({ value, onChange }) => (
  <fieldset className="space-y-1">
    <legend className="text-xs font-semibold text-foreground">Como está sendo usar?</legend>
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Nota de 1 a 5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} de 5`}
          onClick={() => onChange(n)}
          className="p-1 rounded cursor-pointer"
        >
          <Star className={`w-7 h-7 ${n <= value ? 'fill-warning text-warning' : 'text-muted-foreground'}`} />
        </button>
      ))}
    </div>
  </fieldset>
);
