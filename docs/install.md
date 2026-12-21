# Install

## Chrome

Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/nekcanfceghgbgnadefjelomdkgkgoml). Updates install on their own.

## Firefox

Firefox 140 or later, on desktop. Until the listing on addons.mozilla.org is public, the extension installs as a temporary add-on, which Firefox removes when it closes:

1. Download `free-download-finder-for-bandcamp-<version>-firefox.zip` from the [releases](https://github.com/alexandrebedel/free-download-finder-for-bandcamp/releases).
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick the zip.
3. Open a label page, like `https://<label>.bandcamp.com/music`.

If nothing shows up on Bandcamp, open `about:addons`, then the extension's **Permissions**, and allow access to `bandcamp.com`.

## From this repository

To try the code of this repository in Chrome, load it unpacked:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this repository's folder.
3. Open a label page, like `https://<label>.bandcamp.com/music`.

After a change, click the reload icon on the extension's card, then reload the Bandcamp tab.

In Firefox, run `npm run zip` and load `free-download-finder-for-bandcamp-firefox.zip` as a temporary add-on, as above.
