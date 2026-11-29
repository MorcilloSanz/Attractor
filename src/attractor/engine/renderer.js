/**
 * Minimal WebGPU renderer: device setup, buffers, pipelines and draw calls
 * for a single canvas with a depth buffer.
 * 
 * @author MorcilloSanz
 * 
 * email: amorcillosanz@gmail.com
 * GitHub: MorcilloSanz
 */

export class Renderer {

    /**
     * @param {string} canvasID - id of the `<canvas>` element to render into.
     * @param {number} [sampleCount=4] - MSAA samples per pixel: 4 (antialiasing) or 1 (off).
     * WebGPU guarantees 4 for the canvas format and depth24plus.
     */
    constructor(canvasID, sampleCount = 4) {
        this.canvasID = canvasID;
        this.sampleCount = sampleCount;
        this.depthFormat = "depth24plus";
        this.depthTexture = null;
        this.msaaTexture = null;
    }

    /**
     * Requests the adapter and device, configures the canvas context and
     * creates the depth buffer. Must be awaited before any other call.
     * @returns {Promise<void>}
     * @throws {Error} If WebGPU is not supported or no adapter is available.
     */
    async initWebGPU() {

        if (!navigator.gpu)
            throw new Error("WebGPU is not available in this browser");

        const adapter = await navigator.gpu.requestAdapter();

        if (!adapter)
            throw new Error("No WebGPU adapter found");

        this.device = await adapter.requestDevice();
        this.canvas = document.getElementById(this.canvasID);
        this.context = this.canvas.getContext("webgpu");
        this.format = navigator.gpu.getPreferredCanvasFormat();

        this.context.configure({ device: this.device, format: this.format, alphaMode: "opaque" });

        window.addEventListener("resize", () => this.resize());
        this.resize();
    }

