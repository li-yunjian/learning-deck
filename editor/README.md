# Learning Deck — v1.1 desktop editor (first implementation)

Copy this `editor/` directory into the existing repository root. It adds an independent local authoring interface; no v1.0 files are replaced. The current PWA still reads `deck.js` and its service worker intercepts navigations within its scope, so use a **separate localhost port** for the editor. Do not open the review page on that port. Do not publish private content.

```sh
cd /Users/thispc/Projects/learning-deck
python3 -m http.server 8081 --bind 127.0.0.1
```

Open http://localhost:8081/editor/ in a desktop browser. The first visit imports the trusted project `deck.js` as the initial library, if present. Later visits restore the editor's separate local browser draft. Create, rename and delete decks; add, edit and delete cards. Save is explicit; IDs are stable across edits. Import accepts schema-versioned JSON or a legacy JSON array (not JavaScript), validates it before changing anything, and asks before replacing the library. Export JSON is the full library backup. This export is the proposed handoff format for v1.2.

The optional **Export deck.js** action flattens all decks for legacy compatibility, preserving card IDs, category, question and answer; deck names/grouping are not represented by v1.0. It only downloads a file, never edits or publishes anything. If manually replacing the deployed file, the v1.0 content hash resets review progress; follow the existing README cache-version steps. For private learning data, do not commit exported files to the public repository. Browser storage is not a backup; retain JSON exports.

## Schema v1

```json
{"schemaVersion":1,"decks":[{"id":"deck-statistics","title":"Statistics","cards":[{"id":"card-clt","category":"Probability","question":"What is the CLT?","answer":"A statement about convergence in distribution."}]}]}
```

IDs must be unique within decks and globally among cards, and stay fixed during ordinary edits. Titles, questions and answers are required plain text. Category is optional. Empty decks and libraries are allowed. No review history is embedded in authoring data. v1.2 will define distribution, update validation, privacy and the consumer-side migration; v1.3 will refine persistent review state. No spaced repetition or automatic publishing is included.

## Tests

```sh
node --test editor/tests/model.test.cjs
node --check editor/editor.js
```

Manual acceptance: create two decks, add/edit/delete cards, verify IDs survive ordinary edits in exported JSON, reload to verify draft restoration, export/import the library, try malformed JSON and confirm unchanged data, verify the mobile review page still opens unchanged on its usual origin. Test the editor in the actual Mac browser before merging or deploying.

### Optional automated browser fixture checks

