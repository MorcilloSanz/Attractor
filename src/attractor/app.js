import { mat4 } from "./engine/mat4.js";
import { Renderer } from "./engine/renderer.js";
import { AttractorType, Attractors } from "./attractor.js";
import { PALETTES, samplePalette, SpeedColorMap } from "./colors.js";

const SHADER_PATH = "../wgsl/shader.wgsl";

/**
 * Per attractor: Euler step, transform into roughly [-1, 1] (scene = (p + offset) * scale)
 * and color gradient (slow -> fast).
 */
const ATTRACTOR_CONFIG = {
    [AttractorType.LORENZ]:  { step: Attractors.LorenzEulerStep,  scale: 0.035, offset: [0, 0, -25],   palette: PALETTES.ember  },
    [AttractorType.ROSSLER]: { step: Attractors.RosslerEulerStep, scale: 0.05,  offset: [0, 0, -15],   palette: PALETTES.ocean  },
    [AttractorType.AIZAWA]:  { step: Attractors.AizawaEulerStep,  scale: 0.65,  offset: [0, 0, -0.75], palette: PALETTES.aurora },
    [AttractorType.SPROTTB]: { step: Attractors.SprottBEulerStep, scale: 0.10,  offset: [0, 0, 0],     palette: PALETTES.sunset },
};

/**
 * Draws an Attractor that grows a few segments every frame,
 * rendered as an indexed line list with WebGPU.
 */
export class App {

    FLOATS_PER_VERTEX = 6;

    MODEL_OFFSET = 0;
    VIEW_OFFSET  = 16;
    PROJ_OFFSET  = 32;

    renderer = null;

    shader   = null;
    pipeline = null;

    uniformData   = null;
    uniformBuffer = null;
    bindGroup     = null;

    STEPS_PER_FRAME = 5;
    DT = 0.005;
    POINT_T0 = [0.1, 0, 0];

    colorMaps = new Map();  // AttractorType -> SpeedColorMap, built on first use

    mesh = null;
    point = [...this.POINT_T0];
    lastIndex = -1; // -1 = no previous point, the next one starts a new line

    attractorType = AttractorType.NONE;

    /**
     * @param {string} canvasID - ID of the canvas element to render into.
     */
    constructor(canvasID) {
        this.canvasID = canvasID;
    }

    /**
     * Initializes WebGPU, the dynamic mesh, the pipeline and the uniforms.
     * Must be awaited before calling {@link App#render}.
     * @returns {Promise<void>}
     */
    async initApp() {

        this.renderer = new Renderer(this.canvasID);
        await this.renderer.initWebGPU();

        this.mesh = this.renderer.createDynamicMesh(this.FLOATS_PER_VERTEX);

        await this.#initPipeline();
        this.#initUniforms();
    }

    /**
     * Loads the shader and creates the render pipeline.
     * Vertex layout: position (vec3f, location 0) and color (vec3f, location 1).
     * @returns {Promise<void>}
     */
    async #initPipeline() {

        const vertexLayout = {
            arrayStride: this.FLOATS_PER_VERTEX * 4,
            attributes: [
                { shaderLocation: 0, offset: 0,     format: "float32x3" },
                { shaderLocation: 1, offset: 3 * 4, format: "float32x3" },
            ],
        };

