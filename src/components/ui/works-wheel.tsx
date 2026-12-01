"use client";

// A portfolio index built as a wheel you turn.
//
// At rest the work sits in a ring around a title, each card tangent to the
// circle. The first notch of scroll blows the ring open into a vertical drum:
// the card at the front lies flat and full size, the ones above and below
// rotate away into hard perspective and run off the top and bottom of the
// frame. Keep turning and the drum carries the next piece round to the front.
//
// The whole thing is one number - `turn` - read by a single rAF pass that writes
// transforms straight to the DOM. 0 is the ring, 1 is the drum with item 0 at
// the front, and every whole number after that is one more item turned past.
//
// Integration notes (this project):
//  - Items are passed in from src/data/projects.ts; the component never holds
//    its own project list and never hardcodes a count.
//  - `onActiveChange` reports the front item so a details panel can follow it.
//  - `id` gives React a stable key; `image` is optional (a labelled plate is
//    drawn when a cover is missing or fails to load).
//  - `interactive` (default true) lets the wheel capture wheel/drag/key input
//    itself. Set it false to hand that over to the page: the owner then drives
//    `turn` through the ref (`setTurn`) as the reader scrolls past a pinned
//    section, and `onSelect` receives index clicks so the owner can scroll to
//    the matching position instead.
//  - The animation below is otherwise unchanged from the original component.
import * as React from "react";

import { cn } from "@/lib/utils";

export interface WorksWheelItem {
  /** Stable identity, used as the React key. Falls back to the title. */
  id?: string;
  /** Project name. Shown beside the front card and in the index. */
  title: string;
  /** Cover art. Any src an <img> takes. Optional. */
  image?: string;
  /** Where the card links to. Omit for a wheel that only browses. */
  href?: string;
}

/** Imperative handle: the owner drives the wheel's position from the page. */
export interface WorksWheelHandle {
  /** Set the wheel position. 0 is the ring, `items.length` is the last item. */
  setTurn: (value: number) => void;
}

export interface WorksWheelProps extends Omit<
  React.ComponentPropsWithoutRef<"section">,
  // `onSelect` is our own index callback, not the DOM text-selection event.
  "children" | "onSelect"
> {
  items: WorksWheelItem[];
  /** Sits in the middle of the ring. @default undefined */
  label?: string;
  /** Label on the card's hover affordance. Omit to drop it. @default undefined */
  action?: string;
  /** Called whenever the front item changes. */
  onActiveChange?: (index: number) => void;
  /**
   * Whether the wheel captures wheel/drag/key input itself.
   * `false` leaves the page free to scroll and lets the owner drive `setTurn`.
   * @default true
   */
  interactive?: boolean;
  /** Replaces the index buttons' default behaviour (used to scroll the page). */
  onSelect?: (index: number) => void;
}

/* Geometry. The card is measured against the stage; everything else is measured
   against the card, so a narrow stage - where the card is capped by width, not
   height - scales the whole wheel down with it instead of leaving a small card
   swinging on a huge drum. The three that matter are tuned together: STEP
   against DRUM sets how hard the neighbours rotate away, and DRUM against LENS
   decides whether they land inside the frame or run off it. */
const CARD_H = 0.62; // front card height, of the stage
const CARD_MAX_W = 0.52; // ... but never wider than this much of the stage
const CARD_RATIO = 1.45; // card width / height
const STEP = 40; // degrees between cards on the drum
const DRUM = 2.22; // drum radius, in card heights - and everything below likewise
const LENS = 2.7; // perspective distance
const RING_R = 0.7; // ring radius (the ring keeps the size it had before the cards grew)
/* The drum alone hangs the work on a plumb line. It isn't one: the strip curves
   away round an arc whose centre sits off to the LEFT, so the piece at the front
   is at the arc's near point - dead centre - and its neighbours have already
   swung back left as well as up and down. BOW is that arc's radius; nothing else
   makes the difference between a stack of cards and a wheel seen side on. */
const BOW = 1.82;
const TITLE = 0.086; // ring label and front-card title (0.124 at the old card size, kept the same on screen)
const INDEX = 0.04; // the index down the right-hand side
/** Items either side of the front still worth drawing. Past this a card is
    edge-on, and further round it would stack up on the vanishing point. */
const CULL = 1.6;

