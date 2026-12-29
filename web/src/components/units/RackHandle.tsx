/** One of the two handles on top of the rack, as you see it from the front. */
export default function RackHandle({ side }: { side: "l" | "r" }) {
    return <span className={`rack-handle ${side}`} aria-hidden />;
}
