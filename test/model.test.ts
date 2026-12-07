import assert from "node:assert/strict"
import { test } from "node:test"

import {
  ageLabel,
  countStates,
  normalizeState,
  parseState,
  shortSha,
  splitKey,
  windowLabel,
} from "../src/model.ts"

const NOW = new Date(2026, 11, 6, 12, 0, 0).getTime()
const DAY = 24 * 60 * 60 * 1000

function iso(daysAgo: number): string {
  return new Date(NOW - daysAgo * DAY).toISOString()
}

test("separa owner, repo e número", () => {
  assert.deepEqual(splitKey("acme/api#45"), {
    owner: "acme",
    repo: "api",
    number: 45,
  })
  assert.equal(splitKey("sem-cerquilha"), null)
})

test("normaliza o status em três estados", () => {
  assert.equal(normalizeState("entregue no chat"), "entregue")
  assert.equal(normalizeState("pendente de publicação"), "pendente")
  assert.equal(normalizeState("publicado"), "publicado")
})

test("ordena pendentes primeiro e marca a janela de 45 dias", () => {
  const reviews = parseState(
    {
      "o/r#1": { createdAt: iso(2), sha: "aaaaaaaaaa", status: "entregue no chat" },
      "o/r#2": { createdAt: iso(5), sha: "bbbbbbbbbb", status: "pendente" },
      "o/r#3": { createdAt: iso(50), sha: "cccccccccc", status: "publicado" },
    },
    NOW,
  )
  assert.deepEqual(reviews.map((review) => review.key), ["o/r#2", "o/r#1", "o/r#3"])
  const expired = reviews.find((review) => review.key === "o/r#3")
  assert.equal(expired?.expired, true)
  assert.equal(windowLabel(expired!), "expirou")
  assert.equal(reviews[0]?.remainingDays, 40)
})

test("conta estados e expirados", () => {
  const reviews = parseState(
    {
      "o/r#1": { createdAt: iso(1), status: "pendente" },
      "o/r#2": { createdAt: iso(2), status: "entregue" },
      "o/r#3": { createdAt: iso(60), status: "publicado" },
      "lixo": { createdAt: iso(1) },
    },
    NOW,
  )
  assert.deepEqual(countStates(reviews), {
    total: 3,
    pendente: 1,
    entregue: 1,
    publicado: 1,
    expired: 1,
  })
})

test("idade e sha curtos", () => {
  const [review] = parseState({ "o/r#1": { createdAt: iso(3), sha: "abcdef123456" } }, NOW)
  assert.equal(ageLabel(review!), "3d")
  assert.equal(shortSha(review!.sha), "abcdef1")
  assert.equal(shortSha(""), "—")
})
