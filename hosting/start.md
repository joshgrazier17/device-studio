# Device Studio for Mac

Move the extracted Device Studio folder somewhere permanent. Open Device Studio.html in Google Chrome. No account is needed. For multiple recordings select Export video → Include → Clip timeline.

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

## Updating

Replace the files in the same folder with the next release, repeat the npm ci command and restart your chat client.
