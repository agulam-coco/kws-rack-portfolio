import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { Analytics } from "@vercel/analytics/react";
import { router } from "./router";
import { restoreLight } from "./lib/lights";
import "@fontsource-variable/archivo/standard.css";
import "./styles/globals.css";

restoreLight();

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        {import.meta.env.MODE === "production" && <Analytics />}
        <RouterProvider router={router} />
    </StrictMode>
);
