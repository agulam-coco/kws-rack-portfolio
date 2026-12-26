export const person = {
    name: "Jason Chigabatia",
    bio: "Jason Chigabatia studies CS and linguistics at Grinnell and likes mixing software with hardware.",
    email: "chigabat@grinnell.edu",
    linkedin: "https://linkedin.com/in/jason-chigabatia",
    github: "https://github.com/agulam-coco",
    // the private preview can't host a PDF, so it borrows the live one
    resume: import.meta.env.MODE === "artifact" ? "https://jasonchigabatia.com/resume.pdf" : "/resume.pdf",
    photo: "/media/me.webp",
};

// The stops on the way down the rack. Each id matches a data-stage in the rack.
export const stages = [
    { id: "home" },
    { id: "projects" },
    { id: "builds" },
    { id: "contact" },
] as const;

export type StageId = (typeof stages)[number]["id"];

// The switch is the menu. Each port has a cable to the jack with the same id.
export const ports: { label: string; stage: StageId; cable: string }[] = [
    { label: "Home", stage: "home", cable: "home" },
    { label: "Tokens", stage: "projects", cable: "watch-my-tokens" },
    { label: "decibulb", stage: "projects", cable: "decibulb" },
    { label: "wifidar", stage: "projects", cable: "wifidar" },
    { label: "Freesound", stage: "projects", cable: "freesound" },
    { label: "Music", stage: "builds", cable: "guitars" },
    { label: "Rack", stage: "builds", cable: "server-rack" },
    { label: "Contact", stage: "contact", cable: "contact" },
];

export const experience = [
    { org: "Mid City Engineering", role: "Software engineering intern", when: "Summer 2026", did: "Next.js dashboards on Odoo and ESP32 display firmware" },
    { org: "P3+Uplift", role: "Software engineering intern", when: "Summer 2025", did: "A TensorFlow model and AWS alerts for livestock feed" },
];

export const stack = ["C", "TypeScript", "Python", "ESP-IDF", "Next.js", "Linux"];
