import * as React from "react";
import gsap from "gsap";

import {
  CRACK_BRANCHES,
  CRACK_SIGNALS,
  CRACK_VIEWBOX,
} from "@/components/ui/impact-cracks";
import { RESUME_FILENAME, RESUME_FILE } from "@/data/resume";

/**
 * Scene 08 — the resume, dropped onto the drawing.
 *
 * The scene sits on the same blueprint paper as the rest of the page, over the
 * same 48px ink module, so it reads as one more plate on the drawing rather
 * than a room of its own. At rest the page hovers over its own shadow,
 * breathing, and tips toward the pointer; the button and a status line sit in
 * the clear ground under it. Pressing the button winds the page up and throws
 * it out through the top of the stage, drops it back onto a floor that has
 * arrived underneath, cracks the ground at the point of impact, hands the real
 * PDF to the browser about two seconds after the press, stamps the page, holds
 * briefly, and then lifts the page back to its hover so it can be run again.
 *
 * ## Why this is not WebGL
 *
 * The brief allowed Three.js or React Three Fiber "if the existing project
 * supports it". It does not — the project carries `gsap` and `motion` and no 3D
 * runtime at all — and adding one would put roughly 150 KB over the wire,
 * gzipped, on a bundle that already warns at the 500 KB mark, for a scene whose
 * 3D content is a single flat page and a floor. CSS 3D does the whole job: the
 * page falls under a `perspective` parent with `preserve-3d`, and the floor is
 * a flattened ellipse in the same projection. The shadows, the tilt and the
 * landing are real projection, not an imitation of it.
 *
 * ## One plane
 *
 * The floor, the crack field, the scuff the break leaves and the ring it pushes
 * outward are all children of the same layer, and that layer is the one
 * carrying the vertical squash that stands in for the floor's foreshortening. So
 * they lean together and stay registered to one another, and the floor, the
 * field, the ring and the scuff can never drift apart.
 *
 * ## On paper
 *
 * Everything the break throws is ink. The cracks that open in the ground, the
 * ring it pushes out, the scuff left at the epicentre and the dust it lifts are
 * all the same `#111318` the rest of the site draws with, because ground that
 * gives way is dark, not lit. Nothing here glows: a dark plate can leak light,
 * paper cannot. The one place colour survives is the button's focus ring, which
 * is the blueprint blue every other control on the site wears.
 *
 * ## The state machine
 *
 * `phase` is the scene's state and changes four times per run; GSAP owns every
 * frame in between. Nothing here re-renders on an animation frame — the motion
 * is written straight to the DOM by the timeline, and React only hears about
 * the five moments that change what the scene *is*: it starts falling, it has
 * landed, it is holding, it is fading, and it is idle again.
 *
 * `runningRef` is the duplicate guard, and it is a ref rather than state on
 * purpose: a second click in the same frame must see the first one's write.
 *
 * ## The download
 *
 * `@/data/resume` owns the path and the filename; the timeline only calls
 * `handOver()`. The file is checked with a `HEAD` when the fall begins, so by
 * the time the hold is over the answer is in hand. The check reads the
 * *content type*, not the status: `vercel.json` rewrites every unmatched path
 * to `index.html`, so a missing PDF answers `200` with a page of HTML.
 */

type Phase = "idle" | "falling" | "impact" | "holding" | "fading";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** What the scene says when nothing is happening. Verified against the file. */
const RESTING_LABEL = "PDF · Two pages";

/**
 * The page at rest: hovering a little above its landing point, tipped back, and
 * breathing. Pressing the button launches it from this pose and the scene ends
 * by lifting it back here, so the run is a loop rather than an appear/disappear.
 */
const HOVER = { y: -14, rotateX: 10, rotateZ: -3 };
const HOVER_BOB = 9;
const HOVER_SHADOW = { opacity: 0.3, scale: 0.84 };

/** The wind-up: the page dips, then leaves through the top of the stage. */
const LAUNCH_AT = 0.04;
const LAUNCH_SECONDS = 0.46;
const FALL_SECONDS = 0.78;
const FALL_START = LAUNCH_AT + LAUNCH_SECONDS + 0.08;
const IMPACT = FALL_START + FALL_SECONDS;
/**
 * The file is handed over as soon as the cracks have run — about two seconds
 * after the press. It used to wait out the whole hold, which made the visitor
 * sit through four seconds of theatre before anything was downloaded.
 */
