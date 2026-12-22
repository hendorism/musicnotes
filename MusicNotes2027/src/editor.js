const $ = (id) => document.getElementById(id),
  letters = "CDEFGAB",
  semi = [0, 2, 4, 5, 7, 9, 11],
  sharp = "FCGDAEB",
  flat = "BEADGCF",
  keyNames = [
    "C♭",
    "G♭",
    "D♭",
    "A♭",
    "E♭",
    "B♭",
    "F",
    "C",
    "G",
    "D",
    "A",
    "E",
    "B",
    "F♯",
    "C♯",
  ];
let inputMode = "ionian";
let tuplet = 0,
  beamSize = 4,
  staffGap = 1,
  instrumentNext = 2;
let duration = 4,
  dots = 0,
  dotCycle = 1,
  inputSig = 0,
  keyMode = false,
  zoom = 1,
  defaultZoom = readZoom(),
  playing = false,
  voices = [],
  timer;
let staffs = [
    {
      id: 1,
      instrument: 1,
      clef: "G",
      line: 2,
      sig: 0,
      notes: [],
      join: "bracket",
    },
  ],
  nextId = 2,
  active = 0,
  pos = 0,
  mode = "insert",
  sound = true,
  audio;
function readZoom() {
  try {
    return Math.max(
      0.35,
      Math.min(3, Number(localStorage.getItem("musicZoom")) || 1),
    );
  } catch {
    return 1;
  }
}
function saveZoom(v) {
  try {
    localStorage.setItem("musicZoom", v);
  } catch {}
}
zoom = defaultZoom;
const S = () => staffs[active],
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  acc = (d, s = S().sig, m = "ionian") =>
    signatureInfo(s, m).map[((d % 7) + 7) % 7] || 0,
  midi = (d) => 12 * (Math.floor(d / 7) + 1) + semi[d % 7] + acc(d),
  ns = "http://www.w3.org/2000/svg";
