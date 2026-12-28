import { HomeConversionStage } from '@/components/HomeConversionStage';
import { HomeFaceMap } from '@/components/HomeFaceMap';
import { HomeLooksShowcase } from '@/components/HomeLooksShowcase';
import { HomePrivacyInteractive } from '@/components/HomePrivacyInteractive';
import { HomeRecommendationsShowcase } from '@/components/HomeRecommendationsShowcase';
import { HomeShapeDiscovery } from '@/components/HomeShapeDiscovery';
import { InteractiveHero } from '@/components/InteractiveHero';
import { ScrollReveal } from '@/components/ScrollReveal';

const PROCESS_STEPS = [
  {
    index: '01',
    title: 'Upload Your Photo',
    description:
      'Choose a clear front-facing portrait or capture one directly with your camera.',
    src: '/editorial/privacy_user_control_1798118870421.jpg',
    alt: 'Woman reviewing her front-facing portrait in a sunlit studio before analysis',
    objectPosition: '50% 45%',
  },
  {
    index: '02',
    title: 'Understand Your Face',
    description:
      'Mirelle measures your facial proportions locally to estimate your shape and balance.',
    src: '/editorial/privacy_ondevice_analysis_1798118869963.jpg',
    alt: 'Front-facing natural portrait with delicate facial contour mapping lines',
    objectPosition: '50% 34%',
  },
  {
    index: '03',
    title: 'Discover Your Style',
    description:
      'Get ranked hairstyles, glasses, and grooming suggestions backed by your ratios.',
    src: '/editorial/step_styling_curation_43_1798110777953.jpg',
    alt: 'Minimalist styling curation with optical frames, comb, and folded linen in natural light',
    objectPosition: '50% 56%',
  },
] as const;

export default function HomePage() {
  return (
    <div className="bg-[var(--background)]">
      {/* 1. Hero — Understand Your Face. Discover Your Style. */}
      <InteractiveHero />

      {/* 2. How Mirelle Works */}
      <section
        aria-labelledby="how-it-works-title"
        className="bg-[var(--background)] py-16 sm:py-20 lg:py-24"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 sm:mb-12">
              <div className="space-y-2.5 max-w-xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                  How Mirelle Works
                </p>
                <h2
                  id="how-it-works-title"
                  className="font-serif text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.08] text-[var(--text)]"
                >
                  Three clear steps to your look.
                </h2>
              </div>
              <p className="text-[14px] leading-[1.6] text-[var(--text-secondary)] max-w-[34ch]">
                A straightforward process built around natural photography and honest measurements.
              </p>
            </div>
          </ScrollReveal>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-9 items-start">
            {PROCESS_STEPS.map((step, idx) => (
              <li key={step.index}>
                <ScrollReveal delayMs={idx * 60} className="space-y-4">
                  <div className="aspect-[4/3] overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={step.src}
                      alt={step.alt}
                      className="h-full w-full object-cover"
                      style={{ objectPosition: step.objectPosition }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold tabular-nums tracking-[0.14em] text-[var(--accent-deep)]">
                      STEP {step.index}
                    </p>
                    <h3 className="font-serif text-[22px] leading-snug text-[var(--text)]">
                      {step.title}
                    </h3>
                    <p className="text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                      {step.description}
                    </p>
                  </div>
                </ScrollReveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Interactive Face Map — Your Features, Understood */}
      <section
        id="face-map"
        className="bg-[var(--surface)]/45 border-y border-[var(--border)]/60 py-16 sm:py-20 lg:py-24 scroll-mt-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomeFaceMap />
          </ScrollReveal>
        </div>
      </section>

      {/* 4. Discover Six Face Shapes (compact) */}
      <section
        id="face-shapes"
        className="bg-[var(--background)] py-16 sm:py-20 lg:py-24 scroll-mt-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-9">
              <div className="space-y-2.5 max-w-xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-deep)]">
                  Face Shape Guide
                </p>
                <h2 className="font-serif text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.08] text-[var(--text)]">
                  Discover six face shapes.
                </h2>
              </div>
              <p className="text-[14px] leading-[1.6] text-[var(--text-secondary)] max-w-[34ch]">
                Compare classic proportions and open the full guide for any silhouette.
              </p>
            </div>
            <HomeShapeDiscovery />
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Personalized Recommendations — Why This Style Suits You */}
      <section
        id="recommendations"
        className="bg-[var(--surface)]/45 border-y border-[var(--border)]/60 py-16 sm:py-20 lg:py-24 scroll-mt-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomeRecommendationsShowcase />
          </ScrollReveal>
        </div>
      </section>

      {/* 6. One Face, Multiple Looks */}
      <section
        id="multiple-looks"
        className="bg-[var(--background)] py-16 sm:py-20 lg:py-24 scroll-mt-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomeLooksShowcase />
          </ScrollReveal>
        </div>
      </section>

      {/* 7. Privacy & Trust */}
      <section
        id="privacy-and-trust"
        className="bg-[var(--surface)]/45 border-t border-[var(--border)]/60 py-16 sm:py-20 lg:py-24 scroll-mt-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomePrivacyInteractive />
          </ScrollReveal>
        </div>
      </section>

      {/* 8. Final CTA */}
      <section className="bg-[var(--background)] py-14 sm:py-18 lg:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 md:px-8 lg:px-10">
          <ScrollReveal>
            <HomeConversionStage />
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
