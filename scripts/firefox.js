// Turns the Chrome package into the Firefox one: the same files, with the
// manifest Firefox needs. The last step of npm run zip.
//   node scripts/firefox.js <zip>    writes <zip>-firefox.zip next to it
import { execFileSync } from "node:child_process";
import {
	copyFileSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Names the add-on for good: another ID would be another add-on, and installed
// copies would stop updating.
export const ADDON_ID = "free-download-finder-for-bandcamp@alexandrebedel";

// Firefox has no extension service workers: the same module runs as a
// background script. 140 is the first version that reads
// data_collection_permissions, which addons.mozilla.org asks for.
export function firefoxManifest(manifest) {
	const { service_worker: script, ...background } = manifest.background;
	return {
		...manifest,
		author: "alexandrebedel",
		background: { scripts: [script], ...background },
		browser_specific_settings: {
			gecko: {
				id: ADDON_ID,
				strict_min_version: "140.0",
				data_collection_permissions: { required: ["none"] },
			},
		},
	};
}

function main([chromeZip]) {
	if (!chromeZip?.endsWith(".zip")) {
		console.error("Usage: node scripts/firefox.js <zip>");
		process.exitCode = 1;
		return;
	}
	const firefoxZip = chromeZip.replace(/\.zip$/, "-firefox.zip");
	const manifest = JSON.parse(
		readFileSync(new URL("../manifest.json", import.meta.url), "utf8"),
	);
	const dir = mkdtempSync(join(tmpdir(), "firefox-"));
	try {
		const path = join(dir, "manifest.json");
		writeFileSync(
			path,
			`${JSON.stringify(firefoxManifest(manifest), null, "\t")}\n`,
		);
		copyFileSync(chromeZip, firefoxZip);
		// -j: stored as manifest.json, in place of the Chrome one.
		execFileSync("zip", ["-j", firefoxZip, path], { stdio: "inherit" });
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	main(process.argv.slice(2));
}
