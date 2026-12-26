// Phones and narrow windows get a normal scrolling page. Wider screens get the
// scene, where scrolling moves the rack. Keep in sync with the CSS (scene.css).
export const NARROW = "(max-width: 900px), (max-aspect-ratio: 1/1)";
export const isNarrow = () => window.matchMedia(NARROW).matches;
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
