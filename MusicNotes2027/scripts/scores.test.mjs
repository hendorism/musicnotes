import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
const b = await chromium.launch({
  channel: process.env.MUSICNOTES_BROWSER || "msedge",
});
try {
  for (const mobile of [true, false]) {
    const p = await b.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1150, height: 800 },
      ...(mobile
        ? {
            userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile",
            hasTouch: true,
          }
        : {}),
    });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e);
    });
    await p.addInitScript(() => {
      window.files = {};
      window.saves = 0;
      window.__TAURI__ = {
        dialog: {
          save: async ({ defaultPath }) => {
            saves++;
            return "/Music/" + defaultPath;
          },
          open: async () => "/Music/Untitled.musicnotes",
        },
        fs: {
          writeFile: async (path, data) => (files[path] = data),
          readFile: async (path) => files[path],
        },
      };
    });
    await p.goto(pathToFileURL("dist/index.html").href);
    await p.waitForTimeout(200);
    await p.screenshot({ path: tmpdir() + "/mn-" + mobile + ".png" });
    await p.evaluate(() => {
      enter(28);
      bar();
      add();
      enter(30);
      synth.tempo = 93;
      update();
    });
    const click = (s) => p.locator(s).first().click();
    if (mobile) {
      await click("#saveScore");
      await p.fill("#sheet input", "Evening song");
      await click("#sheet .primary");
      await p.waitForSelector("#sheet", { state: "hidden" });
      await p.reload();
      await click("#scores");
      await p.waitForSelector(".record");
      await p.screenshot({ path: tmpdir() + "/mn-lib.png" });
      const rect = await p.locator(".record").boundingBox();
      await p.mouse.move(rect.x + 50, rect.y + 20);
      await p.mouse.down();
      await p.waitForTimeout(630);
      await p.mouse.up();
      assert.equal(await p.textContent("#selectedCount"), "1 selected");
      await click("#cancelSelect");
      await click(".recordMenu");
      await click("#sheet .primary");
      await p.fill("#sheet input[type=text]", "Concert");
      await click('[data-ext="wav"]');
      await p.screenshot({ path: tmpdir() + "/mn-export.png" });
      await click("#sheet .primary");
      await p.waitForSelector("#sheet", { state: "hidden" });
      assert.ok(
        await p.evaluate(() => {
          let a = files["/Music/Concert.wav"];
          return (
            new TextDecoder().decode(a.slice(0, 4)) === "RIFF" &&
            a.slice(44).some((v) => v !== 0)
          );
        }),
      );
      await click("#library .pathPref");
      assert.ok(
        (await p.textContent(".record")).includes("/Music/Concert.wav"),
      );
      await click(".record");
      assert.deepEqual(
        await p.evaluate(() => [
          staffs.length,
          events.length,
          synth.tempo,
          S().notes.length,
        ]),
        [2, 1, 93, 1],
      );
      await click("#saveScore");
      await p.waitForTimeout(100);
      await click("#scores");
      await p.waitForSelector(".record");
      assert.equal(await p.locator(".record").count(), 1);
      console.log(
        "Mobile score persistence, long press, WAV, path toggle and restore passed",
      );
    } else {
      await p.keyboard.press("Control+s");
      await p.waitForFunction(() => !!files["/Music/Untitled.musicnotes"]);
      await p.evaluate(() => enter(32));
      await p.keyboard.press("Control+s");
      await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => saves), 1);
      await click("#newScore");
      await p.keyboard.press("Control+o");
      await p.waitForFunction(() => staffs.length === 2);
      assert.deepEqual(
        await p.evaluate(() => [staffs[1].notes.length, synth.tempo]),
        [2, 93],
      );
      await p.keyboard.press("Control+Shift+s");
      assert.equal(await p.evaluate(() => saves), 2);
      const rect = await p.locator("#pitches").boundingBox();
      const before = await p.evaluate(() => [
        $("pitches").scrollLeft,
        S().notes.length,
      ]);
      await p.mouse.move(rect.x + 400, rect.y + 50);
      await p.mouse.down();
      await p.mouse.move(rect.x + 250, rect.y + 50, { steps: 9 });
      await p.mouse.up();
      assert.ok((await p.evaluate(() => $("pitches").scrollLeft)) > before[0]);
      assert.equal(await p.evaluate(() => S().notes.length), before[1]);
      const grip = await p.locator(".rowGrip").first().boundingBox();
      await p.mouse.move(grip.x + 10, grip.y + 10);
      await p.mouse.down();
      await p.mouse.move(grip.x + 10, rect.y + 20, { steps: 9 });
      await p.mouse.up();
      assert.equal(
        await p.locator(".keyboardBand .row").first().getAttribute("id"),
        "sigs",
      );
      console.log(
        "Desktop Save, overwrite, Open, Save As, pan and row reorder passed",
      );
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
