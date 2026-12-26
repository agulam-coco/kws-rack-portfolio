import { useEffect, type RefObject } from "react";
import { useLocation } from "react-router";

// Moving between pages here doesn't load anything new, so focus would be left
// on a link that's gone. Put it at the top of the page you went to, which also
// makes screen readers announce it. The first load is left to the browser.
export function usePageFocus(page: RefObject<HTMLElement | null>) {
    const { key } = useLocation();
    useEffect(() => {
        if (key !== "default") page.current?.focus({ preventScroll: true });
    }, [key, page]);
}
