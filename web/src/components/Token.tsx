import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import type { Handle } from "../lib/tokens/engine";
import { isNarrow } from "../lib/screen";

/**
 * The 3D token of a project, which turns continuously.
 *
 * The 3D code is a separate download that starts after the page shows. Without WebGL, there is no
 * token.
 *
 * @param id - The project id, or `"contact"`.
 * @param shown - True if the token is on the open panel.
 */
export default function Token({ id, shown }: { id: string; shown: boolean }) {
    const go = useNavigate();
    const canvas = useRef<HTMLCanvasElement>(null);
    const handle = useRef<Handle | null>(null);
    const on = isNarrow() || shown; // phones show all the tokens
    const latest = useRef(on);

    useEffect(() => {
        latest.current = on;
        handle.current?.show(on);
    }, [on]);

    useEffect(() => {
        let gone = false;
        import("../lib/tokens/engine").then(({ mount }) => {
            if (gone || !canvas.current) return;
            handle.current = mount(canvas.current, id, isNarrow());
            handle.current?.show(latest.current);
        }).catch(() => { /* the download failed: the text is still there */ });
        return () => { gone = true; handle.current?.remove(); handle.current = null; };
    }, [id]);

    return (
        <canvas
            ref={canvas}
            className="token"
            aria-hidden
            onPointerEnter={(e) => { if (e.pointerType === "mouse") handle.current?.play(true); }}
            onPointerMove={(e) => { if (e.pointerType === "mouse") handle.current?.aim(e.clientX, e.clientY); }}
            onClick={(e) => {
                // The Watch My Tokens screen has a button. It changes the lights, then opens the
                // write-up. All the other parts of a token use the link around it.
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                if (handle.current?.approve(e.clientX, e.clientY, () => go(`/projects/${id}`))) e.preventDefault();
            }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") handle.current?.play(false); }}
        />
    );
}
