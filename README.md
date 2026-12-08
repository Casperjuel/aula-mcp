<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/banner-dark.svg">
    <img src="./docs/assets/banner-light.svg" alt="aula-mcp: Giv din AI adgang til at læse Aula" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/Casperjuel/aula-mcp/releases"><img src="https://img.shields.io/github/v/release/Casperjuel/aula-mcp?color=0b00ff&label=release" alt="Seneste release"></a>
  <a href="https://github.com/Casperjuel/aula-mcp/actions/workflows/ci.yml"><img src="https://github.com/Casperjuel/aula-mcp/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/licens-MIT-000000" alt="Licens: MIT"></a>
  <a href="https://github.com/Casperjuel/aula-mcp/graphs/contributors"><img src="https://img.shields.io/github/contributors/Casperjuel/aula-mcp?color=000000&label=bidragydere" alt="Bidragydere"></a>
  <a href="https://github.com/Casperjuel/aula-mcp/stargazers"><img src="https://img.shields.io/github/stars/Casperjuel/aula-mcp?style=flat&color=000000" alt="Stjerner"></a>
  <br>
  <a href="https://modelcontextprotocol.io"><img src="https://img.shields.io/badge/MCP-Streamable_HTTP_·_SSE_·_stdio-0b00ff" alt="Model Context Protocol"></a>
  <a href="https://bun.sh"><img src="https://img.shields.io/badge/Bun-≥_1.3-000000?logo=bun" alt="Bun"></a>
  <a href="./docs/home-assistant.md"><img src="https://img.shields.io/badge/Home_Assistant-add--on-18BCF2?logo=homeassistant&logoColor=white" alt="Home Assistant add-on"></a>
</p>

<p align="center">
  <a href="#kom-i-gang"><b>Kom i gang</b></a> ·
  <a href="./docs/connect.md">Forbind en AI</a> ·
  <a href="./docs/home-assistant.md">Home Assistant</a> ·
  <a href="./docs/tools.md">Værktøjer</a> ·
  <a href="#sådan-bidrager-du">Bidrag</a>
</p>

---

**aula-mcp er en open source MCP-server, der giver AI-assistenter adgang til at læse Aula for dig.**

Ugeplaner, ugebreve, lektier, beskeder, opslag og kalender ligger spredt ud over Aula og et halvt dusin widgets fra forskellige leverandører. `aula-mcp` samler det bag én forbindelse, så du kan spørge din AI *"hvad skal børnene huske i morgen?"* og få svaret med det samme.

![En agent bygget på Hermes svarer på "hvad skal børnene huske i morgen?" med aula-mcp og lægger påmindelser i familiekalenderen](./docs/demos/agent.gif)

*En familieagent bygget på Hermes læser Aula via aula-mcp og lægger selv påmindelser i sin egen kalender og på en køkkenskærm. aula-mcp læser kun fra Aula; kalenderen og skærmen er agentens egne værktøjer. Børn og indhold er opdigtede.*

---

## Hvad kan den?

