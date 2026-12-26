// The boot screen waits for the font and the token models, and the name and
// the rack wait for the boot screen. It only runs when the site is opened, not
// when you come back from a write-up.
let done: () => void = () => { };
export const booted = new Promise<void>((r) => { done = r; });
export let isBooted = false;
export function finishBoot() { isBooted = true; done(); }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function load(onProgress: (p: number) => void) {
    const jobs: Promise<unknown>[] = [
        document.fonts.load('400 17px "Archivo Variable"'),
        document.fonts.load('850 80px "Archivo Variable"'),
        import("./tokens/engine"),
        wait(500),
    ];
    let n = 0;
    const each = jobs.map((j) => j.catch(() => { }).then(() => onProgress(++n / jobs.length)));
    return Promise.race([Promise.all(each), wait(5000)]); // never hold a slow connection for long
}