const modes = {
  ionian: ["Ionian (major)", [0, 2, 4, 5, 7, 9, 11]],
  dorian: ["Dorian", [0, 2, 3, 5, 7, 9, 10]],
  phrygian: ["Phrygian", [0, 1, 3, 5, 7, 8, 10]],
  lydian: ["Lydian", [0, 2, 4, 6, 7, 9, 11]],
  mixolydian: ["Mixolydian", [0, 2, 4, 5, 7, 9, 10]],
  aeolian: ["Aeolian (natural minor)", [0, 2, 3, 5, 7, 8, 10]],
  locrian: ["Locrian", [0, 1, 3, 5, 6, 8, 10]],
  harmonicMinor: ["Harmonic minor", [0, 2, 3, 5, 7, 8, 11]],
  melodicMinor: ["Melodic minor (ascending)", [0, 2, 3, 5, 7, 9, 11]],
  harmonicMajor: ["Harmonic major", [0, 2, 4, 5, 7, 8, 11]],
  wholeTone: ["Whole tone", [0, 2, 4, 6, 8, 10], [0, 1, 2, 3, 4, 5]],
  diminished: [
    "Diminished (whole–half)",
    [0, 2, 3, 5, 6, 8, 9, 11],
    [0, 1, 2, 3, 4, 5, 5, 6],
  ],
  halfWhole: [
    "Diminished (half–whole)",
    [0, 1, 3, 4, 6, 7, 9, 10],
    [0, 1, 2, 2, 3, 4, 5, 6],
  ],
  locrianDim: ["Locrian diminished (♭♭7)", [0, 1, 3, 5, 6, 8, 9]],
  ultralocrian: ["Ultralocrian", [0, 1, 3, 4, 6, 8, 9]],
  doubleHarmonic: ["Double harmonic major", [0, 1, 4, 5, 7, 8, 11]],
};
const sigCache = new Map();
function signatureInfo(n, m = "ionian") {
  let cacheKey = n + ":" + m;
  if (sigCache.has(cacheKey)) return sigCache.get(cacheKey);
  let name = keyNames[n + 7],
    root = letters.indexOf(name[0]),
    rootAcc = name.includes("♯") ? 1 : name.includes("♭") ? -1 : 0,
    [label, intervals, offsets] = modes[m] || modes.ionian;
  let entries = intervals.map((v, i) => {
      let k = root + (offsets ? offsets[i] : i),
        l = k % 7;
      return {
        l,
        a: semi[root] + rootAcc + v - semi[l] - 12 * Math.floor(k / 7),
      };
    }),
    map = Array(7).fill(0),
    explicit = [];
  for (let l = 0; l < 7; l++) {
    let es = entries.filter((e) => e.l === l);
    if (es.length === 1) map[l] = es[0].a;
  }
  if (m === "harmonicMinor" || m === "melodicMinor") {
    let parent = signatureInfo(n, "aeolian").map;
    for (let l = 0; l < 7; l++)
      if (parent[l] !== 0 && map[l] === 0) explicit.push(l);
  }
  let symbols = [];
  for (let l of flat) {
    let i = letters.indexOf(l);
    if (map[i] < 0) symbols.push({ l: i, a: map[i] });
  }
  for (let l of sharp) {
    let i = letters.indexOf(l);
    if (map[i] > 0) symbols.push({ l: i, a: map[i] });
  }
  for (let l of explicit) symbols.push({ l, a: 0 });
  let result = { entries, map, symbols };
  sigCache.set(cacheKey, result);
  return result;
}
function accidentalGlyph(a) {
  return a === 0
    ? "♮"
    : a === 2
      ? "𝄪"
      : a === -2
        ? "𝄫"
        : (a > 0 ? "♯" : "♭").repeat(Math.abs(a));
}
function inputAcc(d) {
  return acc(d, inputSig, inputMode);
}
function pitchLabel(d, a) {
  return (
    letters[d % 7] +
    (a === 0 ? "N" : a > 0 ? "#".repeat(a) : "b".repeat(-a)) +
    Math.floor(d / 7)
  );
}
function pitchEntries() {
  let es = signatureInfo(inputSig, inputMode).entries;
  let out = [];
  for (let d = 5; d <= 56; d++)
    for (let e of es.filter((e) => e.l === d % 7).sort((a, b) => a.a - b.a))
      out.push({ d, a: e.a });
  return out.sort(
    (a, b) =>
      12 * Math.floor(a.d / 7) +
      semi[a.d % 7] +
      a.a -
      12 * Math.floor(b.d / 7) -
      semi[b.d % 7] -
      b.a,
  );
}
function svg(tag, attrs = {}, txt) {
  let e = document.createElementNS(ns, tag);
  for (let [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (txt !== undefined) e.textContent = txt;
  return e;
}
function button(row, label, title, fn, id) {
  let b = document.createElement("button");
  b.textContent = label;
  b.title = title;
  b.setAttribute("aria-label", title);
  if (id) b.id = id;
  b.onclick = fn;
  $(row).append(b);
  return b;
}
let master;
function audioOut() {
  if (!master) {
    master = audio.createDynamicsCompressor();
    master.threshold.value = -12;
    master.knee.value = 18;
    master.ratio.value = 5;
    master.connect(audio.destination);
  }
  return master;
}
function play(d, a = inputAcc(d)) {
  if (!sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    voice({ d, a }, audio.currentTime, 0.3, Math.min(0.9, synth.volume * 1.6));
  } catch (e) {
    console.warn(e);
  }
}
function base(s) {
  return (s.clef === "G" ? 32 : s.clef === "F" ? 24 : 28) - 2 * (s.line - 1);
} // G4, F3, C4 at chosen line
function choose(i, p = 0) {
  range = null;
  eventSel = null;
  active = i;
  pos = clamp(
    p,
    0,
    mode === "select" ? Math.max(0, S().notes.length - 1) : S().notes.length,
  );
  update();
  show();
}
function change(fn) {
  fn();
  update();
}
function add() {
  range = null;
  eventSel = null;
  let s = S();
  staffs.splice(active + 1, 0, {
    id: nextId++,
    instrument: s.instrument,
    clef: s.clef,
    line: s.line,
    sig: s.sig,
    sigMode: s.sigMode,
    notes: [],
    join: s.join,
  });
  active++;
  pos = 0;
  update();
}
function remove() {
  range = null;
  eventSel = null;
  if (staffs.length === 1) return;
  if (S().notes.length && !confirm("Remove this staff and its notes?")) return;
  staffs.splice(active, 1);
  active = Math.min(active, staffs.length - 1);
  pos = 0;
  update();
}
function clef(c) {
  change(() => {
    S().clef = c;
    S().line = c === "G" ? 2 : c === "F" ? 4 : 3;
  });
}
function clefMove(delta) {
  if (S().clef === "C")
    change(() => (S().line = clamp(S().line + delta, 1, 5)));
}
function join(t) {
  for (let s of staffs) s.join = t;
  update();
}
function note(d, a = inputAcc(d)) {
  return {
    type: "note",
    d,
    a,
    dur: dur(duration, dots) * tupletRatio(tuplet),
    den: duration,
    dots,
    tuplet,
  };
}
function insertItem(n) {
  range = null;
  eventSel = null;
  let a = S().notes;
  if (mode === "select" && a[pos]) a[pos] = n;
  else {
    a.splice(pos, 0, n);
    if (mode === "insert") pos++;
  }
  if (n.type !== "rest") play(n.d, n.a);
  update(true);
}
function enter(d, a = inputAcc(d)) {
  insertItem(note(d, a));
}
function enterRest() {
  insertItem({
    type: "rest",
    dur: dur(duration, dots) * tupletRatio(tuplet),
    den: duration,
    dots,
    tuplet,
  });
}
function toggle() {
  range = null;
  eventSel = null;
  if (mode === "insert") {
    mode = "select";
    pos = clamp(pos - 1, 0, Math.max(0, S().notes.length - 1));
  } else {
    mode = "insert";
    pos = Math.min(S().notes.length, pos + (S().notes.length ? 1 : 0));
  }
  update();
}
button("tools", "+", "Add staff below", add);
button("tools", "−", "Remove staff", remove);
button("tools", "{", "Toggle grand staff brace", () => join("brace"), "brace");
button(
  "tools",
  "[",
  "Toggle straight staff bracket",
  () => join("bracket"),
  "bracket",
);
button("tools", "𝄞", "Treble clef", () => clef("G"), "G");
button("tools", "𝄢", "Bass clef", () => clef("F"), "F");
button("tools", "𝄡", "Movable C clef", () => clef("C"), "C");
button("tools", "♮↑", "Move C clef up", () => clefMove(1), "cup");
button("tools", "♮↓", "Move C clef down", () => clefMove(-1), "cdown");
button(
  "tools",
  "♫",
  "Toggle sound",
  () => {
    sound = !sound;
    update();
  },
  "mute",
);
function sigGlyph(n) {
  let v = svg("svg", { viewBox: "0 0 44 48" }),
    symbols = signatureInfo(n, inputMode).symbols;
  if (!symbols.length) symbols = [{ l: 3, a: 0 }];
  let count = symbols.length,
    dx = Math.min(9, 32 / Math.max(1, count - 1));
  for (let [i, q] of symbols.entries()) {
    let l = letters[q.l],
      steps =
        q.a < 0
          ? { B: 4, E: 1, A: 5, D: 2, G: 6, C: 3, F: 7 }
          : { F: 0, C: 3, G: -1, D: 2, A: 5, E: 1, B: 4 };
    v.append(
      svg(
        "text",
        {
          x: 22 + (i - (count - 1) / 2) * dx,
          y: count === 1 ? 29 : 13 + steps[l] * 3.5,
          "text-anchor": "middle",
          "font-size": count === 1 ? 27 : count > 4 ? 12 : 17,
          fill: "currentColor",
        },
        accidentalGlyph(q.a),
      ),
    );
  }
  return v;
}
function refreshSigs() {
  let row = $("sigs"),
    old = row.scrollLeft;
  row.textContent = "";
  for (let n = -7; n <= 7; n++) {
    let b = button(
      "sigs",
      "",
      keyNames[n + 7] + " " + modes[inputMode][0],
      () => keyChange(n),
    );
    b.className = "sig";
    b.dataset.n = n;
    b.append(sigGlyph(n));
  }
  row.scrollLeft = old;
}
button("bottom", "│", "Toggle insertion/note select", toggle, "mode");
button(
  "tools",
  "♯",
  "Insert key signature",
  () => {
    keyMode = !keyMode;
    update();
  },
  "keyMode",
);
button("tools", "▶", "Play all staves", playAll, "play");
button("bottom", "⌫", "Delete", del);
let space = button("bottom", "│", "Space: insert bar line", bar);
space.classList.add("wide");
button("bottom", "↑", "Up", () => arrow(0, 1));
button("bottom", "←", "Left", () => arrow(-1, 0));
button("bottom", "↓", "Down", () => arrow(0, -1));
button("bottom", "→", "Right", () => arrow(1, 0));
let z = button(
  "tools",
  "⊙",
  "Reset zoom; hold to set default",
  () => {
    if (!held) setZoom(defaultZoom);
  },
  "zoom",
);
button("bottom", "⌄", "Hide keyboard", hide);
for (let id of ["zoom", "keyMode", "play"].reverse()) $("tools").prepend($(id));
let hold,
  held = false;
z.addEventListener("pointerdown", () => {
  held = false;
  hold = setTimeout(() => {
    held = true;
    openZoomMenu();
  }, 500);
});
for (let e of ["pointerup", "pointercancel", "pointerleave"])
  z.addEventListener(e, () => clearTimeout(hold));
z.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  held = true;
  openZoomMenu();
});
function openZoomMenu() {
  document.getElementById("zoomMenu")?.remove();
  let m = document.createElement("div");
  m.id = "zoomMenu";
  m.innerHTML =
    "<b>Default zoom</b><p>Current zoom: " + Math.round(zoom * 100) + "%</p>";
  for (let [label, fn] of [
    [
      "Use current zoom",
      () => {
        defaultZoom = zoom;
        saveZoom(zoom);
      },
    ],
    [
      "Restore 100%",
      () => {
        defaultZoom = 1;
        saveZoom(1);
        setZoom(1);
      },
    ],
    ["Cancel", () => {}],
  ]) {
    let b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => {
      fn();
      m.remove();
    };
    m.append(b);
  }
  document.body.append(m);
}
function setZoom(v) {
  zoom = clamp(v, 0.35, 3);
  draw(false);
}
let pinch = null;
const score = $("score");
score.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY * 0.01));
    }
  },
  { passive: false },
);
const dens = [1, 2, 4, 8, 16, 32, 64, 128];
function rhythmIcon(den, dot) {
  let v = svg("svg", { viewBox: "0 0 42 42", width: "100%", height: "100%" });
  v.append(
    svg("ellipse", {
      cx: 15,
      cy: 29,
      rx: 6,
      ry: 4,
      fill: den <= 2 ? "none" : "currentColor",
      stroke: "currentColor",
      "stroke-width": 2,
      transform: "rotate(-18 15 29)",
    }),
  );
  if (den > 1)
    v.append(
      svg("line", {
        x1: 20,
        x2: 20,
        y1: 28,
        y2: 5,
        stroke: "currentColor",
        "stroke-width": 1.7,
      }),
    );
  for (let i = 0; i < Math.max(0, Math.log2(den) - 2); i++)
    v.append(
      svg("path", {
        d: `M20 ${5 + i * 3.8} q12 5 5 9`,
        fill: "none",
        stroke: "currentColor",
        "stroke-width": 1.6,
      }),
    );
  for (let i = 0; i < dot; i++)
    v.append(
      svg("circle", { cx: 25 + i * 4.5, cy: 29, r: 1.5, fill: "currentColor" }),
    );
  return v;
}
let levelRows = [],
  levelScrollTimer = 0;
