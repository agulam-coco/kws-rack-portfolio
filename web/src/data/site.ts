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
    { org: "Mid City Engineering", role: "Software engineering intern", when: "Summer 2026", did: "Built two Next.js dashboards on Odoo that the CEO and about 15 other people use, and ESP32 firmware for a round display." },
    { org: "P3+Uplift", role: "Software engineering intern", when: "Summer 2025", did: "Trained a TensorFlow model to spot livestock feed problems in photos, and built AWS alerts for the sensor data." },
];

// the third column on the contact page
export const school = {
    name: "Grinnell College",
    line: "CS and linguistics, class of 2028",
    more: "I help run Freesound, the student music group, and do outreach for ColorStack.",
};

export const looking = "Looking for a software internship for summer 2027.";

export const stack = ["C", "TypeScript", "Python", "ESP-IDF", "Next.js", "Linux"];
