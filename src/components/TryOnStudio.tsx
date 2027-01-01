'use client';

import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BeforeAfterComparison } from '@/components/BeforeAfterComparison';
import { CatalogPhoto } from '@/components/CatalogPhoto';
import { Disclosure } from '@/components/Disclosure';
import { FrameSilhouette } from '@/components/FaceShapeDiagram';
import { CaliperRule, ContourProfileMark, ViewportBrackets } from '@/components/FacialGeometryArtwork';
import { ImageValidationAlert } from '@/components/ImageValidationAlert';
import { BeardMiniVisual, HairstyleSilhouetteVisual } from '@/components/InteractiveVisuals';
import { LiveEyewearTryOn } from '@/components/LiveEyewearTryOn';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { StyleCategoryFilter } from '@/components/StyleCategoryFilter';
import { usePortrait } from '@/context/PortraitContext';
import { BEARD_MEDIA, EYEWEAR_MEDIA, HAIRSTYLE_MEDIA } from '@/data/catalogMedia';
import { validatePublicApprovedModel } from '@/lib/three/eyewearModelUtils';
import { FACE_SHAPE_MAP } from '@/data/faceShapes';
import {
  createInvalidDimensionsError,
  isImageDecodableSize,
  type ImageValidationError,
} from '@/lib/imageValidation';
import {
  BEARD_DENSITY_OPTIONS,
  FRAME_FINISH_OPTIONS,
  FRAME_WIDTH_OPTIONS,
  FRINGE_OPTIONS,
  HAIR_TEXTURE_OPTIONS,
  NECKLINE_OPTIONS,
  PARTING_OPTIONS,
  TRYON_PRESETS_BY_CATEGORY,
  findTryOnPreset,
} from '@/data/tryOnPresets';
import {
  matchesStyleCategory,
  type TryOnBeardDensityModifier,
  type TryOnCategory,
  type TryOnErrorResponse,
  type TryOnFrameFinishModifier,
  type TryOnFrameWidthModifier,
  type TryOnFramingHints,
  type TryOnFringeModifier,
  type TryOnHairTextureModifier,
  type TryOnModifiers,
  type TryOnNecklineModifier,
  type TryOnPartingModifier,
  type TryOnPreset,
  type TryOnProviderStatus,
  type TryOnSuccessResponse,
} from '@/types/styling';

interface TryOnStudioProps {
  initialCategory?: TryOnCategory;
  initialStyleId?: string;
}

interface SessionPreview {
  id: string;
  category: TryOnCategory;
  styleId: string;
  styleName: string;
  imageDataUrl: string;
  mimeType: string;
  provider: string;
  model: string;
  processingMs: number;
  notice: string;
  createdAt: number;
}

const ACCEPTED_MIME_SET = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

function CleanShavenMark({ active }: { active?: boolean }) {
  return (
    <div
      className={`w-[58px] h-[58px] rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
        active ? 'bg-[var(--background)]/12' : 'bg-[var(--background)]'
      }`}
    >
      <svg
        viewBox="0 0 48 48"
        className="w-9 h-9"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M14 17c0-6.2 4.5-10 10-10s10 3.8 10 10v8c0 6.8-4.5 13.5-10 15.2C18.5 38.5 14 31.8 14 25v-8z"
          stroke={active ? 'var(--accent)' : 'var(--text)'}
          strokeWidth="1.4"
        />
        <path
          d="M19 30.5c1.5 2 3.2 3 5 3s3.5-1 5-3"
          stroke={active ? 'var(--accent)' : 'var(--accent-deep)'}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

async function readLocalImageMeta(file: File): Promise<{
  previewUrl: string;
  width: number;
  height: number;
}> {
  const previewUrl = URL.createObjectURL(file);
  try {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error('Could not decode this image file.'));
      img.src = previewUrl;
    });
    return { previewUrl, ...dims };
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}

async function encodePortraitForRequest(
  sourceUrl: string,
  preferredMime: string
): Promise<{ base64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const response = await fetch(sourceUrl);
  const blob = await response.blob();
  const mime = ACCEPTED_MIME_SET.has(blob.type)
    ? (blob.type as 'image/jpeg' | 'image/png' | 'image/webp')
    : ACCEPTED_MIME_SET.has(preferredMime)
      ? (preferredMime as 'image/jpeg' | 'image/png' | 'image/webp')
      : 'image/jpeg';

  // Resize only if huge (> 1600px longest side) so transmission stays fast and under payload limits
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to read the selected portrait for preview generation.'));
    el.src = sourceUrl;
  });

  const maxSide = 1600;
  const needsResize =
    Math.max(img.naturalWidth, img.naturalHeight) > maxSide || blob.size > 5 * 1024 * 1024;

  if (!needsResize && ACCEPTED_MIME_SET.has(blob.type)) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to encode portrait image.'));
      reader.readAsDataURL(blob);
    });
    const base64 = dataUrl.split(',')[1] ?? '';
    return { base64, mimeType: mime };
  }

  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable for preparing portrait.');
  ctx.drawImage(img, 0, 0, w, h);

  const outputMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    mime === 'image/png' && blob.size <= 4 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(outputMime, 0.9);
  const base64 = dataUrl.split(',')[1] ?? '';
  return { base64, mimeType: outputMime };
}

