/** O estado local da fila de PRs: `owner/repo#n` -> createdAt, sha e status. */

export const WINDOW_DAYS = 45
const DAY = 24 * 60 * 60 * 1000

export type PrState = "pendente" | "entregue" | "publicado" | "desconhecido"

export interface PrReview {
  key: string
  owner: string
  repo: string
  number: number
  createdAt: number
  sha: string
  status: string
  state: PrState
  ageDays: number
  /** Dias até sair da janela de 45; negativo quando já saiu. */
  remainingDays: number
  expired: boolean
}

interface RawReview {
  createdAt?: unknown
  sha?: unknown
  status?: unknown
}

export function normalizeState(raw: string): PrState {
  const value = raw.toLowerCase()
  if (value.includes("pendente")) return "pendente"
  if (value.includes("publicado")) return "publicado"
  if (value.includes("entregue")) return "entregue"
  return "desconhecido"
}

export function splitKey(key: string): { owner: string; repo: string; number: number } | null {
  const hash = key.lastIndexOf("#")
  if (hash <= 0) return null
  const body = key.slice(0, hash)
  const number = Number(key.slice(hash + 1))
  if (!Number.isFinite(number)) return null
  const slash = body.indexOf("/")
  if (slash <= 0) return null
  return { owner: body.slice(0, slash), repo: body.slice(slash + 1), number }
}

export function parseState(value: unknown, now: number): PrReview[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return []
  const reviews: PrReview[] = []
  for (const [key, raw] of Object.entries(value as Record<string, RawReview>)) {
    const parts = splitKey(key)
    if (parts === null) continue
    const createdAtRaw = typeof raw?.createdAt === "string" ? Date.parse(raw.createdAt) : Number.NaN
    if (!Number.isFinite(createdAtRaw)) continue
    const status = typeof raw?.status === "string" ? raw.status : ""
    const ageMs = now - createdAtRaw
    const ageDays = Math.floor(ageMs / DAY)
    const remainingDays = Math.ceil((WINDOW_DAYS * DAY - ageMs) / DAY)
    reviews.push({
      key,
      owner: parts.owner,
      repo: parts.repo,
      number: parts.number,
      createdAt: createdAtRaw,
      sha: typeof raw?.sha === "string" ? raw.sha : "",
      status,
      state: normalizeState(status),
      ageDays,
      remainingDays,
      expired: remainingDays <= 0,
    })
  }
  return sortReviews(reviews)
}

const RANK: Record<PrState, number> = { pendente: 0, desconhecido: 1, entregue: 2, publicado: 3 }

export function sortReviews(list: readonly PrReview[]): PrReview[] {
  return list.slice().sort((left, right) => {
    const byState = RANK[left.state] - RANK[right.state]
    if (byState !== 0) return byState
    if (left.createdAt !== right.createdAt) return left.createdAt - right.createdAt
    return left.key < right.key ? -1 : left.key > right.key ? 1 : 0
  })
}

export function countStates(list: readonly PrReview[]): {
  total: number
  pendente: number
  entregue: number
  publicado: number
  desconhecido: number
  expired: number
} {
  const counts = { total: 0, pendente: 0, entregue: 0, publicado: 0, desconhecido: 0, expired: 0 }
  for (const review of list) {
    counts.total++
    counts[review.state]++
    if (review.expired) counts.expired++
  }
  return counts
}

export function stateLabel(state: PrState): string {
  if (state === "pendente") return "pendente"
  if (state === "publicado") return "publicado"
  if (state === "entregue") return "entregue"
  return "desconhecido"
}

export function shortSha(sha: string): string {
  return sha === "" ? "—" : sha.slice(0, 7)
}

export function windowLabel(review: PrReview): string {
  if (review.expired) return "expirou"
  return `${review.remainingDays}d`
}

export function ageLabel(review: PrReview): string {
  if (review.ageDays <= 0) return "hoje"
  return `${review.ageDays}d`
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

export function dateLabel(at: number): string {
  const date = new Date(at)
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}
