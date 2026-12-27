"use client";

import { useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";

interface DisclosureProps {
  title: string;
  subtitle?: string;
  meta?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  variant?: "light" | "subtle" | "dark";
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  id?: string;
}

/**
 * Accessible Level-3 progressive disclosure container styled in Mirelle's
 * porcelain, stone, forest charcoal, and champagne bronze palette.
 */
export function Disclosure({
  title,
  subtitle,
  meta,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  variant = "light",
  children,
  className = "",
  contentClassName = "",
  id,
}: DisclosureProps) {
  const reactId = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const reducedMotion = useReducedMotion();

  const isControlled = typeof controlledOpen === "boolean";
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const triggerId = id ? `${id}-trigger` : `disclosure-trigger-${reactId}`;
  const panelId = id ? `${id}-panel` : `disclosure-panel-${reactId}`;

  const toggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  const containerClasses =
    variant === "dark"
      ? "border border-[var(--background)]/15 bg-[var(--background)]/8 text-[var(--background)]"
      : variant === "subtle"
        ? "border border-[var(--border)] bg-[var(--surface)]/65 text-[var(--text)]"
        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]";

  const hoverClasses =
    variant === "dark"
      ? "hover:bg-[var(--background)]/14"
      : "hover:bg-[var(--surface-soft)]";

  const subtitleClasses =
    variant === "dark" ? "text-[var(--background)]/72" : "text-[var(--text-muted)]";

  const metaClasses =
    variant === "dark" ? "text-[var(--accent)]" : "text-[var(--accent-deep)]";

  const borderTopClasses =
    variant === "dark" ? "border-[var(--background)]/14" : "border-[var(--surface-strong)]";

  const chevronClasses =
    variant === "dark" ? "text-[var(--accent)]" : "text-[var(--accent-deep)]";

  return (
    <div className={`transition-colors ${containerClasses} ${className}`}>
      <button
        id={triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggle}
        className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] sm:px-6 ${hoverClasses}`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[14px] font-medium tracking-[0.01em] sm:text-[15px]">
              {title}
            </span>
            {meta ? (
              <span
                className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${metaClasses}`}
              >
                {meta}
              </span>
            ) : null}
          </div>
          {subtitle ? (
            <p className={`mt-1 text-[13px] leading-[1.55] ${subtitleClasses}`}>
              {subtitle}
            </p>
          ) : null}
        </div>
        <ChevronDown
          size={17}
          strokeWidth={1.6}
          aria-hidden="true"
          className={`shrink-0 transition-transform duration-200 ${chevronClasses} ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isOpen ? (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={triggerId}
            initial={reducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.24,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="overflow-hidden"
          >
            <div
              className={`border-t px-5 py-5 sm:px-6 ${borderTopClasses} ${contentClassName}`}
            >
              {children}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
