import { defineConfig, devices } from "@playwright/test";

// The tests use the production build, which contains the same files as Vercel.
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
        // The links to other sites have their own project, so that you can see if a failure comes
        // from a different site.
        { name: "external", testMatch: /external\.spec/ },
    ],
});