const HAND_OVER_AT = IMPACT + 0.55;
/** Cracks finish drawing about here, so this is when the scene can start holding. */
const HOLD_AT = IMPACT + 0.82;
const HOLD_SECONDS = 1.3;

/**
 * Where the page comes to rest, measured up from the bottom of the stage.
 *
 * This is the scene's one load-bearing number. The crack field is a 600-unit
 * square squashed to 0.62 of its height, so it reaches a little under
 * `0.62 × its own half-width` below the landing point — about 196px at full
 * size. The stage used to have only 112px under the landing, so the bottom of
 * the field was being sliced off along a straight edge and a whole band of
 * cracks never appeared. The landing now sits high enough for the field to close
 * on its own, and the stage is tall enough to keep the same headroom above the
 * page as before.
 */
const LANDING_CLASS = "bottom-[128px] sm:bottom-[208px]";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

/** One restrained rule of "type" on the illustrated page. Decoration only. */
function PageLine({
  width,
  tone = 0.16,
  height = 3,
}: {
  width: string;
  tone?: number;
  height?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="block rounded-full"
      style={{
        width,
        height: `${height}px`,
        backgroundColor: `rgba(17,19,24,${tone})`,
      }}
    />
  );
}

/**
 * The illustrated page. It is a layout, not a resume: no name, no claims, no
 * qualifications. The lines stand in for text and nothing on it is readable, so
 * no part of this can be mistaken for the real document's contents.
 *
 * The hairline matters more than it looks: a white page falling onto blueprint
 * paper is nearly the same value as the paper, so the border and the soft shadow
 * are the only things separating one sheet from the field it lands on.
 */
