/**
 * Color helpers for the attractors: hand-picked gradients and a map from
 * trajectory speed to a position in [0, 1] along a gradient.
 */

/**
 * Gradients from slow (first stop) to fast (last stop). Hex colors in sRGB.
 * The slow end is never too dark so the curve is still visible on the background.
 */
export const PALETTES = {
    ember:  ["#3b0f70", "#8c2981", "#de4968", "#fe9f6d", "#fcfdbf"],
    ocean:  ["#123a7a", "#1f6fc4", "#20b2c8", "#7fe3d4", "#d2f7ee"],
    aurora: ["#2d1e6b", "#3d5cc8", "#27b4d6", "#7ef0b0", "#f4ffb0"],
    sunset: ["#4a1d6e", "#b5307a", "#f0685a", "#ffb85c", "#fff1c1"],
};

const hexToRGB = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};

const cache = new Map();

/**
 * Samples a gradient with linear interpolation between its stops.
 * @param {string[]} palette - One of the {@link PALETTES}.
 * @param {number} t - Position in [0, 1] (clamped).
 * @returns {number[]} [r, g, b] in [0, 1].
 */
export function samplePalette(palette, t) {

    if (!cache.has(palette))
        cache.set(palette, palette.map(hexToRGB));

    const stops = cache.get(palette);
    const x = Math.min(1, Math.max(0, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(x));
    const f = x - i;
    const a = stops[i], b = stops[i + 1];

    return [
        a[0] + (b[0] - a[0]) * f,
        a[1] + (b[1] - a[1]) * f,
        a[2] + (b[2] - a[2]) * f,
    ];
}

/**
 * Maps a speed to its percentile among the speeds of a sample trajectory,
 * so the colors spread evenly over the whole gradient whatever the speed
 * distribution of the attractor (some spend most of the time very slow).
 */
export class SpeedColorMap {

    /**
     * Simulates the attractor and records its speeds. Takes a few ms.
     * @param {(point: number[], dt: number) => number[]} step - Euler step function.
     * @param {number[]} p0 - Initial point.
     * @param {number} dt
     * @param {number} [samples=20000] - Speeds kept.
     * @param {number} [transient=2000] - Initial steps skipped, before reaching the attractor.
     */
    constructor(step, p0, dt, samples = 20000, transient = 2000) {

        let p = p0;
        for (let i = 0; i < transient; i++)
            p = step(p, dt);

        this.speeds = new Float32Array(samples);

        for (let i = 0; i < samples; i++) {
            const next = step(p, dt);
            this.speeds[i] = SpeedColorMap.speed(p, next, dt);
            p = next;
        }

        this.speeds.sort();
    }

    /**
     * @param {number[]} a - Previous point.
     * @param {number[]} b - Next point.
     * @param {number} dt
     * @returns {number} Speed between two consecutive points.
     */
    static speed(a, b, dt) {
        return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / dt;
    }

    /**
     * @param {number} speed
     * @returns {number} Fraction of the sampled speeds below `speed`, in [0, 1].
     */
    map(speed) {

        const s = this.speeds;
        let lo = 0, hi = s.length;

        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (s[mid] < speed) lo = mid + 1;
            else hi = mid;
        }

        return lo / s.length;
    }
}