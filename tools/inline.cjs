#!/usr/bin/env node
"use strict";
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const scripts = [];
const html = read("index.html")
  .replace('<link rel="stylesheet" href="src/style.css">', () => "<style>\n" + read("src/style.css") + "</style>")
  .replace(/<script defer src="(src\/\w+\.js)"><\/script>/g, (_, file) => {
    scripts.push("<script>\n" + read(file).replace(/<\/script/gi, "<\\/script") + "\n</script>");
    return "";
  })
  .replace("</body>", () => scripts.join("\n") + "\n<!--\n" + read("LICENSE").replaceAll("--", "—") + "\n-->\n</body>");
if (scripts.length !== 5 || html.includes('="src/')) throw Error("Some references are still external.");
const output = process.argv[2] || "weekwheel.html";
if (path.extname(output).toLowerCase() !== ".html") throw Error("Specify a new .html file.");
fs.writeFileSync(output, html, {flag: "wx"});
console.log("Wrote", output, Buffer.byteLength(html), "bytes");
