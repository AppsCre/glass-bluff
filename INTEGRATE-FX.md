# Integrating `fx/cinematic-effects` Into the Main PBR Manor

All new visual effects live in one isolated branch workspace (`/Volumes/SSD1TB/Glass Bluff/work/fx-branch`, git branch `fx/cinematic-effects`) and were designed to drop cleanly into the other agent's PBR manor without colliding with geometry, textures, or avatars.

## What's New (`git diff main..fx/cinematic-effects`)

1. **`apps/client/src/house/fx.ts` (brand-new self-contained module):**
   - **Mirror Glass & Antique Mercury Shader (`MirrorFX`):** Translucent Fresnel glass sheen, 5 cm beveled edge catchlights, angle-coupled diagonal silk sheen, focal golden-aqua caustic ring + rays during lock on active planar mirrors; opaque smoked antique-mercury parallax glass on distant inactive mirrors.
   - **Instanced Optical Lamp Coronas & Crystal Starbursts (`LampFX`):** Single instanced draw call for every chandelier, sconce, stair newel lantern, hearth glow, and celestial orrery — Gaussian atmospheric halo + warm incandescent core + subtle 4-point crystal diffraction & whisper horizontal anamorphic streak, with candlelight flicker and near-camera fade.
   - **Volumetric Moonlight Window Shafts (`MoonShaftFX`):** Crossed soft-Fresnel translucent moonbeams slanting inward from exterior windows with drifting dust wisps.
   - **Procedural Volumetric Hearth Fire & Rising Embers (`HearthFX`):** 4-octave FBM blackbody flame tongues + rising glowing embers in the Drawing Room fireplace.
   - **Hero Room Magic:** Silky bath steam + translucent aqua-gold Sanctuary veil (`Bathing Room`), Winter Garden fountain spray, Moon Gallery orrery stardust.
   - **Gameplay VFX Suite:** Live mirror-lock convergence filament, animated travelling shutter-pulse catch ribbons + mirror 4-point optical starburst + double concentric bounce rings + 34-sparkle crystalline bursts, 3D immunity ward shimmer rings, Fading dissolution mist + burst, pocket-watch pickup spark fountain, bed-bounce feathers, and sprint footstep motes.
2. **`apps/client/src/house/lens.ts`:** Dual-tier optical bloom (`1/4`-res tight core + `1/10`-res wide atmospheric halation + subtle horizontal anamorphic glint), reactive shutter flash, Fading edge aberration/desaturation, and Sanctuary glow.
3. **`apps/client/src/house/view.ts`:** Minimal hook (`this.fx = new ManorFX(this.scene)`, `this.fx.celebrate(...)`, `this.fx.update(...)`).
4. **`apps/client/src/house/architecture.ts` & `salons.ts`:** Disabled old flat orange blob sprites (`lamp()`), replaced harsh neon-cyan mirror strips with antique brass/gold, and replaced the 7 bobbing solid orange fire cones with an ember coal bed so `ManorFX`'s volumetric shaders own the glows cleanly.

## Fast Merge Steps
1. Copy `apps/client/src/house/fx.ts` into the target branch.
2. Apply the dual-tier bloom update from `apps/client/src/house/lens.ts` (or merge with the other agent's grade constants).
3. Wire the 3 calls in `apps/client/src/house/view.ts` (`new ManorFX`, `fx.celebrate`, `fx.update`).
4. In `architecture.ts` / `salons.ts`, remove old `corona` sprites, neon-cyan mirror bars, and cone-spike flames so `ManorFX` owns all light glows and fire cleanly.
5. Run `npm run build && npm test && npm run test:rooms`.
