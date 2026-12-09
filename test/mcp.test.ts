import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const BIG_SIZE = 4 * 1024 * 1024
const SERVER = fileURLToPath(new URL("./fixtures/mcp-server.ts", import.meta.url))

function request(id: number, method: string, params: Record<string, unknown>): string {
  return `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`
}

test("entrega a resposta MCP inteira mesmo com pipe de leitura lenta", { timeout: 30_000 }, async () => {
  const child = spawn(process.execPath, [SERVER], { stdio: ["pipe", "pipe", "inherit"] })
  const chunks: Buffer[] = []
  let slowed = false

  const output = new Promise<Buffer>((resolve, reject) => {
    child.on("error", reject)
    child.stdout.on("data", (chunk: Buffer) => {
      chunks.push(chunk)
      if (slowed) return
      slowed = true
      child.stdout.pause()
      // Segura a leitura para encher o buffer do pipe enquanto o servidor escreve.
      setTimeout(() => child.stdout.resume(), 200)
    })
    child.on("close", () => resolve(Buffer.concat(chunks)))
  })

  child.stdin.write(request(1, "initialize", { protocolVersion: "2025-06-18" }))
  child.stdin.write(request(2, "tools/call", { name: "big", arguments: {} }))
  // Fecha a entrada já com a resposta ainda sendo escrita: o servidor não pode truncá-la.
  child.stdin.end()

  const raw = (await output).toString("utf8")
  const lines = raw.split("\n").filter((line) => line !== "")
  assert.doesNotThrow(() => lines.forEach((line) => JSON.parse(line)), "stdout deve ter só JSON completo")
  const response = lines
    .map((line) => JSON.parse(line) as { id?: number; result?: { content?: Array<{ text?: string }> } })
    .find((message) => message.id === 2)
  assert.ok(response, "resposta do tools/call deve ter chegado")
  const text = response.result?.content?.[0]?.text ?? ""
  assert.equal(JSON.parse(text).data.length, BIG_SIZE)
})
