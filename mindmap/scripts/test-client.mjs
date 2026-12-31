import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

let failures = 0
function check(label, condition, detail) {
  if (condition) return
  failures += 1
  console.log('FAIL ' + label + (detail === undefined ? '' : ' :: ' + JSON.stringify(detail).slice(0, 500)))
}

// ---- a miniature React: just enough hooks and elements to run the body ----
const stateSlots = []
const refSlots = []
const effectSlots = []
let hookIndex = 0
let collected = []
let componentRender
let tree

function resetHooks() { hookIndex = 0; collected = [] }

const canvasListeners = new Map()
function box() {
  return {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 }),
    addEventListener(type, fn) {
      if (!canvasListeners.has(type)) canvasListeners.set(type, [])
      canvasListeners.get(type).push(fn)
    },
    removeEventListener: () => {},
    focus: () => {},
  }
}

const fakeReact = {
  createElement(type, props, ...children) {
    const flat = children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false)
    const merged = { ...(props || {}), children: flat.length === 1 ? flat[0] : flat }
    if (merged.ref && typeof merged.ref === 'object') merged.ref.current = box()
    return { type, props: merged }
  },
  useState(initial) {
    const slot = hookIndex++
    if (!(slot in stateSlots)) stateSlots[slot] = typeof initial === 'function' ? initial() : initial
    const set = value => {
      stateSlots[slot] = typeof value === 'function' ? value(stateSlots[slot]) : value
      renderOnce()
    }
    return [stateSlots[slot], set]
  },
  useRef(initial) {
    const slot = hookIndex++
    if (!(slot in refSlots)) refSlots[slot] = { current: initial }
    return refSlots[slot]
  },
  useEffect(fn, deps) {
    const slot = hookIndex++
    effectSlots[slot] = effectSlots[slot] || { deps: undefined }
    const record = effectSlots[slot]
    const changed = record.deps === undefined
      || deps === undefined
      || deps.length !== record.deps.length
      || deps.some((value, at) => value !== record.deps[at])
    if (changed) {
      record.deps = deps === undefined ? undefined : [...deps]
      collected.push(() => { fn() })
    }
  },
}

function renderOnce() {
  resetHooks()
  tree = componentRender()
  const run = [...collected]
  collected = []
  for (const effect of run) effect()
  return tree
}

const walk = node => {
  const out = []
  if (node === null || node === undefined || typeof node !== 'object') return out
  if (Array.isArray(node)) { for (const child of node) out.push(...walk(child)); return out }
  out.push(node)
  if (node.props && node.props.children !== undefined) out.push(...walk(node.props.children))
  return out
}
const byClass = (nodes, name) => nodes.filter(node => node.props && typeof node.props.className === 'string'
  && node.props.className.split(' ').indexOf(name) !== -1)
const cardNodes = nodes => nodes.filter(node => node.props && typeof node.props.className === 'string'
  && node.props.className.split(' ').indexOf('mm-card') !== -1)
const button = (nodes, text) => nodes.find(node => node.type === 'button' && typeof node.props.children === 'string'
  && node.props.children.indexOf(text) !== -1)
const settle = async () => { for (let i = 0; i < 8; i += 1) await new Promise(resolve => setTimeout(resolve, 0)) }

// ---- window stub with a listener registry for drag gestures ----
const winListeners = new Map()
let moduleConfig
globalThis.window = {
  __ModuleLoader__: { load: config => { moduleConfig = config } },
  addEventListener(type, fn) {
    if (!winListeners.has(type)) winListeners.set(type, new Set())
    winListeners.get(type).add(fn)
  },
  removeEventListener(type, fn) {
    if (winListeners.has(type)) winListeners.get(type).delete(fn)
  },
}
const emitWindow = (type, event) => {
  for (const fn of [...(winListeners.get(type) || [])]) fn(event)
}

const here = dirname(fileURLToPath(import.meta.url))
await import(pathToFileURL(join(here, '..', 'client.js')).href)
check('loader invoked', moduleConfig !== undefined)
check('module id', moduleConfig && moduleConfig.id === '@local/mindmap', moduleConfig && moduleConfig.id)

