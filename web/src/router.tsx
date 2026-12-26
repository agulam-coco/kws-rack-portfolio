import { Navigate, createBrowserRouter, createMemoryRouter } from "react-router";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

// The write-ups and the quick view are split into their own files and only
// download when someone opens them.
// `npm run build:artifact` makes a copy that runs from a single page with no
// server routes, so it keeps the route in memory.
const create = import.meta.env.MODE === "artifact" ? createMemoryRouter : createBrowserRouter;

export const router = create([
    { path: "/", element: <Home /> },
    // decibulb used to live here as "Mixer Lights", so old links still work
    { path: "/projects/mixer-lights", element: <Navigate to="/projects/decibulb" replace /> },
    { path: "/projects/:slug", lazy: () => import("./pages/ProjectPage").then((m) => ({ Component: m.default })) },
    // plain one-page version for recruiters and skimmers
    { path: "/quick", lazy: () => import("./pages/Quick").then((m) => ({ Component: m.default })) },
    { path: "/recruiters", element: <Navigate to="/quick" replace /> },
    { path: "*", element: <NotFound /> },
]);
