**English** | [简体中文](README.md)

# Mind Map for DSH (`@local/mindmap`)

A card board in DSH's right sidebar: cards carry a title and a body, links connect cards, and every card's colour can be changed. The agent reads and edits the very same board through the `mindmap` tool, so changes from either side show up live on the other side.

## Installation

Recommended: install the `mindmap/` directory as a local bundle with DSH's `plugin_manager` (`install_bundle`, with the absolute path of `mindmap/` as the target), or open **Plugins → Add plugin** and pick the `mindmap/` directory.

If `plugin_manager` is not available, fall back to `node mindmap/install.mjs [--profile <name>]`. The script links (or copies, when links are not permitted) the directory into the profile at `node_modules/@local/mindmap`, appends an insert row to the profile's `cordis.patch.yml`, and imports the bundled maps from `maps/` into `$DSH_HOME/mindmaps` without overwriting existing files. Reload the DSH window after installation.

Two example maps (`main` and `map-1`) live in `mindmap/maps/` and are imported on install.

To remove: `node mindmap/install.mjs --remove`.

For the step-by-step agent-driven version, see `INSTALL.md`.

## Using it

- The **+** button in the right sidebar (the guide page) offers a "Mind map" card; open it to show the board, and switch back to it from the tab strip at any time.
- Double-click empty space to create a card; double-click a card's title or body to open its editor, where one of 8 colours can be picked.
- The toolbar's **Font size** dropdown changes text size; the **Big** switch enters a titles-only view (click a card to expand its content).
- Drag a card to move it; drag the small dot on a card's right edge onto another card to create a link.
- Hover the middle of a link to show a ×; click it to delete the link. Selecting a card and pressing Delete removes the card too.
- Trackpad: **two-finger scroll pans**, **pinch zooms** around the pointer.
- Mouse: the wheel pans vertically (Shift + wheel pans horizontally), **Ctrl + wheel zooms**; **Space + drag, right-drag, or middle-drag** also pan. "Fit" frames all cards in view.

### Toolbar

| Control | What it does |
|---|---|
| Map dropdown | Switch maps (one file per map) |
| **+ Map** | New mind map: enter a name (letters, digits, dots, underscores, hyphens only); switches to it once created |
| **+ Card** | New card at the centre of the view |
| **Font size** | Small / Standard / Large / Huge (title 11/13/16/19 px, body 1–3 px smaller); default Large; the choice is remembered locally |
| **Big** | Toggle: cards show only a bold, oversized title and hide their body; **click a card to expand** its content, click again to collapse. Turning it off returns to the normal view |
| **Align** | Snap the selected cards (or all of them when nothing is selected) to the 24 px grid |
| **⇔ / ⇕** | Distribute evenly: with 3+ cards selected, the two end cards stay put and the ones between are spread to equal gaps (horizontal / vertical) |
| **Snap** | Guide-snapping toggle for dragging, on by default: within 8 px of another card's left/centre/right or top/middle/bottom line the card snaps and a dashed guide is drawn; hold Shift to suspend it temporarily; the state is remembered locally |
| **↶ / ↷** | Undo / redo — same as Ctrl+Z and Ctrl+Shift+Z (Ctrl+Y also works) |
| **☾ / ☀** | Dark / light switch, **dark by default**; the choice is remembered locally |

There are two ways to delete a link: hover over it and click the × that appears at its midpoint, or simply **click the link itself** and it is deleted at once (it highlights before you click, so it is hard to hit by accident). The clickable area is an 18 px transparent stroke, wider than the visible line.

### Marquee and multi-select

- Drag with the left button on empty space to draw a selection rectangle; everything it touches is selected. Shift + drag adds to the selection.
- Shift + click a card adds or removes it from the selection.
- Once a group is selected, drag any card in it to move the whole group; Delete removes the whole group, including their links.

### Undo

Every local action (moving, adding or deleting, editing text or colour, linking, aligning, distributing) pushes a snapshot first; the undo stack keeps up to 60 steps. Undo and redo send the whole board back through `replace`, so they also step back over changes others (such as the agent) made after that snapshot.

## Tool for the agent

Tool `mindmap`, parameter `action`:

| action | What it does |
|---|---|
| `read` | Return the map name, revision, all cards (id, colour, coordinates) and links |
| `add_cards` | `cards: [{title, content?, color?, x?, y?}]` — append in a batch, returns the new ids |
| `update_card` | `card_id` plus any of `title/content/color/x/y` to change |
| `delete_cards` | `card_ids: [...]`, also removes the links touching them |
| `connect` / `disconnect` | `from` + `to` creates a link / `link_id` removes one |
| `clear` | Empty the current map |
| `list_maps` / `create_map` | List maps / create the map named by `map` |

Colours: `slate sky emerald amber orange rose violet pink`, or any CSS colour.

Data lives in `$DSH_HOME/mindmaps/<map>.json` (default `main`), one file per map, so it can be backed up or edited by hand.

## Structure

- `index.js` — host half: the shared document with JSON persistence, the `mindmap` tool, `GET /mindmap/state` (a resource route) and `POST /mindmap/op` (a handler route, because resource routes only accept GET/HEAD); both use the same store. `op` supports upsert_card, delete_card, link, unlink, clear, view, **replace** (whole-board write-back, used by undo and by align/distribute) and **create_map**.
- `client.js` — browser half: registers the `kind: 'mindmap'` tab type with `sidebarRightTabs` and the board itself with `sidebar.right.pane.tab`; polls the host every 1.5 seconds (skipped while the page is hidden) and applies its own edits locally before sending them back.
- `cordis.patch.yml` — the plugin row itself, shipped with the package.

## Tests

```bash
node mindmap/scripts/test-host.mjs    # storage, tool, routes
node mindmap/scripts/test-client.mjs  # module contract, apply, rendering, edit submission
```
