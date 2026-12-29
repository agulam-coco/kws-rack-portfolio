import { CanvasTexture, Color, ShaderMaterial, TextureLoader, Vector3, type Texture } from "three";

/**
 * The part that a color has on a token.
 *
 * A token has no fixed colors. Each part has a role, and the selected light gives the color of
 * each role. The shader prints shadows as dots, like the dot display on the rack, so a token
 * never becomes gray.
 */
export type Role = "ink" | "paper" | "light" | "dark" | "pop";

/** The current color of each role. All the materials share these objects. */
export const palette: Record<Role, { value: Color }> = {
    ink: { value: new Color() }, // the same as the letters
    paper: { value: new Color() }, // the opposite of ink
    light: { value: new Color() }, // the lighter color of ink and paper
    dark: { value: new Color() }, // the darker color of ink and paper
    pop: { value: new Color() }, // the third color
};

/** The size of the shadow dots, in canvas pixels. The engine changes it for each canvas. */
export const dotSize = { value: 6 };

const vertexShader = `
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() {
    vUv = uv;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-p.xyz);
    gl_Position = projectionMatrix * p;
}`;

const fragmentShader = `
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
uniform vec3 uBase, uMark, uMark2, uDark, uLight, uSun;
uniform sampler2D uMap;
uniform float uHasMap, uLit, uDot;
void main() {
    vec3 base = uBase;
    if (uHasMap > 0.5) {
        vec4 m = texture2D(uMap, vUv);
        base = mix(base, uMark, smoothstep(0.35, 0.65, m.r));
        base = mix(base, uMark2, smoothstep(0.35, 0.65, m.g) * (1.0 - smoothstep(0.35, 0.65, m.b)));
    }
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float d = dot(n, uSun) * 0.5 + 0.5;

    // round dots on a 45 degree grid that grow as the surface turns away
    vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uDot;
    float r = length(fract(q) - 0.5);
    float shade = clamp((0.6 - d) / 0.5, 0.0, 1.0);
    float size = sqrt(shade) * 0.74;
    float dots = (1.0 - smoothstep(size - 0.07, size + 0.07, r)) * step(0.004, shade);
    vec3 col = mix(base, mix(base, uDark, 0.5), dots * uLit);

    // a clean band of light where it faces the lamp, and a hard glint
    col = mix(col, mix(base, uLight, 0.3), smoothstep(0.9, 0.915, d) * uLit);
    float glint = pow(max(dot(reflect(-uSun, n), normalize(vV)), 0.0), 40.0);
    col = mix(col, uLight, smoothstep(0.5, 0.56, glint) * 0.85 * uLit);
    gl_FragColor = vec4(col, 1.0);
}`;

/** The direction of the light. */
const sun = { value: new Vector3(-0.5, 0.62, 0.6).normalize() };

/**
 * Makes the material of a part.
 *
 * @param role - The base color.
 * @param opts - `map` is a drawing: its red parts get the color `mark`, and its green parts get
 *   `mark2`. `lit` is 0 for a part without shadows, such as a screen.
 */
export function paint(role: Role, opts: { map?: Texture; mark?: Role; mark2?: Role; lit?: number } = {}) {
    return new ShaderMaterial({
        vertexShader, fragmentShader,
        uniforms: {
            uBase: palette[role], uMark: palette[opts.mark ?? "ink"], uMark2: palette[opts.mark2 ?? "pop"],
            uDark: palette.dark, uLight: palette.light, uSun: sun, uDot: dotSize,
            uMap: { value: opts.map ?? null }, uHasMap: { value: opts.map ? 1 : 0 }, uLit: { value: opts.lit ?? 1 },
        },
    });
}

/** The two colors for a drawing: red becomes `mark`, and green becomes `mark2`. */
export const MARK = "#f00", MARK2 = "#0f0";
/** Makes a texture from a drawing on a black canvas. */
export function drawing(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    const el = document.createElement("canvas");
    el.width = w; el.height = h;
    const c = el.getContext("2d")!;
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    draw(c);
    const t = new CanvasTexture(el);
    t.anisotropy = 8;
    return t;
}

/** Loads an image as a texture. */
export function picture(src: string) {
    const t = new TextureLoader().load(src);
    t.anisotropy = 8;
    return t;
}

/** Sets the font of a canvas and centers its text. */
export function font(c: CanvasRenderingContext2D, px: number, weight = 800, stretch: CanvasFontStretch = "condensed") {
    c.font = `${weight} ${px}px "Archivo Variable", Arial, sans-serif`;
    c.fontStretch = stretch;
    c.textAlign = "center";
    c.textBaseline = "middle";
}
