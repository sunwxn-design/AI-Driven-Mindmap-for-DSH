import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStore, toolDefinition, apply } from '../index.js'

const dir = mkdtempSync(join(tmpdir(), 'mm-test-'))
let failures = 0

function check(label, condition, detail) {
  if (condition) return
  failures += 1
  console.log('FAIL ' + label + (detail === undefined ? '' : ' :: ' + JSON.stringify(detail)))
}

function eq(label, actual, expected) {
  check(label, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected })
}

const store = createStore({ dir })
const tool = toolDefinition(store)

// 1. Empty read
const empty = await tool.execute({ action: 'read' })
check('empty ok', empty.ok)
eq('empty cards', empty.cards, [])
check('empty summary', empty.summary.includes('0 cards'), empty.summary)

// 2. add_cards
const added = await tool.execute({
  action: 'add_cards',
  cards: [
    { title: 'Root', content: 'the question', color: 'emerald' },
    { title: 'A', content: 'first branch' },
    { title: 'B', content: 'second branch', color: 'sky' },
  ],
})
check('add ok', added.ok && added.cards.length === 3, added)
const [root, a, b] = added.cards.map(c => c.id)
check('ids unique', new Set([root, a, b]).size === 3)
check('auto layout spread', added.cards[1].x > added.cards[0].x, added.cards)
eq('colors', added.cards.map(c => c.color), ['emerald', 'slate', 'sky'])

// 3. connect + duplicate
const linked = await tool.execute({ action: 'connect', from: root, to: a })
check('link ok', linked.ok && linked.links.length === 1, linked)
const dup = await tool.execute({ action: 'connect', from: root, to: a })
check('duplicate refused', dup.ok === false, dup.summary)
const selfLink = await tool.execute({ action: 'connect', from: root, to: root })
check('self refused', selfLink.ok === false)
const ghost = await tool.execute({ action: 'connect', from: root, to: 'nope' })
check('ghost refused', ghost.ok === false)

// 4. update_card
const patched = await tool.execute({ action: 'update_card', card_id: a, title: 'A2', color: 'rose', x: 400 })
const cardA = patched.cards.find(c => c.id === a)
eq('patched fields', [cardA.title, cardA.color, cardA.x], ['A2', 'rose', 400])
const missing = await tool.execute({ action: 'update_card', card_id: 'nope', title: 'x' })
check('missing card refused', missing.ok === false)

// 4b. session link on a card, and reading the linked transcript
const withLink = await tool.execute({ action: 'update_card', card_id: a, session_id: 'session-abc', session_title: 'Earlier chat', session_workspace: 'w1' })
const cardLinked = withLink.cards.find(c => c.id === a)
eq('session link fields', [cardLinked.sessionId, cardLinked.sessionTitle, cardLinked.sessionWorkspace], ['session-abc', 'Earlier chat', 'w1'])
const afterLinkRead = await tool.execute({ action: 'read' })
check('read shows the link', afterLinkRead.summary.includes('session-abc') && afterLinkRead.summary.includes('Earlier chat'), afterLinkRead.summary)
let readCall
store.readSession = async (id, max) => { readCall = [id, max]; return { ok: true, text: 'TRANSCRIPT ' + id } }
const linkedRead = await tool.execute({ action: 'read_session', card_id: a, max_chars: 4000 })
check('read_session ok', linkedRead.ok === true && linkedRead.summary === 'TRANSCRIPT session-abc', linkedRead.summary)
eq('read_session passes id and budget', readCall, ['session-abc', 4000])
const noLinkRead = await tool.execute({ action: 'read_session', card_id: b })
check('read_session without link refused', noLinkRead.ok === false, noLinkRead.summary)
const linkedByB = await tool.execute({ action: 'update_card', card_id: b, session_id: 'session-xyz' })
check('link by id only', linkedByB.cards.find(c => c.id === b).sessionId === 'session-xyz')
store.readSession = async () => ({ ok: false, error: 'session missing' })
const deadRead = await tool.execute({ action: 'read_session', card_id: b })
check('read_session reports failure', deadRead.ok === false && deadRead.summary === 'session missing')
const clearedLink = await tool.execute({ action: 'update_card', card_id: b, session_id: '' })
check('empty session_id clears link', clearedLink.cards.find(c => c.id === b).sessionId === '')

// 5. revision climbs on edits, not on reads
const before = (await tool.execute({ action: 'read' })).revision
const readAgain = await tool.execute({ action: 'read' })
eq('read keeps revision', readAgain.revision, before)

// 6. delete card drops its links
const deleted = await tool.execute({ action: 'delete_cards', card_ids: [root] })
check('delete ok', deleted.ok && deleted.cards.length === 2, deleted)
eq('links cleaned', deleted.links, [])

// 7. persistence round-trip
store.flush('main')
const disk = JSON.parse(readFileSync(join(dir, 'main.json'), 'utf8'))
eq('disk cards', disk.cards.length, 2)
const reloaded = createStore({ dir })
const afterReload = await toolDefinition(reloaded).execute({ action: 'read' })
eq('reload keeps cards', afterReload.cards.length, 2)
eq('reload keeps revision', afterReload.revision >= 3, true)
eq('reload keeps session link', afterReload.cards.find(c => c.id === a).sessionId, 'session-abc')

// 8. map name fallback and named maps
const named = await tool.execute({ action: 'add_cards', map: 'study', cards: [{ title: 'only' }] })
check('named map works', named.ok && named.map === 'study', named)
const hostile = await tool.execute({ action: 'read', map: '../../etc/passwd' })
eq('hostile map falls back', hostile.map, 'main')
check('maps listed', named.maps.includes('main') && named.maps.includes('study'), named.maps)

