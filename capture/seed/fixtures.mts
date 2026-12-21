/** Per-image page fixtures: what to show on the pane before it is shot. Keyed by spec id. */
import type { Page } from 'playwright'

type Mutate = (page: Page) => Promise<void>

/** The install command prints this dev stack's address; docs show the hosted one. */
const hostedAddress = (page: Page) =>
  page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode())
      if (n.nodeValue?.includes('http://127.0.0.1:3001'))
        n.nodeValue = n.nodeValue.split('http://127.0.0.1:3001').join('https://api.plan.ref.tools')
  })

/** Scrolls the pane so the first element with this text sits `top` CSS pixels below the modal's top. */
const scrollTo = (text: string, top: number) => async (page: Page) => {
  const heading = page
    .locator('.settings-modal__content')
    .getByText(new RegExp(`^${text}\\s*\\d*$`))
    .first()
  await heading.scrollIntoViewIfNeeded()
  await heading.evaluate((el, top) => {
    const modal = document.querySelector('.settings-modal')!.getBoundingClientRect()
    let sc: Element | null = el
    while (sc && !['auto', 'scroll'].includes(getComputedStyle(sc).overflowY)) sc = sc.parentElement
    sc!.scrollTop += el.getBoundingClientRect().top - modal.top - top
  }, top)
  await page.waitForTimeout(300)
}

/** Puts the pane back at its top, as it opens when nobody has jumped to a section. */
const scrollTop = async (page: Page) => {
  await page.evaluate(() => {
    for (let el: Element | null = document.querySelector('.settings-modal__content'); el; el = el.parentElement)
      el.scrollTop = 0
  })
  await page.waitForTimeout(300)
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600e3).toISOString()
const UID = process.env.CAPTURE_UID ?? 'ygo0B98nPhp9jh51ya03kYP7zpGR'
const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

const secret = (id: string, name: string, last4: string, added: string) => ({
  id,
  owner: `user:${UID}`,
  kind: 'env',
  name,
  last4,
  createdAt: added,
  createdBy: UID,
  updatedAt: added,
  updatedBy: UID,
  delivery: 'env',
  usedOn: [],
})
const SECRETS = [
  secret('s1', 'DATABASE_URL', 'a91c', '2026-12-12T10:00:00Z'),
  secret('s2', 'STRIPE_TEST_KEY', '4f2a', '2026-12-10T10:00:00Z'),
]
const IMAGES = [
  {
    imageId: 'img-storefront',
    name: 'storefront',
    repos: [
      { repoId: 'northwind/storefront', repoName: 'northwind/storefront' },
      { repoId: 'northwind/design-system', repoName: 'northwind/design-system' },
    ],
    setupSteps: ['pnpm install', 'pnpm build'],
    ports: [{ name: 'web', port: 3000 }],
    startCommand: 'pnpm dev',
    webAccess: { mode: 'custom', domains: ['api.stripe.com', 'registry.northwind.dev'], includeRegistries: true },
    sizeId: 'standard',
    envCount: 2,
    isDefault: true,
    secretIds: ['s1', 's2'],
    secretPicks: {
      picks: SECRETS.map((x) => ({ id: x.id, name: x.name, ownerKind: 'user', last4: x.last4 })),
      inherited: [],
    },
    build: { status: 'ready', builtAt: hoursAgo(2), commitSha: 'a1b2c3d' },
    layout: 'v2',
  },
  {
    imageId: 'img-docs-site',
    name: 'docs-site',
    repos: [{ repoId: 'northwind/docs', repoName: 'northwind/docs' }],
    setupSteps: ['npm ci'],
    ports: [],
    startCommand: '',
    webAccess: { mode: 'off', domains: [] },
    sizeId: 'small',
    envCount: 0,
    isDefault: false,
    secretIds: [],
    secretPicks: { picks: [], inherited: [] },
    build: { status: 'expired', builtAt: hoursAgo(9 * 24) },
    layout: 'v2',
  },
]
const ELIGIBLE = [
  { repoId: 'northwind/storefront', repoName: 'northwind/storefront' },
  { repoId: 'northwind/design-system', repoName: 'northwind/design-system' },
  { repoId: 'northwind/api', repoName: 'northwind/api' },
  { repoId: 'northwind/docs', repoName: 'northwind/docs' },
]
const SIZES = [
  { id: 'small', label: 'Small', vcpus: 2, memoryMb: 4096 },
  { id: 'standard', label: 'Standard', vcpus: 4, memoryMb: 8192 },
  { id: 'large', label: 'Large', vcpus: 8, memoryMb: 16384 },
]

