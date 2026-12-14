# Build Frame, an editable 3D iPhone and iPad video studio

Give this file to Claude Code in a new project folder and ask it to implement the brief. Everything needed to start is below. No reference image or existing source code is required.

## Instructions for Claude

Build a working browser app that turns a screenshot or screen recording into a short, polished device product video. Implement it, run it, inspect the result in a browser and test the exported files. Deliver the source and a self-contained HTML build that opens directly in desktop Chrome. Make reasonable implementation decisions independently. Report any untested features or limitations.

The core workflow should take seconds. Drop in media, pick a shot, tweak the start and end angles, preview, then export an MP4 or PNG. Keep all media on the user's computer.

## Device switcher

Use a header labelled Frame / Device Studio. Include both iPad and iPhone 18 Pro in a device selector. Default to iPhone portrait with 9:16 output for a fresh session. Start the iPad at 16:9 landscape. Keep the imported media across switches, remembering the aspect ratio, orientation, active bank, poses, pan speeds and lens settings separately for each device. Support both device orientations independently of output ratio.

Model the phone front and sides with a 150 × 71.9 × 8.75 mm body and a 1206 × 2622 portrait display. See [Apple’s technical specifications](https://www.apple.com/iphone-18-pro/specs/). Use 0.02 scene units per mm. Set the active long edge to 2.885 units and match the source aspect ratio. Use the [simulator display radius](https://screens.guide/devices/iphone-18-pro) of 62 pt (186 px). Approximate the continuous curve with a superellipse calibrated to that diagonal inset. Derive the glass and frame outlines from the display inset. Approximate the brushed metal frame, narrow bezel, Dynamic Island, speaker, buttons, USB-C and bottom grille. Put the island above imported media. Adjust the default wallpaper for portrait and landscape. Reuse the existing lighting, focus, rendering and export pipeline.

For Black Studio on the phone use six continuous close-ups. Use the pose array format defined below.

~~~json
[["Island",[-24,-9,9,196,5,-39],[11,-4,1,222,-4,-51]],
["Side key",[-52,3,-6,192,-25,-19],[-34,-6,-2,206,-34,21]],
["Base",[-14,-42,7,191,9,39],[17,-28,-5,200,-9,47]],
["Crown",[19,-27,-9,218,-21,-42],[-8,-13,5,203,11,-38]],
["Action",[52,-5,6,213,26,-34],[37,6,12,189,31,-5]],
["Pull away",[-24,-4,-7,201,-18,29],[9,3,2,137,6,5]]]
~~~

For the other phone banks scale roll to 65% and horizontal shift to 74% of the iPad poses. Increase zoom by 5% for wide shots below 110% zoom. Check device switching with a loaded video and export a full vertical bank.

## Phone material and optics pass

Use one moving studio reflection environment across the machined metal, front glass and camera covers. Build a smoothly rolled perimeter from profiled rings with explicit normals. Separate the satin rail, polished lip, dark gasket and antenna insets. Keep the thin highlights continuous through the corners. Avoid adding noise in screen coordinates to simulate the material.

Render the Dynamic Island, its camera and sensor detail beneath the same glass shader as the display. Use a single near-black antialiased capsule (visual estimate 286 × 111 px, top inset 42 px from the active screen). Align the demo status icons to its centre. Keep one faint lens glint on the right. Include a recessed earpiece with a fine grille, angle-dependent lens shading and continuous curved edge reflections. Keep the glare adjustable and preserve screen readability.

Use lathed profiles with distinct barrels, trim and inner seals for the three rear lenses. Give each optical window its own bore and coating response. Simulate refraction and parallax between iris, internal optical elements and cover. A softbox reflection should sweep across the entire cluster as the phone turns. Avoid copying identical glints onto each lens.

For iPhone Depth mode, use the scene depth texture to compare each visible surface with the selected focal distance. Retain the planar fallback for iPad. Check identical poses and lighting at several times in Optics and Glass, including all four finishes.

## Device finishes and details

Offer a fixed row of named finish swatches. Only offer [iPhone 18 Pro](https://www.apple.com/iphone-18-pro/specs/) Black, Silver, Glacier and Burgundy or [13-inch iPad Pro](https://www.apple.com/ipad-pro/specs/) Silver and Space Black. Save the finish per device. Apply it to the metal body and buttons in previews, thumbnails and exports. Keep background colour independent. Approximate anodised metal with subtle grain and soft tinted reflections, preserving the finish in highlights. Model the smaller pill, side button channels, port screws and rear camera shelf for oblique phone views. The tablet's display should match 2752 × 2064 recordings in landscape.

## iPad art direction

Aim for a photorealistic product shot on a seamless white background. Show a floating landscape iPad with a slim silver aluminium edge, rounded black glass bezel and bright, readable display. No hands, people, accessories, mock desk or background scenery. Keep the export free of editor UI, branding and watermarks.

For the reference composition, centre the device, show almost the full front face with a sliver of the left edge, and let the tablet occupy about 78% of the frame height. Use the Slide preset below. Give the glass a subtle moving softbox reflection and a faint soft shadow underneath. Keep contrast high enough to read small interface text. The display content should stay locked to the glass at every angle.

Start with a locally generated blue abstract wallpaper, a white 9:41 clock and a small home indicator. Replace the entire wallpaper, including the clock and indicator, when media is loaded.

## Build and delivery

- Use plain JavaScript, HTML and CSS, Three.js 0.182.0 for WebGL, Mediabunny 1.29.0 for MP4 encoding and esbuild 0.27.3 for bundling. These are the original build versions. Pin compatible alternatives if needed and document changes.
- Split the renderer, editor state, animation and export logic into small modules. Include package.json, a lockfile and a working npm run build command.
- Bundle scripts, styles and default assets into Device Studio.html. Opening the file offline should require no install, server, CDN, account or API key. Do not fetch files at runtime.
- Target current desktop Chrome with WebGL2 and WebCodecs. Show a clear message if rendering or H.264 encoding is unavailable. Keep PNG export usable when only video encoding is unsupported.
- Include a short README with build, usage and troubleshooting instructions.

## Editor layout

Use a light workspace with system typography, generous negative space, rounded grey panels, fine dividers and monochrome pill controls. Keep exported frames independent of the editor styling.

- Put Frame, device, aspect ratio, orientation, Save setup, Save PNG and Export video in the header.
- Place preset banks and six numbered, rendered shot thumbnails in the left library. Add a Play all switch.
- Centre the full canvas and show the bank and shot above it. Drag to rotate and scroll to zoom. Put play, time, scrubber, duration and expand controls below. Escape exits the expanded view.
- Group the right inspector under Camera, Lighting and Effects. Keep finish swatches visible across tabs. Put screen media, fit, endpoints, angle, speed and motion controls in Camera.
- Let the side panels scroll independently. On narrow screens move the library below the preview and stack the inspector beneath it. Keep controls keyboard accessible.

## Compositions

Group X posts and Stills above the original motion banks. Preserve the existing bank IDs for saved sessions. Both devices use six shots per bank. X posts starts with a straight-on view with fixed angles and scale. Use a periodic elliptical translation with horizontal and vertical amplitudes of 0.23% and 0.55% of the output at 100% drift. Allow 0–200% drift. Stills locks the framing and lighting across time, leaving video playback independent. Offer full frame, top, bottom, left edge and both upper corners. Share the frame calculation between thumbnails, preview and export.

## Device and renderer

Create a real 3D device using procedural geometry. Use the following approximate proportions in arbitrary scene units. These are visual targets, not manufacturer CAD measurements.

| Part | Dimensions or treatment |
| --- | --- |
| Aluminium chassis | 2.820 × 2.146, depth 0.034, corner radius 0.137 |
| Edge bevel | 0.006, five bevel segments, at least 18 curve segments per corner |
| Black front panel | 2.814 × 2.140, depth 0.003, radius 0.135 |
| Glass surface | 2.812 × 2.138, radius 0.135 |
| Active display | 2.636 × 1.977, radius 0.060 |
| Front camera | Small concentric lens details centred on the upper landscape bezel |
| Edge details | Four groups of 12 speaker holes, USB-C opening, antenna lines, volume and power buttons |

Build a rounded Three.js Shape, extrude the chassis and bevel it. Centre the device at the origin with its front facing +Z. Separate surfaces enough to avoid flicker. Put the device in a group inside an animation rig. Rotate the inner group −90° around Z for portrait and compensate the media UVs so footage stays upright.

Use an antialiased WebGLRenderer and a perspective camera with 27° vertical field of view, near 0.1 and far 100. Render the preview at up to twice its CSS dimensions. Recalculate framing when the canvas or device orientation changes.

For the original look, use custom GLSL shaders. Shade the metal using surface normals, broad highlights, fine grain and narrow bright bevels. Use a view-dependent reflection vector for glass highlights. Clip the display with an antialiased rounded-rectangle distance mask. Blend the glare gently over the display and bezel. Keep imported colours accurate and avoid applying gamma correction twice. Use a transparent plane with a soft elliptical Gaussian falloff below the device for the floating shadow. Start at 9% glare and 14% shadow. Allow both to reach zero.

The first version can use simulated reflections and a soft shadow. Prioritise convincing edge highlights, readable screen content and smooth motion. Avoid claiming physical accuracy or ray tracing unless implemented.

## Camera and animation

Represent each shot as two editable poses. Use the array order **[yaw degrees, pitch degrees, roll degrees, zoom percent, X percent, Y percent]**. Positive X moves right and positive Y moves up. Apply pitch, yaw and roll to the rig's X, Y and Z rotations with Euler order ZXY. Convert degrees to radians. Zoom changes camera distance.

At 100% zoom, fit the front-facing tablet within 84% of frame width and 78% of frame height. Use the tighter constraint. For reproducible framing use the following pseudocode.

~~~js
const aspect = width / height
const halfW = portrait ? 1.08 : 1.42
const halfH = portrait ? 1.42 : 1.08
const tanHalfFov = Math.tan(27 * Math.PI / 360)
const distance = Math.max(halfH / 0.78, halfW / (0.84 * aspect)) / tanHalfFov * 100 / zoom
camera.position.z = distance
const frameHeight = 2 * distance * tanHalfFov
rig.position.set(x / 100 * frameHeight * aspect, y / 100 * frameHeight, 0)
~~~

Use these exact starting presets for the Classic bank. Keep changes to each shot independent. Reset shot restores only the selected preset.

| Preset | Start | End |
| --- | --- | --- |
| Orbit | [-24, -7, 4, 96, 0, 1] | [24, 6, -3, 102, 0, 0] |
| Push in | [0, 0, 0, 82, 0, 2] | [0, 0, 0, 124, 0, 0] |
| Reveal | [-69, 6, -9, 109, -8, 0] | [-4, -2, 0, 98, 0, 0] |
| Float | [9, -14, -8, 88, 0, -4] | [-11, 9, 7, 94, 0, 5] |
| Detail | [30, -8, 3, 185, 23, -27] | [20, -6, 2, 180, -28, -25] |
| Slide | [-6, 1, 1, 102, 0, 0] | [5, -2, -1, 107, 3, 0] |

- Slider ranges — yaw ±80°, pitch ±65°, roll ±90°, zoom 45–260%, X and Y ±80%.
- Duration options in seconds — 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30. Default to 5.
- Every preset must already be moving on the first frame and stay in motion through the last. Use linear interpolation by default. Optional Gentle variation uses 0.7t + 0.3t²(3−2t) to keep nonzero velocity at both ends. Interpolate each pose value with start + (end − start) × easedTime.
- Start and End tabs jump to their respective frames. Editing a pose pauses playback and shows that frame. Scrubbing updates the device and source footage together. Loop preview without holding the last frame. Play bank cycles through all six moves with direct cuts.
- Add Pan speed per shot from 0.25× to 4× in 0.05× increments. Keep camera endpoints and source video playback rate unchanged. Display effective duration. Save speed independently for each shot. Compute N = round(base seconds × 30 / speed). Bank duration is the sum of frame counts divided by 30.
- Use requestAnimationFrame for preview. Share the same pose evaluation function with the exporter.

## Preset banks

Show five bank buttons above the six thumbnails. Start with Launch for new phone projects and Black Studio for new tablet projects. Selecting a bank loads its six editable shots, background, light rig, glare, shadow, halation and focus settings together. Keep uploaded media, fit, output ratio, orientation and duration when switching. Remember edits and last shot independently for each bank, including in Save setup. Reset bank restores only that bank. Render shot thumbnails from the current media. Preview a move on selection.

Lighting 0 is the original softbox. Lighting 1 uses narrow strip reflections on the glass and bright, warm silver edges over pure black. Lighting 2 uses a broad amber key from above. Lighting 3 adds a cool blue rim and grazing reflections. Implement these with view-dependent highlights in the metal and glass shaders. Tone IDs 0, 1, 2 and 3 select Film, Gold, Rose and Ice. Light and shade are glare and shadow percentages. Use the earlier pose array format and lens defaults for omitted fields.

~~~json
[{"name":"Black Studio","description":"Six close-ups · Film halation · Strip light","bg":"#000000","light":13,"shade":0,"lighting":1,"fx":{"amount":52,"radius":42,"threshold":63,"tone":0,"blur":12,"field":24},"shots":[["Corner dive",[-32,-9,12,185,16,-26],[-16,-4,5,220,28,-35]],["Right rail",[-56,4,-9,208,-18,-12],[-38,-7,-5,198,-25,17]],["Low pass",[-15,-51,8,218,19,34],[18,-40,-5,215,-17,39]],["Crown",[12,-42,-7,232,-16,-23],[-13,-22,5,221,16,-39]],["Left edge",[64,-5,4,230,15,18],[41,6,13,201,26,-10]],["Pull away",[-23,-9,-13,241,-32,37],[9,3,-4,149,-8,10]]]},
{"name":"Golden Hour","description":"Warm daylight · Gold halation · Slow moves","bg":"#f2dfc9","light":18,"shade":23,"lighting":2,"fx":{"amount":29,"radius":61,"threshold":76,"tone":1},"shots":[["Daybreak",[-33,14,-6,86,-7,0],[-10,4,-1,104,0,0]],["Drift",[14,-5,7,90,9,2],[-13,6,-4,95,-8,2]],["Top light",[-9,-36,5,141,5,-16],[6,-13,1,116,0,-5]],["Lean",[40,3,-15,117,-12,4],[12,-3,4,95,0,0]],["Glide",[-32,24,-3,165,21,14],[-25,12,4,151,-14,15]],["Settle",[0,0,0,129,0,-4],[0,0,0,84,0,1]]]},
{"name":"Blue Hour","description":"Deep navy · Ice halation · Graphic rotations","bg":"#09142e","light":16,"shade":22,"lighting":3,"fx":{"amount":46,"radius":53,"threshold":65,"tone":3,"blur":9,"field":18},"shots":[["Blade",[72,5,-18,115,-6,0],[23,-3,-6,97,1,0]],["Flyover",[-23,51,-21,141,-6,11],[15,19,1,115,4,3]],["Pivot",[-41,-7,11,93,5,0],[37,5,-11,99,-5,0]],["Ascend",[15,-25,15,144,-9,-23],[-10,3,-3,101,0,1]],["Sweep",[38,15,-6,180,-16,16],[5,-10,-1,151,8,-14]],["Eclipse",[-8,1,1,106,0,0],[-67,13,14,116,9,1]]]},
{"name":"Classic","description":"The original six shots · White softbox","bg":"#ffffff","light":9,"shade":14,"lighting":0,"fx":{},"shots":[["Orbit",[-24,-7,4,96,0,1],[24,6,-3,102,0,0]],["Push in",[0,0,0,82,0,2],[0,0,0,124,0,0]],["Reveal",[-69,6,-9,109,-8,0],[-4,-2,0,98,0,0]],["Float",[9,-14,-8,88,0,-4],[-11,9,7,94,0,5]],["Detail",[30,-8,3,185,23,-27],[20,-6,2,180,-28,-25]],["Slide",[-6,1,1,102,0,0],[5,-2,-1,107,3,0]]]}]
~~~

Offer Current shot or All 6 shots in order in the MP4 dialog. Show total duration before export. Use hard cuts and the chosen duration per shot. Restart camera interpolation at each cut but keep uploaded footage running continuously, looping as needed. Restore the selected shot and playhead after export or cancellation. Test a two-second duration with Black Studio. Expect a 12-second clip with 360 frames at 30 fps at default speeds. At 2× on the first shot and 1× elsewhere expect 330 frames. Verify motion at both ends of each shot.

## Lens effects — required

Add an Effects tab alongside Camera and Lighting in the inspector. Start with both effects off for a clean image. Include View original / Show effects for comparison and Reset effects. Save all lens settings and the selected focus point with Save setup. Apply the same settings across shots within each bank.

### Depth of field and selective focus

- Pick focus point pauses playback and changes the pointer to a crosshair. Raycast against the visible device surfaces with Three.js Raycaster. Reject clicks outside the device. Store the selected point in device-local space. Show a brief focus ring in the editor only. Centre resets the target to the display centre.
- Reproject that point every frame, including during export. Keep it attached to the same part of the glass during rotation, zoom and movement. It tracks a screen location, not an object moving inside the video.
- For the iPad, Depth mode simulates shallow depth of field. Compute the focal distance from the selected point in camera space. For each pixel, compare the tilted glass plane with the focal plane using the glass normal and the camera ray. Keep the focal band sharp and soften areas progressively on either side. A straight-on screen should remain in focus.
- Spot mode uses radial distance from the projected point, corrected for aspect ratio. Use this to isolate a button or line of copy even in a front-on shot.
- Provide Blur and In focus sliders from 0–100%. Default to a 15% sharp region. When a user picks a point with blur off, start at 60% blur. Use a smooth transition to a variable-radius separable Gaussian blur. At maximum strength use a blur scale of about 1.9% of the short frame dimension.

### Halation

- Recreate coloured light bleeding from bright edges into darker surroundings. Offer Film (red-orange), Gold, Rose and Ice. Selecting a tone when disabled starts at 45% amount.
- Include Amount 0–100%, Radius 4–100% (default 38%) and Threshold 10–95% (default 72%). A higher threshold should limit the glow to brighter highlights.
- Extract bright pixels by luminance with a soft threshold. Blur the mask horizontally and vertically at one-third resolution. Subtract the local highlight contribution, clamp at zero, tint and screen-blend the spill so white centres stay clean. Avoid tinting the whole frame.
- Render the scene to a multisampled WebGL render target. Use fullscreen shader passes for the glow mask, depth blur and final composite. Scale all radii by the short frame dimension for consistent results at preview and export resolutions. Skip inactive passes. Both disabled must reproduce the clean render.

## Media and persistence

Support drag-and-drop and a file picker. Handle PNG, JPEG, WebP and browser-decodable video, especially H.264 MP4. Use local object URLs, Three.js Texture for stills and VideoTexture for video. Wait for decoding before displaying imported media. Dispose replaced textures and revoke unused URLs.

Offer Fill (centred crop), Fit (whole image with black bars) and Stretch. Calculate texture coordinates from the active display aspect ratio and source dimensions. Keep device orientation independent of output aspect ratio. Loop shorter footage and trim longer footage to the shot duration. Mute the original screen recording. Let the user add a soundtrack independently. Support pasting media.

Save setup should persist all edited poses, selected shot, duration, easing, orientation, aspect ratio, fit mode, studio settings and quality in localStorage. Explain that media must be reselected after reopening. Handle unavailable storage gracefully.

## Launch bank and expanded studio

Use real geometry for the rear lens rings, flash and camera shelf. Simulate coated optics using view-dependent highlights, multiple concentric layers and subtle variation per lens. Allow yaw from −360 to 360 degrees and zoom up to 420%. Raycast against both front and rear surfaces. Animate the key light independently with a Sweep slider and allow vertical field of view from 18° to 48°. Offer solid colour, Cool satin, Limestone, Sunset, Indigo and Graphite backgrounds.

Launch uses a 22° field of view, 65% sweep, Cool satin, softbox lighting, 14% glare, 10% shadow, 20% halation and 24% focus blur. Anchor the opening two shots to the camera cluster. Use these poses.

~~~js
export const launch = {
  name: "Launch",
  description: "Camera glass to full screen · Six continuous moves",
  bg: "#191a20",
  light: 14,
  shade: 10,
  lighting: 0,
  stage: 1,
  fx: { amount: 20, radius: 29, threshold: 78, blur: 24, field: 12 },
  shots: [
    ["Optics", [143, -14, -19, 355, 4, 0], [196, 9, 9, 269, -5, 4]],
    ["Unibody", [218, 21, -12, 181, 0, 5], [158, 6, 7, 133, 1, -1]],
    ["Turn", [138, -6, 6, 112, 0, 0], [21, 3, -4, 102, 0, 0]],
    ["Glass", [-48, -13, 14, 173, 3, -29], [-14, -3, 4, 201, 0, -42]],
    ["Glide", [33, 5, -6, 163, -19, -8], [9, -6, -2, 141, -7, 6]],
    ["Hero", [-19, 6, 4, 105, -4, 1], [7, -3, -2, 88, 2, 1]],
  ],
};
export function targetFor(i, phone) {
  const lens = phone ? [-1.03, 0.23, -0.28] : [-1.23, 0.895, -0.12];
  if (i === 0) return lens;
  if (i === 1) return phone ? [-0.64, 0.06, -0.19] : [-0.64, 0.42, -0.07];
  return null;
}
~~~

## Review and delivery

Add a scrub-enabled preview and clickable cut strip to the export dialog. Allow mix shots to be swapped or reordered while preserving the total length. Preview the same camera path, audio and source timing the render uses. Add a cut-synchronised original score, silent mode and local music import with looping and volume. Trim AAC padding. Offer optional export-only motion blur at 90° or 180° using six shutter samples per frame, keeping samples inside each cut. Export pack renders one plan at 9:16, 16:9, 4:5 and 1:1 and delivers a single ZIP using fflate. Preserve the selected source and restore the editor after cancelling.

## Random mix

In Export video add Random mix alongside Current shot and All 6 shots in order. Let the user enter 1–120 whole seconds and choose Fast, Medium or Slow cuts targeting approximately 1.25, 2.5 or 4 seconds per move. Use the active bank. Shuffle all angles without replacement and prevent adjacent repeats across refills. Pick moving sections of shots, respecting per-shot speed. Limit cuts to the available movement, avoid tiny final fragments and sum the frame counts to exactly 30 times the requested number of seconds. Use continuous source video time throughout. Show the ordered list and durations. Shuffle again changes the plan. Resolution changes and pressing Save MP4 preserve the displayed order. Confirm exported frame counts with a decoder.

## Export pipeline

Offer 16:9, 9:16, 4:5, 1:1 and 4:3. Use 720, 1080 or 2160 pixels for the short side, preserving aspect ratio and rounding to even dimensions. For example, 4K landscape is 3840 × 2160 and vertical is 2160 × 3840.

- PNG — capture the current playhead at a 2160-pixel short side. Exclude all controls.
- MP4 — use Mediabunny Output, Mp4OutputFormat, BufferTarget and CanvasSource with WebCodecs AVC/H.264. Offer 24, 30 and 60 fps. Use 12 Mbps for 720p/1080p and 42 Mbps for 4K, multiplied by 1.5 at 60 fps. Support optional stereo AAC.
- Render frame by frame independently of preview speed. For local frame i from 0 to N−1, evaluate the pose at i/N. Seek the source to (global frame index / fps) modulo its duration. Wait for the decoded frame, update the texture, draw, then submit the canvas with timestamp i/fps and duration 1/fps. Skip unnecessary seeks and handle decoding failures without hanging.
- Show progress and Cancel. Prevent conflicting edits during export. Restore preview size and playhead on success, cancellation or error. If 4K is unsupported, suggest a lower resolution. Never silently downgrade.
- Download the completed file locally with the shot name in the filename.

## Acceptance checks

Run these checks before handing over the app. Report actual results and any checks that could not run.

1. Open the built HTML offline in Chrome. Confirm the full tablet renders, all corners are intact, edge details stay attached and no network requests are required.
2. Load an image with text and a grid. Verify correct orientation, colour, cropping and corner masking in all three fit modes and both device orientations.
3. Import a short moving clip. Scrub, play and export a longer shot. Verify the source moves, loops and stays synchronised. Check several decoded frames of the exported file.
4. Try all six presets, edit each endpoint and reset one shot. Confirm other edits survive. Save setup, reload and verify settings restore.
5. Export a four-second 1080p Orbit. Verify 1920 × 1080, H.264, 120 frames, 30 fps and no audio. Test a one-second 4K export on supported hardware.
6. Test a vertical export, a PNG at a mid-shot pose and cancellation during rendering. Confirm preview and subsequent exports still work.
7. Pick a corner of the screen in Depth mode and scrub an orbit. Check that the focal band follows it. Switch to Spot on a straight-on shot and isolate one detail. Compare the four halation tones, bypass and reset. Verify the saved focus point after reload, then inspect PNG and MP4 exports for matching effects and no focus ring.
8. Hand over the offline HTML, source folder, README, one example MP4 and a short verification summary.

Keep the first release focused on this workflow. Offline path tracing can wait.

## Pixels bank

On iPhone, offer Pixel dive, Pixel reveal, Scan, Rake, Orbit and Drift. Interpolate zoom multiplicatively up to 8000% and move the camera near plane with distance. Use a full-device picker to anchor all six moves to a point on the glass. Save that point per bank. Keep depth focus independently selectable.

Use a procedural diamond OLED approximation attached to the panel coordinates, with separate red and blue sites and twice as many green sites. Sample media at display cell centres and fade in the pattern according to projected pixel size. Apply diffusion before glass, depth of field and halation. Provide intensity and diffusion sliders in Lens effects. Load home-clean.png as the default portrait Home Screen on the Hero shot. It is an iPhone 17 Pro iOS 26.5 simulator capture at 1206 × 2622 with the hardware mask excluded. Keep imported media independent of the demo.

## Rear calibration

Use the [iPhone 18 Pro drawing](https://developer.apple.com/download/files/accessories/dimensional-drawings/iphone-18-pro.pdf) and [13-inch iPad Pro M5 drawing](https://developer.apple.com/download/files/accessories/dimensional-drawings/ipad-pro-13-inch-m5.pdf) for geometry. Read the camera centres in millimetres from the top left in rear portrait view. Keep these coordinates, the platform and cover heights, and the lens and sensor diameters together in rear.js. Use the same positions for the Optics focus target. Render the three iPhone rings and single iPad ring using camera-stack.js. Keep the iPad LiDAR below the camera. The iPad glass rise above the platform, the shoulder transitions, finishes and internal lens reflections are estimates.

## Teasers

Append Glimpse and Hardware after Stills so existing saved bank IDs stay stable. Each contains six tight moves with continuous motion at the cuts, blur enabled and zero halation by default. Track focus at the composition anchor until the user picks another point. Glimpse shares a selectable screen target across shots. Hardware uses physical camera and frame coordinates for each device. Keep the preview, thumbnails and video export on the same path.

Under Lighting, synchronise a hex field with the solid backdrop, preset swatches and native colour picker. Accept RGB or RRGGBB, with or without #. Preserve the last valid colour on invalid input. Save the colour with each bank.
