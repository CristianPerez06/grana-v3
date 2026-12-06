import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    // The statement-taxes suite boots a real Postgres compiled to WASM in its
    // `beforeAll`: seconds of startup, close enough to the 10s hook default that
    // CPU contention would fail it intermittently. Only the HOOK gets the rope —
    // a test BODY that runs long is a hang, not a slow machine.
    hookTimeout: 60_000,
  },
})