function restArt(g, x, y, den, dot, color = "currentColor") {
  let attrs = { fill: color };
  if (den === 1 || den === 2) {
    g.append(
      svg("rect", {
        x: x - 7,
        y: y + (den === 1 ? -10 : -5),
        width: 14,
        height: 5,
        ...attrs,
      }),
    );
  } else if (den === 4) {
    g.append(
      svg("path", {
        d: `M${x - 3} ${y - 14} l9 10 -6 5 5 8 q-9 -4 -7 5 l3 4`,
        fill: "none",
        stroke: color,
        "stroke-width": 3.1,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
      }),
    );
  } else {
    let count = Math.log2(den) - 2,
      top = y - 9 - (count - 1) * 3;
    g.append(
      svg("path", {
        d: `M${x + 6} ${top} L${x - 3} ${y + 13 + (count - 1) * 2}`,
        stroke: color,
        "stroke-width": 1.8,
        fill: "none",
      }),
    );
    for (let i = 0; i < count; i++) {
      let yy = top + i * 6,
        xx = x + 6 - i * 1.4;
      g.append(
        svg("path", {
          d: `M${xx} ${yy} q-7 6 -10 0`,
          fill: "none",
          stroke: color,
          "stroke-width": 1.7,
        }),
        svg("circle", { cx: xx - 10, cy: yy - 1, r: 2.7, ...attrs }),
      );
    }
  }
  for (let i = 0; i < dot; i++)
    g.append(
      svg("circle", { cx: x + 12 + i * 4, cy: y - 2, r: 1.5, ...attrs }),
    );
}
function restIcon(den, dot) {
  let v = svg("svg", { viewBox: "0 0 42 42", width: "100%", height: "100%" });
  restArt(v, 16, 21, den, dot);
  return v;
}
function gridWidth() {
  let p = $("pitches");
  if (p.clientWidth)
    p.style.setProperty(
      "--keyw",
      Math.max(12, (p.clientWidth - 9 * 4) / 10) + "px",
    );
}
function goLevel(den, dot) {
  let i = levelRows.findIndex((v) => v.den === den && v.dot === dot);
  if (i >= 0) {
    let p = $("pitches");
    p.scrollTop = levelRows[Math.max(0, i - 1)].el.offsetTop;
  }
}
function rhythms(preserve = true) {
  let row = $("rhythm"),
    p = $("pitches"),
    oldX = p.scrollLeft,
    oldTop = p.scrollTop,
    oldFirst = levelRows.reduce(
      (best, q) =>
        !best ||
        Math.abs(q.el.offsetTop - oldTop) < Math.abs(best.el.offsetTop - oldTop)
          ? q
          : best,
      null,
    );
  row.textContent = "";
  p.textContent = "";
  levelRows = [];
  dots = duration === 1 ? 0 : Math.min(dots, dotCycle);
  let vals = [];
  for (let den of dens)
    for (let dot = 0; dot <= (den === 1 ? 0 : dotCycle); dot++)
      vals.push([den, dot]);
  vals.sort((a, b) => dur(...a) - dur(...b));
  let db = button(
    "rhythm",
    dotCycle ? "•".repeat(dotCycle) : "0",
    "Show up to this many dots",
    () => {
      dotCycle = (dotCycle + 1) % 3;
      rhythms();
      update();
    },
  );
  db.className = "dotToggle";
  let hint = document.createElement("span");
  hint.className = "rhythmHint";
  hint.textContent = "↑ shorter · ↓ longer · ← → pitch";
  row.append(hint);
  let pitches = pitchEntries();
  for (let [den, dot] of vals) {
    let level = document.createElement("div");
    level.className = "pitchlevel";
    level.dataset.den = den;
    level.dataset.dot = dot;
    p.append(level);
    levelRows.push({ den, dot, el: level });
    let icon = rhythmIcon(den, dot);
    icon.classList.add("durationIcon");
    for (let { d, a } of pitches) {
      let l = letters[d % 7],
        b = document.createElement("button");
      b.className =
        "pitch " +
        l.toLowerCase() +
        (Math.floor(d / 7) % 2 === 0 ? " even" : "");
      b.dataset.d = d;
      b.dataset.a = a;
      b.dataset.den = den;
      b.dataset.dot = dot;
      let label = document.createElement("span");
      label.className = "label";
      label.textContent = pitchLabel(d, a);
      b.title = label.textContent + " · 1/" + den + " · " + dot + " dots";
      b.append(icon.cloneNode(true), label);
      b.onclick = () => {
        duration = den;
        dots = dot;
        enter(d, a);
      };
      level.append(b);
    }
    let rest = document.createElement("button");
    rest.className = "restkey";
    rest.title = "Rest · 1/" + den + " · " + dot + " dots";
    let ri = restIcon(den, dot);
    ri.classList.add("durationIcon");
    let label = document.createElement("span");
    label.className = "label";
    label.textContent = "Rest";
    rest.append(ri, label);
    rest.onclick = () => {
      duration = den;
      dots = dot;
      enterRest();
    };
    level.append(rest);
  }
  gridWidth();
  p.scrollLeft = oldX;
  if (preserve && oldFirst) {
    let r = levelRows.find(
      (q) =>
        q.den === oldFirst.den && q.dot === Math.min(oldFirst.dot, dotCycle),
    );
    if (r) p.scrollTop = r.el.offsetTop;
    else goLevel(duration, dots);
  } else goLevel(duration, dots);
}
$("pitches").addEventListener(
  "wheel",
  (e) => {
    if (e.shiftKey) {
      e.preventDefault();
      $("pitches").scrollLeft += e.deltaY;
    }
  },
  { passive: false },
);
let events = [],
  eventSel = null,
  range = null,
  layoutCache = null,
  playStart = 0,
  raf = 0;
const EPS = 1e-7,
  dur = (den, dots) => (4 / den) * (2 - 2 ** -dots);
function timeAt(s, p) {
  return s.notes.slice(0, p).reduce((t, n) => t + (n.dur || 0), 0);
}
function timeline(s) {
  let t = 0;
  return s.notes.map((n, j) => {
    let a = { n, j, t, end: t + n.dur };
    t = a.end;
    return a;
  });
}
function selectedNotes() {
  if (range) {
    let lo = Math.min(range.a.i, range.b.i),
      hi = Math.max(range.a.i, range.b.i),
      a = Math.min(range.a.t, range.b.t),
      b = Math.max(range.a.t, range.b.t);
    return staffs.slice(lo, hi + 1).flatMap((s) =>
      timeline(s)
        .filter((q) => q.t >= a - EPS && q.t <= b + EPS)
        .map((q) => q.n),
    );
  }
  return mode === "select" && !eventSel && S().notes[pos]
    ? [S().notes[pos]]
    : [];
}
function bar() {
  let t = timeAt(S(), pos + (mode === "select" && S().notes[pos] ? 1 : 0));
  if (!events.some((e) => e.type === "bar" && Math.abs(e.t - t) < EPS))
    events.push({ type: "bar", t });
  eventSel = null;
  range = null;
  update(true);
}
function keyChange(n) {
  inputSig = n;
  if (keyMode) {
    let t = timeAt(S(), pos);
    let e = events.find((e) => e.type === "key" && Math.abs(e.t - t) < EPS);
    if (e) Object.assign(e, { sig: n, scale: inputMode });
    else events.push({ type: "key", t, sig: n, scale: inputMode });
    keyMode = false;
  }
  rhythms();
  update(true);
}
function eventMove(x) {
  let e = eventSel;
  if (!e) return;
  let times = [
    ...new Set([
      0,
      ...staffs.flatMap((s) => timeline(s).flatMap((q) => [q.t, q.end])),
    ]),
  ].sort((a, b) => a - b);
  let next =
    x > 0
      ? times.find((t) => t > e.t + EPS)
      : times
          .slice()
          .reverse()
          .find((t) => t < e.t - EPS);
  if (next !== undefined) e.t = next;
}
function arrow(x, y) {
  let a = S().notes;
  if (eventSel) {
    if (x) eventMove(x);
  } else if (mode === "select") {
    let list = selectedNotes();
    if (y) {
      for (let n of list) {
        if (n.type === "rest") continue;
        n.d = clamp(n.d + y, 5, 56);
        n.a = inputAcc(n.d);
      }
      if (list.length === 1 && list[0].type !== "rest")
        play(list[0].d, list[0].a);
    } else if (!range && a.length) {
      let j = clamp(pos + x, 0, a.length - 1);
      [a[pos], a[j]] = [a[j], a[pos]];
      pos = j;
    }
  } else if (x) pos = clamp(pos + x, 0, a.length);
  else {
    active = clamp(active - y, 0, staffs.length - 1);
    pos = clamp(pos, 0, S().notes.length);
  }
  update(true);
}
function chromatic(d) {
  for (let n of selectedNotes()) if (n.type !== "rest") n.a += d;
  update();
}
function del() {
  if (eventSel) {
    events = events.filter((e) => e !== eventSel);
    eventSel = null;
  } else if (range) {
    let selected = new Set(selectedNotes());
    for (let s of staffs) s.notes = s.notes.filter((n) => !selected.has(n));
    range = null;
    pos = clamp(pos, 0, S().notes.length);
  } else if (mode === "select") {
    S().notes.splice(pos, 1);
    pos = clamp(pos, 0, Math.max(0, S().notes.length - 1));
  } else if (pos > 0) S().notes.splice(--pos, 1);
  update();
}
button("tools", "♯↑", "Chromatic semitone up", () => chromatic(1));
button("tools", "♭↓", "Chromatic semitone down", () => chromatic(-1));
const synth = {
  attack: 0.025,
  decay: 0.12,
  sustain: 0.65,
  release: 0.15,
  volume: 0.55,
  wave: "triangle",
  tempo: 120,
};
for (let [idx, [k, min, max, step]] of [
  ["attack", 0, 1, 0.01],
  ["decay", 0, 2, 0.01],
  ["sustain", 0, 1, 0.01],
  ["release", 0, 2, 0.01],
  ["volume", 0, 1, 0.01],
  ["tempo", 40, 240, 1],
].entries()) {
  let b = document.createElement("div");
  b.className = "synthbar";
  b.tabIndex = 0;
  b.setAttribute("role", "slider");
  b.setAttribute("aria-label", k);
  b.setAttribute("aria-orientation", "vertical");
  b.setAttribute("aria-valuemin", min);
  b.setAttribute("aria-valuemax", max);
  b.style.setProperty(
    "--tone",
    ["#29a9d8", "#9568df", "#32b978", "#e68c38", "#557ce8", "#cf567b"][idx],
  );
  let f = document.createElement("div"),
    t = document.createElement("div");
  f.className = "synthfill";
  t.className = "synthtext";
  b.append(f, t);
  function paint() {
    f.style.height = (100 * (synth[k] - min)) / (max - min) + "%";
    t.textContent =
      k.toUpperCase() +
      " " +
      (k === "tempo" ? Math.round(synth[k]) : synth[k].toFixed(2));
    b.setAttribute("aria-valuenow", synth[k]);
  }
  function move(e) {
    let q = b.getBoundingClientRect();
    synth[k] = clamp(
      Math.round(
        (min + (max - min) * clamp(1 - (e.clientY - q.top) / q.height, 0, 1)) /
          step,
      ) * step,
      min,
      max,
    );
    paint();
  }
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    move(e);
  };
  b.onpointermove = (e) => {
    if (b.hasPointerCapture(e.pointerId)) move(e);
  };
  b.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      synth[k] = clamp(
        synth[k] + (["ArrowRight", "ArrowUp"].includes(e.key) ? step : -step),
        min,
        max,
      );
      paint();
    }
  };
  b.repaint = paint;
  paint();
  $("synth").append(b);
}
let wave = document.createElement("select");
for (let w of ["triangle", "sine", "square", "sawtooth"])
  wave.add(new Option(w, w));
