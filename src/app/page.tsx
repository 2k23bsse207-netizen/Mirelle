import { ArrowRight } from 'lucide-react';
import { HomeConversionStage } from '@/components/HomeConversionStage';
import { HomePrivacyInteractive } from '@/components/HomePrivacyInteractive';
import { HomeShapeDiscovery } from '@/components/HomeShapeDiscovery';
import { HomeStylePreviews } from '@/components/HomeStylePreviews';
import { InteractiveHero } from '@/components/InteractiveHero';
import { ScrollReveal } from '@/components/ScrollReveal';
import { SectionBackdrop } from '@/components/SectionBackdrop';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

const PROCESS_STEPS = [
  {
    index: '01',
    title: 'Upload or take a photo',
    description:
      'Choose an image or use your camera for instant analysis.',
    src: '/images/detector_framing_example_1797877640807.jpg',
    alt: 'Clear front-facing portrait centered in even natural daylight for guided framing',
    objectPosition: '50% 28%',
    showFramingGuides: true,
  },
  {
    index: '02',
    title: 'Analyze facial proportions',
    description:
      'Get detailed measurements and shape classification.',
    src: EDITORIAL_PLATES.analysisRelief.src,
    alt: EDITORIAL_PLATES.analysisRelief.alt,
    objectPosition: EDITORIAL_PLATES.analysisRelief.objectPosition,
    showFramingGuides: false,
  },
  {
    index: '03',
    title: 'Explore tailored styles',
    description:
      'Discover hairstyles, glasses and grooming styles that suit you.',
    src: EDITORIAL_PLATES.stepCuration.src,
    alt: EDITORIAL_PLATES.stepCuration.alt,
    objectPosition: EDITORIAL_PLATES.stepCuration.objectPosition,
    showFramingGuides: false,
  },
] as const;

export default function HomePage() {
  return (
    <div className="bg-[var(--background)]">
      {/* 1. Editorial Hero */}
      <InteractiveHero />

      {/* 2. How It Works — 3-step horizontal flow with corner numbered badges & arrows */}
      <section
        aria-label="How it works"
        className="relative overflow-hidden bg-[var(--background)] py-14 sm:py-16 lg:py-22"
      >
        <SectionBackdrop variant="steps" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 lg:mb-12">
              <div className="space-y-2.5 max-w-xl">
                <div className="flex items-center gap-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
                    How It Works
                  </p>
                  <span aria-hidden="true" className="h-px w-12 bg-[var(--accent)]/40" />
                </div>
                <h2 className="font-serif text-[clamp(2rem,3.4vw,2.85rem)] leading-[1.07] text-[var(--text)]">
                  Three quiet steps,
                  <br />
                  <em className="italic text-[var(--accent)]">on your terms.</em>
                </h2>
              </div>
              <p className="text-[13.5px] leading-[1.65] text-[var(--text-secondary)] max-w-[290px]">
                A simple process to uncover your unique features and find your ideal style.
              </p>
            </div>
          </ScrollReveal>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-9 items-start pt-2">
            {PROCESS_STEPS.map((step, idx) => (
              <li key={step.index} className="relative">
                <ScrollReveal delayMs={idx * 80} className="flex flex-col gap-4">
                  <div className="relative">
                    {/* Circular numbered badge perched on top-left corner edge */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-3 left-2.5 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--accent)] bg-[var(--cta-bg)] text-[10.5px] font-semibold text-[var(--cta-fg)] tabular-nums shadow-sm"
                    >
                      {step.index}
                    </span>

                    {/* Rounded 4:3 image container */}
                    <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--surface-strong)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={step.src}
                        alt={step.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        style={{ objectPosition: step.objectPosition }}
                      />
                      {step.showFramingGuides && (
                        <svg
                          viewBox="0 0 400 250"
                          fill="none"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 w-full h-full"
                        >
                          <path
                            d="M126 38 H108 V56 M274 38 H292 V56 M126 212 H108 V194 M274 212 H292 V194"
                            stroke="rgba(255,255,255,0.85)"
                            strokeWidth="1.6"
                          />
                        </svg>
                      )}
                    </div>

                    {/* Subtle connecting arrow between cards on desktop */}
                    {idx < PROCESS_STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="hidden md:flex absolute -right-[22px] lg:-right-[26px] top-1/2 -translate-y-1/2 z-20 items-center justify-center text-[var(--accent)] opacity-70"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 px-0.5 pt-1">
                    <h3 className="font-serif text-[21px] leading-snug text-[var(--text)]">
                      {step.title}
                    </h3>
                    <p className="text-[13px] leading-[1.6] text-[var(--text-secondary)]">
                      {step.description}
                    </p>
                  </div>
                </ScrollReveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Discover Face Shape — Interactive Six Silhouettes */}
      <section className="relative overflow-hidden bg-[var(--shape-section-bg)] py-14 sm:py-16 lg:py-22 border-y border-[var(--border)]/50">
        <SectionBackdrop variant="shapes" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-9">
              <div className="space-y-2.5 max-w-xl">
                <div className="flex items-center gap-3">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-deep)]">
                    Discover Face Shape
                  </p>
                  <span aria-hidden="true" className="h-px w-12 bg-[var(--accent)]/40" />
                </div>
                <h2 className="font-serif text-[clamp(2rem,3.6vw,2.95rem)] leading-[1.06] text-[var(--text)]">
                  Six silhouettes,
                  <br />
                  drawn <em className="italic text-[var(--accent)]">in proportion.</em>
                </h2>
              </div>
              <p className="text-[13.5px] leading-[1.65] text-[var(--text-secondary)] max-w-[290px]">
                Select from the shapes below or see your analysis in detail.
              </p>
            </div>
            <HomeShapeDiscovery />
          </ScrollReveal>
        </div>
      </section>

      {/* 4. Explore Styles */}
      <section
        id="explore-your-style"
        className="relative overflow-hidden bg-[var(--background)] py-14 sm:py-16 lg:py-22 scroll-mt-20"
      >
        <SectionBackdrop variant="styles" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomeStylePreviews />
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Privacy & Trust */}
      <section
        id="privacy-and-trust"
        className="relative overflow-hidden bg-[var(--surface)]/50 pt-14 sm:pt-16 lg:pt-22 pb-10 border-t border-[var(--border)]/50 scroll-mt-20"
      >
        <SectionBackdrop variant="privacy" />
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomePrivacyInteractive />
          </ScrollReveal>
        </div>
      </section>

      {/* 6. Ready to Explore CTA Banner */}
      <section className="relative overflow-hidden bg-[var(--background)] pt-6 pb-14 sm:pb-16 lg:pb-20">
        <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomeConversionStage />
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
