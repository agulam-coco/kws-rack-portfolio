import type { RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { stages } from "../data/site";
import { ROOM } from "../data/room";
import { cameraState, setStage } from "../lib/cameraState";
import { IS_PHONE, SKIP_INTRO, loaderGone, markIntroSeen } from "../lib/intro";
import { setupPhoneScroll } from "./phoneScroll";
import { LOOK_FINAL, LOOK_ROOM } from "../data/look";

gsap.registerPlugin(ScrollTrigger, useGSAP);

// how much of the screen width the rack fills: desktop leaves room for the
// side text and hover cards, phones use almost the full width
const fill = () => (window.innerWidth <= 700 ? 0.94 : 0.58);

// how far above center the first shelf sits (x screen height)
const OVERVIEW_LIFT = 0.1;

// ---------- scroll feel ----------
const SCROLL_PER_STAGE = 0.7; // how much scrolling moves you one shelf (x screen height)
const SNAP_DELAY = 400;       // ms of no scrolling before it settles onto the nearest shelf
const SNAP_DURATION = 0.6;    // s the settle takes

// ---------- intro ----------
const PUSH_IN = 2.1;          // s the push-in from the room takes

export function useRackCamera(scope: RefObject<HTMLElement | null>, ready: boolean) {
    useGSAP(() => {
        const root = scope.current!;
        const camera = root.querySelector<HTMLElement>(".camera")!;
        const tilt = root.querySelector<HTMLElement>(".tilt")!;
        const rack = root.querySelector<HTMLElement>(".rack")!;
        const desk = root.querySelector<HTMLImageElement>(".room-desk")!;
        const fg = root.querySelector<HTMLImageElement>(".room-fg")!;
        const fairy = root.querySelector<HTMLElement>(".fairy")!;
        const snap = root.querySelectorAll<HTMLImageElement>(".rack-snap"); // desktop intro only
        const blur = root.querySelectorAll<HTMLImageElement>(".room-bg-blur, .room-desk-empty-blur");
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        // still loading: keep everything hidden and the page locked
        if (!ready) {
            gsap.set(tilt, { autoAlpha: 0 });
            document.documentElement.style.overflow = "hidden";
            return;
        }

        // phones: native scrolling instead of the camera (see phoneScroll.ts)
        if (IS_PHONE && !reduce) return setupPhoneScroll(root);

        const zoom = () => (window.innerWidth * fill()) / rack.offsetWidth;

        const yFor = (id: string) => () => {
            const unit = rack.querySelector<HTMLElement>(`[data-stage="${id}"]`)!;
            const center = unit.offsetTop + unit.offsetHeight / 2;
            // the first shelf sits a little above center, closer to your name,
            // so the switch peeks in underneath
            const lift = id === "overview" ? window.innerHeight * OVERVIEW_LIFT : 0;
            return window.innerHeight / 2 - center * zoom() - lift;
        };

        const placeRoom = () => {
            const k = rack.offsetHeight / ROOM.spot.height;
            const room = {
                w: ROOM.w * k,
                h: ROOM.h * k,
                x: rack.offsetWidth / 2 - ROOM.spot.cx * k,
                y: rack.offsetHeight - ROOM.spot.baseY * k,
            };
            tilt.style.setProperty("--room-k", `${k}`);
            tilt.style.setProperty("--room-x", `${room.x}px`);
            tilt.style.setProperty("--room-y", `${room.y}px`);
            return room;
        };

        gsap.set(camera, { transformOrigin: "50% 0" });
        gsap.set(tilt, { transformOrigin: "50% 0" });
        gsap.set(fg, { transformOrigin: "50% 100%" });
        gsap.set(blur, { autoAlpha: reduce ? 1 : 0 });

        // ---------- scroll: pan from unit to unit ----------
        // The viewport is position: fixed (rack-3d.css) and the scene is just a
        // tall empty box to scroll through. Much smoother on phones than
        // ScrollTrigger pinning, which jumps the page around while you scroll.
        const scrollLen = () => window.innerHeight * SCROLL_PER_STAGE * (stages.length - 1);
        const sizeScene = () => { root.style.height = `${window.innerHeight + scrollLen()}px`; };
        sizeScene();
        ScrollTrigger.addEventListener("refreshInit", sizeScene);

        const tl = gsap.timeline({
            // linear: the camera moves exactly as much as you scroll, so it never
            // feels heavy. The easing happens in the snap instead (below).
            defaults: { ease: "none", duration: 1 },
            scrollTrigger: {
                trigger: root,
                start: "top top",
                end: () => `+=${scrollLen()}`,
                scrub: true, // follow the scroll exactly (Lenis already smooths the wheel)
                invalidateOnRefresh: true,
                onUpdate: (self) => {
                    cameraState.progress = self.progress;
                    setStage(Math.round(self.progress * (stages.length - 1)));
                },
            },
        });
        tl.set(camera, { scale: zoom, y: yFor("overview"), immediateRender: true }, 0).addLabel("overview", 0);
        stages.slice(1).forEach((s) => {
            tl.to(camera, { scale: zoom, y: yFor(s.id) }).addLabel(s.id);
        });

        // put the camera on the first stage now; without pinning, the timeline
        // doesn't draw its first frame until you scroll
        gsap.set(camera, { scale: zoom(), y: yFor("overview")() });
        ScrollTrigger.refresh();
        // ---------- jump to a stage (used by the switch ports) ----------
        // where a stage's label sits in the page's scroll
        const scrollFor = (id: string) => {
            const st = tl.scrollTrigger;
            const t = tl.labels[id];
            if (!st || t === undefined) return null;
            return st.start + (st.end - st.start) * (t / tl.duration());
        };

        cameraState.goTo = (id, duration) => {
            const y = scrollFor(id);
            if (y === null) return;
            if (cameraState.lenis) {
                cameraState.lenis.scrollTo(y, { duration, easing: (x) => 1 - Math.pow(1 - x, 3) });
            } else {
                window.scrollTo({ top: y });
            }
        };

        if (reduce) {
            placeRoom();
            gsap.set([desk, fg], { autoAlpha: 0 });
            gsap.set(fairy, { autoAlpha: 0.35 });
            gsap.set(rack, { ...LOOK_FINAL, autoAlpha: 1 });
            gsap.set(tilt, { autoAlpha: 1 });
            document.documentElement.style.overflow = "";
            return;
        }

        // ---------- intro: push in from the room ----------
        const room = placeRoom();
        const z = zoom();
        const yc = yFor("overview")();
        const s0 = Math.max(window.innerWidth / room.w, window.innerHeight / room.h) * 1.05;
        const y0 = (window.innerHeight - room.h * s0) / 2 - room.y * s0;

        document.documentElement.style.overflow = "hidden";
        gsap.set(tilt, { scale: s0 / z, y: (y0 - yc) / z, autoAlpha: 1 });
        // painted rack shows first. opacity, not autoAlpha: visibility:hidden would
        // skip painting the HTML rack until the swap, and that first paint (scaled
        // up, mid push-in) is the hitch you see. This way it's painted behind the loader.
        gsap.set(rack, { ...LOOK_ROOM, opacity: 0, visibility: "visible" });

        // ---------- alignment check: visit /?align ----------
        // freezes on the room shot with the HTML rack half see-through
        // over the painted one. If they don't line up, adjust room.ts.
        if (new URLSearchParams(location.search).has("align")) {
            gsap.set(rack, { ...LOOK_ROOM, autoAlpha: 0.5 });
            gsap.set(fg, { autoAlpha: 0 });
            return;
        }

        // ---------- snap: scroll freely, then settle onto the nearest shelf ----------
        // Done here instead of ScrollTrigger's snap, which fights with Lenis
        // and makes the scroll feel heavy.
        let snapTimer = 0;
        let touching = false;
        const settle = () => {
            if (touching) return;
            const st = tl.scrollTrigger;
            const y = window.scrollY;
            if (!st || y < st.start || y > st.end) return; // outside the rack
            let best = y, dist = Infinity;
            for (const s of stages) {
                const sy = scrollFor(s.id);
                if (sy !== null && Math.abs(sy - y) < dist) { dist = Math.abs(sy - y); best = sy; }
            }
            if (dist < 2) return; // already there
            if (cameraState.lenis) {
                cameraState.lenis.scrollTo(best, { duration: SNAP_DURATION, easing: (x) => 1 - Math.pow(1 - x, 3) });
            } else {
                window.scrollTo({ top: best, behavior: "smooth" });
            }
        };
        const onScroll = () => {
            window.clearTimeout(snapTimer);
            snapTimer = window.setTimeout(settle, SNAP_DELAY);
        };
        const onTouchStart = () => { touching = true; window.clearTimeout(snapTimer); };
        const onTouchEnd = () => { touching = false; onScroll(); };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("touchstart", onTouchStart, { passive: true });
        window.addEventListener("touchend", onTouchEnd, { passive: true });

        let alive = true; // false once this setup is torn down
        // lighting layers, animated by opacity (GPU) instead of CSS variables (repaint)
        const grade = rack.querySelector(".rack-grade");
        const lamp = rack.querySelectorAll(".rack-light, .rack-rim");

        // been here before: jump straight to where the intro ends
        if (SKIP_INTRO) {
            gsap.set(tilt, { scale: 1, y: 0 });
            gsap.set(fg, { autoAlpha: 0 });
            gsap.set(desk, { autoAlpha: 0 });
            gsap.set(rack, { autoAlpha: 1 });
            gsap.set(blur, { autoAlpha: 1 });
            gsap.set(fairy, { autoAlpha: 0.35 });
            gsap.set(grade, { opacity: LOOK_FINAL["--grade"] });
            gsap.set(lamp, { opacity: LOOK_FINAL["--lamp"] });
            document.documentElement.style.overflow = "";
        } else if (IS_PHONE) {
            // phones: the push-in scales the whole room and rack every frame,
            // which phones can't keep smooth. A short fade looks cleaner.
            gsap.set(fg, { autoAlpha: 0 });
            gsap.set(desk, { autoAlpha: 0 });
            gsap.set(blur, { autoAlpha: 1 });
            gsap.set(fairy, { autoAlpha: 0.35 });
            gsap.set(grade, { opacity: LOOK_FINAL["--grade"] });
            gsap.set(lamp, { opacity: LOOK_FINAL["--lamp"] });
            gsap.set(rack, { autoAlpha: 1 });
            gsap.set(tilt, { scale: 1.04, y: 14, autoAlpha: 0 });
            loaderGone.then(() => {
                if (!alive) return;
                gsap.to(tilt,
                {
                    scale: 1, y: 0, autoAlpha: 1, duration: 0.9, delay: 0.15, ease: "power2.out",
                    onComplete: () => { gsap.set(tilt, { clearProps: "willChange" }); markIntroSeen(); },
                });
            });
            document.documentElement.style.overflow = "";
        } else {
            // the swap fades several big layers at once; giving them their own
            // GPU layer keeps the browser from repainting them. Set now (behind
            // the loader) so the layers already exist when the first frame runs.
            gsap.set([desk, fg, ...blur], { willChange: "opacity" });
            // just barely visible, so the browser uploads the rack picture to the
            // GPU now, behind the loader, and not as it fades in mid push-in
            gsap.set(snap, { autoAlpha: 0.01 });
            root.classList.add("is-intro"); // see rack-3d.css
            const intro = gsap.timeline({
            paused: true, // starts when the loader fades (below)
            onComplete: () => {
                root.classList.remove("is-intro");
                document.documentElement.style.overflow = "";
                gsap.set([desk, fg, ...blur], { willChange: "auto" });
                markIntroSeen();
            },
        })
            // the push in
            .to(tilt, { scale: 1, y: 0, duration: PUSH_IN, ease: "power2.inOut" }, 0)
            // chair slides out first
            .to(fg, { yPercent: 35, scale: 1.3, autoAlpha: 0, duration: 1.1, ease: "power2.in" }, 0.15)
            // painted rack -> picture of the real rack. It's an image, so the GPU
            // scales it for free. Scaling the live rack every frame is what froze
            // the intro (the browser redraws all of it at the new size).
            .to(snap, { autoAlpha: 1, duration: 0.5, ease: "power1.inOut" }, 0.9)
            .to(desk, { autoAlpha: 0, duration: 0.5, ease: "power1.inOut" }, 0.9)
            // focus pull: room goes soft and darker
            .to(blur, { autoAlpha: 1, duration: 1, ease: "power1.inOut" }, 1.1)
            .to(fairy, { autoAlpha: 0.35, duration: 1 }, 1.1)
            // camera has landed: the live rack goes in under the picture (same
            // pixels, same lighting), then the picture goes. Nothing visibly changes.
            .set(rack, { opacity: 1 }, PUSH_IN)
            .set(snap, { autoAlpha: 0 }, PUSH_IN + 0.15)
            // then ease the lighting into the zoomed-in look
            .to(grade, { opacity: LOOK_FINAL["--grade"], duration: 0.6 }, PUSH_IN + 0.15)
            .to(lamp, { opacity: LOOK_FINAL["--lamp"], duration: 0.6 }, PUSH_IN + 0.15);
            // start while the loader is still fading so it reads as one move
            loaderGone.then(() => { if (alive) intro.delay(0.15).play(); });
        }

        return () => {
            alive = false;
            root.classList.remove("is-intro");
            document.documentElement.style.overflow = "";
            cameraState.goTo = () => { };
            window.clearTimeout(snapTimer);
            window.removeEventListener("scroll", onScroll);
            window.removeEventListener("touchstart", onTouchStart);
            window.removeEventListener("touchend", onTouchEnd);
            ScrollTrigger.removeEventListener("refreshInit", sizeScene);
            root.style.height = "";
        };
    }, { scope, dependencies: [ready], revertOnUpdate: true });
}

