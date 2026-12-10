# Learning Deck

A minimal, installable flashcard Progressive Web App (PWA) designed for iPhone. No frameworks, accounts, build step, analytics or external services. The six example cards cover statistics and machine learning.

## Run locally

Open a terminal in the project folder and run:

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000 in your desktop browser. Localhost is a secure context for service workers. Opening index.html as a file may show the interface, but it does not test installation or offline caching.

## Deploy on GitHub Pages

1. Create a new repository, e.g. `learning-deck` (do not use an unrelated repository). GitHub Pages is available with a public repository on GitHub Free; other plans may allow private repositories. The published website and embedded question data should be treated as public. Do not put private or sensitive notes into a public deployment.
2. Upload the contents of this directory, including the `icons` folder and `.nojekyll` file, to the root of the `main` branch. `index.html` should be directly at the root.
3. Go to repository Settings → Pages. Under Build and deployment, select Deploy from a branch, then `main` and `/(root)`, and save.
4. Open the HTTPS address displayed in Pages. It typically looks like `https://YOUR-USERNAME.github.io/learning-deck/`. Make sure HTTPS is enabled. The site must be served over HTTPS for service-worker installation on iPhone.

GitHub Pages documentation: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Install on iPhone

1. Open the deployed HTTPS URL in Safari.
2. Tap Share (or More, depending on your iOS version) → Add to Home Screen.
3. If offered, turn on Open as Web App, then tap Add.
4. Launch Learning Deck from the Home Screen while connected to the internet so its own app cache can initialize. Then enable Airplane Mode and launch it again to confirm offline behavior.

Apple documentation: https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios

## Use the deck

Tap Reveal answer, then Next card (Finish review for the final card). The progress bar measures cards completed, not answers revealed. Restart deck resets progress at the completion screen. Desktop keyboard shortcuts: Space or Enter. Progress, including the revealed state, is stored locally in the current browser/app context. Browser or iOS storage clearing/eviction can remove it; it does not sync across devices.

## Edit questions

Edit `deck.js`. Each entry is a plain JavaScript object:

```js
{ id: 'unique-card-id', category: 'Statistics', question: 'What is a p-value?', answer: 'Under the null hypothesis, it is the probability of obtaining a test statistic at least as extreme as the observed one, as defined by the test.' }
```

Add, remove or reorder objects inside the array. Escape quotation marks as needed and use `\n` for line breaks. Changes to deck content reset saved progress to the first card by design. Questions are plain text; there is no general Markdown rendering; v1.1.1 adds math rendering and a separate desktop editor (see below).

Whenever publishing any changed app files (including deck.js), increment the cache version in `sw.js`, e.g. `learning-deck-v1-` to `learning-deck-v2-`. A newly installed worker activates once older app instances close; close the Home Screen app and other browser tabs of the same site, then reopen. The first visit after redeployment may still show the old version until the service worker updates and activates. No backend or API is required.

## Files

- `index.html` — accessible semantic interface
- `styles.css` — responsive card UI, light/dark themes, safe-area padding
- `app.js` — review state, keyboard support, local persistence, worker registration
- `deck.js` — editable flashcard content
- `manifest.webmanifest` — Home Screen metadata and icons
- `sw.js` — versioned offline app shell
- `icons/` — app icons

## Validation and limitations

JavaScript syntax and manifest validation passed. Node-based tests exercised review state, progress persistence, completion/restart, and keyboard handlers. Simulated worker tests checked all precache assets and offline responses. Actual browser testing was blocked by the environment's browser policy; real iPhone Safari installation, layout and offline operation remain to be verified after deployment. The original version was subsequently deployed and confirmed working by the user. Review remains sequential, not spaced repetition; cloud sync is not implemented.

## Desktop editor and mathematics (v1.1.1)

Use [the editor instructions](editor/README.md) to author decks locally on your computer. The reviewer supports inline and display LaTeX through a pinned, locally bundled KaTeX renderer using KaTeX HTML/CSS for visual layout and MathML for accessibility, with plain-text fallback. The PWA remains a static site: no server-side runtime, account or CDN is needed. When deploying, include `math.js`, `vendor/katex.min.js`, `vendor/katex.min.css`, and `vendor/fonts/` and let the updated service worker activate. Do not commit personal JSON or deck exports to this public repository.


