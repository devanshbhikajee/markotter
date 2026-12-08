# Security, permissions, and data

This describes how Markotter works today. It is not a security certification.

## Distributed permissions

| Permission | Purpose                                                        |
| ---------- | -------------------------------------------------------------- |
| activeTab  | Temporary page access when the user invokes Markotter.         |
| storage    | Session drafts and explicit preferences/presets/color history. |
| scripting  | On-demand isolated Font/SEO inspection and cleanup.            |
| sidePanel  | Tab-specific SEO report.                                       |

No persistent host access, automatically registered content scripts, cookies, history, capture, debugger, clipboard reading, download-management access, or externally reachable messaging. Clipboard writes use explicit controls or a native color selection; failed automatic color copy exposes manual copy controls. Exports use local Blob links. The service worker restricts storage to trusted extension contexts and contains no message dispatcher.

The page functions are fixed bundled code, injected into the isolated world. Page data is returned through scripting results and rendered as text; there is no page-world bridge or arbitrary execute/fetch endpoint. SEO actions require the same active tab, Chrome document ID, snapshot token, original URL, and a connected heading node. Generations discard late responses, and tab/document/visibility changes invalidate results. The main page/light DOM is the explicit SEO scope; Font additionally supports open author shadow roots, with no frame or closed-root promise.

## Data inventory

| Data                                                         | Storage           | Lifetime                                                                                                                    |
| ------------------------------------------------------------ | ----------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Full UTM/QR drafts, recent copied campaign fields, last tool | storage.session   | Eight-hour envelopes; invalid/expired entries removed on read. Chrome clears session data on restart/reload/disable/update. |
| Explicit presets and appearance                              | storage.local     | Until reset or uninstall. Presets exclude destination URLs.                                                                 |
| Last twelve picked colors                                    | storage.local     | Until reset or uninstall; no page URLs attached.                                                                            |
| Font element/styles and SEO snapshot                         | Page/panel memory | Inspector cleanup or document/panel lifetime. No browsing log.                                                              |

No account, analytics, Chrome sync, page upload, or extension network requests. Explicit clipboard copies may include inspected page content. Storage is not a secrets vault; no encryption claim. Incognito is disabled in the manifest for this release.

## Input and execution defenses

- Local-only executable CSP with `connect-src 'none'`; no eval, remote scripts, untrusted innerHTML, or web-accessible resources. The package verifier checks these boundaries.
- Bounded UTM input with HTTP(S), credential/control rejection, exact unrelated-query preservation, and explicit consent before replacing campaign tags.
- QR UI accepts public-form HTTP(S) URLs only, rejects embedded credentials and inner whitespace/control characters, and renders fixed dark-on-white output. Encoding is bounded to 1,800 UTF-8 bytes. SVG output contains only matrix numbers and validated colors, never payload text.
- Stored values are validated and bounded. Color history is limited to twelve valid HEX values.
- SEO has bounded text and observation counts. Reports contain no automatically followed links or remote image previews. Native DOM selection can still require work proportional to the page size; a synthetic large-page browser test exercises the observation limits. This does not establish a bound on arbitrary hostile page DOMs.
- Font overlay uses a shadow root and constructable stylesheet; no modifications to page font styles. Cleanup covers repeated activation, close/Escape, navigation, hidden documents, detached nodes, extension invalidation, and a two-minute timeout. Shadow DOM limits style collisions; it is not a security boundary. The overlay ignores untrusted (script-generated) events, and Font/SEO only call cleanup hooks that are their own function properties, so page elements cannot clobber them.

## Supply chain

No new runtime dependency was added for inspection. Existing exact versions, lockfile, disabled dependency lifecycle scripts, and packaged license notices remain. The 10 November 2026 dependency audit and a 23 November OSV database check of all 274 locked packages reported zero known vulnerabilities across production and development dependencies; re-audit if dependencies change.

The isolated inspection integration tests use a disposable package copy with access only to `https://markotter.test/*`, a synthetic routed fixture. It is deleted after tests, never distributed. Production tests separately verify that the real manifest has no host permissions.
