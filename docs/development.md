# Development

## Scripts

Run `npm install` once, then:

| Command | What it does |
|---|---|
| `npm test` | Unit tests (`node:test`) |
| `npm run lint` | Lint and format check (Biome) |
| `npm run format` | Formats the code (Biome) |
| `npm run icons` | `icons/src/*.svg` to `icons/*.png`, with headless Chrome |
| `npm run promo` | Store promo tiles, with headless Chrome and ffmpeg |
| `npm run zip` | The Chrome and Firefox packages (the release workflow builds them) |
| `npm run release` | Sets a new version and tags it (see [Publishing a version](#publishing-a-version)) |

To try a change in the browser, see [From this repository](install.md#from-this-repository).

## How it works

Every Bandcamp album and track page carries its sale data as JSON in a `data-tralbum` attribute. The service worker reads each release page up to that attribute (about a fifth of the page) and looks at `current.minimum_price`, `current.require_email` and `trackinfo[].has_free_download`. The content script draws the band and the list from its answers.

## Project layout

```
manifest.json           Chrome's; scripts/firefox.js makes Firefox's from it
js/
  bg.js                 service worker entry (a background script in Firefox):
                        routes the content script's messages
  content.js            content script entry: imports js/content/main.js
  shared/verdict.js     what a release page says about its price; release URLs
  worker/
    verdicts.js         cache, then a queue per host; one read per release
    queue.js            a few at a time, on-screen covers first
    sale-page.js        reads a page up to its sale data; timeouts, retries
    pace.js             per-host budget (burst, then spaced), pauses after a 429 (tabs are told)
    cache.js            24 h cache in chrome.storage.local
    toolbar.js          the count on the toolbar icon
  content/
    main.js             wires the scan to the band, the list and the count
    scan.js             checks tiles: on screen, on scroll, or all of them
    tiles.js            reads Bandcamp's grid: tiles, URLs, titles, covers
    band.js             the band on a free cover
    free-list.js        the strip above the grid
    theme.js            the label's colours, for the bands and the strip
    messages.js         messages to the worker; stops when orphaned
css/
  tokens.css            shared colours and easing
  band.css              the band and the scan line
  free-list.css         the strip and "Free only"
docs/                   features, install, development (this page)
icons/
  src/icon-*.svg        icon sources, one per size (16 and 32 drop the record)
  icon-*.png            what the manifest and the stores use
store/
  screenshots/          Chrome Web Store screenshots, 1280x800
  promo/                promo tiles (src/*.html -> npm run promo)
  listing.md            what to paste in each field of the Chrome listing
  firefox.md            the same for addons.mozilla.org
  firefox-reviewers.txt notes to Mozilla's reviewers, sent with each version
```

Content scripts can't be ES modules, so `js/content.js` loads `js/content/main.js` with a dynamic `import()`. That's why `js/content/` and `js/shared/` are `web_accessible_resources`; a test checks that every imported module is listed.

Content scripts can't be ES modules, so `js/content.js` loads `js/content/main.js` with a dynamic `import()`. That's why `js/content/` and `js/shared/` are `web_accessible_resources`; a test checks that every imported module is listed.

## Store screenshots

Store screenshots are taken by hand, because Bandcamp blocks automated browsers. In Chrome, with the extension loaded: DevTools, device toolbar at 1280x800 (any DPR), then **Capture screenshot**. Cover anything personal (your Bandcamp avatar, top right), then turn the capture into the store's format (1280x800, 24-bit PNG without alpha; a test checks it):

```bash
sh scripts/store-shot.sh ~/Downloads/capture.png 2-bands-on-covers.png
```

## Continuous integration

Every pull request and every push to `master` runs the tests, the lint and `npm run zip` on GitHub Actions ([`ci.yml`](../.github/workflows/ci.yml)), and checks that `package.json` and `manifest.json` have the same version.

## Publishing a version

A version tag publishes the extension. On `v1.2.0`, the [Release workflow](../.github/workflows/release.yml) checks that the tag matches `manifest.json` and is on `master`, runs the tests and the lint, builds the Chrome and Firefox zips with `npm run zip`, uploads them to the Chrome Web Store and [addons.mozilla.org](https://addons.mozilla.org/en-US/developers/), and submits them for review. It also creates the tag's [GitHub release](https://github.com/alexandrebedel/free-download-finder-for-bandcamp/releases), with both zips and their hashes:

```bash
npm run release -- patch   # 1.1.0 -> 1.1.1; or minor, major, or an exact version like 1.2.0
```

```bash
git push --atomic --follow-tags
```

`npm run release` only runs on a clean `master`, up to date with GitHub's. It runs the tests and the lint, sets the version in `package.json`, `package-lock.json` and `manifest.json`, commits "Release 1.1.1" and tags `v1.1.1`. `--atomic` pushes `master` and the tag together or not at all, so a tag can't go up on its own. Pushing the tag starts the workflow (Actions tab); the review status is then in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole) and the [Developer Hub](https://addons.mozilla.org/en-US/developers/addons). Because the extension reads `*.bandcamp.com`, a review often takes a few days.

To run it again, say after fixing the setup: **Actions**, **Release**, **Run workflow**, with the tag picked under **Use workflow from**. A version that's already submitted is left alone, and so is an existing GitHub release, so a second run is harmless. Tick **Dry run** (on `master` or a tag) to only build and check the credentials: it reads the store status, says what a real run would do, and uploads nothing.

Good to know:

- The two stores and the GitHub release don't wait for each other: one can fail without stopping the others, and a second run only redoes what's missing.
- On the Chrome Web Store, while a version is in review, the next one waits: the workflow stops and says so. Wait for the review, or cancel it in the dashboard, then run the workflow again from the tag.
- The API publishes with the visibility already set. After changing the visibility in the dashboard, publish once by hand there, or the API refuses.
- The store listings (text, screenshots, privacy) are still edited in the stores' dashboards; the workflow only sends packages.
- Firefox is skipped until its setup below is done.
- Mozilla takes a version number once: after a rejection, release a new version.

### One-time setup: Chrome

The workflow signs in to Google as a service account through Workload Identity Federation: GitHub gives the run a token that Google trades for a 15-minute one. There's no key or password to store, so GitHub needs no secret, only two variables. The publisher ID and the extension ID are in the workflow; they name the item but give no access to it.

1. **A Google Cloud project.** In the [Google Cloud console](https://console.cloud.google.com/), create a project (or reuse one) and note its ID, shown in the project picker.

2. **The service account and the link with GitHub.** Open Cloud Shell (the `>_` button at the top of the console), set your project ID on the first line, and paste:

   ```bash
   PROJECT_ID=your-project-id
   gcloud config set project "$PROJECT_ID"
   gcloud services enable chromewebstore.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com

   gcloud iam service-accounts create cws-publisher --display-name="Chrome Web Store publisher"
   gcloud iam workload-identity-pools create github --location=global --display-name="GitHub Actions"
   gcloud iam workload-identity-pools providers create-oidc free-download-finder \
     --location=global --workload-identity-pool=github \
     --issuer-uri="https://token.actions.githubusercontent.com" \
     --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
     --attribute-condition="assertion.repository_id == '1040927428' && (assertion.ref.startsWith('refs/tags/v') || assertion.ref == 'refs/heads/master')"

   POOL=$(gcloud iam workload-identity-pools describe github --location=global --format="value(name)")
   gcloud iam service-accounts add-iam-policy-binding "cws-publisher@$PROJECT_ID.iam.gserviceaccount.com" \
     --role=roles/iam.workloadIdentityUser \
     --member="principalSet://iam.googleapis.com/$POOL/attribute.repository_id/1040927428"

   gcloud iam workload-identity-pools providers describe free-download-finder \
     --location=global --workload-identity-pool=github --format="value(name)"
   echo "cws-publisher@$PROJECT_ID.iam.gserviceaccount.com"
   ```

   `1040927428` is this repository's GitHub ID, which survives a rename. Only this repository, from a `v` tag or from `master`, can get a token. The last two lines print the provider's name (`projects/…/providers/free-download-finder`) and the service account's email.

3. **The Chrome Web Store.** In the [Developer Dashboard](https://chrome.google.com/webstore/devconsole), open the publisher's **Settings** (under **Publisher** on the left, not your account's profile), and add the service account's email under **Service account** (a publisher takes one).

4. **GitHub.** In the repository's **Settings**, **Secrets and variables**, **Actions**, **Variables** tab, add `GCP_WORKLOAD_IDENTITY_PROVIDER` (the provider's name) and `GCP_SERVICE_ACCOUNT` (the email). Or, from this folder:

   ```bash
   gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --body "projects/…/providers/free-download-finder"
   ```

   ```bash
   gh variable set GCP_SERVICE_ACCOUNT --body "cws-publisher@your-project-id.iam.gserviceaccount.com"
   ```

5. **A dry run.** **Actions**, **Release**, **Run workflow** on `master`, with **Dry run** ticked. The log of the last step shows the published version and "the credentials work". A new service account can take a minute or two to be accepted.

### One-time setup: Firefox

Mozilla has no equivalent of the 15-minute Google token: its API key lasts, and gives access to your whole addons.mozilla.org account. So the secret half goes in a GitHub environment that only `v` tags and `master` can use, and only the job that sends the package reads it.

1. **The first version, by hand.** Submit it on addons.mozilla.org with [store/firefox.md](../store/firefox.md). The workflow adds versions to an existing add-on.

2. **The GitHub environment.** In the repository's **Settings**, **Environments**, create `firefox`. Under **Deployment branches and tags**, pick **Selected branches and tags**, then add the branch `master` and the tag `v*`.

3. **The API key.** Generate one on [addons.mozilla.org](https://addons.mozilla.org/en-US/developers/addon/api/key/). From this folder, set the **JWT issuer** as a variable:

   ```bash
   gh variable set AMO_API_KEY --body "user:…"
   ```

   Then the **JWT secret**, which the command asks for, so it stays out of your shell history:

   ```bash
   gh secret set AMO_API_SECRET --env firefox
   ```

4. **A dry run.** **Actions**, **Release**, **Run workflow** on `master`, with **Dry run** ticked. The last step of **publish-firefox** lists the latest versions and says "the credentials work".

5. **The links.** Once the listing is public, put its address in place of the temporary install steps, in the [README](../README.md#install), the [install guide](install.md#firefox) and the release notes of `release.yml`, and add its badge to the README.
