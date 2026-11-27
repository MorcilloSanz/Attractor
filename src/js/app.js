import { mat4 } from "./engine/mat4.js";
import { Renderer } from "./engine/renderer.js";
import { Attractors } from "./attractor.js";

const SHADER_PATH = "../wgsl/shader.wgsl";

export class App {

    // Renderer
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

    // Attractor, one new segment per step
    STEPS_PER_FRAME = 5;

    mesh = null;
    point = [0.1, 0, 0];
    lastIndex = -1;

    constructor(canvasID) {
        this.canvasID = canvasID;
    }

    async initApp() {

        this.renderer = new Renderer(this.canvasID);
        await this.renderer.initWebGPU();

        this.mesh = this.renderer.createDynamicMesh(this.FLOATS_PER_VERTEX);

        await this.#initPipeline();
        this.#initUniforms();
    }

    async #initPipeline() {

        // Layout: position vec3f at @location(0), color vec3f at @location(1)
        const vertexLayout = {
            arrayStride: this.FLOATS_PER_VERTEX * 4, // 24 bytes
            attributes: [
                { shaderLocation: 0, offset: 0,     format: "float32x3" },
                { shaderLocation: 1, offset: 3 * 4, format: "float32x3" },
            ],
        };

        this.shader   = await this.renderer.loadShader(new URL(SHADER_PATH, import.meta.url));
        this.pipeline = this.renderer.createPipeline(this.shader, [vertexLayout]);
    }

    #initUniforms() {
        this.uniformData   = new Float32Array(48);
        this.uniformBuffer = this.renderer.createUniformBuffer(this.uniformData);
        this.bindGroup     = this.renderer.createBindGroup(this.pipeline, this.uniformBuffer, 0);
    }

    // Adds a point and, if there is a previous one, the line segment joining them
    #addPoint(x, y, z, r, g, b) {

        const index = this.renderer.appendVertices(this.mesh, [x, y, z, r, g, b]);

        if (this.lastIndex >= 0)
            this.renderer.appendIndices(this.mesh, [this.lastIndex, index]);

        this.lastIndex = index;
    }

    // Starts a new, disconnected line (next point won't join the previous one)
    #breakLine() {
        this.lastIndex = -1;
    }

    #computeAttractor() {

        for (let i = 0; i < this.STEPS_PER_FRAME; i++) {

            // Attractor
            this.point = Attractors.LorenzEulerStep(this.point, 0.005);

            // Scale and center the attractor into roughly [-1, 1]
            const [x, y, z] = this.point;
            const k = 0.035;

            // Color shifts slowly along the curve
            const h = this.mesh.vertexCount * 0.001;
            this.#addPoint(
                x * k, (z - 25) * k, y * k,
                0.5 + 0.5 * Math.sin(h),
                0.5 + 0.5 * Math.sin(h + 2.1),
                0.5 + 0.5 * Math.sin(h + 4.2),
            );
        }
    }

    render() {

        const frame = (ms) => {

            const t = ms / 1000;

            // Compute attractor
            this.#computeAttractor();

            // Uniforms
            const aspect = this.renderer.canvas.width / this.renderer.canvas.height;

            const model = mat4.rotationY(t * 0.3);
            const view  = mat4.lookAt([0, 0, 3], [0, 0, 0], [0, 1, 0]);
            const proj = mat4.perspective(Math.PI / 3, aspect, 0.1, 100);

            this.uniformData.set(model, this.MODEL_OFFSET);
            this.uniformData.set(view,  this.VIEW_OFFSET);
            this.uniformData.set(proj,  this.PROJ_OFFSET);

            this.renderer.uploadUniformBuffer(this.uniformBuffer, this.uniformData);

            // Draw call => Read the buffers from the mesh every frame: they change when they grow
            this.renderer.drawIndexed(
                this.pipeline, this.bindGroup, 0,
                this.mesh.vertexBuffer, this.mesh.indexBuffer, this.mesh.indexCount,
            );

            requestAnimationFrame(frame);
        };

        requestAnimationFrame(frame);
    }
}