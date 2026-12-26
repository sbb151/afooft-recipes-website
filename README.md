# AFOOFT Recipes

A cooking-friendly website for the AFOOFT recipe collection. It works on a phone or laptop,
can be added to a phone's home screen, keeps recipes you've opened available offline, and can
keep the screen awake while you cook.

## How the site is built

1. The recipe files live in Dropbox (`/AFOOFT Recipes`). Their text and one photo per file were
   extracted on a Mac into the private repo `sbb151/afooft-recipes-source`
   (`manifest.json`, `text/`, `images/`).
2. `python3 tools/build.py <path to afooft-recipes-source> .` parses each file into title,
   ingredients, directions and notes, assigns categories, drops duplicate recipes (keeping the most
   complete copy), and writes `data/`, `img/` and `data/duplicates.json` (what was left out and why).
3. The site itself is static: `index.html`, `app.js`, `shopping.js`, `sync.js`, `groceries.js`,
   `groceries-data.js`, `style.css`, `sw.js`. GitHub Pages serves it
   from the `main` branch.

## Adding, editing and deleting on the site

The ＋ button adds a recipe, and ✎ and 🗑 on a recipe edit or delete it. Saves go to `data/edits.json`
(and photos to `img/u/`) through the GitHub API, using a fine-grained GitHub key entered once per device
under "Editing settings". The key never leaves that device except to talk to GitHub. Deleting never touches
Dropbox, and `build.py` keeps deleted files out of later rebuilds.

## Shopping list

"Add to shopping list" on a recipe puts its ingredients on the list (🛒), at the scale showing on the recipe.
The list combines the same ingredient across recipes, groups items by store aisle, and suggests the smallest
usual US package that covers the total. Salt, oil, spices and other staples wait under "Check your pantry".

- `shopping.js` is the screen. The list is kept on the device (localStorage), so it works offline. "Send list"
  makes a link that opens a copy of the list, for someone without a GitHub key.
- `sync.js` keeps the list the same on every device that has a GitHub key saved under "Editing settings". It saves one
  file, `list.json`, to the `shopping-list` branch, which it creates the first time. This repository is public, so the
  file is encrypted on the device first. Devices with the same key join by themselves; a device with a different key
  opens the sync link once (tap "Devices" on the list). Deleting the branch deletes the synced copy, and the next
  device to open the site makes a new one. Don't merge that branch.
- `groceries.js` reads ingredient lines and combines them; `groceries-data.js` is the table of ingredients with
  their aisles, conversions and package sizes. To fix a size or teach it an ingredient, edit that table.
- `node tools/test_groceries.js` checks the reading, combining and package choices, including every recipe in `data/r`,
  and `node tools/test_sync.js` checks how changes from two devices merge.

It reads the recipe data as it is, so the Dropbox check and `build.py` need no changes.

## Daily Dropbox check

`tools/mac/install.sh` (run once on the Mac that syncs Dropbox) sets up a launchd job that runs
`tools/mac/afooft_sync.py` every day at 7:00: it reads new or changed files in `AFOOFT Recipes`,
updates the source repo, rebuilds the site and pushes it. Log: `~/afooft-sync/sync.log`.
`bash install.sh remove` turns it off.