    /**
     * Matches the canvas resolution to its CSS size (times devicePixelRatio)
     * and recreates the depth texture and, with MSAA, the multisampled color
     * texture at that size. Called automatically on window resize.
     */
    resize() {

        const dpr = window.devicePixelRatio || 1;
        this.canvas.width  = Math.max(1, Math.floor(this.canvas.clientWidth  * dpr));
        this.canvas.height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));

        const size = [this.canvas.width, this.canvas.height];

        this.depthTexture?.destroy();
        this.msaaTexture?.destroy();
        this.msaaTexture = null;

        // The depth buffer must have the same sample count as the color target
        this.depthTexture = this.device.createTexture({
            size,
            format: this.depthFormat,
            sampleCount: this.sampleCount,
            usage: GPUTextureUsage.RENDER_ATTACHMENT,
        });

        // Multisampled color target, resolved into the canvas texture at the end of each pass
        if (this.sampleCount > 1) {
            this.msaaTexture = this.device.createTexture({
                size,
                format: this.format,
                sampleCount: this.sampleCount,
                usage: GPUTextureUsage.RENDER_ATTACHMENT,
            });
        }
    }

    /**
     * Fetches WGSL source code.
     * @param {string|URL} url - Shader location. Relative strings resolve against the page, not the calling module.
     * @returns {Promise<string>} The shader source.
     * @throws {Error} If the request fails.
     */
    async loadShader(url) {

        const res = await fetch(url);

        if (!res.ok)
            throw new Error(`Can't load shader code ${url}: ${res.status}`);

        return res.text();
    }

    /**
     * Creates a render pipeline with depth testing. The shader must define
     * the entry points `vs` and `fs`.
     * @param {string} shader - WGSL source code.
     * @param {GPUVertexBufferLayout[]} [vertexLayouts=[]] - Vertex buffer layouts, one per slot.
     * @returns {GPURenderPipeline}
     */
    createPipeline(shader, vertexLayouts = []) {

        const module = this.device.createShaderModule({ code: shader });

        const pipeline = this.device.createRenderPipeline({
            layout: "auto",
            vertex:   { module, entryPoint: "vs", buffers: vertexLayouts },
            fragment: { module, entryPoint: "fs", targets: [{ format: this.format }] },
            primitive: {
                topology: "line-list"
                //topology: "triangle-list",
                //frontFace: "ccw",
                //cullMode: "back",
            },
            multisample: {
                count: this.sampleCount,
            },
            depthStencil: {
                format: this.depthFormat,
                depthWriteEnabled: true,
                depthCompare: "less",
            },
        });

        return pipeline;
    }

    /**
     * Creates a fixed-size vertex buffer and uploads the data into it.
     * @param {Float32Array} vertexData
     * @returns {GPUBuffer}
     */
    createVertexBuffer(vertexData) {

        const vertexBuffer = this.device.createBuffer({
            size: vertexData.byteLength,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });

        this.device.queue.writeBuffer(vertexBuffer, 0, vertexData);

        return vertexBuffer;
    }

    /**
     * Overwrites a vertex buffer from offset 0.
     * @param {GPUBuffer} vertexBuffer
     * @param {Float32Array} vertexData - Must fit in the buffer.
     */
    uploadVertexBuffer(vertexBuffer, vertexData) {
        this.device.queue.writeBuffer(vertexBuffer, 0, vertexData);
    }

    /**
     * Creates a fixed-size index buffer and uploads the data into it. The
     * buffer size is rounded up to a multiple of 4 bytes, as WebGPU requires.
     * The index format is stored in `buffer.indexFormat`.
     * @param {Uint16Array|Uint32Array} indexData
     * @returns {GPUBuffer}
     */
    createIndexBuffer(indexData) {

        const size = Math.ceil(indexData.byteLength / 4) * 4;

        const indexBuffer = this.device.createBuffer({
            size,
            usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
            mappedAtCreation: true,
        });

        const ArrayType = indexData instanceof Uint32Array ? Uint32Array : Uint16Array;
        new ArrayType(indexBuffer.getMappedRange()).set(indexData);
        indexBuffer.unmap();

        indexBuffer.indexFormat = indexData instanceof Uint32Array ? "uint32" : "uint16";

        return indexBuffer;
    }

    /**
     * Creates an uniform buffer sized to the given data. Contents are not
     * uploaded; use {@link Renderer#uploadUniformBuffer}.
     * @param {Float32Array} uniformData - Used only for its byte length.
     * @returns {GPUBuffer}
     */
    createUniformBuffer(uniformData) {

        const uniformBuffer = this.device.createBuffer({
            size: uniformData.byteLength,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        return uniformBuffer;
    }

    /**
     * Overwrites an uniform buffer from offset 0.
     * @param {GPUBuffer} uniformBuffer
     * @param {Float32Array} uniformData
     */
    uploadUniformBuffer(uniformBuffer, uniformData) {
        this.device.queue.writeBuffer(uniformBuffer, 0, uniformData);
    }

    /**
     * Creates a bind group holding a single uniform buffer.
     * @param {GPURenderPipeline} pipeline - Pipeline whose layout the bind group must match.
     * @param {GPUBuffer} uniformBuffer
     * @param {number} group - `@group` index in the shader.
     * @param {number} [binding=0] - `@binding` index in the shader.
     * @returns {GPUBindGroup}
     */
    createBindGroup(pipeline, uniformBuffer, group, binding = 0) {

        const bindGroup = this.device.createBindGroup({
            layout: pipeline.getBindGroupLayout(group),
            entries: [{ binding, resource: { buffer: uniformBuffer } }],
        });

        return bindGroup;
    }

    /**
     * Begins a render pass on the current canvas texture, clearing color and depth.
     * With MSAA it draws into the multisampled texture and resolves it into the
     * canvas texture when the pass ends.
     * @param {GPUCommandEncoder} encoder
     * @returns {GPURenderPassEncoder}
     */
    beginPass(encoder) {

        const canvasView = this.context.getCurrentTexture().createView();
        const msaa = this.msaaTexture !== null;

        return encoder.beginRenderPass({
            colorAttachments: [{
                view: msaa ? this.msaaTexture.createView() : canvasView,
                resolveTarget: msaa ? canvasView : undefined,
                clearValue: { r: 0.07, g: 0.07, b: 0.09, a: 1 },
                loadOp: "clear",
                storeOp: msaa ? "discard" : "store",   // with MSAA only the resolved image is needed
            }],
            depthStencilAttachment: {
                view: this.depthTexture.createView(),
                depthClearValue: 1.0,
                depthLoadOp: "clear",
                depthStoreOp: "discard",               // depth isn't read after the pass
            },
        });
    }

    /**
     * @typedef {Object} DynamicMesh
     * @property {number} floatsPerVertex
     * @property {number} vertexCount - Vertices currently stored.
     * @property {number} indexCount - Indices currently stored.
     * @property {number} vertexCapacity - Vertices that fit before the buffer grows.
     * @property {number} indexCapacity - Indices that fit before the buffer grows.
     * @property {number} initialVertexCapacity - Capacity restored by {@link Renderer#clearMesh}.
     * @property {number} initialIndexCapacity - Capacity restored by {@link Renderer#clearMesh}.
     * @property {GPUBuffer} vertexBuffer - May be replaced when it grows or is cleared; read it at draw time.
     * @property {GPUBuffer} indexBuffer - May be replaced when it grows or is cleared; read it at draw time.
     */

    /**
     * Creates a mesh whose vertex and index buffers grow as data is appended
     * (capacity doubles when full). Indices are always uint32 so appends of
     * any length stay 4-byte aligned.
     * @param {number} floatsPerVertex - Floats per vertex (e.g. 6 for position + color).
     * @param {number} [vertexCapacity=1024] - Initial vertex capacity.
     * @param {number} [indexCapacity=2048] - Initial index capacity.
     * @returns {DynamicMesh}
     */
    createDynamicMesh(floatsPerVertex, vertexCapacity = 1024, indexCapacity = 2048) {

        const mesh = {
            floatsPerVertex,
            vertexUsage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
            indexUsage:  GPUBufferUsage.INDEX  | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
            initialVertexCapacity: vertexCapacity,
            initialIndexCapacity:  indexCapacity,
        };

        this.#allocateMesh(mesh, vertexCapacity, indexCapacity);

        return mesh;
    }

    /**
     * Appends vertices at the end of the mesh, growing the buffer if needed.
     * @param {DynamicMesh} mesh
     * @param {Float32Array|number[]} vertexData - A whole number of vertices.
     * @returns {number} Index of the first appended vertex, to build indices from.
     * @throws {Error} If the data length is not a multiple of `floatsPerVertex`.
     */
    appendVertices(mesh, vertexData) {

        const data = vertexData instanceof Float32Array ? vertexData : new Float32Array(vertexData);
        const count = data.length / mesh.floatsPerVertex;

        if (!Number.isInteger(count))
            throw new Error(`appendVertices: length ${data.length} is not a multiple of ${mesh.floatsPerVertex}`);

        const stride = mesh.floatsPerVertex * 4;
        const needed = mesh.vertexCount + count;

        if (needed > mesh.vertexCapacity) {

            let capacity = mesh.vertexCapacity;
            while (capacity < needed) capacity *= 2;

            mesh.vertexBuffer = this.#growBuffer(mesh.vertexBuffer, mesh.vertexCount * stride, capacity * stride, mesh.vertexUsage);
            mesh.vertexCapacity = capacity;
        }

        const first = mesh.vertexCount;
        this.device.queue.writeBuffer(mesh.vertexBuffer, first * stride, data);
        mesh.vertexCount = needed;

        return first;
    }

    /**
     * Appends indices at the end of the mesh, growing the buffer if needed.
     * @param {DynamicMesh} mesh
     * @param {Uint32Array|number[]} indexData - Absolute vertex indices.
     */
    appendIndices(mesh, indexData) {

        const data = indexData instanceof Uint32Array ? indexData : new Uint32Array(indexData);
        const needed = mesh.indexCount + data.length;

        if (needed > mesh.indexCapacity) {

            let capacity = mesh.indexCapacity;
            while (capacity < needed) capacity *= 2;

            const buffer = this.#growBuffer(mesh.indexBuffer, mesh.indexCount * 4, capacity * 4, mesh.indexUsage);
            buffer.indexFormat = "uint32";

            mesh.indexBuffer = buffer;
            mesh.indexCapacity = capacity;
        }

        this.device.queue.writeBuffer(mesh.indexBuffer, mesh.indexCount * 4, data);
        mesh.indexCount = needed;
    }

    /**
     * Empties the mesh and frees its GPU memory.
     * @param {DynamicMesh} mesh
     */
    clearMesh(mesh) {
        mesh.vertexBuffer.destroy();
        mesh.indexBuffer.destroy();
    }

    /**
     * Creates empty vertex and index buffers for a mesh and resets its counters.
     * @param {DynamicMesh} mesh
     * @param {number} vertexCapacity
     * @param {number} indexCapacity
     */
    #allocateMesh(mesh, vertexCapacity, indexCapacity) {

        mesh.vertexBuffer = this.device.createBuffer({ size: vertexCapacity * mesh.floatsPerVertex * 4, usage: mesh.vertexUsage });
        mesh.indexBuffer  = this.device.createBuffer({ size: indexCapacity * 4, usage: mesh.indexUsage });
        mesh.indexBuffer.indexFormat = "uint32";

        mesh.vertexCapacity = vertexCapacity;
        mesh.indexCapacity  = indexCapacity;
        mesh.vertexCount = 0;
        mesh.indexCount  = 0;
    }

    /**
     * Creates a bigger buffer, copies the used part of the old one into it
     * on the GPU and destroys the old one. Destroying right after submit is
     * safe: the GPU keeps it alive until the copy finishes.
     * @param {GPUBuffer} oldBuffer
     * @param {number} usedBytes - Bytes to copy from the start of the old buffer.
     * @param {number} newSize - Size of the new buffer in bytes.
     * @param {GPUBufferUsageFlags} usage - Must include COPY_SRC and COPY_DST.
     * @returns {GPUBuffer}
     */
    #growBuffer(oldBuffer, usedBytes, newSize, usage) {

        const newBuffer = this.device.createBuffer({ size: newSize, usage });

        if (usedBytes > 0) {
            const encoder = this.device.createCommandEncoder();
            encoder.copyBufferToBuffer(oldBuffer, 0, newBuffer, 0, usedBytes);
            this.device.queue.submit([encoder.finish()]);
        }

        oldBuffer.destroy();

        return newBuffer;
    }

    /**
     * Clears the canvas and draws non-indexed geometry in its own render pass.
     * @param {GPURenderPipeline} pipeline
     * @param {GPUBindGroup} bindGroup
     * @param {number} group - `@group` index to bind to.
     * @param {GPUBuffer} vertexBuffer
     * @param {number} vertexCount
     */
    draw(pipeline, bindGroup, group, vertexBuffer, vertexCount) {

        const encoder = this.device.createCommandEncoder();
        const pass = this.beginPass(encoder);

        pass.setPipeline(pipeline);
        pass.setBindGroup(group, bindGroup);
        pass.setVertexBuffer(0, vertexBuffer);
        pass.draw(vertexCount);
        pass.end();

        this.device.queue.submit([encoder.finish()]);
    }

    /**
     * Clears the canvas and draws indexed geometry in its own render pass.
     * @param {GPURenderPipeline} pipeline
     * @param {GPUBindGroup} bindGroup
     * @param {number} group - `@group` index to bind to.
     * @param {GPUBuffer} vertexBuffer
     * @param {GPUBuffer} indexBuffer - Must have an `indexFormat` property.
     * @param {number} indexCount
     */
    drawIndexed(pipeline, bindGroup, group, vertexBuffer, indexBuffer, indexCount) {

        const encoder = this.device.createCommandEncoder();
        const pass = this.beginPass(encoder);

        pass.setPipeline(pipeline);
        pass.setBindGroup(group, bindGroup);
        pass.setVertexBuffer(0, vertexBuffer);
        pass.setIndexBuffer(indexBuffer, indexBuffer.indexFormat);
        pass.drawIndexed(indexCount);
        pass.end();

        this.device.queue.submit([encoder.finish()]);
    }
}