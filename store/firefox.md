# addons.mozilla.org listing

What to fill in on the [Developer Hub](https://addons.mozilla.org/en-US/developers/) to submit the extension as a listed add-on. Texts and screenshots shared with the Chrome Web Store are in the [Chrome listing](listing.md).

This is for the first version, submitted by hand. The release workflow sends the next ones.

Use the Developer Hub in English (`/en-US/` in the address): the language it's in during the first submission becomes the listing's main language, and the texts are in English.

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
| License | MIT License (as in [LICENSE](../LICENSE) and `package.json`) |
| Privacy policy | Tick it and paste [PRIVACY.md](../PRIVACY.md) |

**Notes to reviewers**: paste [firefox-reviewers.txt](firefox-reviewers.txt). The release workflow sends the same file with each new version, so keep it up to date.

## Images

After the submission, in **Edit Product Page**:

| Field | Value |
| --- | --- |
| Icon | From the manifest, or `icons/icon-128.png` |
| Screenshots, in this order | `1-free-list.png`, `2-bands-on-covers.png`, `3-free-only.png`, in `store/screenshots/` |

## New versions

The release workflow uploads the Firefox zip, with the notes to reviewers and a link to the GitHub release as release notes ([Publishing a version](../docs/development.md#publishing-a-version)). Users get the update automatically once it's approved.

By hand, if needed: take the Firefox zip from the version's [GitHub release](https://github.com/alexandrebedel/free-download-finder-for-bandcamp/releases) and upload it from the add-on's page (**Upload New Version**). The workflow leaves a version that's already there alone.