// ---- a server the client can talk to ----
const maps = ['main']
let serverDoc = {
  map: 'prefmap',
  revision: 3,
  cards: [
    { id: 'c1', title: 'Root', content: 'the question', color: 'emerald', x: 40, y: 40 },
    { id: 'c2', title: 'Branch', content: 'an answer', color: 'sky', x: 300, y: 230 },
    { id: 'c3', title: 'Leaf', content: 'detail', color: 'rose', x: 560, y: 420 },
  ],
  links: [{ id: 'l1', from: 'c1', to: 'c2', label: '' }],
  view: { x: 0, y: 0, zoom: 1 },
}
const posted = []
const clone = value => JSON.parse(JSON.stringify(value))

globalThis.fetch = async (url, init) => {
  if (init && init.method === 'POST') {
    const body = JSON.parse(init.body)
    posted.push(body)
    const op = body.op || {}
    const doc = clone(serverDoc)
    doc.revision += 1
    if (body.map && body.map !== doc.map) {
      doc.map = body.map
      doc.cards = []
      doc.links = []
    }
    if (op.type === 'replace') {
      doc.cards = clone(op.cards || [])
      doc.links = clone(op.links || [])
    } else if (op.type === 'upsert_card') {
      const at = doc.cards.findIndex(card => card.id === op.card.id)
      if (at >= 0) doc.cards[at] = { ...doc.cards[at], ...op.card }
      else doc.cards.push({ id: 'c9', title: '', content: '', color: 'slate', x: 0, y: 0, ...op.card })
    } else if (op.type === 'unlink') {
      doc.links = doc.links.filter(link => link.id !== op.id)
    } else if (op.type === 'delete_card') {
      doc.cards = doc.cards.filter(card => card.id !== op.id)
      doc.links = doc.links.filter(link => link.from !== op.id && link.to !== op.id)
    } else if (op.type === 'create_map') {
      if (maps.indexOf(body.map) === -1) maps.push(body.map)
    }
    serverDoc = doc
    return { ok: true, json: async () => ({ ok: true, doc, maps }) }
  }
  return { ok: true, json: async () => ({ ok: true, doc: serverDoc, maps }) }
}
globalThis.setInterval = () => 0
globalThis.clearInterval = () => {}

