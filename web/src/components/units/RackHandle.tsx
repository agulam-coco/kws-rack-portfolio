// One of the two carry handles on top, seen from the front.
export default function RackHandle({ side }: { side: "l" | "r" }) {
    return <span className={`rack-handle ${side}`} aria-hidden />;
}
