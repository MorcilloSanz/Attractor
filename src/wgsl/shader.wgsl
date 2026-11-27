struct Uniforms {
    model : mat4x4f,
    view  : mat4x4f,
    proj  : mat4x4f,
};

@group(0) @binding(0) var<uniform> uniforms : Uniforms;

struct VSIn {
    @location(0) pos   : vec3f,
    @location(1) color : vec3f,
};

struct VSOut {
    @builtin(position) pos : vec4f,
    @location(0) color     : vec3f,
};

@vertex
fn vs(in : VSIn) -> VSOut {

    var out : VSOut;
    out.pos   = uniforms.proj * uniforms.view * uniforms.model * vec4f(in.pos, 1.0);
    out.color = in.color;

    return out;
}

@fragment
fn fs(in : VSOut) -> @location(0) vec4f {
    return vec4f(in.color, 1.0);
}