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
import type { CatalogMediaEntry } from '@/data/catalogMedia';
import {
  generatePersonalizedStylingPlan,
  type StylingCatalogOverride,
} from '@/lib/recommendationEngine';
import type {
  PublicApprovedModelDTO,
  PublicEyewearCatalogItem,
  PublicEyewearCatalogPayload,
} from '@/lib/storage/types';
import {
  DEFAULT_STYLING_PREFERENCES,
  type EyewearAttributes,
  type EyewearRecommendation,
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
  publicEyewearMedia: Record<string, CatalogMediaEntry>;
  publicEyewearAttributes: Record<string, EyewearAttributes>;
  approvedModels3dByProductId: Record<string, PublicApprovedModelDTO>;
  publicEyewearItems: PublicEyewearCatalogItem[];
  publicCatalogLoaded: boolean;
}

const PortraitContext = createContext<PortraitContextValue | undefined>(undefined);

export function PortraitProvider({ children }: { children: ReactNode }) {
  const [uploadedPhoto, setPhotoState] = useState<UploadedPhotoState | null>(null);
  const [preferences, setPreferences] = useState<StylingPreferences>(
    DEFAULT_STYLING_PREFERENCES
  );
  const [styleCategory, setStyleCategoryState] = useState<StyleCategory>('all');
  const [publicCatalog, setPublicCatalog] = useState<PublicEyewearCatalogPayload | null>(null);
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

  // Load published eyewear & approved 3D models from the public API.
  // Falls back silently to the built-in static catalogue if unavailable.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/catalog/eyewear', { cache: 'no-store' });
        if (!res.ok) return;
        const payload = (await res.json()) as PublicEyewearCatalogPayload;
        if (!cancelled && Array.isArray(payload?.items)) {
          setPublicCatalog(payload);
        }
      } catch {
        // Keep static fallback silently
      }
    })();
    return () => {
      cancelled = true;
    };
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

  const {
    catalogOverride,
    publicEyewearMedia,
    publicEyewearAttributes,
    approvedModels3dByProductId,
  } = useMemo(() => {
    const mediaMap: Record<string, CatalogMediaEntry> = {};
    const attrsMap: Record<string, EyewearAttributes> = {};
    const modelsMap: Record<string, PublicApprovedModelDTO> = {};

    if (!publicCatalog) {
      return {
        catalogOverride: undefined as StylingCatalogOverride | undefined,
        publicEyewearMedia: mediaMap,
        publicEyewearAttributes: attrsMap,
        approvedModels3dByProductId: modelsMap,
      };
    }

    const eyewearList: EyewearRecommendation[] = [];
    for (const entry of publicCatalog.items) {
      eyewearList.push(entry.product);
      attrsMap[entry.product.id] = entry.attributes;
      if (entry.media) {
        mediaMap[entry.product.id] = {
          src: entry.media.src,
          alt: entry.media.alt,
          objectPosition: entry.media.objectPosition,
          sourceKind: entry.media.sourceKind,
          caption: entry.media.caption,
        };
      }
      if (entry.approvedModel3d) {
        modelsMap[entry.product.id] = entry.approvedModel3d;
      }
    }

    return {
      catalogOverride: {
        eyewear: eyewearList,
        eyewearAttributes: attrsMap,
      } satisfies StylingCatalogOverride,
      publicEyewearMedia: mediaMap,
      publicEyewearAttributes: attrsMap,
      approvedModels3dByProductId: modelsMap,
    };
  }, [publicCatalog]);

  const stylingPlan = useMemo(
    () =>
      generatePersonalizedStylingPlan(
        uploadedPhoto?.analysis ?? null,
        preferences,
        catalogOverride
      ),
    [uploadedPhoto?.analysis, preferences, catalogOverride]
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
        publicEyewearMedia,
        publicEyewearAttributes,
        approvedModels3dByProductId,
        publicEyewearItems: publicCatalog?.items ?? [],
        publicCatalogLoaded: publicCatalog !== null,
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
