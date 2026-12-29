import { useEffect, type RefObject } from "react";
import { useLocation } from "react-router";

/**
 * Moves the focus to the top of a page when the visitor goes to it.
 *
 * The router does not load a new document, so the focus stays on a link that is gone. This hook
 * corrects that. It also makes screen readers announce the new page. On the first load, the
 * browser controls the focus.
 *
 * @param page - The main element of the page. It must have `tabIndex={-1}`.
 */
export function usePageFocus(page: RefObject<HTMLElement | null>) {
    const { key } = useLocation();
    useEffect(() => {
        // The router gives the key "default" to the first page of a visit.
        if (key !== "default") page.current?.focus({ preventScroll: true });
    }, [key, page]);
}