// ---- apply() against a fake client context ----
const zh = {
  title: '脑图', description: 'x', newCard: '卡片', cards: '张卡片', fit: '适应', map: '地图',
  newMap: '新建地图', newMapTitle: '新建脑图', create: '创建', align: '对齐',
  fontSize: '字号', big: '大字', size11: '小', size13: '标准', size16: '大', size19: '特大',
  undo: '撤销', redo: '重做', snap: '吸附', on: '开', off: '关',
  distributeX: '横向均匀排列（选中 ≥3 张）', distributeY: '纵向均匀排列（选中 ≥3 张）',
  toLight: '切换浅色', toDark: '切换深色', mapNameInvalid: '名称只能含字母、数字、点、下划线、连字符',
  mapExists: '这张地图已存在', editCard: '编辑卡片', titlePlaceholder: '标题', contentPlaceholder: '内容',
  save: '保存', cancel: '取消', delete: '删除', connect: '连线', untitled: '未命名',
  noContent: '写点内容…', empty: '双击空白新建卡片', offline: '宿主未连接',
  linkSession: '链接到会话', change: '更改', unlink: '解除链接', confirm: '确定',
  openSession: '跳转到会话', session: '会话', workspace: '工作区', noSessions: '没有可选的会话', back: '返回会话',
  returnToMap: '返回脑图',
}
let tabType
let bodyComponent
let slotRegistration
const registrations = new Map()
const openSessionCalls = []
const panelSelects = []
const sessionsService = {
  list: {
    getSnapshot: () => ({
      ids: ['s1', 's2'],
      byId: {
        s1: { id: 's1', title: 'Session A', displayTitle: 'Session A' },
        s2: { id: 's2', title: 'Session B', displayTitle: 'Session B' },
      },
    }),
    subscribe: () => () => {},
  },
}
const workspacesService = {
  list: {
    getSnapshot: () => ({
      items: [
        { workspaceId: 'w1', title: 'Workspace One', path: 'C:/one', sessionIds: ['s1', 's2'] },
      ],
    }),
    subscribe: () => () => {},
  },
}
const uiWorkspaceService = { openSession: id => { openSessionCalls.push(id) } }
const layoutStub = {
  panelInfo: { getSnapshot: () => ({ activePanelId: null }) },
  selectPanel: id => { panelSelects.push(id) },
}
const ctx = {
  locale: { bind: () => key => (zh[key] === undefined ? key : zh[key]), register: () => () => {} },
  sidebarRightTabs: { register: definition => { tabType = definition; return () => {} } },
  slots: {
    inject: (name, factory) => factory(),
    register: (options, component) => {
      registrations.set(options.name, { options, component })
      if (options.name === 'sidebar.right.pane.tab') {
        slotRegistration = options
        bodyComponent = component
      }
      return () => {}
    },
  },
  layout: layoutStub,
  get: name => ({
    sessions: sessionsService,
    workspaces: workspacesService,
    uiWorkspace: uiWorkspaceService,
    layout: layoutStub,
  })[name],
  effect: fn => fn(),
}
const exported = moduleConfig.factory(name => {
  if (name !== 'react') throw new Error('unexpected require: ' + name)
  return fakeReact
})
exported.apply(ctx)
check('tab type registered', tabType !== undefined && tabType.kind === 'mindmap', tabType && tabType.kind)
check('body seat', slotRegistration && slotRegistration.name === 'sidebar.right.pane.tab', slotRegistration)
check('main panel registered', registrations.has('main') && registrations.get('main').options.key === 'mindmap', registrations.get('main') && registrations.get('main').options)
check('sidebar entry registered', registrations.has('sidebar.panellist') && registrations.get('sidebar.panellist').options.id === 'mindmap', registrations.get('sidebar.panellist') && registrations.get('sidebar.panellist').options)
check('sidebar entry label', registrations.has('sidebar.panellist') && registrations.get('sidebar.panellist').options.label() === '脑图')
const panelComponent = registrations.get('main') && registrations.get('main').component
check('panel component wraps the body', typeof panelComponent === 'function' && panelComponent().props.className === 'mm-panel')
// pure option reader
const optionsPure = exported.__test.readLinkOptions(sessionsService, workspacesService)
check('link options shape', JSON.stringify(optionsPure) === JSON.stringify([{ id: 'w1', title: 'Workspace One', sessions: [{ id: 's1', title: 'Session A' }, { id: 's2', title: 'Session B' }] }]), optionsPure)

// ---- the browser remembers the last map in localStorage ----
const storedPrefs = new Map([['dsh.mindmap.map', 'prefmap']])
globalThis.localStorage = {
  getItem: key => (storedPrefs.has(key) ? storedPrefs.get(key) : null),
  setItem: (key, value) => { storedPrefs.set(key, String(value)) },
  removeItem: key => { storedPrefs.delete(key) },
}

// ---- render ----
componentRender = bodyComponent
renderOnce()
await settle()
let nodes = walk(tree)
check('three cards rendered', cardNodes(nodes).length === 3, cardNodes(nodes).length)
check('edge drawn', nodes.some(node => node.type === 'path' && node.props.className === 'mm-edge'))
check('dark by default', byClass(nodes, 'mm-root')[0].props['data-theme'] === 'dark', byClass(nodes, 'mm-root')[0].props['data-theme'])
const mapSelectEarly = nodes.find(node => node.type === 'select' && node.props.title === '地图')
check('opens the remembered map', mapSelectEarly !== undefined && mapSelectEarly.props.value === 'prefmap', mapSelectEarly && mapSelectEarly.props.value)
check('edge layer is sized to the board', Number(String(nodes.find(n => n.type === 'svg' && n.props.className === 'mm-edges').props.style.width).replace('px', '')) > 200)

// ---- link a card to a session from the editor ----
const cardForLink = cardNodes(nodes)[0]
cardForLink.props.onDoubleClick({ stopPropagation() {} })
nodes = walk(tree)
const linkBtn = button(nodes, '链接到会话')
check('link button present', linkBtn !== undefined)
linkBtn.props.onClick()
nodes = walk(tree)
const pickerSelects = nodes.filter(n => n.type === 'select')
check('picker shows workspace and session selects', pickerSelects.some(s => s.props.title === '工作区') && pickerSelects.some(s => s.props.title === '会话'), pickerSelects.map(s => s.props.title))
const sessionSelect = pickerSelects.find(s => s.props.title === '会话')
check('session options show only names', sessionSelect !== undefined && sessionSelect.props.children.map(o => o.props.children).join('|') === 'Session A|Session B',
  sessionSelect && sessionSelect.props.children.map(o => o.props.children))
