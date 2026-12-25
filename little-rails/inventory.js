import { parts, custom } from "./track.js";
export function defaults(kits) {
  return { sets: kits.filter((k) => k.selected).map((k) => k.id), extra: {} };
}
export function inventory(kits, data) {
  const stock = {};
  const add = (id, n) => {
    if (
      (Object.hasOwn(parts, id) || custom(id)) &&
      Number.isInteger(n) &&
      n > 0 &&
      n <= 99
    )
      stock[id] = (stock[id] || 0) + n;
  };
  for (const kit of kits)
    if (data.sets.includes(kit.id))
      for (const [k, v] of Object.entries(kit.tracks)) add(k, v);
  for (const [k, v] of Object.entries(data.extra)) add(k, v);
  return stock;
}
