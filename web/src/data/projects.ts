export type Project = {
    id: string;                 // URL slug + cable id
    name: string;
    shelf: "nodes" | "builds";
    color: string;
    event?: string;
    summary: string;
    tags: string[];
    photo: string;              // shown beside the rack when you point at the project
    wall: string;               // the giant word at the top of the write-up (short is better)
    date: string;               // when the write-up went up
    links?: { github?: string; live?: string };
    // A write-up is just a file: src/content/projects/<id>.mdx
    // If it exists, clicking the project opens it, and its header links to
    // GitHub / the live site. If not, clicking goes to live, then GitHub.
};

export const projects: Project[] = [
    {
        id: "watch-my-tokens", name: "Watch My Tokens", shelf: "nodes", color: "#e3342f",
        event: "ShellHacks 2026",
        photo: "/media/projects/watch-my-tokens/approve.webp", wall: "tokens", date: "October 2026",
        summary: "A tiny screen on your monitor showing what your AI agents are doing, with a real button to approve risky actions.",
        tags: ["ESP32-C3", "Hardware", "Claude Code"],
        links: { github: "https://github.com/agulam-coco/watch-my-tokens" },
    },
    {
        id: "decibulb", name: "decibulb", shelf: "nodes", color: "#ec4899",
        photo: "/media/projects/decibulb/desk.webp", wall: "decibulb", date: "December 2026",
        summary: "An old MIDI mixer hooked up to a Raspberry Pi, so the faders control my room's lights.",
        tags: ["Raspberry Pi", "Python", "MIDI", "Bluetooth"],
        links: { github: "https://github.com/agulam-coco/decibulb" },
    },
    {
        id: "wifidar", name: "wifidar", shelf: "nodes", color: "#3b82f6",
        photo: "/media/projects/wifidar/board.webp", wall: "wifidar", date: "December 2026",
        summary: "An ESP32 that streams Wi-Fi into Foxglove as a 3D radar, with a panel that sends commands back to the board.",
        tags: ["ESP32-C3", "Foxglove", "Python"],
        links: { github: "https://github.com/agulam-coco/wifidar" },
    },
    {
        id: "freesound", name: "Freesound", shelf: "nodes", color: "#22c55e",
        event: "Grinnell College",
        photo: "/media/projects/freesound/hero.webp", wall: "freesound", date: "October 2026",
        summary: "Grinnell's student music group. I help run it and built the website.",
        tags: ["React", "Vite", "Express"],
        links: { live: "https://freesound.us.reclaim.cloud/" },
    },
    {
        id: "guitars", name: "Music", shelf: "builds", color: "#a855f7",
        photo: "/media/projects/guitars/hero.webp", wall: "music", date: "October 2026",
        summary: "I play bass and guitar, mostly improv.",
        tags: ["Bass", "Guitar", "Improv"],
    },
    {
        id: "server-rack", name: "Server Rack", shelf: "builds", color: "#14b8a6",
        photo: "/media/projects/server-rack/hero.webp", wall: "rack", date: "October 2026",
        summary: "My homelab and the rack this site is based on.",
        tags: ["Raspberry Pi", "Linux"],
    },
];

export const nodes = projects.filter((p) => p.shelf === "nodes");
export const builds = projects.filter((p) => p.shelf === "builds");
export const getProject = (id: string) => projects.find((p) => p.id === id);
