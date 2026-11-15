import { Suspense, lazy, useState } from "react";

import { revealClass, useInView } from "@/components/case-study/use-in-view";
import { AboutJourney } from "@/components/sections/about-journey";
import { FeaturedProjects } from "@/components/sections/featured-projects";
import { IntroAbout } from "@/components/sections/intro-about";
import { ResumeImpact } from "@/components/sections/resume-impact";
import { TechnicalToolkit } from "@/components/sections/technical-toolkit";
import { SectionMenu } from "@/components/section-menu";
import { SiteFooter } from "@/components/site-footer";
import { TopBar } from "@/components/top-bar";
import BlueprintInkReveal from "@/components/ui/blueprint-ink-reveal";
import InkReveal from "@/components/ui/ink-reveal";
import { usePageTitle } from "@/lib/router";

// The two heaviest canvases (the skyline, and the globe with d3 + topojson) load
// after first paint. Each fallback reserves the scene's footprint and keeps its
// anchor, so a #hash jump and the page height do not move when the chunk lands.
const OpenSourceActivity = lazy(() =>
  import("@/components/sections/open-source-activity").then((m) => ({
    default: m.OpenSourceActivity,
  })),
);
const ContactWithGlobeDemo = lazy(
  () => import("@/components/contact-with-globe-demo"),
);

/** Blueprint paper (#F2F0E9) — stable reference so the canvas never re-inits. */
const MASK_COLOR: [number, number, number] = [242, 240, 233];

/** Two stacked lines on every width; the component condenses each line. */
const NAME_WORDMARK = "SHRITEJ\nKONERU";

/**
 * The home page.
 *
 * Scene 1 — interactive ink reveal over a photograph.
 * Scene 2 — blueprint ink reveal hero: the name is drafted as an outline plate
 *           and uncovered as solid type under the pointer, then the about block
 *           (`intro-about.tsx`) closes the plate before the work begins.
 * Scene 3 — the Works Wheel, in `featured-projects.tsx`.
 * Scene 4 — the contribution skyline, in `open-source-activity.tsx`.
 * Scene 5 — about and the journey timeline, in `about-journey.tsx`.
 * Scene 6 — the technical toolkit, in `technical-toolkit.tsx`.
 * Scene 7 — contact, with the wireframe globe and the message form, in
 *           `src/components/ui/contact-with-globe.tsx`.
 * Scene 8 — the resume, dropped onto the drawing, in `resume-impact.tsx`.
 *
 * Every scene but 4 sits on the same blueprint-paper field (#F2F0E9), so the
 * hand-offs are scrolls rather than colour cuts. Scene 4 is the one dark plate,
 * inverting to ink (#111318) and back.
 *
 * The page's only landmark outside `<main>` is `@/components/site-footer`: an
 * index of all eight scenes, and the way back to the top. The summary of who
 * this is lives in scene 2's about block, not down here.
 *
 * The work itself now lives on its own page — one per project, at
 * `/work/<slug>` — so the wheel and the cards beneath it open a project rather
 * than scrolling past a summary of it. See `src/pages/project.tsx`.
 */
