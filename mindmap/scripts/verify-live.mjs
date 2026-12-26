#!/usr/bin/env node
/**
 * Check the mind map plugin against a running DSH host.
 *
 *   node mindmap/scripts/verify-live.mjs [http://127.0.0.1:57046]
 *
 * The routes answer without a browser cookie, so this proves the host half
 * mounted. The sidebar tab itself still needs a look in the window.
 */
const base = (process.argv[2] || 'http://127.0.0.1:57046').replace(/\/$/, '')
let failures = 0

function line(label, ok, detail) {
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (detail === undefined ? '' : ' :: ' + detail))
  if (!ok) failures += 1
}

const state = await fetch(base + '/mindmap/state?map=main')
line('GET /mindmap/state', state.status === 200, 'status ' + state.status)
const body = await state.json().catch(() => ({}))
line('document shape', body.ok === true && body.doc && Array.isArray(body.doc.cards), JSON.stringify(Object.keys(body)))
line('maps listed', Array.isArray(body.maps) && body.maps.includes('main'), body.maps)

const marker = 'verify-' + Date.now()
const op = await fetch(base + '/mindmap/op', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ map: 'main', op: { type: 'upsert_card', card: { title: marker, content: 'written by verify-live.mjs', color: 'sky' } } }),
})
const opBody = await op.json().catch(() => ({}))
line('POST /mindmap/op', op.status === 200 && opBody.ok === true, 'status ' + op.status)
const card = opBody.doc && opBody.doc.cards.find(candidate => candidate.title === marker)
line('card landed', card !== undefined)

if (card !== undefined) {
  const del = await fetch(base + '/mindmap/op', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ map: 'main', op: { type: 'delete_card', id: card.id } }),
  })
  line('cleanup', (await del.json().catch(() => ({}))).ok === true)
}

console.log(failures === 0 ? 'LIVE CHECKS PASSED' : failures + ' FAILURES')
process.exit(failures === 0 ? 0 : 1)