wave.onchange = () => (synth.wave = wave.value);
$("synth").append(wave);
let synthClose = document.createElement("button");
synthClose.id = "synthClose";
synthClose.textContent = "×";
synthClose.title = "Close synthesizer";
synthClose.onclick = () => {
  $("synth").hidden = true;
};
$("synth").append(synthClose);
let synthOpen = button(
  "tools",
  "Synth",
  "Open synthesizer controls",
  () => {
    let p = $("synth");
    p.hidden = !p.hidden;
    if (!p.hidden) placePopup(p, synthOpen);
  },
  "synthOpen",
);
$("tools").prepend(synthOpen);
function placePopup(p, b) {
  let r = b.getBoundingClientRect(),
    w = p.offsetWidth,
    h = p.offsetHeight;
  p.style.left = clamp(r.left, 4, Math.max(4, innerWidth - w - 4)) + "px";
  p.style.top =
    clamp(r.top - h - 6, 4, Math.max(4, innerHeight - h - 4)) + "px";
}
let modeButton = button(
  "tools",
  "Scale",
  "Choose scale or mode",
  () => {
    document.querySelector(".modeMenu")?.remove();
    let p = document.createElement("div");
    p.className = "modeMenu";
    for (let [id, [label]] of Object.entries(modes)) {
      let b = document.createElement("button");
      b.textContent = label;
      b.classList.toggle("active", id === inputMode);
      b.onclick = () => {
        inputMode = id;
        refreshSigs();
        rhythms();
        update();
        p.remove();
      };
      p.append(b);
    }
    let c = document.createElement("button");
    c.textContent = "Close";
    c.onclick = () => p.remove();
    p.append(c);
    document.body.append(p);
    placePopup(p, modeButton);
  },
  "scaleMode",
);
$("tools").insertBefore(modeButton, synthOpen.nextSibling);

