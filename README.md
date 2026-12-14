# Frame Device Studio

Open Device Studio.html in desktop Chrome. Everything runs locally. No account, server or network is needed for editing or exporting.

## Make a launch film

1. Pick a device and add a screenshot or video by dropping, pasting or browsing. The Launch bank shows the front when you import media so you can check the crop.
2. Choose Launch and set a two-second base duration. Turn on Play bank to review all six shots. Use Camera to change each move. Swipe across the preview to rotate the selected endpoint.
3. Open Export video and select All 6 shots in order. Try 1080p, 60 fps, Film motion blur and Pulse. Play the edit in the export window. Motion blur appears on export only.
4. Select Export pack to render the same cuts for vertical, landscape, square and 4:5 posts. Inspect each framing after exporting. The pack preserves the device orientation. It adjusts framing for the canvas, without recropping the source texture.
5. To experiment, choose Random mix. Set length and pace, swap shots in the list and use arrows to reorder them. Shuffle replaces the mix. The custom order is temporary for this export session.

## Notes

Save setup stores device and bank settings locally. Keep your original files. Imported footage is muted, and optional imported music loops to the end. Audio export requires AAC encoding support. Large packs and motion blur use extra memory and processing time. For a quick test use 720p without motion blur. If a browser cannot encode a selected resolution, try a lower one. The 3D assets and material colours are approximations.

## Build

Install Node.js, then run npm ci and npm run build. The build produces Device Studio.html plus an identical iPad Studio.html for older links. Run npm test for the cut timing checks.
