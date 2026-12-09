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
