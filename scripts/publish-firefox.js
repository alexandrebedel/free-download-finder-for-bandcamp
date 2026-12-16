// Uploads the Firefox package to addons.mozilla.org and submits it for review,
// with Mozilla's API: https://mozilla.github.io/addons-server/topics/api/addons.html
//   node scripts/publish-firefox.js <zip> [--dry-run]
// Reads AMO_API_KEY and AMO_API_SECRET (the "JWT issuer" and "JWT secret" of
// https://addons.mozilla.org/developers/addon/api/key/). The add-on's first
// version is submitted by hand (store/firefox.md): the API then adds versions
// to it. --dry-run checks the credentials, says what a real run would do, and
// changes nothing.
import { createHmac, randomUUID } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { ADDON_ID } from "./firefox.js";
import { callApi, checkedManifest, StoreError } from "./store.js";
import { compareVersions } from "./version.js";

const API = "https://addons.mozilla.org/api/v5/addons";

// Mozilla's tokens are signed here, from the key and its secret. One per
// call, as each ID is only good once, and Mozilla takes 5 minutes at most.
export function signToken({ key, secret, now = Date.now() }) {
	const encode = (value) =>
		Buffer.from(JSON.stringify(value)).toString("base64url");
	const iat = Math.floor(now / 1000);
	const claims = { iss: key, jti: randomUUID(), iat, exp: iat + 240 };
	const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}`;
	const signature = createHmac("sha256", secret).update(token);
	return `${token}.${signature.digest("base64url")}`;
}

// The API calls for one add-on. A call that gets no answer within `timeout`
// ms (`uploadTimeout` for the upload) fails. `fetch` is there for the tests.
export function addonClient({
	key,
	secret,
	id = ADDON_ID,
	fetch = globalThis.fetch,
	timeout = 60_000,
	uploadTimeout = 180_000,
}) {
	const addon = `${API}/addon/${encodeURIComponent(id)}/`;

	function call(method, url, { json, form, limit = timeout } = {}) {
		const headers = {
			Authorization: `JWT ${signToken({ key, secret })}`,
			Accept: "application/json",
		};
		// For a form, fetch sets the type itself, with the boundary.
		if (json) headers["Content-Type"] = "application/json";
		return callApi(url, {
			name: `addons.mozilla.org API, ${method} ${url.slice(API.length)}`,
			limit,
			refusal: (status, data, text) => apiError(status, data, text, id),
			fetch,
			method,
			headers,
			body: json ? JSON.stringify(json) : form,
		});
	}

	return {
		addon: () => call("GET", addon),
		// The latest listed versions, reviewed or not. Only an author of the
		// add-on gets them, so this checks the credentials too.
		versions: async () =>
			(await call("GET", `${addon}versions/?filter=all_without_unlisted`))
				.results ?? [],
		upload: (zip) => {
			const form = new FormData();
			form.set("channel", "listed");
			form.set(
				"upload",
				new Blob([zip], { type: "application/zip" }),
				"firefox.zip",
			);
			return call("POST", `${API}/upload/`, { form, limit: uploadTimeout });
		},
		uploadStatus: (uuid) => call("GET", `${API}/upload/${uuid}/`),
		createVersion: (json) => call("POST", `${addon}versions/`, { json }),
	};
}

// Refusals come as { detail } or as lists of messages per field.
function apiError(status, data, text, id) {
	const what =
		data.detail ??
		(Object.entries(data)
			.map(([field, messages]) => {
				const said = [messages]
					.flat()
					.map((m) => (typeof m === "string" ? m : JSON.stringify(m)))
					.join(" ");
				return field === "non_field_errors" ? said : `${field}: ${said}`;
			})
			.join("\n") ||
			text.slice(0, 500));
	let message = `addons.mozilla.org API, ${status}: ${what}`;
	if (status === 401) {
		message += "\nCheck AMO_API_KEY and AMO_API_SECRET.";
	} else if (status === 403) {
		message += `\nDoes the API key belong to an author of ${id}?`;
	} else if (status === 404) {
		message += `\nIs ${id} on addons.mozilla.org? Its first version is submitted by hand (store/firefox.md).`;
	}
	return message;
}

// What a run does with the add-on's versions: { skip, state } when `version`
// is already there, {} to upload it. Throws a StoreError when it can't go on.
export function plan(versions, version) {
	const same = versions.find((v) => v.version === version);
	if (same?.file.status === "disabled") {
		throw new StoreError(
			`${version} was rejected or disabled, and Mozilla takes a version number once: bump the version.`,
		);
	}
	if (same) {
		const state = same.file.status;
		return {
			skip: `${version} is already ${state === "public" ? "published" : "submitted"}.`,
			state,
		};
	}
	const above = versions.find(
		(v) =>
			v.file.status === "public" && compareVersions(version, v.version) <= 0,
	);
	if (above) {
		throw new StoreError(
			`${version} isn't above the published ${above.version}: bump the version.`,
		);
	}
	return {};
}

