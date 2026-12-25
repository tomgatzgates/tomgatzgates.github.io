// Lengths in mm. Photo kit dimensions are illustrative. Uppercase curves turn right.
export const parts = {
  E: ["E · Switch", 1, 120],
  F: ["F · Double peg", 1, 60],
  G: ["G · Double socket", 1, 60],
  X: ["H · Crossing", 1, 115],
  Y: ["I · Crossing", 1, 115],
  K: ["K · Curved climb", 1, 225],
  V: ["L · Down ramp", 1, 218],
  U: ["M · Tunnel", 1, 215],
  N: ["N · Turntable", 1, 160],
  O: ["O · Support", 5],
  P: ["P · Bridge", 1, 270],
  Q: ["Q · Level crossing", 1, 138],
  R: ["R · Connector", 1],
  A: ["A · Curve", 18, 145],
  B: ["B · Short straight", 7, 60],
  C: ["C · Medium straight", 6, 145],
  D: ["D · Long straight", 1, 210],
  L: ["Large curve", 6, 216],
  S: ["Small curve", 2, 90],
  M: ["Medium straight", 2, 144],
  H: ["Short straight", 4, 108],
  T: ["Mini straight", 2, 54],
};
// Custom pieces use self-describing IDs so bookmarks survive inventory edits.
export function custom(id) {
  if (!/^[cs]\d{2,3}$/.test(id)) return false;
  const n = Number(id.slice(1));
  return n >= (id[0] === "c" ? 80 : 50) && n <= 400;
}
export function label(id) {
  if (!custom(id)) return parts[id][0];
  return id[0] === "c"
    ? "45° curve · R" + id.slice(1) + " mm"
    : "Straight · " + id.slice(1) + " mm";
}
export function piece(c) {
  if (custom(c)) {
    const a = c[0] === "c" ? Math.PI / 4 : 0;
    return { id: c, a, len: Number(c.slice(1)) * (a || 1) };
  }
  const id = c.toUpperCase(),
    r = parts[id][2],
    a = "ALS".includes(id) ? (Math.PI / 4) * (c === id ? 1 : -1) : 0;
  return { id, a, len: a ? (r * Math.PI) / 4 : r };
}
export function point(p, t) {
  let a = p.dir + p.a * t,
    k = p.a ? p.len / p.a : 0;
  return {
    x:
      p.x + (k ? k * (Math.sin(a) - Math.sin(p.dir)) : p.len * t * Math.cos(a)),
    z:
      p.z + (k ? k * (Math.cos(p.dir) - Math.cos(a)) : p.len * t * Math.sin(a)),
    y: (p.y || 0) + (p.rise || 0) * t * t * (3 - 2 * t),
    pitch: Math.atan(((p.rise || 0) * 6 * t * (1 - t)) / p.len),
    dir: a,
  };
}
export function solve(half) {
  if (half.startsWith("@")) return city(half);
  const encoded = half.startsWith("!");
  const seq = encoded ? half.slice(1).split(",") : [...half];
  if (
    !half ||
    seq.length > 20 ||
    (encoded
      ? seq.some((c) => !custom(c) && !/^[AaBCDLlSsMHT]$/.test(c)) ||
        (seq.some((c) => /^[AaBCD]$/.test(c)) &&
          seq.some((c) => /^[LlSsMHT]$/.test(c)))
      : !/^[AaBCD]+$|^[LlSsMHT]+$/.test(half))
  )
    throw Error("Unknown or mixed kit");
  let count = {},
    path = [],
    end = { x: 0, z: 0, dir: 0 },
    total = 0;
  for (let c of [...seq, ...seq]) {
    let p = { ...piece(c), ...end, start: total };
    count[p.id] = (count[p.id] || 0) + 1;
    if (!encoded && count[p.id] > parts[p.id][1]) throw Error("Out of stock");
    path.push(p);
    end = point(p, 1);
    total += p.len;
  }
  if (Math.abs(end.dir - 2 * Math.PI) > 1e-8 || Math.hypot(end.x, end.z) > 1e-6)
    throw Error("Open");
  // Displacement between two fixed fractions of pieces is affine in the
  // dimensions. For each sample pair, project it onto the nominal separation
  // vector. The minimum projection over a box occurs at one of its corners.
  const limits = { A: [90, 230], B: [50, 110], C: [110, 220] };
  const corners = count.A
    ? Array.from({ length: 8 }, (_, i) => ({
        A: limits.A[i & 1],
        B: limits.B[(i >> 1) & 1],
        C: limits.C[i >> 2],
      }))
    : [];
  let origins = corners.map(() => ({ x: 0, z: 0 }));
  let samples = path.map((p) => {
    let extremes = corners.map((sizes, k) => {
      let variant = {
        ...p,
        ...origins[k],
        dir: p.dir,
        len: sizes[p.id] ? sizes[p.id] * (Math.abs(p.a) || 1) : p.len,
      };
      origins[k] = point(variant, 1);
      return variant;
    });
    let n = Math.ceil(Math.max(p.len, ...extremes.map((e) => e.len)) / 6);
    return Array.from({ length: n + 1 }, (_, i) => ({
      ...point(p, i / n),
      bounds: extremes.map((e) => point(e, i / n)),
    }));
  });
  // Each centreline point is within 3 mm of a sample. A gap >48 mm
  // therefore separates 42 mm roadbeds even between sample locations.
  for (let i = 0; i < path.length; i++)
    for (let j = i + 2; j < path.length; j++) {
      if (!i && j === path.length - 1) continue;
      for (let a of samples[i])
        for (let b of samples[j]) {
          let x = a.x - b.x,
            z = a.z - b.z,
            threshold = 48.00001 * Math.sqrt(x * x + z * z);
          if (x * x + z * z <= threshold) throw Error("Overlap");
          for (let k = 0; k < corners.length; k++) {
            let u = a.bounds[k],
              v = b.bounds[k];
            if (x * (u.x - v.x) + z * (u.z - v.z) <= threshold)
              throw Error("Uncertain clearance");
          }
        }
    }
  let all = samples.flat(),
    xs = all.map((p) => p.x),
    zs = all.map((p) => p.z);
  let dx = (Math.max(...xs) + Math.min(...xs)) / 2,
    dz = (Math.max(...zs) + Math.min(...zs)) / 2;
  for (let p of path) {
    p.x -= dx;
    p.z -= dz;
  }
  function at(s) {
    s = ((s % total) + total) % total;
    let p = path.findLast((p) => p.start <= s) || path[0];
    return point(p, (s - p.start) / p.len);
  }
  return { path, count, at, total, half };
}
export const first = "CCBCBAAAaaAAAB";
function shuffled(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export function fits(model, stock) {
  return Object.entries(model.count).every(([k, v]) => v <= (stock[k] || 0));
}
// A pair of equal runs, traversed in opposite directions, cancels exactly.
// Keep the elevated span and both approaches to the underpass unchanged.
function randomInt(n) {
  return Math.floor(Math.random() * n);
}
// The key stores every choice, including where the runs enter the circuit.
// Each extra curve pair is one left and one right, preserving the exit bearing.
function cityDraw(key, stock) {
  const base = cityPlans.get(key).count;
  const spare = (id) => Math.min(parts[id][1], stock[id] || 0) - base[id];
  const x = [],
    y = [];
  function add(...pieces) {
    const target = key[1] === "1" || randomInt(2) ? x : y;
    target.push(...pieces);
  }
  const bends = Math.floor(spare("A") / 4);
  for (let i = 0, n = randomInt(bends + 1); i < n; i++) add("A", "a");
  for (const k of ["B", "C"])
    for (let i = 0, n = randomInt(Math.floor(spare(k) / 2) + 1); i < n; i++)
      add(k);
  // Encode only choices that actually alter the build.
  const code =
    randomInt(2) +
    (key[1] === "1"
      ? 0
      : 2 * randomInt(6) +
        (y.length ? 12 * randomInt(4) : 0) +
        (x.length ? 48 * randomInt(2) : 0));
  return (
    key.slice(0, 2) +
    ":" +
    code +
    ":" +
    shuffled(x).join("") +
    ":" +
    shuffled(y).join("")
  );
}
// Treat rotations, mirrored builds and reordered straights as the same outline.
export function outline(model) {
  return (model.loops || [{ route: model.path }])
    .map(({ route }) => {
      const start = route.findIndex((p) => p.a);
      const tokens = [];
      let straight = 0;
      for (let i = 0; i < route.length; i++) {
        const p = route[(start + i) % route.length];
        if (!p.a) {
          straight += p.len;
          continue;
        }
        if (straight) tokens.push(Math.round(straight));
        straight = 0;
        tokens.push(
          (p.a < 0 ? "-" : "+") +
            Math.round(p.len / Math.abs(p.a)) +
            "r" +
            Math.round((180 * Math.abs(p.a)) / Math.PI),
        );
      }
      if (straight) tokens.push(Math.round(straight));
      const variants = [];
      for (const seq of [tokens, [...tokens].reverse()])
        for (let i = 0; i < seq.length; i++)
          variants.push(seq.slice(i).concat(seq.slice(0, i)).join("."));
      return variants.sort()[0];
    })
    .join("/");
}
const cityPlans = new Map();
function options(stock, required) {
  if (!cityPlans.size) {
    for (const key of ["@10", "@60", "@70"])
      cityPlans.set(key, { count: city(key).count });
  }
  const cities = [];
  for (const [key, plan] of cityPlans) {
    if (required.every((k) => plan.count[k] > 0) && fits(plan, stock))
      cities.push(key);
  }
  const extras = Object.keys(stock).filter(custom);
  const pools = [];
  // Reserve a pair of every requested type before drawing optional pieces.
  for (const family of ["ABCD", "LSMHT"]) {
    const curves = [],
      lines = [],
      mustCurve = [],
      mustLine = [];
    for (const id of [...family, ...extras]) {
      const n = Math.min(16, Math.floor((stock[id] || 0) / 2));
      if (!n) continue;
      const curve = piece(id).a !== 0;
      const reserve = required.includes(id);
      if (reserve) (curve ? mustCurve : mustLine).push(id);
      (curve ? curves : lines).push(...Array(n - Number(reserve)).fill(id));
    }
    if (
      mustCurve.length + mustLine.length !== required.length ||
      mustCurve.length > 4 ||
      mustCurve.length + curves.length < 4 ||
      mustLine.length > 16
    )
      continue;
    pools.push({ curves, lines, mustCurve, mustLine });
  }
  return { cities, pools };
}
export function possible(stock, required) {
  const { cities, pools } = options(stock, required);
  return !!(cities.length || pools.length);
}
export function generate(
  last,
  required = [],
  stock = Object.fromEntries(
    Object.entries(parts).map(([id, p]) => [id, p[1]]),
  ),
  history = [],
) {
  // Accept legacy single-letter filter strings as well as measured IDs.
  const ids =
    typeof required === "string" && custom(required)
      ? [required]
      : [...new Set(required)];
  const { cities, pools } = options(stock, ids);
  const recent = history.slice(0, 20);
  if (last && recent[0]?.key !== last)
    recent.unshift({ key: last, shape: outline(solve(last)) });
  // More recent outlines get a higher penalty. Break ties by exact sequence.
  function rank(key, shape) {
    const seen = recent.findIndex((item) => item.shape === shape);
    const exact = recent.findIndex((item) => item.key === key);
    return (seen < 0 ? 0 : 30 - seen) * 100 + (exact < 0 ? 0 : 30 - exact);
  }
  shuffled(cities);
  shuffled(pools);
  let repeat = null,
    bestRank = Infinity;
  function consider(result) {
    if (!fits(result, stock) || !ids.every((k) => result.count[k] > 0))
      return false;
    const penalty = rank(result.half, outline(result));
    if (penalty < bestRank) {
      repeat = result;
      bestRank = penalty;
    }
    return penalty === 0;
  }
  const drawCity = cities.length && (!pools.length || Math.random() < 0.38);
  if (drawCity) {
    for (let i = 0; i < (pools.length ? 5 : 18); i++) {
      const base = cities[i % cities.length];
      try {
        if (consider(city(cityDraw(base, stock)))) return repeat;
      } catch {
        /* Reject crossings or insufficient clearance. */
      }
    }
    if (!repeat) consider(city(cities[0]));
  }
  for (let n = 0; pools.length && n < 45; n++) {
    const { curves, lines, mustCurve, mustLine } = pools[n % pools.length];
    const remaining = shuffled(curves.slice());
    let seq = shuffled([
      ...mustCurve,
      ...remaining.splice(0, 4 - mustCurve.length),
    ]);
    if (n < 32) {
      // Only borrow available pairs. The four initial turns give 180°.
      const available = curves.length + mustCurve.length - 4;
      const extras = Math.min(
        3,
        Math.floor(available / 2),
        Math.floor((16 - mustLine.length) / 2),
      );
      const reversible = remaining.filter((k) => !custom(k));
      const pairs = randomInt(
        Math.min(extras, Math.floor(reversible.length / 2)) + 1,
      );
      for (let i = 0; i < pairs; i++)
        seq.push(reversible[2 * i], reversible[2 * i + 1].toLowerCase());
      shuffled(seq);
    }
    const limit = Math.min(7, 20 - seq.length - mustLine.length, lines.length);
    const extra = n >= 40 || !limit ? 0 : 1 + Math.floor(Math.random() * limit);
    for (const line of shuffled([
      ...mustLine,
      ...shuffled(lines.slice()).slice(0, extra),
    ]))
      seq.splice(Math.floor(Math.random() * seq.length), 0, line);
    const key =
      seq.some(custom) ||
      seq.some(
        (c) =>
          seq.filter((k) => k.toUpperCase() === c.toUpperCase()).length * 2 >
          parts[c.toUpperCase()][1],
      )
        ? "!" + seq.join(",")
        : seq.join("");
    try {
      const result = solve(key);
      if (consider(result)) return result;
      if (n >= 11 && repeat) break;
      if (
        !lines.length &&
        !mustLine.length &&
        new Set(seq).size === 1 &&
        curves.length + mustCurve.length === 4 &&
        pools.length === 1
      )
        break;
    } catch {}
  }
  if (!drawCity && cities.length) consider(city(cities[0]));
  return repeat;
}

// Two circuits traced from Giant Bean's plan. X and Y stack at the origin.
// Illustrative dimensions, not manufacturer measurements. Preserve each
// straight run by permuting its pieces, or extend opposite sides equally.
function city(half) {
  const legacy = /^@(?:1[0-5]|[67][0-7])$/.test(half);
  if (!legacy && !/^@[167]:[0-9]{1,2}:[AaBC]{0,10}:[AaBC]{0,10}$/.test(half))
    throw Error("Unknown plan");
  const [, code, x, y] = half.split(":");
  const mask = +half[1],
    v = legacy ? +half[2] : +code,
    bridge = !!(mask & 1),
    lower = !!(mask & 2);

  const path = [],
    loops = [],
    count = {};
  function take(id, n = 1) {
    count[id] = (count[id] || 0) + n;
    if (count[id] > parts[id][1]) throw Error("Out of stock " + id);
  }
  function loop(seq, start) {
    let pos = start,
      total = 0,
      route = [];
    for (let c of seq) {
      let id = c.toUpperCase(),
        a =
          c === "K"
            ? Math.PI / 2
            : c === "A"
              ? Math.PI / 4
              : c === "a"
                ? -Math.PI / 4
                : 0;
      let len = (id === "C" ? 115 : parts[id][2]) * (Math.abs(a) || 1);
      // Resolve the return straights from the two diagonal connections at N.
      const diagonal = (160 + 60) / Math.SQRT2;
      if (id === "D") len = diagonal + 115 - 60;
      if (id === "U") len = diagonal;
      let p = {
        ...pos,
        id,
        a,
        len,
        start: total,
        rise: id === "K" ? 98 : id === "V" ? -98 : 0,
        loop: loops.length,
      };
      take(id);
      path.push(p);
      route.push(p);
      total += len;
      pos = point(p, 1);
    }
    if (
      Math.hypot(pos.x - start.x, pos.z - start.z, pos.y) > 1e-5 ||
      Math.abs(pos.dir - start.dir - 2 * Math.PI) > 1e-6
    )
      throw Error("Open " + JSON.stringify(pos));
    loops.push({
      route,
      total,
      at(s) {
        s = ((s % total) + total) % total;
        let p = route.findLast((p) => p.start <= s) || route[0];
        return point(p, (s - p.start) / p.len);
      },
    });
  }
  if (bridge) {
    const extra = lower ? "" : legacy ? ["", "B", "C"][v >> 1] : x;
    loop(
      "XEGAA" + extra + "CQKBPBAACV" + extra + "AA" + (v & 1 ? "BC" : "CB"),
      { x: 57.5, z: 0, y: 0, dir: Math.PI },
    );
    take("O", 5);
    take("R");
  }
  if (lower) {
    const along = legacy ? "" : x,
      across = legacy ? "" : y;
    const side = ["CUB", "BUC", "UCB", "CBU", "BCU", "UBC"][(v >> 1) % 6];
    const insert = Math.floor(v / 12) % 4;
    const bottom = v & 1 ? "DB" : "BD";
    loop(
      "YBANFAC" +
        along +
        "AA" +
        side.slice(0, insert) +
        across +
        side.slice(insert) +
        "AA" +
        (v >= 48 ? bottom + along : along + bottom) +
        "AA" +
        across,
      { x: 0, z: 57.5, y: 0, dir: -Math.PI / 2 },
    );
  }
  if (!lower) take("Y");
  if (!bridge) take("X");
  // Every sample is at most 3 mm along the horizontal path from the next
  // midpoint. Allow 5 mm of vertical uncertainty across a pair on the ramps.
  const sections = path.map((p) => {
    const n = Math.ceil(p.len / 6);
    return Array.from({ length: n + 1 }, (_, i) => point(p, i / n));
  });
  for (let i = 0; i < path.length; i++)
    for (let j = i + 1; j < path.length; j++) {
      const p = path[i],
        q = path[j],
        route = loops[p.loop].route;
      if (
        p.loop === q.loop &&
        (j === i + 1 || (p === route[0] && q === route.at(-1)))
      )
        continue;
      if (p.id === "X" && q.id === "Y") continue;
      for (const a of sections[i])
        for (const b of sections[j]) {
          if (
            (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 48 ** 2 &&
            Math.abs(a.y - b.y) < 88
          )
            throw Error("Insufficient clearance " + p.id + " / " + q.id);
        }
    }
  let samples = sections.flat();
  for (let k of ["x", "z"]) {
    let vals = samples.map((q) => q[k]),
      delta = (Math.min(...vals) + Math.max(...vals)) / 2;
    for (let p of path) p[k] -= delta;
  }
  return { half, path, count, loops, bridge, lower, ...loops[0] };
}
