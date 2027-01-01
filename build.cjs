const fs = require("fs");
const { randomUUID } = require("node:crypto");
const mark =
  "data:image/svg+xml;base64," + fs.readFileSync("frame.svg", "base64");
const js = require("esbuild").buildSync({
  entryPoints: ["studio.js"],
  bundle: true,
  loader: { ".png": "dataurl", ".webp": "dataurl" },
  minify: true,
  write: false,
  target: "es2022",
}).outputFiles[0].text;
const html =
  fs
    .readFileSync("ui.html", "utf8")
    .replaceAll("frame.svg", mark)
    .replace("/* studio.css */", fs.readFileSync("studio.css", "utf8")) +
  "<script>" +
  js.replaceAll(/<\/script/gi, "<\\/script") +
  "</script>";

// The Mac launcher and local MCP share the same build. Never expose a partial
// document to another process, and leave identical exports untouched.
for (const file of ["iPad Studio.html", "Device Studio.html"]) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === html) continue;
  const temp = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temp, html, { flag: "wx" });
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
