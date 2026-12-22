import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const ios = "MusicNotes2027-iOS/MusicNotes";
const icon = "Assets.xcassets/AppIcon.appiconset/Icon.png";
const html = read("src/index.html");
const files = ["editor.css", "export.js", "editor.js", "library.js"];
mkdirSync("dist", { recursive: true });
let standalone = html;
for (const name of files) {
  const source = read("src/" + name);
  const css = name.endsWith(".css");
  if (!css) new Script(source, { filename: name });
  const tag = css
    ? '<link rel="stylesheet" href="editor.css" />'
    : `<script src="${name}"></script>`;
  if (!html.includes(tag)) throw new Error("Missing asset: " + name);
  standalone = standalone.replace(tag, () =>
    css ? `<style>${source}</style>` : `<script>${source}</script>`,
  );
  writeFileSync("dist/" + name, source);
}
writeFileSync("dist/index.html", html);
copyFileSync(ios + "/" + icon, "dist/Icon.png");
const outputs = new Map([
  [
    ios + "/index.html",
    standalone.replace('href="Icon.png"', 'href="' + icon + '"'),
  ],
  [
    "MusicNotes2027-Android/app/src/main/assets/index.html",
    standalone.replace(/ *<link rel="apple-touch-icon".*\n/, ""),
  ],
  [
    "MusicNotes2027-v10.html",
    standalone.replace('href="Icon.png"', 'href="' + ios + "/" + icon + '"'),
  ],
]);
for (const [path, content] of outputs) {
  if (process.argv.includes("--check")) {
    if (read(path) !== content)
      throw new Error("Run npm run build to refresh " + path);
  } else if (read(path) !== content) writeFileSync(path, content);
}
