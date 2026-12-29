/** Who the site is about. The pages and the rack use this data. */
export const person = {
    name: "Jason Chigabatia",
    bio: "I particularly enjoy building things that have both a software and a hardware component.",
    email: "chigabat@grinnell.edu",
    linkedin: "https://linkedin.com/in/jason-chigabatia",
    github: "https://github.com/agulam-coco",
    // The artifact build cannot contain a PDF, so it links to the live file.
    resume: import.meta.env.MODE === "artifact" ? "https://jasonchigabatia.com/resume.pdf" : "/resume.pdf",
    photo: "/media/me.webp",
};

/** The stops on the way down the rack. Each id agrees with a `data-stage` attribute in the rack. */
export const stages = [
    { id: "home" },
    { id: "projects" },
    { id: "builds" },
    { id: "contact" },
] as const;

/** The id of a stop. */
export type StageId = (typeof stages)[number]["id"];

/**
 * The ports of the switch, which is the menu of the site. The cable of each port goes to the jack
 * with the same id. Home has no cable.
 */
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

/** The jobs. `did` is the text in the quick view. `line` is the short text on the contact panel. */
export const experience = [
    { org: "Mid City Engineering", role: "Software engineering intern", when: "Summer 2026", did: "Built two Next.js dashboards on Odoo that the CEO and about 15 other people use, and ESP32 firmware for a round display.", line: "Intern, summer 2026. Built live dashboards and ESP32 display firmware." },
    { org: "P3+Uplift", role: "Software engineering intern", when: "Summer 2025", did: "Trained a TensorFlow model to spot livestock feed problems in photos, and built AWS alerts for the sensor data.", line: "Intern, summer 2025. Trained a model that spots livestock feed problems." },
];

/** The school. It is the last item in the list on the contact panel. */
export const school = {
    name: "Grinnell College",
    line: "CS and linguistics, class of 2028.",
};

/** The skills in the quick view. */
export const stack = ["C", "TypeScript", "Python", "ESP-IDF", "Next.js", "Linux"];