export function TryOnStudio({
  initialCategory = 'hairstyle',
  initialStyleId,
}: TryOnStudioProps) {
  const {
    uploadedPhoto,
    setUploadedPhoto,
    stylingPlan,
    styleCategory,
    setStyleCategory,
    publicEyewearItems,
    publicEyewearMedia,
    approvedModels3dByProductId,
    publicCatalogLoaded,
  } = usePortrait();
  const analysisShape = uploadedPhoto?.analysis?.primaryShape ?? null;
  const hasRealAnalysis = Boolean(analysisShape);

  const [category, setCategory] = useState<TryOnCategory>(initialCategory);
  const [eyewearMode, setEyewearMode] = useState<'live-3d' | '2d'>('2d');
  const [liveEyewearCleared, setLiveEyewearCleared] = useState(false);

  const resolveDefaultStyleId = useCallback(
    (cat: TryOnCategory, requested?: string) => {
      if (requested) {
        if (cat === 'eyewear' && publicEyewearItems.length > 0) {
          const dynamicMatch = publicEyewearItems.find(
            (entry) => entry.product.id === requested || entry.slug === requested
          );
          if (dynamicMatch) return dynamicMatch.product.id;
        }
        if (findTryOnPreset(cat, requested)) return requested;
        if (cat === 'eyewear' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requested)) {
          return requested;
        }
      }
      if (cat === 'hairstyle') {
        return stylingPlan.hairstyles[0]?.item.id ?? TRYON_PRESETS_BY_CATEGORY.hairstyle[0].id;
      }
      if (cat === 'eyewear') {
        return (
          stylingPlan.eyewear[0]?.item.id ??
          publicEyewearItems[0]?.product.id ??
          TRYON_PRESETS_BY_CATEGORY.eyewear[0].id
        );
      }
      return stylingPlan.beards[0]?.item.id ?? TRYON_PRESETS_BY_CATEGORY.beard[0].id;
    },
    [publicEyewearItems, stylingPlan.hairstyles, stylingPlan.eyewear, stylingPlan.beards]
  );

  const [selectedStyleId, setSelectedStyleId] = useState<string>(() =>
    resolveDefaultStyleId(initialCategory, initialStyleId)
  );

  // Sync when navigating from a Phase 2 recommendation link
  useEffect(() => {
    setCategory(initialCategory);
    setSelectedStyleId(resolveDefaultStyleId(initialCategory, initialStyleId));
    setLiveEyewearCleared(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCategory, initialStyleId]);

  // Modifier controls per category
  const [fringe, setFringe] = useState<TryOnFringeModifier>('default');
  const [parting, setParting] = useState<TryOnPartingModifier>('default');
  const [hairTexture, setHairTexture] = useState<TryOnHairTextureModifier>('match-photo');
  const [beardDensity, setBeardDensity] = useState<TryOnBeardDensityModifier>('natural');
  const [neckline, setNeckline] = useState<TryOnNecklineModifier>('soft');
  const [frameWidth, setFrameWidth] = useState<TryOnFrameWidthModifier>('balanced');
  const [frameFinish, setFrameFinish] = useState<TryOnFrameFinishModifier>('espresso-acetate');

  // Privacy consent (explicit opt-in required per external processing session)
  const [consentChecked, setConsentChecked] = useState(false);

  // Server provider readiness status (fetched from /api/tryon GET)
  const [providerStatus, setProviderStatus] = useState<TryOnProviderStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Upload & generation states
  const [uploadError, setUploadError] = useState<ImageValidationError | null>(null);
  const [generating, setGenerating] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [genError, setGenError] = useState<{
    message: string;
    code?: string;
    retryable?: boolean;
  } | null>(null);

  const [previews, setPreviews] = useState<SessionPreview[]>([]);
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/tryon', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: TryOnProviderStatus) => {
        if (active) setProviderStatus(data);
      })
      .catch(() => {
        if (active) {
          setProviderStatus({
            configured: false,
            provider: 'Unavailable',
            model: '—',
            maxBytes: MAX_UPLOAD_BYTES,
            acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
            retentionPolicy: 'Mirelle stores zero uploaded images.',
            estimatedCostUsd: '—',
            reason: 'Could not reach /api/tryon status endpoint.',
          });
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!generating) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [generating]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const eyewearPresets = useMemo<TryOnPreset[]>(() => {
    if (publicEyewearItems.length === 0) {
      return TRYON_PRESETS_BY_CATEGORY.eyewear;
    }
    const staticById = new Map(
      TRYON_PRESETS_BY_CATEGORY.eyewear.map((preset) => [preset.id, preset])
    );
    return publicEyewearItems.map((entry) => {
      const staticPreset = staticById.get(entry.product.id);
      return {
        id: entry.product.id,
        category: 'eyewear',
        name: entry.product.name,
        shortLabel: staticPreset?.shortLabel ?? entry.product.name,
        description:
          entry.product.summary ?? entry.description ?? staticPreset?.description ?? '',
        styleCategories: entry.product.styleCategories,
        linkedToCatalog: true,
        metaLabel: entry.product.shape.replace(/-/g, ' '),
        promptDirective: staticPreset?.promptDirective ?? '',
        categoryGuardrail: staticPreset?.categoryGuardrail ?? '',
      };
    });
  }, [publicEyewearItems]);

  // Rank presets directly using Phase 2 recommendation engine output
  const rankedPresets = useMemo(() => {
    const base =
      category === 'eyewear' ? eyewearPresets : TRYON_PRESETS_BY_CATEGORY[category];
    const scoreMap = new Map<
      string,
      { score: number; matchTier: string; rank: number; whyItSuits: string }
    >();

    if (category === 'hairstyle') {
      stylingPlan.hairstyles.forEach((entry) => {
        scoreMap.set(entry.item.id, {
          score: entry.compatibilityScore,
          matchTier: entry.matchTier,
          rank: entry.rank,
          whyItSuits: entry.whyItSuits,
        });
      });
    } else if (category === 'eyewear') {
      stylingPlan.eyewear.forEach((entry) => {
        scoreMap.set(entry.item.id, {
          score: entry.compatibilityScore,
          matchTier: entry.matchTier,
          rank: entry.rank,
          whyItSuits: entry.whyItSuits,
        });
      });
    } else {
      stylingPlan.beards.forEach((entry) => {
        scoreMap.set(entry.item.id, {
          score: entry.compatibilityScore,
          matchTier: entry.matchTier,
          rank: entry.rank,
          whyItSuits: entry.whyItSuits,
        });
      });
    }

    return [...base]
      .filter((preset) => matchesStyleCategory(preset.styleCategories, styleCategory))
      .map((preset) => ({
        preset,
        rec: scoreMap.get(preset.id) ?? null,
      }))
      .sort((a, b) => {
        // Keep clean-shaven cleanly at the end unless no real analysis yet
        if (!a.rec && !b.rec) return 0;
        if (!a.rec) return 1;
        if (!b.rec) return -1;
        return a.rec.rank - b.rec.rank;
      });
  }, [
    category,
    eyewearPresets,
    styleCategory,
    stylingPlan.hairstyles,
    stylingPlan.eyewear,
    stylingPlan.beards,
  ]);

  const activePreset: TryOnPreset = useMemo(() => {
    const inFiltered = rankedPresets.find((entry) => entry.preset.id === selectedStyleId)?.preset;
    return (
      inFiltered ??
      rankedPresets[0]?.preset ??
      (category === 'eyewear'
        ? eyewearPresets.find((preset) => preset.id === selectedStyleId)
        : undefined) ??
      findTryOnPreset(category, selectedStyleId) ??
      eyewearPresets[0] ??
      TRYON_PRESETS_BY_CATEGORY[category][0]
    );
  }, [rankedPresets, selectedStyleId, category, eyewearPresets]);

  useEffect(() => {
    if (rankedPresets.length > 0 && !rankedPresets.some((entry) => entry.preset.id === selectedStyleId)) {
      const slugMatch =
        category === 'eyewear'
          ? publicEyewearItems.find((entry) => entry.slug === selectedStyleId)?.product.id
          : undefined;
      if (slugMatch && rankedPresets.some((entry) => entry.preset.id === slugMatch)) {
        setSelectedStyleId(slugMatch);
      } else {
        setSelectedStyleId(rankedPresets[0].preset.id);
      }
    }
  }, [rankedPresets, selectedStyleId, category, publicEyewearItems]);

  const activeApprovedModel =
    category === 'eyewear'
      ? (approvedModels3dByProductId[activePreset.id] ?? null)
      : null;

  const hasValidApprovedModel = useMemo(
    () => Boolean(validatePublicApprovedModel(activeApprovedModel)),
    [activeApprovedModel]
  );

  const has2DPreset =
    category !== 'eyewear' || Boolean(findTryOnPreset('eyewear', activePreset.id));

  // Default eyewear mode when switching products or after the public catalogue loads:
  // Approved GLB -> Live 3D Try-On; no approved GLB -> 2D Portrait Preview.
  // Manual switches stay active until the user selects a different product.
  const lastModeSyncKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (category !== 'eyewear') {
      lastModeSyncKeyRef.current = null;
      return;
    }
    const syncKey = `${activePreset.id}:${publicCatalogLoaded ? 'loaded' : 'pending'}`;
    if (lastModeSyncKeyRef.current === syncKey) return;
    lastModeSyncKeyRef.current = syncKey;
    setEyewearMode(hasValidApprovedModel ? 'live-3d' : '2d');
    setLiveEyewearCleared(false);
  }, [category, activePreset.id, publicCatalogLoaded, hasValidApprovedModel]);

  const activePreview =
    previews.find((p) => p.id === activePreviewId) ?? previews[0] ?? null;

  const activeRecMeta = useMemo(() => {
    return rankedPresets.find((entry) => entry.preset.id === activePreset.id)?.rec ?? null;
  }, [rankedPresets, activePreset.id]);

  const isLive3DMode = category === 'eyewear' && eyewearMode === 'live-3d';

  const handleCategoryChange = (next: TryOnCategory) => {
    setCategory(next);
    setGenError(null);
    setLiveEyewearCleared(false);
    const nextDefault =
      next === 'hairstyle'
        ? stylingPlan.hairstyles[0]?.item.id
        : next === 'eyewear'
          ? stylingPlan.eyewear[0]?.item.id ?? publicEyewearItems[0]?.product.id
          : stylingPlan.beards[0]?.item.id;
    setSelectedStyleId(nextDefault ?? TRYON_PRESETS_BY_CATEGORY[next][0].id);
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);
    setGenError(null);

    if (!ACCEPTED_MIME_SET.has(file.type)) {
      setUploadError({
        kind: 'format',
        title: 'Unsupported file format',
        message: 'Please choose a JPEG, PNG, or WebP portrait image.',
        allowChooseAnother: true,
      });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError({
        kind: 'size',
        title: 'Image file is too large',
        message: 'Portrait exceeds 8 MB. Please select a smaller file.',
        allowChooseAnother: true,
      });
      return;
    }

    try {
      const meta = await readLocalImageMeta(file);
      if (!isImageDecodableSize(meta.width, meta.height)) {
        URL.revokeObjectURL(meta.previewUrl);
        setUploadError(createInvalidDimensionsError(meta.width, meta.height));
        return;
      }
      setUploadedPhoto({
        previewUrl: meta.previewUrl,
        fileName: file.name,
        width: meta.width,
        height: meta.height,
        sizeBytes: file.size,
        source: 'upload',
        mimeType: file.type,
        analysis: null,
      });
      setPreviews([]);
      setActivePreviewId(null);
    } catch (err) {
      setUploadError({
        kind: 'decode',
        title: 'Could not open image',
        message:
          err instanceof Error ? err.message : 'Unable to read this image file.',
        allowChooseAnother: true,
      });
    }
  };

  const handleClearPhoto = () => {
    abortRef.current?.abort();
    setUploadedPhoto(null);
    setPreviews([]);
    setActivePreviewId(null);
    setGenError(null);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
    setGenerating(false);
    setGenError({
      message: 'Preview generation cancelled. Your portrait was not stored.',
      retryable: true,
    });
  };

  const handleGenerate = async () => {
    if (!uploadedPhoto) {
      setGenError({ message: 'Upload or analyze a front-facing portrait first.' });
      return;
    }
    if (!consentChecked) {
      setGenError({
        message: 'Confirm one-time processing consent before sending this portrait.',
      });
      return;
    }
    if (providerStatus && !providerStatus.configured) {
      setGenError({
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          providerStatus.reason ??
          'Server image-editing credentials are not configured. No preview can be generated.',
        retryable: false,
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setGenerating(true);
    setGenError(null);

    try {
      const encoded = await encodePortraitForRequest(
        uploadedPhoto.previewUrl,
        uploadedPhoto.mimeType
      );

      const modifiers: TryOnModifiers =
        category === 'hairstyle'
          ? { fringe, parting, hairTexture }
          : category === 'beard'
            ? { beardDensity, neckline }
            : { frameWidth, frameFinish };

      const framingHints: TryOnFramingHints | undefined = uploadedPhoto.analysis
        ? {
            ...(uploadedPhoto.analysis.primaryShape
              ? { faceShape: uploadedPhoto.analysis.primaryShape }
              : {}),
            faceHeightToWidthRatio:
              uploadedPhoto.analysis.measurements.faceHeightToWidthRatio,
            rollDeg: uploadedPhoto.analysis.pose.rollDeg,
            lightingStatus: uploadedPhoto.analysis.lighting.status,
            poseStatus: uploadedPhoto.analysis.pose.status,
            faceWidthFraction: Number(
              (
                uploadedPhoto.analysis.faceBox.width /
                Math.max(1, uploadedPhoto.analysis.imageWidth)
              ).toFixed(3)
            ),
            faceHeightFraction: Number(
              (
                uploadedPhoto.analysis.faceBox.height /
                Math.max(1, uploadedPhoto.analysis.imageHeight)
              ).toFixed(3)
            ),
          }
        : undefined;

      const res = await fetch('/api/tryon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: encoded.base64,
          mimeType: encoded.mimeType,
          category,
          styleId: activePreset.id,
          modifiers,
          consent: true,
          framingHints,
        }),
      });

      const payload = (await res.json()) as TryOnSuccessResponse | TryOnErrorResponse;

      if (!res.ok || !payload.ok) {
        const errPayload = payload as TryOnErrorResponse;
        setGenError({
          code: errPayload.code,
          message:
            errPayload.error ||
            'Unable to generate a virtual try-on preview right now.',
          retryable: errPayload.retryable,
        });
        return;
      }

      const previewItem: SessionPreview = {
        id: `${activePreset.id}-${Date.now()}`,
        category: payload.category,
        styleId: payload.styleId,
        styleName: activePreset.name,
        imageDataUrl: payload.imageDataUrl,
        mimeType: payload.mimeType,
        provider: payload.provider,
        model: payload.model,
        processingMs: payload.processingMs,
        notice: payload.notice,
        createdAt: Date.now(),
      };

      setPreviews((prev) => [previewItem, ...prev.slice(0, 5)]);
      setActivePreviewId(previewItem.id);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setGenError({
        message:
          err instanceof Error
            ? err.message
            : 'Network error while generating the virtual try-on preview.',
        retryable: true,
      });
    } finally {
      setGenerating(false);
    }
  };

  const canGenerate =
    has2DPreset &&
    Boolean(uploadedPhoto) &&
    consentChecked &&
    !generating &&
    (statusLoading || Boolean(providerStatus?.configured));

  const downloadExt = activePreview?.mimeType === 'image/jpeg'
    ? 'jpg'
    : activePreview?.mimeType === 'image/webp'
      ? 'webp'
      : 'png';

  return (
    <div className="bg-[var(--background)]">
      {/* Top editorial band */}
      <section className="relative overflow-hidden bg-[var(--surface)]">
        <SectionBackdrop variant="banner" />
        <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-10 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                Virtual Try-On Studio
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,4.5vw,3.9rem)] leading-[1.04] tracking-[-0.02em] text-[var(--text)]">
                Preview new looks on{' '}
                <em className="italic text-[var(--accent)]">your own portrait</em>.
              </h1>
            </div>
            <div className="lg:col-span-4 space-y-3">
              <CaliperRule color="var(--accent)" className="w-40 h-3" />
              <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
                {hasRealAnalysis && analysisShape
                  ? `Connected to your ${FACE_SHAPE_MAP[analysisShape].name} proportion brief (${uploadedPhoto!.analysis!.measurements.faceHeightToWidthRatio} H÷W). Styles below are ranked directly from your measurements.`
                  : 'Try recommended hairstyles, optical frames, and beard contours with identity-preserving edits. Previews run only after your explicit consent.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-10 lg:py-14 space-y-8">
        {/* Eyewear Mode Switcher: Live 3D Try-On vs 2D Portrait Preview */}
        {category === 'eyewear' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 sm:px-5 py-3.5">
            <div
              role="tablist"
              aria-label="Eyewear preview mode"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--background)] p-1 self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isLive3DMode}
                onClick={() => setEyewearMode('live-3d')}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isLive3DMode
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                Live 3D Try-On
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLive3DMode}
                onClick={() => setEyewearMode('2d')}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  !isLive3DMode
                    ? 'bg-[var(--text)] text-[var(--background)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                2D Portrait Preview
              </button>
            </div>

            <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
              {isLive3DMode
                ? 'On-device camera tracking with approved 3D eyewear models — video stays on your device.'
                : hasValidApprovedModel
                  ? 'Viewing static portrait edit mode. Switch to Live 3D Try-On to wear this frame on your camera.'
                  : '3D try-on is not available for this frame yet — showing 2D Portrait Preview.'}
            </p>
          </div>
        )}

        {/* Clear 5-step visual workflow strip (2D Portrait Preview mode) */}
        {!isLive3DMode && (
          <ol
            aria-label="Try-on steps"
            className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[12px]"
          >
            {[
              { num: '1', label: 'Category', done: true },
              { num: '2', label: 'Style', done: Boolean(activePreset) },
              { num: '3', label: 'Generate', done: Boolean(activePreview) || generating },
              { num: '4', label: 'Compare', done: Boolean(activePreview) },
              { num: '5', label: 'Save / retry', done: previews.length > 0 },
            ].map((step) => (
              <li
                key={step.num}
                className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 ${
                  step.done
                    ? 'border-[var(--accent)]/50 bg-[var(--surface)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-semibold inline-flex items-center justify-center shrink-0 tabular-nums ${
                    step.done ? 'bg-[var(--accent)] text-[var(--cta-fg)]' : 'bg-[var(--surface-strong)] text-[var(--text-muted)]'
                  }`}
                >
                  {step.num}
                </span>
                <span className="font-medium truncate">{step.label}</span>
              </li>
            ))}
          </ol>
        )}

        {/* Honest provider readiness notice when unconfigured (2D mode only) */}
        {!isLive3DMode && !statusLoading && providerStatus && !providerStatus.configured && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface)] text-[var(--text)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Live Editing Unavailable
              </p>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                {providerStatus.reason ??
                  'No server-side image-editing credentials are active right now.'}{' '}
                You can still browse styles and customize options, and Mirelle will never show fake previews.
              </p>
            </div>
            <span className="text-[12px] font-medium text-[var(--accent-deep)] whitespace-nowrap shrink-0">
              Preview service offline
            </span>
          </div>
        )}

        {/* Main 12-column Studio layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT: Live 3D camera overlay OR 2D portrait canvas / Before-After comparison */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            {isLive3DMode ? (
              <LiveEyewearTryOn
                productId={liveEyewearCleared ? null : activePreset.id}
                productName={liveEyewearCleared ? null : activePreset.name}
                approvedModel={liveEyewearCleared ? null : activeApprovedModel}
                onClearProduct={() => setLiveEyewearCleared(true)}
                onFallbackTo2D={() => setEyewearMode('2d')}
              />
            ) : (
            <>
            {uploadedPhoto && activePreview ? (
              <BeforeAfterComparison
                beforeUrl={uploadedPhoto.previewUrl}
                afterUrl={activePreview.imageDataUrl}
                beforeLabel="Original"
                afterLabel={activePreview.styleName}
              />
            ) : (
              <div className="relative w-full aspect-[4/5] sm:aspect-[4/4.6] rounded-[28px] overflow-hidden bg-[var(--surface)] flex items-center justify-center shadow-[var(--plate-shadow)]">
                <ViewportBrackets
                  color={uploadedPhoto ? 'rgba(242, 240, 236, 0.72)' : 'rgba(198, 167, 131, 0.55)'}
                  size={18}
                />

                {uploadedPhoto ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={uploadedPhoto.previewUrl}
                      alt="Uploaded portrait ready for virtual try-on preview"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[var(--photo-scrim)] backdrop-blur-sm text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--photo-overlay-ink)]">
                      Original Portrait
                    </span>
                    {generating && (
                      <div className="absolute inset-0 bg-[var(--photo-scrim)] backdrop-blur-[2px] flex flex-col items-center justify-center gap-4 text-[var(--photo-overlay-ink)] p-6 text-center">
                        <Loader2 className="w-8 h-8 text-[var(--photo-overlay-accent)] animate-spin" />
                        <div className="space-y-1">
                          <p className="font-serif text-[26px] leading-tight">
                            Crafting preview
                          </p>
                          <p className="text-[13px] text-[var(--photo-overlay-ink)]/82">
                            Applying {activePreset.name} while preserving facial identity…
                          </p>
                          <p className="text-[12px] text-[var(--photo-overlay-accent)] tabular-nums pt-1">
                            {elapsedSec}s elapsed
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleCancelGeneration}
                          className="px-4 py-2 rounded-full bg-[var(--photo-overlay-ink)]/16 hover:bg-[var(--photo-overlay-ink)]/24 text-[12.5px] font-medium text-[var(--photo-overlay-ink)] transition-colors cursor-pointer"
                        >
                          Cancel request
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-8 sm:p-10 text-center space-y-5 flex flex-col items-center max-w-[340px]">
                    <ContourProfileMark stroke="var(--accent)" className="w-24 h-32" />
                    <div className="space-y-2">
                      <p className="font-serif text-[28px] leading-tight text-[var(--text)]">
                        Bring your portrait
                      </p>
                      <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                        Upload a clear, well-lit front-facing photo (JPEG, PNG, or WebP, max 8 MB), or analyze one first in the Detector Studio.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 w-full justify-center">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-primary px-5 py-3 text-[13px] cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload portrait
                      </button>
                      <Link
                        href="/detector"
                        className="inline-flex items-center justify-center rounded-full bg-[var(--background)] border border-[var(--border)] hover:bg-[var(--surface-strong)] text-[var(--text)] font-medium px-5 py-3 text-[13px] transition-colors whitespace-nowrap"
                      >
                        Analyze first
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="sr-only"
              aria-label="Upload portrait photograph for virtual try-on"
            />

            {uploadError && (
              <ImageValidationAlert
                error={uploadError}
                compact
                onChooseAnother={() => fileInputRef.current?.click()}
              />
            )}

            {/* Portrait actions & metadata */}
            {uploadedPhoto && (
              <div className="rounded-2xl bg-[var(--surface)] p-4 space-y-3 text-[12.5px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[var(--text)] flex items-center gap-1.5 min-w-0 truncate">
                    <Lock className="w-3.5 h-3.5 text-[var(--accent-deep)] shrink-0" />
                    <span className="truncate">{uploadedPhoto.fileName}</span>
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                    {uploadedPhoto.width} × {uploadedPhoto.height}
                  </span>
                </div>

                {analysisShape && uploadedPhoto.analysis ? (
                  <p className="text-[var(--text-secondary)]">
                    Using your{' '}
                    <span className="font-medium text-[var(--text)]">
                      {FACE_SHAPE_MAP[analysisShape].name}
                    </span>{' '}
                    analysis to rank styles automatically.
                  </p>
                ) : uploadedPhoto.analysis ? (
                  <p className="text-[var(--text-secondary)]">
                    Measurements were too limited to assign a shape, so styles remain in
                    general editorial order.{' '}
                    <Link
                      href="/detector"
                      className="text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-2"
                    >
                      Try another portrait
                    </Link>{' '}
                    for shape-specific ranking.
                  </p>
                ) : (
                  <p className="text-[var(--text-secondary)]">
                    No proportion brief attached yet.{' '}
                    <Link
                      href="/detector"
                      className="text-[var(--accent-deep)] hover:text-[var(--text)] underline underline-offset-2"
                    >
                      Run on-device detection
                    </Link>{' '}
                    to rank styles automatically and pass alignment hints.
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--background)] hover:bg-[var(--surface-strong)] text-[var(--text)] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Replace photo
                  </button>
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--background)] hover:bg-[var(--surface-strong)] text-[var(--text-secondary)] hover:text-[var(--text)] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    Clear
                  </button>
                  {activePreview && (
                    <a
                      href={activePreview.imageDataUrl}
                      download={`mirelle-tryon-${activePreview.styleId}.${downloadExt}`}
                      className="px-4 py-1.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-fg)] hover:bg-[var(--cta-hover)] font-medium inline-flex items-center gap-1.5 transition-colors ml-auto"
                    >
                      <Download className="w-3 h-3" />
                      Download preview
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Session preview history strip */}
            {previews.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                    Session previews ({previews.length})
                  </span>
                  <span className="text-[var(--text-muted)]">Cleared on reload</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {previews.map((item) => {
                    const isSelected = activePreview?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActivePreviewId(item.id)}
                        className={`group rounded-2xl overflow-hidden text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-[var(--text)] bg-[var(--text)] text-[var(--background)]'
                            : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                        }`}
                      >
                        <div className="aspect-[4/4.5] overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.imageDataUrl}
                            alt={`Generated preview: ${item.styleName}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="px-2 py-1.5 text-[11px] font-medium truncate">
                          {item.styleName}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            </>
            )}
          </div>

          {/* RIGHT: Controls, style catalogue connected to Phase 2, modifiers & consent */}
          <div className="lg:col-span-7 space-y-7">
            {/* Category Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] p-1.5"
                role="tablist"
                aria-label="Virtual try-on category"
              >
                {(
                  [
                    { id: 'hairstyle', label: 'Hairstyles' },
                    { id: 'eyewear', label: 'Eyewear' },
                    { id: 'beard', label: 'Beard & Grooming' },
                  ] as const
                ).map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleCategoryChange(tab.id)}
                      className={`relative px-4 sm:px-5 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active ? 'text-[var(--background)]' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="tryOnCategoryPill"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                          className="absolute inset-0 rounded-full bg-[var(--text)]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[12.5px] text-[var(--text-muted)]">
                {hasRealAnalysis
                  ? 'Sorted by your proportion fit'
                  : 'Sorted by Mirelle editorial defaults'}
              </p>
            </div>

            {/* Optional Men / Women / All style category filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StyleCategoryFilter
                value={styleCategory}
                onChange={setStyleCategory}
                showLabel
                label="Category"
                compact
                ariaLabel="Filter try-on styles by Men, Women, or All"
              />
              <span className="text-[12px] text-[var(--text-muted)]">
                {rankedPresets.length} {rankedPresets.length === 1 ? 'option' : 'options'} shown
              </span>
            </div>

            {/* Style selector grid */}
            <div className="space-y-3">
              <h2 className="font-serif text-[26px] leading-tight text-[var(--text)]">
                Choose a{' '}
                {category === 'hairstyle'
                  ? 'hair silhouette'
                  : category === 'eyewear'
                    ? 'frame silhouette'
                    : 'grooming contour'}
              </h2>

              {rankedPresets.length === 0 ? (
                <div className="rounded-[22px] border border-[var(--border)] bg-[var(--surface)] p-7 text-center space-y-3">
                  <p className="font-serif text-[22px] text-[var(--text)]">
                    No {category === 'beard' ? 'grooming' : category} options in this category.
                  </p>
                  <button
                    type="button"
                    onClick={() => setStyleCategory('all')}
                    className="btn-primary px-5 py-2.5 text-[13px] cursor-pointer"
                  >
                    Show All Styles
                  </button>
                </div>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {rankedPresets.map(({ preset, rec }) => {
                  const selected = activePreset.id === preset.id;
                  const isTopPick = Boolean(rec && rec.rank <= 2 && hasRealAnalysis);
                  const eyewearMedia =
                    category === 'eyewear'
                      ? (publicEyewearMedia[preset.id] ?? EYEWEAR_MEDIA[preset.id])
                      : undefined;
                  const is3DReady =
                    category === 'eyewear' &&
                    Boolean(validatePublicApprovedModel(approvedModels3dByProductId[preset.id]));
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setSelectedStyleId(preset.id);
                        setLiveEyewearCleared(false);
                        setGenError(null);
                      }}
                      aria-pressed={selected}
                      className={`text-left rounded-[22px] p-4 transition-all duration-200 cursor-pointer flex items-center gap-3.5 ${
                        selected
                          ? 'bg-[var(--surface-strong)] text-[var(--text)] ring-1 ring-[var(--accent)] shadow-[var(--plate-shadow)]'
                          : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-strong)]'
                      }`}
                    >
                      {/* Category-matched visual thumbnail */}
                      {category === 'hairstyle' &&
                        (HAIRSTYLE_MEDIA[preset.id] ? (
                          <CatalogPhoto
                            media={HAIRSTYLE_MEDIA[preset.id]}
                            className="w-[68px] h-[68px] shrink-0 rounded-xl"
                          />
                        ) : (
                          <div className="w-[62px] shrink-0 rounded-xl overflow-hidden bg-[var(--background)]">
                            <HairstyleSilhouetteVisual styleId={preset.id} compact active={selected} />
                          </div>
                        ))}
                      {category === 'eyewear' &&
                        (eyewearMedia ? (
                          <CatalogPhoto
                            media={eyewearMedia}
                            className="w-[74px] h-[56px] shrink-0 rounded-xl"
                          />
                        ) : (
                          <div
                            className={`w-[72px] h-[54px] shrink-0 rounded-xl flex items-center justify-center px-2 ${
                              selected ? 'bg-[var(--background)]/12' : 'bg-[var(--background)]'
                            }`}
                          >
                            <FrameSilhouette
                              shape={preset.metaLabel.replace(' ', '-') as never}
                              color={selected ? 'var(--accent)' : 'var(--text)'}
                              className="w-full h-7"
                            />
                          </div>
                        ))}
                      {category === 'beard' &&
                        (preset.id === 'clean-shaven' ? (
                          <CleanShavenMark active={selected} />
                        ) : BEARD_MEDIA[preset.id] ? (
                          <CatalogPhoto
                            media={BEARD_MEDIA[preset.id]}
                            className="w-[64px] h-[64px] shrink-0 rounded-xl"
                          />
                        ) : (
                          <div className="w-[58px] shrink-0">
                            <BeardMiniVisual beardId={preset.id} />
                          </div>
                        ))}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-deep)]">
                            {preset.metaLabel}
                          </span>
                          {category === 'eyewear' && (
                            <span
                              className={`text-[10.5px] font-medium ${
                                is3DReady
                                  ? 'text-[var(--accent-deep)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              · {is3DReady ? '3D ready' : '2D only'}
                            </span>
                          )}
                          {hasRealAnalysis && rec && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums ${
                                selected
                                  ? 'bg-[var(--accent)] text-[var(--cta-fg)]'
                                  : isTopPick
                                    ? 'bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                                    : 'bg-[var(--background)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {isTopPick ? `Recommended · ${rec.score}` : `Fit ${rec.score}`}
                            </span>
                          )}
                        </div>
                        <p className="font-serif text-[18.5px] leading-snug text-[var(--text)]">
                          {preset.name}
                        </p>
                        <p className="text-[12px] leading-snug line-clamp-2 text-[var(--text-secondary)]">
                          {rec?.whyItSuits ?? preset.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              )}
            </div>

            {category === 'eyewear' && !hasValidApprovedModel && (
              <div
                role="status"
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-[13px] text-[var(--text-secondary)] flex items-start gap-2.5"
              >
                <Info className="w-4 h-4 text-[var(--accent-deep)] shrink-0 mt-0.5" />
                <p>
                  <strong className="text-[var(--text)]">3D try-on is not available for {activePreset.name} yet.</strong>{' '}
                  No approved GLB model has been published for this frame, so it opens in 2D Portrait Preview by default.
                </p>
              </div>
            )}

            {isLive3DMode ? (
              <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5 text-[13px] text-[var(--text-secondary)]">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.15em] text-[var(--accent-deep)] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Private On-Device 3D Tracking
                </p>
                <p className="leading-relaxed">
                  Live face tracking and 3D eyewear rendering run entirely inside your browser. Camera video is never uploaded or stored, and you can switch frames seamlessly without restarting your camera.
                </p>
              </div>
            ) : (
            <>
            {/* Collapsible category-specific modifiers */}
            <Disclosure
              id="tryon-modifiers"
              title={
                category === 'hairstyle'
                  ? `Customize ${activePreset.shortLabel} (fringe, part & texture)`
                  : category === 'eyewear'
                    ? `Adjust ${activePreset.shortLabel} (width & finish)`
                    : `Adjust ${activePreset.shortLabel} (density & edges)`
              }
              meta={activeRecMeta && hasRealAnalysis ? activeRecMeta.matchTier : 'Optional'}
              variant="subtle"
              className="rounded-[24px] overflow-hidden"
            >
              <div className="space-y-5">

              {category === 'hairstyle' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Fringe / Bangs
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {FRINGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFringe(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                            fringe === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Parting
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {PARTING_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setParting(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                            parting === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Hair Texture
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_TEXTURE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHairTexture(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                            hairTexture === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {category === 'eyewear' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Frame Proportion / Width
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {FRAME_WIDTH_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFrameWidth(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                            frameWidth === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Frame Finish
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {FRAME_FINISH_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFrameFinish(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                            frameFinish === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-[var(--text)]/20 shrink-0"
                            style={{ backgroundColor: opt.swatch }}
                            aria-hidden="true"
                          />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {category === 'beard' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Coverage Density
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {BEARD_DENSITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBeardDensity(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                            beardDensity === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
                      Cheek &amp; Neckline Edge
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {NECKLINE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setNeckline(opt.id)}
                          className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                            neckline === opt.id
                              ? 'bg-[var(--text)] text-[var(--background)]'
                              : 'bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              </div>
            </Disclosure>

            {/* Consent + Generate Card */}
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold uppercase tracking-[0.15em] text-[var(--accent-deep)] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Privacy &amp; One-Time Processing
                </span>
                {providerStatus && (
                  <span className="text-[var(--text-muted)]">
                    {providerStatus.configured
                      ? `${providerStatus.provider} · ${providerStatus.estimatedCostUsd}`
                      : 'Provider unconfigured'}
                  </span>
                )}
              </div>

              <label className="flex items-start gap-3 cursor-pointer text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => {
                    setConsentChecked(e.target.checked);
                    if (e.target.checked) setGenError(null);
                  }}
                  className="mt-1 w-4 h-4 accent-[var(--accent)] cursor-pointer shrink-0"
                />
                <span>
                  I agree to send this photo once to{' '}
                  <strong className="text-[var(--text)]">
                    {providerStatus?.provider ?? 'the preview service'}
                  </strong>{' '}
                  to preview <em>{activePreset.name}</em>. Your photo and preview are never stored.
                </span>
              </label>

              <Disclosure
                title="Technical privacy details"
                variant="light"
                className="rounded-xl overflow-hidden bg-[var(--background)]"
                contentClassName="p-4"
              >
                <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  Requests are sent statelessly (<code className="text-[12px] text-[var(--accent-deep)]">store: false</code>) with no server-side image storage. Previews stay solely in your current browser tab memory and disappear on reload.
                </p>
              </Disclosure>

              {genError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 px-4 py-3 text-[13px] text-[var(--text)] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[var(--accent-deep)] shrink-0 mt-0.5" />
                    <span>{genError.message}</span>
                  </div>
                  {genError.retryable && !generating && (
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="text-[12px] font-semibold text-[var(--accent-deep)] underline underline-offset-2 shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              {!has2DPreset && (
                <div
                  role="status"
                  className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-[12.5px] text-[var(--text-secondary)]"
                >
                  2D generative portrait editing is not configured for this custom catalogue frame yet.
                  {hasValidApprovedModel ? ' Switch to Live 3D Try-On above to preview this frame.' : ''}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={!canGenerate}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[13.5px] font-semibold transition-all whitespace-nowrap ${
                    canGenerate
                      ? 'btn-primary cursor-pointer'
                      : 'bg-[var(--surface-strong)] text-[var(--text-muted)] cursor-not-allowed'
                  }`}
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating preview… ({elapsedSec}s)
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate virtual try-on
                    </>
                  )}
                </button>

                {!uploadedPhoto && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-secondary px-5 py-3.5 text-[13px] cursor-pointer"
                  >
                    Upload portrait
                  </button>
                )}

                {activePreview && !generating && (
                  <span className="text-[12px] text-[var(--accent-deep)] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready ({(activePreview.processingMs / 1000).toFixed(1)}s)
                  </span>
                )}
              </div>
            </div>

            {/* Active preview disclosure */}
            {activePreview && (
              <div className="rounded-2xl bg-[var(--surface)] p-4 text-[12.5px] text-[var(--text-secondary)] flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[var(--accent-deep)] shrink-0 mt-0.5" />
                <p>
                  <strong className="text-[var(--text)]">
                    {activePreview.styleName} · {activePreview.provider} ({activePreview.model}):
                  </strong>{' '}
                  {activePreview.notice}
                </p>
              </div>
            )}
            </>
            )}

            {/* Honest limitations in a clean Disclosure */}
            <Disclosure
              id="tryon-limitations"
              title="Realistic expectations & limitations"
              subtitle="What previews can and cannot show, plus links to style guides"
              variant="light"
              className="rounded-2xl overflow-hidden"
            >
              <div className="space-y-3 text-[12.5px] text-[var(--text-secondary)]">
                <ul className="space-y-1.5 leading-relaxed">
                  <li>
                    · Image editing aims to keep your face, expression, and lighting natural, though small shifts in hairline, skin texture, ear shape, or lighting tone can occur.
                  </li>
                  <li>
                    · Results look best with an evenly lit, straight-on photo without heavy shadows or sunglasses.
                  </li>
                  <li>
                    · Virtual previews are for inspiration — confirm exact hair density, frame bridge fit (mm), and beard trim details with a stylist or optician.
                  </li>
                </ul>
                <div className="pt-1 flex flex-wrap gap-4 text-[12.5px]">
                  <Link
                    href="/results"
                    className="inline-flex items-center gap-1 text-[var(--accent-deep)] hover:text-[var(--text)] font-medium"
                  >
                    Open my results
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/hairstyles"
                    className="inline-flex items-center gap-1 text-[var(--accent-deep)] hover:text-[var(--text)] font-medium"
                  >
                    Browse hairstyle guide
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/glasses"
                    className="inline-flex items-center gap-1 text-[var(--accent-deep)] hover:text-[var(--text)] font-medium"
                  >
                    Browse eyewear &amp; grooming
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </Disclosure>
          </div>
        </div>
      </section>
    </div>
  );
}