Du logger ind med dit eget MitID, og så kan enhver AI, der taler [MCP](https://modelcontextprotocol.io) (Claude, ChatGPT, Cursor, Home Assistant, Ollama, LM Studio, din egen agent), læse det, du selv kan se i Aula:

| Område | Eksempler på spørgsmål |
| --- | --- |
| **Skema og kalender** | *"Hvornår har Maja idræt i denne uge?"* |
| **Ugeplaner og ugebreve** | *"Hvad står der på ugeplanen næste uge?"* (EasyIQ, Meebook, Min Uddannelse) |
| **Lektier og opgaver** | *"Har Emil lektier for til i morgen?"* (EasyIQ, Min Uddannelse, Systematic) |
| **Beskeder og opslag** | *"Er der kommet noget fra klasselæreren, jeg skal svare på?"* |
| **Komme/gå og fravær** | *"Hvem henter i dag, og hvornår?"* |
| **Notifikationer** | *"Er der frister, jeg er ved at misse?"* |

**Hvad folk bygger med det:**

- **Morgenoverblik:** en agent, der hver morgen læser Aula og sender et kort overblik over dagen, med frister og ting der skal med.
- **Stemmestyring i køkkenet:** via [Home Assistant-add-on'en](./docs/home-assistant.md) kan du spørge højttaleren *"hvad er lektien i dag?"*.
- **Familiekalender og skærme:** agenten læser Aula og skriver til jeres egen kalender, en køkkenskærm eller en indkøbsliste.
- **Opsummering af lange tråde:** *"Hvad blev der egentlig aftalt om juleafslutningen?"*

Den fulde liste over værktøjer står i [docs/tools.md](./docs/tools.md).

---

## Vigtigt at vide

Det her handler om dine børns data. Derfor er der nogle principper, projektet ikke rokker ved:

- **Den ser aldrig mere, end du selv kan se i Aula.** Den logger ind som dig, med dit MitID, og bruger kun dine egne rettigheder. Brug den kun til din egen konto.
- **Beskeder markeret som følsomme bliver i Aula.** Aula lader personalet markere en besked som følsom, fx om helbred eller private forhold, og de handler tit også om andre familiers børn. Som standard får AI'en kun at vide, at der ligger en følsom besked, aldrig hvad den handler om. Du læser den selv i Aula. Vil du alligevel have dem med, skal du selv slå det til med `AULA_MCP_SENSITIVE=1`.
- **Den kan kun læse som standard.** Skrive-værktøjer (svar på beskeder, komme/gå, sygemelding) er slået fra, indtil du selv slår dem til med `AULA_MCP_WRITE=1`. Et svar vises altid som udkast først.
- **Den kører på din egen infrastruktur.** Der er ingen central server, ingen telemetri, og ingen andre ser dine data. Login-tokens ligger krypteret hos dig.
- **Den AI, du kobler på, ser det, den læser.** Bruger du en cloud-AI (Claude, ChatGPT), sendes svarene dertil. Vil du have alt lokalt, så brug en lokal model. Se [Lokalt eller i skyen](#lokalt-eller-i-skyen).
- **Koden er åben,** så du kan se præcis, hvad den gør. Kig den gerne igennem, eller få en udvikler-bekendt til det, før du kobler en AI på.

> ⚠️ Et hobbyprojekt uden garantier og på eget ansvar. Aula ændrer sig, og enkelte leverandør-integrationer er kun testet mod et udvalg af skoler. Projektet er ikke tilknyttet KMD, Netcompany eller Aula-konsortiet.

---

## Kom i gang

Kræver **[Bun](https://bun.sh) ≥ 1.3** og **[pnpm](https://pnpm.io) ≥ 10** på macOS eller Linux. Bruger du Home Assistant, så spring direkte til [add-on-guiden](./docs/home-assistant.md).

```sh
git clone https://github.com/Casperjuel/aula-mcp.git
cd aula-mcp
pnpm install

pnpm aula login     # MitID-login: scan QR-koden i MitID-appen
pnpm aula doctor    # tjek at alle Aula-endpoints svarer
pnpm mcp            # start serveren på http://127.0.0.1:7878/mcp
```

> **Skriv `aula` med.** `pnpm login` er pnpm's eget npm-login med sin egen QR-kode. Scan aldrig den i MitID-appen.

Færdige `aula`-CLI-binaries til macOS og Linux (login, `doctor`, token-eksport til en server) ligger under [Releases](https://github.com/Casperjuel/aula-mcp/releases).

### Forbind din AI

| Klient | Sådan |
| --- | --- |
| **Claude Code** | `claude mcp add --transport http aula http://127.0.0.1:7878/mcp` |
| **Claude Desktop** | Kopiér [`examples/claude-config/claude-desktop.json`](./examples/claude-config/claude-desktop.json) ind i din config |
| **claude.ai (web)** | Kræver en offentlig HTTPS-URL, se [docs/connect.md](./docs/connect.md#claudeai-web) |
| **Home Assistant** | Add-on med login i HA's sidebar og Assist/Voice, se [docs/home-assistant.md](./docs/home-assistant.md) |
| **Andre (Cursor, Ollama, LM Studio, egne agenter)** | Peg dem på `http://127.0.0.1:7878/mcp`, eller brug stdio, se [docs/connect.md](./docs/connect.md) |

Spørg så bare naturligt. AI'en kalder `aula.discover` én gang, finder dine børn og skolens leverandører, og svarer derfra.

---

## Lokalt eller i skyen

Der er to ting, der kan køre forskellige steder: **serveren** (aula-mcp) og **AI'en** (klienten, der stiller spørgsmålene). Du vælger begge dele.

| | Server | AI | Hvor ender dataen? |
| --- | --- | --- | --- |
| **Helt lokalt** | Din computer, Pi eller Home Assistant | Lokal model (Ollama, LM Studio, llama.cpp) | Forlader aldrig dit netværk |
| **Lokal server, cloud-AI** | Din computer, Pi eller Home Assistant | Claude, ChatGPT m.fl. | Det AI'en læser, sendes til udbyderen for at kunne svare dig |
| **Self-hosted** | Din egen server eller VPS bag en reverse proxy | Valgfri | Som ovenfor, afhængigt af AI'en |

Uanset hvad bliver dit MitID-login og dine tokens hos dig, krypteret (macOS Keychain eller AES-256-GCM-fil). Serveren lytter kun på `127.0.0.1`, medmindre du eksplicit åbner den, og så anbefales en delt hemmelighed (`AULA_MCP_TOKEN`).

Guides til Raspberry Pi, NAS, VPS, reverse proxy og backup: [docs/self-hosting.md](./docs/self-hosting.md).

---

## Tak til bidragyderne

Det her startede som en irriteret post på r/dkudvikler. Siden har forældre og udviklere meldt fejl, foreslået idéer og sendt rettelser, der i dag er en del af koden. Tusind tak til jer alle.

<a href="https://github.com/Casperjuel/aula-mcp/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Casperjuel/aula-mcp" alt="Bidragydere til aula-mcp" />
</a>

Og tak til [`scaarup/aula`](https://github.com/scaarup/aula), Home Assistant-integrationen, som det meste af viden om Aulas login og API oprindeligt kommer fra.

---

## Sådan bidrager du

Alle bidrag er velkomne, også de små:

- **Meld en fejl.** Åbn et [issue](https://github.com/Casperjuel/aula-mcp/issues) og vedhæft gerne output fra `pnpm aula doctor` eller `pnpm aula whoami`. Erstat børnenes navne med "barn 1", "barn 2", før du poster.
- **Foreslå en idé.** Hvad mangler du i hverdagen? Beskriv situationen, ikke kun løsningen.
- **Send en rettelse.** Kør `pnpm typecheck && pnpm lint && bun test` før du åbner en PR. [CONTRIBUTING.md](./CONTRIBUTING.md) beskriver repo-layout, konventioner og hvordan man tilføjer en ny leverandør-integration.
- **Tilføj en leverandør.** Bruger din skole en widget, vi ikke understøtter endnu? Det er det mest værdifulde bidrag.

Nye funktioner skal holde sig inden for principperne under [Vigtigt at vide](#vigtigt-at-vide): kun læsning som standard, ingen lagring af børnenes data, og aldrig mere adgang end forælderen selv har.

Sikkerhedsproblemer: skriv til **info@casperjuel.dk** i stedet for at åbne et offentligt issue, se [SECURITY.md](./SECURITY.md). Bidragydere følger vores [Code of Conduct](./CODE_OF_CONDUCT.md).

---

## Dokumentation

| | |
| --- | --- |
| [Forbind en AI](./docs/connect.md) | Claude Code, Claude Desktop, claude.ai, stdio |
| [Home Assistant](./docs/home-assistant.md) | Add-on, login, Assist og Voice |
| [Self-hosting](./docs/self-hosting.md) | Pi, NAS, VPS, reverse proxy, backup |
| [Værktøjer](./docs/tools.md) | `aula.discover`-manifestet og alle tools, inkl. skrive-tools |
| [CLI](./docs/cli.md) | `aula login`, `doctor`, `whoami` m.fl. |
| [Konfiguration](./docs/configuration.md) | Miljøvariabler, token-lager, debug-transcripts |
| [Fejlfinding](./docs/troubleshooting.md) | Kendte fejl og løsninger |
| [Arkitektur](./docs/architecture.md) | Hvorfor projektet er bygget, som det er |

---

## Licens

[MIT](./LICENSE). *Aula* er et varemærke tilhørende sin respektive ejer; navnet bruges kun til at beskrive, hvad softwaren taler med. Projektet er ikke tilknyttet, godkendt af eller sponsoreret af KMD A/S, Netcompany A/S eller Aula-konsortiet.
