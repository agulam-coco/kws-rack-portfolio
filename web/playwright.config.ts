import { defineConfig, devices } from "@playwright/test";

// Tests run against the production build, the same files Vercel serves.
export default defineConfig({
    testDir: "tests",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    workers: 2,
    timeout: 60_000,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: { baseURL: "http://localhost:4173", trace: process.env.CI ? "retain-on-failure" : "off" },
    webServer: {
        command: "npm run build && npx vite preview --port 4173 --strictPort",
        url: "http://localhost:4173",
        reuseExistingServer: false,
        timeout: 180_000,
    },
    projects: [
        { name: "desktop", testIgnore: /(mobile|external)\.spec/, use: { ...devices["Desktop Chrome"] } },
        { name: "mobile", testMatch: /(mobile|pages|boot|keyboard)\.spec/, use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
        // other people's sites: kept apart so their bad day is easy to tell from a bug here
        { name: "external", testMatch: /external\.spec/ },
    ],
});
