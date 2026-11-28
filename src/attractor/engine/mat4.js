/**
 * 4x4 matrix helpers. Matrices are `Float32Array(16)` in column-major order,
 * the layout WGSL expects for `mat4x4f`: element (row, col) is at `m[col * 4 + row]`.
 * Every function returns a new matrix and never modifies its arguments.
 * Conventions: right-handed coordinates, clip-space depth in [0, 1] (WebGPU).
 * 
 * @author MorcilloSanz
 * 
 * email: amorcillosanz@gmail.com
 * GitHub: MorcilloSanz
 */

export const mat4 = {

    /**
     * @returns {Float32Array} The identity matrix.
     */
    identity() {
        return new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1,
        ]);
    },

    /**
     * Matrix product `a * b`. Applied to a vector, `b` acts first and `a` second.
     * @param {Float32Array} a
     * @param {Float32Array} b
     * @returns {Float32Array}
     */
    multiply(a, b) {

        const out = new Float32Array(16);

        for (let col = 0; col < 4; col++) {
            for (let row = 0; row < 4; row++) {

                let sum = 0;
                for (let k = 0; k < 4; k++)
                    sum += a[k * 4 + row] * b[col * 4 + k];

                out[col * 4 + row] = sum;
            }
        }

        return out;
    },

    /**
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {Float32Array} Translation by (x, y, z).
     */
    translation(x, y, z) {
        return new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            x, y, z, 1,
        ]);
    },

    /**
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {Float32Array} Non-uniform scale by (x, y, z).
     */
    scaling(x, y, z) {
        return new Float32Array([
            x, 0, 0, 0,
            0, y, 0, 0,
            0, 0, z, 0,
            0, 0, 0, 1,
        ]);
    },

    /**
     * Rotation around the X axis, counter-clockwise when looking from +X towards the origin.
     * @param {number} a - Angle in radians.
     * @returns {Float32Array}
     */
    rotationX(a) {

        const c = Math.cos(a), s = Math.sin(a);

        return new Float32Array([
            1, 0, 0, 0,
            0, c, s, 0,
            0,-s, c, 0,
            0, 0, 0, 1,
        ]);
    },

    /**
     * Rotation around the Y axis, counter-clockwise when looking from +Y towards the origin.
     * @param {number} a - Angle in radians.
     * @returns {Float32Array}
     */
    rotationY(a) {

        const c = Math.cos(a), s = Math.sin(a);

        return new Float32Array([
            c, 0,-s, 0,
            0, 1, 0, 0,
            s, 0, c, 0,
            0, 0, 0, 1,
        ]);
    },

    /**
     * Rotation around the Z axis, counter-clockwise when looking from +Z towards the origin.
     * @param {number} a - Angle in radians.
     * @returns {Float32Array}
     */
    rotationZ(a) {

        const c = Math.cos(a), s = Math.sin(a);

        return new Float32Array([
             c, s, 0, 0,
            -s, c, 0, 0,
             0, 0, 1, 0,
             0, 0, 0, 1,
        ]);
    },

    /**
     * Right-handed view matrix: the camera sits at `eye` and looks down -Z
     * in view space towards `target`.
     * @param {number[]} eye - Camera position [x, y, z].
     * @param {number[]} target - Point to look at [x, y, z]. Must differ from `eye`.
     * @param {number[]} up - Approximate up direction [x, y, z]. Must not be parallel to `target - eye`.
     * @returns {Float32Array}
     */
    lookAt(eye, target, up) {

        let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
        let len = Math.hypot(zx, zy, zz);
        zx /= len; zy /= len; zz /= len;

        let xx = up[1] * zz - up[2] * zy;
        let xy = up[2] * zx - up[0] * zz;
        let xz = up[0] * zy - up[1] * zx;
        len = Math.hypot(xx, xy, xz);
        xx /= len; xy /= len; xz /= len;

        const yx = zy * xz - zz * xy;
        const yy = zz * xx - zx * xz;
        const yz = zx * xy - zy * xx;

        return new Float32Array([
            xx, yx, zx, 0,
            xy, yy, zy, 0,
            xz, yz, zz, 0,
            -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
            -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
            -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
            1,
        ]);
    },

    /**
     * Right-handed perspective projection for WebGPU: maps view-space depth
     * `-near..-far` to clip-space depth `0..1` (not `-1..1` as in OpenGL).
     * @param {number} fovY - Vertical field of view in radians.
     * @param {number} aspect - Viewport width / height.
     * @param {number} near - Distance to the near plane (> 0).
     * @param {number} far - Distance to the far plane (> near).
     * @returns {Float32Array}
     */
    perspective(fovY, aspect, near, far) {

        const f  = 1 / Math.tan(fovY / 2);
        const nf = 1 / (near - far);

        return new Float32Array([
            f / aspect, 0, 0,               0,
            0,          f, 0,               0,
            0,          0, far * nf,       -1,
            0,          0, near * far * nf, 0,
        ]);
    },
};