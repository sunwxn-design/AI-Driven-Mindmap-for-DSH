#!/usr/bin/env node
/**
 * Mind map plugin installer and map importer.
 *
 *   node install.mjs                 install the bundle into the DSH profile + import bundled maps
 *   node install.mjs --profile NAME  choose a profile explicitly
 *   node install.mjs --maps-only     only import the bundled maps
 *   node install.mjs --no-maps       install the bundle but skip the maps
 *   node install.mjs --overwrite-maps  replace same-named maps instead of renaming the incoming ones
 *   node install.mjs --remove        remove the plugin row and its package from the profile
 *
 * Profile lookup order: --profile, then DSH_PROFILE_DIR (set by DSH in every shell it launches),
 * then the only profile on disk, then "desktop" or "web" when both/several exist.
 * Maps land in $DSH_HOME/mindmaps (default ~/.dsh/mindmaps). An existing map is never
 * overwritten: the incoming one gets a "-shared" suffix instead.
 */
import {
  copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const home = process.env.DSH_HOME || join(homedir(), '.dsh')
const args = process.argv.slice(2)
const flag = name => args.includes(name)
const value = name => {
  const at = args.indexOf(name)
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : undefined
}
const MAP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,48}$/
const ROW = "- insert:\n    - id: mindmap\n      name: '@local/mindmap'\n"
const MARK = "'@local/mindmap'"

/** Resolve the profile directory to install into. */
function findProfile() {
  const explicit = value('--profile')
  if (explicit) {
    const dir = join(home, 'profiles', explicit)
    return existsSync(dir) ? { name: explicit, dir } : { error: 'no such profile: ' + dir }
  }
  const fromEnv = process.env.DSH_PROFILE_DIR
  if (fromEnv && existsSync(fromEnv)) {
    return { name: process.env.DSH_PROFILE || basename(fromEnv), dir: fromEnv }
  }
  const root = join(home, 'profiles')
  const names = existsSync(root)
    ? readdirSync(root).filter(name => existsSync(join(root, name, 'package.json')))
    : []
  if (names.length === 1) return { name: names[0], dir: join(root, names[0]) }
  for (const preferred of ['desktop', 'web']) {
    if (names.includes(preferred)) return { name: preferred, dir: join(root, preferred) }
  }
  return {
    error: names.length === 0
      ? 'no DSH profile found under ' + root
      : 'several profiles found (' + names.join(', ') + '); rerun with --profile NAME',
  }
}

/** Copy the bundled maps into $DSH_HOME/mindmaps without clobbering existing files. */
function importMaps() {
  const source = join(here, 'maps')
  if (!existsSync(source)) {
    console.log('no bundled maps in ' + source)
    return
  }
  const dest = join(home, 'mindmaps')
  mkdirSync(dest, { recursive: true })
  const read = file => {
    try { return readFileSync(file, 'utf8') } catch { return null }
  }
  for (const file of readdirSync(source).filter(name => name.endsWith('.json')).sort()) {
    const name = file.slice(0, -'.json'.length)
    if (!MAP_NAME.test(name)) {
      console.log('skip map with an unsupported name: ' + file)
      continue
    }
    const incoming = readFileSync(join(source, file), 'utf8')
    const base = join(dest, name + '.json')
    if (existsSync(base)) {
      if (read(base) === incoming) {
        console.log('map ' + name + ' already imported at ' + base)
        continue
      }
      if (!flag('--overwrite-maps')) {
        // Same content may already sit under a "-shared" name from an earlier run.
        let found = null
        for (let suffix = 1; suffix < 200 && found === null; suffix += 1) {
          const candidate = join(dest, name + (suffix === 1 ? '-shared' : '-shared-' + suffix) + '.json')
          if (existsSync(candidate) && read(candidate) === incoming) found = candidate
        }
        if (found !== null) {
          console.log('map ' + name + ' already imported at ' + found)
          continue
        }
        let suffix = 1
        let free = base
        do {
          free = join(dest, name + (suffix === 1 ? '-shared' : '-shared-' + suffix) + '.json')
          suffix += 1
        } while (existsSync(free))
        writeFileSync(free, incoming, 'utf8')
        console.log('map ' + name + ' already exists; imported as ' + free)
        continue
      }
    }
    writeFileSync(base, incoming, 'utf8')
    console.log('map ' + name + ' -> ' + base)
  }
}

