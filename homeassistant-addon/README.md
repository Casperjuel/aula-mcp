# aula-mcp — Home Assistant add-on

Runs the `aula-mcp` server (the MCP interface for the Danish school platform
Aula) inside your Home Assistant supervisor, exposing the standard endpoints
at `http://homeassistant.local:7878/`. HA's official
[`mcp` (client) integration](https://www.home-assistant.io/integrations/mcp/)
points at `/sse`, and Assist + your chosen LLM (Anthropic, OpenAI, Ollama,
etc.) gets every `aula.*` tool — including for voice queries like
*"hvad er lektien i dag?"*.

## Install

[![Open your Home Assistant instance and add the aula-mcp add-on repository.](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https://github.com/Casperjuel/aula-mcp)

1. **Click the badge above** (or manually: Settings → Add-ons → Add-on Store
   → ⋮ (top-right) → Repositories → paste `https://github.com/Casperjuel/aula-mcp`).
2. **Install the `aula-mcp` add-on** from the now-visible repository.
3. Start it and log in from the add-on's sidebar panel (next section).

## First-time: log in via the add-on's web UI

1. Start the add-on.
2. Open the **aula-mcp** entry in your HA sidebar (added automatically via the
   add-on's Ingress panel). You should see *"Ikke logget ind"*.
3. Type your **MitID username** and click **Start login**.
4. Two QR codes appear. Open your **MitID app**, scan either of them (they
   alternate as an anti-phishing check), and approve the login on your phone.
5. If MitID returns multiple identities (rare — typically only parents with
   several login routes), pick the one your school knows you by.
6. On success the page flips to *"Logget ind"* and the tokens are persisted
   encrypted in `/config/aula-mcp/` automatically.

The whole flow happens inside HA's Ingress proxy — your browser never leaves
the HA UI, and the MitID-app talks to nemlog-in.dk directly. The add-on only
sees the resulting OAuth tokens.

### Fallback: workstation export

If you'd rather not type your MitID username into HA's UI (or you're hardening
a setup with no browser access), the original workstation flow still works:

```sh
git clone https://github.com/Casperjuel/aula-mcp.git && cd aula-mcp
pnpm install
pnpm aula login                            # MitID QR-code flow on workstation
pnpm aula tokens export ./aula-bundle      # writes tokens.json + .key
scp aula-bundle/tokens.json aula-bundle/.key homeassistant:/config/aula-mcp/
```

The encrypted bundle is interchangeable — the add-on picks it up on next
restart regardless of which path produced it.

## Configure

In the add-on's Configuration tab:

| Option | Default | Notes |
| --- | --- | --- |
| `aula_mcp_key` | `""` | Encryption key for the token store. Leave empty unless you set one when exporting tokens. |
| `mcp_token` | `""` | **Recommended.** A long random password for port 7878. When set, add `?token=<value>` to the URL in HA's MCP integration. Empty = anyone on your network can read your children's Aula data. |
| `log` | `false` | Verbose logs (auth flow, HTTP calls). Useful when something's stuck. |
| `include_sensitive` | `false` | Messages Aula marks as sensitive ("Følsom") are withheld from the AI by default: it is told a sensitive message exists, never its subject or content. Turn on only if you accept that content reaching your conversation agent. |
| `allow_remote` | `true` | Bind to `0.0.0.0` so HA + other LAN devices can reach the server. Disable only if you front the addon with Ingress / reverse proxy. |

Start the add-on. Check the log — should see `aula-mcp listening on http://0.0.0.0:7878/mcp`.

## Connect HA's MCP client

1. Settings → Devices & Services → Add Integration → **Model Context Protocol**.
2. **SSE Server URL:** `http://homeassistant.local:7878/sse?token=<mcp_token>`
   (drop `?token=…` if you left `mcp_token` empty; use `http://<container-host>:7878/…`
   if HA isn't on `homeassistant.local`). Generate a token with e.g.
   `openssl rand -hex 24`.
3. Save. HA discovers the tool surface and exposes it to whatever
   conversation agent you've configured (Settings → Voice assistants).

## What it exposes in Home Assistant

The add-on is an MCP **server**, not an HA integration. It creates **no
entities, sensors, events, services or dashboard cards**. HA sees it in two
places only:

- **Sidebar panel** (Ingress, `mdi:school`): the login page — status, MitID
  QR login, identity picker, log out. Reachable only through HA's Ingress proxy.
- **MCP tools** for your conversation agent, via HA's `mcp` integration
  (port 7878, `/sse` or `/mcp`). All read-only by default:

| Tool | What it reads |
| --- | --- |
| `aula.discover` | Children, institutions, which widgets are available — call first |
| `aula.profiles.list` | Guardian + children profiles |
| `aula.presence.today`, `aula.presence.templates` | Check-in status, pickup/attendance plans |
| `aula.calendar.events` | Calendar events in a date range |
| `aula.notifications.list` | Aula notifications |
| `aula.groups.list`, `aula.contacts.list` | Groups and contact lists (contacts respect Aula's consent settings) |
| `aula.posts.list`, `aula.posts.get_attachment` | Posts and their attachments |
| `aula.messages.list_threads`, `aula.messages.get_thread`, `aula.messages.get_attachment` | Messages (reading does not mark them read in Aula) |
| `aula.ugeplan.easyiq`, `aula.ugeplan.meebook`, `aula.ugeplan.easyiq_skoleportal` | Week plans from the school's widget provider |
| `aula.lektier.easyiq`, `aula.opgaver.minuddannelse`, `aula.ugebrev.minuddannelse` | Homework, assignments, week letters |
| `aula.huskelisten.systematic` | Homework reminders from Systematic |

Write tools (`aula.presence.set_template`, `aula.presence.report_sick`,
`aula.messages.mark_read`, `aula.messages.reply`) need `AULA_MCP_WRITE=1` and
are **not available in the add-on** — it has no option to turn them on.

## Verify

Open Settings → Voice assistants → your Assist pipeline → ask:

> *Hvad står der på ugeplanen for [barn] næste uge?*

The LLM should call `aula.discover` once, then a ugeplan-tool. If you see
"tool not found" or auth errors, check the add-on log.

## Update

The add-on builds from `main` (no per-version published images). When a new
add-on version is released, HA offers the update and rebuilds the image from
the latest `main`. To pick up newer commits between add-on versions, rebuild
the add-on from its page.

## Limitations

- **Set `mcp_token`.** Without it, anyone with LAN access to `:7878` can read
  your children's Aula data. With it, the token sits in the integration's URL,
  so treat that URL as a password. There is no per-user login; the server is
  single-user.
- **Re-login needs your phone.** The add-on refreshes the Aula session in the
  background, but if it lapses (e.g. the add-on was stopped for a long time),
  log in again from the sidebar panel with the MitID app.
- **One arch image per build.** Pre-built multi-arch images aren't published;
  Supervisor builds the image locally on install. First start can take a
  minute or two on a Raspberry Pi.
