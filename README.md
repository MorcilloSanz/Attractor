<h1 align="center">Attractor</h1>

<p align="center">
  <strong>Watch strange attractors draw themselves in real time, rendered with WebGPU.</strong>
</p>

<p align="center">
  <img alt="WebGPU" src="https://img.shields.io/badge/WebGPU-005A9C?style=flat-square">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
  <img alt="WGSL" src="https://img.shields.io/badge/shaders-WGSL-6E4AFF?style=flat-square">
  <img alt="No build step" src="https://img.shields.io/badge/build-none-2EA44F?style=flat-square">
</p>

<!-- Replace with your example image -->
<p align="center">
  <img src="docs/img.png" alt="Attractor screenshot" width="100%">
</p>

---

## About

Attractor is a small, dependency-free WebGPU app that integrates chaotic dynamical systems step by step and draws their trajectories as glowing 3D curves. The curve grows a few segments every frame while the scene slowly rotates, so you can see the shape of each attractor emerge from a single point.

It runs entirely in the browser with plain ES modules. There is no framework, bundler or build step.

## Features

- **Real-time integration.** Each attractor is advanced with Euler steps, and new points are added to the mesh every frame.
- **Custom WebGPU renderer.** A minimal engine with growable vertex and index buffers, a depth buffer and 4× MSAA antialiasing.
- **Speed-based coloring.** The color of each segment depends on how fast the trajectory moves there. Colors are mapped to the attractor's own speed distribution, so every gradient is used across the whole curve.
- **Hand-picked palettes.** Each attractor has its own color gradient.
- **Equations on screen.** A collapsible panel shows the attractor's name, its system of equations in Leibniz notation and its parameters, typeset with [KaTeX](https://katex.org/).
- **Simple navigation.** Use the arrow buttons to move between attractors.

## Attractors

An **attractor** is the set of states that a dynamical system settles into over time, no matter where it starts nearby. A **strange attractor** is one with a fractal structure on which the motion is chaotic. The trajectory never repeats itself and is extremely sensitive to initial conditions, yet it always stays confined to the same recognizable shape.

### Lorenz

Introduced in 1963 by meteorologist Edward Lorenz as a simplified model of atmospheric convection. While studying it, Lorenz noticed that tiny changes in the initial conditions led to completely different outcomes, an idea later popularized as the *butterfly effect*. Its two-lobed shape, fittingly, resembles a butterfly.

$$
\begin{aligned}
\frac{dx}{dt} &= \sigma (y - x) \\
\frac{dy}{dt} &= x (\rho - z) - y \\
\frac{dz}{dt} &= x y - \beta z
\end{aligned}
$$

### Rössler

Proposed in 1976 by the German biochemist Otto Rössler, who was looking for a system even simpler than Lorenz's that still behaved chaotically. It has a single nonlinear term and produces a flat spiral that slowly winds outward until it occasionally folds back up and over itself.

$$
\begin{aligned}
\frac{dx}{dt} &= -y - z \\
\frac{dy}{dt} &= x + a y \\
\frac{dz}{dt} &= b + z (x - c)
\end{aligned}
$$

### Aizawa

Named after Yoji Aizawa, it is a variation of the Langford system. Trajectories wrap around a sphere-like surface and travel through a tube along its axis, creating one of the most visually striking shapes among the classic attractors.

$$
\begin{aligned}
\frac{dx}{dt} &= (z - b)\, x - d\, y \\
\frac{dy}{dt} &= d\, x + (z - b)\, y \\
\frac{dz}{dt} &= c + a z - \frac{z^3}{3} - (x^2 + y^2)(1 + e z) + f z x^3
\end{aligned}
$$

### Sprott B

In 1994, physicist J. C. Sprott ran a systematic computer search for the simplest possible chaotic systems and found 19 of them, labeled A to S. System B is one of these minimal flows, with only five terms and two quadratic nonlinearities.

$$
\begin{aligned}
\frac{dx}{dt} &= a y z \\
\frac{dy}{dt} &= x - b y \\
\frac{dz}{dt} &= c - x y
\end{aligned}
$$

## Getting started

### Requirements

You need a browser with WebGPU support, such as a recent version of Chrome, Edge, Safari or Firefox. You can check the current status of each browser on [Can I use](https://caniuse.com/webgpu).

### Run locally

The app uses ES modules and loads its shader with `fetch`, so it must be served over HTTP. Opening `index.html` directly from disk won't work.

```bash
git clone https://github.com/MorcilloSanz/Attractor.git
cd Attractor

# Any static server works, for example:
python3 -m http.server 8000
# or
npx serve .
```

Then open <http://localhost:8000> in your browser.

## Project structure

```
Attractor/
├── index.html              # Page layout and entry point
├── styles.css              # Info panel and navigation styles
├── wgsl/
│   └── shader.wgsl         # Vertex and fragment shaders
└── attractor/
    ├── app.js              # App: render loop, attractor config, mesh updates
    ├── attractor.js        # AttractorType enum and Euler step functions
    ├── colors.js           # Color palettes and speed-to-color mapping
    ├── equations.js        # Info panel: names, equations and parameters (KaTeX)
    └── engine/
        ├── renderer.js     # Minimal WebGPU renderer (pipelines, buffers, MSAA)
        └── mat4.js         # 4×4 matrix helpers (column-major, WebGPU conventions)
```

## How it works

1. **Integration.** Every frame, `App` advances the current attractor 5 Euler steps with `dt = 0.005`, starting from the point `(0.1, 0, 0)`.
2. **Scene space.** Each point is shifted and scaled into roughly `[-1, 1]`. The attractor's `z` axis becomes the scene's up axis.
3. **Coloring.** The first time an attractor is selected, `SpeedColorMap` simulates 20,000 steps and records the speeds. Each new segment's speed is then converted to its percentile among those samples and used to sample the attractor's palette.
4. **Mesh.** Points are appended to a dynamic indexed line list. When a buffer fills up, its capacity doubles and the old contents are copied on the GPU.
5. **Rendering.** The model matrix rotates the scene slowly around the Y axis. The frame is drawn into a 4× multisampled texture and resolved into the canvas.

## Adding a new attractor

1. **`attractor/attractor.js`**: add a value to `AttractorType` and write its `...EulerStep(point, dt, ...params)` function.
2. **`attractor/app.js`**: add an entry to `ATTRACTOR_CONFIG` with the step function, `scale`, `offset` and a palette from `PALETTES`.
3. **`attractor/equations.js`**: add its name, equations (LaTeX) and parameters to `ATTRACTOR_INFO`.
4. **`index.html`**: update the upper bound in the right arrow handler (currently `AttractorType.SPROTTB`) if the new attractor is the last one.

To change the colors, edit `PALETTES` in `attractor/colors.js`. The first color is used for the slowest parts of the curve and the last one for the fastest.

## Author

**MorcilloSanz** · [GitHub](https://github.com/MorcilloSanz) · amorcillosanz@gmail.com

<!-- ## License
Add your license here, e.g. "This project is licensed under the MIT License. See LICENSE for details." -->