The Chromium fixture suite runs the checked-in HTML, CSS and JavaScript without
network navigation. It checks editor controls, downloads, import, and the v1.0
review interaction at a mobile viewport. Storage and UUID generation are mocked;
this is not a real-origin PWA or Safari test.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 editor/tests/browser_acceptance.py
```

If using an existing Chromium installation, set `CHROMIUM_PATH` to its executable.

## v1.1.1 improvements

The `?` beside Export deck.js explains legacy export. Select cards in the active deck using the checkboxes, then Delete selected and confirm; Clear or changing decks resets selection. No edits are uploaded automatically.

Write inline math as `\(...\)` or `$...$`, and display math as `\[...\]` or `$$...$$`. Prefer explicit backslash delimiters for text containing currency. The editor retains the source, shows a rendered preview, and exports unchanged LaTeX. Both the editor and mobile review use KaTeX's HTML+MathML output (local CSS and WOFF2 fonts; no CDN); invalid expressions fall back to literal text. The existing data schema and review state are unchanged.

The pinned, integrity-checked KaTeX 0.19.1 distribution and MIT license are committed under `vendor/`. To regenerate the dependency from npm if needed (requires Node/npm, tar, and network access), run `node scripts/vendor-katex.cjs`. For acceptance, run:

```sh
node --test editor/tests/model.test.cjs editor/tests/math.test.cjs
python3 editor/tests/browser_acceptance.py
python3 editor/tests/enhancements.py
```

The service worker precaches `vendor/katex.min.js`, its CSS and all bundled WOFF2 fonts, and the shared `math.js`; keep the vendor files present. Test actual Safari, then airplane-mode review of a previously loaded formula. The editor continues to run on a separate origin; do not publish personal JSON exports.


## v1.2 publishing

Use the same localhost origin as your existing editor draft, or export/import JSON first. Publish changes opens a local credential dialog and encrypts the entire library before writing only `library.sync.json` to GitHub. Read the [root sync instructions](../README.md#v12--encrypted-content-synchronization-release-candidate) for setup, security and limitations. The library passphrase is separate from the GitHub token; keep both in a password manager and never enter them into chat. No credentials are saved by the editor. The plaintext JSON export remains a local backup, not a publishing format.

Release acceptance: verify a first publish with test-only decks, connect the iPhone once, edit/add/delete/reorder cards and publish again, verify automatic refresh after Pages deploys, check retained progress and deck grouping, reopen offline, verify wrong passphrase and invalid/missing content preserve the previous library, and verify a failed publish does not overwrite the remote file. Test GitHub conflict handling with the included mocked tests rather than intentionally corrupting a personal library. Use a fresh test passphrase, not an actual personal secret.

### Accent rendering regression

Run `node --test editor/tests/math-rendering.test.cjs`. On iPhone, check `\overline{X}`, `\bar{X}`, `\hat{\theta}`, `\vec{x}`, `\overbrace{a+b}^{n}`, and `\sqrt{x}` in inline and display math, then repeat after reopening offline. KaTeX HTML is the visible presentation; MathML remains available to assistive technology. The Node test verifies generated markup and the offline asset inventory, not actual Safari layout.


## v1.2.1 — Permanent desktop editor and cloud restore

**Everyday authoring address: http://localhost:8083/editor/**. Use the same browser/profile and exact hostname and port. The hosted GitHub Pages editor remains a separate browser draft; it cannot publish or accept cloud credentials. Export JSON from any older editor before switching.

### First use after release

1. If the previous editor (including the temporary v1.2 worktree) is running on port 8083, export a JSON backup and stop that server with Control+C. Never delete the previous draft or worktree before backing up. Drafts belong to the browser origin, not the Git checkout.
2. In the main local checkout, check `git status`. If clean, use `git switch main` and `git pull --ff-only` after the release PR merges. If not clean, preserve your work rather than resetting it.
3. On macOS, double-click **Launch Learning Deck.command** in the checkout. Alternatively, run `python3 scripts/launch_editor.py` from the repository. Requires Python 3. The launcher binds only 127.0.0.1:8083, serves only editor assets, opens the browser, and stops when you press Control+C. If the port is busy, stop the old server yourself; the launcher never kills it.
4. Click **Retrieve cloud library**, enter the existing library passphrase (no GitHub token required), and confirm replacing the local draft only after exporting any unpublished changes you want to keep. The editor reads the latest committed encrypted file through the GitHub Contents API, independently of Pages propagation.
5. Add/edit/delete cards; then Publish changes using the existing token and passphrase. Open the iPhone app after Pages deployment.

### Revision safety

The editor stores the last verified cloud SHA and encrypted revision together with the browser draft. The revision panel displays the verified local base and whether it has unpublished changes. Check cloud compares the current Git blob SHA without a passphrase. If the cloud differs, its revision number is not known until decryption; click Retrieve cloud library to view it. A failed check is not evidence of being up to date.

A publish always checks the current remote SHA again, decrypts and validates the latest content, and sends the matching SHA with the GitHub write. A stale base or changed unverified draft is blocked; a verified identical library can adopt the current revision without a write. A known base cannot recreate a missing cloud file. First publication is allowed only when the remote is absent and no base is known. Conflicts or uncertain outcomes require checking the cloud before retrying. Local storage changes from another tab block publication until reloaded. No automatic conflict merge or force-publish button is provided.

To recover unpublished changes, export them first, restore the newest cloud revision, and manually reconcile. Importing JSON into a verified draft is an explicit full replacement of the local library based on that revision; the confirmation warns that publishing it would replace the full cloud library. Compare carefully before using this option. If the cloud changes again, publishing remains blocked. JSON exports contain only the content schema, not revision metadata or credentials.

The app does not persist the token or passphrase. The editor draft remains plaintext in the local browser, as in prior releases; use a trusted computer. There are no changes to the iPhone review code, published encrypted file, or worker cache in v1.2.1.

### Acceptance

Run `node --test editor/tests/model.test.cjs editor/tests/math.test.cjs editor/tests/sync.test.cjs editor/tests/math-rendering.test.cjs` and the existing Python browser regression suites. Test the launcher, retrieve a real cloud library with your passphrase, cancel a replacement, verify the draft remains intact after an incorrect passphrase, edit and publish a test card, and verify the revision updates and the iPhone receives the new content. Test conflicting/stale drafts with mocked API tests or disposable data, not by overwriting your real library. Do not share credentials in chat.
