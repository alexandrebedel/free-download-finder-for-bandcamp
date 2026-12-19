# Features

Open a label or artist page on Bandcamp (`/` or `/music`): the extension checks the releases of the grid in the background and shows which ones you can download for free.

## The band on free covers

A free release gets a band at the foot of its cover, in the label's link colour, saying how it's free. Its text is in the label's background colour, or in black or white when that wouldn't read well enough on the band. While a release is being checked, a thin line runs along the foot of its cover, and unfolds into the band if the release is free.

| Band | Meaning |
| --- | --- |
| **FREE** · name your price | The minimum price is 0: enter 0 at checkout |
| **FREE** · with email | Free download, Bandcamp asks for an email address |
| **FREE** · 2 of 5 tracks (inverted band) | A paid release with some tracks free on their own |

On small covers, the band drops the detail, except the track count of a paid release (`2/5`). A release that couldn't be checked (network, rate limit) gets a dashed line instead of a band: it may well be free, so open it to see the price.

Paid releases are left exactly as Bandcamp shows them.

![Bands on the free covers of a grid](../store/screenshots/2-bands-on-covers.png)

## The free list

A strip above the grid lists the free releases in page order, whatever order they're found in, with their cover, title, artist and how they're free. Its head says how many there are and how much of the grid is checked, and a line along its foot shows the progress while the check runs. It shows up with the first free release, or right away when part of the grid is left to check.

It takes the colours of the label's theme: its background, text, secondary text and links. The FREE tag, the buttons, the line under each cover and the progress are in the link colour, like the bands on the covers. When the links are too faint to read on that background, the text colour stands in. On a page whose theme can't be read, the strip is dark and the bands green.

A vertical mouse wheel scrolls the list sideways.

## Free only

**Free only**, in the strip, hides the releases known to be paid. Those not checked yet, or whose check failed, stay: they may be free. It applies to the page you're on.

![The grid with Free only turned on](../store/screenshots/3-free-only.png)

## Big labels

A label of up to 100 releases is checked in full, covers on screen first. On a bigger one, the extension checks the covers you look at, as you scroll, and **Check the other N** in the strip checks the rest at a pace Bandcamp accepts: a few minutes on a big label. Bandcamp limits requests per label, and checking a big label in one go would hit that limit.

When Bandcamp rate-limits the check, a line under the strip's head says so and counts down to when it resumes: "Rate limited by Bandcamp. Resuming in 12 s." If answers are slow for another reason, it says "waiting for Bandcamp". The check goes on by itself either way.

## The toolbar count

The extension's icon shows the number of free releases on the current tab.

## Light on Bandcamp

- Covers on screen are checked first, a few requests at a time per label.
- After a "too many requests" answer from Bandcamp, the extension pauses before asking again, and the strip shows how long.
- Each release page is read only up to its sale data, about a fifth of the page.
- Answers are kept for 24 hours.
- No work at all on album, track or fan pages, nor on pages without a release grid.

## Limits

- Only `*.bandcamp.com` pages: labels on their own domain aren't covered.
- Only the release grid, not the discography sidebar or the recommendations.
