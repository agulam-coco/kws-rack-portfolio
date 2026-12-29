/**
 * Controls the start of the site.
 *
 * The boot screen waits for the font and for the token code. The name and the rack wait for the
 * boot screen. The boot screen runs when the visitor opens the site, but not after a write-up.
 */
let done: () => void = () => { };
/** Resolves when the boot screen goes away. */
export const booted = new Promise<void>((r) => { done = r; });
/** True after the boot screen goes away. */
export let isBooted = false;

/** Reports that the boot screen is complete. */
export function finishBoot() { isBooted = true; done(); }

/** Resolves after `ms` milliseconds. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Loads the files that the first screen needs. A failed file does not stop the site.
 *
 * @param onProgress - Gets the completed part of the work, 0 to 1.
 * @returns A promise that resolves when all the work is complete, or after 5 seconds.
 */
export function load(onProgress: (p: number) => void) {
    const jobs: Promise<unknown>[] = [
        document.fonts.load('400 17px "Archivo Variable"'),
        document.fonts.load('850 80px "Archivo Variable"'),
        import("./tokens/engine"),
        wait(500),
    ];
    let n = 0;
    const each = jobs.map((j) => j.catch(() => { }).then(() => onProgress(++n / jobs.length)));
    return Promise.race([Promise.all(each), wait(5000)]); // the limit for a slow connection
}
