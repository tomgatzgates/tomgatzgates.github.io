# Little Rails

[Open the builder](https://tomgatzgates.github.io/little-rails.html) · [Choose your collection](https://tomgatzgates.github.io/little-rails.html#collection)

The site serves the HTML, modules and fonts directly. The browser reads [kits.yaml](kits.yaml) on load. To add a kit, copy a record, assign a permanent unique ID, change the name and counts, and set `selected: false` for an optional set. Existing visitors keep their selections. No build step is needed.

- `tracks` maps IDs in [track.js](track.js) to whole quantities. Use the Giant Bean codes only for pieces with matching geometry and connectors. Codes X, Y, V and U correspond to the sheet's H, I, L and M.
- Standard reversible 45° curves can also use a code such as `c145` for 145 mm centreline radius. Use `s108` for a 108 mm straight measured without the peg. Supported ranges are 80–400 mm for radii and 50–400 mm for lengths. Track width must be at most 42 mm.
- `other` and `accessories` describe items outside the generator.
- The app saves only the selected kit IDs, loose piece counts, inclusion preferences, the last 20 builds and bookmarked routes in browser local storage. A saved route stays readable if the collection changes.

**Include pieces** lists usable track types from selected sets and loose stock. A tick requires at least one of that type on each new layout. The count combines identical pieces across sets and loose stock. Unchecked types remain optional. Saved layouts keep their original pieces.

Each roll draws new track runs and favours outlines outside the last 20 builds. Rotations, reflections and reordering straights within a run have the same outline. Small collections and required pieces can limit variety.

The flat generator repeats a half-turn and checks available stock and clearance. It uses one track family at a time plus compatible loose pieces. Special circuits keep the connections from the Giant Bean Modern City 94 diagram and extend opposite runs with matching straights and bends. Their model checks closure, stock and clearances with estimated dimensions. Verify physical fit and train headroom as you build.

The vendor module includes Three.js, Lucide and YAML. See [licences](licenses.txt) for the libraries and fonts.