const confirmBtn = button(nodes, '确定')
check('confirm button', confirmBtn !== undefined)
confirmBtn.props.onClick()
await settle()
nodes = walk(tree)
const chip = nodes.find(n => n.props && n.props.className === 'mm-session-chip')
check('linked chip shows the session', chip !== undefined && String(chip.props.children).indexOf('Session A') !== -1, chip && chip.props.children)
check('link saved through upsert', posted.some(b => b.op.type === 'upsert_card' && b.op.card.sessionLink && b.op.card.sessionLink.id === 's1' && b.op.card.sessionLink.title === 'Session A'),
  posted.filter(b => b.op.type === 'upsert_card').map(b => b.op.card))
chip.props.onClick()
check('chip jumps to the session', openSessionCalls[0] === 's1', openSessionCalls)
nodes = walk(tree)
const badge = nodes.find(n => n.props && n.props.className === 'mm-session')
check('card badge shows the link', badge !== undefined && String(badge.props.children).indexOf('Session A') !== -1, badge && badge.props.children)
badge.props.onClick({ stopPropagation() {} })
check('badge jumps to the session', openSessionCalls[1] === 's1', openSessionCalls)
check('jump marks the return target', exported.__test.returnGate.get() === 's1', exported.__test.returnGate.get())
check('return target matches only that session', exported.__test.matchesReturn('s1', 's1') && !exported.__test.matchesReturn('s9', 's1'))
check('header return action registered', registrations.has('conversation.session.header.actions') && registrations.get('conversation.session.header.actions').options.id === 'mindmap-return',
  registrations.get('conversation.session.header.actions') && registrations.get('conversation.session.header.actions').options)
check('jump did not switch the main panel', panelSelects.length === 0, panelSelects)
exported.__test.returnToMindMap()
check('return opens the full mind map panel', panelSelects[0] === 'mindmap', panelSelects)
check('return clears the return target', exported.__test.returnGate.get() === null, exported.__test.returnGate.get())

// ---- change and unlink from the editor ----
cardNodes(nodes)[0].props.onDoubleClick({ stopPropagation() {} })
nodes = walk(tree)
const changeBtn = button(nodes, '更改')
check('change button present', changeBtn !== undefined)
changeBtn.props.onClick()
nodes = walk(tree)
const sessionSelect2 = nodes.filter(n => n.type === 'select').find(s => s.props.title === '会话')
sessionSelect2.props.onChange({ target: { value: 's2' } })
nodes = walk(tree)
button(nodes, '确定').props.onClick()
await settle()
nodes = walk(tree)
const chip2 = nodes.find(n => n.props && n.props.className === 'mm-session-chip')
check('chip changed to Session B', chip2 !== undefined && String(chip2.props.children).indexOf('Session B') !== -1, chip2 && chip2.props.children)
check('change saved', posted.some(b => b.op.type === 'upsert_card' && b.op.card.sessionLink && b.op.card.sessionLink.id === 's2'))
const unlinkBtn = button(nodes, '解除链接')
check('unlink button present', unlinkBtn !== undefined)
unlinkBtn.props.onClick()
await settle()
nodes = walk(tree)
check('unlink clears the link', posted.some(b => b.op.type === 'upsert_card' && b.op.card.sessionLink === null && b.op.card.id === 'c1'), posted.filter(b => b.op.type === 'upsert_card').map(b => b.op.card))
check('link button returns', button(nodes, '链接到会话') !== undefined)
// close the dialog again
const cancelBtn = nodes.filter(n => n.type === 'button' && n.props.children === '取消').pop()
if (cancelBtn) cancelBtn.props.onClick()
nodes = walk(tree)

// ---- clicking a line deletes it ----
const hit = nodes.find(node => node.props && node.props.className === 'mm-edge-hit')
check('edge hit path present', hit !== undefined)
hit.props.onClick({ stopPropagation() {} })
await settle()
check('unlink posted', posted.some(body => body.op.type === 'unlink' && body.op.id === 'l1'), posted.map(b => b.op.type))
nodes = walk(tree)
check('edge gone', nodes.some(node => node.props && node.props.className === 'mm-edge') === false)

