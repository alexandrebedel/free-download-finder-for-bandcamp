<p align="center">
  <img src="icons/icon-128.png" width="96" height="96" alt="">
</p>

<h1 align="center">Free Download Finder for Bandcamp</h1>

<p align="center">A browser extension that shows which releases on a Bandcamp label or artist page you can download for free, or for a price you name, without opening each album.</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/nekcanfceghgbgnadefjelomdkgkgoml"><img src="https://img.shields.io/chrome-web-store/v/nekcanfceghgbgnadefjelomdkgkgoml?label=Chrome%20Web%20Store" alt="Chrome Web Store"></a>
</p>

![The free list above the grid of the RAW label on Bandcamp](store/screenshots/1-free-list.png)

## Highlights

- **The answer on the cover.** Each free release gets a band on its cover, in the label's colours, that says how it's free: name your price, with email, or 2 of 5 tracks on a paid release that gives some away.
- **The free list.** A strip above the grid lists the free releases in page order as they're found, with how much of the grid is checked. It takes the label's own colours, so it sits in the page.
- **Free only.** One click hides the releases known to be paid.
- **Big labels too.** Up to 100 releases are checked in full. On bigger labels, the covers you look at are checked, and **Check the other N** does the rest at a pace Bandcamp accepts.
- **A count on the toolbar.** The extension's icon shows how many free releases the tab has.
- **Light on Bandcamp.** Covers on screen first, a few requests at a time, a pause when Bandcamp rate-limits (the strip counts it down), answers kept for 24 hours, and no work at all on album, track or fan pages.

See [all features](docs/features.md).

## Install

- **Chrome**: [Chrome Web Store](https://chromewebstore.google.com/detail/nekcanfceghgbgnadefjelomdkgkgoml)
- **Firefox** (140 or later, on desktop): from the release zip, as a temporary add-on, until the listing on addons.mozilla.org is public. See the [install guide](docs/install.md#firefox).

Then open a label or artist page, like `https://<label>.bandcamp.com/music`.

Loading the code of this repository, in Chrome or Firefox, is covered in the [install guide](docs/install.md#from-this-repository).

## Privacy

No account, no analytics, no server. The extension only talks to Bandcamp release pages, without your cookies, and keeps its answers on your computer for 24 hours. Bandcamp pages can tell it's installed, because the code that runs in the page is loaded from the extension.

It asks for `storage` (those answers) and access to `*.bandcamp.com`. Details in the [privacy policy](PRIVACY.md).

## Documentation

| Page | What's in it |
|---|---|
| [Features](docs/features.md) | The bands, the free list and its colours, Free only, big labels, limits |
| [Install](docs/install.md) | The Chrome Web Store, Firefox, loading this repository |
| [Privacy policy](PRIVACY.md) | What the extension reads, stores and shares |
| [Development](docs/development.md) | Scripts, how it works, project layout, store screenshots, publishing a version |

## License

[MIT](LICENSE). Not affiliated with Bandcamp.
