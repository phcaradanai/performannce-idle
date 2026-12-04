# CORE DEFENDER — Fullscreen Perspective Bible

Fullscreen opens on the market district. The town climbs from the farm and forge across the road to the back lanes, orchards and lakes. The castle and duck pond share the western approach. The mine, gate, tower country and Rift carry the eye east. Press **V** to enter or leave fullscreen, drag or use the arrow keys to pan, scroll to zoom, and press **0** for the kingdom Overview.

Bit Egg's launch trailer shows how a roof and the activity under it can read in the same shot. The Steam gallery shows how connected paths and vegetation divide a busy district into places the eye can follow. CORE DEFENDER uses its own castle, forge, farms, villagers, market and Starlight Concert. [Launch trailer](https://www.youtube.com/watch?v=I6fk7ZJqnp4) · [Steam screenshots](https://store.steampowered.com/app/2101390/Lost_and_Found_Co/)

## Camera and scale

- The fullscreen ground plane uses an orthographic camera at **30° yaw and 54° elevation**. Ground coordinates are **x** along the kingdom, **z** away from the foreground, and **y** up. In normalized screen units, the two ground axes are `(+0.866, +0.405)` and `(+0.500, −0.701)`. Height contributes `−0.588 × y` to screen Y. Screen Y increases downward.
- `P` and `screenToWorld` in [cam.js](../public/js/cam.js) share that transform. Use `Pc` when retaining a point. Use the inverse at height zero for an Arrange drag or a cursor-pinned wheel zoom. Buildings, foundations, paths, ground effects and foot contacts draw from the same anchors.
- At zoom 1, the scale is **15 CSS px per world unit**. A grown villager is the visual yardstick at about **1.25 units of painted height**. Normal play uses approximately **31 px/unit** in a 1440×900 window and **23 px/unit** at 900×900 with the HUD visible. Upright character paintings keep their designed proportions at each zoom. For a projected building, check the **visible height** of the doorway against a villager after projection.
- Draw the ground first, then sort objects by the projected near–far position of the base from back to front. Set a stable local order for faces and attached parts. Contact shadows lie on the ground plane. Main cast shadows run down and right from the warm upper-left key light. Roofs get a broad light face and a cooler return. Keep joints and shingle marks quieter than silhouettes.

## Framing and movement

- The default district is centered near **(25, −0.9)**. The camera fits a usable district using both canvas dimensions. A square or tall window shows the plaza, barn and near paths with room to see what continues across the edges.
- The visible frame is measured in projected units. The pan envelope runs from **−14 to 103** across and **−27 to 62** down. At each zoom the camera subtracts the visible extents on both sides of each axis, including the actual HUD inset and anchor. A frame wider or taller than the envelope centers that axis over the landscape. The surrounding terrain fills the shoulders.
- Overview fits an authored projected rectangle from **(−6, −16)** to **(91, 48)** inside the available view. This is also the wheel's minimum scale. The framing keeps the keep silhouette, pond, wall, tower country and Rift approach visible together from a fixed center. Overview refits on resize. A manually moved view retains its look-at and scale wherever the resized frame fits.
- At the west end, leave both the roofline of the keep and the near bank of the duck pond visible at normal zoom. At the east end, leave the Rift approach and the path around the trees visible. Treat extra landscape as a frame around these landmarks. The horizontal and vertical docks retain their camera and restore the earlier dock pose when fullscreen closes.

## Dressing a district

- Draw roof planes and wall returns from the footprint, then put the door sill on the same plot as the path. Use varied forms and color to separate neighboring buildings. The barn's braced doors, the forge's lit opening, and the market's striped awnings are readable cues at playing size.
- Use an entrance apron, a forecourt, a lane, and a few purposeful props to describe what happens in each space. The forge has an open working apron. The market opens onto the road with room for customers. The Starlight Concert unfolds on the lower court, with a clear audience area and a path back toward the market.
- Concentrate detail at workstations and path edges. Leave traversable ground at the center of a courtyard. Use beds, woodland and water to give secondary paths destinations. Save the greatest contrast for doors, working figures, and the active performance.
- Place tappable bounds from the same projection and sprite anchor used to draw the subject. Fullscreen sprites sample their painted silhouette so empty corners do not intercept taps. **Alt-click** an overlapping subject to inspect it in place and repeat to cycle eligible subjects at the pointer. Large occluders fade locally where the selected silhouette and foreground pixels overlap. Press **Esc** to close inspection.

## Placement compatibility

The save format still stores the canonical world coordinates used by the docks and Arrange. Fullscreen projects those coordinates at draw time. Houses, towers, buildings, props, animals and keepsakes can use the same stored placements in both cameras. The new scenic paths, rear cottages, lakes and forecourt are derived scenery and introduce no save fields. Loading an older save needs no coordinate conversion or rewrite. Existing mine-yard recovery continues to resolve crowded legacy mine placements at runtime.

## Visual Lab checks

The [Visual Lab](http://localhost:7788/lab.html) runs with a sealed fixture. Choose Classic to judge shapes and spacing before checking the watercolor wash.

- The [busy market](http://localhost:7788/lab.html#preset=perspectiveMarket) shows the same workstations, stopped caravan and workers in widescreen, square and the previous fullscreen camera. Check the forge hammer, farm rows and stalls at playing size.
- The [Starlight Concert](http://localhost:7788/lab.html#preset=perspectiveEvent) holds the stage open in widescreen and square at normal zoom.
- The [Overview and end views](http://localhost:7788/lab.html#preset=perspectiveMap) show the whole kingdom, castle with duck pond, and Rift approach. The scene still accepts drag, wheel, arrow keys and **0**.
- The [occlusion pair](http://localhost:7788/lab.html#preset=perspectiveInspect) shows a worker behind the forge before and after local fading. Alt-click over the worker in the first frame to reproduce the reveal.

See the [Art Bible](ART_BIBLE.md) for light and color, the [Model Bible](MODEL_BIBLE.md) for anatomy and material, and the [Visual Lab guide](VISUAL_LAB.md) for fixture controls.