/** How much of a wheel-notch or a dragged pixel counts as one item. */
const WHEEL_UNITS = 900;
const DRAG_UNITS = 420;
/** Quiet time after the last wheel event before the wheel settles on an item. */
const SETTLE = 140;
/** Fraction of the remaining distance closed each frame. 1 = no smoothing. */
const EASE = 0.12;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Stage = { w: number; h: number };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** How far left the arc has carried something that has turned `drumDeg` off the
    front. Zero at the front, so the piece being read stays centred. */
const bowAt = (drumDeg: number, bow: number) =>
  -bow * (1 - Math.cos(rad(drumDeg)));

/** Both states in one chain: the ring terms fall away as `m` reaches the drum,
    and the drum terms are still zero while the ring is up. The bow is applied
    first, in the wheel's own plane, so it slides the card sideways rather than
    turning with it - and perspective still shrinks it with distance. */
function place(
  ringDeg: number,
  drumDeg: number,
  ringR: number,
  drumR: number,
  bow: number,
  m: number,
) {
  return (
    `translateX(${m * bowAt(drumDeg, bow)}px)` +
    ` rotateZ(${(1 - m) * ringDeg}deg) translateY(${-(1 - m) * ringR}px)` +
    ` rotateX(${m * drumDeg}deg) translateZ(${m * drumR}px)`
  );
}

/** Initials for the placeholder plate shown when a cover is missing. */
function monogram(title: string) {
  return (
    title
      .split(/[^A-Za-z0-9]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0].toUpperCase())
      .join("") || "•"
  );
}

