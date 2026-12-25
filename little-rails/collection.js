import { picture } from "./pictures.js";
import { parts, custom, label } from "./track.js";
import { defaults, inventory, groups } from "./inventory.js";

export function setupCollection(kits, changed) {
  const panel = document.querySelector("#locker");
  const $ = (s) => panel.querySelector(s);
  const escape = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  let data = defaults(kits),
    draft;
  try {
    const saved = JSON.parse(localStorage.littleRailsStock);
    if (
      Array.isArray(saved?.sets) &&
      saved.extra &&
      typeof saved.extra === "object"
    ) {
      data = {
        sets: saved.sets.filter((id) => kits.some((k) => k.id === id)),
        extra: {},
      };
      for (const [k, v] of Object.entries(saved.extra))
        if (
          (custom(k) || Object.hasOwn(parts, k)) &&
          Number.isInteger(v) &&
          v >= 1 &&
          v <= 99
        )
          data.extra[k] = v;
    }
  } catch {}
  panel.innerHTML = `<div class="locker-body">
 <div class="locker-head"><button id="cancel">← Back</button><button id="done">Use collection</button></div>
 <h1>My collection</h1><p id="totals"></p>
 <div class="shelf"><h2>Train sets</h2><p>Choose the sets you own. Expand a set to see its contents.</p><div id="sets"></div></div>
 <div class="shelf"><h2>Loose pieces</h2><p>Add extra pieces from a set or enter your own measurements.</p>
 <div id="loose"></div>
 <form id="add"><label>Piece<select id="kind"><option value="s">Custom straight</option><option value="c">Custom 45° curve</option>
 <optgroup label="Giant Bean">${[..."ABCDEFGXYKVUNOPQR"].map((k) => '<option value="' + k + '">' + label(k) + "</option>").join("")}</optgroup>
 <optgroup label="BRIO">${[..."LSMHT"].map((k) => '<option value="' + k + '">' + label(k) + "</option>").join("")}</optgroup></select></label>
 <div class="measure"><label id="dimension"><span>Length (mm)</span><input id="mm" type="number" inputmode="numeric" min="50" max="400" value="108" required></label>
 <label>Quantity<input id="qty" type="number" inputmode="numeric" min="1" max="99" value="2" required></label>
 <button>Add</button></div><small id="hint"></small><p role="alert" id="limit"></p></form></div>
 <p>Custom pieces must fit your track, be at most 42 mm wide and have one peg and one socket. Flat loops use matching pairs. Giant Bean special layouts use the original kit’s geometry.</p>
 <p>Saved on this browser only. <button class="flat" id="reset-stock">Restore starter sets</button></p>
 </div>`;
  function totals() {
    const s = inventory(kits, draft);
    $("#totals").textContent =
      draft.sets.length +
      " sets · " +
      Object.values(s).reduce((a, b) => a + b, 0) +
      " track pieces and supports available to the builder";
  }
  function loose() {
    $("#loose").innerHTML = Object.entries(draft.extra)
      .map(
        ([k, v]) =>
          '<div class="line"><span>' +
          picture(k) +
          label(k) +
          '</span><input aria-label="' +
          label(k) +
          ' quantity" data-count="' +
          k +
          '" type="number" min="1" max="99" value="' +
          v +
          '"><button type="button" data-drop="' +
          k +
          '" aria-label="Remove ' +
          label(k) +
          '">×</button></div>',
      )
      .join("");
    for (const b of panel.querySelectorAll("[data-drop]"))
      b.onclick = () => {
        delete draft.extra[b.dataset.drop];
        loose();
      };
    for (const input of panel.querySelectorAll("[data-count]"))
      input.oninput = () => {
        if (input.valueAsNumber >= 1 && input.validity.valid) {
          draft.extra[input.dataset.count] = input.valueAsNumber;
          totals();
        }
      };
    totals();
  }
  function render() {
    $("#sets").innerHTML = kits
      .map(
        (
          kit,
          i,
        ) => `<div class="kit"><label class="pick"><input type="checkbox" data-set="${i}" ${draft.sets.includes(kit.id) ? "checked" : ""}>${escape(kit.name)}</label>
 <details><summary>${Object.values(kit.tracks).reduce((a, b) => a + b, 0)} usable pieces</summary>
 ${Object.entries(kit.tracks)
   .map(
     ([k, n]) =>
       '<div class="line">' +
       picture(k) +
       label(k) +
       "<b>× " +
       n +
       "</b></div>",
   )
   .join("")}
 <small>Other contents</small>${Object.entries(kit.other || {})
   .map(
     ([k, n]) => '<div class="line">' + escape(k) + "<b>× " + n + "</b></div>",
   )
   .join("")}<p>${escape(kit.accessories || "")}</p></details></div>`,
      )
      .join("");
    for (const b of panel.querySelectorAll("[data-set]"))
      b.onchange = () => {
        draft.sets = kits
          .filter(
            (_, i) => panel.querySelector('[data-set="' + i + '"]').checked,
          )
          .map((k) => k.id);
        totals();
      };
    loose();
  }
  $("#kind").onchange = () => {
    const c = $("#kind").value;
    $("#dimension").hidden = $("#mm").disabled = c !== "s" && c !== "c";
    $("#dimension span").textContent =
      c === "c" ? "Radius (mm)" : "Length (mm)";
    $("#mm").min = c === "c" ? 80 : 50;
    $("#mm").value = c === "c" ? 145 : 108;
    $("#hint").textContent =
      c === "c"
        ? "Use the centreline radius, 80–400 mm. Curves must be reversible."
        : c === "s"
          ? "Measure joint to joint, excluding the peg, 50–400 mm."
          : "";
  };
  $("#kind").onchange();
  $("#add").onsubmit = (e) => {
    e.preventDefault();
    const key =
      $("#kind").value +
      ($("#mm").disabled ? "" : String($("#mm").valueAsNumber));
    const n = (draft.extra[key] || 0) + $("#qty").valueAsNumber;
    if (n > 99) {
      $("#limit").textContent = "Maximum 99 loose pieces of each type.";
      return;
    }
    $("#limit").textContent = "";
    draft.extra[key] = n;
    loose();
  };
  $("#reset-stock").onclick = () => {
    draft = defaults(kits);
    render();
  };
  function exit() {
    history.replaceState(null, "", location.pathname + location.search);
    panel.hidden = true;
  }
  $("#cancel").onclick = exit;
  $("#done").onclick = () => {
    for (const el of panel.querySelectorAll("[data-count]")) {
      el.required = true;
      if (!el.reportValidity()) return;
    }
    data = draft;
    let ok = true;
    try {
      localStorage.littleRailsStock = JSON.stringify(data);
    } catch {
      ok = false;
    }
    exit();
    changed(inventory(kits, data), groups(kits, data), ok);
  };
  function open() {
    panel.hidden = location.hash !== "#collection";
    if (panel.hidden) return;
    draft = structuredClone(data);
    render();
    panel.scrollTop = 0;
  }
  window.addEventListener("hashchange", open);
  window.addEventListener("keydown", (e) => {
    if (!panel.hidden && e.key === "Escape") exit();
  });
  open();
  return { stock: inventory(kits, data), sections: groups(kits, data) };
}
