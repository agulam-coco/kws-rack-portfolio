export type Project = {
    id: string;                 // URL slug + cable id
    name: string;
    shelf: "nodes" | "builds";
    color: string;
    event?: string;
    summary: string;
    line: string;               // one short sentence, set big beside the rack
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
        line: "A tiny screen on your monitor where you approve what your AI agents do.",
        tags: ["ESP32-C3", "Hardware", "Claude Code"],
        links: { github: "https://github.com/agulam-coco/watch-my-tokens" },
    },
    {
        id: "decibulb", name: "decibulb", shelf: "nodes", color: "#ec4899",
        wall: "decibulb", date: "December 2026",
        summary: "An old MIDI mixer hooked up to a Raspberry Pi, so the faders control my room's lights.",
        line: "An old mixer whose faders control the lights in my room.",
        tags: ["Raspberry Pi", "Python", "MIDI", "Bluetooth"],
        links: { github: "https://github.com/agulam-coco/decibulb" },
    },
    {
        id: "wifidar", name: "wifidar", shelf: "nodes", color: "#3b82f6",
        wall: "wifidar", date: "December 2026",
        summary: "An ESP32 that streams Wi-Fi into Foxglove as a 3D radar, with a panel that sends commands back to the board.",
        line: "A little board that turns the Wi-Fi around it into a 3D radar.",
        tags: ["ESP32-C3", "Foxglove", "Python"],
        links: { github: "https://github.com/agulam-coco/wifidar" },
    },
    {
        id: "freesound", name: "Freesound", shelf: "nodes", color: "#22c55e",
        event: "Grinnell College",
        wall: "freesound", date: "October 2026",
        summary: "Grinnell's student music group. I help run it and built the website.",
        line: "Grinnell's student music group. I help run it and built the website.",
        tags: ["React", "Vite", "Express"],
        links: { live: "https://freesound.us.reclaim.cloud/" },
    },
    {
        id: "guitars", name: "Music", shelf: "builds", color: "#a855f7",
        wall: "music", date: "October 2026",
        summary: "I play bass and guitar, mostly improv.",
        line: "I play bass and guitar, mostly improv.",
        tags: ["Bass", "Guitar", "Improv"],
    },
    {
        id: "server-rack", name: "Server Rack", shelf: "builds", color: "#14b8a6",
        wall: "rack", date: "October 2026",
        summary: "My homelab and the rack this site is based on.",
        line: "My homelab, and the rack this site is based on.",
        tags: ["Raspberry Pi", "Linux"],
    },
];

export const nodes = projects.filter((p) => p.shelf === "nodes");
export const builds = projects.filter((p) => p.shelf === "builds");
export const getProject = (id: string) => projects.find((p) => p.id === id);
