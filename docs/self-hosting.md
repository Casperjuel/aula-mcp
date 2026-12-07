# Self-hosting

Hvis du vil have serveren kørende uden at have din laptop åben, er der et par måder. Alle holder *serveren* lokalt — hvor klienten kører er stadig et separat valg (se [Lokalt eller i skyen](../README.md#lokalt-eller-i-skyen)).

## Mulighed 1: Single binary på en Linux-boks (Pi, NAS, gammel laptop, billig VPS)

Den simpleste vej. Compile-til-én-binary og kør den under systemd.

```sh
# Byg en standalone binary (~50 MB)
bun build --compile --outfile dist/aula-mcp packages/mcp-server/src/server.ts

# Kopiér til din server (Pi, NAS, VPS)
scp dist/aula-mcp aula:/usr/local/bin/aula-mcp
```

**Tokens på serveren** — to veje, vælg den der passer dig:

A. *Log ind direkte på serveren via SSH.* QR-koderne renderes i SSH-sessionen, scan med MitID-appen på telefonen. Kører på enhver maskine du kan ssh'e ind på med en normal TTY.

```sh
ssh aula
aula login
```

> ⚠️ **Kører du på en VPS eller i skyen? Så virker A måske ikke.**
>
> STIL har sat en bot-beskyttelse (de kalder den NDBD) foran Unilogin-brokeren. Den svarer med en JavaScript-udfordring i stedet for at føre login-kæden videre, og `aula login` fejler med `Login blocked by STIL's bot protection`. Den udløses typisk på datacenter- og hosting-IP'er — hjemmeforbindelser går som regel lige igennem.
>
> Der er ikke noget at rette i `aula-mcp`: udfordringen kræver en rigtig browser, og det her projekt kører bevidst ren HTTP uden headless browser. En anden user-agent hjælper ikke.
>
> **Brug metode B i stedet.** Log ind hjemmefra og flyt tokens over. Fornyelse af access token går direkte til `login.aula.dk` og rører aldrig brokeren, så serveren kører videre af sig selv bagefter.

> ℹ️ **Er dit MitID knyttet til en privat organisation? Brug `aula login --idp private-organisation`.**
>
> Fejler `aula login` med `Unilogin refused this MitID identity ... private organisation`, er det fordi din private MitID er tilknyttet en privat organisation (fx en virksomhed). Unilogin viser i så fald beskeden "Du er tilknyttet en privat organisation. Du skal vælge "MitID for privat organisation", som findes under "Lokalt login" i Loginvælgeren."
>
> **Baggrunden:** Styrelsen for It og Læring (STIL) må kun bruge NemLog-in som MitID-broker til myndighedsopgaver. Derfor skal brugere tilknyttet private organisationer, som tidligere loggede ind på Unilogin-tjenester via NemLog-in, fra oktober 2025 vælge en anden broker ved login til tjenester uden myndighedsopgave: **Lokalt login → MitID for privat organisation**. Privat- og friskoler er ikke omfattet. Se STIL's side [Tilpasning af login-flowet for private organisationer](https://viden.stil.dk/spaces/OFFSKOLELOGIN/pages/299958860/Tilpasning+af+login-flowet+for+private+organisationer). Siden nævner ikke Aula, men Aula viser samme besked.
>
> **Hvad flaget gør:** I en browser vælger man selv "Lokalt login" og så "MitID for privat organisation". Flaget gør det samme for dig: `aula login` sender `showIdpList` ("Lokalt login") og vælger derefter `selectedIdp=nemlogin3_privat`, og bagefter sendes SAML-svaret til brokerens `nemlogin3_privat`-endpoint i stedet for `nemlogin3`. Uden flaget er login uændret.
>
> ```sh
> aula login --idp private-organisation
> ```
>
> STIL's vejledning siger, at man skal indtaste sit CPR-nummer første gang man vælger "MitID for privat organisation". `aula login` har intet CPR-trin, og det er ikke afprøvet, hvad der sker for en bruger, der endnu ikke har gjort det. Fejler login for dig lige efter MitID-godkendelsen, så prøv først at logge ind på Unilogin i en browser med den valgmulighed (og skriv gerne i issue #114).

B. *Eksportér tokens fra din Mac (eller fra hvor du allerede er logget ind).* macOS Keychain kan ikke flyttes mellem maskiner, så `aula tokens export` re-krypterer dem til en bærbar fil-bundle.

```sh
# På din Mac
aula tokens export ~/aula-bundle

# Flyt til serveren — bundle indeholder live credentials, behandl som
# adgangskoder. SSH krypterer i transit.
scp ~/aula-bundle/tokens.json ~/aula-bundle/.key \
    aula:/var/lib/aula-mcp/

# Slet bundle på din Mac når du er færdig
rm -rf ~/aula-bundle
```

Eller på serveren: `aula tokens import ~/aula-bundle` hvis du vil have CLI'en til at lægge filerne det rigtige sted.

Eksempel `systemd`-unit i `/etc/systemd/system/aula-mcp.service`:

```ini
[Unit]
Description=aula-mcp server
After=network.target

[Service]
Type=simple
User=aula
ExecStart=/usr/local/bin/aula-mcp
Environment=AULA_MCP_PORT=7878
Environment=AULA_MCP_HOST=127.0.0.1
Environment=AULA_MCP_DIR=/var/lib/aula-mcp
Environment=AULA_MCP_KEY=<en lang hex-streng eller passphrase>
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Aktivér med `systemctl enable --now aula-mcp`. Tjek `journalctl -u aula-mcp -f` for logs.

## Mulighed 2: Bag en authenticeret reverse proxy (familien tilgår fra mobilen)

Default binder serveren kun til `127.0.0.1`. For at familien (eller dig selv på telefonen via VPN) skal kunne ramme den, sæt en reverse proxy foran med authentication. Eksempel med [Caddy](https://caddyserver.com):

```caddyfile
aula.dithjem.dk {
    basicauth {
        familie $2a$14$<bcrypt-hash>
    }
    reverse_proxy 127.0.0.1:7878
}
```

`AULA_MCP_HOST` forbliver `127.0.0.1` — Caddy står for TLS, basic auth, rate limit. Det er Caddy der er på det offentlige internet, ikke selve MCP-serveren.

Kan din klient kun tage en URL (fx Home Assistant), så brug i stedet den indbyggede delte hemmelighed: sæt `AULA_MCP_TOKEN` og send den som `Authorization: Bearer <token>` eller `?token=<token>`. Se [Konfiguration](./configuration.md).

> ⚠️ Hvis du *skal* exposé serveren direkte (springe proxy-laget over) skal du eksplicit sætte `AULA_MCP_ALLOW_REMOTE=1` — det er en kontrolleret, tilsigtet handling, ikke et uheld.

## Mulighed 3: Home Assistant add-on

Den nemmeste vej for HA-brugere. Add-on'en pakker `aula-mcp` ind så den kører som en del af din HA-installation og er tilgængelig fra HA's Voice/Assist + alle dine HA-automatiseringer. Hvis du har **Nabu Casa**, åbner det også for sikker fjernadgang via deres tunnel.

**👉 Fuld guide: [`docs/home-assistant.md`](./home-assistant.md)** — installation, MitID-login, MCP-integration, valg af LLM, og stemmeopsætning.

Korte stik:

- Et-klik install: [![Open your Home Assistant instance and add the aula-mcp add-on repository.](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https://github.com/Casperjuel/aula-mcp)
- `aula-mcp` taler både Streamable HTTP (`/mcp`) og den ældre SSE-dialekt (`/sse`) — HA's officielle [`mcp` (client) integration](https://www.home-assistant.io/integrations/mcp/) bruger SSE.
- Login sker inde i add-on'ens egen sidebar-UI (MitID-QR + identitetsvalg).

## Mulighed 4: VPS i Tyskland (Hetzner, Coolify)

Hvis du allerede har en europæisk VPS (Hetzner, Scaleway, OVH) og en domæne — så er det bare en `git clone` + `bun install` + systemd-unit som mulighed 1.

## Backup & nøgle-håndtering

- **Token-store**: gem en kryptert kopi af `~/.config/aula-mcp/tokens.json` + `.key` (eller Keychain-eksport på macOS). Mister du dem, skal du logge ind igen — ingen panik, men irriterende.
- **AULA_MCP_KEY**: hvis du bruger fil-backenden i produktion, sæt en stærk `AULA_MCP_KEY` (env-var) og lad være med at committe den. Roterer du den, skal du re-loginne.
- **Nye Aula-versioner**: Aula bumper deres API-version 1-2 gange om året. `aula-mcp` prober selv den nye version ved næste kald (intet manuelt arbejde), men hold et øje på release-noter for breaking changes der dukker op.