## v1.2 — encrypted content synchronization (release candidate)

The desktop editor publishes a versioned multi-deck library to `library.sync.json` on the existing GitHub Pages site. **The sync file is public ciphertext, not a private GitHub file.** It is encrypted locally using Web Crypto (AES-256-GCM, random 96-bit IV per publish; PBKDF2-SHA256, 600,000 iterations, random 128-bit salt per library). Choose a strong unique passphrase, preferably six randomly selected words. Losing it means losing access to the encrypted file; maintain a trusted local backup. Existing plaintext `deck.js` and past Git history remain public. Publishing ciphertext does not retroactively protect those files. Anyone with the ciphertext can attempt offline password guessing. The file's size and commit timing are public. Anyone with access to the unlocked device, or malicious code running on the app origin, can access the unlocked library.

### Desktop publishing (one-time setup)

1. Merge and deploy the v1.2 release after acceptance. Update your local Git checkout without discarding local changes. Start the desktop editor from the same local origin you previously used, e.g. `python3 -m http.server 8081 --bind 127.0.0.1`; open `http://localhost:8081/editor/`. If moving to another port, export/import a JSON backup first (browser drafts are origin-specific).
2. Create a fine-grained personal access token in GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens. Restrict it to your learning-deck repository and grant Contents read/write, with a short expiration. Repository rules must allow content commits to the Pages source branch. The editor accepts credentials only on localhost and targets the fixed repository and main branch; do not enter credentials in chat, a hosted editor or an untrusted checkout.
3. Click Publish changes, enter the token and the same library passphrase twice, and choose Encrypt & publish. The entire validated desktop library is encrypted before upload. Only the encrypted file is written; existing deck.js, service worker and app code remain unchanged. A GitHub SHA guard rejects concurrent conflicting edits. The same passphrase is required for subsequent publications. Credentials are not persisted by app code. Keep your token and passphrase in a password manager; revoke the token if compromised.
4. Check the GitHub Pages deployment after each publication. A successful commit does not guarantee immediate Pages delivery.

### Connect the iPhone

1. Open the deployed v1.2 app online, after the updated app service worker activates. Open Decks & sync, enter the same library passphrase, then Connect library.
2. The app stores a nonextractable CryptoKey and encrypted library in IndexedDB on that device for automatic refresh and offline access. It does not store the passphrase. This is a trusted-device convenience, not protection from other people using an unlocked device. Use Forget synced library to remove the remembered key and ciphertext on this device; it does not delete GitHub history, desktop drafts, or the local review progress metadata. No GitHub token is needed on the phone.
3. Select a deck in the collapsed library menu. The app checks for newer revisions on open, when visible again (throttled), when returning online, or when explicitly checking for updates. Invalid, missing, older or undecryptable responses do not replace the last valid library. GitHub Pages propagation may delay refresh. No cache bump is needed for routine encrypted library updates; app releases still need a new cache version.
4. Verify the selected deck and review progress, then reopen in Airplane Mode. Browser or iOS data clearing can remove the local library/key and progress; reconnect using the passphrase when online.

Review state is local per device. The v1.1.1 index-based state is migrated only if its old deck hash matches the existing legacy deck. The new state uses stable card IDs across deck updates; completion survives edits to existing IDs, but a changed current question/answer resets its reveal state. Deleted cards are excluded, new cards remain available, and restarting one deck does not reset another. Content synchronization is not cross-device review-history synchronization. A deliberately regenerated card ID is treated as a new card.

### Limits and testing

The serialized encrypted payload is limited to 600,000 UTF-8 bytes (roughly 600 KB), to stay within GitHub Contents API response constraints. The design is single-author; publishing replaces the full library, not a multi-author merge. A forgotten passphrase is not recoverable by the app, and key rotation is not built into this release. A deliberately deleted/recreated encrypted file requires forgetting and reconnecting on the phone; never delete the file without a verified local backup. Do not commit a plaintext exported JSON or legacy deck containing private study material.

Run `node --test editor/tests/model.test.cjs editor/tests/math.test.cjs editor/tests/sync.test.cjs`. The publisher unit tests mock GitHub, not a live deployment. Before release, exercise the actual desktop editor, GitHub token permissions/Pages propagation and iPhone online/offline sync with disposable test cards. See editor/README.md.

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