// ---- marquee selection covers both cards ----
const canvas = byClass(nodes, 'mm-canvas')[0]
check('canvas present', canvas !== undefined)
canvas.props.onPointerDown({ button: 0, clientX: 5, clientY: 5, shiftKey: false, preventDefault() {}, stopPropagation() {} })
emitWindow('pointermove', { clientX: 790, clientY: 590 })
emitWindow('pointerup', { clientX: 790, clientY: 590 })
nodes = walk(tree)
const selected = cardNodes(nodes).filter(node => node.props.className.indexOf('sel') !== -1)
check('marquee selected every card', selected.length === 3, selected.length)

// ---- Delete removes them locally and on the server ----
const root = byClass(nodes, 'mm-root')[0]
const key = (extra) => ({
  key: '', code: '', target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {}, ...extra,
})
root.props.onKeyDown(key({ key: 'Delete' }))
await settle()
nodes = walk(tree)
check('delete emptied the board', cardNodes(nodes).length === 0, cardNodes(nodes).length)
check('delete posted a replace', posted.some(body => body.op.type === 'replace' && body.op.cards.length === 0), posted.length)

// ---- Ctrl+Z restores the board ----
root.props.onKeyDown(key({ key: 'z', ctrlKey: true }))
await settle()
nodes = walk(tree)
check('undo restored the cards', cardNodes(nodes).length === 3, cardNodes(nodes).length)
check('undo posted a replace', posted.filter(body => body.op.type === 'replace').length >= 1, posted.length)

// ---- Ctrl+Shift+Z redoes the delete ----
root.props.onKeyDown(key({ key: 'z', ctrlKey: true, shiftKey: true }))
await settle()
nodes = walk(tree)
check('redo removed them again', cardNodes(nodes).length === 0, cardNodes(nodes).length)

// ---- align snaps a selection onto the grid ----
root.props.onKeyDown(key({ key: 'z', ctrlKey: true }))   // back to three cards
await settle()
nodes = walk(tree)
// the delete cleared the selection, so select everything again for the layout actions
byClass(nodes, 'mm-canvas')[0].props.onPointerDown({ button: 0, clientX: 5, clientY: 5, shiftKey: false, preventDefault() {}, stopPropagation() {} })
emitWindow('pointermove', { clientX: 790, clientY: 590 })
emitWindow('pointerup', { clientX: 790, clientY: 590 })
nodes = walk(tree)
check('reselected three', cardNodes(nodes).filter(node => node.props.className.indexOf('sel') !== -1).length === 3)
const alignBtn = button(nodes, '对齐')
check('align button', alignBtn !== undefined)
alignBtn.props.onClick()
await settle()
const snapped = posted.filter(body => body.op.type === 'replace').pop()
check('align snapped to the grid', snapped !== undefined && snapped.op.cards.every(card => card.x % 24 === 0 && card.y % 24 === 0), snapped && snapped.op.cards.map(c => [c.x, c.y]))

// ---- font size picker ----
const sizeSelect = nodes.find(node => node.type === 'select' && String(node.props.className).indexOf('mm-size') !== -1)
check('size picker present', sizeSelect !== undefined, nodes.filter(n => n.type === 'select').map(n => n.props.className))
sizeSelect.props.onChange({ target: { value: '19' } })
nodes = walk(tree)
check('size token applied', byClass(nodes, 'mm-root')[0].props.style['--mm-title-size'] === '19px',
  byClass(nodes, 'mm-root')[0].props.style)
const bodyToken = byClass(nodes, 'mm-root')[0].props.style['--mm-body-size']
check('body token follows', bodyToken === '16px', bodyToken)

// ---- big-text mode hides content until a card is clicked ----
const bigBtn = nodes.find(node => node.type === 'button' && node.props.children === '大字')
check('big button', bigBtn !== undefined)
bigBtn.props.onClick()
nodes = walk(tree)
check('big mode marks cards', cardNodes(nodes).every(node => node.props.className.indexOf('big') !== -1),
  cardNodes(nodes).map(n => n.props.className))
