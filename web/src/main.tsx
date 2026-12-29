/**
 * Entry point of the site.
 *
 * It sets the saved light, loads the global styles and starts the router. Vercel Analytics runs
 * in the production build only.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { Analytics } from "@vercel/analytics/react";
import { router } from "./router";
import { startLight } from "./lib/lights";
import "@fontsource-variable/archivo/standard.css";
import "./styles/globals.css";

startLight();

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        {import.meta.env.MODE === "production" && <Analytics />}
        <RouterProvider router={router} />
    </StrictMode>
);
