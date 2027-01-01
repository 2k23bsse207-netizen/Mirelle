import { ArrowLeft, Clock } from 'lucide-react';
import Link from 'next/link';

interface AdminSectionPlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  plannedItems: readonly string[];
  currentCountLabel?: string;
}

export function AdminSectionPlaceholder({
  eyebrow,
  title,
  description,
  plannedItems,
  currentCountLabel,
}: AdminSectionPlaceholderProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C6A783]">
          {eyebrow}
        </p>
        <h1 className="font-serif text-[clamp(2rem,3vw,2.6rem)] leading-[1.08] tracking-[-0.015em] text-[#F2F0EC]">
          {title}
        </h1>
        <p className="max-w-[60ch] text-[14px] leading-[1.6] text-[#A5A19B]">
          {description}
        </p>
      </div>

      <div className="rounded-[20px] border border-[#242424] bg-[#121212] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C6A783]/30 bg-[#C6A783]/10 px-3.5 py-1.5 text-[11.5px] font-medium text-[#C6A783]">
            <Clock className="h-3.5 w-3.5" />
            <span>Coming in the next phase</span>
          </div>
          {currentCountLabel && (
            <span className="text-[12.5px] text-[#A5A19B] tabular-nums">
              {currentCountLabel}
            </span>
          )}
        </div>

        <div className="border-t border-[#222222] pt-5 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7D7973]">
            Planned Capabilities
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-[13.5px] text-[#D8D4CE]">
            {plannedItems.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#C6A783]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2">
          <Link
            href="/admin"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#292929] px-4 text-[13px] font-medium text-[#E6E3DD] transition-colors hover:border-[#C6A783]/60 hover:text-[#F2F0EC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Overview</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
