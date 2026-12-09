import assert from "node:assert/strict"
import { test } from "node:test"

import { createTestApp } from "tui"

import { createPrumo } from "../src/app.ts"
import { parseState } from "../src/model.ts"
import type { PrData } from "../src/state.ts"

const NOW = new Date(2026, 11, 6, 12, 0, 0).getTime()
const DAY = 24 * 60 * 60 * 1000

function data(): PrData {
  const reviews = parseState(
    {
      "acme/auth#34": {
        createdAt: new Date(NOW - 40 * DAY).toISOString(),
        sha: "3228f7bfb236",
        status: "pendente de publicação",
      },
      "acme/web#9": {
        createdAt: new Date(NOW - 3 * DAY).toISOString(),
        sha: "43d583018bff",
        status: "entregue no chat",
      },
    },
    NOW,
  )
  return { reviews, path: "/x", error: "" }
}

function appWith(load: () => PrData) {
  return createTestApp({
    ...createPrumo({ load, now: () => NOW, refreshMs: 60_000, onQuit: () => {} }),
    columns: 110,
    rows: 20,
  })
}

test("lista os PRs com estado e janela", () => {
  const app = appWith(data)
  app.settle()
  const screen = app.screen().join("\n")
  assert.match(screen, /prumo · fila de PRs/)
  assert.match(screen, /2 PRs · 1 pendentes · 1 entregues/)
  assert.match(screen, /pendente de publicação|pendente/)
  assert.match(screen, /5d|40d/)
})

test("enter abre os detalhes", () => {
  const app = appWith(data)
  app.settle()
  app.press("enter")
  app.settle()
  const screen = app.screen().join("\n")
  assert.match(screen, /acme/)
  assert.match(screen, /restam 5 dias/)
  assert.match(screen, /3228f7bfb236/)
})

test("o filtro reduz a lista", () => {
  const app = appWith(data)
  app.settle()
  app.press("/")
  app.settle()
  app.type("web")
  app.settle()
  const screen = app.screen().join("\n")
  assert.match(screen, /web/)
  assert.doesNotMatch(screen, /auth/)
})

test("não apresenta status desconhecido como entregue", () => {
  const reviews = parseState(
    { "acme/auth#34": { createdAt: new Date(NOW - DAY).toISOString(), status: "erro" } },
    NOW,
  )
  const app = appWith(() => ({ reviews, path: "/x", error: "" }))
  app.settle()
  const screen = app.screen().join("\n")
  assert.match(screen, /desconhecido/)
  assert.match(screen, /1 desconhecidos/)
  assert.doesNotMatch(screen, /1 entregues/)
})

test("escape limpa o filtro e volta à lista completa", () => {
  const app = appWith(data)
  app.settle()
  app.press("/")
  app.settle()
  app.type("web")
  app.settle()
  assert.doesNotMatch(app.screen().join("\n"), /auth/)
  app.press("escape")
  app.settle()
  const screen = app.screen().join("\n")
  assert.match(screen, /acme\/auth#34/)
  assert.doesNotMatch(screen, /filtro: web/)
})

test("sem estado, explica o caminho", () => {
  const app = appWith(() => ({ reviews: [], path: "/x/nao.json", error: "sem estado em /x/nao.json" }))
  app.settle()
  assert.match(app.screen().join("\n"), /sem estado em/)
})
