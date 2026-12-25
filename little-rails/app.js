import {
  createIcons,
  Box,
  Bookmark,
  Play,
  Pause,
  Plus,
  Minus,
  RotateCw,
  Scan,
  ChevronRight,
  ChevronLeft,
  Shuffle,
  X,
  Trash2,
} from "./vendor.js";
import {
  first,
  generate,
  solve,
  fits,
  label,
  possible,
  outline,
} from "./track.js";
import { picture } from "./pictures.js";
import { setupCollection } from "./collection.js";
import {parse} from "./vendor.js";
const response=await fetch(new URL("kits.yaml",import.meta.url))
if(!response.ok)throw Error("Catalogue unavailable")
const kits=parse(await response.text())
import { switchLoop, show, turn, reset, scale, play, draw } from "./scene.js";
const $ = (s) => document.querySelector(s),
  on = (id, fn) => ($("#" + id).onclick = fn);
const icons = () =>
  createIcons({
    icons: {
      Box,
      Bookmark,
      Play,
      Pause,
      Plus,
      Minus,
      RotateCw,
      Scan,
      ChevronRight,
      ChevronLeft,
      Shuffle,
      X,
      Trash2,
    },
  });
let current,
  saved = [],
  timer;
try {
  saved = JSON.parse(localStorage.littleRails || "[]").filter((k) => {
    try {
      return typeof k === "string" && k.length < 120 && !!solve(k);
    } catch {
      return false;
    }
  });
} catch {}
function title(key) {
  if (key.startsWith("@") && key.length === 3)
    return (
      ["Cedar", "River", "Willow", "Fox", "Maple", "Sunny", "Oak", "Pine"][
        key[2]
      ] + { 1: " Bridge", 6: " Tunnel", 7: " Junction" }[key[1]]
    );
  if (key === first) return "Pinewood Loop";
  let n = 0;
  for (let c of key) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  if (key.startsWith("@"))
    return (
      [
        "Cedar",
        "River",
        "Willow",
        "Fox",
        "Maple",
        "Sunny",
        "Oak",
        "Pine",
        "Robin",
        "Apple",
        "Cherry",
        "Moss",
        "Birch",
        "Acorn",
        "Clover",
        "Pebble",
      ][n % 16] +
      { 1: " Bridge", 6: " Tunnel", 7: " Junction" }[key[1]] +
      " " +
      (1 + (n % 99))
    );
  return (
    [
      "Willow",
      "Maple",
      "Honey",
      "Oak",
      "Sunny",
      "Pebble",
      "Apple",
      "Cedar",
      "Hazel",
      "Fox",
      "Acorn",
      "Birch",
      "Robin",
      "Cherry",
      "Moss",
      "Clover",
    ][n % 16] +
    " " +
    [
      "Valley",
      "Creek",
      "Meadow",
      "Grove",
      "Run",
      "Hollow",
      "Hill",
      "Junction",
      "Bend",
      "Brook",
      "Fields",
      "Springs",
    ][Math.floor(n / 16) % 12]
  );
}
function toast(t) {
  clearTimeout(timer);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 1900);
}
function refresh() {
  let yes = saved.includes(current?.half);
  $("#save").classList.toggle("active", yes);
  $("#save").title = yes ? "View saved layout" : "Save layout";
  $("#badge").hidden = !saved.length;
  $("#badge").textContent = saved.length;
}
let index = 0;
function step(change) {
  index = (index + change + current.path.length) % current.path.length;
  const p = current.path[index];
  $("#step").innerHTML =
    "<small>Piece " +
    (index + 1) +
    " of " +
    current.path.length +
    "</small>" +
    label(p.id) +
    (p.a > 0 ? " ↱ Right" : p.a < 0 ? " ↰ Left" : "");
  Array.from($("#labels").children).forEach((b, i) =>
    b.classList.toggle("selected", i === index),
  );
}
function guide(active) {
  $("#steps").hidden = $("#labels").hidden = !active;
  $("footer").hidden = $("#play").hidden = active;
  if (active) {
    index = 0;
    step(0);
  }
  reset();
}
on("prev", () => step(-1));
on("next", () => step(1));
on("finish", () => guide(false));
document.addEventListener("keydown", (e) => {
  if ($("#steps").hidden || $("dialog").open) return;
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "Escape") guide(false);
});
let recent = [];
try {
  const savedHistory = JSON.parse(localStorage.littleRailsRecent || "[]");
  if (Array.isArray(savedHistory))
    recent = savedHistory
      .filter(
        (item) =>
          typeof item?.shape === "string" && typeof item.key === "string",
      )
      .slice(0, 20);
} catch {}
function load(m) {
  recent = [
    { key: m.half, shape: outline(m) },
    ...recent.filter((item) => item.key !== m.half),
  ].slice(0, 20);
  try {
    localStorage.littleRailsRecent = JSON.stringify(recent);
  } catch {}
  if (current) guide(false);
  current = m;
  $("#empty").hidden = true;
  show(m);
  $("#route").hidden = m.loops?.length !== 2;
  $("#route").textContent = "Run tunnel loop";

  $("#name").textContent = title(m.half);
  $("#info").textContent = fits(m, stock)
    ? m.path.length + " steps · Build guide"
    : "Missing pieces · Build guide";
  refresh();
}
function store(keys) {
  try {
    localStorage.littleRails = JSON.stringify(keys);
    saved = keys;
    refresh();
    return true;
  } catch {
    toast("Storage unavailable");
    return false;
  }
}
function modal(name, html) {
  $("dialog h2").textContent = name;
  $("article").innerHTML = html;
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
  icons();
}
const line = (a, b) =>
  '<div class="line"><span>' + a + "</span><b>" + b + "</b></div>";
