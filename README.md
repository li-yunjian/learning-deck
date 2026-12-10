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

Use [the editor instructions](editor/README.md) to author decks locally on your computer. The reviewer supports inline and display LaTeX through a pinned, locally bundled KaTeX renderer using native MathML, with plain-text fallback. The PWA remains a static site: no server-side runtime, account or CDN is needed. When deploying, include `math.js` and `vendor/katex.min.js` and let the updated service worker activate. Do not commit personal JSON or deck exports to this public repository.
