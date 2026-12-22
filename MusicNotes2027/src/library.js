window.scoreFiles = (() => {
  const mobile = isPhonePlatform();
  if (!mobile && (window.__TAURI__ || window.showSaveFilePicker))
    $("scores").hidden = true;
  document.body.classList.toggle("mobileApp", mobile);
  const library = $("library"),
    sheet = $("sheet"),
    body = $("sheetBody");
  const selected = new Set();
  let selecting = false,
    records = [],
    current = {},
    noticeTimer,
    busy = false;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const snapshot = () =>
    clone({
      version: 1,
      staffs,
      events,
      synth,
      beamSize,
      staffGap,
      inputSig,
      inputMode,
      dotCycle,
    });
  const blank = snapshot();
  let baseline = JSON.stringify(blank);
  const dirty = () => JSON.stringify(snapshot()) !== baseline;
  function pref(key, fallback) {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function remember(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  }
  let full = pref("musicPaths", "0") === "1";
  function display(item) {
    if (full && item.path) {
      try {
        return item.path.startsWith("content:")
          ? decodeURIComponent(item.path)
          : item.path;
      } catch {
        return item.path;
      }
    }
    return item.name || "Untitled";
  }
  function changed() {
    const title = display(current) + (dirty() ? " •" : "");
    $("documentTitle").textContent = "MusicNotes2027 · " + title;
    $("documentTitle").title = title;
    document.title = title + " — MusicNotes2027";
  }
  function notify(text) {
    const n = $("notice");
    (sheet.open ? sheet : library.open ? library : document.body).append(n);
    n.textContent = text;
    n.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (n.hidden = true), 3500);
  }
  const run = async (fn) => {
    try {
      await fn();
    } catch (err) {
      if (err.name === "AbortError" || /cancelled|canceled/i.test(String(err)))
        return;
      console.error(err);
      notify(err.message || "Could not complete the file operation.");
    }
  };
  function elem(tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function action(text, fn, cls) {
    const b = elem("button", text, cls);
    b.type = "button";
    b.onclick = () => run(fn);
    return b;
  }
  for (const panel of [sheet, library])
    if (!panel.close) panel.close = () => panel.removeAttribute("open");
  function modal(d) {
    if (d.open) return;
    if (d.showModal) d.showModal();
    else {
      d.setAttribute("open", "");
      d.close = () => d.removeAttribute("open");
    }
  }
  function openSheet(title, ...items) {
    $("sheetTitle").textContent = title;
    body.textContent = "";
    body.append(...items);
    modal(sheet);
  }
  function closeAll() {
    sheet.close();
    library.close();
  }
  function newId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }
  function dbOperation(operation) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("MusicNotes2027", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("scores", { keyPath: "id" });
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result,
          tx = db.transaction("scores", "readwrite");
        const result = operation(tx.objectStore("scores"));
        tx.oncomplete = () => {
          db.close();
          resolve(result?.result);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || Error("Unable to save on this device."));
        };
      };
    });
  }
  function validate(doc) {
    const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
    const key = (s) => int(s.sig, -7, 7);
    const scale = (m) => Object.prototype.hasOwnProperty.call(modes, m);
    const ok =
      doc?.version === 1 &&
      Array.isArray(doc.staffs) &&
      int(doc.staffs.length, 1, 128) &&
      doc.staffs.every(
        (s) =>
          s &&
          int(s.id, 1, 1e7) &&
          int(s.instrument, 1, 1e7) &&
          ["C", "G", "F"].includes(s.clef) &&
          int(s.line, 1, 5) &&
          key(s) &&
          (!s.sigMode || scale(s.sigMode)) &&
          Array.isArray(s.notes) &&
          s.notes.length <= 50000 &&
          s.notes.every(
            (n) =>
              n &&
              (n.type === "rest" ||
                (n.type === "note" &&
                  int(n.d, 5, 56) &&
                  int(n.a, -128, 128))) &&
              dens.includes(n.den) &&
              int(n.dots, 0, 2) &&
              int(n.tuplet, 0, 128) &&
              n.tuplet !== 1 &&
              Number.isFinite(n.dur) &&
              n.dur > 0 &&
              n.dur <= 8,
          ),
      ) &&
      Array.isArray(doc.events) &&
      doc.events.every(
        (e) =>
          e &&
          Number.isFinite(e.t) &&
          e.t >= 0 &&
          (e.type === "bar" || (e.type === "key" && key(e) && scale(e.scale))),
      ) &&
      int(doc.inputSig, -7, 7) &&
      scale(doc.inputMode) &&
      int(doc.dotCycle, 0, 2) &&
      int(doc.beamSize, 2, 128) &&
      Number.isFinite(doc.staffGap) &&
      doc.staffGap >= 0.5 &&
      doc.staffGap <= 3 &&
      doc.synth &&
      ["triangle", "square", "sawtooth", "sine"].includes(doc.synth.wave) &&
      ["attack", "decay", "sustain", "release", "volume", "tempo"].every(
        (k) =>
          Number.isFinite(doc.synth[k]) &&
          doc.synth[k] >= 0 &&
          doc.synth[k] <= (k === "tempo" ? 240 : 2),
      ) &&
      doc.synth.tempo >= 40;
    if (!ok) throw Error("This file is not a supported MusicNotes score.");
    return doc;
  }
  function load(item) {
    const d = validate(clone(item.doc));
    if (
      dirty() &&
      !confirm("Discard unsaved changes to " + display(current) + "?")
    )
      return;
    stopAll();
    ({ staffs, events, beamSize, staffGap, inputSig, inputMode, dotCycle } = d);
    for (const k of Object.keys(synth)) synth[k] = d.synth[k];
    wave.value = synth.wave;
    document.querySelectorAll(".synthbar").forEach((b) => b.repaint());
    nextId = Math.max(...staffs.map((s) => s.id)) + 1;
    instrumentNext = Math.max(...staffs.map((s) => s.instrument)) + 1;
    active = 0;
    pos = staffs[0].notes.length;
    mode = "insert";
    keyMode = false;
    tuplet = 0;
    tb.textContent = "/";
    range = null;
    eventSel = null;
    duration = 4;
    dots = 0;
    current = {
      lastExport: item.lastExport,
      exportName: item.exportName,
      id: item.id,
      name: item.name,
      path: item.path,
      handle: item.handle,
    };
    baseline = JSON.stringify(snapshot());
    closeAll();
    show();
    refreshSigs();
    rhythms(false);
    update(true);
    changed();
  }
  const newScore = () => load({ doc: blank });
  function field(labelText, value) {
    const label = elem("label", labelText, "field"),
      input = elem("input");
    input.type = "text";
    input.value = value;
    input.maxLength = 100;
    input.autocomplete = "off";
    label.append(input);
    return { label, input };
  }
  function clean(input) {
    const name = input.value
      .trim()
      .replace(/\.(musicnotes|mid|musicxml|wav)$/i, "")
      .trim();
    if (!name || /[\\/:*?"<>|\x00-\x1F]/.test(name) || /^\.+$/.test(name))
      throw Error("Enter a valid file name without slashes.");
    return name;
  }
  function pathSwitch() {
    const label = elem("label", null, "pathSwitch"),
      box = elem("input");
    box.type = "checkbox";
    box.className = "pathPref";
    box.checked = full;
    label.append(box, " Show full file paths");
    return label;
  }
  function setPathPreference(e) {
    if (!e.target.matches(".pathPref")) return;
    full = e.target.checked;
    remember("musicPaths", full ? "1" : "0");
    document.querySelectorAll(".pathPref").forEach((c) => (c.checked = full));
    changed();
    if (library.open) render();
    if ($("fileLocation")) $("fileLocation").refresh();
  }
  document.addEventListener("change", setPathPreference);
  document.querySelector(".pathPref").checked = full;
  function naming(copy = false) {
    const { input, label } = field(
      "Score name",
      current.name?.replace(/\.musicnotes$/i, "") || "Untitled",
    );
    const submit = action(
      "Save score",
      async () => {
        const name = clean(input);
        const doc = snapshot(),
          id = (!copy && current.id) || newId();
        await dbOperation((store) =>
          store.put({ id, name, updated: Date.now(), doc }),
        );
        current = { id, name };
        baseline = JSON.stringify(doc);
        closeAll();
        changed();
        notify("Saved on this device");
      },
      "primary",
    );
    input.onkeydown = (e) => {
      if (e.key === "Enter") submit.click();
    };
    openSheet("Save score", label, submit);
    input.select();
  }
  async function save(as = false) {
    if (
      mobile ||
      current.id ||
      (!window.__TAURI__ && !window.showSaveFilePicker)
    ) {
      if (as || !current.id) return naming(as);
      const doc = snapshot();
      await dbOperation((store) =>
        store.put({
          id: current.id,
          lastExport: current.lastExport,
          exportName: current.exportName,
          name: current.name,
          updated: Date.now(),
          doc,
        }),
      );
      baseline = JSON.stringify(doc);
      sheet.close();
      changed();
      notify("Saved on this device");
      return;
    }
    const doc = snapshot(),
      name =
        (current.name || "Untitled").replace(/\.musicnotes$/i, "") +
        ".musicnotes";
    const result = await download7(
      name,
      JSON.stringify(doc),
      scoreFormats.musicnotes[1],
      {
        picker: true,
        path: as ? null : current.path,
        handle: as ? null : current.handle,
      },
    );
    if (!result) return;
    current = result;
    baseline = JSON.stringify(doc);
    sheet.close();
    changed();
    notify("Saved · " + display(current));
  }
  async function openFile() {
    const native = window.__TAURI__;
    if (native) {
      const path = await native.dialog.open({
        multiple: false,
        filters: [{ name: "MusicNotes", extensions: ["musicnotes"] }],
      });
      if (!path) return;
      const data = await native.fs.readFile(path);
      load({
        name: path.startsWith("content:")
          ? decodeURIComponent(leaf(path)).split("/").pop().split(":").pop()
          : leaf(path),
        path,
        doc: JSON.parse(new TextDecoder().decode(data)),
      });
    } else if (window.showOpenFilePicker && !mobile) {
      const [handle] = await window.showOpenFilePicker({ multiple: false });
      const file = await handle.getFile();
      load({ handle, name: file.name, doc: JSON.parse(await file.text()) });
    } else $("fileInput").click();
  }
  $("fileInput").onchange = (e) =>
    run(async () => {
      const file = e.target.files[0];
      e.target.value = "";
      if (file) load({ name: file.name, doc: JSON.parse(await file.text()) });
    });
  function exportDialog(item) {
    const doc = item.doc || snapshot();
    const { label, input } = field(
      "File name",
      (item.name || "Untitled").replace(/\.musicnotes$/i, ""),
    );
    const formats = elem("div", null, "formatGrid");
    const details = elem("small", null, "formatInfo");
    const location = elem("div", null, "location");
    location.id = "fileLocation";
    let ext = "mid",
      prepared = null;
    location.refresh = () => {
      const path = item.lastExport || item.path;
      location.textContent = path
        ? "Last location · " +
          display({ path, name: item.exportName || leaf(path) })
        : "Choose a folder in the system file picker. Some devices only share the file name.";
    };
    location.refresh();
    const submit = action(
      "Choose location…",
      async () => {
        if (busy) return;
        const name = clean(input) + "." + ext;
        busy = true;
        submit.disabled = true;
        try {
          let data;
          if (ext === "wav") {
            submit.textContent = "Rendering audio…";
            data = prepared || (await renderWav(doc));
            if (
              !prepared &&
              !window.__TAURI__ &&
              !window.AndroidSave &&
              !window.webkit?.messageHandlers?.saveScore &&
              (window.showSaveFilePicker || navigator.share)
            ) {
              prepared = data;
              details.textContent = "Audio ready. Choose where to save it.";
              return;
            }
          } else if (ext === "mid") data = encodeMidi(doc.staffs, doc.synth);
          else if (ext === "musicxml") data = encodeXML(doc.staffs, doc.events);
          else data = JSON.stringify(doc);
          const result = await download7(name, data, scoreFormats[ext][1], {
            picker: true,
          });
          if (!result) return;
          if (result.path || result.message === "Saved") {
            if (item.id && current.id === item.id) {
              current.lastExport = result.path;
              current.exportName = result.name;
            }
            item.lastExport = result.path;
            item.exportName = result.name;
            if (item.id) {
              const record = await dbOperation((store) => store.get(item.id));
              if (record)
                await dbOperation((store) =>
                  store.put({
                    ...record,
                    lastExport: result.path,
                    exportName: result.name,
                  }),
                );
            }
          }
          sheet.close();
          if (library.open) render();
          notify(result.message + " · " + display(result));
        } finally {
          busy = false;
          submit.disabled = false;
          submit.textContent = "Choose location…";
        }
      },
      "primary",
    );
    function chooseFormat(k) {
      if (busy) return;
      ext = k;
      prepared = null;
      for (const b of formats.children)
        b.setAttribute("aria-pressed", b.dataset.ext === k);
      details.textContent = scoreFormats[k][0].split(" · ")[1] + " · ." + k;
    }
    for (const k of ["mid", "wav", "musicxml", "musicnotes"]) {
      const b = action(scoreFormats[k][0].split(" ·")[0], () =>
        chooseFormat(k),
      );
      b.dataset.ext = k;
      formats.append(b);
    }
    chooseFormat("mid");
    openSheet(
      "Export score",
      label,
      formats,
      details,
      pathSwitch(),
      location,
      submit,
    );
  }
  function menuFor(item) {
    if (item) {
      openSheet(
        item.name,
        action("Open", () => load(item)),
        action("Export…", () => exportDialog(item), "primary"),
        action("Select", () => {
          sheet.close();
          selecting = true;
          selected.add(item.id);
          render();
        }),
      );
    } else {
      openSheet(
        "Score options",
        action("New score", newScore),
        action("Open file…", openFile),
        action("Save as…", () => save(true)),
        action("Export…", () => exportDialog(current), "primary"),
        pathSwitch(),
      );
    }
  }
  function endSelection() {
    selected.clear();
    selecting = false;
    render();
  }
  function toggleRecord(item) {
    if (selected.has(item.id)) selected.delete(item.id);
    else selected.add(item.id);
    render();
  }
  function render() {
    $("libraryActions").hidden = selecting;
    $("selectionActions").hidden = !selecting;
    $("selectedCount").textContent = selected.size + " selected";
    $("deleteScores").disabled = !selected.size;
    const list = $("scoreList");
    list.textContent = "";
    if (!records.length)
      list.append(
        elem(
          "p",
          "No saved scores yet. Tap Save in the editor to keep a score on this device.",
          "emptyScores",
        ),
      );
    for (const item of records) {
      const row = elem("div", null, "scoreRow");
      let holdTimer,
        held = false,
        start;
      const main = action(
        "",
        () => {
          if (held) {
            held = false;
            return;
          }
          if (selecting) toggleRecord(item);
          else load(item);
        },
        "record",
      );
      main.append(
        elem("strong", item.name),
        elem(
          "small",
          new Date(item.updated).toLocaleString() +
            " · " +
            item.doc.staffs.reduce((n, s) => n + s.notes.length, 0) +
            " notes",
        ),
      );
      if (item.exportName)
        main.append(
          elem(
            "small",
            display({ path: item.lastExport, name: item.exportName }),
          ),
        );
      if (selecting) main.setAttribute("aria-pressed", selected.has(item.id));
      main.onpointerdown = (e) => {
        if (e.button !== 0) return;
        held = false;
        start = [e.clientX, e.clientY];
        holdTimer = setTimeout(() => {
          held = true;
          selecting = true;
          selected.add(item.id);
          render();
        }, 500);
      };
      main.onpointermove = (e) => {
        if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9)
          clearTimeout(holdTimer);
      };
      main.onpointerup =
        main.onpointercancel =
        main.onpointerleave =
          () => clearTimeout(holdTimer);
      main.oncontextmenu = (e) => e.preventDefault();
      row.append(main);
      if (!selecting) {
        const more = action("•••", () => menuFor(item), "recordMenu");
        more.setAttribute("aria-label", "Options for " + item.name);
        row.append(more);
      }
      list.append(row);
    }
  }
  async function browse() {
    records = (await dbOperation((store) => store.getAll())).sort(
      (a, b) => b.updated - a.updated,
    );
    endSelection();
    modal(library);
  }
  $("scores").onclick = () => run(browse);
  $("exitLibrary").onclick = () => library.close();
  $("selectScores").onclick = () => {
    selecting = true;
    render();
  };
  $("cancelSelect").onclick = endSelection;
  $("deleteScores").onclick = () =>
    openSheet(
      "Delete " + selected.size + " saved score(s)?",
      elem(
        "p",
        "This removes local copies only. Exported files stay on your device.",
      ),
      action(
        "Delete",
        async () => {
          await dbOperation((store) => {
            for (const id of selected) store.delete(id);
          });
          if (selected.has(current.id)) {
            current.id = null;
            baseline = "";
            changed();
          }
          sheet.close();
          await browse();
        },
        "danger",
      ),
    );
  $("newScore").onclick = $("libraryNew").onclick = newScore;
  $("openScore").onclick = $("libraryOpen").onclick = () => run(openFile);
  $("saveScore").onclick = () => run(() => save());
  $("moreScore").onclick = () => menuFor();
  $("closeSheet").onclick = () => {
    if (!busy) sheet.close();
  };
  sheet.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  library.oncancel = (e) => {
    if (selecting) {
      e.preventDefault();
      endSelection();
    }
  };
  document.addEventListener(
    "keydown",
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || sheet.open || library.open) return;
      const key = e.key.toLowerCase();
      if (!["s", "o", "n"].includes(key)) return;
      e.preventDefault();
      if (!e.repeat)
        run(() =>
          key === "s"
            ? save(e.shiftKey)
            : key === "o"
              ? openFile()
              : newScore(),
        );
    },
    true,
  );
  $("synth").addEventListener("change", changed);
  $("synth").addEventListener("pointerup", changed);
  window.addEventListener("beforeunload", (e) => {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  changed();
  return { changed, exportCurrent: () => exportDialog(current) };
})();
// Drag across the keys to pan. Drag a grip to rearrange whole keyboard sections.
if (!isPhonePlatform()) {
  const keyboard = $("kb");
  const rows = Array.from(keyboard.querySelectorAll(":scope > .row"));
  let order = [];
  try {
    order = JSON.parse(localStorage.getItem("musicRowOrder") || "[]");
  } catch {}
  if (
    Array.isArray(order) &&
    order.length === rows.length &&
    rows.every((row) => order.includes(row.id))
  )
    for (const id of order) keyboard.append($(id));
  for (const row of rows) {
    const wrapper = document.createElement("div");
    wrapper.className = "keyboardBand";
    row.before(wrapper);
    const grip = document.createElement("button");
    grip.className = "rowGrip";
    grip.textContent = "⠿";
    grip.title = "Drag to move " + row.id + " row, or use Alt + Up / Down";
    grip.setAttribute("aria-label", grip.title);
    wrapper.append(grip, row);
    function move(before) {
      if (before === wrapper || before === wrapper.nextElementSibling) return;
      keyboard.insertBefore(wrapper, before);
      try {
        localStorage.setItem(
          "musicRowOrder",
          JSON.stringify(
            Array.from(keyboard.querySelectorAll(".row"), (r) => r.id),
          ),
        );
      } catch {}
      gridWidth();
    }
    grip.onkeydown = (e) => {
      if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.stopPropagation();
      e.preventDefault();
      if (e.key === "ArrowUp" && wrapper.previousElementSibling)
        move(wrapper.previousElementSibling);
      if (e.key === "ArrowDown" && wrapper.nextElementSibling)
        move(wrapper.nextElementSibling.nextElementSibling);
      grip.focus();
    };
    grip.onpointerdown = (e) => {
      if (e.button !== 0) return;
      grip.setPointerCapture(e.pointerId);
      wrapper.classList.add("moving");
    };
    grip.onpointermove = (e) => {
      if (!grip.hasPointerCapture(e.pointerId)) return;
      for (const w of keyboard.querySelectorAll(".keyboardBand")) {
        const box = w.getBoundingClientRect();
        w.classList.toggle(
          "dropAbove",
          w !== wrapper && e.clientY >= box.top && e.clientY < box.bottom,
        );
      }
    };
    grip.onpointerup = (e) => {
      if (!grip.hasPointerCapture(e.pointerId)) return;
      grip.releasePointerCapture(e.pointerId);
      const target = Array.from(
        keyboard.querySelectorAll(".keyboardBand"),
      ).find((w) => {
        const box = w.getBoundingClientRect();
        return e.clientY < box.top + box.height / 2;
      });
      move(target || null);
      cleanup();
    };
    function cleanup() {
      wrapper.classList.remove("moving");
      keyboard
        .querySelectorAll(".dropAbove")
        .forEach((w) => w.classList.remove("dropAbove"));
    }
    grip.onlostpointercapture = grip.onpointercancel = cleanup;
    let start,
      dragged = false;
    row.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        dragged = false;
        start = {
          x: e.clientX,
          y: e.clientY,
          left: row.scrollLeft,
          top: row.scrollTop,
          id: e.pointerId,
        };
      },
      true,
    );
    row.addEventListener("pointermove", (e) => {
      if (!start || !(e.buttons & 1) || e.pointerId !== start.id) return;
      const dx = start.x - e.clientX,
        dy = start.y - e.clientY;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      if (!dragged) {
        dragged = true;
        clearTimeout(hold);
        row.setPointerCapture(e.pointerId);
        row.classList.add("panning");
      }
      row.scrollLeft = start.left + dx;
      row.scrollTop = start.top + dy;
    });
    function finish() {
      start = null;
      row.classList.remove("panning");
    }
    row.addEventListener("pointerup", finish);
    row.addEventListener("pointercancel", finish);
    row.addEventListener(
      "click",
      (e) => {
        if (dragged && e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
          dragged = false;
        }
      },
      true,
    );
  }
  gridWidth();
}
