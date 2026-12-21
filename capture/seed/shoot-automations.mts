/**
 * Shoots the three Automations page images: the list, a row with its runs open, and the Add flyout.
 * Writes the automations' summaries onto the user's Automations index ref (what the server does after
 * every change) and serves the runs list, because this stack has the Automations gate off.
 *
 *   pnpm exec tsx --tsconfig tsconfig.scripts.json <docs>/capture/seed/shoot-automations.mts [--out <dir>]
 * Needs the dev stack and CAPTURE_UID (default: the capture test user).
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { emulatorFirestore } from '/workspace/ref/plan-app/e2e/harness.js'
import { signIn } from '/workspace/ref/plan-app/e2e/docsCapture/shoot.js'

const UID = process.env.CAPTURE_UID ?? 'ygo0B98nPhp9jh51ya03kYP7zpGR'
const APP = 'http://localhost:3000'
const out = path.resolve(process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '/workspace/docs/plans/integrations/images')
const ago = (h: number) => new Date(Date.now() - h * 3600e3).toISOString()

const browser = await chromium.launch()
const { state } = await signIn(browser)
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 2,
  storageState: state,
  timezoneId: 'America/Los_Angeles',
})
const page = await context.newPage()
await page.goto(`${APP}/${UID}/automations`)
await page.waitForURL((u) => !u.pathname.includes('automations') && u.pathname.length > 12, { timeout: 60_000 })
const indexId = new URL(page.url()).pathname.slice(1)

const summaries = [
  { id: 'a1', name: 'Weekly metrics review', refId: indexId, trigger: 'schedule', cron: '0 9 * * 1', timezone: 'America/Los_Angeles', state: 'on', createdBy: UID, lastRunAt: ago(30), lastRunStatus: 'delivered', lastRunPlanId: indexId },
  { id: 'a2', name: 'Morning pull request digest', refId: indexId, trigger: 'schedule', cron: '0 9 * * 1-5', timezone: 'America/Los_Angeles', state: 'on', createdBy: UID, lastRunAt: ago(5), lastRunStatus: 'delivered', lastRunPlanId: indexId },
  { id: 'a3', name: 'Checkout alert triage', refId: indexId, trigger: 'webhook from datadog (Configured)', state: 'on', createdBy: UID, lastRunAt: ago(52), lastRunStatus: 'delivered', lastRunPlanId: indexId },
]
await emulatorFirestore().collection('plans').doc(indexId).set({ automations: summaries }, { merge: true })

const runs = [
  { id: 'r1', status: 'delivered', createdAt: ago(30), planId: indexId, outputRefId: indexId },
  { id: 'r2', status: 'delivered', createdAt: ago(30 + 168), planId: indexId, outputRefId: indexId },
  { id: 'r3', status: 'delivered', createdAt: ago(30 + 336), planId: indexId, outputRefId: indexId },
]
await page.route('**/api/automations/*/runs**', (r) =>
  r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ runs, next: null }) }),
)
await page.route('**/api/automations?**', (r) =>
  r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ automations: [] }) }),
)
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(8000)
await page.locator('button[data-label="Add an automation"]').first().waitFor({ timeout: 30_000 })
await page.waitForTimeout(3000)

/** The list card's column: 780 CSS pixels wide from x=250, from just above its header. */
const shoot = (file: string, height: number) =>
  page.screenshot({
    path: path.join(out, file),
    animations: 'disabled',
    clip: { x: 275, y: 100, width: 740, height },
  })
// The list at rest.
await shoot('automations-settings-list.png', 240)
// A row's runs open under it.
await page.mouse.click(301, 201)
await page.waitForTimeout(1500)
await shoot('automations-team.png', 400)
await page.mouse.click(301, 201)
await page.waitForTimeout(500)
// The Add flyout, filled in as someone would.
await page.locator('button[data-label="Add an automation"]').first().click()
await page.waitForTimeout(1200)
await page.locator('[data-label="Edit new automation name"]').fill('Weekly metrics review')
await page
  .locator('[data-label="Edit new automation instructions"]')
  .fill("Read the Northwind metrics ref and last week's sign-up and checkout numbers. Write a short summary of what moved and why in a new ref under Weekly reviews, and flag anything that dropped more than 10%.")
await page.locator('[data-label="Pick automation repeat"]').selectOption({ label: 'Every Monday' })
await page.locator('[data-label="Edit new automation instructions"]').evaluate((el) => { el.style.height = '130px'; el.scrollTop = 0 })
await page.waitForTimeout(500)
await shoot('automations-new.png', 580)
await emulatorFirestore().collection('plans').doc(indexId).set({ automations: [] }, { merge: true })
await browser.close()
console.log('shot', out)
