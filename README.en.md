**English** | [简体中文](README.md)

# Mind Map for DSH (`@local/mindmap`)

A card board inside DSH: cards have a title and a body, links connect cards, and colours are editable. The agent reads and edits the very same board through the `mindmap` tool, so changes from either side show up live on the other side. It is reachable as a tab in the right sidebar, and as a "Mind map" entry in the left panel list (after Plugins and Scheduled tasks) that opens a full-page board.

## Organise your sessions with a mind map

DSH lists sessions in a linear, time-ordered feed; after a while it gets hard to find one. Link cards to sessions and the board becomes a map of your conversations:

- Double-click a card to open its editor → click "Link to session" → pick a workspace, then a session in that workspace (the dropdown shows session names only) → OK.
- A "↗ session name" badge appears at the top-left of the card; click it to jump straight to that session. "Change" and "Unlink" are available in the editor at any time.
- After jumping, a "← Back to mind map" button appears at the left of the session header; one click returns to the full-page board. Sessions opened normally never show this button.
- The agent can call `read_session` on `mindmap` to read the linked session's transcript (user and assistant text), so it can consult earlier context by itself instead of asking you to copy and paste.

Group sessions on the same topic onto one map, laid out by phase or by question; it is far easier to navigate than clicking through the session list one by one.

## Installation

Recommended: install the `mindmap/` directory as a local bundle with DSH's `plugin_manager` (`install_bundle`, with the absolute path of `mindmap/` as the target), or open **Plugins → Add plugin** and pick the `mindmap/` directory.

If `plugin_manager` is not available, fall back to `node mindmap/install.mjs [--profile <name>]`. The script links (or copies, when links are not permitted) the directory into the profile at `node_modules/@local/mindmap`, appends an insert row to the profile's `cordis.patch.yml`, and imports the bundled maps from `maps/` into `$DSH_HOME/mindmaps` without overwriting existing files. Reload the DSH window after installation.

Two example maps (`main` and `map-1`) live in `mindmap/maps/` and are imported on install.

To remove: `node mindmap/install.mjs --remove`.

## Using it

- The **+** button in the right sidebar (the guide page) opens the board in the sidebar; the "Mind map" entry in the left panel list opens the full-page panel ("← Back to chat" at the left of its toolbar returns to the conversation).
- Double-click empty space to create a card; double-click a card to edit its title, body, one of 8 colours, and its session link.
- The toolbar's **Font size** dropdown changes text size; the **Big** switch enters a titles-only view (click a card to expand its content).
- Drag a card to move it; drag the small dot on a card's right edge onto another card to link them. Hover a link to show a ×; click it to delete the link — **clicking the link itself also deletes it**. Selecting cards and pressing Delete removes them too.
- Trackpad: **two-finger scroll pans**, **pinch zooms** around the pointer.
- Mouse: the wheel pans vertically (Shift + wheel pans horizontally), **Ctrl + wheel zooms**; **Space + drag, right-drag, or middle-drag** also pan. "Fit" frames all cards in view.
- The map dropdown switches maps; the browser **remembers the current map**, so the next open (sidebar tab, full-page panel, or returning from a session) lands on that map again.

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

Every local action (moving, adding or deleting, editing text or colour, linking, aligning, distributing, linking or unlinking a session) pushes a snapshot first; the undo stack keeps up to 60 steps. Undo and redo send the whole board back through `replace`, so they also step back over changes others (such as the agent) made after that snapshot.

## Tool for the agent

Tool `mindmap`, parameter `action`:

| action | What it does |
|---|---|
| `read` | Return the map name, revision, all cards (id, colour, coordinates, and session link `sessionId/sessionTitle/sessionWorkspace`) and links |
| `add_cards` | `cards: [{title, content?, color?, x?, y?}]` — append in a batch, returns the new ids |
| `update_card` | `card_id` plus any of `title/content/color/x/y` to change; `session_id` (optionally with `session_title/session_workspace`) links the card to a session, an empty string clears it |
| `delete_cards` | `card_ids: [...]`, also removes the links touching them |
| `connect` / `disconnect` | `from` + `to` creates a link / `link_id` removes one |
| `clear` | Empty the current map |
| `list_maps` / `create_map` | List maps / create the map named by `map` |
| `read_session` | `card_id`: return the linked session's conversation (user/assistant text, up to 12000 characters by default, adjustable with `max_chars`) as untrusted historical context |

Colours: `slate sky emerald amber orange rose violet pink`, or any CSS colour.

Data lives in `$DSH_HOME/mindmaps/<map>.json` (default `main`), one file per map, so it can be backed up or edited by hand.

## Structure

- `index.js` — host half: the shared document with JSON persistence, the `mindmap` tool, `GET /mindmap/state` (a resource route) and `POST /mindmap/op` (a handler route, because resource routes only accept GET/HEAD); both use the same store. `op` supports upsert_card, delete_card, link, unlink, clear, view, **replace** (whole-board write-back, used by undo and by align/distribute) and **create_map**. A card carries `sessionLink: { id, title, workspaceId } | null`; `read_session` uses the host's `sessionQuery.readSurface` (part of the default composition) to read the linked session.
- `client.js` — browser half: registers the `kind: 'mindmap'` tab type with `sidebarRightTabs`, the board body with `sidebar.right.pane.tab`, the full-page panel with `main`, the left panel-list entry with `sidebar.panellist`, and the "← Back to mind map" action with `conversation.session.header.actions`; session choices come from the client `sessions`/`workspaces` services and jumping uses `uiWorkspace.openSession`. Polls the host every 1.5 seconds (skipped while the page is hidden) and applies its own edits locally before sending them back. The current map and the theme/font-size/snap preferences live in localStorage.
- `cordis.patch.yml` — the plugin row itself, shipped with the package.

## Tests

```bash
node mindmap/scripts/test-host.mjs    # storage, tool, routes, session links and read_session
node mindmap/scripts/test-client.mjs  # module contract, apply, rendering, session-link interactions, remembered map
```