function DocumentPage() {
  return (
    <div className="relative w-full overflow-hidden rounded-[2px] border border-ink/10 bg-[#FCFBF7] shadow-[0_20px_38px_-16px_rgba(17,19,24,0.45)]">
      <div className="flex aspect-[10/13] w-full flex-col p-[9%]">
        <PageLine width="56%" tone={0.8} height={8} />
        <div className="mt-[5%] flex items-center gap-[6%]">
          <PageLine width="30%" tone={0.32} />
          <PageLine width="20%" tone={0.18} />
        </div>

        <span
          aria-hidden="true"
          className="mt-[7%] block h-px w-full"
          style={{ backgroundColor: "rgba(17,19,24,0.14)" }}
        />

        <div className="mt-[7%] flex flex-1 gap-[9%]">
          <div className="flex flex-1 flex-col justify-between">
            <div className="flex flex-col gap-[7px]">
              <PageLine width="42%" tone={0.52} height={4} />
              <PageLine width="100%" />
              <PageLine width="92%" />
              <PageLine width="97%" />
              <PageLine width="70%" />
            </div>
            <div className="flex flex-col gap-[7px]">
              <PageLine width="48%" tone={0.52} height={4} />
              <PageLine width="96%" />
              <PageLine width="88%" />
              <PageLine width="94%" />
              <PageLine width="58%" />
            </div>
          </div>

          <div className="flex w-[30%] flex-col justify-between">
            <div className="flex flex-col gap-[7px]">
              <PageLine width="64%" tone={0.52} height={4} />
              <PageLine width="100%" />
              <PageLine width="82%" />
              <PageLine width="92%" />
            </div>
            <div className="flex flex-col gap-[7px]">
              <PageLine width="70%" tone={0.52} height={4} />
              <PageLine width="90%" />
              <PageLine width="100%" />
              <PageLine width="74%" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ResumeImpact() {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [label, setLabel] = React.useState(RESTING_LABEL);

  const stageRef = React.useRef<HTMLDivElement>(null);
  const sceneRef = React.useRef<HTMLDivElement>(null);
  const impactRef = React.useRef<HTMLDivElement>(null);
  const scuffRef = React.useRef<HTMLDivElement>(null);
  const rippleRef = React.useRef<HTMLSpanElement>(null);
  const flashRef = React.useRef<HTMLDivElement>(null);
  const shadowRef = React.useRef<HTMLDivElement>(null);
  const docRef = React.useRef<HTMLDivElement>(null);
  const controlRef = React.useRef<HTMLButtonElement>(null);
  const stampRef = React.useRef<HTMLSpanElement>(null);

  const runningRef = React.useRef(false);
  const contextRef = React.useRef<gsap.Context | null>(null);
  const timerRef = React.useRef<number | null>(null);
  const fileRef = React.useRef<"unknown" | "present" | "missing">("unknown");

  /** The resting loop: the page and its shadow breathe together. */
  const startHover = React.useCallback(() => {
    const doc = docRef.current;
    const shadow = shadowRef.current;
    if (!doc || !shadow) return;
    const loop = {
      duration: 2.6,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
    };
    gsap.to(doc, { y: HOVER.y - HOVER_BOB, ...loop });
    gsap.to(shadow, { opacity: 0.22, scale: 0.76, ...loop });
  }, []);

  // Put the page in its resting pose, start the loop, and let the pointer tip
  // the page while nothing is running. Reduced motion gets the page lying flat
  // and still.
  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    const doc = docRef.current;
    const shadow = shadowRef.current;
    if (!stage || !doc || !shadow) return;

    if (prefersReducedMotion()) {
      gsap.set(doc, { xPercent: -50, opacity: 1 });
      gsap.set(shadow, { opacity: 0.4 });
      return;
    }

    gsap.set(doc, {
      xPercent: -50,
      transformPerspective: 900,
      opacity: 1,
      ...HOVER,
    });
    gsap.set(shadow, HOVER_SHADOW);
    startHover();

    // `overwrite: "auto"` only replaces the tilt's own tweens, so the bob on
    // `y` carries on underneath.
    const tilt = (rotateX: number, rotateY: number, rotateZ: number) => {
      if (runningRef.current) return;
      gsap.to(doc, {
        rotateX,
        rotateY,
        rotateZ,
        duration: 0.6,
        ease: "power2.out",
        overwrite: "auto",
      });
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = stage.getBoundingClientRect();
      const nx = (event.clientX - box.left) / box.width - 0.5;
      const ny = (event.clientY - box.top) / box.height - 0.5;
      tilt(HOVER.rotateX - ny * 16, nx * 18, HOVER.rotateZ + nx * 4);
    };
    const onLeave = () => tilt(HOVER.rotateX, 0, HOVER.rotateZ);

    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      gsap.killTweensOf([doc, shadow]);
    };
  }, [startHover]);

  React.useEffect(
    () => () => {
      contextRef.current?.revert();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  /**
   * The one place the scene talks to the browser about the file. Answers
   * whether a download was actually started, so the page is only stamped when
   * there was something to hand over.
   */
  const handOver = React.useCallback((): boolean => {
    if (fileRef.current === "missing") {
      setLabel("Resume unavailable");
      return false;
    }
    const anchor = document.createElement("a");
    anchor.href = RESUME_FILE;
    anchor.download = RESUME_FILENAME;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // "Initiated" is the honest word: the browser does not tell a page whether
    // a download was accepted, saved or cancelled.
    setLabel("Download initiated");
    return true;
  }, []);

  const checkFile = React.useCallback(async () => {
    try {
      const response = await fetch(RESUME_FILE, { method: "HEAD" });
      const type = response.headers.get("content-type") ?? "";
      fileRef.current =
        response.ok && type.includes("pdf") ? "present" : "missing";
    } catch {
      fileRef.current = "missing";
    }
  }, []);

  const play = React.useCallback(() => {
    const stage = stageRef.current;
    const doc = docRef.current;
    const control = controlRef.current;
    const impact = impactRef.current;
    const scuff = scuffRef.current;
    const ripple = rippleRef.current;
    const flash = flashRef.current;
    const shadow = shadowRef.current;
    const scene = sceneRef.current;
    const stamp = stampRef.current;

    if (!stage || !doc || !control || runningRef.current) return;

    // Reduced motion gets the document, not the theatre: a quiet label, the
    // real download, and the scene back the way it was.
    if (
      prefersReducedMotion() ||
      !impact ||
      !scuff ||
      !ripple ||
      !flash ||
      !shadow ||
      !scene ||
      !stamp
    ) {
      runningRef.current = true;
      setPhase("holding");
      void checkFile();
      handOver();
      timerRef.current = window.setTimeout(() => {
        runningRef.current = false;
        setPhase("idle");
        setLabel(RESTING_LABEL);
      }, 1800);
      return;
    }

    runningRef.current = true;
    setPhase("falling");
    setLabel(RESTING_LABEL);
    void checkFile();

    const branches = gsap.utils.toArray<SVGPathElement>("[data-crack]", stage);
    const signals = gsap.utils.toArray<SVGCircleElement>("[data-signal]", stage);
    const allDust = gsap.utils.toArray<HTMLElement>("[data-dust]", stage);
    const dustCount =
      stage.clientWidth < 480 ? 6 : stage.clientWidth < 768 ? 9 : allDust.length;
    const dust = allDust.slice(0, dustCount);

    // Far enough above the stage that the page is out of sight at the start,
    // and no further: an over-long drop spends most of the fall off-stage and
    // the landing arrives before the eye has followed it down.
    const drop = doc.offsetHeight + 96;

    // The resting loop and any pointer tilt hand the page over to the timeline.
    gsap.killTweensOf([doc, shadow]);

    contextRef.current = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

      /* --- A — the stage arrives, the page winds up and leaves ---------- */
      tl.set(impact, { opacity: 0 })
        .set(stamp, { opacity: 0 })
        // The floor arrives before the page does, so there is something under it
        // to fall toward.
        .to(impact, { opacity: 1, duration: 0.46 }, 0)
        .to(
          control,
          { opacity: 0, scale: 0.94, duration: 0.2, ease: "power1.in" },
          0,
        )
        // `back.in` is the anticipation: the page sinks toward the floor for a
        // beat before it is thrown up and out through the top of the stage.
        .to(
          doc,
          {
            y: -drop,
            rotateX: -26,
            rotateY: 0,
            rotateZ: 8,
            duration: LAUNCH_SECONDS,
            ease: "back.in(1.6)",
          },
          LAUNCH_AT,
        )
        .to(
          shadow,
          { opacity: 0, scale: 0.55, duration: LAUNCH_SECONDS, ease: "power2.in" },
          LAUNCH_AT,
        );

      /* --- B — the fall ------------------------------------------------- */
      // `power2.in` is the acceleration; the rotation settles on a slower,
      // steadier curve so the page lands flat rather than snapping to flat.
      tl.to(doc, { y: 0, duration: FALL_SECONDS, ease: "power2.in" }, FALL_START)
        .to(
          doc,
          { rotateX: 0, rotateZ: 0, duration: FALL_SECONDS, ease: "power1.inOut" },
          FALL_START,
        )
        .to(
          shadow,
          { opacity: 0.5, scale: 1, duration: FALL_SECONDS, ease: "power2.in" },
          FALL_START,
        );

      /* --- C — the impact ---------------------------------------------- */
      tl.call(() => setPhase("impact"), undefined, IMPACT)
        // The page compresses on contact and settles back.
        .to(doc, { scaleY: 0.94, duration: 0.08, ease: "power2.out" }, IMPACT)
        .to(doc, { scaleY: 1, duration: 0.36, ease: "power3.out" }, IMPACT + 0.08)
        .to(doc, { y: -7, duration: 0.12, ease: "power1.out" }, IMPACT)
        .to(doc, { y: 0, duration: 0.3, ease: "power2.inOut" }, IMPACT + 0.12)
        // One pulse at the moment of contact, and the ring the floor pushes
        // outward from it.
        .fromTo(
          flash,
          { opacity: 0 },
          { keyframes: { opacity: [0, 0.42, 0] }, duration: 0.38, ease: "power1.out" },
          IMPACT,
        )
        .fromTo(
          ripple,
          { scale: 0.08, opacity: 0.5 },
          { scale: 1, opacity: 0, duration: 0.8, ease: "power2.out" },
          IMPACT,
        )
        // The ground stays darker where it broke after the pulse has passed:
        // this is what the completed scene holds on, not another flash.
        .fromTo(
          scuff,
          { opacity: 0, scale: 0.7 },
          { opacity: 0.85, scale: 1, duration: 0.5, ease: "power2.out" },
          IMPACT + 0.04,
        )
        .fromTo(
          scene,
          { x: 0, y: 0 },
          {
            keyframes: {
              x: [0, -6, 5, -3, 2, 0],
              y: [0, 4, -3, 2, -1, 0],
            },
            duration: 0.34,
            ease: "power2.out",
          },
          IMPACT,
        )
        // Cracks draw outward from the landing point. The field is sorted
        // nearest-first, so one uniform stagger still runs outward in time.
        .to(
          branches,
          { strokeDashoffset: 0, duration: 0.3, stagger: 0.0035, ease: "power1.out" },
          IMPACT + 0.02,
        )
        .to(signals, { opacity: 0.85, duration: 0.3, stagger: 0.06 }, IMPACT + 0.3)
        .fromTo(
          dust,
          { opacity: 0.5, scale: 1 },
          {
            opacity: 0,
            scale: 0.3,
            x: (i: number) =>
              Math.cos((i / dust.length) * Math.PI * 2) * (30 + (i % 5) * 10),
            y: (i: number) =>
              Math.sin((i / dust.length) * Math.PI * 2) * (14 + (i % 4) * 7),
            duration: 0.62,
            stagger: 0.012,
            ease: "power2.out",
          },
          IMPACT,
        );

      /* --- D — hand the file over, stamp the page, hold ----------------- */
      tl.call(
        () => {
          if (!handOver()) return;
          // A rubber stamp: it arrives oversized and comes down onto the page.
          gsap.fromTo(
            stamp,
            { opacity: 0, scale: 1.9, rotate: -24 },
            { opacity: 1, scale: 1, rotate: -11, duration: 0.24, ease: "power3.in" },
          );
        },
        undefined,
        HAND_OVER_AT,
      )
        // The page takes the stamp: one small press, and back.
        .to(doc, { scale: 0.975, duration: 0.07, ease: "power2.out" }, HAND_OVER_AT + 0.22)
        .to(doc, { scale: 1, duration: 0.3, ease: "power3.out" }, HAND_OVER_AT + 0.29)
        .call(() => setPhase("holding"), undefined, HOLD_AT)
        .to({}, { duration: HOLD_SECONDS }, HOLD_AT);

      /* --- E — the ground closes and the page lifts back to rest -------- */
      const fadeAt = HOLD_AT + HOLD_SECONDS;
      tl.call(() => setPhase("fading"), undefined, fadeAt)
        .to(
          doc,
          { ...HOVER, rotateY: 0, duration: 0.7, ease: "power2.inOut" },
          fadeAt,
        )
        .to(shadow, { ...HOVER_SHADOW, duration: 0.7, ease: "power2.inOut" }, fadeAt)
        .to(stamp, { opacity: 0, duration: 0.4, ease: "power1.in" }, fadeAt + 0.2)
        .to(scuff, { opacity: 0, scale: 0.8, duration: 0.45, ease: "power1.in" }, fadeAt)
        .to(
          branches,
          {
            strokeDashoffset: (i: number) => CRACK_BRANCHES[i]?.length ?? 0,
            duration: 0.32,
            stagger: 0.003,
            ease: "power1.in",
          },
          fadeAt,
        )
        .to(signals, { opacity: 0, duration: 0.3 }, fadeAt)
        .to(impact, { opacity: 0, duration: 0.5, ease: "power1.in" }, fadeAt + 0.08)
        .to(
          control,
          { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.6)" },
          fadeAt + 0.4,
        )
        // Back in the resting pose, so the loop picks up exactly where the
        // timeline left the page and a second press starts from the same frame.
        .call(
          () => {
            runningRef.current = false;
            setPhase("idle");
            startHover();
          },
          undefined,
          fadeAt + 0.82,
        )
        // The confirmation stays readable for a moment after the scene is idle.
        .call(() => setLabel(RESTING_LABEL), undefined, fadeAt + 2.4);
    }, stage);
  }, [checkFile, handOver, startHover]);

  const busy = phase !== "idle";

  return (
    <section
      id="resume"
      aria-labelledby="resume-heading"
      className="relative isolate scroll-mt-24 overflow-hidden border-t border-ink/10 bg-background pt-14 pb-10 sm:pt-16"
    >
      {/* The same 48px engineering module Scenes 02, 04, 05 and 07 sit on — the
          scene is one more plate on the drawing, not a room of its own. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(17,19,24,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(17,19,24,0.05) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* The stage below runs to the edge of the screen on a phone and to the
          column on anything wider. It carries no padding of its own on purpose:
          the clip is what keeps the ground from widening the page on a phone,
          and padding would not inset that clip — the ground would still be
          sliced down its sides by the column. Full-bleed means the field is
          never cut horizontally, and the heading keeps its own inset instead. */}
      <div className="relative">
        {/* The scene's own eyebrow, in the same form as every other section's:
            the blueprint mono line at 11px, on the 7xl column, left aligned. It
            stays an `h2` rather than the decorative `p` the other plates use,
            because this scene has no display heading under it — this *is* the
            section's heading, and it is what `aria-labelledby` points at. */}
        <h2
          id="resume-heading"
          className="mx-auto max-w-7xl px-6 font-mono text-[11px] uppercase tracking-[0.32em] text-blueprint"
        >
          08 / Resume
        </h2>

        <div
          ref={stageRef}
          className="relative mx-auto mt-8 h-[386px] w-full max-w-4xl overflow-hidden sm:h-[530px]"
          style={{ perspective: "900px", perspectiveOrigin: "50% 34%" }}
        >
          {/* Everything the impact throws around lives in here, so the shake
              can move the scene without touching the control. */}
          <div ref={sceneRef} aria-hidden="true" className="absolute inset-0">
            {/* The impact plane. Squashed vertically so everything on it reads
                as lying on the floor rather than standing on the page. GSAP
                never writes a transform to this element, so the squash is safe
                to keep in the style attribute, and the floor, the scuff and the
                ring are all children of it — which is what keeps them
                registered to one another. The `opacity-0` is load-bearing: the
                timeline also sets this layer to zero, but that only happens on
                the first press, so without the class the floor would be on
                screen before anything had been clicked.
                The width is capped at 96vw and at 640px so the field's own
                radius — a little under half the layer's width — still lands
                inside the stage at every breakpoint. It used to be 118vw, which
                put the sides of the ground outside the frame on a phone. */}
            <div
              ref={impactRef}
              className={`pointer-events-none absolute left-1/2 aspect-square w-[min(96vw,640px)] opacity-0 ${LANDING_CLASS}`}
              style={{ transform: "translateX(-50%) translateY(50%) scaleY(0.62)" }}
            >
              {/* The floor itself: the same paper the section sits on, shaded
                  rather than recoloured, on the same 48px module as every other
                  scene. On paper the ground reads as the darker thing — a pool
                  of shade, not a surface catching light — so the gradient is
                  ink at low alpha and nothing is added on top of it. Rendered as
                  an ellipse and masked back to nothing at its own edge, so it
                  has no horizon line and no sides to give itself away as a
                  rectangle. */}
              <div
                aria-hidden="true"
                className="absolute inset-[-9%] rounded-[50%]"
                style={{
                  backgroundImage: [
                    "radial-gradient(72% 58% at 50% 40%, rgba(17,19,24,0.07), rgba(17,19,24,0.028) 58%, transparent 90%)",
                    "repeating-linear-gradient(to right, rgba(17,19,24,0.05) 0 1px, transparent 1px 48px)",
                    "repeating-linear-gradient(to bottom, rgba(17,19,24,0.05) 0 1px, transparent 1px 48px)",
                  ].join(", "),
                  maskImage:
                    "radial-gradient(closest-side, #000 4%, rgba(0,0,0,0.42) 58%, transparent 92%)",
                  WebkitMaskImage:
                    "radial-gradient(closest-side, #000 4%, rgba(0,0,0,0.42) 58%, transparent 92%)",
                }}
              />

              {/* The scuff left where the ground broke: the broken ground is
                  simply darker than the ground around it, and it stays darker
                  for as long as the scene holds. */}
              <div
                ref={scuffRef}
                className="absolute inset-[-16%] rounded-[50%] opacity-0"
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(17,19,24,0.17), rgba(17,19,24,0.05) 54%, transparent 78%)",
                }}
              />

              {/* The pulse at the moment of contact: a brief darkening, as if
                  the ground has just taken the weight. */}
              <div
                ref={flashRef}
                className="absolute inset-[-34%] rounded-[50%] opacity-0"
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(17,19,24,0.34), transparent 72%)",
                }}
              />

              {/* The ring the floor pushes out from the landing point. */}
              <span className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[68%] -translate-x-1/2 -translate-y-1/2">
                <span
                  ref={rippleRef}
                  className="block h-full w-full rounded-[50%] border border-ink/25 opacity-0"
                />
              </span>

              <svg
                viewBox={CRACK_VIEWBOX}
                className="absolute inset-0 h-full w-full"
                fill="none"
                aria-hidden="true"
              >
                {CRACK_BRANCHES.map((branch, index) => (
                  <path
                    key={`branch-${index}`}
                    data-crack
                    d={branch.d}
                    stroke="#111318"
                    strokeWidth={branch.width}
                    strokeOpacity={branch.opacity}
                    // Round *joins*, square *ends* — deliberately. A round cap
                    // renders a dot at a dash boundary even when the dash is
                    // fully offset, so while the field was still undrawn every
                    // branch would sprinkle a mote of ink over the floor.
                    strokeLinejoin="round"
                    style={{
                      strokeDasharray: branch.length,
                      strokeDashoffset: branch.length,
                    }}
                  />
                ))}
                {CRACK_SIGNALS.map((signal, index) => (
                  <circle
                    key={`signal-${index}`}
                    data-signal
                    cx={signal.cx}
                    cy={signal.cy}
                    r={signal.r}
                    fill="#111318"
                    style={{ opacity: 0 }}
                  />
                ))}
              </svg>
            </div>

            {/* The shadow under the page: scale and weight both grow as the
                page closes on the floor, which is what reads as sharpening. */}
            <div
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 translate-y-1/2 ${LANDING_CLASS}`}
            >
              <div
                ref={shadowRef}
                className="h-[30px] w-[190px] rounded-[50%] opacity-0 sm:w-[220px]"
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(17,19,24,0.6), transparent 74%)",
                }}
              />
            </div>

            {/* Dust: a few motes thrown out and gone. */}
            <div
              className={`pointer-events-none absolute left-1/2 ${LANDING_CLASS}`}
              style={{ transform: "translateX(-50%)" }}
            >
              {Array.from({ length: 14 }, (_, index) => (
                <span
                  key={`dust-${index}`}
                  data-dust
                  className="absolute left-0 top-0 block size-[3px] rounded-full bg-ink/30 opacity-0"
                />
              ))}
            </div>

            {/* The page. GSAP owns this transform completely — no Tailwind
                transform classes, or the two would overwrite each other. */}
            <div
              ref={docRef}
              className={`absolute left-1/2 w-[184px] opacity-0 sm:w-[228px] ${LANDING_CLASS}`}
              style={{ transformStyle: "preserve-3d" }}
            >
              <DocumentPage />
              {/* The stamp the page takes once the file has been handed over.
                  Blueprint, like every other mark of the drawing office on this
                  site. GSAP owns its transform, as it does the page's. */}
              <span
                ref={stampRef}
                className="absolute bottom-[10%] right-[8%] rounded-[3px] border-2 border-blueprint px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-blueprint opacity-0"
              >
                Issued
              </span>
            </div>
          </div>

          {/* The control, in the clear ground under the hovering page. The
              button steps back while the scene runs; the status line under it
              stays, so "Download initiated" is on screen when it happens. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex flex-col items-center gap-3 sm:bottom-12 sm:gap-4">
            <button
              ref={controlRef}
              type="button"
              onClick={play}
              disabled={busy}
              className="group pointer-events-auto inline-flex min-h-[44px] items-center gap-2.5 rounded-full bg-ink px-7 py-3 font-mono text-[11px] uppercase tracking-[0.25em] text-paper transition-colors hover:bg-blueprint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blueprint focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                aria-hidden="true"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-transform duration-300 group-hover:translate-y-0.5 motion-reduce:transition-none"
              >
                <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
              </svg>
              Download Resume
            </button>

            <p
              aria-live="polite"
              className="rounded-full bg-paper/80 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.28em] text-ink/70"
            >
              {label}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ResumeImpact;
