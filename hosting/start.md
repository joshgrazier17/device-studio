# Device Studio for Mac

Move the extracted Device Studio folder somewhere permanent. Open Device Studio.html in Google Chrome. No account is needed. Drop videos onto the artboard. Click the timeline below it and press S to split, then Backspace to delete the selected piece. Export video saves the timeline by default.

## Optional chat tools

Install Node.js 22 or later and Google Chrome. In Terminal, open this folder and run

```sh
npm ci --ignore-scripts --no-audit --no-fund
```

For Codex, run

```sh
codex mcp add device_studio -- "$(command -v node)" "$PWD/mcp/server.mjs"
```

For Claude Code, run

```sh
claude mcp add --scope user device_studio -- "$(command -v node)" "$PWD/mcp/server.mjs"
```

For Claude Desktop, run this to print the entry for Settings → Developer → Edit Config. Merge the device_studio entry into the existing mcpServers object, preserving any other entries.

```sh
node -e 'console.log(JSON.stringify({mcpServers:{device_studio:{command:process.execPath,args:[process.cwd()+"/mcp/server.mjs"]}}},null,2))'
```

Restart the client. Try “Use Device Studio to list iPad presets, then create a silent 5-second iPad mockup with the demo screen.”

The renderer reads local media and saves to ~/Movies/Device Studio. Only connect trusted clients. The MCP runs locally. Anything you attach directly to a chat is subject to that chat provider's data handling.

## Automatic MCP updates

Already using the original kit? Quit your chat app, replace the kit in the same location and run the npm ci command above once. Keep your existing chat settings.

Each time the MCP starts, it checks Device Studio for a new server and renderer. Restart your chat app to pick up changes. A slow update can finish in the background and take effect at the following restart. Offline or failed checks keep using the local version. Your media stays on your Mac during updates.

Keep the folder private. It contains access to future releases. If the private link is replaced, install the kit from the new link to resume updates. The standalone HTML file stays as downloaded. Open the shared web editor for the latest browser version.
