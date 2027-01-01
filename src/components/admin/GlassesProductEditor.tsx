'use client';

import {
  Box,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ALL_FACE_SHAPES,
  ALL_FRAME_SHAPES,
  ALL_STYLE_AUDIENCES,
  ALL_STYLE_DIRECTIONS,
  type EyewearProductRecord,
  type ProductVariantRecord,
  type PublicationStatus,
  type VisualWeight,
} from '@/lib/storage/types';
import type {
  FaceShapeId,
  FrameShapeId,
  StyleAudience,
  StyleDirection,
  VisualEffectTag,
} from '@/types/styling';

const VISUAL_EFFECT_OPTIONS: readonly VisualEffectTag[] = [
  'balanced',
  'elongate',
  'soften',
  'sharpen',
  'widen',
] as const;

type EditorTab = 'details' | 'specs' | 'photos' | 'variants' | 'publish';

interface GlassesProductEditorProps {
  mode: 'create' | 'edit';
  initialProduct: EyewearProductRecord | null;
  onClose: () => void;
  onSaved: (product: EyewearProductRecord, message: string) => void;
}

function cap(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function GlassesProductEditor({
  mode,
  initialProduct,
  onClose,
  onSaved,
}: GlassesProductEditorProps) {
  const [tab, setTab] = useState<EditorTab>('details');
  const [product, setProduct] = useState<EyewearProductRecord | null>(initialProduct);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Form fields (Details)
  const [id, setId] = useState(initialProduct?.id ?? '');
  const [slug, setSlug] = useState(initialProduct?.slug ?? '');
  const [sku, setSku] = useState(initialProduct?.sku ?? '');
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [summary, setSummary] = useState(initialProduct?.summary ?? '');
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [geometryNote, setGeometryNote] = useState(initialProduct?.geometryNote ?? '');
  const [shape, setShape] = useState<FrameShapeId>(initialProduct?.shape ?? 'rectangular');
  const [bridgeFit, setBridgeFit] = useState(initialProduct?.bridgeFit ?? '');
  const [avoidFor, setAvoidFor] = useState(initialProduct?.avoidFor ?? '');
  const [colorsText, setColorsText] = useState((initialProduct?.colors ?? []).join(', '));
  const [tagsText, setTagsText] = useState((initialProduct?.recommendationTags ?? []).join(', '));
  const [styleDirections, setStyleDirections] = useState<Array<Exclude<StyleDirection, 'all'>>>(
    initialProduct?.styleDirections ?? ['androgynous']
  );
  const [styleCategories, setStyleCategories] = useState<StyleAudience[]>(
    initialProduct?.styleCategories ?? ['men', 'women']
  );
  const [bestFor, setBestFor] = useState<FaceShapeId[]>(initialProduct?.bestFor ?? ['oval']);

  // Specs & Recommendation Attributes
  const [frameWidth, setFrameWidth] = useState(initialProduct?.specs.frameWidth ?? '');
  const [lensDimensions, setLensDimensions] = useState(initialProduct?.specs.lensDimensions ?? '');
  const [templeLength, setTempleLength] = useState(initialProduct?.specs.templeLength ?? '');
  const [rimThickness, setRimThickness] = useState(initialProduct?.specs.rimThickness ?? '');
  const [visualWeight, setVisualWeight] = useState<VisualWeight | ''>(
    initialProduct?.specs.visualWeight ?? ''
  );
  const [material, setMaterial] = useState(initialProduct?.specs.material ?? '');
  const [templeProfile, setTempleProfile] = useState(initialProduct?.specs.templeProfile ?? '');
  const [bestProportions, setBestProportions] = useState(
    initialProduct?.specs.bestProportions ?? ''
  );
  const [physicalFitNote, setPhysicalFitNote] = useState(
    initialProduct?.specs.physicalFitNote ?? ''
  );
  const [widthProfile, setWidthProfile] = useState(
    initialProduct?.recommendationAttributes.widthProfile ?? 'balanced'
  );
  const [lensDepth, setLensDepth] = useState(
    initialProduct?.recommendationAttributes.lensDepth ?? 'medium'
  );
  const [angularity, setAngularity] = useState(
    initialProduct?.recommendationAttributes.angularity ?? 'balanced'
  );
  const [upperWeight, setUpperWeight] = useState(
    initialProduct?.recommendationAttributes.upperWeight ?? 'balanced'
  );
  const [effects, setEffects] = useState<VisualEffectTag[]>(
    initialProduct?.recommendationAttributes.effects ?? ['balanced']
  );

  // Image upload state
  const [uploadingImage, setUploadingImage] = useState(false);
  const [newImageAlt, setNewImageAlt] = useState('');

  // Variant form state
  const [variantName, setVariantName] = useState('');
  const [variantColorName, setVariantColorName] = useState('');
  const [variantColorHex, setVariantColorHex] = useState('#2B241E');
  const [variantSku, setVariantSku] = useState('');
  const [variantFinish, setVariantFinish] = useState('');
  const [addingVariant, setAddingVariant] = useState(false);

  const toggleItem = <T extends string>(list: T[], value: T, setter: (next: T[]) => void) => {
    if (list.includes(value)) {
      if (list.length === 1) return;
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  };

  const buildPayload = () => ({
    ...(mode === 'create' && id.trim() ? { id: id.trim() } : {}),
    slug: slug.trim() || undefined,
    sku: sku.trim() || null,
    name: name.trim(),
    summary: summary.trim(),
    description: description.trim() || null,
    geometryNote: geometryNote.trim(),
    shape,
    bridgeFit: bridgeFit.trim(),
    avoidFor: avoidFor.trim(),
    colors: colorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    recommendationTags: tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    styleDirections,
    styleCategories,
    bestFor,
    specs: {
      frameWidth: frameWidth.trim() || null,
      lensDimensions: lensDimensions.trim() || null,
      templeLength: templeLength.trim() || null,
      rimThickness: rimThickness.trim() || null,
      visualWeight: visualWeight || null,
      material: material.trim() || null,
      templeProfile: templeProfile.trim() || null,
      bestProportions: bestProportions.trim() || null,
      physicalFitNote: physicalFitNote.trim() || null,
    },
    recommendationAttributes: {
      widthProfile,
      lensDepth,
      angularity,
      upperWeight,
      effects,
    },
  });

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const payload = buildPayload();
      const targetUrl =
        mode === 'create' && !product
          ? '/api/admin/products'
          : `/api/admin/products/${encodeURIComponent(product!.id)}`;
      const method = mode === 'create' && !product ? 'POST' : 'PATCH';

      const res = await fetch(targetUrl, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'mirelle-admin',
        },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        product?: EyewearProductRecord;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.product) {
        setError(json.error || 'Could not save product.');
        return;
      }

      setProduct(json.product);
      setSlug(json.product.slug);
      setId(json.product.id);
      const msg =
        method === 'POST'
          ? `Created "${json.product.name}" as draft.`
          : `Saved changes to "${json.product.name}".`;
      setNotice(msg);
      onSaved(json.product, msg);
    } catch {
      setError('Network error while saving product.');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !product) return;

    setUploadingImage(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (newImageAlt.trim()) fd.append('alt', newImageAlt.trim());

      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}/images`, {
        method: 'POST',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
        body: fd,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        product?: EyewearProductRecord;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.product) {
        setError(json.error || 'Image upload failed.');
        return;
      }
      setProduct(json.product);
      setNewImageAlt('');
      const msg = 'Uploaded photograph.';
      setNotice(msg);
      onSaved(json.product, msg);
    } catch {
      setError('Network error while uploading image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSetPrimaryImage = async (imageId: string) => {
    if (!product) return;
    setError(null);
    const res = await fetch(
      `/api/admin/products/${encodeURIComponent(product.id)}/images/${encodeURIComponent(imageId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'mirelle-admin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ isPrimary: true }),
      }
    );
    const json = (await res.json()) as { ok?: boolean; product?: EyewearProductRecord; error?: string };
    if (!res.ok || !json.ok || !json.product) {
      setError(json.error || 'Could not update primary image.');
      return;
    }
    setProduct(json.product);
    onSaved(json.product, 'Updated primary photograph.');
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!product) return;
    setError(null);
    const res = await fetch(
      `/api/admin/products/${encodeURIComponent(product.id)}/images/${encodeURIComponent(imageId)}`,
      {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
      }
    );
    const json = (await res.json()) as { ok?: boolean; product?: EyewearProductRecord; error?: string };
    if (!res.ok || !json.ok || !json.product) {
      setError(json.error || 'Could not remove photograph.');
      return;
    }
    setProduct(json.product);
    onSaved(json.product, 'Removed photograph.');
  };

  const handleAddVariant = async () => {
    if (!product) return;
    if (!variantName.trim() || !variantColorName.trim()) {
      setError('Enter both a variant name and colour name.');
      return;
    }
    setAddingVariant(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}/variants`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'mirelle-admin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          name: variantName.trim(),
          colorName: variantColorName.trim(),
          colorHex: variantColorHex,
          sku: variantSku.trim() || null,
          finish: variantFinish.trim() || null,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; variant?: ProductVariantRecord; error?: string };
      if (!res.ok || !json.ok || !json.variant) {
        setError(json.error || 'Could not add variant.');
        return;
      }
      const next: EyewearProductRecord = {
        ...product,
        variants: [...product.variants, json.variant],
      };
      setProduct(next);
      setVariantName('');
      setVariantColorName('');
      setVariantSku('');
      setVariantFinish('');
      setNotice(`Added variant "${json.variant.name}".`);
      onSaved(next, `Added variant "${json.variant.name}".`);
    } catch {
      setError('Network error while adding variant.');
    } finally {
      setAddingVariant(false);
    }
  };

  const handleToggleVariantStatus = async (variant: ProductVariantRecord) => {
    if (!product) return;
    const nextStatus = variant.status === 'active' ? 'inactive' : 'active';
    const res = await fetch(
      `/api/admin/products/${encodeURIComponent(product.id)}/variants/${encodeURIComponent(variant.id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'mirelle-admin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ status: nextStatus }),
      }
    );
    const json = (await res.json()) as { ok?: boolean; variant?: ProductVariantRecord; error?: string };
    if (!res.ok || !json.ok || !json.variant) {
      setError(json.error || 'Could not update variant.');
      return;
    }
    const next: EyewearProductRecord = {
      ...product,
      variants: product.variants.map((v) => (v.id === variant.id ? json.variant! : v)),
    };
    setProduct(next);
    onSaved(next, `Variant "${variant.name}" marked ${nextStatus}.`);
  };

  const handleDeleteVariant = async (variantId: string) => {
    if (!product) return;
    const res = await fetch(
      `/api/admin/products/${encodeURIComponent(product.id)}/variants/${encodeURIComponent(variantId)}`,
      {
        method: 'DELETE',
        headers: { 'X-Requested-With': 'mirelle-admin' },
        credentials: 'same-origin',
      }
    );
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      setError(json.error || 'Could not delete variant.');
      return;
    }
    const next: EyewearProductRecord = {
      ...product,
      variants: product.variants.filter((v) => v.id !== variantId),
    };
    setProduct(next);
    onSaved(next, 'Removed variant.');
  };

  const handlePublishTransition = async (nextStatus: PublicationStatus) => {
    if (!product) return;
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'mirelle-admin',
      },
      credentials: 'same-origin',
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = (await res.json()) as { ok?: boolean; product?: EyewearProductRecord; error?: string };
    if (!res.ok || !json.ok || !json.product) {
      setError(json.error || 'Could not change publication status.');
      return;
    }
    setProduct(json.product);
    const msg = `Product status changed to ${nextStatus}.`;
    setNotice(msg);
    onSaved(json.product, msg);
  };

  const tabs: Array<{ id: EditorTab; label: string; disabled?: boolean }> = [
    { id: 'details', label: 'Details' },
    { id: 'specs', label: 'Specs & Fit' },
    { id: 'photos', label: 'Photos', disabled: !product },
    { id: 'variants', label: 'Variants', disabled: !product },
    { id: 'publish', label: 'Publishing', disabled: !product },
  ];

  const inputClass =
    'w-full rounded-xl border border-[#2C2C2C] bg-[#0B0B0B] px-3.5 py-2.5 text-[13.5px] text-[#F2F0EC] placeholder:text-[#66625C] focus:border-[#C6A783] focus:outline-none';
  const labelClass = 'block text-[11.5px] font-medium text-[#A5A19B] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Add eyewear product' : `Edit ${product?.name ?? 'product'}`}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[22px] border border-[#2A2A2A] bg-[#111111] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#242424] px-6 py-5">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#C6A783]">
              {product ? `ID · ${product.id}` : 'New Frame'}
            </p>
            <h2 className="mt-0.5 font-serif text-[26px] leading-tight text-[#F2F0EC]">
              {product ? product.name : 'Add Eyewear Product'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#2C2C2C] text-[#A5A19B] hover:border-[#C6A783]/60 hover:text-[#F2F0EC] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#242424] bg-[#0D0D0D] px-6 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={t.disabled}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                tab === t.id
                  ? 'bg-[#C6A783]/18 text-[#F2F0EC]'
                  : 'text-[#8C8882] hover:text-[#F2F0EC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Alerts */}
        {(error || notice) && (
          <div className="px-6 pt-4">
            {error && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-[13px] text-rose-200">
                {error}
              </p>
            )}
            {notice && !error && (
              <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-[13px] text-emerald-200">
                {notice}
              </p>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {(tab === 'details' || tab === 'specs') && (
            <form id="product-editor-form" onSubmit={handleSave} className="space-y-6">
              {tab === 'details' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prod-name" className={labelClass}>Product name *</label>
                      <input
                        id="prod-name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Sculpted Tortoise Wayfarer"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-shape" className={labelClass}>Frame shape *</label>
                      <select
                        id="prod-shape"
                        value={shape}
                        onChange={(e) => setShape(e.target.value as FrameShapeId)}
                        className={inputClass}
                      >
                        {ALL_FRAME_SHAPES.map((s) => (
                          <option key={s} value={s}>{cap(s)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prod-id" className={labelClass}>
                        Product ID {mode === 'edit' || product ? '(locked)' : '(optional slug ID)'}
                      </label>
                      <input
                        id="prod-id"
                        value={id}
                        disabled={mode === 'edit' || Boolean(product)}
                        onChange={(e) => setId(e.target.value)}
                        placeholder="auto-generated-from-name"
                        className={`${inputClass} disabled:opacity-50`}
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-slug" className={labelClass}>URL Slug</label>
                      <input
                        id="prod-slug"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                        placeholder="auto-generated-from-name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-sku" className={labelClass}>SKU (optional — leave blank if unassigned)</label>
                      <input
                        id="prod-sku"
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder="Unassigned"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-bridge" className={labelClass}>Bridge fit note</label>
                      <input
                        id="prod-bridge"
                        value={bridgeFit}
                        onChange={(e) => setBridgeFit(e.target.value)}
                        placeholder="e.g. 19 mm keyhole bridge"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="prod-summary" className={labelClass}>Short summary *</label>
                    <input
                      id="prod-summary"
                      required
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Concise description shown in catalogue listings"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-geometry" className={labelClass}>Geometry & balance note *</label>
                    <textarea
                      id="prod-geometry"
                      required
                      rows={2}
                      value={geometryNote}
                      onChange={(e) => setGeometryNote(e.target.value)}
                      placeholder="How this silhouette balances facial planes"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-desc" className={labelClass}>Full editorial description (optional)</label>
                    <textarea
                      id="prod-desc"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional extended studio description"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-avoid" className={labelClass}>Caution / avoid note</label>
                    <input
                      id="prod-avoid"
                      value={avoidFor}
                      onChange={(e) => setAvoidFor(e.target.value)}
                      placeholder="When to approach this frame with care"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prod-colors" className={labelClass}>Colours (comma-separated)</label>
                      <input
                        id="prod-colors"
                        value={colorsText}
                        onChange={(e) => setColorsText(e.target.value)}
                        placeholder="Espresso, Matte Black, Champagne"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prod-tags" className={labelClass}>Recommendation tags (comma-separated)</label>
                      <input
                        id="prod-tags"
                        value={tagsText}
                        onChange={(e) => setTagsText(e.target.value)}
                        placeholder="sharpen, balanced"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-[#222222] pt-4">
                    <div>
                      <p className={labelClass}>Best for face shapes *</p>
                      <div className="flex flex-wrap gap-2">
                        {ALL_FACE_SHAPES.map((shapeId) => {
                          const active = bestFor.includes(shapeId);
                          return (
                            <button
                              key={shapeId}
                              type="button"
                              onClick={() => toggleItem(bestFor, shapeId, setBestFor)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium cursor-pointer transition-colors ${
                                active
                                  ? 'border-[#C6A783] bg-[#C6A783]/18 text-[#F2F0EC]'
                                  : 'border-[#2C2C2C] text-[#8C8882] hover:text-[#F2F0EC]'
                              }`}
                            >
                              {active && <Check className="h-3 w-3 text-[#C6A783]" />}
                              {cap(shapeId)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className={labelClass}>Audience categories *</p>
                        <div className="flex flex-wrap gap-2">
                          {ALL_STYLE_AUDIENCES.map((aud) => {
                            const active = styleCategories.includes(aud);
                            return (
                              <button
                                key={aud}
                                type="button"
                                onClick={() => toggleItem(styleCategories, aud, setStyleCategories)}
                                className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium cursor-pointer ${
                                  active
                                    ? 'border-[#C6A783] bg-[#C6A783]/18 text-[#F2F0EC]'
                                    : 'border-[#2C2C2C] text-[#8C8882]'
                                }`}
                              >
                                {cap(aud)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <p className={labelClass}>Style directions *</p>
                        <div className="flex flex-wrap gap-2">
                          {ALL_STYLE_DIRECTIONS.map((dir) => {
                            const active = styleDirections.includes(dir);
                            return (
                              <button
                                key={dir}
                                type="button"
                                onClick={() => toggleItem(styleDirections, dir, setStyleDirections)}
                                className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium cursor-pointer ${
                                  active
                                    ? 'border-[#C6A783] bg-[#C6A783]/18 text-[#F2F0EC]'
                                    : 'border-[#2C2C2C] text-[#8C8882]'
                                }`}
                              >
                                {cap(dir)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {tab === 'specs' && (
                <>
                  <p className="text-[12.5px] text-[#8C8882]">
                    Leave unknown specifications blank. Mirelle never fabricates missing dimensions or materials.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="spec-width" className={labelClass}>Frame width</label>
                      <input id="spec-width" value={frameWidth} onChange={(e) => setFrameWidth(e.target.value)} placeholder="e.g. 136–142 mm" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="spec-lens" className={labelClass}>Lens dimensions</label>
                      <input id="spec-lens" value={lensDimensions} onChange={(e) => setLensDimensions(e.target.value)} placeholder="e.g. 52 mm × 35 mm" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="spec-temple" className={labelClass}>Temple length</label>
                      <input id="spec-temple" value={templeLength} onChange={(e) => setTempleLength(e.target.value)} placeholder="e.g. 145 mm" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="spec-rim" className={labelClass}>Rim thickness</label>
                      <input id="spec-rim" value={rimThickness} onChange={(e) => setRimThickness(e.target.value)} placeholder="e.g. Medium acetate" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="spec-material" className={labelClass}>Material</label>
                      <input id="spec-material" value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="Leave blank if unrecorded" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="spec-profile" className={labelClass}>Temple profile</label>
                      <input id="spec-profile" value={templeProfile} onChange={(e) => setTempleProfile(e.target.value)} placeholder="Leave blank if unrecorded" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="spec-weight" className={labelClass}>Visual weight</label>
                      <select id="spec-weight" value={visualWeight} onChange={(e) => setVisualWeight(e.target.value as VisualWeight | '')} className={inputClass}>
                        <option value="">Unspecified</option>
                        <option value="Light">Light</option>
                        <option value="Medium">Medium</option>
                        <option value="Bold">Bold</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="spec-bestprop" className={labelClass}>Best proportions</label>
                      <input id="spec-bestprop" value={bestProportions} onChange={(e) => setBestProportions(e.target.value)} className={inputClass} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="spec-fitnote" className={labelClass}>Physical fit disclaimer note</label>
                    <textarea id="spec-fitnote" rows={2} value={physicalFitNote} onChange={(e) => setPhysicalFitNote(e.target.value)} className={inputClass} />
                  </div>

                  <div className="border-t border-[#222222] pt-5 space-y-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C6A783]">
                      Recommendation Scoring Attributes
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label htmlFor="attr-width" className={labelClass}>Width profile</label>
                        <select id="attr-width" value={widthProfile} onChange={(e) => setWidthProfile(e.target.value as typeof widthProfile)} className={inputClass}>
                          <option value="compact">Compact</option>
                          <option value="balanced">Balanced</option>
                          <option value="slightly-wider">Slightly wider</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="attr-depth" className={labelClass}>Lens depth</label>
                        <select id="attr-depth" value={lensDepth} onChange={(e) => setLensDepth(e.target.value as typeof lensDepth)} className={inputClass}>
                          <option value="shallow">Shallow</option>
                          <option value="medium">Medium</option>
                          <option value="deep">Deep</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="attr-ang" className={labelClass}>Angularity</label>
                        <select id="attr-ang" value={angularity} onChange={(e) => setAngularity(e.target.value as typeof angularity)} className={inputClass}>
                          <option value="soft">Soft</option>
                          <option value="balanced">Balanced</option>
                          <option value="angular">Angular</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="attr-upper" className={labelClass}>Upper weight</label>
                        <select id="attr-upper" value={upperWeight} onChange={(e) => setUpperWeight(e.target.value as typeof upperWeight)} className={inputClass}>
                          <option value="light">Light</option>
                          <option value="balanced">Balanced</option>
                          <option value="heavy">Heavy</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <p className={labelClass}>Visual effect tags</p>
                      <div className="flex flex-wrap gap-2">
                        {VISUAL_EFFECT_OPTIONS.map((eff) => {
                          const active = effects.includes(eff);
                          return (
                            <button
                              key={eff}
                              type="button"
                              onClick={() => toggleItem(effects, eff, setEffects)}
                              className={`rounded-full border px-3.5 py-1.5 text-[12px] font-medium cursor-pointer ${
                                active
                                  ? 'border-[#C6A783] bg-[#C6A783]/18 text-[#F2F0EC]'
                                  : 'border-[#2C2C2C] text-[#8C8882]'
                              }`}
                            >
                              {cap(eff)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </form>
          )}

          {tab === 'photos' && product && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-dashed border-[#343434] bg-[#0B0B0B] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1">
                    <label htmlFor="img-alt" className={labelClass}>Alt text for new photograph</label>
                    <input
                      id="img-alt"
                      value={newImageAlt}
                      onChange={(e) => setNewImageAlt(e.target.value)}
                      placeholder={`${product.name} studio photograph`}
                      className={inputClass}
                    />
                  </div>
                  <label className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13px] font-semibold text-[#080808] hover:bg-[#D4B999]">
                    {uploadingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploadingImage}
                      onChange={handleImageUpload}
                    />
                  </label>
                </div>
                <p className="text-[11.5px] text-[#7D7973]">
                  Accepted: genuine JPEG, PNG, or WebP (max 8 MB). Stored privately outside public/ and served through controlled routes only.
                </p>
              </div>

              {product.images.length === 0 ? (
                <p className="text-[13.5px] text-[#8C8882] py-8 text-center">
                  No photographs attached yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {product.images.map((img) => {
                    const isPrimary = img.id === product.primaryImageId || img.isPrimary;
                    return (
                      <div key={img.id} className="rounded-2xl border border-[#262626] bg-[#0B0B0B] overflow-hidden flex flex-col">
                        <div className="aspect-[4/3] bg-[#161616] overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
                        </div>
                        <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-[12px] text-[#E6E3DD] line-clamp-2">{img.alt}</p>
                            <p className="mt-1 text-[10.5px] text-[#7D7973] uppercase tracking-[0.1em]">
                              {img.sourceType === 'static' ? 'Static asset' : 'Uploaded asset'}
                              {isPrimary ? ' · Primary' : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            {!isPrimary && (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryImage(img.id)}
                                className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-full border border-[#2E2E2E] text-[11.5px] text-[#E6E3DD] hover:border-[#C6A783]/60 cursor-pointer"
                              >
                                <Star className="h-3 w-3 text-[#C6A783]" />
                                Set primary
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteImage(img.id)}
                              aria-label="Remove photograph"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2E2E2E] text-[#A5A19B] hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'variants' && product && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#262626] bg-[#0B0B0B] p-5 space-y-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C6A783]">
                  Add Colour / Finish Variant
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="var-name" className={labelClass}>Variant name *</label>
                    <input id="var-name" value={variantName} onChange={(e) => setVariantName(e.target.value)} placeholder="Matte Havana" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="var-color" className={labelClass}>Colour name *</label>
                    <input id="var-color" value={variantColorName} onChange={(e) => setVariantColorName(e.target.value)} placeholder="Dark Tortoise" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="var-hex" className={labelClass}>Swatch hex</label>
                    <div className="flex items-center gap-2">
                      <input type="color" value={variantColorHex} onChange={(e) => setVariantColorHex(e.target.value)} className="h-[42px] w-12 rounded-lg border border-[#2C2C2C] bg-[#0B0B0B] p-1 cursor-pointer" />
                      <input id="var-hex" value={variantColorHex} onChange={(e) => setVariantColorHex(e.target.value)} className={inputClass} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="var-finish" className={labelClass}>Finish</label>
                    <input id="var-finish" value={variantFinish} onChange={(e) => setVariantFinish(e.target.value)} placeholder="Brushed / Matte" className={inputClass} />
                  </div>
                </div>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="w-full sm:w-64">
                    <label htmlFor="var-sku" className={labelClass}>Variant SKU (optional)</label>
                    <input id="var-sku" value={variantSku} onChange={(e) => setVariantSku(e.target.value)} placeholder="Leave blank if unassigned" className={inputClass} />
                  </div>
                  <button
                    type="button"
                    disabled={addingVariant}
                    onClick={handleAddVariant}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13px] font-semibold text-[#080808] hover:bg-[#D4B999] disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{addingVariant ? 'Adding...' : 'Add Variant'}</span>
                  </button>
                </div>
              </div>

              {product.variants.length === 0 ? (
                <p className="text-[13.5px] text-[#8C8882] py-6 text-center">
                  No colour or finish variants created yet.
                </p>
              ) : (
                <div className="divide-y divide-[#222222] rounded-2xl border border-[#262626] bg-[#0B0B0B]">
                  {product.variants.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="h-6 w-6 shrink-0 rounded-full border border-[#3A3A3A]"
                          style={{ backgroundColor: v.colorHex ?? '#2B241E' }}
                        />
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium text-[#F2F0EC] truncate">
                            {v.name} <span className="text-[#7D7973] font-normal">· {v.colorName}</span>
                          </p>
                          <p className="text-[11.5px] text-[#7D7973]">
                            {v.finish || 'Standard finish'}
                            {v.sku ? ` · SKU: ${v.sku}` : ' · No SKU'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleVariantStatus(v)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-medium cursor-pointer ${
                            v.status === 'active'
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                              : 'border-[#303030] text-[#8C8882]'
                          }`}
                        >
                          {v.status === 'active' ? 'Active' : 'Inactive'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVariant(v.id)}
                          aria-label={`Delete variant ${v.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2E2E2E] text-[#A5A19B] hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'publish' && product && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#262626] bg-[#0B0B0B] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C8882]">
                      Current Visibility
                    </p>
                    <p className="mt-1 font-serif text-[26px] capitalize text-[#F2F0EC]">
                      {product.publicationStatus}
                    </p>
                  </div>
                  <Link
                    href={`/admin/models?product=${encodeURIComponent(product.id)}`}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-[#2E2E2E] px-4 text-[12.5px] font-medium text-[#E6E3DD] hover:border-[#C6A783]/60"
                  >
                    <Box className="h-4 w-4 text-[#C6A783]" />
                    <span>Open 3D Model Studio</span>
                  </Link>
                </div>

                <p className="text-[13px] text-[#8C8882] leading-relaxed">
                  Only <strong>published</strong> products appear on the public Mirelle website and recommendation engine. Uploaded 3D models are exposed publicly only when both the product is <strong>published</strong> and the model version is <strong>approved</strong>.
                </p>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  {(['draft', 'published', 'unpublished', 'archived'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={product.publicationStatus === status}
                      onClick={() => handlePublishTransition(status)}
                      className={`h-10 rounded-full px-5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                        status === 'published'
                          ? 'bg-[#C6A783] text-[#080808] hover:bg-[#D4B999]'
                          : 'border border-[#2E2E2E] bg-[#141414] text-[#E6E3DD] hover:border-[#C6A783]/60'
                      }`}
                    >
                      {status === 'published'
                        ? 'Publish'
                        : status === 'unpublished'
                          ? 'Unpublish'
                          : status === 'archived'
                            ? 'Archive'
                            : 'Move to Draft'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-[#242424] bg-[#0D0D0D] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-[#2E2E2E] px-5 text-[13px] font-medium text-[#A5A19B] hover:text-[#F2F0EC] cursor-pointer"
          >
            Close
          </button>
          {(tab === 'details' || tab === 'specs') && (
            <button
              type="submit"
              form="product-editor-form"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#C6A783] px-6 text-[13px] font-semibold text-[#080808] hover:bg-[#D4B999] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Saving...' : mode === 'create' && !product ? 'Create Draft' : 'Save Changes'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
