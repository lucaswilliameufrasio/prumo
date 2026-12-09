/** TUI da fila de PRs: o que foi entregue, o que está pendente e o que expira. */
import {
  type AppOptions,
  type Frame,
  Input,
  type Key,
  matchesShortcut,
  type Rect,
  type StyleInput,
  Table,
  type TableColumn,
  type TableRow,
  text,
} from "tui"

import {
  ageLabel,
  countStates,
  dateLabel,
  type PrReview,
  shortSha,
  stateLabel,
  windowLabel,
} from "./model.ts"
import type { PrData } from "./state.ts"

export interface PrumoOptions {
  load: () => PrData
  refreshMs?: number
  now?: () => number
  onQuit?: () => void
}

type Mode = "list" | "filter" | "detail"

const PR_WIDTH = 34
const STATE_WIDTH = 12
const AGE_WIDTH = 6
const WINDOW_WIDTH = 8
const SHA_WIDTH = 8

function pad(value: string, size: number): string {
  return value.length >= size ? value : value + " ".repeat(size - value.length)
}

function clip(value: string, size: number): string {
  return value.length <= size ? value : `${value.slice(0, Math.max(0, size - 1))}…`
}

export function createPrumo(options: PrumoOptions): AppOptions {
  const refreshMs = options.refreshMs ?? 5000
  const now = options.now ?? (() => Date.now())
  const onQuit = options.onQuit ?? (() => process.exit(0))

  let data: PrData = { reviews: [], path: "", error: "" }
  let loadedAt = 0
  let mode: Mode = "list"
  let query = ""
  let cursor: string | null = null
  let detailKey: string | null = null
  let navigate: ((key: Key) => boolean) | null = null

  function reload(): void {
    data = options.load()
    loadedAt = now()
  }

  function ensureLoad(): void {
    if (now() - loadedAt >= refreshMs) reload()
  }

  function visible(): PrReview[] {
    const needle = query.trim().toLowerCase()
    if (needle === "") return data.reviews
    return data.reviews.filter((review) =>
      [review.key, review.status, review.state, review.owner, review.repo]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    )
  }

  function openDetail(key: string | null): void {
    if (key === null) return
    detailKey = key
    mode = "detail"
  }

  function drawHeader(frame: Frame): void {
    const right = frame.rect.columns - 2
    let x = text(frame, 1, 0, "prumo", frame.theme.heading, frame.rect)
    x = text(frame, x, 0, " · fila de PRs", frame.theme.muted, frame.rect)

    const counts = countStates(data.reviews)
    const summary = [
      `${counts.total} PRs`,
      `${counts.pendente} pendentes`,
      `${counts.entregue} entregues`,
      `${counts.publicado} publicados`,
    ]
    if (counts.desconhecido > 0) summary.push(`${counts.desconhecido} desconhecidos`)
    const segments: Array<{ text: string; style: StyleInput }> = [
      { text: "agora", style: frame.theme.muted },
      {
        text: summary.join(" · "),
        style: frame.theme.muted,
      },
    ]
    if (counts.expired > 0) {
      segments.push({ text: `${counts.expired} expiradas`, style: frame.theme.destructive })
    }

    let cursorX = right
    for (let index = segments.length - 1; index >= 0; index--) {
      const segment = segments[index]
      if (!segment) continue
      const at = cursorX - segment.text.length
      if (at <= x + 1) break
      text(frame, at, 0, segment.text, segment.style, frame.rect)
      cursorX = at - 3
    }
  }

  function drawFilter(frame: Frame): void {
    const rect: Rect = { x: 1, y: 1, columns: frame.rect.columns - 2, rows: 1 }
    Input.Root(
      frame,
      {
        id: "filtro",
        label: "Filtro",
        value: query,
        placeholder: "filtrar por PR, repo, estado…",
        onValueChange: (value) => {
          query = value
        },
        onSubmit: () => {
          mode = "list"
        },
      },
      (root) => Input.Field(root, rect),
    )
    const field = frame.focusables.find((focusable) => focusable.id.startsWith("filtro/"))
    if (field) frame.focused = field.id
  }

  function drawList(frame: Frame, list: PrReview[], rect: Rect): void {
    if (list.length === 0) {
      text(frame, 2, 2, "Nenhum PR no estado local.", frame.theme.muted)
      return
    }
    if (cursor === null || !list.some((review) => review.key === cursor)) {
      cursor = list[0]?.key ?? null
    }

    const columns: TableColumn[] = [
      { label: "PR" },
      { label: "estado", width: STATE_WIDTH },
      { label: "idade", width: AGE_WIDTH, align: "right" },
      { label: "janela", width: WINDOW_WIDTH, align: "right" },
      { label: "sha", width: SHA_WIDTH },
    ]

    const rows: TableRow[] = list.map((review) => ({
      value: review.key,
      cells: [
        clip(review.key, Math.max(12, frame.rect.columns - 55)),
        stateLabel(review.state),
        ageLabel(review),
        windowLabel(review),
        shortSha(review.sha),
      ],
    }))

    Table.Root(
      frame,
      {
        id: "reviews",
        label: "PRs",
        columns,
        rows,
        value: "",
        highlighted: cursor ?? undefined,
        loop: false,
        onHighlight: (value) => {
          cursor = value
        },
        onValueChange: (value) => {
          frame.redraw()
          openDetail(value)
        },
      },
      (root) => {
        navigate = root.api.navigate
        Table.Content(root, rect)
      },
    )
  }

  function drawDetail(frame: Frame, review: PrReview, rect: Rect): void {
    const widths = 12
    let y = rect.y
    const field = (name: string, value: string): void => {
      text(frame, rect.x, y, pad(name, widths), frame.theme.muted, rect)
      text(frame, rect.x + widths, y, value, undefined, rect)
      y++
    }

    text(frame, rect.x, y, review.key, frame.theme.heading, rect)
    y++
    text(frame, rect.x, y, "─".repeat(Math.max(0, rect.columns)), frame.theme.muted, rect)
    y += 2

    field("owner", review.owner)
    field("repo", review.repo)
    field("número", `#${review.number}`)
    field("criado", dateLabel(review.createdAt))
    field("idade", `${review.ageDays} dias`)
    field("janela", review.expired ? "expirou (45 dias)" : `restam ${review.remainingDays} dias`)
    field("estado", `${stateLabel(review.state)} · "${review.status}"`)
    field("sha", review.sha === "" ? "—" : review.sha)
  }

  function drawFooter(frame: Frame): void {
    const y = frame.rect.rows - 1
    const hint = (key: string, what: string, x: number): number => {
      const next = text(frame, x, y, key, frame.theme.muted)
      return text(frame, next, y, ` ${what}  `, frame.theme.muted)
    }
    let x = 1
    if (mode === "detail") {
      x = hint("esc", "voltar", x)
      x = hint("ctrl+r", "recarregar", x)
      x = hint("ctrl+c", "sair", x)
    } else if (mode === "filter") {
      x = hint("enter", "aplicar", x)
      x = hint("esc", "limpar", x)
      x = hint("↑↓", "escolher", x)
    } else {
      x = hint("↑↓", "escolher", x)
      x = hint("enter", "detalhes", x)
      x = hint("/", "filtrar", x)
      x = hint("ctrl+r", "recarregar", x)
      x = hint("ctrl+c", "sair", x)
    }
    const total = String(visible().length)
    if (frame.rect.columns - total.length - 1 > x) {
      text(frame, frame.rect.columns - total.length - 1, y, total, frame.theme.muted)
    }
  }

  return {
    fps: 1,
    view: (frame) => {
      ensureLoad()
      const list = visible()
      drawHeader(frame)

      if (mode === "filter") {
        drawFilter(frame)
      } else if (data.error !== "") {
        text(frame, 1, 1, data.error, frame.theme.destructive, frame.rect)
      } else if (query !== "") {
        text(frame, 1, 1, `filtro: ${query}`, frame.theme.primary)
      }

      const rect: Rect = {
        x: 1,
        y: 2,
        columns: frame.rect.columns - 2,
        rows: frame.rect.rows - 3,
      }

      if (mode === "detail") {
        const found = list.find((review) => review.key === detailKey) ?? null
        if (found === null) mode = "list"
        else drawDetail(frame, found, rect)
      }
      if (mode !== "detail") drawList(frame, list, rect)

      drawFooter(frame)
    },

    keys: (key, frame) => {
      if (matchesShortcut(key, "ctrl+c")) {
        onQuit()
        return true
      }
      if (mode === "detail") {
        if (matchesShortcut(key, "escape") || matchesShortcut(key, "enter")) {
          mode = "list"
          return true
        }
        if (matchesShortcut(key, "ctrl+r")) {
          reload()
          return true
        }
        return false
      }
      if (mode === "filter") {
        if (matchesShortcut(key, "escape")) {
          query = ""
          mode = "list"
          return true
        }
        if (matchesShortcut(key, "enter")) {
          mode = "list"
          return true
        }
        if (matchesShortcut(key, "up") || matchesShortcut(key, "down")) {
          return navigate?.(key) ?? false
        }
        return false
      }
      if (matchesShortcut(key, "enter")) {
        openDetail(cursor)
        return true
      }
      if (matchesShortcut(key, "/")) {
        mode = "filter"
        return true
      }
      if (matchesShortcut(key, "ctrl+r")) {
        reload()
        return true
      }
      if (matchesShortcut(key, "up") || matchesShortcut(key, "down")) {
        return navigate?.(key) ?? false
      }
      return false
    },
  }
}
