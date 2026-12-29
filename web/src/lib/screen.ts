/**
 * The media query for phones and narrow windows. These get a usual page that scrolls. Wider
 * screens get the scene, where the scroll position moves the rack.
 *
 * If you change this query, also change it in `scene.css`.
 */
export const NARROW = "(max-width: 900px), (max-aspect-ratio: 1/1)";
/** Returns true if the window uses the phone layout. */
export const isNarrow = () => window.matchMedia(NARROW).matches;
/** Returns true if the visitor prefers less motion. */
export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