function library() {
  modal(
    "Saved layouts",
    saved.length
      ? saved
          .map(
            (k, i) =>
              '<div class="line"><button class="flat" data-open="' +
              i +
              '">' +
              title(k) +
              " · " +
              solve(k).path.length +
              '</button><button class="flat" title="Remove" data-remove="' +
              i +
              '"><i data-lucide="trash-2"></i></button></div>',
          )
          .join("") + "<small>Saved in this browser on this device.</small>"
      : "<p>Tap the bookmark beside Create layout to keep a favourite here.</p>",
  );
  document.querySelectorAll("[data-open]").forEach(
    (b) =>
      (b.onclick = () => {
        load(solve(saved[b.dataset.open]));
        $("dialog").close();
      }),
  );
  document.querySelectorAll("[data-remove]").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.textContent !== "Remove?") {
          b.textContent = "Remove?";
          return;
        }
        if (store(saved.filter((_, i) => i !== +b.dataset.remove))) library();
      }),
  );
}
on("saved", library);
on("save", () => {
  if (saved.includes(current.half)) library();
  else if (store([current.half, ...saved])) toast("Layout saved");
});
on("close", () => $("dialog").close());
$("dialog").onclick = (e) => {
  if (e.target === $("dialog")) $("dialog").close();
};
let required = [];
try {
  const raw = localStorage.littleRailsRequired || "";
  const ids = raw.startsWith("[") ? JSON.parse(raw) : [...raw];
  if (Array.isArray(ids))
    required = [...new Set(ids.filter((id) => typeof id === "string"))];
} catch {}
function filters() {
  $("#filters").textContent = required.length
    ? "Include · " + required.length
    : "Include pieces";
}
function saveFilters(ids) {
  required = ids;
  filters();
  try {
    localStorage.littleRailsRequired = JSON.stringify(ids);
  } catch {
    toast("Selection saved for this session only");
  }
}
filters();
on("route", () => {
  $("#route").textContent = switchLoop()
    ? "Run bridge loop"
    : "Run tunnel loop";
  if ($("#play").title === "Run train") $("#play").click();
});
function edit() {
  location.hash = "collection";
}
on("collection", edit);
on("edit-empty", edit);
function choose() {
  const next = generate(current?.half, required, stock, recent);
  if (!next) {
    if (required.length) {
      openPicker();
      return;
    }
    $("#empty").hidden = false;
    return;
  }
  if (next.half === current?.half)
    toast("Only one layout fits this collection");
  load(next);
}
function reconcile() {
  const kept = required.filter((id) => stock[id] > 0);
  if (
    required.length &&
    (kept.length !== required.length || !possible(stock, kept))
  ) {
    saveFilters(possible(stock, kept) ? kept : []);
    toast("Selection updated to fit your collection");
  }
}
let { stock, sections } = setupCollection(kits, (updated, groups, ok) => {
  stock = updated;
  sections = groups;
  reconcile();
  if (
    !current ||
    !fits(current, stock) ||
    !$("#empty").hidden ||
    !required.every((k) => current.count[k])
  )
    choose();
  else load(current);
  if (!ok) toast("Storage unavailable · session only");
});
reconcile();
on("create", choose);
on("filters", openPicker);
function openPicker() {
  modal(
    "Include pieces",
    `<div id="picker">
 <p>Tick each type you want in every build. Other pieces can still be used.</p>
 <div id="rows"></div>
 <div id="selection">
 <div class="selection-line"><strong aria-live="polite" id="summary"></strong><button class="flat" id="clear">Clear all</button></div>
 <small role="status" id="reason"></small>
 <button id="apply">Create layout</button>
 </div></div>`,
  );
  const inputs = [];
  for (const { name, ids } of sections) {
    const heading = document.createElement("h3");
    heading.textContent = name;
    $("#rows").append(heading);
    for (const id of ids) {
      const row = document.createElement("label");
      row.className = "pick";
      row.innerHTML =
        '<input type="checkbox">' + picture(id) + "<span></span><b></b>";
      row.querySelector("span").textContent = label(id);
      row.querySelector("b").textContent = "× " + stock[id];
      const input = row.querySelector("input");
      input.value = id;
      input.checked = required.includes(id);
      input.disabled = !possible(stock, [id]);
      if (input.disabled) {
        const note = document.createElement("small");
        note.textContent = "Needs more matching track";
        row.querySelector("span").append(note);
      }
      inputs.push(input);
      $("#rows").append(row);
    }
  }
  function choices() {
    return inputs.filter((input) => input.checked).map((input) => input.value);
  }
  function update() {
    const selected = choices();
    const valid = possible(stock, selected);
    $("#summary").textContent = selected.length
      ? selected.length + " selected"
      : "Any pieces";
    $("#clear").disabled = !selected.length;
    $("#apply").disabled = !valid;
    $("#reason").textContent = valid
      ? ""
      : selected.length
        ? "No supported loop fits this combination. Untick a piece or choose tracks from one family."
        : "Add more matching track in My collection.";
  }
  $("#rows").onchange = update;
  on("clear", () => {
    for (const input of inputs) input.checked = false;
    update();
  });
  on("apply", () => {
    const ids = choices();
    const next = generate(current?.half, ids, stock, recent);
    if (!next) {
      $("#reason").textContent =
        "Couldn’t close this layout. Try fewer required pieces.";
      return;
    }
    saveFilters(ids);
    $("dialog").close();
    load(next);
  });
  update();
}
on("guide", () => {
  const city = current.loops;
  const instructions = city
    ? "<p>Assemble H and I at the centre. Start each circuit there. " +
      (current.bridge
        ? "Take the straight branch of E using R at the crossing. Place the five O supports after K, the B beyond P, both raised A curves and the raised C. "
        : "") +
      (current.lower
        ? "Start at I toward the turntable and align N diagonally with F. "
        : "") +
      (city.length === 2
        ? "Pass the tunnel circuit underneath the high end of L. "
        : "") +
      "Match the connector directions on the Giant Bean sheet.</p>"
    : "<p>Start at 1 with the peg facing forward. Follow the numbers clockwise. Turn left or right as viewed from the train.</p>";

  let photo = !!current.count.A;
  modal(
    title(current.half),
    "<p>" +
      (fits(current, stock)
        ? "Gather these pieces from your collection."
        : "This saved layout needs more pieces than you currently have.") +
      "</p>" +
      Object.entries(current.count)
        .map(([k, v]) =>
          line(
            picture(k) + label(k),
            "× " +
              v +
              ((stock[k] || 0) < v
                ? " · missing " + (v - (stock[k] || 0))
                : ""),
          ),
        )
        .join("") +
      instructions +
      '<button id="numbers">' +
      ($("#labels").hidden ? "Show" : "Hide") +
      " piece numbers</button><details open><summary>Build order</summary>" +
      current.path
        .map((p, i) =>
          line(
            i + 1 + ". " + label(p.id),
            p.a > 0 ? "Right" : p.a < 0 ? "Left" : "Straight",
          ),
        )
        .join("") +
      "</details><details><summary>How the loop fits</summary><p>" +
      (city
        ? "Based on the Giant Bean box and plan. Each circuit closes in the model. Lengths and heights are estimates. Matching runs on opposite sides cancel each other’s displacement. Check the fit and headroom with your pieces. "
        : "Each half turns 180°. Repeating it cancels the displacement. Assumes reversible 45° curves, 42 mm maximum width and matching connectors. " +
          (photo
            ? "Assumed ranges in mm are A radius 90–230, B length 50–110 and C length 110–220. "
            : "")) +
      "Scenery is illustrative. Check physical clearance as you build.</p></details><small>Drag to rotate · Scroll or pinch to zoom · Shift-drag to pan</small>",
  );
  on("numbers", () => {
    $("dialog").close();
    guide(true);
  });
});
on("turn", turn);
on("fit", reset);
on("plus", () => scale(1.2));
on("minus", () => scale(1 / 1.2));
on("play", () => {
  let run = play();
  $("#play").innerHTML =
    '<i data-lucide="' + (run ? "pause" : "play") + '"></i>';
  $("#play").title = run ? "Pause train" : "Run train";
  icons();
});
icons();
choose();
