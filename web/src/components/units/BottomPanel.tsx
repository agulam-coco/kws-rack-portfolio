import { useEffect, useRef } from "react";
import { getProject } from "../../data/projects";
import { experience, person } from "../../data/site";
import { useActive } from "../../lib/active";
import { jumpTo } from "../../lib/cameraState";
import { toColumns } from "../../lib/dotFont";
import { lights, useLight } from "../../lib/lights";
import { isNarrow, reducedMotion } from "../../lib/screen";

const W = 400, H = 104; // must be the same as .dots in rack.css
const PITCH = 8; // px between dots
const COLS = W / PITCH, ROWS = H / PITCH;
const TOP = 3; // rows above the text
const STEP = 70; // ms for each move of one dot to the left
const SHARP = 3; // draw at 3 times the size, because the rack becomes larger

/** The text that moves across the display: the jobs and the email address. */
const NEWS = [...experience.map((e) => `${e.org} ${e.when.slice(-4)}`), person.email].join("     ") + "     ";

/**
 * The dot display at the bottom of the rack. A click goes to the contact panel.
 *
 * It shows the jobs and the email address, in the color of the selected light. When a project is
 * active, it shows the name of that project.
 */
export default function BottomPanel() {
    const canvas = useRef<HTMLCanvasElement>(null);
    const color = lights[useLight()].led;
    const active = useActive();
    const name = active && !isNarrow() ? getProject(active)?.name ?? "" : "";
    const at = useRef(0); // how far the text moved; it stays the same when the color changes

    useEffect(() => {
        const el = canvas.current!;
        const ctx = el.getContext("2d")!;
        const short = toColumns(name || (reducedMotion() ? "Jason" : ""));
        const fixed = short.length > 0 && short.length <= COLS; // true if the text is short and does not move
        const cols = fixed ? short : toColumns(name ? `${name}   ` : NEWS);
        const start = Math.floor((COLS - cols.length) / 2);

        /** Draws all the dots. `shift` is the first column of the text to show. */
        const draw = (shift: number) => {
            ctx.setTransform(SHARP, 0, 0, SHARP, 0, 0);
            ctx.clearRect(0, 0, W, H);
            const off = new Path2D(), on = new Path2D();
            for (let c = 0; c < COLS; c++) {
                const bits = (fixed ? cols[c - start] : cols[(c + shift) % cols.length]) ?? 0;
                for (let r = 0; r < ROWS; r++) {
                    const lit = r >= TOP && r < TOP + 7 && (bits >> (r - TOP)) & 1;
                    const x = (c + 0.5) * PITCH, y = (r + 0.5) * PITCH, size = lit ? 3.3 : 2.3;
                    const path = lit ? on : off;
                    path.moveTo(x + size, y);
                    path.arc(x, y, size, 0, Math.PI * 2);
                }
            }
            ctx.fillStyle = "#232426";
            ctx.fill(off);
            ctx.fillStyle = color;
            ctx.fill(on);
        };

        draw(at.current);
        if (fixed) return;

        // The text moves only while the display is in view.
        let timer = 0;
        const io = new IntersectionObserver(([e]) => {
            window.clearInterval(timer);
            if (e.isIntersecting) timer = window.setInterval(() => draw(++at.current), STEP);
        });
        io.observe(el);
        return () => { io.disconnect(); window.clearInterval(timer); };
    }, [color, name]);

    return (
        <section className="unit plate bottom" data-stage="contact">
            <button className="dots" aria-label="Go to contact" onClick={() => jumpTo("contact", "contact")}>
                <canvas ref={canvas} width={W * SHARP} height={H * SHARP} />
            </button>
            <span className="rj45" data-jack="contact" />
        </section>
    );
}
