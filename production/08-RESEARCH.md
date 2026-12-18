# 08 • Engineering research and evidence

[Guide](../BUILD.md) · 17 December 2026 · [Prior gameplay research](../RESEARCH.md)

Research scope includes the other agent's recommendations, current documentation, the pinned reflector implementation, a local numerical test and an interactive planning instrument. I checked the creator's account of Shards. The hands-on practice report is from the supplied agent. I have not independently played that game or benchmarked these engines head to head.

## Engine decision

| Option | What the primary evidence supports | Decision |
|---|---|---|
| [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html), [r187](https://github.com/mrdoob/three.js/releases/tag/r187), [Reflector](https://threejs.org/docs/pages/Reflector.html) | WebGL 2, scene render targets, frame counters, shader precompilation. The [r187 reflector source](https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/objects/Reflector.js) reflects the supplied camera and renders the scene again. It handles orthographic clipping. | Start here. A fixed orthographic scene and a custom subject pass let us separate the three-dimensional architecture from playable contact. Confirm platform-appropriate package and types before locking the build. |
| [Three ReflectorNode](https://threejs.org/docs/pages/ReflectorNode.html) | Resolution and bounce controls exist. | Neither control changes who is looking. No reason to take on a second renderer before proving the duel. |
| [Babylon MirrorTexture](https://doc.babylonjs.com/features/featuresDeepDive/materials/using/reflectionTexture) | Explicit render list and reflection plane for flat mirrors. | Good alternative when the team already has a Babylon pipeline. The same viewpoint and tangency problem remains. |
| [PlayCanvas planar rendering](https://developer.playcanvas.com/user-manual/graphics/physical-rendering/environment-lighting/) | A second mirrored camera can populate a texture every frame. | Worth reevaluating if visual editing becomes the limiting step. Keep board data and test cases portable. |
| [Godot renderers](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html) | The web route defaults to Compatibility with a different feature set. | Require a browser proof of this exact cutaway, animation, audio and network integration before switching. Desktop examples alone are weak evidence. |
| Canvas, with or without a 2D framework | The existing study already communicates the angle as planar geometry. | Keep for fast analysis. The full visual target favors lit geometry, character rigs and shared materials. |

[Teyra's Shards](https://teyra.dev/games/shards/) describes Three.js and WebGL with a mirrored lake and timed parries. The [OpenGame listing](https://opengame.io/@teyra/shards) provides a browser reference. One broad horizontal mirror faces the viewer. Two north–south vertical panes in our fixed projection face exactly sideways. That difference matters more than the common engine. No performance conclusion transfers between the two.

## New checks that changed the production plan

**1. Eye mismatch.** The [orthographic lens](https://threejs.org/docs/pages/OrthographicCamera.html) fixes apparent size with distance. From due south its rays have zero x component. West and east plane normals have only an x component, so both vertical faces project to a line. A physical north panel can be visible yet depict the wrong person because its input camera is the room viewer. The solution is a physical reflective surround with a separate playable contact. Toggle the ledge on and off in [Studio](Studio.html). Keep real plane clipping for optional reflected architecture. Test whether the subjects read as actual likenesses or merely UI badges.

**2. Screen budget.** Using Three.js 0.187.0 from a temporary tool directory, I compared the analytic projection with Three.Vector3.project through OrthographicCamera at the 21 × 13 grid intersections, three elevations and five viewport sizes. All 4,095 projected centers lay inside the proposed usable frame. Maximum formula-to-library error was below 0.000001 CSS px. This says nothing about GPU compatibility, human recognition or a moving garment occluding a point.

| CSS viewport | px/m | Silver ledge | 0.38 m hand face, nominal width | Northern center clearance |
|---|---:|---:|---:|---:|
| 1024×640 | 46.55 | 24.2 | 17.7 | 3.2 |
| 1366×768 | 55.88 | 29.1 | 21.2 | 3.8 |
| 1920×1080 | 78.58 | 40.9 | 29.9 | 5.3 |
| 2560×1440 | 104.77 | 54.5 | 39.8 | 7.1 |
| 3440×1440 | 104.77 | 54.5 | 39.8 | 7.1 |

Widths are nominal before hand orientation or cropping. The 22 px minimum insert is a design proposal. The real test is identifying the subject in motion at 1024×640.

**3. Fairness budget.** The prior [23,220-pair audit](../RESEARCH.md) and its eight-tick eastward escape still pass. The [network model](06-ONLINE.md#timing-risk) gives only 150 ms at 100 ms RTT and 70 ms at 180 ms RTT to initiate that movement. The lab explores these estimates. A different escape path changes the result. Live links, players and perception remain unmeasured. Plot observed warning-to-key intervals and the authoritative break tick before concluding the particular tuning is fair.

**4. Practical size check.** The [asset list](assets.csv) totals 5,566 KiB before the code and sound allocations. It cannot all be preloaded uncritically into the six MiB target. [Sound](sound.csv) has 31 cue components and 95 planned variants, about 50.21 seconds of nominal total material. Two stereo ambience beds occupy 32 of those seconds. At 48 kHz with all other sources mono the decoded float total is about 15.1 MiB before reverb, allocator overhead, duplication or additional takes. Count real decoded buffers and resident alternatives after export.

## Implementation sources

- Use [Three's color workflow](https://threejs.org/manual/pages/color-management.html), [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html), [PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html) and [OutputPass](https://threejs.org/docs/pages/OutputPass.html) to keep illumination linear and apply output conversion once. Audit camera masks using [Layers](https://threejs.org/docs/pages/Layers.html). The visual recipe, palette and budgets are proposed here.
- [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html), [Blender's glTF material guide](https://docs.blender.org/manual/de/latest/addons/scene_gltf2.html) and [Khronos Validator](https://github.com/KhronosGroup/glTF-Validator) support the handoff. Validate the installed exporter against a scale fixture. Test support before committing compressed atlases. [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) informs memory accounting and avoiding synchronous GPU readbacks in timed runs.
- [The Met's silver hand mirror](https://www.metmuseum.org/art/collection/search/210682) has a real overall width of 11.1 cm, only about five pixels at our smallest scale. That explains the deliberately oversized fantasy prop. Study hardware proportions and grip wear. [Poly Haven's asset terms](https://polyhaven.com/license) distinguish CC0 content from website materials. Evaluate the [hall light reference](https://polyhaven.com/a/music_hall_01) and [wood material](https://polyhaven.com/a/wood_table_001) for light and grain tests. No content was acquired for the game.
- [The sound designers of Immortality](https://www.asoundeffect.com/immortality-sound/) discuss giving interactive media controls a mechanical vocabulary with Foley and starts and stops. The salon applies that principle to the physical behavior of a print. [Audio context startup](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), [one-shot scheduling](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start), [room response](https://developer.mozilla.org/en-US/docs/Web/API/ConvolverNode), [output timestamps](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp) and [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) inform the browser plan. The timing, loudness relationships and cue palette still need listening.
- [Fixed-step accumulation](https://gafferongames.com/post/fix_your_timestep/), [client prediction](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html), [interpolation](https://www.gabrielgambetta.com/entity-interpolation.html) and [rewind tradeoffs](https://www.gabrielgambetta.com/lag-compensation.html) inform the service. [MDN WebSocket](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) explains the missing backpressure mechanism. [ws](https://github.com/websockets/ws) covers heartbeat examples. [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) informs pause and resume. No hosting vendor was selected.
- [Vite production paths](https://vite.dev/guide/build.html) support a relative export. [OpenGame multiplayer](https://docs.opengame.io/guides/multiplayer) documents the origin, private-room and invitation flow. [Official rules](https://opengame.io/rules) take precedence over older summaries. Recheck the live SDK and release form when implementing.
- [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) and W3C [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) inform redundant signals. Contrast numbers supplement user tests.

## Reproduce

Run from the workspace with Node. The first two commands use only built-in modules. The optional third uses a separately installed Three.js module. The last assumes a TypeScript compiler is available. Temporary tools were used for the projection and strict compiler pass. No game packages were installed in this folder.

```sh
node design/measure.mjs
node production/check.mjs
node production/check.mjs /path/to/three/build/three.module.js
tsc --noEmit --strict --target ES2022 --module ESNext --moduleResolution bundler production/contracts.ts
```

The planning lab was exercised in offline headless Chrome at page widths 1280, 1024 and 390, covering five position selectors, five desktop measurement presets, overlays, timing changes and reset. This verifies controls in a planning page. No multiplayer, GPU speed, finished visuals, mix, deployment or independent human validation is implied.