/** Images, settings and secrets the Sandboxes section reads, served to the page, then reloads it. */
const withSandboxes = async (page: Page) => {
  await page.route('**/api/agents/user-settings/sandboxes/images**', (r) =>
    r.request().method() === 'GET' ? r.fulfill(json({ canManage: true, images: IMAGES, eligibleRepos: ELIGIBLE })) : r.continue(),
  )
  await page.route('**/api/agents/user-settings/sandboxes', (r) =>
    r.request().method() === 'GET'
      ? r.fulfill(
          json({
            canManage: true,
            repos: IMAGES.map((i) => ({ repoId: i.repos[0].repoId, repoName: i.repos[0].repoName, image: i.build })),
            webAccess: { mode: 'off', domains: [] },
            sizeDefault: 'standard',
            sizes: SIZES,
            portAccessDefault: 'link',
          }),
        )
      : r.continue(),
  )
  await page.route('**/api/agents/user-settings/sandboxes/agent-environment-scripts**', (r) =>
    r.fulfill(json({ repos: [] })),
  )
  await page.route('**/api/agents/secrets/status', (r) => r.fulfill(json({ available: true })))
  await page.route('**/api/agents/secrets', (r) =>
    r.request().method() === 'GET' ? r.fulfill(json({ mine: SECRETS, teams: [] })) : r.continue(),
  )
  await page.route('**/api/agents/harness-keys', async (r) => {
    if (r.request().method() !== 'GET') return r.continue()
    const body = await (await r.fetch()).json().catch(() => ({}))
    await r.fulfill(json({ ...body, saved: { ...body.saved, anthropicApiKey: true } }))
  })
  await page.route('**/github/app-repos**', (r) =>
    r.fulfill(
      json(
        ELIGIBLE.map((x, i) => ({
          id: 100 + i,
          name: x.repoName.split('/')[1],
          full_name: x.repoName,
          private: true,
          pushed_at: hoursAgo(5 + i),
          owner: { login: 'northwind' },
        })),
      ),
    ),
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.settings-modal__content').waitFor({ timeout: 60_000 })
  await page.waitForTimeout(2500)
  // The emulator-only row that seeds a local repo isn't part of the product.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('.settings-modal__content *'))
      if (el.children.length === 0 && el.textContent?.trim() === 'Seed a local repo')
        el.closest('[class*="settings-row"], [class*="settings-item"]')?.remove()
  })
}

/** Opens the storefront image from Settings › Machines › Sandboxes, then scrolls to a section. */
const imageEditor = (section: string | null, top = 70): Mutate => async (page) => {
  await withSandboxes(page)
  await page.locator('.settings-modal__content').getByText('storefront', { exact: true }).first().click()
  await page.waitForTimeout(1500)
  if (section) await scrollTo(section, top)(page)
}

export const fixtures: Record<string, Mutate> = {
  'sandboxes-editor-repos': imageEditor(null),
  'sandboxes-editor-setup': imageEditor('Setup steps'),
  'sandboxes-editor-secrets': imageEditor('Secrets'),
  'sandboxes-editor-web-size': imageEditor('Web access'),
  'sandboxes-editor-ports': async (page) => {
    await imageEditor('Ports', 120)(page)
    await page.mouse.move(900, 500)
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(500)
  },
  'sandboxes-pane': async (page) => {
    await withSandboxes(page)
    await scrollTo('Sandboxes', 70)(page)
    await page.mouse.move(900, 400)
    await page.mouse.wheel(0, 60)
    await page.waitForTimeout(400)
  },
  'harnesses-default': async (page) => {
    const unset = page.getByText('Not set', { exact: true }).first()
    if (!(await unset.isVisible().catch(() => false))) return
    await unset.click()
    await page.waitForTimeout(400)
    await page.getByText(/^Pi$/).last().click()
    await page.waitForTimeout(800)
  },
  'harnesses-claude-code': async (page) => {
    await hostedAddress(page)
    await scrollTo('Runs on', 100)(page)
  },
}