function voice(
  n,
  at,
  len,
  vol,
  context = audio,
  output = audioOut(),
  settings = synth,
) {
  let o = context.createOscillator(),
    g = context.createGain(),
    a = Math.min(settings.attack, len),
    d = Math.min(settings.decay, Math.max(0, len - a)),
    r = settings.release;
  o.type = settings.wave;
  o.frequency.value =
    440 *
    2 ** ((12 * (Math.floor(n.d / 7) + 1) + semi[n.d % 7] + n.a - 69) / 12);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + a);
  g.gain.linearRampToValueAtTime(vol * settings.sustain, at + a + d);
  g.gain.setValueAtTime(vol * settings.sustain, at + len);
  g.gain.linearRampToValueAtTime(0, at + len + r);
  o.connect(g).connect(output);
  o.start(at);
  o.stop(at + len + r + 0.01);
  o.onended = () => {
    o.disconnect();
    g.disconnect();
  };
  return o;
}
function stopAll() {
  clearTimeout(timer);
  cancelAnimationFrame(raf);
  for (let o of voices)
    try {
      o.stop();
    } catch {}
  voices = [];
  playing = false;
  $("play").textContent = "▶";
  document.getElementById("playhead")?.remove();
}
async function playAll() {
  if (playing) {
    stopAll();
    return;
  }
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  await audio.resume();
  playing = true;
  $("play").textContent = "■";
  playStart = audio.currentTime + 0.06;
  let beat = 60 / synth.tempo,
    end = 0;
  for (let s of staffs)
    for (let q of timeline(s)) {
      if (q.n.type !== "rest")
        voices.push(
          voice(
            q.n,
            playStart + q.t * beat,
            q.n.dur * beat,
            synth.volume / Math.sqrt(staffs.length),
          ),
        );
      end = Math.max(end, q.end);
    }
  function frame() {
    if (!playing) return;
    let t = Math.max(0, (audio.currentTime - playStart) / beat);
    paintPlayhead(Math.min(t, end));
    raf = requestAnimationFrame(frame);
  }
  frame();
  timer = setTimeout(stopAll, (end * beat + synth.release + 0.1) * 1000);
}
function paintPlayhead(t) {
  if (!layoutCache) return;
  let { v, X, layouts } = layoutCache,
    x = X(t),
    g = document.getElementById("playhead");
  if (!g) {
    g = svg("g", { id: "playhead", "pointer-events": "none" });
    let a = layouts[0].top - 18,
      b = layouts[layouts.length - 1].top + 58;
    g.append(
      svg("rect", {
        x: -7,
        y: a,
        width: 14,
        height: b - a,
        rx: 7,
        fill: "#47aaff",
        opacity: 0.24,
        class: "playglow",
      }),
      svg("line", {
        x1: 0,
        x2: 0,
        y1: a,
        y2: b,
        stroke: "#1689ed",
        "stroke-width": 2.5,
        opacity: 0.9,
      }),
    );
    v.append(g);
  }
  g.setAttribute("transform", `translate(${x} 0)`);
  let h = $("score");
  if (x * zoom > h.scrollLeft + h.clientWidth - 40 || x * zoom < h.scrollLeft)
    h.scrollLeft = Math.max(0, x * zoom - h.clientWidth * 0.25);
}
function pieces(n, t) {
  let cuts = events
    .filter((e) => e.type === "bar" && e.t > t + EPS && e.t < t + n.dur - EPS)
    .map((e) => e.t)
    .sort((a, b) => a - b);
  if (!cuts.length) return [{ t, den: n.den, dots: n.dots }];
  let out = [],
    start = t;
  for (let end of [...cuts, t + n.dur]) {
    let left = end - start;
    while (left > EPS) {
      let options = dens
        .flatMap((den) =>
          [0, 1, 2, 3].map((dots) => ({ den, dots, len: dur(den, dots) })),
        )
        .sort((a, b) => b.len - a.len);
      let v = options.find((v) => v.len <= left + EPS);
      if (!v) {
        out.push({ t: start, den: 128, dots: 0 });
        break;
      }
      out.push({ t: start, den: v.den, dots: v.dots });
      start += v.len;
      left = end - start;
    }
    start = end;
  }
  return out;
}
function staffExtents(s) {
  let min = -9,
    max = 49,
    beams = makeBeams(s);
  for (let q of timeline(s)) {
    let n = q.n;
    if (n.type === "rest") {
      min = Math.min(min, 0);
      max = Math.max(max, 44);
      continue;
    }
    let shift = octShift(s, n),
      ny = 40 - (n.d - shift - base(s)) * 5,
      bg = beams.get(q.j),
      up = bg ? bg.up : ny >= 20,
      sy = bg ? bg.sy : ny + (up ? -31 : 31);
    min = Math.min(min, ny - 10, n.den > 1 ? sy - 7 : ny - 10);
    max = Math.max(max, ny + 10, n.den > 1 ? sy + 7 : ny + 10);
    if (shift > 0 || n.tuplet) min = Math.min(min, ny - 49, -22);
    if (shift < 0) max = Math.max(max, ny + 49, 65);
  }
  return { above: Math.max(0, -min), below: Math.max(0, max - 40), beams };
}
function draw(follow) {
  let host = $("score"),
    old = host.scrollLeft,
    oldY = host.scrollTop,
    layouts = [],
    y = 10;
  for (let [i, s] of staffs.entries()) {
    let { above, below, beams } = staffExtents(s),
      comfort = Math.min(1, staffGap),
      gap = Math.max(10, (125 * staffGap - 40) / 2),
      padTop = Math.max(gap, (above + 5) * (i === 0 ? 1 : comfort)),
      padBottom = Math.max(
        gap,
        (below + 5) * (i === staffs.length - 1 ? 1 : comfort),
      ),
      h = padTop + 40 + padBottom;
    layouts.push({ top: y + padTop, y, h, beams });
    y += h;
  }
  let ev = events
    .slice()
    .sort((a, b) => a.t - b.t || (a.type === "bar" ? -1 : 1));
  let widths = ev.map((e) =>
    e.type === "key"
      ? Math.max(
          40,
          (signatureInfo(e.sig, e.scale || "ionian").symbols.length + 7) * 10 +
            12,
        )
      : 20,
  );
  let all = staffs.flatMap((s) => timeline(s));
  let end = Math.max(0, ...all.map((q) => q.end), ...ev.map((e) => e.t));
  let times = [
    ...new Set([
      0,
      end,
      ...all.flatMap((q) => pieces(q.n, q.t).map((p) => p.t)),
      ...ev.map((e) => e.t),
    ]),
  ].sort((a, b) => a - b);
  let positions = new Map(),
    xx = 140;
  for (let j = 0; j < times.length; j++) {
    if (j) xx += Math.max(30, (times[j] - times[j - 1]) * 72);
    positions.set(times[j], xx);
    for (let k = 0; k < ev.length; k++)
      if (Math.abs(ev[k].t - times[j]) < EPS) xx += widths[k];
  }
  function X(t) {
    let i = times.findIndex((v) => v >= t - EPS);
    if (i < 0) return xx + (t - end) * 72;
    let b = times[i],
      a = times[Math.max(0, i - 1)],
      p = positions.get(a),
      q = positions.get(b);
    let extra = ev.reduce(
      (sum, e, k) => sum + (Math.abs(e.t - b) < EPS ? widths[k] : 0),
      0,
    );
    if (Math.abs(t - b) < EPS) return q + extra;
    let start =
      p +
      ev.reduce(
        (sum, e, k) => sum + (Math.abs(e.t - a) < EPS ? widths[k] : 0),
        0,
      );
    return start + ((q - start) * (t - a)) / (b - a);
  }
  let w = Math.max(host.clientWidth / zoom - 8, xx + 90),
    v = svg("svg", {
      width: w * zoom,
      height: (y + 8) * zoom,
      viewBox: `0 0 ${w} ${y + 8}`,
    });
  host.textContent = "";
  host.append(v);
  layoutCache = { v, X, layouts, events: [], notes: [] };
  let target;
  function line(g, x1, y1, x2, y2, attrs = {}) {
    g.append(svg("line", { x1, y1, x2, y2, stroke: "#222", ...attrs }));
  }
  function box(g, x, y, w, h) {
    let r = svg("rect", {
      x,
      y,
      width: w,
      height: h,
      rx: 3,
      fill: "#2e8af0",
      "fill-opacity": 0.09,
      stroke: "#2374cc",
      "stroke-width": 1.8,
    });
    g.append(r);
    return r;
  }
  function sign(
    g,
    s,
    top,
    x,
    n,
    previous,
    scale = "ionian",
    prevScale = "ionian",
  ) {
    let info = signatureInfo(n, scale),
      syms = info.symbols.slice();
    if (previous !== undefined) {
      let old = signatureInfo(previous, prevScale).map;
      let cancel = [];
      for (let l = 0; l < 7; l++)
        if (
          old[l] !== 0 &&
          info.map[l] === 0 &&
          !syms.some((q) => q.l === l && q.a === 0)
        )
          cancel.push({ l, a: 0 });
      syms = [...cancel, ...syms];
    }
    let step = 10;
    syms.forEach(({ l, a }, j) => {
      let d = base(s) + 8;
      while (d % 7 !== l) d--;
      g.append(
        svg(
          "text",
          {
            x: x + j * step,
            y: top + 40 - (d - base(s)) * 5 + 5,
            "font-size": 19,
            "font-family": "Noto Music, Bravura, serif",
            fill: "#111",
          },
          accidentalGlyph(a),
        ),
      );
    });
  }
  // Draw every background before any foreground, so compressed staves cannot erase beams.
  for (let i = 0; i < staffs.length; i++) {
    let L = layouts[i];
    v.append(
      svg("rect", {
        x: 0,
        y: L.y,
        width: w,
        height: L.h,
        fill: i === active ? "#edf5ff" : "white",
      }),
    );
  }
  for (let i = 0; i < staffs.length; i++) {
    let s = staffs[i],
      L = layouts[i],
      top = L.top,
      bottom = top + 40,
      g = svg("g");
    v.append(g);
    for (let j = 0; j < 5; j++) line(g, 24, top + j * 10, w - 10, top + j * 10);
    let cy = bottom - (s.line - 1) * 10;
    if (s.clef === "C") {
      g.append(
        svg("path", {
          d: `M34 ${cy - 19} V${cy + 19} M39 ${cy - 19} V${cy + 19} M44 ${cy - 18} Q65 ${cy - 18} 48 ${cy - 3} L44 ${cy} L48 ${cy + 3} Q65 ${cy + 18} 44 ${cy + 18}`,
          fill: "none",
          stroke: "#111",
          "stroke-width": 3,
        }),
      );
    } else if (s.clef === "F") {
      g.append(
        svg("path", {
          d: `M36 ${cy} C29 ${cy - 17} 61 ${cy - 18} 57 ${cy} Q55 ${cy + 14} 34 ${cy + 22}`,
          fill: "none",
          stroke: "#111",
          "stroke-width": 3,
        }),
      );
      for (let k of [-5, 5])
        g.append(svg("circle", { cx: 64, cy: cy + k, r: 2.2, fill: "#111" }));
      g.append(svg("circle", { cx: 38, cy, r: 3.8, fill: "#111" }));
    } else {
      g.append(
        svg("path", {
          d: `M48 ${cy + 31} C64 ${cy + 34} 59 ${cy + 17} 52 ${cy - 10} C45 ${cy - 37} 62 ${cy - 43} 58 ${cy - 23} C56 ${cy - 8} 30 ${cy - 2} 34 ${cy + 10} C39 ${cy + 26} 65 ${cy + 15} 60 ${cy + 1} C55 ${cy - 12} 40 ${cy - 5} 43 ${cy + 5}`,
          fill: "none",
          stroke: "#111",
          "stroke-width": 2.6,
          "stroke-linecap": "round",
        }),
      );
    }
    sign(g, s, top, 72, s.sig, undefined, s.sigMode || "ionian");
    let current = s.sig,
      currentMode = s.sigMode || "ionian",
      measure = new Map(),
      ei = 0;
    function eventThrough(t) {
      while (ei < ev.length && ev[ei].t <= t + EPS) {
        let e = ev[ei],
          k = ei++,
          ex =
            positions.get(e.t) +
            ev
              .slice(0, k)
              .reduce(
                (sum, f, j) =>
                  sum + (Math.abs(f.t - e.t) < EPS ? widths[j] : 0),
                0,
              );
        if (e.type === "key") {
          sign(
            g,
            s,
            top,
            ex + 3,
            e.sig,
            current,
            e.scale || "ionian",
            currentMode,
          );
          current = e.sig;
          currentMode = e.scale || "ionian";
          layoutCache.events.push({ e, i, x: ex, w: widths[k] });
          if (e === eventSel)
            target = box(g, ex - 2, top - 12, widths[k] + 4, 64);
        }
        measure.clear();
      }
    }
    let selected = new Set(selectedNotes()),
      beamMap = L.beams;
    for (let q of timeline(s)) {
      let n = q.n,
        ps = pieces(n, q.t),
        shift = octShift(s, n),
        ny =
          n.type === "rest" ? top + 20 : bottom - (n.d - shift - base(s)) * 5;
      layoutCache.notes.push({ i, j: q.j, t: q.t, x: X(q.t), y: ny });
      for (let k = 0; k < ps.length; k++) {
        let p = ps[k],
          x = X(p.t);
        eventThrough(p.t);
        if (n.type === "rest") {
          restArt(g, x, ny, p.den, p.dots, "#111");
          if (n.tuplet && k === 0 && q.j % n.tuplet === 0)
            g.append(
              svg(
                "text",
                { x, y: top - 8, "font-size": 12, "text-anchor": "middle" },
                n.tuplet,
              ),
            );
          if (selected.has(n)) target = box(g, x - 15, ny - 22, 34, 44);
          continue;
        }
        let expected = measure.has(n.d)
          ? measure.get(n.d)
          : acc(n.d, current, currentMode);
        if (k === 0 && n.a !== expected) {
          let glyph =
            n.a === 0
              ? "♮"
              : n.a === 2
                ? "𝄪"
                : n.a === -2
                  ? "𝄫"
                  : (n.a > 0 ? "♯" : "♭").repeat(Math.abs(n.a));
          g.append(
            svg(
              "text",
              {
                x: x - 12,
                y: ny + 5,
                "text-anchor": "end",
                "font-size": 19,
                "font-family": "Noto Music, Bravura, serif",
                fill: "#111",
              },
              glyph,
            ),
          );
          measure.set(n.d, n.a);
        }
        for (let ly = top - 10; ly >= ny; ly -= 10)
          line(g, x - 10, ly, x + 10, ly);
        for (let ly = bottom + 10; ly <= ny; ly += 10)
          line(g, x - 10, ly, x + 10, ly);
        if (shift) {
          g.append(
            svg(
              "text",
              {
                x: x,
                y:
                  shift > 0
                    ? Math.min(top - 13, ny - 38)
                    : Math.max(bottom + 17, ny + 38),
                "font-size": 11,
                "font-style": "italic",
                "text-anchor": "middle",
                fill: "#333",
              },
              Math.abs(shift) === 7
                ? shift > 0
                  ? "8va"
                  : "8vb"
                : shift > 0
                  ? "15ma"
                  : "15mb",
            ),
          );
        }
        let bg = ps.length === 1 ? beamMap.get(q.j) : null,
          up = bg ? bg.up : ny >= top + 20,
          dir = up ? -1 : 1,
          sx = x + (up ? 6 : -6),
          sy = bg ? top + bg.sy : ny + dir * 31;
        g.append(
          svg("ellipse", {
            cx: x,
            cy: ny,
            rx: 7,
            ry: 4.4,
            fill: p.den <= 2 ? "white" : "#111",
            stroke: "#111",
            "stroke-width": 1.5,
            transform: `rotate(-18 ${x} ${ny})`,
          }),
        );
        if (p.den > 1) line(g, sx, ny, sx, sy, { "stroke-width": 1.5 });
        for (let f = 0; !bg && f < Math.max(0, Math.log2(p.den) - 2); f++) {
          let fy = sy - dir * f * 5;
          g.append(
            svg("path", {
              d: `M${sx} ${fy} q${up ? 12 : -12} ${-dir * 6} ${up ? 5 : -5} ${-dir * 13}`,
              fill: "none",
              stroke: "#111",
              "stroke-width": 2,
            }),
          );
        }
        for (let j = 0; j < p.dots; j++)
          g.append(
            svg("circle", {
              cx: x + 12 + j * 4,
              cy: Math.abs((ny - bottom) % 10) < EPS ? ny - 5 : ny,
              r: 1.6,
              fill: "#111",
            }),
          );
        if (k < ps.length - 1) {
          let nx = X(ps[k + 1].t),
            ty = ny + (up ? 8 : -8);
          g.append(
            svg("path", {
              d: `M${x + 5} ${ty} Q${(x + nx) / 2} ${ty + (up ? 14 : -14)} ${nx - 5} ${ty}`,
              fill: "none",
              stroke: "#111",
              "stroke-width": 1.5,
            }),
          );
        }
        if (n.tuplet && k === 0 && q.j % n.tuplet === 0)
          g.append(
            svg(
              "text",
              {
                x,
                y: Math.min(top - 8, ny - 37),
                "font-size": 12,
                "text-anchor": "middle",
                fill: "#222",
              },
              n.tuplet,
            ),
          );
        if (selected.has(n))
          target = box(
            g,
            x - 12,
            Math.min(ny - 10, p.den > 1 ? sy - 4 : ny - 10),
            Math.max(28, 20 + p.dots * 4),
            p.den > 1 ? 45 : 20,
          );
      }
    }
    for (let bg of new Set(beamMap.values())) {
      let xs = bg.q.map((q) => X(q.t) + (bg.up ? 6 : -6));
      for (
        let level = 1;
        level <= Math.max(...bg.q.map((q) => Math.log2(q.n.den) - 2));
        level++
      ) {
        let yy = top + bg.sy + (bg.up ? 1 : -1) * (level - 1) * 5;
        for (let j = 0; j < xs.length; j++) {
          if (Math.log2(bg.q[j].n.den) - 2 < level) continue;
          let linked =
            j + 1 < xs.length && Math.log2(bg.q[j + 1].n.den) - 2 >= level;
          if (linked)
            line(g, xs[j], yy, xs[j + 1], yy, { "stroke-width": 3.5 });
          else if (j === 0 || Math.log2(bg.q[j - 1].n.den) - 2 < level)
            line(g, xs[j], yy, xs[j] + (j === xs.length - 1 ? -10 : 10), yy, {
              "stroke-width": 3.5,
            });
        }
      }
    }
    eventThrough(Infinity);
    if (i === active && mode === "insert") {
      let x = X(timeAt(s, pos)) - 15;
      target = svg("line", {
        x1: x,
        x2: x,
        y1: top - 10,
        y2: bottom + 10,
        stroke: "#2374cc",
        "stroke-width": 2.3,
        class: "caret",
      });
      g.append(target);
    }
  }
  let a = layouts[0].top,
    b = layouts[layouts.length - 1].top + 40;
  if (staffs.length > 1)
    v.append(
      svg("path", {
        d:
          S().join === "brace"
            ? `M22 ${a} Q7 ${a} 14 ${(a + b) / 2 - 8} Q14 ${(a + b) / 2} 5 ${(a + b) / 2} Q14 ${(a + b) / 2} 14 ${(a + b) / 2 + 8} Q7 ${b} 22 ${b}`
            : `M22 ${a} H12 V${b} H22`,
        fill: "none",
        stroke: "#111",
        "stroke-width": 2.5,
      }),
    );
  for (let k = 0; k < ev.length; k++) {
    let e = ev[k];
    if (e.type !== "bar") continue;
    let x =
      positions.get(e.t) +
      ev
        .slice(0, k)
        .reduce(
          (sum, f, j) => sum + (Math.abs(f.t - e.t) < EPS ? widths[j] : 0),
          0,
        );
    line(v, x, a, x, b, { "stroke-width": 1.8 });
    for (let i = 0; i < staffs.length; i++)
      layoutCache.events.push({ e, i, x: x - 6, w: 12 });
    if (eventSel === e) target = box(v, x - 7, a - 5, 14, b - a + 10);
  }
  if (range) {
    for (let [side, q] of [
      ["a", range.a],
      ["b", range.b],
    ]) {
      let x = X(q.t) + (side === "a" ? -13 : 13),
        yy = layouts[q.i].top + 55;
      let h = svg("g", { "data-handle": side, class: "rangehandle" });
      line(h, x, yy - 22, x, yy, { stroke: "#1689ed", "stroke-width": 3 });
      h.append(
        svg("circle", { cx: x, cy: yy, r: 17, fill: "transparent" }),
        svg("circle", {
          cx: x,
          cy: yy,
          r: 10,
          stroke: "white",
          "stroke-width": 2,
          fill: "#1689ed",
        }),
      );
      v.append(h);
    }
  }
  host.scrollLeft = old;
  host.scrollTop = oldY;
  if (follow && target) {
    let r = target.getBoundingClientRect(),
      h = host.getBoundingClientRect();
    if (r.right > h.right - 15) host.scrollLeft += r.right - h.right + 35;
    if (r.left < h.left + 5) host.scrollLeft -= h.left - r.left + 35;
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}
// Pointer-based range selection, manual panning, and pinch coexist.
let gesture = null,
  holdStaff = 0,
  pointers = new Map();
function point(e) {
  let r = layoutCache.v.getBoundingClientRect();
  return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
}
function nearest(e) {
  let p = point(e),
    i = layoutCache.layouts.findIndex((l) => p.y >= l.y && p.y < l.y + l.h);
  i = clamp(
    i < 0 ? (p.y < 0 ? 0 : staffs.length - 1) : i,
    0,
    staffs.length - 1,
  );
  let notes = layoutCache.notes.filter((q) => q.i === i);
  return (
    notes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0] || {
      i,
      j: 0,
      t: 0,
      x: layoutCache.X(0),
    }
  );
}
score.addEventListener("contextmenu", (e) => e.preventDefault());
score.addEventListener("pointerdown", (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  score.setPointerCapture(e.pointerId);
  if (pointers.size > 1) {
    clearTimeout(holdStaff);
    gesture = null;
    if (pointers.size === 2) {
      let [a, b] = [...pointers.values()];
      let dx = Math.abs(a.x - b.x),
        dy = Math.abs(a.y - b.y);
      pinch = {
        dx: Math.max(8, dx),
        dy: Math.max(8, dy),
        z: zoom,
        g: staffGap,
        vertical: dy > dx,
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
    }
    return;
  }
  let h = e.target.closest("[data-handle]")?.dataset.handle;
  if (h) e.preventDefault();
  gesture = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    left: score.scrollLeft,
    top: score.scrollTop,
    handle: h,
    moved: false,
  };
  score.setPointerCapture(e.pointerId);
  if (!h)
    holdStaff = setTimeout(() => {
      if (!gesture || gesture.moved) return;
      let q = nearest(e);
      active = q.i;
      pos = q.j;
      mode = "select";
      eventSel = null;
      range = { a: { i: q.i, t: q.t }, b: { i: q.i, t: q.t } };
      gesture.handle = "b";
      gesture.long = true;
      show();
      update();
    }, 450);
});
score.addEventListener("pointermove", (e) => {
  if (pointers.has(e.pointerId))
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    let [a, b] = [...pointers.values()];
    let dx = Math.abs(a.x - b.x),
      dy = Math.abs(a.y - b.y);
    if (pinch.vertical) {
      staffGap = clamp((pinch.g * dy) / pinch.dy, 0.55, 2.5);
      draw(false);
    } else {
      let r = score.getBoundingClientRect(),
        anchor = (score.scrollLeft + pinch.midX - r.left) / zoom;
      setZoom((pinch.z * dx) / pinch.dx);
      score.scrollLeft = anchor * zoom - (pinch.midX - r.left);
    }
    return;
  }
  if (!gesture || gesture.id !== e.pointerId || pointers.size > 1) return;
  let dx = e.clientX - gesture.x,
    dy = e.clientY - gesture.y;
  if (Math.hypot(dx, dy) > 8) {
    gesture.moved = true;
    clearTimeout(holdStaff);
  }
  if (gesture.handle && range) {
    e.preventDefault();
    let q = nearest(e),
      old = range[gesture.handle];
    if (old.i !== q.i || Math.abs(old.t - q.t) > EPS) {
      range[gesture.handle] = { i: q.i, t: q.t };
      update(false);
    }
  } else if (gesture.moved) {
    score.scrollLeft = gesture.left - dx;
    score.scrollTop = gesture.top - dy;
  }
});
score.addEventListener("pointerup", (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  clearTimeout(holdStaff);
  if (!gesture || gesture.id !== e.pointerId) return;
  let g = gesture;
  gesture = null;
  if (g.moved || g.long || g.handle) return;
  let p = point(e),
    q = nearest(e);
  active = q.i;
  range = null;
  let hit = layoutCache.events.find(
    (a) => a.i === active && p.x >= a.x && p.x <= a.x + a.w,
  );
  if (hit) {
    eventSel = hit.e;
    mode = "select";
  } else {
    eventSel = null;
    pos =
      mode === "select"
        ? q.j
        : clamp(q.j + (p.x > q.x ? 1 : 0), 0, S().notes.length);
  }
  show();
  update();
});
score.addEventListener("pointercancel", (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  clearTimeout(holdStaff);
  gesture = null;
});

