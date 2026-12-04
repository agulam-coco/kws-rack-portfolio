import { Navigate, createBrowserRouter } from "react-router";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

// Home loads right away. The write-up and snapshot pages are split into their
// own files and only download when someone opens them, so the first visit
// doesn't pay for code it isn't using.
export const router = createBrowserRouter([
    { path: "/", element: <Home /> },
    // decibulb used to live here as "Mixer Lights", so old links still work
    { path: "/projects/mixer-lights", element: <Navigate to="/projects/decibulb" replace /> },
    { path: "/projects/:slug", lazy: () => import("./pages/ProjectPage").then((m) => ({ Component: m.default })) },
    // plain one-page version for recruiters and skimmers
    { path: "/quick", lazy: () => import("./pages/Quick").then((m) => ({ Component: m.default })) },
    { path: "/recruiters", element: <Navigate to="/quick" replace /> },
    { path: "/snapshot", lazy: () => import("./pages/Snapshot").then((m) => ({ Component: m.default })) },
    { path: "*", element: <NotFound /> },
]);
