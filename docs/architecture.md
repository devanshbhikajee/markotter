# Architecture

## How it works

WXT builds a Manifest V3 extension with a service worker, React popup, and SEO side panel. Five tools run locally. No content script is registered for automatic page access.

- `src/lib/utm.ts`, `qr.ts`, `storage.ts`: campaign URLs, QR encoding/export, validated session drafts and explicit presets.
- `src/lib/colors.ts`: HEX/RGB/HSL conversion and bounded history validation. `ColorTool` calls the native EyeDropper directly inside the initiating click. Failed automatic clipboard writes retain the result and expose individual format-copy buttons.
- `src/lib/font-inspector.ts`: self-contained, serialized isolated-world inspector. Hover or page focus updates a shadow-root overlay; click pins, controls copy/reselect/close. Cleanup removes listeners, animation frames, timers, and node references on Escape, close, visibility change, pagehide, timeout, invalidation, detachment, repeated activation, or a new inspection mode. Main document and open author shadow roots are supported; frames and closed roots are excluded.
- `src/lib/seo.ts`: bounded light-DOM snapshot and document-bound heading actions. No network enrichment or numerical SEO score. A token and original URL bind actions to the snapshot; Chrome document IDs prevent navigation into replacement documents.
- `src/ui/SeoPanel.tsx`: one explicitly bound tab. Refresh requires that tab to be active and authorized. Tab activation, URL/loading changes, closure, invalidate the old result; panel visibility alone does not. Switching away disables heading navigation until returning to the bound tab. Generation counters discard late async responses. Snapshots exist only in panel memory and may be copied explicitly.
- `src/ui/App.tsx`: compact launcher/forms. Prepares a tab-specific side-panel path on popup opening so the SEO click calls `sidePanel.open` directly within the user gesture. The Font launch closes the popup after successful installation.
- `entrypoints/background.ts`: restricts local/session storage to trusted contexts; no privileged message dispatcher or worker-global feature state.

Script functions are bundled and injected with `chrome.scripting.executeScript` into the isolated world, only under temporary activeTab authorization. No main-world bridge, runtime message protocol, persistent host access, or web-accessible assets. Page-origin data is rendered as text.

## Storage and lifecycle

Full UTM/QR drafts and recent campaign field suggestions use validated eight-hour session envelopes. Chrome clears them on restart/reload. Presets, appearance, and the last twelve picked colors persist locally. Color history contains no page URLs. No SEO or font snapshots are persisted. Clear saved data clears both storage areas.

Default UTM/QR forms fit a 360 × 600 native popup; optional editors and exceptional warnings can scroll. Main actions remain outside the scrolling form. Escape returns to the launcher and restores tool focus. Page inspection has its own Escape cleanup.

## Tests

Automated tests cover DOM extraction, true isolated script injection on a synthetic authorized origin, computed styles, overlay cleanup, document identity, tab/navigation invalidation, and the campaign workflows. The integration tests grant their synthetic origin in a disposable copy of the package; the distributed manifest is independently verified to contain no host permissions.
