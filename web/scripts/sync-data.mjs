// Writes the data files the site serves (web/public/data/, git-ignored) from the committed pipeline outputs (../data): the
// catalog and the availability table as they are, and the estimates without what no page reads. Runs before `npm run dev`
// and `npm run build`.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { trimEstimates } from './trim-estimates.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const source = resolve(here, '../../data')
const target = resolve(here, '../public/data')

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })
for (const file of ['catalog.json', 'availability.json']) cpSync(join(source, file), join(target, file))

const files = readdirSync(join(source, 'estimates'), { recursive: true })
  .filter((file) => file.endsWith('.json'))
  .map((file) => join('estimates', file))
for (const file of files) {
  mkdirSync(dirname(join(target, file)), { recursive: true })
  writeFileSync(join(target, file), JSON.stringify(trimEstimates(JSON.parse(readFileSync(join(source, file), 'utf8')))))
}
console.log(`sync-data: wrote the catalog, the availability table and ${files.length} estimate files to ${target}`)
