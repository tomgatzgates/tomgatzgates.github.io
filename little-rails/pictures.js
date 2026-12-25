import { piece } from "./track.js";

// Small, self-contained illustrations in the same palette as the railway.
function tracks(d, colour = "#f7c780") {
  return [
    [19, "#96502c"],
    [16, colour],
    [10, "#b77542"],
    [6, colour],
  ]
    .map(
      ([w, c]) =>
        '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '"/>',
    )
    .join("");
}
const base = tracks("M7 24H57");
const special = {
  E:
    base +
    tracks("M17 24Q32 24 50 7") +
    '<path d="M7 19H31M7 29H45" stroke="#b77542" stroke-width="2"/>',
  X:
    tracks("M32 3V39") +
    base +
    '<path d="M27 3V39M37 3V39" stroke="#a86b3c" stroke-width="2"/>',
  Y:
    base +
    tracks("M32 3V39") +
    '<path d="M7 19H57M7 29H57" stroke="#a86b3c" stroke-width="2"/>',
  K:
    tracks("M9 34Q12 7 54 12", "#e0a065") +
    '<path d="M5 28Q12 1 53 4M16 35Q22 16 53 20" stroke="#824024" stroke-width="4"/>',
  V: '<path d="M6 7L57 29V35L6 13Z" fill="#78391c"/><path d="M6 6L57 28V32L6 10Z" fill="#ffc475"/><path d="M7 4L57 25M9 10L17 3L21 15L30 9L34 19L42 14L49 26" stroke="#904328" stroke-width="3"/>',
  P: '<path d="M4 26H60" stroke="#d99051" stroke-width="7"/><path d="M4 28H60M12 5V38M52 5V38" stroke="#164288" stroke-width="5"/><path d="M3 26L12 6Q32 31 52 6L61 26M13 11L21 26L26 19L32 27L38 19L44 26L51 11" stroke="#2873bf" stroke-width="3"/><path d="M10 4H14M50 4H54" stroke="#ffc735" stroke-width="4"/>',
  U: '<path d="M3 33L39 38L61 25L25 20Z" fill="#586b7c"/><path d="M13 34V17Q13 3 30 3H42Q55 3 55 17V28L37 36Z" fill="#b92823"/><path d="M12 33V19Q12 6 26 6Q40 6 40 19V36Z" fill="#f34733"/><path d="M19 34V21Q19 13 26 13Q33 13 33 21V35Z" fill="#412e2b"/><path d="M19 30H32L25 39H8Z" fill="#ffc777"/><path d="M45 30V20Q46 14 51 16V28Z" fill="#ff9a6e"/>',
  N: '<ellipse cx="32" cy="23" rx="27" ry="17" fill="#263947"/><ellipse cx="32" cy="19" rx="27" ry="16" fill="#7890a0" stroke="#354b59" stroke-width="2"/><ellipse cx="32" cy="19" rx="20" ry="12" fill="#394f5e"/><path d="M10 28L48 6M16 33L54 11" stroke="#eac18a" stroke-width="5"/><circle cx="16" cy="13" r="3" fill="#ffcc39"/>',
  O: '<path d="M24 10H40V34H24Z" fill="#3f5163"/><path d="M13 6H51V14H13ZM13 30H51V38H13Z" fill="#516d7e"/><path d="M14 5H50M14 30H50" stroke="#91aab7" stroke-width="4"/>',
  Q:
    '<rect x="16" y="3" width="32" height="36" rx="3" fill="#718797"/>' +
    base +
    '<path d="M13 10H39M26 35H51" stroke="#febd22" stroke-width="5"/><path d="M12 6V15M52 30V39" stroke="#ca3227" stroke-width="6"/>',
  R: '<path d="M20 21H44" stroke="#263c4a" stroke-width="9"/><circle cx="20" cy="21" r="9" fill="#3f5969"/><circle cx="44" cy="21" r="9" fill="#3f5969"/>',
};
export function picture(id) {
  let art = special[id];
  if (!art) {
    const p = piece(id),
      w = Math.min(23, 10 + p.len * 0.066);
    const left = 32 - w,
      right = 32 + w;
    const end = (x, y, side, peg) =>
      `<path d="M${x} ${y}h${side * 5}" stroke="${peg ? "#db9956" : "#844726"}" stroke-width="5"/><circle cx="${x + side * 5}" cy="${y}" r="4" fill="${peg ? "#f6be74" : "#874823"}"/>`;
    art = p.a
      ? tracks(`M${left} 26 Q32 ${id === "S" ? -1 : 4} ${right} 26`) +
        end(right, 26, 1, true) +
        end(left, 26, 1, false)
      : tracks(`M${left} 21H${right}`) +
        end(left, 21, id === "F" ? -1 : 1, id === "F") +
        end(right, 21, id === "G" ? -1 : 1, id !== "G");
  }
  return (
    '<svg class="part-art" aria-hidden="true" viewBox="0 0 64 42" fill="none" stroke-linejoin="round">' +
    art +
    "</svg>"
  );
}
