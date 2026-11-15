import * as React from "react";

import { SECTIONS } from "@/data/sections";
import { RESUME_FILE, RESUME_FILENAME } from "@/data/resume";

/** The scenes a visitor actually navigates by — not the opening or the resume. */
const LINKS = SECTIONS.filter((s) =>
  ["#work", "#about", "#toolkit", "#contact"].includes(s.href),
);

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blueprint focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

/** Scrolled past this, scrolling down tucks the bar away and up brings it back. */
const HIDE_AFTER = 240;

/**
 * A slim fixed bar, so the site is navigable without knowing about the
 * right-click index. Links are plain `#hash` anchors (the router leaves those
 * to the browser) and the resume is a direct download — the scene-08 animation
 * stays as a bonus, not the only way to get the file.
 *
 * Two small motions, both written straight to the DOM from one passive scroll
 * listener (the component never re-renders): a hairline that fills with reading
 * progress, and the bar sliding away on the way down and back on the way up.
 * Reduced motion keeps the bar put and the hairline fills without easing.
 */
export function TopBar() {
  const barRef = React.useRef<HTMLElement>(null);
  const fillRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const bar = barRef.current;
    const fill = fillRef.current;
    if (!bar || !fill) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      fill.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;

      // Never hide while something inside the bar has focus.
      const hide =
        !reduced.matches &&
        y > HIDE_AFTER &&
        y > lastY + 2 &&
        !bar.contains(document.activeElement);
      if (hide || y < lastY - 2 || y <= HIDE_AFTER) {
        bar.style.transform = hide ? "translateY(-100%)" : "";
      }
      lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      ref={barRef}
      className="fixed inset-x-0 top-0 z-40 border-b border-ink/10 bg-paper/85 backdrop-blur-md transition-transform duration-300 ease-out animate-in fade-in slide-in-from-top-2 [animation-duration:700ms] motion-reduce:animate-none motion-reduce:transition-none"
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex h-12 w-full max-w-7xl items-center justify-between gap-4 px-6"
      >
        <a
          href="#opening"
          className={`font-display text-sm font-semibold tracking-tight text-ink ${FOCUS}`}
        >
          Shritej Koneru
        </a>
        <ul className="flex items-center gap-1 sm:gap-3">
          {LINKS.map((link) => (
            <li key={link.href} className="hidden sm:block">
              <a
                href={link.href}
                className={`nav-link inline-flex min-h-[44px] items-center px-2 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-ink/70 transition-colors hover:text-ink ${FOCUS}`}
              >
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <a
              href={RESUME_FILE}
              download={RESUME_FILENAME}
              className={`inline-flex items-center rounded-full bg-ink px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-paper transition duration-200 hover:bg-blueprint active:scale-95 motion-reduce:transition-none ${FOCUS}`}
            >
              Resume
            </a>
          </li>
        </ul>
      </nav>
      {/* Reading progress */}
      <span
        ref={fillRef}
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-blueprint"
      />
    </header>
  );
}
