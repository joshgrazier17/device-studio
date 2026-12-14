const fs = require("fs");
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
    .replace("/* studio.css */", fs.readFileSync("studio.css", "utf8")) +
    "<script>" +
    js.replaceAll(/<\/script/gi, "<\\/script") +
    "</script>",
);

fs.copyFileSync("iPad Studio.html", "Device Studio.html");
