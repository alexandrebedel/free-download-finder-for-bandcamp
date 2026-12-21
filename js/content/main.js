// What the extension does on a label or artist page: scan the grid, put a
// band on free covers, list them above the grid, and count them on the
// toolbar icon. Loaded by js/content.js.

import { addBand, verdictCopy } from "./band.js";
import { createFreeList } from "./free-list.js";
import { send } from "./messages.js";
import { scanGrid } from "./scan.js";
import { readLabelColors, wearLabelColors } from "./theme.js";
import { findGrid, gridSize, releaseId } from "./tiles.js";

// Up to this many releases, the whole grid is checked right away; above it,
// only what's on screen, plus everything on "Check all". Bandcamp limits
// requests per label, and a big label alone can hit that limit.
const CHECK_ALL_UP_TO = 100;
// No answer for this long while requests are out: Bandcamp is making us wait.
const STALL_MS = 8_000;

const grid = findGrid();

if (grid) {
	// The bands and the strip take the label's colours. The strip goes right
	// before the grid, so the grid's parent holds both.
	const colors = readLabelColors();
	if (colors) {
		wearLabelColors(grid.parentElement, colors);
	}

	// Counted and listed by release, not by tile.
	const listed = new Set();
	const free = new Set();
	// Hosts of the releases asked about: the worker says when one of them is
	// rate-limited by Bandcamp, until `pausedUntil`.
	const hosts = new Set();
	let pausedUntil = 0;
	let pauseTimer;
	let found = 0;
	let started = 0;
	let checked = 0;
	let waiting = false;
	let stallTimer;
	// Progress is held back until the grid's size has decided whether it's
	// all checked: otherwise a small label would briefly look half-checked
	// and show its strip with nothing free in it.
	let ready = false;

	const freeList = createFreeList(grid, {
		onCheckAll: () => scanner.checkAll(),
	});

	function update() {
		if (ready) {
			// A pause only holds up this page while some of its checks are out.
			const pausedFor =
				started > checked ? Math.max(0, pausedUntil - Date.now()) : 0;
			freeList.progress({ found, started, checked, waiting, pausedFor });
		}
	}

	// Counts the pause down, once a second, until it's over.
	function tickPause() {
		clearTimeout(pauseTimer);
		update();
		const left = pausedUntil - Date.now();
		if (left > 0) {
			pauseTimer = setTimeout(tickPause, Math.min(1000, left));
		}
	}

	// From js/bg.js: a host this tab asked about is paused for `ms`.
	chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
		if (msg?.type === "bff:paused") {
			if (hosts.has(msg.host) && started > checked && msg.ms > 0) {
				pausedUntil = Math.max(pausedUntil, Date.now() + msg.ms);
				tickPause();
			}
			sendResponse(null);
		}
		return false;
	});

	function watchForStall() {
		clearTimeout(stallTimer);
		if (started > checked) {
			stallTimer = setTimeout(() => {
				waiting = true;
				update();
			}, STALL_MS);
		}
	}

	const scanner = scanGrid(grid, {
		onFound(count) {
			found += count;
			update();
		},

		onStart(_tile, url) {
			// No URL when Bandcamp redrew the tile without its link: the worker
			// answers "unknown" for it.
			if (url) {
				hosts.add(new URL(url).host);
			}
			started++;
			if (started - checked === 1) {
				watchForStall();
			}
			update();
		},

		onResult(tile, url, verdict) {
			checked++;
			waiting = false;
			watchForStall();
			update();
			// Bandcamp can redraw a cover while its verdict is pending: its .art
			// is then a new one, or briefly not there at all. The release is
			// counted and listed either way.
			const art = tile.querySelector(".art");
			art?.classList.add("bff-art");

			if (verdict.kind === "unknown") {
				// Not the same as paid: the release may well be free.
				if (art) {
					art.title = "Couldn't check this release: open it to see the price";
				}
				return;
			}
			if (verdict.kind !== "free" && verdict.kind !== "partial") {
				return;
			}

			if (art) {
				addBand(art, verdict);
			}
			const release = releaseId(url);
			if (verdict.kind === "free" && !free.has(release)) {
				free.add(release);
				send({ type: "bff:count", count: free.size });
			}
			if (!listed.has(release)) {
				listed.add(release);
				freeList.add(tile, url, verdict, verdictCopy(verdict).detail);
			}
		},
	});

	// Decided on the grid's full size, not just the tiles rendered so far.
	if (gridSize(grid) <= CHECK_ALL_UP_TO) {
		scanner.checkAll();
	}
	ready = true;
	update();
}
