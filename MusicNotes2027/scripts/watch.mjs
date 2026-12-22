import { watch } from "node:fs";
import { execFileSync } from "node:child_process";

let timer;
function build() {
  try {
    execFileSync(process.execPath, ["scripts/build.mjs"], { stdio: "inherit" });
    console.log("Updated desktop, web, Android and iOS editors.");
  } catch {
    console.error("Build failed. Waiting for the next edit.");
  }
}
build();
watch("src", () => {
  clearTimeout(timer);
  timer = setTimeout(build, 200);
});
