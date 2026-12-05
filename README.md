# Fjord

An experimental Arctic-inspired landscape editor. Open the [live prototype](https://suvsha1029-debug.github.io/arctic-landscape-studio/). The terrain and plantings are fictional. Fir and birch suggest a northern treeline. Beech and oak are available for artistic experiments.

## Controls

Choose a terrain brush and drag on the landscape. Lake cuts below the shared water level. Plant works on exposed land. Cloud paints into the sky above the horizon. Overlapping cloud strokes add density and blend as they drift together. Right drag or Orbit rotates the camera. Scroll to zoom. Undo and redo include terrain strokes, planted trees, painted clouds and starting-terrain changes. Edits last for the browser session until the page is reloaded.

## Rendering and terrain

The browser runs the C++ terrain engine through WebAssembly. It generates and edits a 193 × 193 height grid. Three.js renders the grid, instanced trees, sky and animated water. The water shader samples a planar reflection and a distorted view of the scene beneath the surface. Its tint depends on local water depth. Sunset changes the sun angle, directional lighting and sky colors. Fog fades distant terrain into the horizon. Clouds use a procedural sky layer and up to 24 blended brush stamps. The prototype uses a fixed water level and has no hydrology or atmospheric dynamics solver.

## Local run and rebuild

Serve the directory using `python -m http.server 8000`, then open `http://localhost:8000` in a browser with WebGL 2 and WebAssembly enabled. All assets, including Three.js, are served from this repository. The Three.js license is in `vendor/THREE-LICENSE.txt`.

The compiled module is included. To rebuild it, run:

```sh
zig c++ -target wasm32-freestanding -O3 -nostdlib -Wl,--no-entry -Wl,--strip-all -Wl,--export=grid -Wl,--export=field -Wl,--export=reset -Wl,--export=brush -o terrain.wasm terrain.cpp
```
