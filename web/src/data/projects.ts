export type Project = {
    id: string;                 // URL slug + cable id
    name: string;
    shelf: "nodes" | "builds";
    color: string;
    event?: string;
    summary: string;
    more: string;               // one or two short lines under the summary, beside the rack
    tags: string[];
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
        wall: "tokens", date: "October 2026",
        summary: "A tiny screen on your monitor showing what your AI agents are doing, with a real button to approve risky actions.",
        more: "I built it with Robert Cifuentes at ShellHacks. Tap to approve, hold to deny.",
        tags: ["ESP32-C3", "Hardware", "Claude Code"],
        links: { github: "https://github.com/agulam-coco/watch-my-tokens" },
    },
    {
        id: "decibulb", name: "decibulb", shelf: "nodes", color: "#ec4899",
        wall: "decibulb", date: "December 2026",
        summary: "An old MIDI mixer hooked up to a Raspberry Pi, so the faders control my room's lights.",
        more: "It talks to the bulbs over Bluetooth, and it's open source so you can hook up your own mixer.",
        tags: ["Raspberry Pi", "Python", "MIDI", "Bluetooth"],
        links: { github: "https://github.com/agulam-coco/decibulb" },
    },
    {
        id: "wifidar", name: "wifidar", shelf: "nodes", color: "#3b82f6",
        wall: "wifidar", date: "December 2026",
        summary: "An ESP32 that streams Wi-Fi into Foxglove as a 3D radar, with a panel that sends commands back to the board.",
        more: "Taller bars mean stronger networks.",
        tags: ["ESP32-C3", "Foxglove", "Python"],
        links: { github: "https://github.com/agulam-coco/wifidar" },
    },
    {
        id: "freesound", name: "Freesound", shelf: "nodes", color: "#22c55e",
        event: "Grinnell College",
        wall: "freesound", date: "October 2026",
        summary: "Grinnell's student music group. I help run it and built the website.",
        more: "It's been around since 1998. We put on shows, keep a practice room, and started Battle of the Bands.",
        tags: ["React", "Vite", "Express"],
        links: { live: "https://freesound.us.reclaim.cloud/" },
    },
    {
        id: "guitars", name: "Music", shelf: "builds", color: "#a855f7",
        wall: "music", date: "October 2026",
        summary: "I play bass and guitar, mostly improv.",
        more: "My main guitar is a Charvel I picked up in Chicago, but these days I mostly play bass.",
        tags: ["Bass", "Guitar", "Improv"],
    },
    {
        id: "server-rack", name: "Server Rack", shelf: "builds", color: "#14b8a6",
        wall: "rack", date: "October 2026",
        summary: "My homelab and the rack this site is based on.",
        more: "3D printed, and it backs up my photos so I can drop iCloud.",
        tags: ["Raspberry Pi", "Linux"],
    },
];

export const nodes = projects.filter((p) => p.shelf === "nodes");
export const builds = projects.filter((p) => p.shelf === "builds");
export const getProject = (id: string) => projects.find((p) => p.id === id);
