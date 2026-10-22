// Synthetic read-only/local-rejection services. No external database or account.
import { createBookingFixture } from './booking-accessibility-fixture.mjs'
import { createAdminLayoutFixture } from './admin-layout-fixture.mjs'

const mode = process.argv[2]
if (!['staff', 'full', 'available'].includes(mode)) throw new Error('Choose staff, full or available')
const port = mode === 'staff' ? 5026 : mode === 'full' ? 5027 : 5028
const server = mode === 'staff' ? createAdminLayoutFixture()
  : createBookingFixture({ dailyBooked: mode === 'full' ? 30 : 29 })
server.listen(port, '127.0.0.1', () => console.log(`Synthetic ${mode} capacity fixture: http://127.0.0.1:${port}`))
