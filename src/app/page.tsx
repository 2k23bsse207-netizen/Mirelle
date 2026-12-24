import { HomeConversionStage } from '@/components/HomeConversionStage';
import { HomePrivacyInteractive } from '@/components/HomePrivacyInteractive';
import { HomeShapeDiscovery } from '@/components/HomeShapeDiscovery';
import { HomeStylePreviews } from '@/components/HomeStylePreviews';
import { InteractiveHero } from '@/components/InteractiveHero';
import { ScrollReveal } from '@/components/ScrollReveal';
import { EDITORIAL_PLATES } from '@/data/editorialVisuals';

const PROCESS_STEPS = [
  {
    index: '01',
    title: 'Upload or take a photo',
    description:
      'Choose a clear front-facing portrait or use guided live camera capture. Analysis never begins until you confirm your photo.',
    src: '/images/detector_framing_example_1797877640807.jpg',
    alt: 'Clear front-facing portrait centered in even natural daylight for guided framing',
    objectPosition: '50% 28%',
    showFramingGuides: true,
  },
  {
    index: '02',
    title: 'Analyze facial proportions',
    description:
      'Once confirmed, your face analysis happens privately on your device—your photo is never uploaded for analysis.',
    src: EDITORIAL_PLATES.analysisRelief.src,
    alt: EDITORIAL_PLATES.analysisRelief.alt,
    objectPosition: EDITORIAL_PLATES.analysisRelief.objectPosition,
    showFramingGuides: false,
  },
  {
    index: '03',
    title: 'Explore tailored styles',
    description:
      'Compare matched hairstyles, eyewear, and optional grooming—then preview looks with optional Virtual Try-On only after your explicit consent.',
    src: EDITORIAL_PLATES.stepCuration.src,
    alt: EDITORIAL_PLATES.stepCuration.alt,
    objectPosition: EDITORIAL_PLATES.stepCuration.objectPosition,
    showFramingGuides: false,
  },
] as const;

export default function HomePage() {
  return (
    <div className="bg-[#FAF9F6]">
      {/* 1. Editorial Hero */}
      <InteractiveHero />

      {/* 2. How Mirelle Works — refined 3-step editorial process with cohesive studio imagery */}
      <section aria-label="How Mirelle works" className="bg-[#FAF9F6] pt-4 pb-16 lg:pt-8 lg:pb-24">
        <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-12 lg:pt-16 mb-10 lg:mb-12">
              <div className="space-y-2.5 max-w-xl">
                <p className="text-[12px] font-medium tracking-[0.06em] text-[#7A6142]">
                  How Mirelle works
                </p>
                <h2 className="font-serif text-[clamp(2rem,3.2vw,2.75rem)] leading-[1.08] text-[#242522] text-balance">
                  Three quiet steps, <em className="italic text-[#B99A72]">on your terms</em>.
                </h2>
              </div>
              <p className="text-[14.5px] leading-[1.65] text-[#565752] max-w-md">
                A guided capture and review flow—nothing is analyzed or sent until you choose to proceed.
              </p>
            </div>
          </ScrollReveal>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
            {PROCESS_STEPS.map((step, idx) => (
              <li key={step.index} className="relative">
                <ScrollReveal delayMs={idx * 90} className="flex flex-col gap-5 h-full">
                  {/* Editorial numbered marker with subtle connecting hairline across columns */}
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 shrink-0 rounded-full border border-[#CBBCA6] text-[11.5px] font-semibold text-[#7A6142] tabular-nums flex items-center justify-center bg-[#FAF9F6]">
                      {step.index}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`h-px flex-1 bg-[#E5DFD5] ${
                        idx === PROCESS_STEPS.length - 1 ? 'md:opacity-45' : ''
                      }`}
                    />
                  </div>

                  {/* Cohesive 4:3 editorial photograph */}
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[#ECE7DE]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={step.src}
                      alt={step.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      style={{ objectPosition: step.objectPosition }}
                    />
                    {/* Minimal corner alignment hairlines solely on Step 01 representing capture framing */}
                    {step.showFramingGuides && (
                      <svg
                        viewBox="0 0 400 300"
                        fill="none"
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 w-full h-full"
                      >
                        <path
                          d="M112 52 H92 V72 M288 52 H308 V72 M112 248 H92 V228 M288 248 H308 V228"
                          stroke="#FAF9F6"
                          strokeWidth="1.75"
                          strokeOpacity="0.9"
                        />
                      </svg>
                    )}
                  </div>

                  <div className="space-y-2 pr-2">
                    <h3 className="font-serif text-[25px] leading-snug text-[#242522]">
                      {step.title}
                    </h3>
                    <p className="text-[14.5px] leading-[1.66] text-[#565752]">
                      {step.description}
                    </p>
                  </div>
                </ScrollReveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Face-Shape Discovery Preview */}
      <section className="bg-[#F3F0EA] py-16 lg:py-24">
        <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="space-y-2.5 max-w-xl">
                <p className="text-[12px] font-medium tracking-[0.06em] text-[#7A6142]">
                  Discover your face shape
                </p>
                <h2 className="font-serif text-[clamp(2.2rem,3.6vw,3.1rem)] leading-[1.06] text-[#242522] text-balance">
                  Six silhouettes, drawn <em className="italic text-[#B99A72]">in proportion</em>.
                </h2>
              </div>
              <p className="text-[15px] leading-[1.65] text-[#565752] max-w-md">
                Select any shape for a quick overview, or open its full guide for styling pairings.
              </p>
            </div>
            <HomeShapeDiscovery />
          </ScrollReveal>
        </div>
      </section>

      {/* 4. Explore Your Style */}
      <section id="explore-your-style" className="bg-[#FAF9F6] py-16 lg:py-24 scroll-mt-20">
        <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
          <ScrollReveal>
            <HomeStylePreviews />
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Privacy & Trust */}
      <section className="bg-[#F3F0EA] py-16 lg:py-24">
        <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
          <ScrollReveal>
            <HomePrivacyInteractive />
          </ScrollReveal>
        </div>
      </section>

      {/* 6. Final Call to Action */}
      <section className="bg-[#FAF9F6] py-16 lg:py-24">
        <div className="mx-auto max-w-[1360px] px-6 lg:px-10">
          <ScrollReveal>
            <HomeConversionStage />
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
