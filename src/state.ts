import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseState, type PrReview } from "./model.ts"

export interface PrData {
  reviews: PrReview[]
  path: string
  error: string
}

export function defaultStatePath(): string {
  const base = process.env.XDG_STATE_HOME ?? join(process.env.HOME ?? "", ".local", "state")
  return process.env.PRUMO_STATE ?? join(base, "opencode", "github-pr-review.json")
}

export function readState(path: string, now: number): PrData {
  let raw: string
  try {
    raw = readFileSync(path, "utf8")
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") {
      return { reviews: [], path, error: `sem estado em ${path}` }
    }
    return { reviews: [], path, error: `não consegui ler ${path}: ${(error as Error).message}` }
  }
  try {
    return { reviews: parseState(JSON.parse(raw), now), path, error: "" }
  } catch (error) {
    return { reviews: [], path, error: `${path} não é JSON: ${(error as Error).message}` }
  }
}
