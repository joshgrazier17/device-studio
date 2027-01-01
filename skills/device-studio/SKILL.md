---
name: device-studio
description: Use Device Studio (Frame) for iPhone, iPad, Galaxy and folding Duo mockups, overhead desk scenes, social clips, stills and cropped product teasers from local screenshots or screen recordings. Use for “our usual X mockup”, “put this video on a phone”, and requests to improve Device Studio itself. Skip unrelated UI implementation and general video editing.
---

# Device Studio

Use the connected `device_studio` MCP. Work locally and return the finished file. The editor does not need to be open.

## Choose the setup

- Use the user's request first, then the nearest `device-studio.json` in the active project, then the defaults below. Pass the absolute `projectDir` even if media is in Downloads. Look up the file from there up to the Git root. Leave configured fields alone unless the request changes them. Never copy project-specific styling to another project.
- Run `list_presets` for the target scene and device. Use current bank, shot and finish names and the live tool schemas. If a recipe has changed, choose its current equivalent and check the result.
- Use absolute local paths for PNG, JPEG, WebP, MP4, MOV or WebM. Inspect the source dimensions and duration first. Match the screen orientation to the recording and the output ratio to the requested format. Prefer Fill if nothing important gets cropped, otherwise Fit. Use the demo only if intended.
- If the tools are missing, check the local `device_studio` connection. A cloud agent needs access to the renderer and files. Do not upload private media to work around missing access.

## Starting points

- **Overhead desk** — use `scene: "desk"`, `bank: "Overhead"` and `phone`, `ipad`, `galaxy` or `duo`. Use `keyboard` and `pen` for separate prop choices. For a clean oak surface, turn both off. Choose `scene: "studio"` for the original preset libraries on phone and iPad.
- **Duo** — use Portrait for a vertical hinge. Choose Open for a fixed overhead opening or Follow fold to keep the device centred. Other shots include Close, Cover, Unfolded and Set angle (0–180°). Pass an optional absolute PNG, JPEG or WebP path in `cover`. Otherwise the same image or video appears outside and inside. Check both crops and the moving hinge. Use the 466 × 678 and 951 × 669 screen proportions for separate inputs.
- **Usual X / Twitter post** — silver iPhone (`phone`, `Silver`), Portrait, `X posts` → `Straight on`, 4:5, #F5F5F3, zero blur and halation. Keep the whole phone visible and the subtle float. Use 9:16 for full-screen vertical or Reels.
- **Still** — `render_image` with `Stills` → `Full frame` or a matching crop. Use `render_video` with Stills for a moving screen in a fixed device.
- **Glass** — Set `glare: 0` for a reflection-free screen. This matches the editor’s Glare setting (0–55%). Leave it out to keep the bank’s lighting.
- **Teaser** — `Glimpse` for close screen details or `Hardware` for lenses and edges. Start with blur 85 and halation 0. For a quick montage use `scope: "mix"`, total whole `seconds` and `pace: "2.5"`. Keep a few details legible. Omit global shot and speed on a mix.

## Export and verify

- Use `render_video` with `sound: "off"`, `quality: "1080"` and source-compatible fps ("24", "30" or "60"). Add no end card or extra text unless requested.
- Preserve the recording's duration unless a cut or loop is requested. Use one entry in `clips` for a fractional duration, or several for ordered edits. Give each clip `media`, `start`, `seconds` and its `shot` from the selected bank. Omit top-level media, scope, seconds, speed and shot with clips. The timeline rounds to 1/30 s. For an untrimmed constant-rate recording exported at the same fps, compare frame counts. If rounding adds a final frame, trim the excess to a new MP4 with FFmpeg stream copy and verify the duration. For a short loop from a still use single-shot mode with whole seconds.
- Inspect the PNG or sample the opening, middle, cuts and final frame. Check screen fit, device framing, aspect ratio, duration and audio. Preserve originals, use a descriptive filename and return a direct link to the verified file. Never post it unless asked.

## Change Device Studio itself

When the user asks to improve the tool, resolve the real path of this skill folder. The source checkout is two directories above it. Confirm it contains `studio.js` and `mcp/server.mjs` before editing. Keep changes in that checkout. For new render options, update the editor, MCP tools and this shared workflow together where relevant. Check the build, the affected recipes and `npm run test:mcp`. Run `npm run test:scenes` for scene changes. Leave commits, pushes and releases to explicit requests.
