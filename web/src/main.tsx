import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { router } from "./router";
import { Analytics } from "@vercel/analytics/react"
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
// stand-in handwriting for the sticky notes, until they are photos
import "@fontsource/nanum-pen-script/latin-400.css";
import "./styles/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Analytics />
    <RouterProvider router={router} />
  </StrictMode>
);