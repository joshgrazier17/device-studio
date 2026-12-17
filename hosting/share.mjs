const name = "__Host-studio";
const encoder = new TextEncoder();
export async function matches(value, digest) {
  if (!/^[a-f0-9]{64}$/.test(digest) || !/^[A-Za-z0-9_-]{43}$/.test(value))
    return false;
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(value)),
  );
  const hash = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return hash === digest;
}
export function sessionKey(request) {
  return (
    request.headers
      .get("Cookie")
      ?.split(/;\s*/)
      .find((pair) => pair.startsWith(name + "="))
      ?.slice(name.length + 1) ?? ""
  );
}
export async function openLink(request, digest) {
  if (request.method === "POST") {
    const value = request.headers.get("X-Studio-Key") ?? "";
    if (
      request.headers.get("Origin") !== new URL(request.url).origin ||
      !(await matches(value, digest))
    )
      return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        "Set-Cookie":
          name +
          "=" +
          value +
          "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000",
      },
    });
  }
  if (request.method !== "GET") return new Response(null, { status: 405 });
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Device Studio</title>
<meta name="color-scheme" content="light dark">
<script>
try {
  const saved = localStorage.getItem("frame.appearance");
  if (saved === "light" || saved === "dark") document.documentElement.style.colorScheme = saved;
} catch {}
</script>
<style>body{display:grid;place-items:center;height:100dvh;margin:0;background:light-dark(#fafaf9,#131415);font:15px system-ui;color:light-dark(#1a1a19,#f2f2f1)}main{text-align:center}h1{font-size:20px;letter-spacing:-.7px}p{color:light-dark(#696965,#aaabad)}</style>
<main><h1>Device Studio</h1><p>Opening your studio…</p></main>
<script type="module">
const key=location.hash.slice(1);
history.replaceState(null,"","/open");
try {
 const response=await fetch("/open",{method:"POST",headers:{"X-Studio-Key":key}});
 if(response.ok)location.replace("/");
 else document.querySelector("p").textContent="This link is missing or expired. Ask for a new link.";
} catch { document.querySelector("p").textContent="Couldn’t connect. Please open the original link again." }
</script></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      },
    },
  );
}