if (flag('--maps-only')) {
  importMaps()
  process.exit(0)
}

const resolved = findProfile()
if (resolved.error !== undefined) {
  console.error(resolved.error)
  console.error('Maps can still be imported on their own with: node install.mjs --maps-only')
  process.exit(1)
}
const profileName = resolved.name
const profile = resolved.dir

if (!existsSync(profile)) {
  console.error('no such profile: ' + profile)
  process.exit(1)
}

if (flag('--remove')) {
  rmSync(join(profile, 'node_modules', '@local', 'mindmap'), { recursive: true, force: true })
  const patchFile = join(profile, 'cordis.patch.yml')
  if (existsSync(patchFile)) {
    const text = readFileSync(patchFile, 'utf8')
    const row = /- insert:\r?\n    - id: mindmap\r?\n      name: '@local\/mindmap'\r?\n/g
    const plain = /- id: mindmap\r?\n  name: '@local\/mindmap'\r?\n/g
    writeFileSync(patchFile, text.replace(row, '').replace(plain, ''), 'utf8')
  }
  console.log('removed the mindmap row and package from profile ' + profileName + ' (maps in ' + join(home, 'mindmaps') + ' were left alone)')
  process.exit(0)
}

const linkTarget = join(profile, 'node_modules', '@local', 'mindmap')
const patchFile = join(profile, 'cordis.patch.yml')
mkdirSync(join(profile, 'node_modules', '@local'), { recursive: true })

// A link keeps this checkout live; a copy keeps the plugin working where links
// need a privilege the user does not hold. Never link over an existing copy.
if (lstatSync(linkTarget, { throwIfNoEntry: false }) !== undefined) {
  try {
    const real = readFileSync(join(linkTarget, 'package.json'), 'utf8')
    if (real.includes('@local/mindmap')) {
      console.log('an existing mindmap package is already linked in this profile (left as is)')
    }
  } catch {
    rmSync(linkTarget, { recursive: true, force: true })
    cpSync(here, linkTarget, { recursive: true, filter: source => !source.includes('node_modules') })
    console.log('replaced the existing package with a copy at ' + linkTarget)
  }
} else {
  let mode = 'link'
  try {
    symlinkSync(here, linkTarget, process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    console.log('link refused (' + (error && error.code ? error.code : String(error)) + '), copying instead')
    mode = 'copy'
    cpSync(here, linkTarget, {
      recursive: true,
      filter: source => !source.includes('node_modules') && !source.endsWith('.tmp'),
    })
  }
  console.log('plugin ' + mode + 'ed at ' + linkTarget)
}

const existing = existsSync(patchFile) ? readFileSync(patchFile, 'utf8') : ''
// A bare "- id/name" row only replaces a field set that already exists; the
// explicit insert form is the one that appends a new plugin row.
const PLAIN_ROW = /- id: mindmap\r?\n  name: '@local\/mindmap'\r?\n/g
if (PLAIN_ROW.test(existing)) {
  writeFileSync(patchFile, existing.replace(PLAIN_ROW, ROW), 'utf8')
  console.log('rewrote the plain row as an insert row in ' + patchFile)
} else if (existing.includes(MARK)) {
  console.log('profile patch already inserts the plugin')
} else {
  const separator = existing.length === 0 || existing.endsWith('\n') ? '' : '\n'
  writeFileSync(patchFile, existing + separator + ROW, 'utf8')
  console.log('appended the insert row to ' + patchFile)
}

if (!flag('--no-maps')) importMaps()
console.log('done: reload the DSH window, then open the right sidebar guide and pick the mind map card')
