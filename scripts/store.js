// What publish.js (Chrome Web Store) and publish-firefox.js
// (addons.mozilla.org) share.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

// A refusal from a store, or a state the release can't go on from.
export class StoreError extends Error {}

// One API call, answered in JSON. `name` says which call it is in the errors,
// `limit` is how long to wait for the answer, in ms, and `refusal(status,
// data, text)` words an answer that isn't a success.
export async function callApi(url, { name, limit, refusal, fetch, ...init }) {
	let response;
	let text;
	try {
		response = await fetch(url, {
			...init,
			signal: AbortSignal.timeout(limit),
		});
		text = await response.text();
	} catch (error) {
		if (error?.name === "TimeoutError") {
			throw new StoreError(`${name}: no answer after ${limit / 1000} s.`);
		}
		if (error instanceof TypeError) {
			const cause = error.cause?.message ?? error.cause ?? "";
			throw new StoreError(
				`${name}: ${error.message}${cause ? ` (${cause})` : ""}`,
			);
		}
		throw error;
	}
	let data = {};
	try {
		data = text ? JSON.parse(text) : {};
	} catch {}
	if (!response.ok) {
		throw new StoreError(refusal(response.status, data, text));
	}
	return data;
}

// manifest.json, once the package is known to hold the same version. The
// stores read the version from the package, and may only say so after the
// upload: this is checked before sending anything.
export function checkedManifest(zipPath) {
	const manifest = JSON.parse(
		readFileSync(new URL("../manifest.json", import.meta.url), "utf8"),
	);
	let zipped;
	try {
		zipped = JSON.parse(
			execFileSync("unzip", ["-p", zipPath, "manifest.json"], {
				encoding: "utf8",
				stdio: ["ignore", "pipe", "pipe"],
				// unzip reads extra options from $UNZIP and $UNZIPOPT.
				env: Object.fromEntries(
					Object.entries(process.env).filter(
						([k]) => k !== "UNZIP" && k !== "UNZIPOPT",
					),
				),
			}),
		).version;
	} catch {
		throw new StoreError(`${zipPath}: no readable manifest.json in it.`);
	}
	if (zipped !== manifest.version) {
		throw new StoreError(
			`${zipPath} holds version ${zipped}, and manifest.json says ${manifest.version}.`,
		);
	}
	return manifest;
}
