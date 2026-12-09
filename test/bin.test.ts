import assert from "node:assert/strict"
import { statSync } from "node:fs"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

test("o lançador versionado tem bit de execução", () => {
  const path = fileURLToPath(new URL("../bin/prumo", import.meta.url))
  const mode = statSync(path).mode
  assert.notEqual(mode & 0o111, 0, "bin/prumo precisa ser executável no checkout")
})