// Uploads `zip` (holding `version`) and submits it, with `reviewerNotes` for
// Mozilla and `releaseNotes` for the add-on's page. Running it again for a
// version already submitted does nothing, so a failed run can be re-run.
export async function release({
	client,
	zip,
	version,
	reviewerNotes,
	releaseNotes,
	dryRun = false,
	log = console.log,
	wait = sleep,
	pollEvery = 5000,
	pollFor = 600_000,
}) {
	const addon = await client.addon();
	const versions = await client.versions();
	for (const v of versions.slice(0, 3)) {
		log(`On addons.mozilla.org: ${v.version} (${v.file.status})`);
	}

	let next;
	try {
		next = plan(versions, version);
	} catch (error) {
		if (!dryRun || !(error instanceof StoreError)) throw error;
		log(
			`Dry run: the credentials work. A real run would stop: ${error.message}`,
		);
		return { state: "DRY_RUN" };
	}
	if (dryRun) {
		log(
			`Dry run: the credentials work. A real run would ${next.skip ? `skip it: ${next.skip}` : `upload ${version} and submit it for review.`}`,
		);
		return { state: "DRY_RUN" };
	}
	if (next.skip) {
		log(next.skip);
		return { state: next.state, skipped: true };
	}

	log(`Uploading ${version}...`);
	let upload = await client.upload(zip);
	for (let waited = 0; !upload.processed; waited += pollEvery) {
		if (waited >= pollFor) {
			throw new StoreError(
				`Mozilla was still checking the package after ${pollFor / 1000} s.`,
			);
		}
		await wait(pollEvery);
		upload = await client.uploadStatus(upload.uuid);
	}
	if (!upload.valid) {
		const errors = (upload.validation?.messages ?? [])
			.filter((m) => m.type === "error")
			.map((m) => `- ${m.file ? `${m.file}: ` : ""}${m.message}`);
		throw new StoreError(
			["Mozilla's checks refused the package.", ...errors].join("\n"),
		);
	}
	if (upload.version !== version) {
		throw new StoreError(
			`Mozilla read ${upload.version} in the package, not ${version}.`,
		);
	}

	// The license carries over from the previous version.
	const created = await client.createVersion({
		upload: upload.uuid,
		compatibility: ["firefox"], // desktop only, not Android
		approval_notes: reviewerNotes,
		release_notes: { [addon.default_locale ?? "en-US"]: releaseNotes },
	});
	const state = created.file.status;
	log(`Submitted ${version} for review: ${state}. ${created.edit_url ?? ""}`);
	return { state };
}

async function main(args) {
	const zipPath = args.find((a) => !a.startsWith("--"));
	const dryRun = args.includes("--dry-run");
	const names = ["AMO_API_KEY", "AMO_API_SECRET"];
	const missing = names.filter((name) => !process.env[name]);
	if (!zipPath || missing.length) {
		console.error("Usage: node scripts/publish-firefox.js <zip> [--dry-run]");
		if (missing.length) console.error(`Missing: ${missing.join(", ")}`);
		process.exitCode = 1;
		return;
	}
	const client = addonClient({
		key: process.env.AMO_API_KEY,
		secret: process.env.AMO_API_SECRET,
	});
	try {
		const { version, homepage_url: repository } = checkedManifest(zipPath);
		const { state } = await release({
			client,
			zip: readFileSync(zipPath),
			version,
			reviewerNotes: readFileSync(
				new URL("../store/firefox-reviewers.txt", import.meta.url),
				"utf8",
			).trim(),
			releaseNotes: `What's new: ${repository}/releases/tag/v${version}`,
			dryRun,
		});
		if (process.env.GITHUB_STEP_SUMMARY) {
			appendFileSync(
				process.env.GITHUB_STEP_SUMMARY,
				`addons.mozilla.org: ${version}, ${state}\n`,
			);
		}
	} catch (error) {
		if (!(error instanceof StoreError)) throw error;
		console.error(error.message);
		process.exitCode = 1;
	}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main(process.argv.slice(2));
}
