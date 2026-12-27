'use client';

import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { StyleCategoryFilter } from '@/components/StyleCategoryFilter';
import {
  DEFAULT_STYLING_PREFERENCES,
  type BeardPreference,
  type DesiredAppearancePreference,
  type HairLengthPreference,
  type HairTexturePreference,
  type MaintenancePreference,
  type StyleCategory,
  type StylingPreferences,
} from '@/types/styling';

type VisibleGroup =
  | 'styleDirection'
  | 'hairLength'
  | 'hairTexture'
  | 'maintenance'
  | 'desiredAppearance'
  | 'beardPreference';

interface StylingPreferencesBarProps {
  preferences: StylingPreferences;
  onChange: <K extends keyof StylingPreferences>(key: K, value: StylingPreferences[K]) => void;
  onReset: () => void;
  styleCategory?: StyleCategory;
  onStyleCategoryChange?: (category: StyleCategory) => void;
  groups?: VisibleGroup[];
  heading?: string;
  compact?: boolean;
}

const LENGTH_OPTIONS: Array<{ value: HairLengthPreference; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'short', label: 'Short' },
  { value: 'medium', label: 'Medium' },
  { value: 'long', label: 'Long' },
];

const TEXTURE_OPTIONS: Array<{ value: HairTexturePreference; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'straight', label: 'Straight' },
  { value: 'wavy', label: 'Wavy' },
  { value: 'curly', label: 'Curly' },
  { value: 'coily', label: 'Coily' },
];

const MAINTENANCE_OPTIONS: Array<{ value: MaintenancePreference; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'low', label: 'Low' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
];

const GOAL_OPTIONS: Array<{ value: DesiredAppearancePreference; label: string }> = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'elongate', label: 'Elongate' },
  { value: 'soften', label: 'Soften' },
  { value: 'sharpen', label: 'Sharpen' },
  { value: 'widen', label: 'Add width' },
];

const BEARD_OPTIONS: Array<{ value: BeardPreference; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'clean', label: 'Clean-shaven' },
  { value: 'stubble', label: 'Stubble' },
  { value: 'short', label: 'Short beard' },
  { value: 'full', label: 'Full beard' },
];

function PillGroup<T extends string>({
  label,
  value,
  options,
  onSelect,
  note,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onSelect: (v: T) => void;
  note?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(opt.value)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] ${
                active
                  ? 'bg-[var(--text)] text-[var(--background)]'
                  : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-strong)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {note && <p className="text-[11.5px] leading-snug text-[var(--text-muted)]">{note}</p>}
    </div>
  );
}

export function StylingPreferencesBar({
  preferences,
  onChange,
  onReset,
  styleCategory = 'all',
  onStyleCategoryChange,
  groups = [
    'styleDirection',
    'hairLength',
    'hairTexture',
    'maintenance',
    'desiredAppearance',
    'beardPreference',
  ],
  heading = 'Refine by personal preferences',
  compact = false,
}: StylingPreferencesBarProps) {
  const hasCustom =
    styleCategory !== 'all' ||
    preferences.hairLength !== DEFAULT_STYLING_PREFERENCES.hairLength ||
    preferences.hairTexture !== DEFAULT_STYLING_PREFERENCES.hairTexture ||
    preferences.maintenance !== DEFAULT_STYLING_PREFERENCES.maintenance ||
    preferences.desiredAppearance !== DEFAULT_STYLING_PREFERENCES.desiredAppearance ||
    preferences.beardPreference !== DEFAULT_STYLING_PREFERENCES.beardPreference;

  const handleReset = () => {
    onStyleCategoryChange?.('all');
    onReset();
  };

  return (
    <section
      aria-label="Personal styling preferences"
      className={`rounded-[24px] bg-[var(--surface)] ${compact ? 'p-5 sm:p-6 space-y-4' : 'p-6 sm:p-8 space-y-6'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="w-4 h-4 text-[var(--accent-deep)]" strokeWidth={1.8} />
          <h3 className={`font-serif text-[var(--text)] leading-none ${compact ? 'text-[22px]' : 'text-[26px]'}`}>
            {heading}
          </h3>
        </div>

        {hasCustom && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--background)] text-[12px] font-medium text-[var(--accent-deep)] hover:text-[var(--text)] hover:bg-[var(--surface-strong)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset preferences
          </button>
        )}
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          groups.length >= 4 ? 'lg:grid-cols-3' : groups.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
        } gap-5`}
      >
        {groups.includes('styleDirection') && onStyleCategoryChange && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
              Style category
            </p>
            <StyleCategoryFilter
              value={styleCategory}
              onChange={onStyleCategoryChange}
              ariaLabel="Style category filter"
              compact
            />
            <p className="text-[11.5px] leading-snug text-[var(--text-muted)]">
              Optional filter — never inferred from your photo.
            </p>
          </div>
        )}
        {groups.includes('hairLength') && (
          <PillGroup
            label="Preferred hair length"
            value={preferences.hairLength}
            options={LENGTH_OPTIONS}
            onSelect={(v) => onChange('hairLength', v)}
          />
        )}
        {groups.includes('hairTexture') && (
          <PillGroup
            label="Hair texture"
            value={preferences.hairTexture}
            options={TEXTURE_OPTIONS}
            onSelect={(v) => onChange('hairTexture', v)}
          />
        )}
        {groups.includes('maintenance') && (
          <PillGroup
            label="Maintenance level"
            value={preferences.maintenance}
            options={MAINTENANCE_OPTIONS}
            onSelect={(v) => onChange('maintenance', v)}
          />
        )}
        {groups.includes('desiredAppearance') && (
          <PillGroup
            label="Desired appearance"
            value={preferences.desiredAppearance}
            options={GOAL_OPTIONS}
            onSelect={(v) => onChange('desiredAppearance', v)}
          />
        )}
        {groups.includes('beardPreference') && (
          <PillGroup
            label="Beard preference"
            value={preferences.beardPreference}
            options={BEARD_OPTIONS}
            onSelect={(v) => onChange('beardPreference', v)}
          />
        )}
      </div>
    </section>
  );
}
