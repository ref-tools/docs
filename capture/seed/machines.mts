/**
 * Pairs the two machines the Machines shot shows on the capture test user: dev-mbp online,
 * studio-mini offline since 3h ago. Run from ref-tools/ref `plan-app` just before the capture:
 *   pnpm exec tsx --tsconfig tsconfig.scripts.json <docs>/capture/seed/machines.mts
 */
import { emulatorFirestore } from '/workspace/ref/plan-app/e2e/harness.js'

const userId = process.env.CAPTURE_UID ?? 'ygo0B98nPhp9jh51ya03kYP7zpGR'
const now = Date.now()
const db = emulatorFirestore()
const base = { userId, kind: 'device', capabilities: { launch: true }, cliCapabilities: ['launch'], createdAt: now - 86400e3 * 20 }
await db.collection('agentDevices').doc('capture-dev-mbp').set({
  ...base,
  deviceName: 'dev-mbp',
  platform: 'darwin',
  lastSeenAt: now,
  lastCommandPollAt: now,
  daemonAliveAt: now,
  repos: ['ref', 'docs'],
  discovery: { os: { platform: 'darwin', release: '24.6.0', arch: 'arm64' }, refCliVersion: '0.1.140', agents: [] },
})
await db.collection('agentDevices').doc('capture-studio-mini').set({
  ...base,
  deviceName: 'studio-mini',
  platform: 'darwin',
  lastSeenAt: now - 3 * 3600e3,
  lastCommandPollAt: now - 3 * 3600e3,
})
console.log('seeded')
