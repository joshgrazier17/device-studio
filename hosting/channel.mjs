export const kit = "Device-Studio-Team.zip";
export const manifest = "mcp-version.json";

// Separate from the browser session key. Link rotation also ends update access.
export async function updateToken(hash) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error("Invalid share configuration");
  const data = new TextEncoder().encode("device-studio/mcp/v1:" + hash);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
