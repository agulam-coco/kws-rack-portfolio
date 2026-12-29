/**
 * One project on the rack.
 *
 * To add a write-up, add the file `src/content/projects/<id>.mdx`. If there is no file, the page
 * says that the write-up is not ready.
 */
export type Project = {
    id: string; // the address of the page and the id of the cable
    name: string;
    // The shelf that holds the project: "nodes" is Projects, and "builds" is Builds.
    shelf: "nodes" | "builds";
    color: string; // the band on the drive
    summary: string; // the text in the quick view and for search engines
    line: string; // one short sentence, in large letters beside the rack
    wall: string; // the very large word at the top of the write-up (a short word is better)
    date: string; // the month of the write-up
    links?: { github?: string; live?: string };
};

/** All the projects, in the sequence that the site shows. */
export const projects: Project[] = [
    {
        id: "watch-my-tokens", name: "Watch My Tokens", shelf: "nodes", color: "#e3342f",
        wall: "tokens", date: "October 2026",
        summary: "A tiny screen on your monitor showing what your AI agents are doing, with a real button to approve risky actions.",
        line: "A tiny screen on your monitor where you approve what your AI agents do.",
        links: { github: "https://github.com/agulam-coco/watch-my-tokens" },
    },
    {
        id: "decibulb", name: "decibulb", shelf: "nodes", color: "#ec4899",
        wall: "decibulb", date: "December 2026",
        summary: "An old MIDI mixer hooked up to a Raspberry Pi, so the faders control my room's lights.",
        line: "An old mixer whose faders control the lights in my room.",
        links: { github: "https://github.com/agulam-coco/decibulb" },
    },
    {
        id: "wifidar", name: "wifidar", shelf: "nodes", color: "#3b82f6",
        wall: "wifidar", date: "December 2026",
        summary: "An ESP32 that streams Wi-Fi into Foxglove as a 3D radar, with a panel that sends commands back to the board.",
        line: "A little board that turns the Wi-Fi around it into a 3D radar.",
        links: { github: "https://github.com/agulam-coco/wifidar" },
    },
    {
        id: "freesound", name: "Freesound", shelf: "nodes", color: "#22c55e",
        wall: "freesound", date: "October 2026",
        summary: "Grinnell's student music group. I help run it and built the website.",
        line: "Grinnell's student music group. I help run it and built the website.",
        links: { live: "https://freesound.us.reclaim.cloud/" },
    },
    {
        id: "guitars", name: "Music", shelf: "builds", color: "#a855f7",
        wall: "music", date: "October 2026",
        summary: "I play bass and guitar, mostly improv.",
        line: "I play bass and guitar, mostly improv.",
    },
    {
        id: "server-rack", name: "Server Rack", shelf: "builds", color: "#14b8a6",
        wall: "rack", date: "October 2026",
        summary: "My homelab and the rack this site is based on.",
        line: "My homelab, and the rack this site is based on.",
    },
];

/** The projects on the Projects shelf. */
export const nodes = projects.filter((p) => p.shelf === "nodes");
/** The projects on the Builds shelf. */
export const builds = projects.filter((p) => p.shelf === "builds");
/** Finds a project by its id. */
export const getProject = (id: string) => projects.find((p) => p.id === id);
