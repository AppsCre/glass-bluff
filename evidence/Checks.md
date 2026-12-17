# Verification · Porcelain Portraitist

## What ran

- Blender 5.2.1 rendered the clay, costume, detail and pose plates. Clean GLB import reported one armature, one action, 18 images and 40 mesh datablocks. The action is 6.5 seconds. All maps are local and packed.
- Chrome 159.0.8154.107 loaded the optimized GLB with Three.js 0.187. The studio load took 149 ms in the final playback check. The [contact film](contact.mp4) and [turntable](turntable.mp4) use that loader, not the game camera. The gameplay screenshots and [Fading edit](Fading.mp4) are from the running game. Films are silent.
- [Kinematics](kinematics.json) samples all 156 displayed frames. Through frame 32 the largest world grip component change was 0.000000595 m. From frame 32 the largest hand-local grip component change was 0.000000260 m. The grip-to-glass distance varied by 0.000000091 m. No sampled mirror vertex entered the tabletop above the 0.01 mm tolerance. These measures verify the rigid transform and sampled clearance. They do not measure skin pressure, sub-frame motion or finger penetration.
- 32 rules and estate tests passed. Both room tests passed, including score, recipe snapshot, 32-client roster, reconnect, departure, capacity and seat reuse. A separate two-browser [party run](party.json) verified different finishes, simultaneous raises, direct and banked score agreement, protection, a near-wall raise cancelled into movement, reload and host departure. [Entrance trophy](manor-wall.jpg) shows the caught iris guest while the dial retains plum.
- The [offline run](round.json) entered directly with network disabled and 11 bots, sprinted, raised by mouse, turned and moved, paused, selected mute, reached critical time, expired, reappeared with 120 protected ticks, completed all three minutes, displayed results, then began round two. Subsequent tweaks included trophy placement, pose, settings, portrait and snapshot handling. The final standalone was separately booted offline. [Salon](lesson.png) practice passed the direct and bank lessons, movement, pause, CPU match results and restart. Sound controls were operated without an acoustic or platform-host test.

- A [runtime turn check](pivot.json) drove 240 frames at 60 Hz including raise, turn, reversal and lower. During the planted test the maximum change of the quieter shoe per frame was less than 0.000001 m. The glass normal followed horizontal aim within 0.000001 in unit-vector distance after settling. This stationary check excludes translation and instantaneous teleports.
- The review page loaded all images offline and reported durations of 6, 6.5 and 17 seconds with no horizontal overflow at 390 and 1050 pixels.

## Same-machine browser comparison

[Full samples](perf.json) use each standalone offline, 120 animation frames per condition, two visible wall panes and a 960 × 600 viewport. Load includes navigation through the eighth rendered game frame. Raised samples enable the hand display with no target guaranteed. The low-detail sample uses 720 × 450, 75% resolution and reduced motion. These measurements preceded the final planted-foot and trophy-position adjustments. They are short observations, not a sustained device rating.

| Build | Guests | Load ms | FPS carry / raised | Mean ms | p95 ms | JS heap MiB | Draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 1 | 1886 | 60 / 60 | 16.6 / 16.6 | 19.2 / 17.8 | 138 / 133 | 388 / 283 |
| Porcelain | 1 | 1780 | 60 / 60 | 16.6 / 16.6 | 18.3 / 18.2 | 136 / 160 | 461 / 327 |
| Original | 12 | 1502 | 60 / 60 | 16.6 / 16.6 | 18.1 / 18.0 | 140 / 135 | 613 / 520 |
| Porcelain | 12 | 1754 | 60 / 53 | 16.6 / 18.8 | 19.5 / 18.8 | 146 / 151 | 1086 / 990 |
| Porcelain low | 12 | 1744 | 60 / 60 | 16.7 / 16.6 | 19.5 / 19.6 | 158 / 143 | 1082 / 1020 |

The main cost is the additional geometry and material draws. The 12-guest carry sample drew 2.93 million triangles across passes versus 1.86 million originally. JavaScript heap excludes GPU allocations. Frame cadence can include shader compilation or garbage collection. No dedicated GPU memory trace was recorded. Asset sizes in bytes are 4,957,709 for the blend, 2,968,520 for the GLB and 6,166,842 for the standalone.
