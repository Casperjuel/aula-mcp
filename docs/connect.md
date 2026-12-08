# Forbind en AI

`aula-mcp` taler [Model Context Protocol](https://modelcontextprotocol.io) over to transporter:

- **HTTP** (`pnpm mcp`): en server på `http://127.0.0.1:7878/mcp` (Streamable HTTP) og `/sse` (den ældre SSE-dialekt, som Home Assistant bruger).
- **stdio** (`pnpm mcp:stdio`): klienten starter selv processen. Ingen port, intet der lytter.

Hvilken AI du kobler på, og hvor den kører, er dit valg. Se [Lokalt eller i skyen](../README.md#lokalt-eller-i-skyen).

![Claude Code spørger om næste uges ugeplan](./demos/claude-code.gif)

## Claude Code

```sh
# 1. Server kører i ét terminalvindue
pnpm mcp

# 2. Registrér serveren med Claude Code (kun én gang)
claude mcp add --transport http aula http://127.0.0.1:7878/mcp

# 3. I en hvilken som helst Claude Code-session, bekræft at den er forbundet
/mcp
```

Så kan du bare spørge naturligt. Børnenes navne bliver fuzzy-matched mod `discover`-manifestet, du behøver ikke kende deres ID:

> *hvad står der på ugeplanen næste uge for theo*

Claude kalder `aula.discover` én gang, vælger den rigtige ugeplan-leverandør for din skole ud fra `detectedWidgets`, og svarer på dansk med dansk-formaterede datoer.

## stdio i stedet for HTTP

Der findes også en **stdio-transport** med præcis samme værktøjer, hvor klienten selv starter processen:

```sh
claude mcp add aula -- bun /absolut/sti/til/aula-mcp/packages/mcp-server/src/server-stdio.ts
```

Fra repo-roden virker `pnpm mcp:stdio` også. Bemærk at stdout er JSON-RPC-kanalen. pnpm's `$ <kommando>`-banner går til stderr, så det forstyrrer ikke.

De HTTP-specifikke variabler (`AULA_MCP_PORT`, `AULA_MCP_HOST`, `AULA_MCP_ALLOW_REMOTE`, `AULA_MCP_TOKEN`) ignoreres her. `AULA_MCP_DIR`, `AULA_MCP_KEY`, `AULA_MCP_WRITE`, `AULA_MCP_SENSITIVE` og `AULA_MCP_RAW` virker som normalt, plus `AULA_MCP_LOG=1` for logs på stderr.

> Kører klienten på samme maskine som serveren, er stdio det simpleste valg. Skal serveren derimod køre et andet sted, fx Home Assistant, en Pi eller en VPS, er HTTP det rigtige. Se [Self-hosting](./self-hosting.md).

## Claude Desktop

Drop snippet'et fra [`examples/claude-config/claude-desktop.json`](../examples/claude-config/claude-desktop.json) ind i `~/Library/Application Support/Claude/claude_desktop_config.json`.

Claude Desktop kan også selv starte serveren over stdio, så du slipper for at have `pnpm mcp` kørende i et terminalvindue. Brug [`examples/claude-config/claude-desktop-stdio.json`](../examples/claude-config/claude-desktop-stdio.json) og ret stien til dit eget checkout.

Brug den fulde sti til `bun` (`which bun`) i stedet for bare `bun`. Claude Desktop startes fra Finder og arver ikke din shell-`PATH`, så `~/.bun/bin` er typisk ikke med, og serveren starter bare ikke, uden nogen tydelig fejl.

## claude.ai (web)

Web-UI'et kræver en offentlig HTTPS-URL. `127.0.0.1` virker ikke, fordi forbindelsen sker server-side fra Anthropic's cloud. Til en hurtig test:

```sh
cloudflared tunnel --url http://127.0.0.1:7878
# → https://<random>.trycloudflare.com, indsæt med `/mcp` på enden
```

> ⚠️ **Tunnel-URL'en er offentligt tilgængelig, så længe den kører.** Hvis nogen gætter den, kan de bruge dine Aula-tokens. Sæt `AULA_MCP_TOKEN`, og lad den ikke stå åben. Til en permanent opsætning, se [Self-hosting](./self-hosting.md).

## Home Assistant

Se [docs/home-assistant.md](./home-assistant.md): add-on med et-klik-installation, MitID-login i HA's sidebar og Assist/Voice.

## Andre klienter

Cursor, ChatGPT-connectors, Ollama, LM Studio, llama.cpp og egne agenter: alle klienter, der taler MCP over Streamable HTTP eller stdio, virker. Peg dem på `http://127.0.0.1:7878/mcp`, eller start `server-stdio.ts` som ovenfor. Bed agenten om at kalde `aula.discover` først, se [`examples/claude-config/README.md`](../examples/claude-config/README.md).
