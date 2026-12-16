# addons.mozilla.org listing

What to fill in on the [Developer Hub](https://addons.mozilla.org/developers/) to submit the extension as a listed add-on. Texts and screenshots shared with the Chrome Web Store are in the [Chrome listing](listing.md).

## Upload

| Step | Value |
| --- | --- |
| Distribution | **On this site** (listed) |
| File | `free-download-finder-for-bandcamp-<version>-firefox.zip` from the [latest release](https://github.com/alexandrebedel/free-download-finder-for-bandcamp/releases/latest), or `free-download-finder-for-bandcamp-firefox.zip` from `npm run zip` |
| Compatible applications | Firefox for desktop only (untick Android) |
| Source code | Answer **No**: the code isn't bundled, minified or generated |

The validation shows two warnings and no error. Both are expected:

- `strict_min_version` and Firefox for Android: the add-on is for desktop only.
- "Unsafe call to import": `js/content.js` imports the packaged `js/content/main.js`. The notes to reviewers explain it.

The add-on ID is `free-download-finder-for-bandcamp@alexandrebedel` (in `scripts/firefox.js`). Keep it: changing it makes a new add-on and stops updates for existing users.

## Describe add-on

| Field | Value |
| --- | --- |
| Name | `Free Download Finder for Bandcamp` (from the manifest) |
| Add-on URL | `free-download-finder-for-bandcamp` |
| Summary | From the manifest |
| Description | The Chrome listing's description |
| Category | Photos, Music & Videos |
| Support email | Optional, leave empty to keep the address private |
| Support website | `https://github.com/alexandrebedel/free-download-finder-for-bandcamp/issues` |
| License | ISC License (as in `package.json`) |
| Privacy policy | Tick it and paste [PRIVACY.md](../PRIVACY.md) |

**Notes to reviewers**

```
No build step: the package holds the repository's js/, css/ and icons/*.png as they are, unminified, with no third-party library. Only manifest.json differs from the repository's: scripts/firefox.js adds browser_specific_settings and the author, and declares js/bg.js as a background script instead of a service worker. `npm run zip` builds the package.

The dynamic import in js/content.js loads js/content/main.js from the package, through runtime.getURL, because content scripts can't be ES modules. No remote code is loaded.

Network: the extension only fetches album and track pages on *.bandcamp.com over https, without cookies, to read their public price. No analytics, no other host. Answers are kept for 24 hours in storage.local.

Testing: no account needed. Open the music page of a label or an artist on Bandcamp (an address like https://<label>.bandcamp.com/music). Covers are checked in the background: free releases get a green band, and a list of them shows above the grid.
```

## Images

After the submission, in **Edit Product Page**:

| Field | Value |
| --- | --- |
| Icon | From the manifest, or `icons/icon-128.png` |
| Screenshots, in this order | `1-free-list.png`, `2-bands-on-covers.png`, `3-free-only.png`, in `store/screenshots/` |

## New versions

Once the version's [GitHub release](https://github.com/alexandrebedel/free-download-finder-for-bandcamp/releases) is there, upload its Firefox zip from the add-on's page (**Upload New Version**). Listed users get the update automatically once it's approved.
