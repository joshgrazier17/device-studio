import { kit, manifest, updateToken } from "./channel.mjs";
import { matches, openLink, sessionKey } from "./share.mjs";
import { createRemoteJWKSet, jwtVerify } from "jose";

let keys, issuer;
const denied = () =>
  new Response("Private Device Studio", {
    status: 403,
    headers: { "Cache-Control": "no-store" },
  });
async function serve(request, env) {
  if (
    new URL(request.url).pathname === "/open" &&
    !env.ACCESS_AUD &&
    !env.ACCESS_ISSUER &&
    env.SHARE_HASH
  )
    return openLink(request, env.SHARE_HASH);
  if (env.ACCESS_AUD || env.ACCESS_ISSUER) {
    const token = request.headers.get("Cf-Access-Jwt-Assertion");
    if (
      !token ||
      !env.ACCESS_AUD ||
      !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER)
    )
      return denied();
    if (issuer !== env.ACCESS_ISSUER) {
      issuer = env.ACCESS_ISSUER;
      keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer));
    }
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer,
        audience: env.ACCESS_AUD,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "email"],
      });
      if (!payload.email) return denied();
    } catch {
      return denied();
    }
  } else if (!(await matches(sessionKey(request), env.SHARE_HASH))) {
    const path = new URL(request.url).pathname;
    if (
      !["/" + kit, "/" + manifest].includes(path) ||
      !env.SHARE_HASH ||
      request.headers.get("Authorization") !==
        "Bearer " + (await updateToken(env.SHARE_HASH))
    )
      return denied();
  }
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405 });
  return env.ASSETS.fetch(request);
}
export default {
  async fetch(request, env) {
    const asset = await serve(request, env);
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Frame-Options", "DENY");
    return response;
  },
};
