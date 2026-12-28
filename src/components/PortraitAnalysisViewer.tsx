'use client';

import { Eye, Ruler, ScanFace } from 'lucide-react';
import { ViewportBrackets } from '@/components/FacialGeometryArtwork';
import { FACE_CONTOUR_LOOPS, LANDMARK_INDICES } from '@/lib/faceGeometry';
import type {
  AnalysisOverlayMode,
  FaceAnalysisResult,
  NormalizedLandmarkPoint,
} from '@/types/styling';

interface PortraitAnalysisViewerProps {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  alt: string;
  analysis?: FaceAnalysisResult | null;
  mode: AnalysisOverlayMode;
  onModeChange?: (mode: AnalysisOverlayMode) => void;
  showModeToggle?: boolean;
  maxHeightClass?: string;
}

const MODE_OPTIONS: Array<{
  id: AnalysisOverlayMode;
  label: string;
  icon: typeof Eye;
}> = [
  { id: 'original', label: 'Original', icon: Eye },
  { id: 'landmarks', label: 'Landmarks', icon: ScanFace },
  { id: 'measurements', label: 'Measurements', icon: Ruler },
];

function toPolylinePoints(
  indices: number[],
  landmarks: NormalizedLandmarkPoint[],
  w: number,
  h: number
): string {
  return indices
    .map((idx) => {
      const lm = landmarks[idx];
      if (!lm) return '';
      return `${(lm.x * w).toFixed(1)},${(lm.y * h).toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');
}

function LabelPill({
  x,
  y,
  text,
  scale,
  accent = false,
}: {
  x: number;
  y: number;
  text: string;
  scale: number;
  accent?: boolean;
}) {
  const fontSize = Math.max(10, 12 * scale);
  const padX = fontSize * 0.6;
  const height = fontSize * 1.65;
  const estWidth = text.length * fontSize * 0.62 + padX * 2;

  return (
    <g>
      <rect
        x={x - estWidth / 2}
        y={y - height / 2}
        width={estWidth}
        height={height}
        rx={height / 2}
        fill={accent ? 'var(--accent)' : 'rgba(36, 37, 34, 0.88)'}
        stroke={accent ? 'var(--text)' : 'rgba(250, 249, 246, 0.25)'}
        strokeWidth={Math.max(0.8, scale)}
      />
      <text
        x={x}
        y={y + fontSize * 0.34}
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight="700"
        fill={accent ? 'var(--text)' : 'var(--background)'}
        fontFamily="var(--font-sans), sans-serif"
      >
        {text}
      </text>
    </g>
  );
}

export function PortraitAnalysisViewer({
  imageUrl,
  imageWidth,
  imageHeight,
  alt,
  analysis,
  mode,
  onModeChange,
  showModeToggle = true,
  maxHeightClass = 'max-h-[540px]',
}: PortraitAnalysisViewerProps) {
  const canOverlay = Boolean(analysis && analysis.landmarks.length > 0);
  const activeMode: AnalysisOverlayMode = canOverlay ? mode : 'original';

  // Scale stroke widths & label pills proportionally to image dimensions so lines stay crisp at any resolution
  const faceSpan = analysis
    ? Math.max(analysis.faceBox.width, analysis.faceBox.height)
    : Math.min(imageWidth, imageHeight);
  const unit = Math.max(0.7, faceSpan / 320);

  return (
    <div className="space-y-4">
      <div className="relative rounded-[28px] bg-[var(--surface)] p-4 sm:p-6 flex items-center justify-center">
        <ViewportBrackets color="rgba(198, 167, 131, 0.55)" size={18} />

        {/* Tightly fitted aspect container ensures SVG coordinates stay pixel-locked to the rendered image at every breakpoint */}
        <div
          className={`relative w-full ${maxHeightClass} mx-auto rounded-2xl overflow-hidden`}
          style={{
            aspectRatio: `${imageWidth} / ${imageHeight}`,
            maxWidth: `calc(540px * ${imageWidth / imageHeight})`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            className="block w-full h-full object-cover select-none"
          />

          {analysis && activeMode !== 'original' && (
            <svg
              viewBox={`0 0 ${imageWidth} ${imageHeight}`}
              preserveAspectRatio="xMidYMid meet"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-label={
                activeMode === 'landmarks'
                  ? `Detected ${analysis.measurements.landmarksCount} facial landmarks overlay`
                  : 'Measured facial proportion caliper overlay'
              }
            >
              {activeMode === 'landmarks' && (
                <g>
                  {/* Soft darkening veil strictly so fine mesh reads clearly on bright portraits */}
                  <rect
                    x="0"
                    y="0"
                    width={imageWidth}
                    height={imageHeight}
                    fill="rgba(36, 37, 34, 0.14)"
                  />

                  {/* Subtle canonical facial mesh points (all detected landmarks) */}
                  {analysis.landmarks.map((lm, i) => {
                    // Draw every landmark delicately; highlight key anatomical nodes slightly brighter
                    const isKey = i === 10 || i === 152 || i === 234 || i === 454 || i === 54 || i === 284 || i === 172 || i === 397;
                    return (
                      <circle
                        key={i}
                        cx={lm.x * imageWidth}
                        cy={lm.y * imageHeight}
                        r={isKey ? 3.2 * unit : 1.05 * unit}
                        fill={isKey ? 'var(--accent)' : 'var(--background)'}
                        stroke={isKey ? 'var(--text)' : 'none'}
                        strokeWidth={isKey ? 0.9 * unit : 0}
                        opacity={isKey ? 0.98 : 0.62}
                      />
                    );
                  })}

                  {/* Minimalist editorial anatomical contour lines */}
                  {Object.entries(FACE_CONTOUR_LOOPS).map(([name, indices]) => (
                    <polyline
                      key={name}
                      points={toPolylinePoints(
                        indices,
                        analysis.landmarks,
                        imageWidth,
                        imageHeight
                      )}
                      fill="none"
                      stroke={name === 'faceOval' ? 'var(--accent)' : 'rgba(250, 249, 246, 0.78)'}
                      strokeWidth={name === 'faceOval' ? 2.1 * unit : 1.15 * unit}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>
              )}

              {activeMode === 'measurements' && (() => {
                const a = analysis.measurements.anchors;
                const pt = (p: NormalizedLandmarkPoint) => ({
                  x: p.x * imageWidth,
                  y: p.y * imageHeight,
                });

                const fhTop = pt(a.foreheadTop);
                const brow = pt(a.browCenter);
                const nose = pt(a.noseBase);
                const chin = pt(a.chin);
                const fhL = pt(a.foreheadLeft);
                const fhR = pt(a.foreheadRight);
                const cbL = pt(a.cheekLeft);
                const cbR = pt(a.cheekRight);
                const jwL = pt(a.jawLeft);
                const jwR = pt(a.jawRight);

                const lineStroke = 2.1 * unit;
                const backingStroke = 4.2 * unit;
                const nodeR = 4.2 * unit;
                const offsetSide = 22 * unit;

                return (
                  <g>
                    <rect
                      x="0"
                      y="0"
                      width={imageWidth}
                      height={imageHeight}
                      fill="rgba(36, 37, 34, 0.16)"
                    />

                    {/* Subtle face oval perimeter for context */}
                    <polyline
                      points={toPolylinePoints(
                        FACE_CONTOUR_LOOPS.faceOval,
                        analysis.landmarks,
                        imageWidth,
                        imageHeight
                      )}
                      fill="none"
                      stroke="rgba(250, 249, 246, 0.45)"
                      strokeWidth={1.1 * unit}
                    />

                    {/* Vertical facial centreline through detected central landmarks (forehead top → brow → nose base → chin) */}
                    <polyline
                      points={`${fhTop.x.toFixed(1)},${fhTop.y.toFixed(1)} ${brow.x.toFixed(1)},${brow.y.toFixed(1)} ${nose.x.toFixed(1)},${nose.y.toFixed(1)} ${chin.x.toFixed(1)},${chin.y.toFixed(1)}`}
                      fill="none"
                      stroke="rgba(36,37,34,0.34)"
                      strokeWidth={2.8 * unit}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <polyline
                      points={`${fhTop.x.toFixed(1)},${fhTop.y.toFixed(1)} ${brow.x.toFixed(1)},${brow.y.toFixed(1)} ${nose.x.toFixed(1)},${nose.y.toFixed(1)} ${chin.x.toFixed(1)},${chin.y.toFixed(1)}`}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={1.45 * unit}
                      strokeDasharray={`${4.5 * unit} ${3.5 * unit}`}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Forehead span (FH) */}
                    <line x1={fhL.x} y1={fhL.y} x2={fhR.x} y2={fhR.y} stroke="rgba(36,37,34,0.48)" strokeWidth={backingStroke} />
                    <line x1={fhL.x} y1={fhL.y} x2={fhR.x} y2={fhR.y} stroke="var(--background)" strokeWidth={lineStroke} />
                    <circle cx={fhL.x} cy={fhL.y} r={nodeR * 0.85} fill="var(--text)" stroke="var(--background)" strokeWidth={1.3 * unit} />
                    <circle cx={fhR.x} cy={fhR.y} r={nodeR * 0.85} fill="var(--text)" stroke="var(--background)" strokeWidth={1.3 * unit} />
                    <LabelPill
                      x={Math.min(imageWidth - 24 * unit, fhR.x + offsetSide)}
                      y={fhR.y}
                      text="FH"
                      scale={unit}
                    />

                    {/* Cheekbone span (CB) — primary widest baseline */}
                    <line x1={cbL.x} y1={cbL.y} x2={cbR.x} y2={cbR.y} stroke="rgba(36,37,34,0.52)" strokeWidth={backingStroke * 1.15} />
                    <line x1={cbL.x} y1={cbL.y} x2={cbR.x} y2={cbR.y} stroke="var(--accent)" strokeWidth={lineStroke * 1.25} />
                    <circle cx={cbL.x} cy={cbL.y} r={nodeR} fill="var(--accent)" stroke="var(--text)" strokeWidth={1.4 * unit} />
                    <circle cx={cbR.x} cy={cbR.y} r={nodeR} fill="var(--accent)" stroke="var(--text)" strokeWidth={1.4 * unit} />
                    <LabelPill
                      x={Math.min(imageWidth - 24 * unit, cbR.x + offsetSide)}
                      y={cbR.y}
                      text="CB"
                      scale={unit}
                      accent
                    />

                    {/* Jawline span (JW) */}
                    <line x1={jwL.x} y1={jwL.y} x2={jwR.x} y2={jwR.y} stroke="rgba(36,37,34,0.48)" strokeWidth={backingStroke} />
                    <line x1={jwL.x} y1={jwL.y} x2={jwR.x} y2={jwR.y} stroke="var(--background)" strokeWidth={lineStroke} />
                    <circle cx={jwL.x} cy={jwL.y} r={nodeR * 0.85} fill="var(--text)" stroke="var(--background)" strokeWidth={1.3 * unit} />
                    <circle cx={jwR.x} cy={jwR.y} r={nodeR * 0.85} fill="var(--text)" stroke="var(--background)" strokeWidth={1.3 * unit} />
                    <LabelPill
                      x={Math.min(imageWidth - 24 * unit, jwR.x + offsetSide)}
                      y={jwR.y}
                      text="JW"
                      scale={unit}
                    />

                    {/* Bilateral lower-face contour angle rays (cheek → jaw → chin) */}
                    {analysis.measurements.lowerFaceContourAngleDeg !== null && (() => {
                      const lmCL = analysis.landmarks[LANDMARK_INDICES.chinLeft];
                      const lmCR = analysis.landmarks[LANDMARK_INDICES.chinRight];
                      const chinSpan = lmCL && lmCR ? { l: pt(lmCL), r: pt(lmCR) } : null;
                      return (
                        <g>
                          <polyline
                            points={`${cbL.x.toFixed(1)},${cbL.y.toFixed(1)} ${jwL.x.toFixed(1)},${jwL.y.toFixed(1)} ${chin.x.toFixed(1)},${chin.y.toFixed(1)}`}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth={1.35 * unit}
                            strokeDasharray={`${3.5 * unit} ${3 * unit}`}
                            opacity={0.9}
                          />
                          <polyline
                            points={`${cbR.x.toFixed(1)},${cbR.y.toFixed(1)} ${jwR.x.toFixed(1)},${jwR.y.toFixed(1)} ${chin.x.toFixed(1)},${chin.y.toFixed(1)}`}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth={1.35 * unit}
                            strokeDasharray={`${3.5 * unit} ${3 * unit}`}
                            opacity={0.9}
                          />
                          <LabelPill
                            x={Math.min(imageWidth - 30 * unit, jwR.x + offsetSide * 1.15)}
                            y={jwR.y + 20 * unit}
                            text={`${analysis.measurements.lowerFaceContourAngleDeg}°`}
                            scale={unit * 0.85}
                            accent
                          />
                          {chinSpan && (
                            <>
                              <line
                                x1={chinSpan.l.x}
                                y1={chinSpan.l.y}
                                x2={chinSpan.r.x}
                                y2={chinSpan.r.y}
                                stroke="rgba(36,37,34,0.46)"
                                strokeWidth={backingStroke * 0.8}
                              />
                              <line
                                x1={chinSpan.l.x}
                                y1={chinSpan.l.y}
                                x2={chinSpan.r.x}
                                y2={chinSpan.r.y}
                                stroke="var(--background)"
                                strokeWidth={lineStroke * 0.85}
                              />
                              <circle cx={chinSpan.l.x} cy={chinSpan.l.y} r={nodeR * 0.65} fill="var(--text)" stroke="var(--background)" strokeWidth={1 * unit} />
                              <circle cx={chinSpan.r.x} cy={chinSpan.r.y} r={nodeR * 0.65} fill="var(--text)" stroke="var(--background)" strokeWidth={1 * unit} />
                              <LabelPill
                                x={(chinSpan.l.x + chinSpan.r.x) / 2}
                                y={Math.min(imageHeight - 16 * unit, chin.y + 18 * unit)}
                                text="CT"
                                scale={unit * 0.82}
                              />
                            </>
                          )}
                        </g>
                      );
                    })()}

                    {/* Left-side vertical thirds bracket markers (U / M / L) */}
                    <circle cx={fhTop.x} cy={fhTop.y} r={nodeR * 0.78} fill="var(--accent)" stroke="var(--text)" strokeWidth={1.1 * unit} />
                    <circle cx={brow.x} cy={brow.y} r={nodeR * 0.6} fill="var(--background)" stroke="var(--text)" strokeWidth={unit} />
                    <circle cx={nose.x} cy={nose.y} r={nodeR * 0.6} fill="var(--background)" stroke="var(--text)" strokeWidth={unit} />
                    <circle cx={chin.x} cy={chin.y} r={nodeR * 0.78} fill="var(--accent)" stroke="var(--text)" strokeWidth={1.1 * unit} />

                    <LabelPill
                      x={Math.max(24 * unit, cbL.x - offsetSide * 1.15)}
                      y={(fhTop.y + brow.y) / 2}
                      text={`${Math.round(analysis.measurements.verticalThirds.upper)}%`}
                      scale={unit * 0.9}
                    />
                    <LabelPill
                      x={Math.max(24 * unit, cbL.x - offsetSide * 1.15)}
                      y={(brow.y + nose.y) / 2}
                      text={`${Math.round(analysis.measurements.verticalThirds.middle)}%`}
                      scale={unit * 0.9}
                    />
                    <LabelPill
                      x={Math.max(24 * unit, cbL.x - offsetSide * 1.15)}
                      y={(nose.y + chin.y) / 2}
                      text={`${Math.round(analysis.measurements.verticalThirds.lower)}%`}
                      scale={unit * 0.9}
                    />
                  </g>
                );
              })()}
            </svg>
          )}
        </div>
      </div>

      {/* View mode switcher */}
      {showModeToggle && canOverlay && onModeChange && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex w-full sm:w-auto sm:inline-flex items-center gap-1 rounded-full bg-[var(--surface)] p-1"
            role="tablist"
            aria-label="Portrait visualization mode"
          >
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onModeChange(opt.id)}
                  className={`flex-1 sm:flex-initial justify-center px-2.5 sm:px-4 py-2 rounded-full text-[11.5px] sm:text-[12.5px] font-medium inline-flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text)] ${
                    active
                      ? 'bg-[var(--text)] text-[var(--background)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                  {opt.label}
                </button>
              );
            })}
          </div>

          {analysis && (
            <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
              {analysis.measurements.landmarksCount} landmarks · {analysis.delegate} runtime
            </p>
          )}
        </div>
      )}

      {showModeToggle && canOverlay && activeMode === 'measurements' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11.5px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            <strong className="text-[var(--text)]">CB</strong> Cheekbone baseline (1.00×)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--text)]" aria-hidden="true" />
            <strong className="text-[var(--text)]">FH</strong> Forehead span
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--text)]" aria-hidden="true" />
            <strong className="text-[var(--text)]">JW</strong> Jawline span
          </span>
          {analysis && analysis.measurements.lowerFaceContourAngleDeg !== null && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--text)]" aria-hidden="true" />
                <strong className="text-[var(--text)]">CT</strong> Chin taper span
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-[var(--accent)]" aria-hidden="true" />
                Contour angle ({analysis.measurements.lowerFaceContourAngleDeg}°)
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--surface-strong)] border border-[var(--text-muted)]" aria-hidden="true" />
            Vertical thirds (%)
          </span>
        </div>
      )}
    </div>
  );
}
