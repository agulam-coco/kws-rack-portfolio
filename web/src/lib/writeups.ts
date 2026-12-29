import type { ComponentType } from "react";
import type { Project } from "../data/projects";

/**
 * Finds the write-ups in `content/projects`. Each write-up is a separate download, and the
 * browser gets it only when a visitor opens it.
 */
type Loader = () => Promise<{ default: ComponentType }>;
const files: Record<string, Loader | undefined> = import.meta.glob<{ default: ComponentType }>("../content/projects/*.mdx");

/** Returns the function that loads a write-up, or `undefined` if there is no file. */
export const loadWriteup = (id: string) => files[`../content/projects/${id}.mdx`];
/** Returns true if the project has a write-up. */
export const hasWriteup = (p: Project) => !!loadWriteup(p.id);
