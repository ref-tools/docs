/** Unpairs the capture test user's machines, for shots that show an account with none. */
import { emulatorFirestore } from '/workspace/ref/plan-app/e2e/harness.js'
const db = emulatorFirestore()
for (const id of ['capture-dev-mbp', 'capture-studio-mini']) await db.collection('agentDevices').doc(id).delete()
console.log('cleared')
