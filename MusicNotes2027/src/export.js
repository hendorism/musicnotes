const scoreFormats = {
  musicnotes: ["MusicNotes · editable score", "application/octet-stream"],
  mid: ["MIDI · note data", "audio/midi"],
  wav: ["WAV · rendered audio", "audio/wav"],
  musicxml: ["MusicXML · notation", "application/vnd.recordare.musicxml+xml"],
};
function exportMidi() {
  return download7("score.mid", encodeMidi(staffs, synth), "audio/midi");
}
function exportXML() {
  return download7(
    "score.musicxml",
    encodeXML(staffs, events),
    "application/xml",
  );
}

async function renderWav(doc) {
  const rate = 44100,
    beat = 60 / doc.synth.tempo;
  const length =
    Math.max(...doc.staffs.map((s) => timeAt(s, s.notes.length))) * beat;
  if (!length) throw Error("Add notes before exporting audio.");
  if (length > 600)
    throw Error("WAV export supports up to 10 minutes per score.");
  const count = Math.ceil((length + doc.synth.release + 0.05) * rate);
  const ctx = new OfflineAudioContext(1, count, rate);
  const mix = ctx.createDynamicsCompressor();
  mix.threshold.value = -12;
  mix.knee.value = 18;
  mix.ratio.value = 5;
  mix.connect(ctx.destination);
  for (const staff of doc.staffs)
    for (const { n, t } of timeline(staff)) {
      if (n.type === "note")
        voice(
          n,
          t * beat,
          n.dur * beat,
          doc.synth.volume / Math.sqrt(doc.staffs.length),
          ctx,
          mix,
          doc.synth,
        );
    }
  const samples = (await ctx.startRendering()).getChannelData(0);
  const bytes = new Uint8Array(44 + count * 2),
    view = new DataView(bytes.buffer);
  const u32 = (at, n) => view.setUint32(at, n, true),
    u16 = (at, n) => view.setUint16(at, n, true);
  const tag = (at, s) => bytes.set(new TextEncoder().encode(s), at);
  tag(0, "RIFF");
  u32(4, bytes.length - 8);
  tag(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, 1);
  u32(24, rate);
  u32(28, rate * 2);
  u16(32, 2);
  u16(34, 16);
  tag(36, "data");
  u32(40, count * 2);
  for (let i = 0; i < count; i++)
    view.setInt16(
      44 + i * 2,
      Math.round(clamp(samples[i], -1, 1) * 32767),
      true,
    );
  return bytes;
}
const isPhonePlatform = () =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
  !!window.AndroidSave ||
  !!window.webkit?.messageHandlers?.saveScore;
function leaf(path) {
  return path.split(/[\\/]/).pop();
}
async function download7(name, data, type, options = {}) {
  const native = window.__TAURI__,
    ext = name.split(".").pop();
  const filter = {
    name: scoreFormats[ext][0].split(" ·")[0],
    extensions: [ext],
  };
  if (native) {
    const path =
      options.path ||
      (await native.dialog.save({ defaultPath: name, filters: [filter] }));
    if (!path) return null;
    const bytes =
      typeof data === "string" ? new TextEncoder().encode(data) : data;
    await native.fs.writeFile(path, bytes);
    return {
      path,
      name: path.startsWith("content:") ? name : leaf(path),
      message: "Saved",
    };
  }
  const file = new File([data], name, { type });
  const ios = window.webkit?.messageHandlers?.saveScore;
  if (window.AndroidSave || ios) {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    if (options.picker) {
      return new Promise((resolve, reject) => {
        window.musicNotesFileResult = (path, error) => {
          delete window.musicNotesFileResult;
          if (error) reject(Error(error));
          else
            resolve(
              path
                ? {
                    path,
                    name: path.startsWith("content:") ? name : leaf(path),
                    message: "Saved",
                  }
                : null,
            );
        };
        if (ios) ios.postMessage({ name, base64 });
        else window.AndroidSave.save(name, base64);
      });
    }
    if (ios) ios.postMessage({ name, base64 });
    else window.AndroidSave.save(name, base64);
    return { name, message: "Choose a location in Files" };
  }
  if (options.picker && (options.handle || window.showSaveFilePicker)) {
    const handle =
      options.handle ||
      (await window.showSaveFilePicker({ suggestedName: name }));
    const writer = await handle.createWritable();
    try {
      await writer.write(file);
      await writer.close();
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
    return { name: handle.name, handle, message: "Saved" };
  }
  if (
    options.picker &&
    navigator.canShare?.({ files: [file] }) &&
    navigator.share
  ) {
    await navigator.share({ files: [file] });
    return { name, message: "Shared" };
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  return { name, message: "Download started" };
}