function tupletRatio(n) {
  return n ? 2 ** Math.floor(Math.log2(n - 1)) / n : 1;
}
function octShift(s, n) {
  if (n.type === "rest") return 0;
  let delta = n.d - base(s);
  return delta > 18
    ? delta > 25
      ? 14
      : 7
    : delta < -10
      ? delta < -17
        ? -14
        : -7
      : 0;
}
function makeBeams(s) {
  let map = new Map(),
    group = [];
  function flush() {
    if (group.length > 1) {
      let ys = group.map((q) => 40 - (q.n.d - octShift(s, q.n) - base(s)) * 5),
        up = ys.reduce((a, b) => a + b, 0) / ys.length >= 20,
        bg = {
          q: group,
          up,
          sy: up ? Math.min(...ys) - 31 : Math.max(...ys) + 31,
        };
      group.forEach((q) => map.set(q.j, bg));
    }
    group = [];
  }
  for (let q of timeline(s)) {
    if (
      group.length &&
      events.some(
        (e) => e.t > group[group.length - 1].t + EPS && e.t <= q.t + EPS,
      )
    )
      flush();
    if (q.n.type === "rest" || q.n.den < 8 || pieces(q.n, q.t).length > 1) {
      flush();
      continue;
    }
    group.push(q);
    if (group.length >= beamSize) flush();
  }
  flush();
  return map;
}
function menu(title, values, fn, custom = true) {
  document.querySelector(".menu7")?.remove();
  let m = document.createElement("div");
  m.className = "menu7";
  let h = document.createElement("b");
  h.textContent = title;
  m.append(h, document.createElement("br"));
  for (let v of values) {
    let b = document.createElement("button");
    b.textContent = v;
    b.onclick = () => {
      fn(v);
      m.remove();
    };
    m.append(b);
  }
  if (custom) {
    let b = document.createElement("button");
    b.textContent = "…";
    b.onclick = () => {
      let n = Number(prompt("Custom number"));
      if (Number.isInteger(n) && n >= 2 && n <= 128) fn(n);
      m.remove();
    };
    m.append(b);
  }
  let c = document.createElement("button");
  c.textContent = "Cancel";
  c.onclick = () => m.remove();
  m.append(c);
  document.body.append(m);
}
let tb = button("tools", "/", "Tuplets", () =>
  menu(
    "Tuplet size (0 = off)",
    [0, ...Array.from({ length: 12 }, (_, i) => i + 2)],
    (n) => {
      tuplet = n;
      tb.textContent = n ? "/" + n : "/";
      for (let q of selectedNotes()) {
        q.tuplet = n;
        q.dur = dur(q.den, q.dots) * tupletRatio(n);
      }
      update();
    },
  ),
);
button("tools", "♫̅", "Beam group size", () =>
  menu(
    "Notes per beam group",
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    (n) => {
      beamSize = n;
      update();
    },
  ),
);
button("tools", "Inst", "Assign staff to instrument", () =>
  menu(
    "Instrument group",
    [...new Set(staffs.map((s) => s.instrument)), instrumentNext],
    (n) => {
      S().instrument = n;
      instrumentNext = Math.max(instrumentNext, n + 1);
      update();
    },
    false,
  ),
);
for (let [label, cls] of [
  ["↑", "up"],
  ["↓", "down"],
  ["←", "left"],
  ["→", "right"],
  ["⌫", "delete"],
  ["⌄", "hide"],
]) {
  let b = [...$("bottom").children].find((b) => b.textContent === label);
  if (b) b.classList.add(cls);
}

