/** Tools de leitura do prumo: o estado local da fila de PRs. */
import type { McpTool } from "./mcp.ts"
import { countStates, type PrReview, shortSha, stateLabel, windowLabel } from "./model.ts"
import { defaultStatePath, readState } from "./state.ts"

function reviewView(review: PrReview): Record<string, unknown> {
  return {
    key: review.key,
    owner: review.owner,
    repo: review.repo,
    number: review.number,
    state: review.state,
    estado: stateLabel(review.state),
    status: review.status,
    sha: review.sha,
    shortSha: shortSha(review.sha),
    createdAt: new Date(review.createdAt).toISOString(),
    ageDays: review.ageDays,
    remainingDays: review.remainingDays,
    janela: windowLabel(review),
    expired: review.expired,
  }
}

export function prumoTools(): McpTool[] {
  return [
    {
      name: "list_reviews",
      description:
        "Lista o estado local da fila de PRs do OpenCode (sem consultar o GitHub): estado, idade e janela de 45 dias.",
      readOnly: true,
      inputSchema: {
        type: "object",
        properties: {
          state: { type: "string", enum: ["pendente", "entregue", "publicado", "desconhecido"] },
          query: { type: "string", description: "busca no PR, repo e status" },
          expiredOnly: { type: "boolean", description: "só o que saiu da janela de 45 dias" },
        },
        additionalProperties: false,
      },
      run: (args) => {
        const data = readState(defaultStatePath(), Date.now())
        if (data.error !== "") throw new Error(data.error)
        const state = typeof args["state"] === "string" ? args["state"] : ""
        const query = typeof args["query"] === "string" ? args["query"].toLowerCase() : ""
        const expiredOnly = args["expiredOnly"] === true
        const reviews = data.reviews.filter(
          (review) =>
            (state === "" || review.state === state) &&
            (!expiredOnly || review.expired) &&
            (query === "" ||
              [review.key, review.status, review.owner, review.repo].join(" ").toLowerCase().includes(query)),
        )
        return {
          path: data.path,
          counts: countStates(data.reviews),
          count: reviews.length,
          reviews: reviews.map(reviewView),
        }
      },
    },
    {
      name: "get_review",
      description: "Devolve um PR da fila local pelo `owner/repo#n`.",
      readOnly: true,
      inputSchema: {
        type: "object",
        properties: { key: { type: "string", description: "`owner/repo#n`" } },
        required: ["key"],
        additionalProperties: false,
      },
      run: (args) => {
        const key = typeof args["key"] === "string" ? args["key"] : ""
        const data = readState(defaultStatePath(), Date.now())
        if (data.error !== "") throw new Error(data.error)
        const found = data.reviews.find((review) => review.key === key)
        if (found === undefined) throw new Error(`PR "${key}" não está no estado local`)
        return reviewView(found)
      },
    },
  ]
}
