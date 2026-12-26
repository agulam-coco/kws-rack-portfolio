// What the site promises. Written out by hand on purpose: if a link in src/
// changes by accident, the tests disagree with it and fail.
// When you add or change a project or a link on purpose, change it here too.

export const SITE = "https://jasonchigabatia.com";
export const EMAIL = "chigabat@grinnell.edu";
export const GITHUB = "https://github.com/agulam-coco";
export const LINKEDIN = "https://linkedin.com/in/jason-chigabatia";

export type Expected = { id: string; name: string; github?: string; live?: string };

export const PROJECTS: Expected[] = [
    { id: "watch-my-tokens", name: "Watch My Tokens", github: `${GITHUB}/watch-my-tokens` },
    { id: "decibulb", name: "decibulb", github: `${GITHUB}/decibulb` },
    { id: "wifidar", name: "wifidar", github: `${GITHUB}/wifidar` },
    { id: "freesound", name: "Freesound", live: "https://freesound.us.reclaim.cloud/" },
    { id: "guitars", name: "Music" },
    { id: "server-rack", name: "Server Rack" },
];

export const PATHS = ["/", "/quick", ...PROJECTS.map((p) => `/projects/${p.id}`)];
