const fs = require("fs");
const mark = "data:image/svg+xml;base64," + fs.readFileSync("frame.svg", "base64");
const js = require("esbuild").buildSync({
  entryPoints: ["studio.js"],
  bundle: true,
  loader: { ".png": "dataurl" },
  minify: true,
  write: false,
  target: "es2022",
}).outputFiles[0].text;
fs.writeFileSync(
  "iPad Studio.html",
  fs
    .readFileSync("ui.html", "utf8")
    .replaceAll("frame.svg", mark)
    .replace("/* studio.css */", fs.readFileSync("studio.css", "utf8")) +
    "<script>" +
    js.replaceAll(/<\/script/gi, "<\\/script") +
    "</script>",
);

fs.copyFileSync("iPad Studio.html", "Device Studio.html");
