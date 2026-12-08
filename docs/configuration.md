# Konfiguration

## Hvor tokens gemmes

| Platform | Default | Override |
| -------- | ------- | -------- |
| macOS | Keychain (`security` CLI; service `aula-mcp`, account `tokens`) | `AULA_MCP_NO_KEYCHAIN=1` falder tilbage til fil-backenden |
| Linux / Windows | AES-256-GCM-krypteret fil i `~/.config/aula-mcp/tokens.json` | `AULA_MCP_KEY=<hex|passphrase>` for krypteringsnøglen (ellers genereret i `~/.config/aula-mcp/.key`, `chmod 600`) |

## Server-miljøvariabler

| Variabel | Default | Effekt |
| -------- | ------- | ------ |
| `AULA_MCP_PORT` | `7878` | Bind-port. |
| `AULA_MCP_HOST` | `127.0.0.1` | Bind-interface. Nægter ikke-loopback medmindre `AULA_MCP_ALLOW_REMOTE=1`. |
| `AULA_MCP_DIR` | `~/.config/aula-mcp` | Konfig-mappe (fil-backend + transcripts + login-log). |
| `AULA_MCP_RAW=1` | off | Aktiverer `aula.raw_request` escape-hatch-toolet. |
| `AULA_MCP_WRITE=1` | off | Aktiverer skrive-tools (`aula.presence.set_template` — sæt komme/gå-tider; `aula.messages.reply` — svar i en tråd, altid først som forhåndsvisning). Serveren er read-only uden den. |
| `AULA_MCP_SENSITIVE=1` | off | Viser tråde, som Aula har markeret som følsomme, i fuld længde. Som standard tilbageholdes de: `list_threads` viser kun id, læst/ulæst, tidspunkt og link med `withheld: true`, `get_thread` og `get_attachment` svarer `sensitive_withheld`, og notifikationer om følsomme beskeder mister titel og tekst. Emne, afsender, deltagere og indhold når aldrig AI'en. |
| `AULA_MCP_KEEPALIVE=0` | on | Slår baggrunds-fornyelsen af access token fra. Som standard tjekker serveren hvert 5. minut og fornyer tokenet når der er under 15 minutter tilbage, så refresh-kæden holdes varm selv uden tool-kald. Forlænger et MitID-login, men kan ikke gøre det permanent. |
| `AULA_MCP_LOG=1` | off | Verbose console-logs fra auth/client-lagene (samme redaktion som wire-transcripts). |
| `AULA_MCP_TRACE_FILE` | off | Sti til en JSONL-wire-trace: hvert HTTP-kald serveren laver skrives som én linje, hvor tokens og session-id'er er fjernet (samme redaktion som `aula login --debug`). **Indholdet fjernes ikke:** beskeder, opslag og børnenes data står i klartekst i filen, ukrypteret, også når token-lageret er krypteret. Brug den kun til fejlsøgning, slå den fra igen og slet filen bagefter. Filen oprettes `0600` (en eksisterende fil strammes til `0600`) og roteres ikke. En sti, der ikke kan skrives, stopper opstarten. Kun HTTP-serveren (`/mcp`, `/sse`); stdio-serveren ignorerer variablen. |
| `AULA_MCP_ALLOW_REMOTE=1` | off | Tillader at binde til ikke-loopback adresser (fx bag en reverse proxy). |
| `AULA_MCP_TOKEN` | off | Delt hemmelighed, som `/mcp` og `/sse` kræver, enten som `Authorization: Bearer <token>` eller `?token=<token>` i URL'en (til klienter, der kun tager en URL, fx Home Assistant). Anbefales, når serveren kan nås fra netværket; uden den advarer serveren ved opstart. |

## Wire-transcripts

`--debug`-tilstand tee'r en JSONL-transcript af hvert HTTP-request/response til `~/.config/aula-mcp/transcripts/login-<timestamp>.jsonl`. Cookies, OAuth/SAML-payloads, MitID-auth-koder, adgangskoder, M1, flowValueProof, `access_token`-query-parameter og andre hemmelige felter bliver alle redaktet (`<redacted N chars>`). Transcripten kan trygt vedhæftes en GitHub-issue.

`aula transcript view <file>` pretty-printer en af dem.

Den samme redaktion gælder console-logs fra `AULA_MCP_LOG=1` og `aula login --debug` — request-URL'er bliver renset, før de skrives, så `access_token`-query-parameteren aldrig lander i en terminal-log.

## Hvad serveren rører ved

- **MitID-credentials og OAuth-tokens bliver lokalt.** macOS: Keychain (`security` CLI). Linux/Windows: AES-256-GCM-krypteret fil i `~/.config/aula-mcp/`. De forlader ikke din computer.
- **Serveren binder kun til `127.0.0.1`.** Den nægter at binde til en ikke-loopback adresse, medmindre du sætter `AULA_MCP_ALLOW_REMOTE=1`.
- **Ingen telemetri, ingen tredjepart.** Programmet taler kun med Aulas egne servere (`api.aula.dk`, `login.aula.dk`), MitID (`nemlog-in.mitid.dk`) og leverandør-API'erne (EasyIQ, Meebook m.fl., hvis din skole har dem).
- **MitID-godkendelsen går igennem MitID's egen infrastruktur.** Protokollen er skrevet om i TypeScript, men selve godkendelsen (QR-koden i MitID-appen) sker som altid mellem din enhed og nemlog-in.dk.
- **Følsomme beskeder sendes ikke videre.** Tråde, som Aula markerer som følsomme, hentes fra Aula, men kun tilstedeværelsen af dem går videre til AI'en, medmindre du sætter `AULA_MCP_SENSITIVE=1`.
- **Vedhæftede filer** hentes kun, når AI'en beder om dem, og gemmes i en midlertidig mappe (`AULA_MCP_ATTACHMENTS_DIR`, standard: systemets temp-mappe).
