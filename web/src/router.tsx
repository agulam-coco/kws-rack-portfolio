import { Navigate, createBrowserRouter, createMemoryRouter } from "react-router";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

/**
 * The routes of the site.
 *
 * The write-ups and the quick view are separate downloads. The browser gets them only when a
 * visitor opens them.
 */
// The artifact build is a single page without server routes. Thus it keeps the route in memory.
const create = import.meta.env.MODE === "artifact" ? createMemoryRouter : createBrowserRouter;

/** The router that `main.tsx` starts. */
export const router = create([
    { path: "/", element: <Home /> },
    // The old name of decibulb was "Mixer Lights". This redirect keeps the old links correct.
    { path: "/projects/mixer-lights", element: <Navigate to="/projects/decibulb" replace /> },
    { path: "/projects/:slug", lazy: () => import("./pages/ProjectPage").then((m) => ({ Component: m.default })) },
    // A plain page for recruiters and for visitors who have little time.
    { path: "/quick", lazy: () => import("./pages/Quick").then((m) => ({ Component: m.default })) },
    // An old address of the quick view.
    { path: "/recruiters", element: <Navigate to="/quick" replace /> },
    { path: "*", element: <NotFound /> },
]);
