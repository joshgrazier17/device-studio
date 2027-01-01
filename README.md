# Frame Device Studio

Open Device Studio.html in desktop Chrome. Everything runs locally. No account, server or network is needed for editing or exporting.

Use the sun, monitor or moon in the header to choose Light, System or Dark. Frame follows your system by default and remembers overrides in this browser. Appearance only changes the editor. Use Lighting to set the backdrop in your export.

## Place a device in a scene

Select **Studio** for the original shot library and backdrops. Select **Dawn Desk** for an overhead shot on oak. Choose the iPhone, Galaxy, Duo or iPad in the header. Choosing Duo or Galaxy in Studio takes you to the desk automatically.

1. Add your screenshot or screen recording. Choose Fill, Fit or Stretch. Toggle the keyboard and pen separately.
2. Pick a shot and press Play. The camera looks straight down. Drag to pan or scroll to zoom. Adjust the Start and End positions for a custom move.
3. For Duo, leave **Portrait** selected to keep the hinge vertical. **Open** locks the camera in place. **Follow fold** keeps the phone centred as it opens. **Close** reverses the action. Use **Cover**, **Unfolded** or **Set angle** for a stationary device. The hinge slider goes from closed at 0° to flat at 180°.
4. Under Screen, choose **Add cover image** for a separate outside still. Removing it restores the shared source. For a precise fit, use 466 × 678 for the cover and 951 × 669 for the inside, or multiples of those sizes.
5. Use **Save PNG** at the playhead or **Export video** for an MP4. To recreate the 2.4-second opening, set 3 seconds and 1.25× speed at 30 fps. **Save setup** remembers the scene, props, hinge angle and device framing on this browser. Re-add media after reopening.

The [scene catalogue](scenes/catalog.mjs) holds device dimensions, supported combinations, shot names and initial layouts. See [the scene notes](scenes/README.md) for the rendering and test workflow.

## Open on a Mac

With Node, Chrome and dependencies installed, run `npm run install:mac` once in this checkout. Open **Device Studio** from Spotlight or your personal Applications folder. It checks the build and opens the local editor in a dedicated Chrome window. The launcher points to this folder, so keep it in place. Existing windows keep their current timeline. Finish your work before reopening to see a new build.

See [the shared skill and local MCP](mcp/README.md#shared-workflow) to render from any project in Codex or Claude Code.

## Cut a video

Drop one or more videos onto the artboard. Use **+** to append more. Click or drag across the filmstrip to scrub and use the arrow keys to step one frame. Click the scissors or press **S** to split. Backspace removes the selected piece and **⌘Z** undoes an edit. Drag either end of the selected clip inward to trim or use the chevrons to reorder clips.

Select a clip and choose a shot in the library to change its angle. Export video defaults to the edited timeline. **Shot only** loops the selected source with the usual duration and speed controls. Click **Timeline** to resume editing. Cuts are local to the open page.

## Make a post

Choose X posts → Straight on for a subtle repeating float. Drift changes the distance travelled. Pan speed and duration set the loop time. Choose 1:1 for square output or keep the current ratio. The camera loops independently of the uploaded video.

Stills holds the camera and lighting fixed. Choose a crop and save a PNG or export a video to keep the screen recording moving.

## Make a launch film

1. Pick a device and add a screenshot or video by dropping, pasting or browsing. The Launch bank shows the front when you import media so you can check the crop.
2. Choose Launch and set a two-second base duration. Turn on Play bank to review all six shots. Use Camera to change each move. Swipe across the preview to rotate the selected endpoint.
3. Open Export video and select All 6 shots in order. Try 1080p, 60 fps, Film motion blur and Pulse. Play the edit in the export window. Motion blur appears on export only.
4. Select Export pack to render the same cuts for vertical, landscape, square and 4:5 posts. Inspect each framing after exporting. The pack preserves the device orientation. It adjusts framing for the canvas, without recropping the source texture.
5. To experiment, choose Random mix. Set length and pace, swap shots in the list and use arrows to reorder them. Shuffle replaces the mix. The custom order is temporary for this export session.

## Notes

Save setup stores device and bank settings locally. Keep your original files. Imported footage is muted, and optional imported music loops to the end. Audio export requires AAC encoding support. Large packs and motion blur use extra memory and processing time. For a quick test use 720p without motion blur. If a browser cannot encode a selected resolution, try a lower one. The 3D assets and material colours are approximations.

## Build

Install Node.js, then run npm ci and npm run build. The build produces Device Studio.html plus an identical iPad Studio.html for older links. Run `npm test` to check cut timing, looping compositions, iPad geometry and scene framing.

## Teasers and backdrops

Glimpse moves across small areas of the screen. Use Pick zoom target to centre the six shots on one detail. Hardware uses the camera glass, rim, display corner, buttons, flash and camera shoulder. Both banks start with blur enabled and halation at zero. Set the duration to 1s and export all six shots for a quick teaser.

The 13-inch iPad Pro uses a contoured metal frame, recessed controls, speaker openings and a USB-C port. Use **Pick focus point** to focus on the screen or a physical edge. Set **Glare** to zero to remove reflections from the display.

In Lighting, enter a six-digit hex colour with or without #. Three-digit shorthand applies on Enter or when leaving the field. A valid entry selects Solid colour and is stored with the current bank by Save setup.

## Chat control

[Device Studio MCP](mcp/README.md) renders local PNGs and MP4s from chat in Codex or Claude Desktop.

## Private Cloudflare release

Connect the existing device-studio Worker to this repo in Workers Builds. Set production to main, disable non-production builds, and use `npx wrangler deploy`. Wrangler runs `npm run build:cloudflare` before deployment. Use Node 22 or later.

The /open link carries a random 32-byte base64url key after the #. Keep the full link private. Only its SHA-256 hex digest is stored in SHARE_HASH. To rotate, generate a new key, update the digest and deploy. Old links and sessions stop working. Browser access lasts 30 days per visit to the original link. Downloaded kits continue working independently.

To switch to named team members, protect the production hostname with Cloudflare Access. Configure the Worker secrets ACCESS_ISSUER (https://TEAM.cloudflareaccess.com without a trailing slash) and ACCESS_AUD (the Access application audience tag). Configuring either Access setting disables share links. Preview URLs are disabled.

The web editor and Download local MCP kit link are released together. Reload the editor for updates. Install the auto-updating kit once using Start here.md. Existing users can keep their configured path. The team launcher checks the private release manifest on startup and verifies the ZIP digest before staging the server and renderer in .releases. Dependency changes run npm ci with install scripts disabled. Slow updates apply on the next start. The source checkout runs directly without checking for team updates.

Keep the ZIP and SHARE_HASH private. The kit contains a download credential derived from SHARE_HASH. Rotating the link or enabling Cloudflare Access disables those update credentials. After rotation, reinstall from the new link. Changes to the launcher itself require a new kit. Local recordings and exports stay outside the deployment directory.