export function HomePage() {
  const [hasInteracted, setHasInteracted] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const { ref: heroCopyRef, inView: heroCopyIn } = useInView<HTMLDivElement>({
    threshold: 0.4,
  });

  usePageTitle("Shritej Koneru");

  return (
    <>
      <TopBar />
      <main className="w-full">
        {/* ---------------------------------------------------------------- */}
        {/* Scene 1 — ink reveal                                              */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="opening"
          aria-label="Opening"
          className="relative h-[100svh] w-full overflow-hidden bg-background"
          onMouseMove={() => setHasInteracted((prev) => prev || true)}
          onTouchStart={() => setHasInteracted((prev) => prev || true)}
        >
          <img
            src="/images/campus-park-intro.jpg"
            alt="Shritej Koneru standing in a campus park"
            className="absolute inset-0 h-full w-full object-cover object-center"
            draggable={false}
          />

          {/* The brush wipes the ink away at the source component's own speed; the
              uncovered photo then holds for `lifetime` before the ink fades back. */}
          <InkReveal
            maskColor={MASK_COLOR}
            brushSize={150}
            // Revealed area stays uncovered for 10s, then fades back to ink.
            lifetime={10000}
            cleared={revealed}
          />

          {/* Who this is, readable before any interaction — the ink hides the
              photo, so without this the first screen is blank paper. It fades
              with the hint once the reader starts wiping. */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2 px-6 text-center transition-opacity duration-700 ${
              hasInteracted || revealed ? "opacity-0" : "opacity-100"
            }`}
          >
            <p className="animate-in fade-in slide-in-from-bottom-3 fill-mode-backwards font-display text-4xl font-semibold tracking-tight text-ink [animation-duration:900ms] motion-reduce:animate-none sm:text-6xl">
              Shritej Koneru
            </p>
            <p className="mt-3 animate-in fade-in slide-in-from-bottom-2 fill-mode-backwards font-mono [animation-delay:200ms] [animation-duration:900ms] motion-reduce:animate-none text-[11px] font-medium uppercase tracking-[0.3em] text-ink/70 sm:text-xs">
              Computer Science Student · Developer · Builder
            </p>
          </div>

          <div
            className={`pointer-events-none absolute inset-x-0 bottom-10 z-30 flex justify-center transition-opacity duration-700 ${
              hasInteracted || revealed ? "opacity-0" : "opacity-100"
            }`}
          >
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="pointer-events-auto rounded-full border border-ink/20 bg-paper/70 px-5 py-2 font-mono text-[11px] uppercase tracking-[0.3em] text-ink/70 backdrop-blur-sm transition-colors hover:border-ink/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blueprint focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              Move to uncover
            </button>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Scene 2 — blueprint ink reveal hero                               */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="hero"
          aria-label="Introduction"
          className="relative isolate flex min-h-[100svh] w-full flex-col overflow-hidden bg-background"
        >
          {/* Engineering grid — restrained, non-interactive backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(17,19,24,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(17,19,24,0.05) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          {/* The scene's eyebrow, in the same form as every other plate, with the
              drawing's own revision stamp kept on the right of the row. On a
              phone the two will not sit on one line — the label alone is 172px
              and the stamp 334px against a 327px content box — so the row stacks
              there and the stamp drops to its short form rather than wrapping
              mid-phrase. */}
          <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-1 px-6 py-5 font-mono text-[11px] uppercase tracking-[0.32em] sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <span className="text-blueprint">02 / Introduction</span>
            <span className="text-ink/60">
              <span className="sm:hidden">Rev 02 · 2026</span>
              <span className="hidden sm:inline">
                Digital Blueprint · Rev 02 · 2026
              </span>
            </span>
          </div>

          {/* Plate + supporting copy, vertically centred */}
          <div className="relative z-10 flex flex-1 flex-col justify-center py-6">
            <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-8">
              <h1 className="sr-only">
                Shritej Koneru — Computer Science Student, Developer and Builder
              </h1>

              <BlueprintInkReveal
                wordmark={NAME_WORDMARK}
                inkRadius={190}
                showCoordinates
                // pan-y keeps vertical scrolling on touch; a tap still reveals.
                className="[touch-action:pan-y]"
              />

              {/* The standfirst, the line and the buttons arrive one after the
                  other once the plate is on screen. */}
              <div
                ref={heroCopyRef}
                className="mx-auto mt-10 flex max-w-2xl flex-col items-center gap-5 text-center sm:mt-12"
              >
                {/* The plate's standfirst. It was 10px at `ink/55`, which is
                    under the floor the page keeps for mono that is meant to be
                    read, so it is 11px at `ink/60` and `font-medium` — small,
                    but legible on the paper at any zoom. */}
                <p
                  {...revealClass(
                    heroCopyIn,
                    0,
                    "font-mono text-[11px] font-medium uppercase tracking-[0.3em] text-ink/60",
                  )}
                >
                  Computer Science Student · Developer · Builder
                </p>
                <p
                  {...revealClass(
                    heroCopyIn,
                    140,
                    "font-display text-xl leading-tight text-ink sm:text-2xl",
                  )}
                >
                  Turning ideas into working software.
                </p>

                <div
                  {...revealClass(
                    heroCopyIn,
                    280,
                    "mt-2 flex flex-col items-center gap-3 sm:flex-row sm:gap-4",
                  )}
                >
                  <a
                    href="#work"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-7 py-3 font-mono text-[11px] uppercase tracking-[0.25em] text-paper transition duration-200 hover:-translate-y-0.5 hover:bg-blueprint active:translate-y-0 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blueprint focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    Explore Projects
                  </a>
                  {/* Named for the scene it opens, like the index names it:
                      scene 05 is the journey. "About Me" would now collide
                      with the about block directly below this row. */}
                  <a
                    href="#about"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-ink/25 px-7 py-3 font-mono text-[11px] uppercase tracking-[0.25em] text-ink/80 transition duration-200 hover:-translate-y-0.5 hover:border-ink hover:text-ink active:translate-y-0 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blueprint focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    Journey
                  </a>
                </div>
              </div>

              {/* The summary that used to close the page, under the name it
                  belongs to and before the work it explains — the plate's last
                  block, so the reader meets it on the way in. */}
              <IntroAbout />
            </div>
          </div>

          {/* Scroll indicator */}
          <div className="relative z-10 flex justify-center pb-6">
            <span className="flex flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-ink/40">
              Scroll
              <svg
                width="14"
                height="16"
                viewBox="0 0 14 16"
                fill="none"
                aria-hidden="true"
                className="animate-bounce"
              >
                <path
                  d="M7 1v13M2 9l5 5 5-5"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Featured Projects — dynamic Works Wheel over the central data file */}
        {/* ---------------------------------------------------------------- */}
        <FeaturedProjects />

        {/* ---------------------------------------------------------------- */}
        {/* Scene 04 — contribution skyline over the live GitHub history       */}
        {/* ---------------------------------------------------------------- */}
        <Suspense
          fallback={
            <section id="open-source" className="min-h-[100svh] bg-ink" />
          }
        >
          <OpenSourceActivity />
        </Suspense>

        {/* ---------------------------------------------------------------- */}
        {/* Scene 05 — about and the journey timeline                          */}
        {/* ---------------------------------------------------------------- */}
        <AboutJourney />

        {/* ---------------------------------------------------------------- */}
        {/* Scene 06 — the technical toolkit                                   */}
        {/* ---------------------------------------------------------------- */}
        <TechnicalToolkit />

        {/* ---------------------------------------------------------------- */}
        {/* Scene 07 — contact, with the wireframe globe and the message form  */}
        {/* ---------------------------------------------------------------- */}
        <div id="contact">
          <Suspense fallback={<div className="min-h-[100svh]" />}>
            <ContactWithGlobeDemo />
          </Suspense>
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Scene 08 — the resume, dropped onto the drawing                  */}
        {/* ---------------------------------------------------------------- */}
        <ResumeImpact />
      </main>

      {/* The page's close — a landmark outside `<main>`, not a scene. */}
      <SiteFooter />

      {/* The index on right-click. Also outside `<main>`, and outside anything
          that carries a transform. */}
      <SectionMenu />
    </>
  );
}

export default HomePage;
