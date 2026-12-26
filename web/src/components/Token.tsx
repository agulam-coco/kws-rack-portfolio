import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import type { Handle } from "../lib/tokens/engine";
import { isNarrow } from "../lib/screen";

// A project's spinning token. The 3D code is its own download and only comes
// in after the page is up. Without WebGL the token just isn't there.
export default function Token({ id, shown }: { id: string; shown: boolean }) {
    const go = useNavigate();
    const canvas = useRef<HTMLCanvasElement>(null);
    const handle = useRef<Handle | null>(null);
    const on = isNarrow() || shown; // phones show them all, down the page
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
        }).catch(() => { /* offline or blocked: the words still work */ });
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
                // the button on the screen changes the lights, then opens the write-up.
                // Anywhere else on the token is the plain link around it.
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                if (handle.current?.approve(e.clientX, e.clientY, () => go(`/projects/${id}`))) e.preventDefault();
            }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") handle.current?.play(false); }}
        />
    );
}
