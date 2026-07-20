---
name: store-listing
description: Generate the Chrome Web Store listing copy for this extension — the short Summary (max 132 chars) and the long Description — in English, from the extension's current state, then show it for review. Store publishing itself stays manual in the developer dashboard.
user-invocable: true
context: fork
allowed-tools: Read, Write, Bash(grep *)
argument-hint: "[version]"
---

Manifest version: !`grep -n '"version"' manifest.json`

Store item: **Easy Tab Switcher** — https://chromewebstore.google.com/detail/easy-tab-switcher/ajjpplcmekdkhbcimifjebnedjlgfkcm

This skill produces the two text fields of the store listing, ready to paste into
the Chrome Web Store Developer Dashboard:

- **Summary** (a.k.a. short description) — **max 132 characters, single line**.
- **Description** — the long product description, **max 16,000 characters**.

It does **not** publish anything: uploading a new version and pasting the copy is
done by hand in the dashboard (it needs a signed-in Google account and cannot be
automated from here). The skill's job ends at showing and saving the text.

## Version

Arguments: $ARGUMENTS

Read that line as an optional version. It only names the output file — the copy
itself is evergreen. When empty, use the `"version"` from `manifest.json` above
(strip nothing; write it as `1.0.4`). Parse the argument yourself: positional
placeholders never reach this skill.

## Plain text, not Markdown

The Chrome Web Store renders the Description as **plain text** — Markdown is not
interpreted. So the Description body must never use `#`, `*`, `_`, backticks, or
`[](…)` links. Structure it with:

- blank lines between paragraphs,
- section headers as an emoji + UPPER CASE label on their own line (e.g.
  `⌨️ KEYBOARD SHORTCUTS`), matching the existing store listing,
- `•` for bullets,
- raw URLs, never Markdown links.

Emoji are fine and expected here — the current listing uses them for the title
line and every section header, and the bold-math unicode for the shortcut keys
(`𝐂𝐭𝐫𝐥 + .`). Keep that house style; the template carries it.

The Summary is one plain line with no line breaks and no formatting.

The `##` headers in the template and the saved file are only there to separate the
two fields — they are file scaffolding, not part of the text to paste. What gets
pasted is the body under each header.

## Step 1 — Gather the real features

Describe only what the extension actually does. Do not invent features. Read the
current source and pull the facts from it:

- `manifest.json` — product name, `description`, the `commands` (keyboard
  shortcuts and their default keys, including the `mac` variant), and
  `permissions` (drives the Privacy section — this extension uses only `storage`).
- `popup.html` — the user-facing settings: the history-length range (its `min`/
  `max`/default) and the cross-window toggle with its hint text.
- `background.js` — behavior worth mentioning to a user: app/PWA/pop-up windows
  are ignored, closed tabs are purged from the history. Skip internal mechanics.
- `storage.js` — history and settings persist in `chrome.storage.local`, so the
  tab history survives browser restarts. That claim is safe to make.

Close the Description with the standard footer the template carries — the Ko-fi
and GitHub links. Keep those URLs unless the user changes them.

If a shortcut, range, or toggle in the code disagrees with the numbers below,
trust the code — it is the current state.

## Step 2 — Write the copy

Write everything in **English**, whatever language the conversation is in — the
store listing is English. Keep talking to the user in Italian.

Read the template in template.md and follow its structure. Match the tone of the
manifest `description` ("Switch between recent tabs with keyboard shortcuts, like
browser history but for tabs!") — friendly, concrete, benefit-first.

The Summary must sell the extension in **≤ 132 characters**. Count the characters
and keep it under the limit; if it overflows, shorten it, do not ship it long.

Save the result to `StoreListing/STORE_LISTING_<version>.md`, where `<version>` is
the version from step's Version section (e.g. `StoreListing/STORE_LISTING_1.0.4.md`).
Writing the file creates the `StoreListing/` directory when missing. That folder
is gitignored, like `ReleaseNotes/`: the canonical copy lives on the store, not in
git, so treat the file as disposable (fair game for `git clean -xfd`) — publish it
to the store or copy the text out.

If that file already exists, do not overwrite it blindly. Read it, show the user
what is already there, and ask whether to replace it or write to a different name.
Their previous draft may hold edits worth keeping.

## Step 3 — Show it and stop

Print both fields in the reply, in full:

- The Summary, with its character count next to it (e.g. `Summary (128/132)`).
- The Description, as the plain text that will be pasted.

Then remind the user that this skill does not publish: they upload the new version
and paste these two fields in the Chrome Web Store Developer Dashboard themselves.
Point them at the item's dashboard (the store URL above is the public page).

If they ask for changes, revise and show again. There is no publish step to reach.
