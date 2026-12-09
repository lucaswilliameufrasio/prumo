/** Servidor MCP mínimo com uma resposta grande, para exercitar o escoamento do stdout. */
import { serveMcp } from "../../src/mcp.ts"

const BIG_SIZE = 4 * 1024 * 1024

serveMcp("prumo-test", "0.0.0", [
  {
    name: "big",
    description: "resposta grande",
    inputSchema: { type: "object", properties: {} },
    readOnly: true,
    run: () => ({ data: "x".repeat(BIG_SIZE) }),
  },
])
