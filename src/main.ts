#!/usr/bin/env node
import { runApp } from "tui"

import { createPrumo } from "./app.ts"
import { serveMcp } from "./mcp.ts"
import { defaultStatePath, readState } from "./state.ts"
import { prumoTools } from "./tools.ts"

if (process.argv.includes("--version") || process.argv.includes("-v")) {
  console.log("prumo 0.1.0")
  process.exit(0)
}

if (process.argv[2] === "mcp") {
  serveMcp("prumo", "0.1.0", prumoTools())
} else {
  const path = defaultStatePath()

  runApp(
    createPrumo({
      load: () => readState(path, Date.now()),
      refreshMs: 5000,
    }),
  )
}
