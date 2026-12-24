import Link from 'next/link';
import { CaliperRule } from './FacialGeometryArtwork';

export function Footer() {
  return (
    <footer className="bg-[#F3F0EA] text-[#242522]">
      <div className="mx-auto max-w-[1360px] px-6 lg:px-10 pt-20 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-16">
          <div className="md:col-span-5 space-y-5">
            <Link
              href="/"
              className="font-serif text-[44px] leading-none tracking-[0.01em] text-[#242522] inline-block"
            >
              Mirelle
            </Link>
            <p className="text-[14.5px] leading-[1.7] text-[#565752] max-w-sm">
              A modern beauty-technology studio dedicated to understanding facial proportions and matching hairstyles, eyewear, and grooming with clarity.
            </p>
            <div className="max-w-[170px] pt-1">
              <CaliperRule color="#B99A72" />
            </div>
          </div>

          <div className="md:col-span-2 md:col-start-7 space-y-4">
            <h4 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#7A6142]">
              Studio
            </h4>
            <ul className="space-y-3 text-[14px] text-[#242522]">
              <li>
                <Link href="/detector" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Photo Detector
                </Link>
              </li>
              <li>
                <Link href="/results" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Results &amp; Brief
                </Link>
              </li>
              <li>
                <Link href="/guides" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Shape Library
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-4">
            <h4 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#7A6142]">
              Styling
            </h4>
            <ul className="space-y-3 text-[14px] text-[#242522]">
              <li>
                <Link href="/hairstyles" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Hairstyles
                </Link>
              </li>
              <li>
                <Link href="/glasses?tab=eyewear" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Glasses
                </Link>
              </li>
              <li>
                <Link href="/glasses?tab=beards" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Beard &amp; Grooming
                </Link>
              </li>
              <li>
                <Link href="/try-on" className="editorial-link inline-block hover:text-[#7A6142] transition-colors">
                  Virtual Try-On
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-4">
            <h4 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#7A6142]">
              Privacy
            </h4>
            <p className="text-[13.5px] leading-[1.65] text-[#565752]">
              Face analysis runs privately on your device. Optional Virtual Try-On sends your selected photo to Google Gemini only after your explicit consent, and Mirelle never saves it.
            </p>
          </div>
        </div>

        <div className="mt-16 pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[12.5px] text-[#6C6D67]">
          <p>© {new Date().getFullYear()} Mirelle. Editorial face proportion &amp; styling studio.</p>
          <p>Private on-device analysis · Optional Virtual Try-On</p>
        </div>
      </div>
    </footer>
  );
}