// 9. the HTTP face, through a fake context
process.env.DSH_HOME = dir
const routes = new Map()
const registered = []
const ctx = {
  tools: { register: def => { registered.push(def); return () => {} } },
  webServer: {
    register: options => { routes.set(options.path, options); return () => {} },
    getOrigin: () => 'http://127.0.0.1:1234',
  },
  get: name => name === 'sessionQuery' ? {
    readSurface: async id => ({
      events: [
        { type: 'user/message', data: { role: 'user', content: [{ type: 'text', text: 'Hello from session ' + id }] } },
        { type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: 'Here is the answer' }, { type: 'tool_use', name: 'x' }] } } },
        { type: 'tool/result', data: {} },
        { type: 'system/message', data: { content: [{ type: 'text', text: 'ignore me' }] } },
      ],
    }),
  } : undefined,
  effect: fn => fn(),
}
apply(ctx)
check('tool registered', registered.some(d => d.name === 'mindmap'))
check('state route registered', routes.has('/mindmap/state') && typeof routes.get('/mindmap/state').resource === 'function')
check('op route registered as a handler', routes.has('/mindmap/op') && typeof routes.get('/mindmap/op').handler === 'function')

const stateRes = await routes.get('/mindmap/state').resource(new Request('http://127.0.0.1:1234/mindmap/state?map=study'))
const stateBody = await stateRes.json()
eq('state status', stateRes.status, 200)
check('state doc', stateBody.ok && stateBody.doc.map === 'study', stateBody.doc)

/** Drive one handler route with a synthetic request and response. */
async function callOp(method, body) {
  const route = routes.get('/mindmap/op')
  const seen = { status: 0, headers: {}, text: '' }
  const res = {
    writeHead(status, headers) { seen.status = status; seen.headers = headers || {} },
    setHeader(key, value) { seen.headers[key] = value },
    end(chunk) { seen.text = chunk === undefined ? '' : String(chunk) },
  }
  const req = {
    method,
    [Symbol.asyncIterator]: async function* () {
      if (body !== undefined) yield Buffer.from(body)
    },
  }
  await route.handler(req, res)
  return { status: seen.status, headers: seen.headers, json: seen.text.length > 0 ? JSON.parse(seen.text) : {} }
}

const created = await callOp('POST', JSON.stringify({ map: 'study', op: { type: 'upsert_card', card: { title: 'via post', color: 'amber' } } }))
eq('post status', created.status, 200)
check('post applied', created.json.ok === true && created.json.doc.cards.length === 1, created.json)
eq('post keeps existing card', created.json.doc.cards[0].title, 'via post')

const replaced = await callOp('POST', JSON.stringify({
  map: 'study',
  op: { type: 'replace', cards: [{ id: 'x1', title: 'one', color: 'rose', x: 24, y: 48 }, { id: 'x2', title: 'two' }], links: [{ from: 'x1', to: 'x2' }, { from: 'x1', to: 'ghost' }] },
}))
eq('replace status', replaced.status, 200)
eq('replace cards', replaced.json.doc.cards.map(card => card.id), ['x1', 'x2'])
eq('replace drops dangling links', replaced.json.doc.links.length, 1)
eq('replace normalises coords', [replaced.json.doc.cards[0].x, replaced.json.doc.cards[0].y], [24, 48])

const made = await callOp('POST', JSON.stringify({ map: 'brandnew', op: { type: 'create_map' } }))
eq('create_map status', made.status, 200)
check('create_map persisted', existsSync(join(dir, 'mindmaps', 'brandnew.json')), dir)
check('create_map listed', made.json.maps.includes('brandnew'), made.json.maps)

const hostileOp = await callOp('POST', JSON.stringify({ map: '../evil', op: { type: 'clear' } }))
eq('hostile map refused', hostileOp.status, 400)

// read_session against a linked card, through the injected sessionQuery service
await callOp('POST', JSON.stringify({ map: 'study', op: { type: 'upsert_card', card: { id: 'x1', sessionLink: { id: 'session-abc', title: 'Earlier chat', workspaceId: 'w1' } } } }))
const liveTool = registered.find(def => def.name === 'mindmap')
const transcript = await liveTool.execute({ action: 'read_session', map: 'study', card_id: 'x1' })
check('read_session returns the transcript', transcript.ok === true && transcript.summary.includes('Hello from session session-abc') && transcript.summary.includes('Here is the answer'), transcript.summary)
check('read_session skips system and tool lines', !transcript.summary.includes('ignore me'), transcript.summary)
const unlinkedRead = await liveTool.execute({ action: 'read_session', map: 'study', card_id: 'x2' })
check('read_session needs a link', unlinkedRead.ok === false, unlinkedRead.summary)

const badBody = await callOp('POST', 'not json')
eq('bad body status', badBody.status, 400)

const wrongMethod = await callOp('PUT', '{}')
eq('wrong method status', wrongMethod.status, 405)
check('allow header', String(wrongMethod.headers.allow || '').includes('POST'), wrongMethod.headers.allow)

const preflight = await callOp('OPTIONS', undefined)
eq('preflight status', preflight.status, 204)
check('cors face', preflight.headers['access-control-allow-origin'] === '*', preflight.headers)

rmSync(dir, { recursive: true, force: true })
console.log(failures === 0 ? 'ALL HOST TESTS PASSED' : failures + ' FAILURES')
process.exit(failures === 0 ? 0 : 1)
