/**
 * Re-shoots Settings docs images from per-image specs and pixel-diffs them against the committed
 * ones. Needs the dev stack (scripts/agent-dev-stack.sh) and its test user.
 *
 *   pnpm exec tsx --tsconfig tsconfig.scripts.json e2e/docsCapture.e2e.ts --specs-dir <dir> [--out .proof/docs-capture/<name>] [--only id,id]
 *     [--min-pixels 50] [--write] [--set-text "Old label=>New label"]
 *
 * Each `<specs-dir>/*.json` is one image (see docsCapture/specs.ts). A shot keeps the committed
 * image's crop, size and framing: it is composited into the spec's window frame when it has one,
 * then cropped to the spec's box. Writes <out>/<id>/{old,new,diff}.png and report.json.
 * --write replaces committed images that changed beyond --min-pixels (changed pixels, after masks) and adds
 * missing ones; noise below it keeps the old image. --set-text rewrites visible text before the
 * shot, to try a label change without editing the product.
 * Exit 0 clean, 1 an image changed or has the wrong size, 2 an image could not be shot.
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, type Page } from 'playwright'
import { diffImages, type Rgba } from '/workspace/ref/plan-app/e2e/docsCapture/images.js'
import { decodePng, encodePng } from '/workspace/ref/plan-app/e2e/docsCapture/png.js'
import { frameRender } from '/workspace/ref/plan-app/e2e/docsCapture/frame.js'
import {
  DEFAULT_MIN_PIXELS,
  classify,
  exitCode,
  formatRow,
  type Row,
} from '/workspace/ref/plan-app/e2e/docsCapture/report.js'
import { fixtures } from './fixtures.mjs'
import { render, signIn } from '/workspace/ref/plan-app/e2e/docsCapture/shoot.js'
import { loadSpecs } from '/workspace/ref/plan-app/e2e/docsCapture/specs.js'

// pnpm forwards the `--` that separates its own flags from the script's.
const argv = process.argv.slice(2).filter((a, i) => !(i === 0 && a === '--'))
const { values: args } = parseArgs({
  args: argv,
  options: {
    'specs-dir': { type: 'string' },
    out: { type: 'string' },
    only: { type: 'string' },
    'min-pixels': { type: 'string', default: String(DEFAULT_MIN_PIXELS) },
    write: { type: 'boolean', default: false },
    'set-text': { type: 'string', multiple: true },
    /** Ids whose committed image is replaced even at another size: the page's content grew. */
    resize: { type: 'string' },
  },
  strict: true,
})
if (!args['specs-dir']) {
  console.error('--specs-dir is required. See the header of e2e/docsCapture.e2e.ts.')
  process.exit(2)
}
const specsDir = path.resolve(args['specs-dir'])
const minPixels = Number(args['min-pixels'])
if (!Number.isInteger(minPixels) || minPixels < 0) {
  console.error('--min-pixels must be a whole number of pixels, 0 or more')
  process.exit(2)
}
const out = path.resolve(
  args.out ?? path.join('.proof', 'docs-capture', new Date().toISOString().replace(/[:.]/g, '-')),
)
const textSwaps = (args['set-text'] ?? []).map((pair) => {
  const [from, to] = pair.split('=>')
  if (!from || to === undefined) throw new Error(`--set-text needs "from=>to", got "${pair}"`)
  return { from, to }
})
if (args['set-text']?.length && args.write) {
  console.error(
    '--set-text changes text the product does not have, so it cannot be combined with --write.',
  )
  process.exit(2)
}
const resize = args.resize?.split(',').map((x) => x.trim()) ?? []
const only = args.only?.split(',').map((s) => s.trim())

let decoder: Page
const decode = (bytes: Uint8Array) => decodePng(decoder, bytes)

const specs = loadSpecs(specsDir).filter((s) => !only || only.includes(s.id))
if (!specs.length) {
  console.error(`no specs to run in ${specsDir}`)
  process.exit(2)
}
fs.mkdirSync(out, { recursive: true })
const rows: Row[] = []
const browser = await chromium.launch()
try {
  decoder = await browser.newPage()
  const frames = new Map<string, Rgba>()
  for (const spec of specs)
    if (spec.frame && !frames.has(spec.frame.image))
      frames.set(
        spec.frame.image,
        await decode(fs.readFileSync(path.resolve(specsDir, spec.frame.image))),
      )
  const { planUrl, state } = await signIn(browser)
  for (const spec of specs) {
    const outputPath = path.resolve(specsDir, spec.output)
    try {
      const fresh = frameRender(
        spec,
        await render(browser, state, planUrl, spec, { textSwaps, decode, mutate: fixtures[spec.id] }),
        (file) => frames.get(file)!,
      )
      const old = fs.existsSync(outputPath) ? await decode(fs.readFileSync(outputPath)) : null
      const diff = old ? diffImages(old, fresh, spec.mask) : null
      const status = classify(diff, minPixels)
      const dir = path.join(out, spec.id)
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'new.png'), encodePng(fresh))
      if (old) fs.writeFileSync(path.join(dir, 'old.png'), encodePng(old))
      if (diff?.image) fs.writeFileSync(path.join(dir, 'diff.png'), encodePng(diff.image))
      if (args.write && (status === 'new' || status === 'changed' || (status === 'size-mismatch' && resize.includes(spec.id)))) {
        fs.mkdirSync(path.dirname(outputPath), { recursive: true })
        fs.writeFileSync(outputPath, encodePng(fresh))
      }
      rows.push({
        id: spec.id,
        output: spec.output,
        status,
        percent: diff?.percent ?? 0,
        changedPixels: diff?.changedPixels ?? 0,
        size: { width: fresh.width, height: fresh.height },
        oldSize: old ? { width: old.width, height: old.height } : undefined,
      })
    } catch (error) {
      rows.push({
        id: spec.id,
        output: spec.output,
        status: 'error',
        percent: 0,
        changedPixels: 0,
        size: { width: 0, height: 0 },
        error: String((error as Error).message).split('\n')[0],
      })
    }
    console.log(formatRow(rows[rows.length - 1]))
  }
} finally {
  await browser.close()
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ minPixels, rows }, null, 2))
}
console.log(`\nReport in ${out}/report.json`)
process.exit(exitCode(rows))