check('no card is open yet', cardNodes(nodes).every(node => node.props.className.indexOf('open') === -1))
const firstCard = cardNodes(nodes)[0]
firstCard.props.onPointerDown({ button: 0, clientX: 100, clientY: 100, shiftKey: false, stopPropagation() {}, preventDefault() {} })
emitWindow('pointerup', { clientX: 100, clientY: 100 })
nodes = walk(tree)
check('clicked card opens', cardNodes(nodes).some(node => node.props.className.indexOf('open') !== -1),
  cardNodes(nodes).map(n => n.props.className))
check('only one card opened', cardNodes(nodes).filter(node => node.props.className.indexOf('open') !== -1).length === 1)
cardNodes(nodes).find(node => node.props.className.indexOf('open') !== -1)
  .props.onPointerDown({ button: 0, clientX: 100, clientY: 100, shiftKey: false, stopPropagation() {}, preventDefault() {} })
emitWindow('pointerup', { clientX: 100, clientY: 100 })
nodes = walk(tree)
check('clicking again closes it', cardNodes(nodes).every(node => node.props.className.indexOf('open') === -1))
nodes.find(node => node.type === 'button' && node.props.children === '大字').props.onClick()
nodes = walk(tree)
check('big mode off clears the marks', cardNodes(nodes).every(node => node.props.className.indexOf('big') === -1))

// ---- even spacing along the x axis ----
const spreadBtn = nodes.find(node => node.type === 'button' && node.props.children === '⇔')
check('distribute button', spreadBtn !== undefined)
spreadBtn.props.onClick()
await settle()
const spread = posted.filter(body => body.op.type === 'replace').pop()
const xs = spread.op.cards.map(card => card.x).sort((a, b) => a - b)
check('spread keeps the ends', xs[0] === 48, xs)
check('spread evens the gaps', xs[1] - xs[0] === xs[2] - xs[1], xs)
nodes = walk(tree)

// ---- snapping and distribution as pure helpers ----
const pure = exported.__test
const snapNear = pure.snapMove(
  [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 332, y: 300 }],
  new Set(['a']),
  { x: 100, y: 100 },
  -4, 0, 8,
)
check('snap pulls the edge in', snapNear.dx === 0, snapNear.dx)
check('snap reports a guide', snapNear.guides.length === 1 && snapNear.guides[0].axis === 'x' && snapNear.guides[0].at === 332, snapNear.guides)
const snapFar = pure.snapMove(
  [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 332, y: 300 }],
  new Set(['a']),
  { x: 100, y: 100 },
  -40, 0, 8,
)
check('far drag is untouched', snapFar.dx === -40 && snapFar.guides.length === 0, snapFar)
const spreadPure = pure.distributeAxis(
  [{ id: 'a', x: 0 }, { id: 'b', x: 10 }, { id: 'c', x: 100 }, { id: 'd', x: 999 }],
  ['a', 'b', 'c'], 'x',
)
check('distribute pure', spreadPure.get('a') === 0 && spreadPure.get('b') === 50 && spreadPure.get('c') === 100, [...spreadPure])
check('distribute needs three', pure.distributeAxis([{ id: 'a', x: 0 }, { id: 'b', x: 10 }], ['a', 'b'], 'x') === null)

// ---- snap toggle and theme toggle are on the bar ----
const snapBtn = nodes.find(node => node.type === 'button' && node.props.children === '吸附')
check('snap button', snapBtn !== undefined)
check('snap on by default', String(snapBtn.props.className).indexOf(' on') !== -1, snapBtn.props.className)
snapBtn.props.onClick()
nodes = walk(tree)
check('snap toggles off', String(nodes.find(node => node.type === 'button' && node.props.children === '吸附').props.className).indexOf(' on') === -1)
const themeBtn = nodes.find(node => node.type === 'button' && node.props.children === '☾')
check('theme button', themeBtn !== undefined)
themeBtn.props.onClick()
nodes = walk(tree)
check('theme flips to light', byClass(nodes, 'mm-root')[0].props['data-theme'] === 'light', byClass(nodes, 'mm-root')[0].props['data-theme'])
themeBtn.props.onClick === themeBtn.props.onClick

// ---- new map dialog ----
nodes = walk(tree)
const newMapBtn = nodes.find(node => node.type === 'button' && typeof node.props.children === 'string'
  && node.props.children.indexOf('地图') !== -1 && node.props.children.indexOf('新建地图') === -1)
