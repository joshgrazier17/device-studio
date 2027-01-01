# Scene authoring

[The catalogue](catalog.mjs) gives each environment an ID, title, supported devices, default layout and shots. IDs also separate saved camera edits and device layouts. The original Studio keeps its existing storage keys and bank indices. Append new banks after the existing ones so a saved index stays valid.

The editor, MCP and the local team kit use the same build. Keep new images in this folder and import them in the renderer so the single HTML file still works offline. Save numeric settings and scene choices only. The browser owns imported screen media for the current session.

## Dawn Desk

- [Motion](motion.mjs) converts a shot and normalized playhead position into a hinge pose, display gains and camera tracking. The zero-roll camera looks down the Z axis. The camera travels along the tabletop and changes distance to zoom.
- [Hardware](hardware.mjs) builds the Duo and Galaxy in millimetres. The Duo has a stationary right half and a moving left half. A shared pivot carries both displays and the cover camera. The inside glass has continuous texture coordinates across a shallow crease. Dimensions follow design mockups and an inferred hinge. They are approximations.
- [The handset renderer](handset.js) binds the screen image or video and optional cover to the live geometry. The iPhone and iPad share their Studio meshes in [model.js](../model.js). The desk uses the same [iPad dimensions](../ipad-dimensions.mjs) to size the shadow and position the props. Both paths use the same [table](table.js) and camera framing.
- The oak, keyboard and pen are separate overhead renders. Their original contact shadows travel with the props. The device shadow is computed each frame using the case dimensions, height of the moving leaf and window direction. Its softness increases with distance from the oak. Prop positions depend on the canvas and device size and stay fixed during the shot.

| Asset | Extent in mm | Centre in mm | Source |
| --- | --- | --- | --- |
| oak.webp | 448 × 384 | 0, 0 | Bare veneer |
| keyboard.webp | 336 × 168 | −256, 84 | Complete 78-key keyboard |
| pen.webp | 64 × 200 | 128, 60 | Cropped pen and grazing shadow |
| desk.webp | Picker only | — | Desk thumbnail |

The desk plates were rendered in Bloodshot for the Dawn card films. The original wood is [Oak Veneer 02](https://polyhaven.com/a/oak_veneer_02) by Jenelle van Heerden, released under CC0. The app includes no customer screenshots or recordings.

## Add a scene

1. Add the scene ID, compatible devices, layout, bank and shot definitions in the catalogue. Each device needs six shots to preserve the timeline and export controls.
2. Bind the preview and settings in [controls.js](controls.js) and [studio.js](../studio.js). Limit controls to those the renderer can honour. Keep scene changes separate from media replacement.
3. Draw the environment through the shared renderer, including thumbnails, stills, clips and motion blur. Keep dimensions in world units. Include the device orientation in framing calculations.
4. Expose the same IDs and controls in [the MCP schema](../mcp/tools.mjs), [project defaults](../mcp/project.mjs), and [the browser adapter](../mcp/render.mjs). Keep paths out of project styles. Update the [shared skill](../skills/device-studio/SKILL.md).
5. Run `npm test`, `npm run test:scenes`, `npm run test:appearance` and `npm run test:mcp`. Check existing saved setups, both display orientations and exported media. Run `npm run build` to refresh Device Studio.html.