        this.shader   = await this.renderer.loadShader(new URL(SHADER_PATH, import.meta.url));
        this.pipeline = this.renderer.createPipeline(this.shader, [vertexLayout]);
    }

    /**
     * Creates the uniform buffer (model, view and projection matrices,
     * 16 floats each) and its bind group at binding 0.
     */
    #initUniforms() {
        this.uniformData   = new Float32Array(48);
        this.uniformBuffer = this.renderer.createUniformBuffer(this.uniformData);
        this.bindGroup     = this.renderer.createBindGroup(this.pipeline, this.uniformBuffer, 0);
    }

    /**
     * Appends a vertex to the mesh and, if there is a previous point,
     * the line segment that joins them.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} r - Red, in [0, 1].
     * @param {number} g - Green, in [0, 1].
     * @param {number} b - Blue, in [0, 1].
     */
    #addPoint(x, y, z, r, g, b) {

        const index = this.renderer.appendVertices(this.mesh, [x, y, z, r, g, b]);

        if (this.lastIndex >= 0)
            this.renderer.appendIndices(this.mesh, [this.lastIndex, index]);

        this.lastIndex = index;
    }

    /**
     * Ends the current line, so the next point won't be joined to the previous one.
     */
    #breakLine() {
        this.lastIndex = -1;
    }

    /**
     * Converts an attractor point to scene space and adds it to the mesh.
     * The attractor's z axis is drawn as the scene's up axis.
     * @param {number[]} point - Point [x, y, z] in attractor space.
     * @param {number[]} color - [r, g, b] in [0, 1].
     * @param {number} scale
     * @param {number[]} offset - Added to the point before scaling, to center it.
     */
    #addAttractorResult(point, color, scale, offset) {

        const x = (point[0] + offset[0]) * scale;
        const y = (point[1] + offset[1]) * scale;
        const z = (point[2] + offset[2]) * scale;

        this.#addPoint(x, z, y, ...color);
    }

    /**
     * Advances the attractor STEPS_PER_FRAME Euler steps and adds each new
     * point to the mesh, colored by the speed of the trajectory.
     */
    #computeAttractor() {

        const config = ATTRACTOR_CONFIG[this.attractorType];

        if (!config)
            return;

        const colorMap = this.#getColorMap(this.attractorType);

        for (let i = 0; i < this.STEPS_PER_FRAME; i++) {

            const next  = config.step(this.point, this.DT);
            const speed = SpeedColorMap.speed(this.point, next, this.DT);
            const color = samplePalette(config.palette, colorMap.map(speed));

            this.point = next;
            this.#addAttractorResult(this.point, color, config.scale, config.offset);
        }
    }

    /**
     * Returns the speed -> color map of an attractor, building it the first time.
     * @param {number} attractorType
     * @returns {SpeedColorMap}
     */
    #getColorMap(attractorType) {

        if (!this.colorMaps.has(attractorType)) {
            const { step } = ATTRACTOR_CONFIG[attractorType];
            this.colorMaps.set(attractorType, new SpeedColorMap(step, this.POINT_T0, this.DT));
        }

        return this.colorMaps.get(attractorType);
    }

    /**
     * Selects the attractor to compute from the next frame on.
     * Does not clear the current curve; call {@link App#reset} first to start from scratch.
     * @param {number} attractorType - One of the {@link AttractorType} values.
     */
    setAttractorType(attractorType) {
        this.attractorType = attractorType;
    }

    /**
     * @returns {number} The current attractor, one of the {@link AttractorType} values.
     */
    getAttractorType() {
        return this.attractorType;
    }

    /**
     * Clears the curve: frees the mesh and creates an empty one, restores the
     * initial point {@link App#POINT_T0} and ends the current line, so the next
     * point won't be joined to the previous curve. The attractor type is kept.
     */
    reset() {

        // Clear mesh
        this.renderer.clearMesh(this.mesh);
        this.mesh = this.renderer.createDynamicMesh(this.FLOATS_PER_VERTEX);

        // Reset initial conditions
        this.point = [...this.POINT_T0];
        this.#breakLine();
    }

    /**
     * Starts the render loop: each frame it grows the attractor, updates
     * the matrices (with a slow Y rotation) and draws the mesh.
     */
    render() {

        const frame = (ms) => {

            const t = ms / 1000;

            this.#computeAttractor();

            const aspect = this.renderer.canvas.width / this.renderer.canvas.height;

            const model = mat4.rotationY(t * 0.3);
            const view  = mat4.lookAt([0, 0, 3], [0, 0, 0], [0, 1, 0]);
            const proj  = mat4.perspective(Math.PI / 3, aspect, 0.1, 100);

            this.uniformData.set(model, this.MODEL_OFFSET);
            this.uniformData.set(view,  this.VIEW_OFFSET);
            this.uniformData.set(proj,  this.PROJ_OFFSET);

            this.renderer.uploadUniformBuffer(this.uniformBuffer, this.uniformData);

            // Read the buffers from the mesh every frame: they are reallocated when the mesh grows
            this.renderer.drawIndexed(
                this.pipeline, this.bindGroup, 0,
                this.mesh.vertexBuffer, this.mesh.indexBuffer, this.mesh.indexCount,
            );

            requestAnimationFrame(frame);
        };

        requestAnimationFrame(frame);
    }
}