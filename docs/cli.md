# CLI

```
aula login [--username <user>] [--method APP|CODE_TOKEN] [--idp mitid|private-organisation] [--debug] [--transcript <file>]
aula status [--json]
aula whoami [--json]
aula doctor [--json] [--verbose]
aula log [--last N] [--json]
aula transcript {list|view <file>|prune} [--json] [--keep N] [--dry-run]
aula logout
aula --help
```

| Kommando | Hvad den gør |
| -------- | ------------ |
| `aula login` | Kører hele MitID-flowet (APP-metoden er default — scan QR med MitID-appen). Gemmer tokens. `--idp private-organisation` logger ind via "Lokalt login" → "MitID for privat organisation" (til MitID-identiteter knyttet til en privat organisation, se #114). `--debug` opfanger en saneret wire-transcript så fejl er diagnoserbare. |
| `aula status` | Viser om der er tokens, deres udløbstid og den aktive identitet. Kontakter ikke netværket. Exit-kode 1 hvis der ingen tokens er. |
| `aula whoami` | Indlæser tokens (refresher hvis nødvendigt), kalder `getProfilesByLogin` + `getProfileContext`. Smoke-test af at hele auth + client-pipelinen virker. |
| `aula doctor` | Kører hvert read-endpoint igennem og rapporterer per-call status med svartid. Det hurtigste "virker det her?"-tjek. `--verbose` dumper wire-transcripten inline ved fejl. |
| `aula log` | Seneste login-forsøg (success/failure, timestamps, fejlklasse). |
| `aula transcript` | Inspicér opfangede `--debug`-transcripts; `prune` beholder de seneste N (default 10). |
| `aula logout` | Sletter de gemte tokens. Krypteringsnøglen beholdes så næste login genbruger den. |

Komplet hjælp med eksempler: `pnpm aula --help`

## Fra et checkout

`pnpm aula <kommando>` videresender til CLI'en — fx `pnpm aula login`, `pnpm aula doctor`, `pnpm aula whoami`, `pnpm aula status`, `pnpm aula logout`, `pnpm aula transcript list`, `pnpm aula log --last 5`.

> **Skriv `aula` med.** `pnpm login`, `pnpm logout`, `pnpm doctor` og `pnpm whoami` er pnpm's *egne* indbyggede kommandoer, og de vinder over scripts med samme navn i `package.json`. `pnpm login` starter et npmjs.com-login med sin egen QR-kode — ikke MitID. Scan aldrig den QR-kode i MitID-appen.

`doctor`-kommandoen kører hvert read-endpoint igennem og rapporterer status + svartid for hvert. Det er det hurtigste "virker det her overhovedet?"-tjek:

![aula doctor kører igennem alle endpoints](./demos/doctor.gif)

`whoami` viser hvilken identitet dine tokens hører til, og hvilke børn der returneres af `getProfilesByLogin`:

![aula whoami viser identitet + børn](./demos/whoami.gif)


![aula --help](./demos/help.gif)
