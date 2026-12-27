'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { generatePersonalizedStylingPlan } from '@/lib/recommendationEngine';
import {
  DEFAULT_STYLING_PREFERENCES,
  type PersonalizedStylingPlan,
  type StyleCategory,
  type StylingPreferences,
  type UploadedPhotoState,
} from '@/types/styling';

const PREFS_STORAGE_KEY = 'mirelle_styling_preferences_v1';
const STYLE_CATEGORY_STORAGE_KEY = 'mirelle_style_category_v1';

interface PortraitContextValue {
  uploadedPhoto: UploadedPhotoState | null;
  setUploadedPhoto: (photo: UploadedPhotoState | null) => void;
  preferences: StylingPreferences;
  updatePreference: <K extends keyof StylingPreferences>(
    key: K,
    value: StylingPreferences[K]
  ) => void;
  resetPreferences: () => void;
  styleCategory: StyleCategory;
  setStyleCategory: (category: StyleCategory) => void;
  stylingPlan: PersonalizedStylingPlan;
}

const PortraitContext = createContext<PortraitContextValue | undefined>(undefined);

export function PortraitProvider({ children }: { children: ReactNode }) {
  const [uploadedPhoto, setPhotoState] = useState<UploadedPhotoState | null>(null);
  const [preferences, setPreferences] = useState<StylingPreferences>(
    DEFAULT_STYLING_PREFERENCES
  );
  const [styleCategory, setStyleCategoryState] = useState<StyleCategory>('all');
  const latestUrlRef = useRef<string | null>(null);
  const latestFrameUrlsRef = useRef<string[]>([]);

  // Hydrate non-sensitive styling preferences after mount to prevent SSR mismatch.
  // Uploaded photographs and facial landmarks remain strictly ephemeral in memory.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StylingPreferences>;
        setPreferences((prev) => ({
          styleDirection: parsed.styleDirection ?? prev.styleDirection,
          hairLength: parsed.hairLength ?? prev.hairLength,
          hairTexture: parsed.hairTexture ?? prev.hairTexture,
          maintenance: parsed.maintenance ?? prev.maintenance,
          desiredAppearance: parsed.desiredAppearance ?? prev.desiredAppearance,
          beardPreference: parsed.beardPreference ?? prev.beardPreference,
        }));
      }
      const savedCategory = window.localStorage.getItem(STYLE_CATEGORY_STORAGE_KEY);
      if (savedCategory === 'men' || savedCategory === 'women' || savedCategory === 'all') {
        setStyleCategoryState(savedCategory);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const persistPreferences = (next: StylingPreferences) => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy errors
    }
  };

  const setStyleCategory = useCallback((next: StyleCategory) => {
    setStyleCategoryState(next);
    try {
      window.localStorage.setItem(STYLE_CATEGORY_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, []);

  const updatePreference = useCallback(
    <K extends keyof StylingPreferences>(key: K, value: StylingPreferences[K]) => {
      setPreferences((prev) => {
        const next = { ...prev, [key]: value };
        persistPreferences(next);
        return next;
      });
    },
    []
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_STYLING_PREFERENCES);
    persistPreferences(DEFAULT_STYLING_PREFERENCES);
  }, []);

  // Revoke previous object URL when replaced or cleared so memory stays clean
  const setUploadedPhoto = useCallback((nextPhoto: UploadedPhotoState | null) => {
    setPhotoState((prev) => {
      if (prev?.previewUrl && prev.previewUrl !== nextPhoto?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
        prev.analysisFrameUrls?.forEach((url) => URL.revokeObjectURL(url));
      }
      latestUrlRef.current = nextPhoto?.previewUrl ?? null;
      latestFrameUrlsRef.current = nextPhoto?.analysisFrameUrls ?? [];
      return nextPhoto;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (latestUrlRef.current) {
        URL.revokeObjectURL(latestUrlRef.current);
      }
      latestFrameUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const stylingPlan = useMemo(
    () => generatePersonalizedStylingPlan(uploadedPhoto?.analysis ?? null, preferences),
    [uploadedPhoto?.analysis, preferences]
  );

  return (
    <PortraitContext.Provider
      value={{
        uploadedPhoto,
        setUploadedPhoto,
        preferences,
        updatePreference,
        resetPreferences,
        styleCategory,
        setStyleCategory,
        stylingPlan,
      }}
    >
      {children}
    </PortraitContext.Provider>
  );
}

export function usePortrait() {
  const ctx = useContext(PortraitContext);
  if (!ctx) {
    throw new Error('usePortrait must be used within a PortraitProvider');
  }
  return ctx;
}
