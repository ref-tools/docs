/** The GitHub App installation the Sandboxes section needs to list images. Run beside machines.mts. */
import { emulatorFirestore } from '/workspace/ref/plan-app/e2e/harness.js'
const userId = process.env.CAPTURE_UID ?? 'ygo0B98nPhp9jh51ya03kYP7zpGR'
await emulatorFirestore()
  .collection('github_app_user_installations')
  .doc(userId)
  .collection('installations')
  .doc('4242')
  .set({ installationId: '4242', accountLogin: 'northwind', accountType: 'Organization', status: 'active' })
console.log('installation seeded')
