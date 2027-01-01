# Værktøjer og manifestet

## `aula.discover`-manifestet

Agenter kalder `aula.discover` én gang og genbruger resultatet resten af sessionen. Manifestet fortæller agenten hvem brugeren er, hvilke børn man kan handle på vegne af, hvilke tredjeparts-widgets skolerne har konfigureret, og hvilke MCP-tools der skal kaldes:

![aula.discover-manifest pretty-printet](./demos/discover.gif)

Form:

```ts
{
  user: { name, username, identityName? },
  children: [{ id, name, userId?, institution: { id, name?, code? } }],
  apiVersion: 23,
  tokens: { expires_at, seconds_remaining },
  detectedWidgets: ['0001', '0029', '0030'],   // fra Aula's pageConfiguration
  capabilities: {
    profiles:      { summary, tools: ['aula.profiles.list'] },
    presence:      { summary, tools: ['aula.presence.today', 'aula.presence.templates'] },
    calendar:      { summary, tools: ['aula.calendar.events'] },
    messages:      { summary, tools: ['aula.messages.list_threads', 'aula.messages.get_thread'] },
    notifications: { summary, tools: ['aula.notifications.list'] },
    posts:         { summary, tools: ['aula.posts.list'] },
    ugeplan:       { summary, tools: ['aula.ugeplan.easyiq'] },          // kun den detekterede vendor
    opgaver:       { summary, tools: ['aula.opgaver.minuddannelse'] },
    ugebrev:       { summary, tools: ['aula.ugebrev.minuddannelse'] },
    huskelisten:   { summary, tools: ['aula.huskelisten.systematic'] }
  },
  usage: {
    cache, nameResolution, pickOne, timeWindows, language
  },
  rawRequestEnabled: false,
  writeEnabled: false
}
```

`capabilities[area].tools[0]` er det første tool at kalde; agenten går videre i samme liste, ét tool ad gangen, indtil hvert barn, der spørges om, har indhold. Listerne bærer rækkefølgen: detekterede leverandører først, og Min Uddannelse-genvejen (0023) tæller som ugebrev og opgaver. `detectedWidgets` viser, hvad skolen har lagt på sin Aula-side, ikke hvad en leverandør kan levere; listen læses ved hvert `aula.discover`-kald. Er alt tomt, siger agenten, at der ikke blev fundet noget for ugen (ferie eller ikke udgivet endnu), uden at gætte på hvilket. Det inline `usage`-blok fortæller agenten hvordan den skal opføre sig (cache manifestet, fuzzy-match børnenavne, default til Europe/Copenhagen, svar på brugerens sprog).

## Følsomme beskeder

Aula lader personalet markere en tråd som følsom (helbred, private forhold og lignende), og den handler tit også om andre familiers børn. Som standard tilbageholder `aula-mcp` dem, så AI'en kun ved, at de findes:

- `aula.messages.list_threads` viser rækken med id, læst/ulæst, tidspunkt og `webUrl`, plus `sensitive: true` og `withheld: true`. Emne, afsender, deltagere og indhold er fjernet.
- `aula.messages.get_thread` og `aula.messages.get_attachment` svarer `{ readable: false, error: "sensitive_withheld" }`.
- `aula.notifications.list` fjerner titel og tekst fra notifikationer om følsomme beskeder.

En tråd regnes som følsom, hvis Aula markerer den på trådlisten, i selve tråden, eller hvis Aula kræver ekstra MitID for at åbne den. Serveren husker de tråde, den har set markeret, så alle værktøjerne bruger den samme viden.

Agenten bliver bedt om at fortælle dig, at der ligger en følsom besked, og at du skal læse den i Aula. Sætter du `AULA_MCP_SENSITIVE=1`, vises de i fuld længde, og `sensitiveEnabled` i manifestet bliver `true`. `aula.raw_request` (`AULA_MCP_RAW=1`) går uden om filteret, så endnu en grund til ikke at slå den til til daglig.

## Skrive-værktøjer

`aula-mcp` er read-only som standard. Sætter du `AULA_MCP_WRITE=1`, registreres skrive-værktøjerne, og `writeEnabled` i manifestet bliver `true`. De rører rigtige data i Aula, så de sidder bevidst bag et flag: en agent skal ikke kunne omlægge dit barns hentetid eller sende en besked, uden at du har slået det til.

| Tool | Hvad det gør |
| --- | --- |
| `aula.presence.set_template` | Opretter eller overskriver et barns komme/gå-skabelon for én dag: afleveringstid, hentetid, henteform (`picked_up_by` "Hentes af", `self_decider` "Selvbestemmer", `send_home` "Sendes hjem", `go_home_with` "Går hjem med") og evt. en ugentlig gentagelse. Læse-toolet `aula.presence.templates` viser den nuværende plan og er altid slået til. |
| `aula.presence.report_sick` | Melder et barn sygt for i dag. Institutionen får besked. |
| `aula.messages.reply` | Svarer i en eksisterende tråd. Kaldes altid først uden `send` og returnerer en forhåndsvisning, som skal vises til brugeren, før svaret sendes. |
| `aula.messages.mark_read` | Markerer en tråd som læst i Aula. At læse en tråd via `aula.messages.get_thread` flytter ikke Aulas læst-markør. |

`AULA_MCP_RAW=1` aktiverer desuden `aula.raw_request`, en escape-hatch til at kalde vilkårlige Aula-endpoints under udvikling. Slå den ikke til til daglig brug.
