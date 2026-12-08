#!/usr/bin/env node
import { runApp } from "tui"

import { createPrumo } from "./app.ts"
import { serveMcp } from "./mcp.ts"
import { defaultStatePath, readState } from "./state.ts"
import { prumoTools } from "./tools.ts"

import { VERSION } from "./version.ts"

const HELP = `prumo — estado local da fila de PRs do OpenCode

uso:
  prumo                 abre a TUI
  prumo mcp             servidor MCP (stdio, somente leitura)
  prumo --version       mostra a versão
  prumo --help          mostra esta ajuda`

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(HELP)
  process.exit(0)
}

if (process.argv.includes("--version") || process.argv.includes("-v")) {
  console.log(`prumo ${VERSION}`)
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
