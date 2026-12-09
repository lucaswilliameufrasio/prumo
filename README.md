# prumo

TUI do estado local da fila de PRs do OpenCode
(`~/.local/state/opencode/github-pr-review.json`): o que está pendente de
publicação, o que foi entregue no chat, o que já foi publicado e o que saiu da
janela de 45 dias.

```
 prumo · fila de PRs            4 expiradas  23 PRs · 2 pendentes · 21 entregues · 0 publicados
 PR                                          estado       idade   janela  sha
 acme/auth#34        pendente      40d       5d  3228f7b
 acme/web#9                     entregue       3d      42d  43d5830
```

Não consulta o GitHub: lê só o arquivo que a rotina de revisão já mantém. Por
isso abre na hora e não gasta cota.

## MCP

`prumo mcp` sobe um servidor MCP em stdin/stdout, só leitura, sem abrir a TUI:

| tool | o que devolve |
|---|---|
| `list_reviews` | PRs com estado, idade e janela (filtros `state`, `query`, `expiredOnly`) |
| `get_review` | um PR pelo `owner/repo#n` |

```json
"mcp": {
  "prumo": { "type": "local", "command": ["prumo", "mcp"], "enabled": true }
}
```

## Uso

```sh
npm install
npm run build                 # binário nativo (scriptc)
ln -sfn "$PWD/bin/prumo" ~/.local/bin/prumo
prumo
```

Teclas: `↑↓` escolhe, `enter` detalha, `/` filtra, `ctrl+r` relê, `ctrl+c` sai.

## Variáveis

- `PRUMO_STATE` — caminho do estado (padrão
  `~/.local/state/opencode/github-pr-review.json`).

## Interpretação

- `pendente` — parecer pronto mas ainda não publicado.
- `entregue` — parecer entregue no chat.
- `publicado` — revisão publicada no GitHub.
- `desconhecido` — status cru fora dos estados conhecidos; não é contado como
  entregue.
- `janela` — dias restantes dos 45 do escopo da rotina; `expirou` já saiu.

O status cru fica no detalhe (`enter`), porque a rotina grava texto livre.
