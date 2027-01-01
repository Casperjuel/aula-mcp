# Changelog

## [1.9.1](https://github.com/Casperjuel/aula-mcp/compare/v1.9.0...v1.9.1) (2027-01-01)


### Bug Fixes

* **aula-client:** set the profile context before presence GETs ([#194](https://github.com/Casperjuel/aula-mcp/issues/194)) ([97b26bd](https://github.com/Casperjuel/aula-mcp/commit/97b26bd47afa55cc8f6c864d99abfa69c881fa42))

## [1.9.0](https://github.com/Casperjuel/aula-mcp/compare/v1.8.1...v1.9.0) (2026-12-08)


### Features

* **mcp-server:** withhold sensitive Aula messages by default ([#186](https://github.com/Casperjuel/aula-mcp/issues/186)) ([cd7f3da](https://github.com/Casperjuel/aula-mcp/commit/cd7f3da6625a135b44aaf8232d47d9a633d5f0f4))

## [1.8.1](https://github.com/Casperjuel/aula-mcp/compare/v1.8.0...v1.8.1) (2026-12-07)


### Bug Fixes

* **mcp-server:** evict least recently active idle /mcp session instead of 503 ([#180](https://github.com/Casperjuel/aula-mcp/issues/180)) ([cdf7b78](https://github.com/Casperjuel/aula-mcp/commit/cdf7b78bc4596d14b62ae4f7771392105534ebf2))
* **mcp-server:** return calendar times in Europe/Copenhagen ([#176](https://github.com/Casperjuel/aula-mcp/issues/176)) ([8989b66](https://github.com/Casperjuel/aula-mcp/commit/8989b66a0e26f5d1b226cc79a729da9f625c7ac4))
* **mcp-server:** stop posts from dropping attachments and embedded links ([#178](https://github.com/Casperjuel/aula-mcp/issues/178)) ([b5d6ce0](https://github.com/Casperjuel/aula-mcp/commit/b5d6ce00506fa1cc0f7a4db158bc8381e180b661))

## [1.8.0](https://github.com/Casperjuel/aula-mcp/compare/v1.7.0...v1.8.0) (2026-12-03)


### Features

* **mcp-server:** optional AULA_MCP_TOKEN shared secret for /mcp and /sse ([#175](https://github.com/Casperjuel/aula-mcp/issues/175)) ([d362ded](https://github.com/Casperjuel/aula-mcp/commit/d362ded3119d299bab08793e24a48af893d67b28))


### Bug Fixes

* **ha-addon:** restrict setup UI to Ingress, document exposed tools, bump to 1.0.4 ([#173](https://github.com/Casperjuel/aula-mcp/issues/173)) ([fef8d53](https://github.com/Casperjuel/aula-mcp/commit/fef8d53a88255986418dca115b3f89cb1cb52c30))

## [1.7.0](https://github.com/Casperjuel/aula-mcp/compare/v1.6.2...v1.7.0) (2026-12-03)


### Features

* **aula-auth:** log in via "MitID for privat organisation" with --idp private-organisation ([#134](https://github.com/Casperjuel/aula-mcp/issues/134)) ([e9dea8f](https://github.com/Casperjuel/aula-mcp/commit/e9dea8f57b5b79505d426d9bbf6eb1a04cf70781))
* **aula-client:** add getFamilyInstitutionProfileIds() ([#156](https://github.com/Casperjuel/aula-mcp/issues/156)) ([f5700b6](https://github.com/Casperjuel/aula-mcp/commit/f5700b64d7961353a6e57942cb709176428fb218))
* **aula-client:** add webUrl to threads, posts and shared-post notifications ([#158](https://github.com/Casperjuel/aula-mcp/issues/158)) ([684f4d1](https://github.com/Casperjuel/aula-mcp/commit/684f4d1baeb5975f035eb3054e9cd697b8e53df7))
* **aula-client:** type getNotifications() as a discriminated union ([#157](https://github.com/Casperjuel/aula-mcp/issues/157)) ([301a208](https://github.com/Casperjuel/aula-mcp/commit/301a208aae3a3cadfa75ea0f394d8d5dd584f36d))
* **cli:** show which Aula endpoints list each child in aula whoami ([#155](https://github.com/Casperjuel/aula-mcp/issues/155)) ([4eeb20c](https://github.com/Casperjuel/aula-mcp/commit/4eeb20ce35383cf23b3e25220af04121f112bd44))
* **discover:** tell the agent timetable (skoleskema) from weekly letter (ugeplan/ugebrev) ([#138](https://github.com/Casperjuel/aula-mcp/issues/138)) ([c240b5b](https://github.com/Casperjuel/aula-mcp/commit/c240b5b9ce79a7d88bee9fe6898a567908ed71e9))
* **mcp-server:** add aula.groups.list and aula.contacts.list tools ([#145](https://github.com/Casperjuel/aula-mcp/issues/145)) ([5c64e98](https://github.com/Casperjuel/aula-mcp/commit/5c64e98eaba98288770650f8cafe1636facf01d2))
* **mcp-server:** add aula.messages.reply behind AULA_MCP_WRITE ([#148](https://github.com/Casperjuel/aula-mcp/issues/148)) ([0a613c6](https://github.com/Casperjuel/aula-mcp/commit/0a613c67cf1beeaebda9b4d3b77e21e540e5bd46))
* **mcp-server:** include newest message in aula.messages.list_threads ([#147](https://github.com/Casperjuel/aula-mcp/issues/147)) ([90ecd3e](https://github.com/Casperjuel/aula-mcp/commit/90ecd3e31a3e87779b0023e772869a3648d096a8))
* **mcp-server:** opt-in AULA_MCP_TRACE_FILE wire trace ([#169](https://github.com/Casperjuel/aula-mcp/issues/169)) ([0e6c414](https://github.com/Casperjuel/aula-mcp/commit/0e6c414952ef298cab64baa87e5526823262a67a))
* **mcp-server:** renew access token in the background ([#146](https://github.com/Casperjuel/aula-mcp/issues/146)) ([b521a6f](https://github.com/Casperjuel/aula-mcp/commit/b521a6fad251fed6f18956ec0242fa5d28747028))
* **mcp-server:** structured read failures for message threads ([#149](https://github.com/Casperjuel/aula-mcp/issues/149)) ([b23935b](https://github.com/Casperjuel/aula-mcp/commit/b23935b4822f5305a50b48200de839439579ce28))


### Bug Fixes

* **aula-auth:** report Aula maintenance instead of "unexpected host" / "status 302" ([#154](https://github.com/Casperjuel/aula-mcp/issues/154)) ([27dbc00](https://github.com/Casperjuel/aula-mcp/commit/27dbc00df05d47ab15fc249865206dbd40779603)), closes [#139](https://github.com/Casperjuel/aula-mcp/issues/139)
* **aula-client:** set the profile context before messaging, posts and notifications GETs ([#135](https://github.com/Casperjuel/aula-mcp/issues/135)) ([a488bbc](https://github.com/Casperjuel/aula-mcp/commit/a488bbc00875a942cc48a3e856558d46523f12d8))
* **cli:** write login-log.jsonl with mode 0600 ([#137](https://github.com/Casperjuel/aula-mcp/issues/137)) ([3cb2a94](https://github.com/Casperjuel/aula-mcp/commit/3cb2a947990a440280d21c9e034d7bed3cd0f29b))
* **mcp-server:** apply the contacts page's consent rules to aula.contacts.list ([#170](https://github.com/Casperjuel/aula-mcp/issues/170)) ([356a57a](https://github.com/Casperjuel/aula-mcp/commit/356a57a3d68c391614f9fbabef64ede3ca388844))
* **mcp-server:** rebuild widget manager and guardian cache after token refresh ([#168](https://github.com/Casperjuel/aula-mcp/issues/168)) ([f6ccf43](https://github.com/Casperjuel/aula-mcp/commit/f6ccf43ac98879583f78513de7b41651b7c88db6)), closes [#164](https://github.com/Casperjuel/aula-mcp/issues/164)
* **mcp-server:** share one AulaContext across MCP sessions ([#136](https://github.com/Casperjuel/aula-mcp/issues/136)) ([7c45e00](https://github.com/Casperjuel/aula-mcp/commit/7c45e00bc29e951b6c5fd3c3dac320a9611ac191))

## [1.6.2](https://github.com/Casperjuel/aula-mcp/compare/v1.6.1...v1.6.2) (2026-10-18)


### Bug Fixes

* **aula-auth:** copy Uint8Array request bodies onto ArrayBuffer ([#124](https://github.com/Casperjuel/aula-mcp/issues/124)) ([36ac2f1](https://github.com/Casperjuel/aula-mcp/commit/36ac2f14786258ac9112864b9b960c19bc040fde))
* **ha-addon:** mount HA config at /config so the token store is found ([#123](https://github.com/Casperjuel/aula-mcp/issues/123)) ([67b9640](https://github.com/Casperjuel/aula-mcp/commit/67b9640ce688da74256232b3a0303d29de3283a1))

## [1.6.1](https://github.com/Casperjuel/aula-mcp/compare/v1.6.0...v1.6.1) (2026-10-05)


### Bug Fixes

* **aula-client:** retry a mid-session 410 with the original request, start at v24 ([#122](https://github.com/Casperjuel/aula-mcp/issues/122)) ([ea3b36f](https://github.com/Casperjuel/aula-mcp/commit/ea3b36f2e7dd98cac6a79afbc3308799bdb41bdc))
* **easyiq:** don't show a sibling's SkolePortal week plan under the wrong child ([#121](https://github.com/Casperjuel/aula-mcp/issues/121)) ([7973ac0](https://github.com/Casperjuel/aula-mcp/commit/7973ac010f3dcca539091c4a81a8f951500d4ddd))
* **mitid:** send the combination ID MitID offered, not always S3 ([#119](https://github.com/Casperjuel/aula-mcp/issues/119)) ([b857b2d](https://github.com/Casperjuel/aula-mcp/commit/b857b2d36db6d1a85d96505465c14caebd7849ac))

## [1.6.0](https://github.com/Casperjuel/aula-mcp/compare/v1.5.1...v1.6.0) (2026-10-05)


### Features

* **minuddannelse:** include the teacher's description on opgaver ([#110](https://github.com/Casperjuel/aula-mcp/issues/110)) ([0de0dab](https://github.com/Casperjuel/aula-mcp/commit/0de0dab844932b5afa5551aaaf5c7647c449c7fd))
* **minuddannelse:** keep the class name on ugebrev items ([#100](https://github.com/Casperjuel/aula-mcp/issues/100)) ([f136000](https://github.com/Casperjuel/aula-mcp/commit/f1360000eaccf7cae528bed1cab6b0d0b2a32cfc))


### Bug Fixes

* **aula-auth:** decode the hex `security` prints for non-ASCII Keychain records ([#112](https://github.com/Casperjuel/aula-mcp/issues/112)) ([bc5b5c1](https://github.com/Casperjuel/aula-mcp/commit/bc5b5c169ea77eadba025d9c8cd51f5e95120ee6)), closes [#106](https://github.com/Casperjuel/aula-mcp/issues/106)
* **auth:** follow the broker redirect chain through first-broker-login ([#108](https://github.com/Casperjuel/aula-mcp/issues/108)) ([7af5476](https://github.com/Casperjuel/aula-mcp/commit/7af54766765694be13253ed45a534014d4e8b876))
* **ci:** drop separate-pull-requests so single-package release PRs can be tagged ([#116](https://github.com/Casperjuel/aula-mcp/issues/116)) ([27c3f66](https://github.com/Casperjuel/aula-mcp/commit/27c3f66a882a6dd2ba353fbefa77c166cbd5941f))
* **messages:** download image attachments from media.file ([#111](https://github.com/Casperjuel/aula-mcp/issues/111)) ([fc9a7b4](https://github.com/Casperjuel/aula-mcp/commit/fc9a7b4b0cb5fbd17284d246bf417dbb69b7dc31))

## [1.5.1](https://github.com/Casperjuel/aula-mcp/compare/v1.5.0...v1.5.1) (2026-09-01)


### Bug Fixes

* **ci:** release one version, and report it in the MCP handshake ([#94](https://github.com/Casperjuel/aula-mcp/issues/94)) ([71a124a](https://github.com/Casperjuel/aula-mcp/commit/71a124a79319fd3fd51c3a54f59d64b3a7f04843))

## [1.5.0](https://github.com/Casperjuel/aula-mcp/compare/v1.4.0...v1.5.0) (2026-08-31)


### Features

* **cli:** add `aula notifications list-ids` for no-LLM Overblik pre-check ([#78](https://github.com/Casperjuel/aula-mcp/issues/78)) ([5fbfbc7](https://github.com/Casperjuel/aula-mcp/commit/5fbfbc7b31244a5c6c445fe71bfc6df714bd007d))
* **mcp:** add aula.messages.mark_read and surface thread pagination ([#81](https://github.com/Casperjuel/aula-mcp/issues/81)) ([c2e5ee5](https://github.com/Casperjuel/aula-mcp/commit/c2e5ee583d912cafa55b1f4da9958e15702f3b13))
* **mcp:** family-wide posts feed, attachment download and PDF text extraction ([#39](https://github.com/Casperjuel/aula-mcp/issues/39)) ([1013d27](https://github.com/Casperjuel/aula-mcp/commit/1013d273db6465d55d2701655ec301427cb780bf)), closes [#75](https://github.com/Casperjuel/aula-mcp/issues/75)


### Bug Fixes

* **auth:** name STIL's bot-defense block instead of "unexpected host" ([#88](https://github.com/Casperjuel/aula-mcp/issues/88)) ([835960b](https://github.com/Casperjuel/aula-mcp/commit/835960b4cfb372e7836719b52dc89b8ca1f25ae2)), closes [#83](https://github.com/Casperjuel/aula-mcp/issues/83)
* **auth:** redact access_token and OAuth codes from logs and errors ([#90](https://github.com/Casperjuel/aula-mcp/issues/90)) ([93bcd16](https://github.com/Casperjuel/aula-mcp/commit/93bcd161a62e6f146863adcf708cb972dcee430a)), closes [#86](https://github.com/Casperjuel/aula-mcp/issues/86)
* **client:** establish profile context before the first POST ([#80](https://github.com/Casperjuel/aula-mcp/issues/80)) ([24f9dec](https://github.com/Casperjuel/aula-mcp/commit/24f9dec36fb92523c6cb2026ea8b564bbf14c4f0))
* **cli:** keep JSON-only command output parseable on failure ([#85](https://github.com/Casperjuel/aula-mcp/issues/85)) ([e1dca9b](https://github.com/Casperjuel/aula-mcp/commit/e1dca9b04315f73eae5dfcc10083b6bebce4f9c1))
* **cli:** tell the user to open the MitID app while waiting ([#67](https://github.com/Casperjuel/aula-mcp/issues/67)) ([5a22968](https://github.com/Casperjuel/aula-mcp/commit/5a22968e7864f7d4dcd499a74701059d9ec14acf))
* correct AulaProfile field names, and probe a widget the profile has ([#68](https://github.com/Casperjuel/aula-mcp/issues/68)) ([d7a006b](https://github.com/Casperjuel/aula-mcp/commit/d7a006be333af2255be78c7aab2f88cd599e05ea))
* **mcp-server:** stop mangling Danish letters in attachment filenames ([#91](https://github.com/Casperjuel/aula-mcp/issues/91)) ([f359252](https://github.com/Casperjuel/aula-mcp/commit/f359252d82916e12a725e93ad47b4bfbf44d0349))
* **mcp-server:** support multiple streamable HTTP MCP sessions ([#79](https://github.com/Casperjuel/aula-mcp/issues/79)) ([32a40bd](https://github.com/Casperjuel/aula-mcp/commit/32a40bd75f982f4ec981ce96a19fce080a2c8f54))
* **mcp-server:** use institution profile IDs for calendar events ([#82](https://github.com/Casperjuel/aula-mcp/issues/82)) ([21a23fd](https://github.com/Casperjuel/aula-mcp/commit/21a23fd1548a464c79cbb4806ccc8a0ee1d9be20))
* **minuddannelse:** key childFilter on unilogin userIds, not numeric profile ids ([#87](https://github.com/Casperjuel/aula-mcp/issues/87)) ([6a9f91a](https://github.com/Casperjuel/aula-mcp/commit/6a9f91a516dc0340c671c3f63ac36f84db0e8fd7)), closes [#74](https://github.com/Casperjuel/aula-mcp/issues/74)

## [1.4.0](https://github.com/Casperjuel/aula-mcp/compare/v1.3.0...v1.4.0) (2026-08-14)


### Features

* **presence:** report a child sick, or take it back ([#59](https://github.com/Casperjuel/aula-mcp/issues/59)) ([f7e5ebf](https://github.com/Casperjuel/aula-mcp/commit/f7e5ebf267d08926c9860e5f085d3f20bf67848d))


### Bug Fixes

* **mcp-server:** set idleTimeout on the setup UI server ([#61](https://github.com/Casperjuel/aula-mcp/issues/61)) ([8be78ac](https://github.com/Casperjuel/aula-mcp/commit/8be78aca80e30e9a842eca326f918caf9a7dc8be))
* pnpm login/logout/doctor/whoami collide with pnpm builtins ([#63](https://github.com/Casperjuel/aula-mcp/issues/63)) ([a0dd3aa](https://github.com/Casperjuel/aula-mcp/commit/a0dd3aa5e8813dbae3199a6f5037b7e956c0f31a))

## [1.3.0](https://github.com/Casperjuel/aula-mcp/compare/v1.2.0...v1.3.0) (2026-06-09)


### Features

* **cli:** add `aula ugeplan fetch` for no-LLM week-plan pre-check ([#40](https://github.com/Casperjuel/aula-mcp/issues/40)) ([0a2ba72](https://github.com/Casperjuel/aula-mcp/commit/0a2ba721f96980db0110faedcc9af3e8589af728))


### Bug Fixes

* **auth,meebook:** support MitID hardware kodeviser + fix dup identities & Meebook unilogin ([#42](https://github.com/Casperjuel/aula-mcp/issues/42)) ([1c37582](https://github.com/Casperjuel/aula-mcp/commit/1c3758220839dee0a9da259c115859d0b1e2a52f))

## [1.2.0](https://github.com/Casperjuel/aula-mcp/compare/v1.1.0...v1.2.0) (2026-05-22)


### Features

* **presence:** komme/gå template read + write tools ([#31](https://github.com/Casperjuel/aula-mcp/issues/31)) ([3a7c3da](https://github.com/Casperjuel/aula-mcp/commit/3a7c3da531d29aa55d62d6919088da848bdf7da7))

## [1.1.0](https://github.com/Casperjuel/aula-mcp/compare/v1.0.1...v1.1.0) (2026-05-13)


### Features

* **ha-addon:** Home Assistant add-on packaging ([#19](https://github.com/Casperjuel/aula-mcp/issues/19)) ([2da9135](https://github.com/Casperjuel/aula-mcp/commit/2da91359b55f50584ceba35e8d5d9b12cd84c21f))
* **ha-addon:** in-addon MitID login UI via HA Ingress ([#20](https://github.com/Casperjuel/aula-mcp/issues/20)) ([3899ab5](https://github.com/Casperjuel/aula-mcp/commit/3899ab561a50a0833a3085c2d073561f3c3702d8))
* **mcp-server:** add legacy SSE transport for Home Assistant compatibility ([#18](https://github.com/Casperjuel/aula-mcp/issues/18)) ([e6af96d](https://github.com/Casperjuel/aula-mcp/commit/e6af96d181a73c4537bbd0c19b9842bacd3a4f1b))


### Bug Fixes

* **mcp-server:** cap + idle-evict SSE sessions, validate inbound JSON-RPC ([#21](https://github.com/Casperjuel/aula-mcp/issues/21)) ([6f7f003](https://github.com/Casperjuel/aula-mcp/commit/6f7f003041f7dbd3dbcf7c817d83ed653427584d))

## [1.0.1](https://github.com/Casperjuel/aula-mcp/compare/v1.0.0...v1.0.1) (2026-05-13)


### Bug Fixes

* **release:** wire PAT for release-please + workflow_dispatch on release ([#16](https://github.com/Casperjuel/aula-mcp/issues/16)) ([a3021a7](https://github.com/Casperjuel/aula-mcp/commit/a3021a79c05621f96482f9a24025bee33d06322b))

## 1.0.0 (2026-05-13)


### Features

* **aula-auth:** foundation utilities (HTTP, crypto, cookies, HTML, PKCE) ([b2678e1](https://github.com/Casperjuel/aula-mcp/commit/b2678e14d38c82cf557139d0ceeb06a8c8750b73))
* **aula-auth:** port CustomSRP-6a (3072-bit) with golden vectors ([08d3d67](https://github.com/Casperjuel/aula-mcp/commit/08d3d67d2ab5f65f2b54ba502610931eaab0a473))
* **aula-auth:** port MitidClient (APP + CODE_TOKEN + PASSWORD) ([5ac5f15](https://github.com/Casperjuel/aula-mcp/commit/5ac5f159b8c420c5bd1ae0d086196a33944c1330))
* **aula-auth:** port OAuth + SAML/broker handoff + AulaLoginClient ([596daf4](https://github.com/Casperjuel/aula-mcp/commit/596daf4f09de23564ad3d8771aad95770186fe0b))
* **aula-auth:** token store + wire-trace debug tooling ([d7a7228](https://github.com/Casperjuel/aula-mcp/commit/d7a7228637919fc86c17c407e18c081176269b41))
* **aula-client:** API version probing + core endpoints + widget token manager ([d8c7c9f](https://github.com/Casperjuel/aula-mcp/commit/d8c7c9f76c2808daddfc4526973d72a11db8edd6))
* **aula-client:** integration plugins (EasyIQ, Meebook, Min Uddannelse, Systematic) ([26a6798](https://github.com/Casperjuel/aula-mcp/commit/26a6798a641fb15784bd29c385c6eab7f00d5594))
* **auth:** legacy MitID /prove + /verify fallback (J3) ([af05323](https://github.com/Casperjuel/aula-mcp/commit/af0532372cba69f7b7a27f4ec207cdc86f49cfbe))
* **ci:** automated semver via release-please ([dd38143](https://github.com/Casperjuel/aula-mcp/commit/dd381431d6ac27833bf978fad6ac5b0c1b03cb04))
* **cli:** aula doctor + transcript view/list/prune + --json + prompt timeout + locale cleanup ([25351c3](https://github.com/Casperjuel/aula-mcp/commit/25351c32671431136c40d9bffc423a32584b1518))
* **cli:** aula login / status / whoami / logout ([8b8c5c4](https://github.com/Casperjuel/aula-mcp/commit/8b8c5c4e5250413ec1c5568774d4c56d8f10f9f5))
* **cli:** aula tokens export/import for self-host migration ([03852f5](https://github.com/Casperjuel/aula-mcp/commit/03852f5de3ba83db36e80aaa8f920189e32f28df))
* **integrations:** add EasyIQ Lektier widget (0142) ([#8](https://github.com/Casperjuel/aula-mcp/issues/8)) ([106f4c8](https://github.com/Casperjuel/aula-mcp/commit/106f4c80da1eea050ce89f135876209481d0e366))
* **integrations:** EasyIQ SkolePortal (widget 0128, PR scaarup/aula[#352](https://github.com/Casperjuel/aula-mcp/issues/352)) ([e754f1b](https://github.com/Casperjuel/aula-mcp/commit/e754f1b954dd1e7c9aaec4c66cc4b38ce7795c21))
* macOS Keychain backend (Q4) + login activity log (F7) + nightly canary (W6) ([10d09d6](https://github.com/Casperjuel/aula-mcp/commit/10d09d624a6f0b9d1ba607486a95114245d918e7))
* **mcp-server:** Hono + Streamable HTTP + aula.discover ([2466d2f](https://github.com/Casperjuel/aula-mcp/commit/2466d2f71f2ee0c5d5992d8748d27dc3cc516918))
* **mcp:** widget detection, friendly calendar range, raw escape hatch, notifications + posts tools ([1ec1a5f](https://github.com/Casperjuel/aula-mcp/commit/1ec1a5f4aa3bddeec8187a054df7a7b56f62b2fd))
* **mitid:** typed CAP008 'parallel sessions' error + CLI hint + log footer ([61945aa](https://github.com/Casperjuel/aula-mcp/commit/61945aa948d67bf1078aa3c983719bd8e76c37bc))


### Bug Fixes

* **auth-correctness:** meta-refresh fallback, refresh race, fetch errors, cookie warnings, graceful shutdown, remote-bind guard ([e337e77](https://github.com/Casperjuel/aula-mcp/commit/e337e7744840a35df70563207b287ca06e0fed31))
* **canary:** treat 403 from Aula edge as filter, require 2 consecutive fails before paging ([#12](https://github.com/Casperjuel/aula-mcp/issues/12)) ([0c68ab8](https://github.com/Casperjuel/aula-mcp/commit/0c68ab883e777add4a99201ba6fe209d79463f7c))
* critical issues from gap review ([53a9ea4](https://github.com/Casperjuel/aula-mcp/commit/53a9ea4c86b8fb2c22b65614c5a71442ebc2e443))
* **login,mcp:** unblock end-to-end auth + ugeplan, sharpen MCP UX ([f711ca4](https://github.com/Casperjuel/aula-mcp/commit/f711ca4b48ff495459c15f8b2b8dda838880e01e))
* **mitid:** auto-fall-back from /complete to /prove+/verify on 404 ([82d715d](https://github.com/Casperjuel/aula-mcp/commit/82d715d56e4954ba4952fe454f74d780270abdbb))
* **mitid:** handle double-JSON-encoded /initialize response ([1ecd8ce](https://github.com/Casperjuel/aula-mcp/commit/1ecd8ce69d6b0c59df5c7e3c39924649ec0a26bf))
