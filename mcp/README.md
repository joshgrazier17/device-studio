# Device Studio MCP

Ask your assistant to use `device_studio` and attach a screenshot or recording, or give its absolute local path.

- “Use Device Studio to put this recording on a silver iPhone. Make a 5-second Straight on loop from X posts, 4:5, with a #F5F5F3 backdrop.”
- “Make a 12-second random Glimpse teaser with blur at 85, no halation, 1080p and 30 fps.”
- “Show me the available iPad shots, then make a square PNG using Stills and Top crop.”

Each request starts an isolated offline Chrome page using the built Device Studio.html. Your open editor and saved setup stay separate. Files get unique names in `~/Movies/Device Studio`. Set the server environment variable `DEVICE_STUDIO_OUTPUT` to change that directory. The MCP returns local paths. No server port or API key is required.

## Shared workflow

Register the MCP once per user as described below. From the source checkout, link the same skill to Codex and Claude Code. Skip links that already exist.

```sh
mkdir -p "$HOME/.agents/skills" "$HOME/.claude/skills"
ln -s "$PWD/skills/device-studio" "$HOME/.agents/skills/device-studio"
ln -s "$PWD/skills/device-studio" "$HOME/.claude/skills/device-studio"
```

Ask for “our usual X mockup” with a recording, or use `$device-studio` in Codex and `/device-studio` in Claude Code. Both read [one skill](../skills/device-studio/SKILL.md). The skill checks the current preset catalog before rendering. Put project-specific choices in `device-studio.json`.

The source checkout checks the editor build on each request. The local server reloads changes to `mcp/tools.mjs`, `mcp/project.mjs` and `mcp/render.mjs` between calls. In-flight exports keep their handlers. Reconnect after changing the launcher, installing dependencies, or if a client still shows an older tool list. Start a fresh conversation if an older one has cached skill instructions. The downloaded team kit follows published releases independently.

## Install on another Mac

Install Node.js 22+ and Google Chrome. From the extracted studio source directory run

```sh
npm ci
npm run build
npm run test:mcp
codex mcp add device_studio -- "$(command -v node)" "$PWD/mcp/server.mjs"
```

For Claude Desktop or another stdio client, merge this entry into the client's MCP configuration, substituting both absolute paths.

```json
{
  "mcpServers": {
    "device_studio": {
      "command": "/opt/homebrew/bin/node",
      "args": ["/absolute/path/to/studio/mcp/server.mjs"]
    }
  }
}
```

Restart the client if tools are missing. Keep the studio folder in place. Run `npm run build` after changing the editor source. Remove the Codex registration with `codex mcp remove device_studio`.

## Tools

- `list_presets` lists scenes, banks, shot names and finishes for the selected scene and device.
- `render_image` saves a PNG at a chosen shot position from 0 to 1. The default is halfway.
- `render_video` saves an MP4. With `scope: one`, seconds is the base duration divided by speed for playback. With `all` it applies to each of six shots. With `mix` it sets the total runtime. Use 720p for quick drafts. Long or 4K jobs may need a longer client timeout. The server waits up to 15 minutes for a download.

The Studio default bank is X posts. The desk uses Overhead. Omit media for a demo screen. Use PNG, JPEG, WebP or a Chrome-compatible local MP4, MOV or WebM. Input audio is omitted. Choose score for generated music. Only connect trusted clients as the server can read local media and create files.

## Render on the desk

Call `list_presets` with `scene: "desk"` and one of `phone`, `ipad`, `galaxy` or `duo`. Duo and Galaxy select the desk automatically. Use `scene: "studio"` with iPhone or iPad for the original libraries. A minimal `render_video` request for an opening with separate screens follows.

```json
{
  "projectDir": "/absolute/project",
  "scene": "desk",
  "device": "duo",
  "bank": "Overhead",
  "shot": "Open",
  "media": "/absolute/project/inside.mp4",
  "cover": "/absolute/project/cover.png",
  "keyboard": true,
  "pen": false,
  "ratio": "16:9",
  "orientation": "Portrait",
  "seconds": 3,
  "fps": "30",
  "sound": "off"
}
```

Use `angle` with `Set angle` for an integer from 0° (closed) to 180° (flat). With no shot specified, an explicit angle selects this shot. The optional cover is a PNG, JPEG or WebP. Both displays use `media` when you omit it. The shot stays overhead throughout. The `background` field applies only to Studio.

To use a managed Chromium installation, set `DEVICE_STUDIO_CHROME` to the executable path on the renderer. The offline browser intercepts the exact local editor URL in memory. It starts no HTTP server. This mode allows up to one hour for software rendering. Set the client timeout accordingly. Standard installations keep desktop Chrome and the local file URL.

## Project styles

Optionally place a device-studio.json at the root of any project or inside a subfolder. For example

```json
{
  "device": "phone",
  "finish": "Silver",
  "bank": "X posts",
  "shot": "Straight on",
  "ratio": "4:5",
  "background": "#F5F5F3",
  "halation": 0
}
```

The nearest file wins. The server starts at the explicit projectDir, otherwise at the source media folder, otherwise at its working directory. It stops at the Git root. Pass an absolute projectDir when the recording lives outside the project or your client launches elsewhere. Each call reads the settings again and returns the config path when used.

Supported keys include the example fields plus scene, keyboard, pen, angle, orientation, blur, glare and fit. For stills and video, `glare` controls screen reflections from 0 to 55 percent. Use `0` for a clear screen or leave it out to keep the bank setting.

Explicit request settings override defaults. Changing scenes clears the previous bank and shot. Changing banks clears the default shot, changing devices clears the default finish, and multi-shot exports ignore the default shot. A project file cannot set input or output paths, including a cover image.

For Claude Code, run this from the studio checkout to register for your user account.

```sh
claude mcp add --scope user device_studio -- "$(command -v node)" "$PWD/mcp/server.mjs"
```

## Multi-video timeline

Drop recordings onto the artboard or click **+** below it. Click the filmstrip to position the playhead. Cut with the scissors or **S**, then delete unwanted pieces with Backspace. Choose a shot from the library to change the selected clip’s angle. The timeline is kept in the current page session. Save setup excludes local recordings.

In render_video pass an ordered clips array instead of a single media path. Each clip uses an absolute video path, optional start time, required length in seconds and optional shot name. Each shot spans its clip. The export is silent by default and the duration comes from the clips, rounded to the nearest 1/30 second each.

```json
{
  "device": "ipad",
  "ratio": "9:16",
  "bank": "Classic",
  "background": "#181310",
  "clips": [
    {"media": "/path/heart.mp4", "start": 0.2, "seconds": 3, "shot": "Orbit"},
    {"media": "/path/brain.mp4", "start": 1, "seconds": 2.5, "shot": "Slide"}
  ]
}
```