function pitchMidi(n) {
  return clamp(12 * (Math.floor(n.d / 7) + 1) + semi[n.d % 7] + n.a, 0, 127);
}
function vlq(n) {
  let a = [n & 127];
  while ((n >>= 7)) a.unshift((n & 127) | 128);
  return a;
}
function bytes(n, k) {
  return Array.from({ length: k }, (_, i) => (n >>> (8 * (k - i - 1))) & 255);
}
function encodeMidi(staffs, synth) {
  let ppq = 960,
    tracks = [],
    groups = [...new Set(staffs.map((s) => s.instrument))];
  function track(es) {
    es.sort((a, b) => a.t - b.t || a.order - b.order);
    let out = [],
      last = 0;
    for (let e of es) {
      out.push(...vlq(e.t - last), ...e.b);
      last = e.t;
    }
    out.push(0, 255, 47, 0);
    return [77, 84, 114, 107, ...bytes(out.length, 4), ...out];
  }
  tracks.push(
    track([
      {
        t: 0,
        order: 0,
        b: [255, 81, 3, ...bytes(Math.round(60000000 / synth.tempo), 3)],
      },
    ]),
  );
  groups.forEach((id, i) => {
    let ch = i % 15;
    if (ch >= 9) ch++;
    let es = [{ t: 0, order: 0, b: [192 | ch, 0] }];
    for (let s of staffs.filter((s) => s.instrument === id))
      for (let q of timeline(s)) {
        if (q.n.type === "rest") continue;
        let p = pitchMidi(q.n);
        es.push(
          { t: Math.round(q.t * ppq), order: 1, b: [144 | ch, p, 96] },
          { t: Math.round(q.end * ppq), order: 0, b: [128 | ch, p, 0] },
        );
      }
    tracks.push(track(es));
  });
  return new Uint8Array([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    1,
    ...bytes(tracks.length, 2),
    ...bytes(ppq, 2),
    ...tracks.flat(),
  ]);
}
function xmlKey(n, m = "ionian") {
  if (m === "ionian") return `<key><fifths>${n}</fifths></key>`;
  let syms = signatureInfo(n, m).symbols;
  return syms.length
    ? "<key>" +
        syms
          .map(
            (q) =>
              `<key-step>${letters[q.l]}</key-step><key-alter>${q.a}</key-alter>`,
          )
          .join("") +
        "</key>"
    : "<key><fifths>0</fifths></key>";
}
function encodeXML(staffs, events) {
  let div = 10080,
    groups = [...new Set(staffs.map((s) => s.instrument))],
    type = {
      1: "whole",
      2: "half",
      4: "quarter",
      8: "eighth",
      16: "16th",
      32: "32nd",
      64: "64th",
      128: "128th",
    },
    ticks = (t) => Math.round(t * div),
    end = Math.max(0, ...staffs.map((s) => timeAt(s, s.notes.length))),
    cuts = [
      ...new Set([
        0,
        ...events
          .filter((e) => e.type === "bar" && e.t > 0 && e.t < end)
          .map((e) => e.t),
        end,
      ]),
    ].sort((a, b) => a - b);
  if (cuts.length === 1) cuts.push(0);
  let xml =
    '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list>' +
    groups
      .map(
        (id, i) =>
          `<score-part id="P${i + 1}"><part-name>Instrument ${id}</part-name></score-part>`,
      )
      .join("") +
    "</part-list>";
  groups.forEach((id, i) => {
    let ss = staffs.filter((s) => s.instrument === id);
    xml += `<part id="P${i + 1}">`;
    for (let m = 0; m < cuts.length - 1; m++) {
      let a = cuts[m],
        b = cuts[m + 1],
        key = events
          .filter((e) => e.type === "key" && e.t <= a + EPS)
          .sort((x, y) => y.t - x.t)[0];
      xml += `<measure number="${m + 1}"><attributes><divisions>${div}</divisions>${xmlKey(key?.sig ?? ss[0].sig, key?.scale ?? ss[0].sigMode ?? "ionian")}<staves>${ss.length}</staves>${ss.map((s, j) => `<clef number="${j + 1}"><sign>${s.clef}</sign><line>${s.line}</line></clef>`).join("")}</attributes>`;
      ss.forEach((s, j) => {
        if (j && b > a)
          xml += `<backup><duration>${ticks(b) - ticks(a)}</duration></backup>`;
        let cursor = a;
        for (let q of timeline(s)) {
          let start = Math.max(q.t, a),
            stop = Math.min(q.end, b);
          if (stop <= start + EPS) continue;
          if (start > cursor + EPS)
            xml += `<forward><duration>${ticks(start) - ticks(cursor)}</duration><voice>${j + 1}</voice><staff>${j + 1}</staff></forward>`;
          let n = q.n,
            ts = n.type !== "rest" && q.t < a - EPS,
            te = n.type !== "rest" && q.end > b + EPS;
          xml += `<note>${n.type === "rest" ? "<rest/>" : `<pitch><step>${letters[n.d % 7]}</step><alter>${n.a}</alter><octave>${Math.floor(n.d / 7)}</octave></pitch>`}<duration>${ticks(stop) - ticks(start)}</duration>${ts ? '<tie type="stop"/>' : ""}${te ? '<tie type="start"/>' : ""}<voice>${j + 1}</voice>${!ts && !te ? `<type>${type[n.den]}</type>${"<dot/>".repeat(n.dots)}${n.tuplet ? `<time-modification><actual-notes>${n.tuplet}</actual-notes><normal-notes>${2 ** Math.floor(Math.log2(n.tuplet - 1))}</normal-notes></time-modification>` : ""}` : ""}<staff>${j + 1}</staff>${ts || te ? `<notations>${ts ? '<tied type="stop"/>' : ""}${te ? '<tied type="start"/>' : ""}</notations>` : ""}</note>`;
          cursor = stop;
        }
        if (cursor < b - EPS)
          xml += `<forward><duration>${ticks(b) - ticks(cursor)}</duration><voice>${j + 1}</voice><staff>${j + 1}</staff></forward>`;
      });
      xml += "</measure>";
    }
    xml += "</part>";
  });
  return xml + "</score-partwise>";
}
button("tools", "Export", "Export score", () => scoreFiles.exportCurrent());
refreshSigs();
rhythms(false);
function center(b) {
  let p = b.parentElement;
  p.scrollTo({
    left: b.offsetLeft - p.offsetLeft - (p.clientWidth - b.offsetWidth) / 2,
    behavior: "smooth",
  });
}
function show() {
  $("kb").hidden = false;
  $("score").focus({ preventScroll: true });
}
function hide() {
  $("kb").hidden = true;
  $("synth").hidden = true;
  document.querySelector(".modeMenu")?.remove();
  $("score").blur();
}
$("show").onclick = show;
document.addEventListener("pointerdown", (e) => {
  if (
    !e.target.closest(
      "#kb,#score,header,dialog,#synth,.modeMenu,.menu7,#zoomMenu",
    )
  )
    hide();
});
$("kb").addEventListener("mousedown", (e) => {
  if (e.target.closest("button")) e.preventDefault();
});
function update(follow = false) {
  let s = S();
  $("status").textContent =
    "Staff " +
    (active + 1) +
    " / " +
    staffs.length +
    " · Instrument " +
    s.instrument +
    " · " +
    keyNames[inputSig + 7] +
    " " +
    modes[inputMode][0] +
    " · " +
    (mode === "insert" ? "Insert" : "Select") +
    (s.clef === "C" ? " · C clef line " + s.line : "");
  for (let b of document.querySelectorAll(".sig"))
    b.classList.toggle("active", +b.dataset.n === inputSig);
  for (let c of ["G", "F", "C"]) $(c).classList.toggle("active", s.clef === c);
  $("mode").textContent = mode === "insert" ? "│" : "▣";
  $("mode").classList.toggle("active", mode === "select");
  $("mute").textContent = sound ? "♫" : "♪̸";
  $("keyMode").classList.toggle("active", keyMode);
  draw(follow);
  window.scoreFiles?.changed();
}
$("score").addEventListener("click", show);
document.addEventListener("keydown", (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.defaultPrevented ||
    e.target.matches("input,select,[role=slider]")
  )
    return;
  if (e.key === "Escape") {
    hide();
    return;
  }
  if ($("kb").hidden) return;
  let a = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
  }[e.key];
  if (a) {
    e.preventDefault();
    arrow(...a);
  } else if (e.key === "Backspace" || e.key === "Delete") {
    e.preventDefault();
    del();
  } else if (e.code === "Space") {
    e.preventDefault();
    bar();
  } else if (e.key === "Insert") {
    e.preventDefault();
    toggle();
  }
});
for (let r of document.querySelectorAll(".row:not(#pitches)"))
  r.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        r.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    },
    { passive: false },
  );
window.addEventListener("resize", () => {
  gridWidth();
  if (!$("synth").hidden) placePopup($("synth"), synthOpen);
  draw(false);
});
update();
requestAnimationFrame(() => {
  center(document.querySelector('.sig[data-n="0"]'));
  gridWidth();
  let p = $("pitches"),
    b = p.querySelector('[data-d="28"]');
  if (b) p.scrollLeft = Math.max(0, b.offsetLeft - p.clientWidth / 2);
  goLevel(duration, dots);
});
