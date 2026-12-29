// The correct content of the site. A person writes this list by hand. If a link in src/ changes
// by accident, the tests do not agree with it and fail.
//
// When you add or change a project or a link, also change it here.

export const SITE = "https://jasonchigabatia.com";
// The links to me.
export const EMAIL = "chigabat@grinnell.edu";
export const GITHUB = "https://github.com/agulam-coco";
export const LINKEDIN = "https://linkedin.com/in/jason-chigabatia";

/** One project and its links. */
type Expected = { id: string; name: string; github?: string; live?: string };

/** All the projects, in the sequence that the site shows. */
export const PROJECTS: Expected[] = [
    { id: "watch-my-tokens", name: "Watch My Tokens", github: `${GITHUB}/watch-my-tokens` },
    { id: "decibulb", name: "decibulb", github: `${GITHUB}/decibulb` },
    { id: "wifidar", name: "wifidar", github: `${GITHUB}/wifidar` },
    { id: "freesound", name: "Freesound", live: "https://freesound.us.reclaim.cloud/" },
    { id: "guitars", name: "Music" },
    { id: "server-rack", name: "Server Rack" },
];

/** The addresses of all the pages. */
export const PATHS = ["/", "/quick", ...PROJECTS.map((p) => `/projects/${p.id}`)];
