# Fjord

An experimental Arctic-inspired landscape editor. Open the [live prototype](https://suvsha1029-debug.github.io/arctic-landscape-studio/). The terrain and plantings are fictional. Fir, spruce, pine, birch and larch suggest a northern treeline. Beech and oak are available for artistic experiments.

## Controls

Choose a terrain brush and drag on the landscape. Lake cuts below the shared water level. Plant works on exposed land. Cloud paints into the sky above the horizon. Overlapping cloud strokes add density and blend as they drift together. Right drag or Orbit rotates the camera. Scroll to zoom. Undo and redo include terrain strokes, planted trees, painted clouds and starting-terrain changes. Edits last for the browser session until the page is reloaded.

## Rendering and terrain

Open **Display** to see the current frame rate. Auto lowers the drawing resolution during sustained low frame rates. Performance uses a smaller image from the start. High keeps more detail in the water reflections. The landscape and all editing tools work in each setting.

The browser runs the C++ terrain engine through WebAssembly. It generates and edits a 193 × 193 height grid. Three.js renders the grid, instanced trees, sky and animated water. The water shader samples a planar reflection and a distorted view of the scene beneath the surface. Its tint depends on local water depth. Sunset changes the sun angle, directional lighting and sky colors. Fog fades distant terrain into the horizon. Clouds use a procedural sky layer and up to 24 blended brush stamps. The prototype uses a fixed water level and has no hydrology or atmospheric dynamics solver.

## Vegetation and seasons

Use **Plant → Species** to paint trees or grass on exposed ground. **Inspect planting** moves the camera close to the latest visible planting of the selected species, or another plant if that species is absent. The camera reset button restores the opening view.

Switch between spring, summer, autumn and winter for seasonal ground cover, leaf colour and snow. Larch loses its needles in winter. Fir, pine and spruce keep theirs. Broadleaf trees reveal their branches and bark. Foliage tint and leaf light are independent artistic controls. These visual settings do not calculate plant growth or climate. Nearby trees use textured branches, fine needle sprays and small cones. Distant trees use portraits rendered from the same geometry and seasonal materials.

## Brush benchmark

The production C++ brush visits only the grid rectangle under the brush. The optional benchmark compares optimized C++/Wasm, Rust/Wasm and JavaScript on the same 193 × 193 grid, strokes, radii and brush modes. All runs compare their final heights within 0.0002 scene units. On the development machine in desktop Chrome, the medians for 4,096 strokes were 24.3 ms for C++, 27.3 ms for Rust and 41.7 ms for JavaScript. These are CPU brush timings. Scene frame time also depends on draw calls, resolution and GPU shading.

To rerun, open the served site's README.md directly in Chrome and run `(await import('./bench/compare.js')).compare()` in DevTools. Each column contains nine measured times in milliseconds after three warm-up rounds. The Rust module is loaded by the benchmark only. Its source builds with:

```sh
rustc --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=3 -C panic=abort -C link-arg=--import-memory -C link-arg=-zstack-size=0 -C strip=symbols bench/brush.rs -o bench/brush.wasm
```

## Local run and rebuild

Serve the directory using `python -m http.server 8000`, then open `http://localhost:8000` in a browser with WebGL 2 and WebAssembly enabled. All assets, including Three.js, are served from this repository. The Three.js license is in `vendor/THREE-LICENSE.txt`.

The compiled module is included. To rebuild it, run:

```sh
zig c++ -target wasm32-freestanding -O3 -nostdlib -Wl,--no-entry -Wl,--strip-all -Wl,--export=grid -Wl,--export=field -Wl,--export=reset -Wl,--export=brush -o terrain.wasm terrain.cpp
```
