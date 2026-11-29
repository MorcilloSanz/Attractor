import katex from "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.mjs";
import { AttractorType } from "./attractor.js";

/** Derivative in Leibniz notation, e.g. d("x") -> dx/dt */
const d = (v) => String.raw`\frac{d${v}}{dt}`;

/**
 * Name, equations and parameters (LaTeX) of each attractor, shown in the info panel.
 * Keep `params` in sync with the default arguments in attractor.js.
 */
export const ATTRACTOR_INFO = {

    [AttractorType.LORENZ]: {
        name: "Lorenz",
        equations: [
            String.raw`${d("x")} &= \sigma (y - x)`,
            String.raw`${d("y")} &= x (\rho - z) - y`,
            String.raw`${d("z")} &= x y - \beta z`,
        ],
        params: String.raw`\sigma = 10,\quad \rho = 28,\quad \beta = \tfrac{8}{3}`,
    },

    [AttractorType.ROSSLER]: {
        name: "Rössler",
        equations: [
            String.raw`${d("x")} &= -y - z`,
            String.raw`${d("y")} &= x + a y`,
            String.raw`${d("z")} &= b + z (x - c)`,
        ],
        params: String.raw`a = 0.1,\quad b = 0.1,\quad c = 14`,
    },

    [AttractorType.AIZAWA]: {
        name: "Aizawa",
        equations: [
            String.raw`${d("x")} &= (z - b)\, x - d\, y`,
            String.raw`${d("y")} &= d\, x + (z - b)\, y`,
            String.raw`${d("z")} &= c + a z - \frac{z^3}{3} - (x^2 + y^2)(1 + e z) + f z x^3`,
        ],
        params: String.raw`a = 0.95,\quad b = 0.7,\quad c = 0.6,\quad d = 3.5,\quad e = 0.25,\quad f = 0.1`,
    },

    [AttractorType.SPROTTB]: {
        name: "Sprott B",
        equations: [
            String.raw`${d("x")} &= a y z`,
            String.raw`${d("y")} &= x - b y`,
            String.raw`${d("z")} &= c - x y`,
        ],
        params: String.raw`a = 0.4,\quad b = 1.2,\quad c = 1`,
    },
};

/** Shown when no attractor is selected (AttractorType.NONE). */
const INTRO = {
    name: "Strange Attractors",
    hint: "Use the arrows to explore the attractors.",
};

const RESIZE_DURATION = 260;
const RESIZE_EASING   = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * Top-left collapsible panel. Collapsed it shows only the attractor name;
 * clicking the header expands it to show the equations and parameters,
 * typeset with KaTeX. With no attractor selected it shows an intro message
 * and can't be expanded.
 */
export class AttractorInfoPanel {

    open = false;
    sizeAnimation = null;

    /**
     * @param {string} rootID - id of the panel element. It must contain
     * `.info-header` (a button), `.info-name`, `.info-hint`, `.info-body`,
     * `.info-eqs` and `.info-params` elements.
     */
    constructor(rootID) {
        this.root   = document.getElementById(rootID);
        this.header = this.root.querySelector(".info-header");
        this.title  = this.root.querySelector(".info-name");
        this.hint   = this.root.querySelector(".info-hint");
        this.eqs    = this.root.querySelector(".info-eqs");
        this.params = this.root.querySelector(".info-params");

        this.header.addEventListener("click", () => this.toggle());
    }

    /**
     * Expands or collapses the panel. The open state is kept when the attractor changes.
     */
    toggle() {
        this.setOpen(!this.open);
    }

    /**
     * @param {boolean} open
     */
    setOpen(open) {
        this.open = open;
        this.#animateSize(() => {
            this.root.classList.toggle("is-open", open);
            this.header.setAttribute("aria-expanded", String(open));
        });
    }

    /**
     * Shows the info of an attractor, or the intro message for AttractorType.NONE.
     * @param {number} attractorType - One of the {@link AttractorType} values.
     */
    show(attractorType) {

        const info = ATTRACTOR_INFO[attractorType];

        this.#animateSize(() => {

            if (info) {
                this.title.textContent = info.name;

                // Extra space between rows: Leibniz fractions are tall
                const rows = info.equations.join(String.raw` \\[6pt] `);

                katex.render(String.raw`\begin{aligned}${rows}\end{aligned}`, this.eqs, {
                    displayMode: true,
                    throwOnError: false,
                });

                katex.render(info.params, this.params, { throwOnError: false });
            }
            else {
                this.title.textContent = INTRO.name;
                this.hint.textContent  = INTRO.hint;
            }

            this.header.disabled = !info;
            this.root.classList.toggle("is-intro", !info);
        });

        // Restart the change animation
        this.root.classList.remove("is-changing");
        void this.root.offsetWidth;
        this.root.classList.add("is-changing", "is-visible");
    }

    /**
     * Runs `mutate` (a DOM change that alters the panel size) and animates the
     * panel from its old size to the new one, since CSS can't transition to
     * `width/height: auto`.
     * @param {() => void} mutate
     */
    #animateSize(mutate) {

        const from = this.root.getBoundingClientRect();
        this.sizeAnimation?.cancel();

        mutate();

        if (matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;

        const to = this.root.getBoundingClientRect();

        if (from.width === to.width && from.height === to.height)
            return;

        this.sizeAnimation = this.root.animate([
            { width: `${from.width}px`, height: `${from.height}px` },
            { width: `${to.width}px`,   height: `${to.height}px` },
        ], { duration: RESIZE_DURATION, easing: RESIZE_EASING });
    }
}