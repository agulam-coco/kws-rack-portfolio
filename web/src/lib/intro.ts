// Decided once when the page loads, before anything renders.

// ---------- returning visitors skip the intro ----------
// The push-in only plays the first time. Visit /?intro to see it again.
const SEEN_KEY = "rack-intro-seen";

function introSeen() {
    if (new URLSearchParams(location.search).has("intro")) return false;
    try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; }
}

// resolves when the intro's camera move is done (the LCD waits for it)
let landed: () => void = () => { };
export const introLanded = new Promise<void>((r) => { landed = r; });

export function markIntroSeen() {
    try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* private mode etc. */ }
    landed();
}

export const SKIP_INTRO = introSeen();
// hud.css uses this to show the side text right away
if (SKIP_INTRO) document.documentElement.dataset.intro = "seen";

// ---------- phones get lighter assets ----------
export const IS_PHONE = window.matchMedia("(max-width: 700px)").matches;

// Room images. With the intro skipped, only the blurred layers ever show,
// so the sharp ones (and the chair) aren't downloaded at all.
const room = (f: string) => `/media/room/${f}`;
// Phones skip the room entirely (phone.css uses one blurred photo instead).
const sharp = !SKIP_INTRO && !IS_PHONE;
export const ROOM_SRC = {
    bg: sharp ? room("room-bg.webp") : undefined,
    bgBlur: room("room-bg-blur.webp"),
    deskEmpty: sharp ? room("room-desk-empty.webp") : undefined,
    deskEmptyBlur: IS_PHONE ? undefined : room("room-desk-empty-blur.webp"),
    desk: sharp ? room("room-desk.webp") : undefined,
    // the real rack as a picture, moved during the push-in (npm run snapshot)
    rackSnap: sharp ? room("rack-snap.webp") : undefined,
    fg: sharp ? room("room-fg.webp") : undefined,
};

// ---------- loader -> intro handoff ----------
// The push-in waits for the loader to start fading, otherwise half of it
// plays behind the loader and you only see the tail end of it.
let release: () => void = () => { };
export const loaderGone = new Promise<void>((r) => { release = r; });
export const releaseIntro = () => release();