check('new map button', newMapBtn !== undefined, nodes.filter(n => n.type === 'button').map(n => n.props.children))
newMapBtn.props.onClick()
nodes = walk(tree)
const input = nodes.find(node => node.props && node.props.className === 'mm-input')
check('new map dialog input', input !== undefined)
input.props.onChange({ target: { value: 'study-1' } })
nodes = walk(tree)
const create = nodes.find(node => node.type === 'button' && node.props.className
  && node.props.className.indexOf('mm-btn mm-primary') === 0)
create.props.onClick()
await settle()
check('create_map posted', posted.some(body => body.op.type === 'create_map' && body.map === 'study-1'),
  posted.filter(body => body.op.type === 'create_map'))
check('map switched', maps.indexOf('study-1') !== -1, maps)
check('remembers the last map', storedPrefs.get('dsh.mindmap.map') === 'study-1', storedPrefs.get('dsh.mindmap.map'))

// ---- an invalid name is refused without a request ----
const createCount = posted.filter(body => body.op.type === 'create_map').length
nodes = walk(tree)
const again = nodes.find(node => node.type === 'button' && typeof node.props.children === 'string'
  && node.props.children.indexOf('地图') !== -1 && node.props.children.indexOf('新建地图') === -1)
again.props.onClick()
nodes = walk(tree)
const input2 = nodes.find(node => node.props && node.props.className === 'mm-input')
input2.props.onChange({ target: { value: '../evil' } })
nodes = walk(tree)
const create2 = nodes.find(node => node.type === 'button' && node.props.className
  && node.props.className.indexOf('mm-btn mm-primary') === 0)
create2.props.onClick()
await settle()
check('bad name refused', posted.filter(body => body.op.type === 'create_map').length === createCount)

// ---- two-finger scroll pans; pinch zooms around the pointer ----
const worldTransform = () => {
  const world = byClass(walk(tree), 'mm-world')[0]
  const match = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)\s*scale\(([-\d.]+)\)/.exec(world.props.style.transform)
  return { x: Number(match[1]), y: Number(match[2]), zoom: Number(match[3]) }
}
const wheelHandlers = canvasListeners.get('wheel') || []
check('wheel listener attached', wheelHandlers.length > 0)
const fakeWheel = extra => ({
  preventDefault() {}, deltaMode: 0, deltaX: 0, deltaY: 0, ctrlKey: false, clientX: 0, clientY: 0, ...extra,
})
const beforePan = worldTransform()
for (const fn of wheelHandlers) fn(fakeWheel({ deltaX: 20, deltaY: 30, clientX: 100, clientY: 100 }))
const afterPan = worldTransform()
check('two-finger scroll pans by the delta',
  Math.round(beforePan.x - afterPan.x) === 20 && Math.round(beforePan.y - afterPan.y) === 30, { beforePan, afterPan })
check('pan keeps the zoom', afterPan.zoom === beforePan.zoom, afterPan.zoom)
const pinchAt = { clientX: 120, clientY: 80 }
const worldAtPointer = view => ({ x: (pinchAt.clientX - view.x) / view.zoom, y: (pinchAt.clientY - view.y) / view.zoom })
const anchorBefore = worldAtPointer(afterPan)
for (const fn of wheelHandlers) fn(fakeWheel({ deltaY: -50, ctrlKey: true, ...pinchAt }))
const afterZoom = worldTransform()
check('pinch zooms in', afterZoom.zoom > afterPan.zoom, afterZoom.zoom)
const anchorAfter = worldAtPointer(afterZoom)
check('pinch keeps the point under the fingers',
  Math.abs(anchorBefore.x - anchorAfter.x) < 1e-6 && Math.abs(anchorBefore.y - anchorAfter.y) < 1e-6, { anchorBefore, anchorAfter })
for (const fn of wheelHandlers) fn(fakeWheel({ deltaY: 50, ctrlKey: true }))
check('reverse pinch returns to the same zoom', Math.abs(worldTransform().zoom - afterPan.zoom) < 1e-9, worldTransform().zoom)

console.log(failures === 0 ? 'ALL CLIENT TESTS PASSED' : failures + ' FAILURES')
process.exit(failures === 0 ? 0 : 1)