export const WorksWheel = React.forwardRef<WorksWheelHandle, WorksWheelProps>(
  function WorksWheel(
    {
      items,
      label = "Works '26",
      action = "View",
      onActiveChange,
      interactive = true,
      onSelect,
      className,
      ...props
    },
    ref,
  ) {
    const stageRef = React.useRef<HTMLDivElement>(null);
    const wheelRef = React.useRef<HTMLDivElement>(null);
    const cardRefs = React.useRef<(HTMLElement | null)[]>([]);
    const labelRef = React.useRef<HTMLDivElement>(null);
    const titleRef = React.useRef<HTMLDivElement>(null);

    // The wheel's position, and where it is heading. Only `active` is state -
    // everything else is written to the DOM, so turning the wheel is not a render.
    const turn = React.useRef(0);
    const target = React.useRef(0);
    const [active, setActive] = React.useState(0);
    const [stage, setStage] = React.useState<Stage>({ w: 0, h: 0 });

    const count = items.length;
    const last = Math.max(count - 1, 0);

    // Report the front item to the owner (for a details panel beside the wheel).
    React.useEffect(() => {
      onActiveChange?.(active);
    }, [active, onActiveChange]);

    // Read after mount, not during render: the server has no matchMedia, and
    // branching on it inline is a hydration mismatch. Reduced motion drops the
    // easing, so the wheel lands where it is put instead of gliding there.
    const [reduced, setReduced] = React.useState(false);
    React.useEffect(() => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      const read = () => setReduced(query.matches);
      read();
      query.addEventListener("change", read);
      return () => query.removeEventListener("change", read);
    }, []);

    React.useEffect(() => {
      const el = stageRef.current;
      if (!el) return;
      const read = () => setStage({ w: el.clientWidth, h: el.clientHeight });
      read();
      const ro = new ResizeObserver(read);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const metrics = React.useMemo(() => {
      const { w, h } = stage;
      const cardW = Math.min(h * CARD_H * CARD_RATIO, w * CARD_MAX_W);
      const cardH = cardW / CARD_RATIO;
      const drumR = cardH * DRUM;
      const ringR = cardH * RING_R;
      // Shrink the ring's cards until the circle reads as a closed loop rather
      // than beads on a wire, however many pieces the wheel is given.
      const ringScale = count
        ? clamp((((2 * Math.PI * ringR) / count) * 0.82) / (cardW || 1), 0.16, 1)
        : 1;
      return {
        cardW,
        cardH,
        ringR,
        ringScale,
        drumR,
        bow: cardH * BOW,
        depth: cardH * LENS,
        title: cardH * TITLE,
        index: cardH * INDEX,
      };
    }, [stage, count]);

    /** Room between the stage's left margin and the front card, for the title. */
    const sideSpace = stage.w / 2 - metrics.cardW / 2 - stage.w * 0.08 - 24;

    // One pass per frame: ease toward the target, then write every transform.
    React.useEffect(() => {
      if (!stage.h) return;
      let frame = 0;
      const { ringR, ringScale, drumR, bow } = metrics;

      const draw = () => {
        frame = requestAnimationFrame(draw);
        const gap = target.current - turn.current;
        if (Math.abs(gap) < 0.0005) turn.current = target.current;
        else turn.current += gap * (reduced ? 1 : EASE);

        const t = turn.current;
        const m = clamp(t, 0, 1);
        const pos = Math.max(0, t - 1);

        // The drum is pulled back so its front face lands on the picture plane.
        // That set-back has to arrive with the drum, or the ring would sit at the
        // far side of the perspective and render at half its size.
        if (wheelRef.current) {
          wheelRef.current.style.transform = `translateZ(${-m * drumR}px)`;
        }

        for (let i = 0; i < count; i++) {
          const d = i - pos;
          const drumDeg = d * STEP;
          const card = cardRefs.current[i];
          if (card) {
            card.style.transform = place(
              d * (360 / count),
              drumDeg,
              ringR,
              drumR,
              bow,
              m,
            );
            // Culled by distance, not by angle: at a full turn the far side comes
            // back round to face us, and everything past the neighbours lands on
            // the vanishing point in a heap.
            card.style.opacity = m > 0.5 && Math.abs(d) > CULL ? "0" : "1";
            card.style.zIndex = String(Math.round(100 - Math.abs(d) * 2));
          }
          const face = card?.firstElementChild as HTMLElement | null;
          if (face) face.style.transform = `scale(${lerp(ringScale, 1, m)})`;
        }

        if (labelRef.current) labelRef.current.style.opacity = String(1 - m);
        if (titleRef.current) titleRef.current.style.opacity = String(m);
        const near = clamp(Math.round(pos), 0, last);
        setActive((prev) => (prev === near ? prev : near));
      };

      frame = requestAnimationFrame(draw);
      return () => cancelAnimationFrame(frame);
    }, [metrics, stage.h, count, last, reduced]);

    const to = React.useCallback(
      (next: number) => {
        target.current = clamp(next, 0, last + 1);
      },
      [last],
    );

    // Owner-driven position (pinned, scroll-linked mode).
    React.useImperativeHandle(
      ref,
      () => ({ setTurn: (value: number) => to(value) }),
      [to],
    );

    // Native listener, because the wheel has to be cancellable - and it only
    // cancels while it still has somewhere to go, so the page scrolls on at
    // either end instead of trapping the reader.
    const settling = React.useRef(0);
    React.useEffect(() => {
      const el = stageRef.current;
      if (!el || !interactive) return;
      const onWheel = (event: WheelEvent) => {
        const next = target.current + event.deltaY / WHEEL_UNITS;
        if (next > 0 && next < last + 1) event.preventDefault();
        to(next);
        // A wheel gesture arrives as a burst of events with no end of its own, so
        // the rest position is whatever notch it happened to stop on. Left there
        // the drum sits between two cards - nothing at the front, and the pair
        // either side of the gap both turned half away. Settle onto an item.
        window.clearTimeout(settling.current);
        settling.current = window.setTimeout(
          () => to(Math.round(target.current)),
          SETTLE,
        );
      };
      el.addEventListener("wheel", onWheel, { passive: false });
      return () => {
        el.removeEventListener("wheel", onWheel);
        window.clearTimeout(settling.current);
      };
    }, [to, last, interactive]);

    const drag = React.useRef<number | null>(null);

    const interactiveProps = interactive
      ? {
          tabIndex: 0,
          role: "listbox" as const,
          "aria-activedescendant": `works-wheel-${active}`,
          onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
            drag.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          },
          onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
            if (drag.current === null) return;
            to(target.current + (drag.current - event.clientY) / DRAG_UNITS);
            drag.current = event.clientY;
          },
          onPointerUp: () => {
            // Land on an item rather than between two.
            drag.current = null;
            if (target.current > 1) to(Math.round(target.current));
          },
          onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.key === "ArrowDown") to(Math.round(target.current) + 1);
            else if (event.key === "ArrowUp") to(Math.round(target.current) - 1);
            else return;
            event.preventDefault();
          },
        }
      : {};

    return (
      <section
        aria-label={label}
        className={cn(
          "bg-background text-foreground relative h-full min-h-[24rem] w-full overflow-hidden select-none",
          className,
        )}
        {...props}
      >
        <div
          ref={stageRef}
          aria-label={interactive ? undefined : label}
          className={cn(
            "absolute inset-0 outline-none",
            interactive
              ? "focus-visible:outline-foreground cursor-grab touch-pan-x focus-visible:outline-2 focus-visible:-outline-offset-4 active:cursor-grabbing"
              : "pointer-events-none",
          )}
          style={{ perspective: `${metrics.depth}px` }}
          {...interactiveProps}
        >
          <div
            ref={wheelRef}
            className="absolute top-1/2 left-1/2 [transform-style:preserve-3d]"
          >
            {items.map((item, i) => {
              const key = item.id ?? item.title;
              const Tag = (item.href ? "a" : "div") as "a";
              return (
                <Tag
                  key={key}
                  id={`works-wheel-${i}`}
                  {...(interactive
                    ? { role: "option" as const, "aria-selected": i === active }
                    : { "aria-current": i === active ? true : undefined })}
                  {...(item.href ? { href: item.href } : {})}
                  data-cursor={item.href ? "frame" : undefined}
                  ref={(node: HTMLElement | null) => {
                    cardRefs.current[i] = node;
                  }}
                  className={cn(
                    "group absolute [backface-visibility:hidden]",
                    interactive
                      ? "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5977E8]"
                      : "pointer-events-auto",
                  )}
                  style={{
                    width: metrics.cardW,
                    height: metrics.cardH,
                    marginLeft: -metrics.cardW / 2,
                    marginTop: -metrics.cardH / 2,
                  }}
                >
                  <span className="bg-muted shadow-foreground/12 relative block size-full overflow-hidden rounded-lg shadow-[0_18px_40px_-18px_var(--tw-shadow-color)]">
                    {/* Placeholder plate, always behind the cover so a missing or
                        broken image degrades to a labelled plate, never a hole. */}
                    <span
                      aria-hidden="true"
                      className="text-foreground/35 absolute inset-0 grid place-items-center font-mono text-[clamp(1.5rem,8vh,4rem)] font-semibold tracking-widest"
                    >
                      {monogram(item.title)}
                    </span>
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        draggable={false}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                        className="relative z-10 size-full object-cover"
                      />
                    ) : null}
                    {action && item.href ? (
                      <span className="bg-background/80 text-foreground pointer-events-none absolute right-3 bottom-3 z-20 flex translate-y-1 items-center gap-1 rounded-full px-2.5 py-1 text-[0.7rem] opacity-0 backdrop-blur-sm transition group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                        <svg
                          viewBox="0 0 12 12"
                          className="size-2.5"
                          aria-hidden="true"
                        >
                          <path
                            d="M3 9 9 3M4 3h5v5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        {action}
                      </span>
                    ) : null}
                  </span>
                </Tag>
              );
            })}
          </div>
        </div>

        {/* Ring title and front-card title trade places across the transition.
            Type is sized off the measured stage, not vh, so the wheel keeps its
            proportions inside a card as well as at full bleed. */}
        <div
          ref={labelRef}
          className="pointer-events-none absolute inset-0 grid place-items-center tracking-tight"
          style={{ fontSize: metrics.title }}
        >
          {label}
        </div>
        <div
          ref={titleRef}
          className="pointer-events-none absolute top-1/2 left-[8%] -translate-y-1/2 leading-[1.05] tracking-tight text-balance opacity-0"
          style={{
            fontSize: metrics.title,
            // Wrap inside the space left of the front card, so a long name never
            // runs under it. On a narrow stage there is no such space, so the
            // title is hidden: the details panel below carries the same name.
            maxWidth: sideSpace,
            display: sideSpace < 190 ? "none" : undefined,
          }}
        >
          {items[active]?.title}
        </div>

        <ol
          // The index is sized off the stage, so on a phone it came out ~3.5px
          // and unreadable. The pinned scroll and the details panel carry the
          // same projects there, so it is hidden below `sm`.
          className="text-muted-foreground absolute top-[7.5%] right-[2.5%] text-right leading-[1.75] max-sm:hidden"
          style={{ fontSize: metrics.index }}
        >
          {items.map((item, i) => (
            <li key={item.id ?? item.title}>
              <button
                type="button"
                onClick={() => (onSelect ? onSelect(i) : to(i + 1))}
                className={cn(
                  "focus-visible:outline-foreground cursor-pointer transition-colors outline-none focus-visible:outline-1",
                  i === active && "text-foreground font-medium",
                )}
              >
                {item.title}
              </button>
            </li>
          ))}
        </ol>
      </section>
    );
  },
);

export default WorksWheel;
