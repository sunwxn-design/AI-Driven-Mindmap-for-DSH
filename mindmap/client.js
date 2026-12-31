window.__ModuleLoader__.load({
  id: '@local/mindmap',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Card box in world units; edges anchor to its mid-left and mid-right. */
    const CARD_W = 232
    const CARD_H = 150

    /** Grid the align action snaps to. */
    const GRID = 24

    /** How many board states the undo stack keeps. */
    const HISTORY_LIMIT = 60

    /** Map names become file names on the host, so the dialog enforces the same shape. */
    const MAP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,48}$/

    /** Palette keys the tool and the sidebar share. */
    const PALETTE = [
      ['slate', '#64748b'],
      ['sky', '#0ea5e9'],
      ['emerald', '#10b981'],
      ['amber', '#f59e0b'],
      ['orange', '#f97316'],
      ['rose', '#f43f5e'],
      ['violet', '#8b5cf6'],
      ['pink', '#ec4899'],
    ]
    const COLOR_HEX = new Map(PALETTE)

    /** Resolve a stored colour key or CSS colour to a hex value. */
    function hexOf(color) {
      const known = COLOR_HEX.get(color)
      if (known !== undefined) return known
      if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)) return color
      return '#64748b'
    }

    /** Alpha suffix on a hex colour: eight-digit hex works in every current engine. */
    function tinted(color, alpha) {
      return hexOf(color) + alpha
    }

    const STYLE_MARK = 'dsh-mindmap-style'
    const CSS = `
.mm-root{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;font:inherit;overflow:hidden;outline:none;
  --mm-bg:var(--dsw-alias-bg-base,#fff);
  --mm-layer:var(--dsw-alias-bg-layer-2,#fff);
  --mm-fg:var(--dsw-alias-label-primary,#1f2328);
  --mm-muted:var(--dsw-alias-label-secondary,#57606a);
  --mm-faint:var(--dsw-alias-label-tertiary,#8b949e);
  --mm-border:var(--dsw-alias-border-l2,rgba(127,127,127,.28));
  --mm-border-soft:var(--dsw-alias-border-l1,rgba(127,127,127,.2));
  --mm-hover:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));
  --mm-brand:var(--dsw-alias-brand-primary,#3b82f6);
  --mm-danger:var(--dsw-alias-label-error,#d1242f);
  --mm-dot:rgba(127,127,127,.30);
  --mm-card-text:var(--dsw-alias-label-primary,#1f2328);
  --mm-card-muted:var(--dsw-alias-label-secondary,#57606a);
  --mm-card-chip:var(--dsw-alias-bg-layer-1,#fff);
  --mm-shadow:0 16px 48px rgba(0,0,0,.24);
  --mm-mask:rgba(0,0,0,.35);
  background:var(--mm-bg);color:var(--mm-fg)}
.mm-root[data-theme="dark"]{
  --mm-bg:#13161b;
  --mm-layer:#1b2029;
  --mm-fg:#e8ebf1;
  --mm-muted:#a6aebe;
  --mm-faint:#7b8595;
  --mm-border:rgba(255,255,255,.17);
  --mm-border-soft:rgba(255,255,255,.09);
  --mm-hover:rgba(255,255,255,.09);
  --mm-brand:#6b9bff;
  --mm-danger:#ff8288;
  --mm-dot:rgba(255,255,255,.10);
  --mm-card-text:#eef1f7;
  --mm-card-muted:#b6bfcd;
  --mm-card-chip:#232a35;
  --mm-shadow:0 20px 56px rgba(0,0,0,.6);
  --mm-mask:rgba(0,0,0,.5)}
.mm-bar{display:flex;align-items:center;gap:4px;padding:6px 8px;flex:none;border-bottom:1px solid var(--mm-border-soft);flex-wrap:wrap}
.mm-spacer{flex:1}
.mm-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:25px;min-width:25px;padding:0 7px;border-radius:7px;border:1px solid transparent;background:transparent;color:var(--mm-muted);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.mm-btn:hover{background:var(--mm-hover);color:var(--mm-fg)}
.mm-btn.on{background:var(--mm-hover);color:var(--mm-fg);border-color:var(--mm-border-soft)}
.mm-btn[disabled]{opacity:.4;cursor:default}
.mm-btn[disabled]:hover{background:transparent;color:var(--mm-muted)}
.mm-select{height:25px;max-width:126px;border-radius:7px;border:1px solid var(--mm-border);background:var(--mm-layer);color:var(--mm-fg);font:inherit;font-size:12px;padding:0 6px}
.mm-canvas{position:relative;flex:1;min-height:0;overflow:hidden;cursor:default;background-image:radial-gradient(var(--mm-dot) 1px,transparent 1px);background-size:24px 24px;touch-action:none}
.mm-canvas.panning{cursor:grabbing}
.mm-world{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.mm-edges{position:absolute;overflow:visible;pointer-events:none}
.mm-edge{fill:none;stroke-linecap:round;pointer-events:none}
.mm-edge-hit{fill:none;stroke:transparent;stroke-width:18;pointer-events:stroke;cursor:pointer}
.mm-edge-x{pointer-events:auto;cursor:pointer}
.mm-guide{stroke:var(--mm-brand);stroke-width:1;stroke-dasharray:5 4;opacity:.85;pointer-events:none}
.mm-card{position:absolute;box-sizing:border-box;width:${CARD_W}px;height:${CARD_H}px;padding:10px 12px;border-radius:10px;border:1px solid;display:flex;flex-direction:column;gap:3px;cursor:grab;user-select:none;overflow:visible}
.mm-card.sel{outline:2px solid var(--mm-brand);outline-offset:1px}
.mm-card-title{font-size:var(--mm-title-size,13px);font-weight:600;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;color:var(--mm-card-text)}
.mm-card-body{flex:1;min-height:0;font-size:var(--mm-body-size,12px);line-height:1.45;white-space:pre-wrap;word-break:break-word;overflow:hidden;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;color:var(--mm-card-muted)}
.mm-card.big:not(.open){justify-content:center;align-items:center;text-align:center;padding:12px 14px}
.mm-card.big .mm-card-title{font-size:calc(var(--mm-title-size,13px) * 1.5);font-weight:700;line-height:1.3;-webkit-line-clamp:4}
.mm-card.big:not(.open) .mm-card-body{display:none}
.mm-card.big.open .mm-card-body{-webkit-line-clamp:5}
.mm-size{max-width:78px}
.mm-card-empty{color:var(--mm-faint);font-style:italic}
.mm-handle{position:absolute;right:-7px;top:50%;margin-top:-7px;width:14px;height:14px;border-radius:50%;border:2px solid var(--mm-brand);background:var(--mm-card-chip);cursor:crosshair;opacity:0;transition:opacity .12s ease}
.mm-card:hover .mm-handle,.mm-handle.on{opacity:1}
.mm-del{position:absolute;right:-8px;top:-8px;width:18px;height:18px;border-radius:50%;border:1px solid var(--mm-border);background:var(--mm-card-chip);color:var(--mm-muted);font-size:12px;line-height:16px;text-align:center;padding:0;cursor:pointer;opacity:0;transition:opacity .12s ease}
.mm-card:hover .mm-del{opacity:1}
.mm-del:hover{color:var(--mm-danger);border-color:var(--mm-danger)}
.mm-marquee{position:absolute;box-sizing:border-box;border:1px solid var(--mm-brand);background:color-mix(in srgb,var(--mm-brand) 14%,transparent);border-radius:4px;pointer-events:none}
.mm-empty{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);text-align:center;color:var(--mm-faint);font-size:12px;line-height:1.9;pointer-events:none;max-width:86%}
.mm-status{position:absolute;left:10px;bottom:8px;font-size:11px;color:var(--mm-danger);background:var(--mm-layer);border:1px solid var(--mm-border-soft);border-radius:6px;padding:2px 7px;pointer-events:none}
.mm-dialog{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:var(--mm-mask)}
.mm-form{width:min(320px,calc(100% - 24px));box-sizing:border-box;padding:14px;border-radius:12px;display:flex;flex-direction:column;gap:8px;background:var(--mm-layer);border:1px solid var(--mm-border);box-shadow:var(--mm-shadow);color:var(--mm-fg)}
.mm-form-title{font-size:12px;font-weight:600;color:var(--mm-muted)}
.mm-form-note{font-size:11px;color:var(--mm-danger);min-height:14px}
.mm-input,.mm-textarea{width:100%;box-sizing:border-box;font:inherit;font-size:13px;color:var(--mm-fg);padding:6px 8px;border-radius:8px;border:1px solid var(--mm-border);background:var(--mm-bg)}
.mm-textarea{resize:vertical;min-height:84px;line-height:1.5}
.mm-input:focus,.mm-textarea:focus{outline:2px solid var(--mm-brand);outline-offset:-1px}
.mm-swatches{display:flex;gap:6px;flex-wrap:wrap}
.mm-swatch{width:18px;height:18px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
.mm-swatch.on{border-color:var(--mm-fg);box-shadow:0 0 0 1px var(--mm-layer) inset}
.mm-form-actions{display:flex;justify-content:flex-end;gap:6px;margin-top:2px}
.mm-primary{background:var(--mm-brand);border-color:transparent;color:#fff}
.mm-primary:hover{background:var(--mm-brand);opacity:.92;color:#fff}
.mm-danger{color:var(--mm-danger)}
.mm-return{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 9px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));background:var(--dsw-alias-bg-layer-1,transparent);color:var(--dsw-alias-label-primary,#1f2328);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.mm-return:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.mm-panel{display:flex;flex-direction:column;flex:1;min-height:0}
.mm-panel>.mm-root{flex:1;min-height:0}
.mm-session{position:absolute;left:-6px;top:-10px;max-width:180px;height:18px;padding:0 7px;border-radius:9px;border:1px solid var(--mm-brand);background:var(--mm-card-chip);color:var(--mm-brand);font:inherit;font-size:10px;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.mm-session-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.mm-session-row .mm-select{flex:1;min-width:0;max-width:none}
.mm-session-chip{flex:1;min-width:0;max-width:100%;height:26px;padding:0 9px;border-radius:7px;border:1px solid var(--mm-brand);background:transparent;color:var(--mm-brand);font:inherit;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;text-align:left}
.mm-session-chip:hover{background:var(--mm-hover)}
.mm-session-note{font-size:11px;color:var(--mm-faint)}
`


    /** Install the stylesheet once, before the first body renders. */
    function ensureStyle() {
      if (typeof document === 'undefined') return
      if (document.getElementById(STYLE_MARK) !== null) return
      const element = document.createElement('style')
      element.id = STYLE_MARK
      element.textContent = CSS
      document.head.appendChild(element)
    }

    /**
     * Base for the two mind-map routes.
     *
     * Both routes live on the page's own origin: the web build serves them from
     * the Host, and Desktop's `dsh-app://app` carrier forwards the same paths to
     * the owned Host while attaching its private credential. A relative request
     * therefore reaches both, where an absolute Host origin would be blocked by
     * the route's admission policy and by CORS.
     */
    function hostBase() {
      return ''
    }

    /** One JSON request against the host half. */
    async function request(path, init) {
      const response = await fetch(hostBase() + path, {
        cache: 'no-store',
        credentials: 'same-origin',
        ...init,
      })
      const body = await response.json()
      if (!response.ok || body.ok === false) {
        const message = body && typeof body.error === 'string' ? body.error : 'HTTP ' + response.status
        throw new Error(message)
      }
      return body
    }

    /** Preference keys the board keeps per browser. */
    const THEME_KEY = 'dsh.mindmap.theme'
    const SNAP_KEY = 'dsh.mindmap.snap'
    const SIZE_KEY = 'dsh.mindmap.size'
    const BIG_KEY = 'dsh.mindmap.big'
    const MAP_KEY = 'dsh.mindmap.map'

    /** Title/body pixel pairs the size picker offers. */
    const SIZE_STEPS = [[11, 10], [13, 12], [16, 14], [19, 16]]

    /** Resolve one title size to its pair, falling back to the standard step. */
    function sizePair(title) {
      const found = SIZE_STEPS.find(step => step[0] === title)
      return found === undefined ? SIZE_STEPS[1] : found
    }

    /** Read one stored preference, tolerating a storage-less page. */
    function readPref(key, fallback) {
      try {
        const store = globalThis.localStorage
        if (!store) return fallback
        const value = store.getItem(key)
        return value === null || value === undefined ? fallback : value
      } catch {
        return fallback
      }
    }

    /** Store one preference, ignoring a refusal. */
    function writePref(key, value) {
      try {
        const store = globalThis.localStorage
        if (store) store.setItem(key, value)
      } catch {
        // A private-mode refusal just means the choice lives for this session.
      }
    }

    /**
     * Snap a drag to other cards' lefts, centres, and rights (and the same for
     * tops, middles, and bottoms). Returns the adjusted delta plus the guide
     * lines to draw for whatever snapped.
     */
    function snapMove(cards, moving, primary, dx, dy, threshold) {
      const px = primary.x + dx
      const py = primary.y + dy
      const xs = [px, px + CARD_W / 2, px + CARD_W]
      const ys = [py, py + CARD_H / 2, py + CARD_H]
      let shiftX = 0
      let shiftY = 0
      let bestX = threshold
      let bestY = threshold
      let guideX = null
      let guideY = null
      for (const other of cards) {
        if (moving.has(other.id)) continue
        const oxs = [other.x, other.x + CARD_W / 2, other.x + CARD_W]
        const oys = [other.y, other.y + CARD_H / 2, other.y + CARD_H]
        for (const a of xs) {
          for (const b of oxs) {
            const delta = b - a
            if (Math.abs(delta) <= bestX) {
              bestX = Math.abs(delta)
              shiftX = delta
              guideX = b
            }
          }
        }
        for (const a of ys) {
          for (const b of oys) {
            const delta = b - a
            if (Math.abs(delta) <= bestY) {
              bestY = Math.abs(delta)
              shiftY = delta
              guideY = b
            }
          }
        }
      }
      const guides = []
      if (guideX !== null && shiftX !== 0) guides.push({ axis: 'x', at: guideX })
      if (guideY !== null && shiftY !== 0) guides.push({ axis: 'y', at: guideY })
      return { dx: dx + shiftX, dy: dy + shiftY, guides }
    }

    /**
     * Even spacing along one axis: the two end cards stay put and the ones
     * between them spread to equal gaps.
     * @returns {Map<string, number>|null} new coordinates, or null when there are fewer than three cards.
     */
    function distributeAxis(cards, ids, axis) {
      const chosen = cards.filter(card => ids.indexOf(card.id) !== -1)
      if (chosen.length < 3) return null
      const sorted = [...chosen].sort((a, b) => (axis === 'x' ? a.x - b.x : a.y - b.y))
      const first = sorted[0][axis]
      const last = sorted[sorted.length - 1][axis]
      const step = (last - first) / (sorted.length - 1)
      const positions = new Map()
      sorted.forEach((card, index) => {
        positions.set(card.id, Math.round(first + step * index))
      })
      return positions
    }

    /** The browser's event target, with a stub for the headless test harness. */
    function winEventTarget() {
      return typeof window === 'undefined' ? { addEventListener() {}, removeEventListener() {} } : window
    }

    /** The bound translator; apply() replaces it once the context exists. */
    let translate = key => key

    /** The id shared by the left-sidebar entry and the full-page main panel it opens. */
    const MAIN_PANEL_ID = 'mindmap'

    /** Session picking, jumping, and panel leaving, wired by apply() from the client context. */
    let sessionBridge = null

    /** After a jump from a card's session link, the one session that shows a "back to the mind map" control. */
    const returnGate = (() => {
      let target = null
      const listeners = new Set()
      return {
        get: () => target,
        set: (value) => {
          if (target === value) return
          target = value
          for (const listener of [...listeners]) {
            try { listener() } catch { /* one listener's failure must not block the rest */ }
          }
        },
        subscribe: (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    })()

    /** Whether one session id is the one a mind-map link just opened. */
    function matchesReturn(sessionId, target) {
      return typeof sessionId === 'string' && target === sessionId
    }

    /** Leave the linked session and open the full-page mind map again. */
    function returnToMindMap() {
      returnGate.set(null)
      if (sessionBridge !== null) sessionBridge.openPanel()
    }

    /**
     * Workspaces and the sessions inside them, ready for the two pickers.
     * Only names are exposed: labels are the session titles.
     * @param {any} sessions - the client sessions service.
     * @param {any} workspaces - the client workspaces service.
     * @returns {{ id: string, title: string, sessions: { id: string, title: string }[] }[]} picker options.
     */
    function readLinkOptions(sessions, workspaces) {
      try {
        if (!sessions || !workspaces) return []
        const sessionState = sessions.list.getSnapshot()
        const workspaceState = workspaces.list.getSnapshot()
        const byId = sessionState && sessionState.byId ? sessionState.byId : {}
        const items = workspaceState && Array.isArray(workspaceState.items) ? workspaceState.items : []
        return items.map(workspace => ({
          id: String(workspace.workspaceId),
          title: typeof workspace.title === 'string' && workspace.title.length > 0
            ? workspace.title
            : String(workspace.path || workspace.workspaceId),
          sessions: (workspace.sessionIds || [])
            .map(id => byId[id])
            .filter(summary => summary !== undefined)
            .map(summary => ({
              id: String(summary.id),
              title: typeof summary.title === 'string' && summary.title.length > 0
                ? summary.title
                : String(summary.displayTitle || summary.id),
            })),
        })).filter(workspace => workspace.sessions.length > 0)
      } catch {
        return []
      }
    }

    /** The right-sidebar tab body (or the full-page panel body): one mind map, cards and links, live. */
    function MindmapBody(props) {
      const asPanel = props !== undefined && props !== null && props.panel === true
      const [doc, setDoc] = React.useState(null)
      const [maps, setMaps] = React.useState(['main'])
      const [map, setMap] = React.useState(() => {
        const stored = readPref(MAP_KEY, 'main')
        return MAP_NAME.test(stored) ? stored : 'main'
      })
      const [view, setView] = React.useState({ x: 0, y: 0, zoom: 1 })
      const [selection, setSelection] = React.useState([])
      const [hoverEdge, setHoverEdge] = React.useState(null)
      const [editing, setEditing] = React.useState(null)
      const [creating, setCreating] = React.useState(null)
      const [createNote, setCreateNote] = React.useState('')
      const [theme, setTheme] = React.useState(readPref(THEME_KEY, 'dark') === 'light' ? 'light' : 'dark')
      const [snapOn, setSnapOn] = React.useState(readPref(SNAP_KEY, 'on') !== 'off')
      const [guides, setGuides] = React.useState([])
      const [titleSize, setTitleSize] = React.useState(() => {
        const stored = Number(readPref(SIZE_KEY, '16'))
        return SIZE_STEPS.some(step => step[0] === stored) ? stored : 16
      })
      const [bigMode, setBigMode] = React.useState(readPref(BIG_KEY, 'off') === 'on')
      const [expanded, setExpanded] = React.useState([])
      const [linkOptions, setLinkOptions] = React.useState(() => sessionBridge === null ? [] : sessionBridge.options())
      const [linkPicker, setLinkPicker] = React.useState(null)
      const [status, setStatus] = React.useState('loading')
      const [, bump] = React.useState(0)

      const rootRef = React.useRef(null)
      const canvasRef = React.useRef(null)
      const docRef = React.useRef(doc)
      const viewRef = React.useRef(view)
      const mapRef = React.useRef(map)
      const linkingRef = React.useRef(null)
      const marqueeRef = React.useRef(null)
      const gestureRef = React.useRef(false)
      const spaceRef = React.useRef(false)
      const undoRef = React.useRef([])
      const redoRef = React.useRef([])
      const lastLocal = React.useRef(0)
      const viewInit = React.useRef(null)
      const viewTimer = React.useRef(undefined)
      docRef.current = doc
      viewRef.current = view
      mapRef.current = map

      /** Re-render without changing state, for previews and gestures held in refs. */
      function refresh() {
        bump(value => value + 1)
      }

      /** Persist the viewport quietly; it never bumps the document revision. */
      function saveView(next) {
        if (viewTimer.current !== undefined) clearTimeout(viewTimer.current)
        viewTimer.current = setTimeout(() => {
          viewTimer.current = undefined
          void send({ type: 'view', view: next }, true).catch(() => {})
        }, 520)
      }

      /** Apply one edit on the host and adopt the document it answers with. */
      async function send(op, quiet, mapName) {
        lastLocal.current = Date.now()
        try {
          const data = await request('/mindmap/op', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ map: mapName === undefined ? mapRef.current : mapName, op }),
          })
          setMaps(data.maps)
          if (!quiet && data.doc !== undefined) setDoc(data.doc)
          setStatus('ok')
          return data
        } catch (error) {
          if (!quiet) setStatus('offline')
          throw error
        }
      }

      /** Change the document in place while a gesture is still running. */
      function applyBoard(cards, links) {
        lastLocal.current = Date.now()
        setDoc(previous => previous === null ? previous : { ...previous, cards, links })
      }

      /** The whole board, ready to be restored by undo. */
      function snapshot() {
        const current = docRef.current
        if (current === null) return null
        return {
          cards: current.cards.map(card => ({ ...card })),
          links: current.links.map(link => ({ ...link })),
        }
      }

      /** Remember one board state before it is changed. */
      function pushHistory(before) {
        const state = before === undefined ? snapshot() : before
        if (state === null) return
        undoRef.current.push(state)
        if (undoRef.current.length > HISTORY_LIMIT) undoRef.current.shift()
        redoRef.current.length = 0
      }

      /** Send a whole board back at once, for undo, redo, and relayout. */
      function commitBoard(cards, links) {
        return send({ type: 'replace', cards, links })
      }

      /** Undo one locally made change. */
      async function undo() {
        const previous = undoRef.current.pop()
        if (previous === undefined) return
        const current = snapshot()
        if (current !== null) redoRef.current.push(current)
        await commitBoard(previous.cards, previous.links).catch(() => {})
      }

      /** Reapply the change undo took back. */
      async function redo() {
        const next = redoRef.current.pop()
        if (next === undefined) return
        const current = snapshot()
        if (current !== null) undoRef.current.push(current)
        await commitBoard(next.cards, next.links).catch(() => {})
      }

      /** World coordinates of one pointer position. */
      function localPoint(clientX, clientY) {
        const canvas = canvasRef.current
        const rect = canvas.getBoundingClientRect()
        const current = viewRef.current
        return {
          x: (clientX - rect.left - current.x) / current.zoom,
          y: (clientY - rect.top - current.y) / current.zoom,
        }
      }

      /** Inside the board's measured box, for marquee hit tests. */
      function cardHits(rect) {
        const cards = docRef.current === null ? [] : docRef.current.cards
        return cards
          .filter(card => card.x < rect.x2 && card.x + CARD_W > rect.x1 && card.y < rect.y2 && card.y + CARD_H > rect.y1)
          .map(card => card.id)
      }

      // Follow the host: the agent writes through the same document, so the
      // board redraws when the model edits it and when another tab does.
      React.useEffect(() => {
        let alive = true
        let timer
        async function pull() {
          try {
            const data = await request('/mindmap/state?map=' + encodeURIComponent(mapRef.current))
            if (!alive) return
            setStatus('ok')
            setMaps(data.maps)
            if (viewInit.current !== mapRef.current) {
              viewInit.current = mapRef.current
              setView(data.doc.view)
            }
            if (gestureRef.current) return
            if (Date.now() - lastLocal.current > 600) setDoc(data.doc)
          } catch {
            if (alive) setStatus('offline')
          }
        }
        void pull()
        timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return
          void pull()
        }, 1500)
        return () => {
          alive = false
          clearInterval(timer)
        }
      }, [map])

      // A space released outside the board must not leave the pan mode armed.
      React.useEffect(() => {
        function release() { spaceRef.current = false }
        winEventTarget().addEventListener('keyup', release)
        return () => winEventTarget().removeEventListener('keyup', release)
      }, [])

      // Wheel zoom needs a non-passive listener, which React does not give us.
      React.useEffect(() => {
        const canvas = canvasRef.current
        if (canvas === null) return undefined
        function onWheel(event) {
          event.preventDefault()
          const current = viewRef.current
          const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1
          if (event.ctrlKey) {
            // Trackpad pinch reports ctrl + wheel, and Ctrl + wheel is the mouse
            // equivalent: zoom around the pointer, proportional to the gesture.
            const rect = canvas.getBoundingClientRect()
            const factor = Math.exp(-event.deltaY * unit * 0.0024)
            const zoom = Math.min(2.6, Math.max(0.32, current.zoom * factor))
            const ratio = zoom / current.zoom
            const px = event.clientX - rect.left
            const py = event.clientY - rect.top
            const next = { zoom, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio }
            setView(next)
            saveView(next)
            return
          }
          // Two fingers on a trackpad, or a plain wheel: pan the board.
          const next = {
            ...current,
            x: current.x - event.deltaX * unit,
            y: current.y - event.deltaY * unit,
          }
          setView(next)
          saveView(next)
        }
        canvas.addEventListener('wheel', onWheel, { passive: false })
        return () => canvas.removeEventListener('wheel', onWheel)
      }, [])

      // Workspace and session lists come from the client services; keep the
      // session picker options fresh while the board stays open.
      React.useEffect(() => {
        if (sessionBridge === null) return undefined
        setLinkOptions(sessionBridge.options())
        return sessionBridge.subscribe(() => {
          setLinkOptions(sessionBridge.options())
        })
      }, [])

      // Closing the editor drops a half-made picker choice too.
      React.useEffect(() => {
        if (editing === null) setLinkPicker(null)
      }, [editing])

      // Remember the last map this browser was looking at: the next open of the
      // board (tab, full-page panel, or after returning from a linked session)
      // lands on that map instead of falling back to "main".
      React.useEffect(() => {
        writePref(MAP_KEY, map)
      }, [map])

      /** Open the picker, seeded from the card's current link when it has one. */
      function openLinkPicker(link) {
        const options = sessionBridge === null ? linkOptions : sessionBridge.options()
        setLinkOptions(options)
        let workspaceId = link !== null && link !== undefined && typeof link.workspaceId === 'string' ? link.workspaceId : ''
        let sessionId = link !== null && link !== undefined && typeof link.id === 'string' ? link.id : ''
        if (!options.some(workspace => workspace.id === workspaceId)) {
          workspaceId = options.length > 0 ? options[0].id : ''
        }
        const workspace = options.find(candidate => candidate.id === workspaceId)
        if (sessionId.length === 0 || workspace === undefined || !workspace.sessions.some(session => session.id === sessionId)) {
          sessionId = workspace !== undefined && workspace.sessions.length > 0 ? workspace.sessions[0].id : ''
        }
        setLinkPicker({ workspaceId, sessionId })
      }

      /** Put one link (or none) on the card being edited; existing cards save at once. */
      function applyLink(link) {
        const draft = editing
        if (draft === null) return
        setLinkPicker(null)
        setEditing({ ...draft, sessionLink: link })
        if (!draft.isNew && typeof draft.id === 'string') {
          const current = docRef.current
          if (current === null) return
          pushHistory()
          const cards = current.cards.map(card => card.id === draft.id ? { ...card, sessionLink: link } : card)
          applyBoard(cards, current.links)
          void send({ type: 'upsert_card', card: { id: draft.id, sessionLink: link } }).catch(() => {})
        }
      }

      /** Link the chosen session from the picker to the card. */
      function confirmLink() {
        if (linkPicker === null) return
        const options = sessionBridge === null ? linkOptions : sessionBridge.options()
        const workspace = options.find(candidate => candidate.id === linkPicker.workspaceId)
        const session = workspace === undefined
          ? undefined
          : workspace.sessions.find(candidate => candidate.id === linkPicker.sessionId)
        if (workspace === undefined || session === undefined) {
          setLinkPicker(null)
          return
        }
        applyLink({ id: session.id, title: session.title, workspaceId: workspace.id })
      }

      /** The linked session's current name, falling back to the title stored with the link. */
      function linkedSessionTitle(link) {
        if (link === null || link === undefined) return ''
        for (const workspace of linkOptions) {
          for (const session of workspace.sessions) {
            if (session.id === link.id) return session.title
          }
        }
        return typeof link.title === 'string' && link.title.length > 0 ? link.title : link.id
      }

      /** Leave the board for a linked conversation. */
      function jumpToSession(sessionId) {
        setEditing(null)
        if (sessionBridge !== null) sessionBridge.jump(sessionId)
      }

      /** Dark is the default; the choice is remembered. */
      function toggleTheme() {
        const next = theme === 'dark' ? 'light' : 'dark'
        setTheme(next)
        writePref(THEME_KEY, next)
      }

      /** Snapping to other cards' edges stays on unless the user turns it off. */
      function toggleSnap() {
        const next = !snapOn
        setSnapOn(next)
        writePref(SNAP_KEY, next ? 'on' : 'off')
      }

      /** Big-text mode: bold titles only, one card opens its content on a click. */
      function toggleBig() {
        const next = !bigMode
        setBigMode(next)
        writePref(BIG_KEY, next ? 'on' : 'off')
        if (!next) setExpanded([])
      }

      /** Show or hide one card's content while big-text mode is on. */
      function toggleExpanded(id) {
        setExpanded(previous => previous.indexOf(id) === -1
          ? [...previous, id]
          : previous.filter(candidate => candidate !== id))
      }

      /** Spread the selected cards so the gaps along one axis are equal. */
      function distribute(axis) {
        const current = docRef.current
        if (current === null || selection.length < 3) return
        const positions = distributeAxis(current.cards, selection, axis)
        if (positions === null) return
        const cards = current.cards.map(card => {
          const value = positions.get(card.id)
          if (value === undefined) return card
          return axis === 'x' ? { ...card, x: value } : { ...card, y: value }
        })
        pushHistory()
        applyBoard(cards, current.links)
        void commitBoard(cards, current.links).catch(() => {})
      }

      /** Drag every selected card, or just the one under the pointer. */
      function onCardDown(event, card) {
        if (event.button !== 0) return
        event.stopPropagation()
        if (rootRef.current !== null) rootRef.current.focus()
        const additive = event.shiftKey
        let next = selection
        if (additive) {
          const already = selection.indexOf(card.id) !== -1
          next = already ? selection.filter(id => id !== card.id) : [...selection, card.id]
          setSelection(next)
          if (already) return
        } else if (selection.indexOf(card.id) === -1) {
          next = [card.id]
          setSelection(next)
        }
        const ids = next.length > 0 && next.indexOf(card.id) !== -1 ? next : [card.id]
        const zoom = viewRef.current.zoom
        const startX = event.clientX
        const startY = event.clientY
        const before = snapshot()
        const origins = new Map()
        for (const id of ids) {
          const found = docRef.current === null ? undefined : docRef.current.cards.find(candidate => candidate.id === id)
          if (found !== undefined) origins.set(id, { x: found.x, y: found.y })
        }
        let moved = false
        gestureRef.current = true
        function onMove(moveEvent) {
          let dx = (moveEvent.clientX - startX) / zoom
          let dy = (moveEvent.clientY - startY) / zoom
          if (!moved && Math.abs(dx) + Math.abs(dy) > 3) {
            moved = true
            pushHistory(before)
          }
          if (!moved) return
          let nextGuides = []
          const current = docRef.current
          const originHere = origins.get(card.id)
          if (snapOn && current !== null && originHere !== undefined) {
            const snapped = snapMove(current.cards, new Set(ids), originHere, dx, dy, 8 / zoom)
            dx = snapped.dx
            dy = snapped.dy
            nextGuides = snapped.guides
          }
          setGuides(nextGuides)
          lastLocal.current = Date.now()
          setDoc(previous => previous === null ? previous : {
            ...previous,
            cards: previous.cards.map(candidate => {
              const origin = origins.get(candidate.id)
              return origin === undefined ? candidate : { ...candidate, x: origin.x + dx, y: origin.y + dy }
            }),
          })
        }
        function onUp() {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          gestureRef.current = false
          setGuides([])
          if (!moved && bigMode && !additive) toggleExpanded(card.id)
          const current = docRef.current
          if (!moved || current === null) return
          lastLocal.current = Date.now()
          void commitBoard(current.cards, current.links).catch(() => {})
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }

      /** Drag on empty space: select everything the rectangle touches. */
      function beginMarquee(event) {
        if (event.button !== 0) return
        if (rootRef.current !== null) rootRef.current.focus()
        const start = localPoint(event.clientX, event.clientY)
        const additive = event.shiftKey
        const base = selection
        marqueeRef.current = { x1: start.x, y1: start.y, x2: start.x, y2: start.y }
        gestureRef.current = true
        refresh()
        function onMove(moveEvent) {
          const point = localPoint(moveEvent.clientX, moveEvent.clientY)
          const current = marqueeRef.current
          if (current === null) return
          marqueeRef.current = { x1: current.x1, y1: current.y1, x2: point.x, y2: point.y }
          refresh()
        }
        function onUp() {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          gestureRef.current = false
          const current = marqueeRef.current
          marqueeRef.current = null
          if (current === null) {
            refresh()
            return
          }
          const rect = {
            x1: Math.min(current.x1, current.x2),
            x2: Math.max(current.x1, current.x2),
            y1: Math.min(current.y1, current.y2),
            y2: Math.max(current.y1, current.y2),
          }
          if (rect.x2 - rect.x1 < 4 && rect.y2 - rect.y1 < 4) {
            if (!additive) setSelection([])
            refresh()
            return
          }
          const hit = cardHits(rect)
          setSelection(additive ? [...new Set([...base, ...hit])] : hit)
          refresh()
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }

      /** Move the viewport: middle drag, right drag, or space + drag. */
      function beginPan(event) {
        if (rootRef.current !== null) rootRef.current.focus()
        const startX = event.clientX
        const startY = event.clientY
        const origin = viewRef.current
        gestureRef.current = true
        function onMove(moveEvent) {
          setView({ ...origin, x: origin.x + (moveEvent.clientX - startX), y: origin.y + (moveEvent.clientY - startY) })
        }
        function onUp(upEvent) {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          gestureRef.current = false
          const settled = {
            ...origin,
            x: origin.x + (upEvent.clientX - startX),
            y: origin.y + (upEvent.clientY - startY),
          }
          if (Math.abs(settled.x - origin.x) + Math.abs(settled.y - origin.y) > 2) saveView(settled)
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }

      /** The canvas hands left drags to the marquee and every pan gesture to the viewport. */
      function onCanvasDown(event) {
        if (event.button === 1 || event.button === 2 || spaceRef.current) {
          event.preventDefault()
          beginPan(event)
          return
        }
        beginMarquee(event)
      }

      /** Drag from a card's handle onto another card to link them. */
      function beginLink(event, card) {
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        const from = localPoint(event.clientX, event.clientY)
        linkingRef.current = { from: card.id, x: from.x, y: from.y }
        gestureRef.current = true
        refresh()
        function onMove(moveEvent) {
          const point = localPoint(moveEvent.clientX, moveEvent.clientY)
          const current = linkingRef.current
          if (current === null) return
          linkingRef.current = { from: current.from, x: point.x, y: point.y }
          refresh()
        }
        function onUp(upEvent) {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          gestureRef.current = false
          const target = typeof document !== 'undefined' ? document.elementFromPoint(upEvent.clientX, upEvent.clientY) : null
          const holder = target && target.closest ? target.closest('[data-card-id]') : null
          const to = holder === null ? '' : (holder.getAttribute('data-card-id') || '')
          linkingRef.current = null
          refresh()
          if (to.length > 0 && to !== card.id) {
            pushHistory()
            void send({ type: 'link', from: card.id, to }).catch(() => {})
          }
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }

      /** Delete every selected card, and the links that touched them. */
      function deleteSelection() {
        const current = docRef.current
        if (current === null || selection.length === 0) return
        const ids = new Set(selection)
        const cards = current.cards.filter(card => !ids.has(card.id))
        const links = current.links.filter(link => !ids.has(link.from) && !ids.has(link.to))
        pushHistory()
        applyBoard(cards, links)
        setSelection([])
        void commitBoard(cards, links).catch(() => {})
      }

      /** Snap the selection (or the whole board) onto the 24px grid. */
      function alignToGrid() {
        const current = docRef.current
        if (current === null) return
        const targets = selection.length > 0 ? new Set(selection) : null
        let changed = false
        const cards = current.cards.map(card => {
          if (targets !== null && !targets.has(card.id)) return card
          const x = Math.round(card.x / GRID) * GRID
          const y = Math.round(card.y / GRID) * GRID
          if (x !== card.x || y !== card.y) changed = true
          return { ...card, x, y }
        })
        if (!changed) return
        pushHistory()
        applyBoard(cards, current.links)
        void commitBoard(cards, current.links).catch(() => {})
      }

      /** Open the editor on a brand-new card at one world point. */
      function newCardAt(x, y) {
        setEditing({ isNew: true, id: null, title: '', content: '', color: 'slate', x, y, sessionLink: null })
      }

      /** Place a new card in the middle of what the user can see. */
      function newCardHere() {
        const canvas = canvasRef.current
        if (canvas === null) return
        const rect = canvas.getBoundingClientRect()
        const current = viewRef.current
        newCardAt(
          Math.round((rect.width / 2 - current.x) / current.zoom - CARD_W / 2),
          Math.round((rect.height / 2 - current.y) / current.zoom - CARD_H / 2),
        )
      }

      /** Frame every card on the board. */
      function fit() {
        const canvas = canvasRef.current
        const current = docRef.current
        if (canvas === null || current === null) return
        if (current.cards.length === 0) {
          const next = { x: 0, y: 0, zoom: 1 }
          setView(next)
          saveView(next)
          return
        }
        const rect = canvas.getBoundingClientRect()
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity
        for (const card of current.cards) {
          minX = Math.min(minX, card.x)
          minY = Math.min(minY, card.y)
          maxX = Math.max(maxX, card.x + CARD_W)
          maxY = Math.max(maxY, card.y + CARD_H)
        }
        const padding = 40
        const width = Math.max(maxX - minX, 1)
        const height = Math.max(maxY - minY, 1)
        const zoom = Math.min(1.3, Math.max(0.3, Math.min(
          (rect.width - padding * 2) / width,
          (rect.height - padding * 2) / height,
        )))
        const next = {
          zoom,
          x: (rect.width - width * zoom) / 2 - minX * zoom,
          y: (rect.height - height * zoom) / 2 - minY * zoom,
        }
        setView(next)
        saveView(next)
      }

      /** Save the editor's draft as a new card or as an edit of one. */
      function commitDraft() {
        const draft = editing
        if (draft === null) return
        setEditing(null)
        pushHistory()
        const card = {
          title: draft.title,
          content: draft.content,
          color: draft.color,
          sessionLink: draft.sessionLink === undefined ? null : draft.sessionLink,
        }
        if (draft.isNew) {
          card.x = draft.x
          card.y = draft.y
        } else {
          card.id = draft.id
        }
        void send({ type: 'upsert_card', card }).catch(() => {})
      }

      /** Delete the card the editor is looking at. */
      function deleteDraft() {
        const draft = editing
        if (draft === null) return
        setEditing(null)
        if (draft.isNew) return
        const current = docRef.current
        if (current === null) return
        const cards = current.cards.filter(card => card.id !== draft.id)
        const links = current.links.filter(link => link.from !== draft.id && link.to !== draft.id)
        pushHistory()
        applyBoard(cards, links)
        void commitBoard(cards, links).catch(() => {})
      }

      /** A map name nobody uses yet, for the dialog's default. */
      function suggestMapName() {
        let index = 1
        while (maps.indexOf('map-' + index) !== -1) index += 1
        return 'map-' + index
      }

      /** Open the new-map dialog. */
      function openNewMap() {
        setCreateNote('')
        setCreating(suggestMapName())
      }

      /** Switch maps, dropping any selection the old map owned. */
      function selectMap(name) {
        if (name === map) return
        setSelection([])
        setEditing(null)
        viewInit.current = null
        setMap(name)
      }

      /** Create the map named in the dialog and switch to it. */
      async function createMap() {
        const name = String(creating === null ? '' : creating).trim()
        if (!MAP_NAME.test(name)) {
          setCreateNote(translate('mapNameInvalid'))
          return
        }
        if (maps.indexOf(name) !== -1) {
          setCreateNote(translate('mapExists'))
          return
        }
        try {
          const data = await send({ type: 'create_map' }, false, name)
          setMaps(data.maps)
          setCreating(null)
          setCreateNote('')
          viewInit.current = null
          setSelection([])
          setMap(name)
        } catch {
          setStatus('offline')
        }
      }

      /** One edge between two cards, plus its hover delete control. */
      function renderEdge(link, from, to) {
        const x1 = from.x + CARD_W
        const y1 = from.y + CARD_H / 2
        const x2 = to.x
        const y2 = to.y + CARD_H / 2
        const bend = Math.max(36, Math.abs(x2 - x1) * 0.5)
        const d = 'M ' + x1 + ' ' + y1
          + ' C ' + (x1 + bend) + ' ' + y1 + ', ' + (x2 - bend) + ' ' + y2 + ', ' + x2 + ' ' + y2
        const children = [
          h('path', {
            key: 'line',
            className: 'mm-edge',
            d,
            stroke: tinted(hexOf(to.color), 'cc'),
            strokeWidth: 2,
          }),
          h('path', {
            key: 'hit',
            className: 'mm-edge-hit',
            d,
            onPointerDown: event => event.stopPropagation(),
            onPointerEnter: () => setHoverEdge(link.id),
            onPointerLeave: () => setHoverEdge(previous => previous === link.id ? null : previous),
            onClick: event => {
              event.stopPropagation()
              setHoverEdge(null)
              pushHistory()
              void send({ type: 'unlink', id: link.id }).catch(() => {})
            },
          }),
        ]
        if (hoverEdge === link.id) {
          children.push(h('g', {
            key: 'kill',
            className: 'mm-edge-x',
            transform: 'translate(' + ((x1 + x2) / 2) + ',' + ((y1 + y2) / 2) + ')',
            onPointerDown: event => event.stopPropagation(),
            onPointerEnter: () => setHoverEdge(link.id),
            onPointerLeave: () => setHoverEdge(previous => previous === link.id ? null : previous),
            onClick: () => {
              setHoverEdge(null)
              pushHistory()
              void send({ type: 'unlink', id: link.id }).catch(() => {})
            },
          },
          h('circle', {
            r: 9,
            fill: 'var(--dsw-alias-bg-layer-2, #ffffff)',
            stroke: 'var(--dsw-alias-border-l3, rgba(127,127,127,.5))',
            strokeWidth: 1,
          }),
          h('text', {
            textAnchor: 'middle',
            y: 3.5,
            fontSize: 11,
            fill: 'var(--dsw-alias-label-secondary, #57606a)',
          }, '×')))
        }
        return h('g', { key: link.id }, children)
      }

      /** One card, draggable as part of the selection. */
      function renderCard(card) {
        const linking = linkingRef.current
        const dark = theme === 'dark'
        const bodyClass = 'mm-card-body' + (card.content.length > 0 ? '' : ' mm-card-empty')
        return h('div', {
          key: card.id,
          className: 'mm-card' + (selection.indexOf(card.id) !== -1 ? ' sel' : '')
            + (bigMode ? ' big' : '')
            + (bigMode && expanded.indexOf(card.id) !== -1 ? ' open' : ''),
          'data-card-id': card.id,
          style: {
            left: card.x + 'px',
            top: card.y + 'px',
            background: tinted(card.color, dark ? '2e' : '1f'),
            borderColor: tinted(card.color, dark ? 'a6' : '8c'),
            borderLeft: '3px solid ' + hexOf(card.color),
          },
          onPointerDown: event => onCardDown(event, card),
          onDoubleClick: event => {
            event.stopPropagation()
            setEditing({
              isNew: false,
              id: card.id,
              title: card.title,
              content: card.content,
              color: card.color,
              sessionLink: card.sessionLink === undefined ? null : card.sessionLink,
            })
          },
        },
        h('button', {
          type: 'button',
          className: 'mm-del',
          title: translate('delete'),
          onPointerDown: event => event.stopPropagation(),
          onClick: event => {
            event.stopPropagation()
            pushHistory()
            void send({ type: 'delete_card', id: card.id }).catch(() => {})
          },
        }, '×'),
        card.sessionLink
          ? h('button', {
              type: 'button',
              className: 'mm-session',
              title: translate('openSession') + ': ' + linkedSessionTitle(card.sessionLink),
              onPointerDown: event => event.stopPropagation(),
              onClick: event => {
                event.stopPropagation()
                jumpToSession(card.sessionLink.id)
              },
            }, '↗ ' + linkedSessionTitle(card.sessionLink))
          : null,
        h('div', { className: 'mm-card-title' }, card.title.length > 0 ? card.title : translate('untitled')),
        h('div', { className: bodyClass }, card.content.length > 0 ? card.content : translate('noContent')),
        h('div', {
          className: 'mm-handle' + (linking !== null && linking.from === card.id ? ' on' : ''),
          title: translate('connect'),
          onPointerDown: event => beginLink(event, card),
        }))
      }

      /** The card editor. */
      function renderDialog(draft) {
        return h('div', {
          className: 'mm-dialog',
          onPointerDown: event => {
            if (event.target === event.currentTarget) setEditing(null)
          },
        },
        h('div', { className: 'mm-form', onPointerDown: event => event.stopPropagation() },
          h('div', { className: 'mm-form-title' }, draft.isNew ? translate('newCard') : translate('editCard')),
          h('input', {
            className: 'mm-input',
            autoFocus: true,
            placeholder: translate('titlePlaceholder'),
            value: draft.title,
            onChange: event => setEditing({ ...draft, title: event.target.value }),
            onKeyDown: event => {
              if (event.key === 'Enter') {
                event.preventDefault()
                commitDraft()
              }
            },
          }),
          h('textarea', {
            className: 'mm-textarea',
            placeholder: translate('contentPlaceholder'),
            value: draft.content,
            onChange: event => setEditing({ ...draft, content: event.target.value }),
          }),
          h('div', { className: 'mm-swatches' }, PALETTE.map(([key, hex]) => h('button', {
            key,
            type: 'button',
            className: 'mm-swatch' + (draft.color === key ? ' on' : ''),
            style: { background: hex },
            title: key,
            'aria-label': key,
            onClick: () => setEditing({ ...draft, color: key }),
          }))),
          h('div', { className: 'mm-session-row' },
            linkPicker === null
              ? (draft.sessionLink
                ? [
                    h('button', {
                      key: 'chip',
                      type: 'button',
                      className: 'mm-session-chip',
                      title: translate('openSession'),
                      onClick: () => jumpToSession(draft.sessionLink.id),
                    }, '↗ ' + linkedSessionTitle(draft.sessionLink)),
                    h('button', { key: 'change', type: 'button', className: 'mm-btn', onClick: () => openLinkPicker(draft.sessionLink) }, translate('change')),
                    h('button', { key: 'unlink', type: 'button', className: 'mm-btn', onClick: () => applyLink(null) }, translate('unlink')),
                  ]
                : h('button', { type: 'button', className: 'mm-btn', onClick: () => openLinkPicker(null) }, translate('linkSession')))
              : (function renderPicker() {
                  if (linkOptions.length === 0) {
                    return h('span', { key: 'none', className: 'mm-session-note' }, translate('noSessions'))
                  }
                  const workspace = linkOptions.find(candidate => candidate.id === linkPicker.workspaceId)
                  return [
                    h('select', {
                      key: 'workspace',
                      className: 'mm-select',
                      value: linkPicker.workspaceId,
                      title: translate('workspace'),
                      onChange: event => {
                        const next = linkOptions.find(candidate => candidate.id === event.target.value)
                        setLinkPicker({
                          workspaceId: event.target.value,
                          sessionId: next !== undefined && next.sessions.length > 0 ? next.sessions[0].id : '',
                        })
                      },
                    }, linkOptions.map(candidate => h('option', { key: candidate.id, value: candidate.id }, candidate.title))),
                    h('select', {
                      key: 'session',
                      className: 'mm-select',
                      value: linkPicker.sessionId,
                      title: translate('session'),
                      onChange: event => setLinkPicker({ workspaceId: linkPicker.workspaceId, sessionId: event.target.value }),
                    }, (workspace === undefined ? [] : workspace.sessions).map(session => h('option', { key: session.id, value: session.id }, session.title))),
                    h('button', {
                      key: 'confirm',
                      type: 'button',
                      className: 'mm-btn mm-primary',
                      disabled: workspace === undefined || linkPicker.sessionId.length === 0,
                      onClick: confirmLink,
                    }, translate('confirm')),
                    h('button', { key: 'cancel', type: 'button', className: 'mm-btn', onClick: () => setLinkPicker(null) }, translate('cancel')),
                  ]
                })()),
          h('div', { className: 'mm-form-actions' },
            draft.isNew ? null : h('button', {
              type: 'button',
              className: 'mm-btn mm-danger',
              onClick: deleteDraft,
            }, translate('delete')),
            h('button', { type: 'button', className: 'mm-btn', onClick: () => setEditing(null) }, translate('cancel')),
            h('button', { type: 'button', className: 'mm-btn mm-primary', onClick: commitDraft }, translate('save')))))
      }

      /** The new-map dialog. */
      function renderMapDialog() {
        return h('div', {
          className: 'mm-dialog',
          onPointerDown: event => {
            if (event.target === event.currentTarget) setCreating(null)
          },
        },
        h('div', { className: 'mm-form', onPointerDown: event => event.stopPropagation() },
          h('div', { className: 'mm-form-title' }, translate('newMapTitle')),
          h('input', {
            className: 'mm-input',
            autoFocus: true,
            placeholder: 'map-1',
            value: creating === null ? '' : creating,
            onChange: event => {
              setCreating(event.target.value)
              setCreateNote('')
            },
            onKeyDown: event => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void createMap()
              }
            },
          }),
          h('div', { className: 'mm-form-note' }, createNote),
          h('div', { className: 'mm-form-actions' },
            h('button', { type: 'button', className: 'mm-btn', onClick: () => setCreating(null) }, translate('cancel')),
            h('button', { type: 'button', className: 'mm-btn mm-primary', onClick: () => { void createMap() } }, translate('create')))))
      }

      const cards = doc === null ? [] : doc.cards
      const byId = new Map(cards.map(card => [card.id, card]))
      const edges = []
      if (doc !== null) {
        for (const link of doc.links) {
          const from = byId.get(link.from)
          const to = byId.get(link.to)
          if (from === undefined || to === undefined) continue
          edges.push(renderEdge(link, from, to))
        }
      }
      const linking = linkingRef.current
      if (linking !== null) {
        const source = byId.get(linking.from)
        if (source !== undefined) {
          edges.push(h('line', {
            key: 'preview',
            x1: source.x + CARD_W,
            y1: source.y + CARD_H / 2,
            x2: linking.x,
            y2: linking.y,
            stroke: 'var(--dsw-alias-brand-primary, #3b82f6)',
            strokeWidth: 2,
            strokeDasharray: '5 4',
          }))
        }
      }
      let minX = 0
      let minY = 0
      let maxX = CARD_W
      let maxY = CARD_H
      if (cards.length > 0) {
        minX = Infinity
        minY = Infinity
        maxX = -Infinity
        maxY = -Infinity
        for (const card of cards) {
          minX = Math.min(minX, card.x)
          minY = Math.min(minY, card.y)
          maxX = Math.max(maxX, card.x + CARD_W)
          maxY = Math.max(maxY, card.y + CARD_H)
        }
      }
      // An SVG only hit-tests inside its own box, so the edge layer is sized to
      // the cards (plus a margin) instead of the 1px it used to be.
      const svgBox = {
        x: Math.floor(minX) - 140,
        y: Math.floor(minY) - 140,
        w: Math.ceil(maxX - minX) + 280,
        h: Math.ceil(maxY - minY) + 280,
      }
      const guideNodes = guides.map((guide, index) => guide.axis === 'x'
        ? h('line', {
            key: 'guide-x-' + index,
            className: 'mm-guide',
            x1: guide.at,
            y1: svgBox.y,
            x2: guide.at,
            y2: svgBox.y + svgBox.h,
          })
        : h('line', {
            key: 'guide-y-' + index,
            className: 'mm-guide',
            x1: svgBox.x,
            y1: guide.at,
            x2: svgBox.x + svgBox.w,
            y2: guide.at,
          }))

      const marquee = marqueeRef.current
      const marqueeBox = marquee === null ? null : h('div', {
        className: 'mm-marquee',
        style: {
          left: Math.min(marquee.x1, marquee.x2) + 'px',
          top: Math.min(marquee.y1, marquee.y2) + 'px',
          width: Math.abs(marquee.x2 - marquee.x1) + 'px',
          height: Math.abs(marquee.y2 - marquee.y1) + 'px',
        },
      })

      const [titlePx, bodyPx] = sizePair(titleSize)
      return h('div', {
        className: 'mm-root',
        'data-theme': theme,
        style: { '--mm-title-size': titlePx + 'px', '--mm-body-size': bodyPx + 'px' },
        tabIndex: 0,
        ref: rootRef,
        onKeyDown: event => {
          const tag = event.target && event.target.tagName ? String(event.target.tagName).toLowerCase() : ''
          if (tag === 'input' || tag === 'textarea') {
            if (event.key === 'Escape') {
              setEditing(null)
              setCreating(null)
            }
            return
          }
          const mod = event.ctrlKey || event.metaKey
          if (mod && (event.key === 'z' || event.key === 'Z')) {
            event.preventDefault()
            if (event.shiftKey) void redo()
            else void undo()
            return
          }
          if (mod && (event.key === 'y' || event.key === 'Y')) {
            event.preventDefault()
            void redo()
            return
          }
          if (event.key === 'Escape') {
            setEditing(null)
            setCreating(null)
            setSelection([])
            return
          }
          if (event.code === 'Space') {
            spaceRef.current = true
            event.preventDefault()
            return
          }
          if ((event.key === 'Delete' || event.key === 'Backspace') && selection.length > 0 && editing === null && creating === null) {
            const tag = event.target && event.target.tagName ? String(event.target.tagName).toLowerCase() : ''
            if (tag === 'input' || tag === 'textarea') return
            event.preventDefault()
            deleteSelection()
          }
        },
        onKeyUp: event => {
          if (event.code === 'Space') spaceRef.current = false
        },
      },
      h('div', { className: 'mm-bar' },
        asPanel && sessionBridge !== null
          ? h('button', {
              type: 'button',
              className: 'mm-btn',
              title: translate('back'),
              onClick: () => sessionBridge.closePanel(),
            }, '← ' + translate('back'))
          : null,
        h('select', {
          className: 'mm-select',
          value: map,
          title: translate('map'),
          onChange: event => selectMap(event.target.value),
        }, maps.map(name => h('option', { key: name, value: name }, name))),
        h('button', { type: 'button', className: 'mm-btn', title: translate('newMap'), onClick: openNewMap }, '+ ' + translate('map')),
        h('button', { type: 'button', className: 'mm-btn', title: translate('newCard'), onClick: newCardHere }, '+ ' + translate('newCard')),
        h('select', {
          className: 'mm-select mm-size',
          value: String(titleSize),
          title: translate('fontSize'),
          onChange: event => {
            const next = Number(event.target.value)
            if (!SIZE_STEPS.some(step => step[0] === next)) return
            setTitleSize(next)
            writePref(SIZE_KEY, String(next))
          },
        }, SIZE_STEPS.map(step => h('option', { key: step[0], value: String(step[0]) }, translate('size' + step[0])))),
        h('button', {
          type: 'button',
          className: 'mm-btn' + (bigMode ? ' on' : ''),
          title: translate('big'),
          'aria-pressed': bigMode ? 'true' : 'false',
          onClick: toggleBig,
        }, translate('big')),
        h('button', { type: 'button', className: 'mm-btn', title: translate('align'), onClick: alignToGrid }, translate('align')),
        h('button', { type: 'button', className: 'mm-btn', title: translate('distributeX'), onClick: () => distribute('x') }, '⇔'),
        h('button', { type: 'button', className: 'mm-btn', title: translate('distributeY'), onClick: () => distribute('y') }, '⇕'),
        h('button', {
          type: 'button',
          className: 'mm-btn' + (snapOn ? ' on' : ''),
          title: translate('snap') + (snapOn ? ' · ' + translate('on') : ' · ' + translate('off')),
          'aria-pressed': snapOn ? 'true' : 'false',
          onClick: toggleSnap,
        }, translate('snap')),
        h('button', { type: 'button', className: 'mm-btn', title: translate('undo') + ' (Ctrl+Z)', onClick: () => { void undo() } }, '↶'),
        h('button', { type: 'button', className: 'mm-btn', title: translate('redo') + ' (Ctrl+Shift+Z)', onClick: () => { void redo() } }, '↷'),
        h('div', { className: 'mm-spacer' }),
        h('button', {
          type: 'button',
          className: 'mm-btn',
          title: theme === 'dark' ? translate('toLight') : translate('toDark'),
          onClick: toggleTheme,
        }, theme === 'dark' ? '☾' : '☀'),
        h('button', { type: 'button', className: 'mm-btn', title: translate('fit'), onClick: fit }, translate('fit'))),
      h('div', {
        className: 'mm-canvas',
        ref: canvasRef,
        onPointerDown: onCanvasDown,
        onContextMenu: event => event.preventDefault(),
        onDoubleClick: event => {
          const point = localPoint(event.clientX, event.clientY)
          newCardAt(Math.round(point.x), Math.round(point.y))
        },
      },
      h('div', {
        className: 'mm-world',
        style: { transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.zoom + ')' },
      },
      h('svg', {
        className: 'mm-edges',
        style: { left: svgBox.x + 'px', top: svgBox.y + 'px', width: svgBox.w + 'px', height: svgBox.h + 'px' },
      },
      h('g', { transform: 'translate(' + (-svgBox.x) + ',' + (-svgBox.y) + ')' }, edges, guideNodes)),
      cards.map(renderCard),
      marqueeBox),
      cards.length === 0 && editing === null && doc !== null
        ? h('div', { className: 'mm-empty' }, translate('empty'))
        : null),
      status === 'offline' ? h('div', { className: 'mm-status' }, translate('offline')) : null,
      editing === null ? null : renderDialog(editing),
      creating === null ? null : renderMapDialog())
    }

    /** The full-page panel opened from the left sidebar's panel list. */
    function MindmapPanel() {
      return h('div', { className: 'mm-panel' }, h(MindmapBody, { panel: true }))
    }

    /** Header action shown only in a session a mind-map session link just opened. */
    function ReturnToMindmapAction(props) {
      const sessionId = props !== undefined && props !== null && props.ownerSessionId !== undefined
        ? props.ownerSessionId
        : (props !== undefined && props !== null ? props.sessionId : undefined)
      const [target, setTarget] = React.useState(() => returnGate.get())
      React.useEffect(() => returnGate.subscribe(() => setTarget(returnGate.get())), [])
      if (!matchesReturn(sessionId, target)) return null
      return h('button', {
        type: 'button',
        className: 'mm-return',
        title: translate('returnToMap'),
        onClick: () => { returnToMindMap() },
      }, '← ' + translate('returnToMap'))
    }

    /** The guide card's glyph (also the left-sidebar panel icon, sized by its props). */
    function MindmapIcon(props) {
      const size = props !== undefined && props !== null && Number.isFinite(props.size) ? props.size : 16
      const box = (x, y) => h('rect', {
        x, y, width: 6, height: 6, rx: 1.5,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
      })
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        'aria-hidden': 'true',
        style: { display: 'block', flex: 'none' },
      },
      box(2.5, 9),
      box(15.5, 2.5),
      box(15.5, 15.5),
      h('path', {
        d: 'M8.5 12 H12 M12 12 V5.5 H15.5 M12 12 V18.5 H15.5',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
      }))
    }

    const DICTIONARY = {
      zh: {
        title: '脑图',
        description: '卡片与连线的看板，Agent 与你共享同一份内容。',
        newCard: '卡片',
        cards: '张卡片',
        fit: '适应',
        map: '地图',
        newMap: '新建地图',
        newMapTitle: '新建脑图',
        create: '创建',
        align: '对齐',
        fontSize: '字号',
        big: '大字',
        size11: '小',
        size13: '标准',
        size16: '大',
        size19: '特大',
        distributeX: '横向均匀排列（选中 ≥3 张）',
        distributeY: '纵向均匀排列（选中 ≥3 张）',
        snap: '吸附',
        on: '开',
        off: '关',
        toLight: '切换浅色',
        toDark: '切换深色',
        undo: '撤销',
        redo: '重做',
        mapNameInvalid: '名称只能含字母、数字、点、下划线、连字符',
        mapExists: '这张地图已存在',
        linkSession: '链接到会话',
        change: '更改',
        unlink: '解除链接',
        confirm: '确定',
        openSession: '跳转到会话',
        session: '会话',
        workspace: '工作区',
        noSessions: '没有可选的会话',
        back: '返回会话',
        returnToMap: '返回脑图',
        editCard: '编辑卡片',
        titlePlaceholder: '标题',
        contentPlaceholder: '内容',
        save: '保存',
        cancel: '取消',
        delete: '删除',
        connect: '拖到另一张卡片上连线',
        untitled: '未命名',
        noContent: '写点内容…',
        empty: '双击空白新建卡片 · 拖空白框选 · 双指滑动/空格拖动平移 · 捏合或 Ctrl+滚轮缩放 · 点连线删线 · Ctrl+Z 撤销',
        offline: '宿主未连接，改动可能未保存',
      },
      en: {
        title: 'Mind map',
        description: 'A board of cards and links the agent shares with you.',
        newCard: 'Card',
        cards: 'cards',
        fit: 'Fit',
        map: 'Map',
        newMap: 'New map',
        newMapTitle: 'New mind map',
        create: 'Create',
        align: 'Align',
        fontSize: 'Font size',
        big: 'Big',
        size11: 'Small',
        size13: 'Standard',
        size16: 'Large',
        size19: 'Huge',
        distributeX: 'Spread evenly across (3+ selected)',
        distributeY: 'Spread evenly down (3+ selected)',
        snap: 'Snap',
        on: 'on',
        off: 'off',
        toLight: 'Switch to light',
        toDark: 'Switch to dark',
        undo: 'Undo',
        redo: 'Redo',
        mapNameInvalid: 'Use letters, digits, dot, underscore or hyphen only',
        mapExists: 'That map already exists',
        linkSession: 'Link to session',
        change: 'Change',
        unlink: 'Unlink',
        confirm: 'OK',
        openSession: 'Open session',
        session: 'Session',
        workspace: 'Workspace',
        noSessions: 'No sessions available',
        back: 'Back to chat',
        returnToMap: 'Back to mind map',
        editCard: 'Edit card',
        titlePlaceholder: 'Title',
        contentPlaceholder: 'Content',
        save: 'Save',
        cancel: 'Cancel',
        delete: 'Delete',
        connect: 'Drag onto another card to link',
        untitled: 'Untitled',
        noContent: 'Add some content…',
        empty: 'Double-click for a card · drag empty space to select · two-finger scroll or space-drag to pan · pinch / Ctrl+wheel to zoom · Ctrl+Z to undo',
        offline: 'Host unreachable, edits may not be saved',
      },
    }

    ensureStyle()

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'layout'],
      __test: { snapMove, distributeAxis, readLinkOptions, matchesReturn, returnGate, returnToMindMap },
      apply(ctx) {
        ensureStyle()
        const t = ctx.locale.bind('mindmap')
        translate = t
        const readService = name => {
          try {
            if (typeof ctx.get === 'function') return ctx.get(name)
          } catch {
            // A missing service just leaves the session picker empty.
          }
          return undefined
        }
        const sessionsService = readService('sessions')
        const workspacesService = readService('workspaces')
        const uiWorkspaceService = readService('uiWorkspace')
        const layoutService = readService('layout') || ctx.layout
        sessionBridge = {
          options: () => readLinkOptions(sessionsService, workspacesService),
          subscribe: (listener) => {
            const offs = []
            for (const service of [sessionsService, workspacesService]) {
              try {
                if (service && service.list && typeof service.list.subscribe === 'function') {
                  const off = service.list.subscribe(listener)
                  if (typeof off === 'function') offs.push(off)
                }
              } catch {
                // An unreadable list leaves the picker on its last snapshot.
              }
            }
            return () => {
              for (const off of offs) {
                try { off() } catch { /* already released */ }
              }
            }
          },
          jump: (sessionId) => {
            returnGate.set(sessionId)
            try {
              if (layoutService && layoutService.panelInfo
                && layoutService.panelInfo.getSnapshot().activePanelId === MAIN_PANEL_ID) {
                layoutService.selectPanel(null)
              }
            } catch { /* stays on the panel when the layout refuses */ }
            try {
              if (uiWorkspaceService && typeof uiWorkspaceService.openSession === 'function') {
                uiWorkspaceService.openSession(sessionId)
              }
            } catch { /* an unknown session just does not open */ }
          },
          closePanel: () => {
            try {
              if (layoutService && typeof layoutService.selectPanel === 'function') layoutService.selectPanel(null)
            } catch { /* nothing to leave */ }
          },
          openPanel: () => {
            try {
              if (layoutService && typeof layoutService.selectPanel === 'function') layoutService.selectPanel(MAIN_PANEL_ID)
            } catch { /* the full-page panel is unavailable */ }
          },
        }
        ctx.effect(() => () => { sessionBridge = null; returnGate.set(null) }, 'mindmap: session bridge')
        ctx.effect(() => ctx.locale.register('mindmap', DICTIONARY), 'mindmap: dictionary')
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: '@local/mindmap',
          kind: 'mindmap',
          title: () => t('title'),
          guide: [{
            id: 'mindmap',
            order: 30,
            title: () => t('title'),
            description: () => t('description'),
            icon: MindmapIcon,
          }],
        }), 'mindmap: tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: '@local/mindmap',
          locale: 'mindmap',
        }, MindmapBody)), 'mindmap: tab body')
        // A full-page panel opened from the left sidebar's panel list (Plugins,
        // Scheduled tasks, …), sharing the same board and store as the tab.
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: MAIN_PANEL_ID,
          locale: 'mindmap',
        }, MindmapPanel)), 'mindmap: main panel')
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: MAIN_PANEL_ID,
          order: 20,
          locale: 'mindmap',
          label: () => t('title'),
        }, MindmapIcon)), 'mindmap: sidebar entry')
        // A session reached from a card's link shows a "back to mind map" button
        // at the left of its header; normally opened sessions render nothing.
        ctx.effect(() => ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
          name: 'conversation.session.header.actions',
          id: 'mindmap-return',
          order: -10,
          locale: 'mindmap',
          inject: sessionId => ({ ownerSessionId: sessionId }),
        }, ReturnToMindmapAction)), 'mindmap: return action')
      },
    }
  },
})
