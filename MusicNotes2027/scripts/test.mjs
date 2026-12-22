import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
execFileSync(process.execPath, ["scripts/build.mjs", "--check"], {
  stdio: "inherit",
});
const browser = await chromium.launch({
  channel: process.env.MUSICNOTES_BROWSER || "msedge",
});
try {
  for (const [mode, file, width, height] of [
    ["tauri", "dist/index.html", 1150, 800],
    ["web", "MusicNotes2027-v10.html", 768, 900],
    ["ios", "MusicNotes2027-iOS/MusicNotes/index.html", 390, 844],
    [
      "android",
      "MusicNotes2027-Android/app/src/main/assets/index.html",
      360,
      640,
    ],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((mode) => {
      window.outputs = {};
      const save = (name, base64) => (window.outputs[name] = atob(base64));
      if (mode === "ios")
        window.webkit = {
          messageHandlers: {
            saveScore: {
              postMessage: ({ name, base64 }) => save(name, base64),
            },
          },
        };
      if (mode === "android") window.AndroidSave = { save };
      if (mode === "tauri")
        window.__TAURI__ = {
          dialog: { save: async ({ defaultPath }) => defaultPath },
          fs: {
            writeFile: async (name, bytes) =>
              (window.outputs[name] = new TextDecoder().decode(bytes)),
          },
        };
    }, mode);
    await page.goto(pathToFileURL(file).href);
    assert.deepEqual(errors, []);
    assert.ok(await page.locator("#score svg").count());
    await page.locator(".pitch").first().click({ timeout: 4000 });
    assert.equal(await page.evaluate(() => S().notes.length), 1);
    for (const [fn, name] of [
      ["exportMidi", "score.mid"],
      ["exportXML", "score.musicxml"],
    ]) {
      const download =
        mode === "web"
          ? page.waitForEvent("download", { timeout: 4000 })
          : null;
      await page.evaluate((fn) => window[fn](), fn);
      let content;
      if (download) {
        const result = await download;
        assert.equal(result.suggestedFilename(), name);
        content = readFileSync(await result.path(), "utf8");
      } else {
        await page.waitForFunction((name) => !!window.outputs[name], name, {
          timeout: 4000,
        });
        content = await page.evaluate((name) => window.outputs[name], name);
      }
      if (fn === "exportMidi")
        assert.ok(content.startsWith("MThd") && content.includes("MTrk"));
      else
        assert.ok(
          await page.evaluate(
            (xml) =>
              !!new DOMParser()
                .parseFromString(xml, "application/xml")
                .querySelector("score-partwise note pitch"),
            content,
          ),
        );
    }
    assert.deepEqual(errors, []);
    console.log(mode, "staff, note entry, MIDI and MusicXML passed");
    await page.close();
  }
} finally {
  await browser.close();
}
