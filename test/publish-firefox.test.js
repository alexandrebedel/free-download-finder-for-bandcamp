import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	addonClient,
	plan,
	release,
	signToken,
} from "../scripts/publish-firefox.js";
import { StoreError } from "../scripts/store.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const api = "https://addons.mozilla.org/api/v5/addons";
const addonUrl = `${api}/addon/free-download-finder-for-bandcamp%40alexandrebedel/`;
const zip = Buffer.from("PK fake zip");

// An addons.mozilla.org that answers each call from its own list of
// responses, in order, and records every request.
const CALLS = [
	["GET", addonUrl, "addon"],
	["GET", `${addonUrl}versions/?filter=all_without_unlisted`, "versions"],
	["POST", `${api}/upload/`, "upload"],
	["GET", `${api}/upload/upload-id/`, "uploadStatus"],
	["POST", `${addonUrl}versions/`, "createVersion"],
];

function fakeMozilla(answers) {
	const requests = [];
	const fetch = async (url, init) => {
		const name = CALLS.find(([m, u]) => m === init.method && u === url)?.[2];
		assert.ok(name, `unexpected ${init.method} ${url}`);
		requests.push({ name, ...init });
		const next = answers[name]?.shift();
		assert.ok(next, `no answer left for ${name}`);
		const { httpStatus = 200, ...body } = next;
		return new Response(JSON.stringify(body), { status: httpStatus });
	};
	const client = addonClient({ key: "user:1:2", secret: "test-secret", fetch });
	const lines = [];
	const waits = [];
	const run = (options) =>
		release({
			client,
			zip,
			version: "1.2.0",
			reviewerNotes: "How to review",
			releaseNotes: "What's new",
			log: (line) => lines.push(line),
			wait: async (ms) => waits.push(ms),
			...options,
		});
	const called = () => requests.map((r) => r.name);
	return { requests, lines, waits, run, called };
}

const version = (number, status = "public") => ({
	version: number,
	file: { status },
});
const addon = { default_locale: "fr" };
const live = { results: [version("1.1.0")] };
const processing = { uuid: "upload-id", processed: false, valid: false };
const valid = {
	uuid: "upload-id",
	processed: true,
	valid: true,
	version: "1.2.0",
};

test("uploads the zip, waits for Mozilla's checks, then submits it", async () => {
	const mozilla = fakeMozilla({
		addon: [addon],
		versions: [live],
		upload: [processing],
		uploadStatus: [processing, valid],
		createVersion: [{ ...version("1.2.0", "unreviewed"), edit_url: "edit" }],
	});
	assert.deepEqual(await mozilla.run(), { state: "unreviewed" });
	assert.deepEqual(mozilla.waits, [5000, 5000]);
	assert.deepEqual(mozilla.called(), [
		"addon",
		"versions",
		"upload",
		"uploadStatus",
		"uploadStatus",
		"createVersion",
	]);

	const upload = mozilla.requests[2];
	assert.equal(upload.body.get("channel"), "listed");
	assert.deepEqual(
		Buffer.from(await upload.body.get("upload").arrayBuffer()),
		zip,
	);
	// Left to fetch, which adds the form's boundary.
	assert.equal(upload.headers["Content-Type"], undefined);

	const created = mozilla.requests.at(-1);
	assert.equal(created.headers["Content-Type"], "application/json");
	assert.deepEqual(JSON.parse(created.body), {
		upload: "upload-id",
		compatibility: ["firefox"],
		approval_notes: "How to review",
		release_notes: { fr: "What's new" },
	});
});

test("signs a token of its own for each call", async () => {
	const mozilla = fakeMozilla({ addon: [addon], versions: [live] });
	await mozilla.run({ dryRun: true });
	const tokens = mozilla.requests.map((r) => r.headers.Authorization);
	assert.equal(new Set(tokens).size, 2);
	for (const token of tokens)
		assert.match(token, /^JWT [\w-]+\.[\w-]+\.[\w-]+$/);
});

test("tokens are HS256, and last less than Mozilla's 5 minutes", () => {
	const token = signToken({
		key: "user:1:2",
		secret: "s",
		now: 1_700_000_000_500,
	});
	const [header, claims, signature] = token.split(".");
	const decode = (part) => JSON.parse(Buffer.from(part, "base64url"));
	assert.deepEqual(decode(header), { alg: "HS256", typ: "JWT" });
	const { iss, jti, iat, exp } = decode(claims);
	assert.equal(iss, "user:1:2");
	assert.ok(jti);
	assert.equal(iat, 1_700_000_000);
	assert.ok(exp > iat && exp - iat < 300);
	assert.equal(
		signature,
		createHmac("sha256", "s").update(`${header}.${claims}`).digest("base64url"),
	);
});

test("gives up on checks that don't end", async () => {
	const mozilla = fakeMozilla({
		addon: [addon],
		versions: [live],
		upload: [processing],
		uploadStatus: Array(5).fill(processing),
	});
	await assert.rejects(
		mozilla.run({ pollFor: 15000 }),
		/still checking the package after 15 s/,
	);
	assert.equal(mozilla.waits.length, 3);
});

test("doesn't submit a package Mozilla's checks refuse, and says why", async () => {
	const mozilla = fakeMozilla({
		addon: [addon],
		versions: [live],
		upload: [
			{
				...valid,
				valid: false,
				validation: {
					messages: [
						{ type: "error", message: "Bad key", file: "manifest.json" },
						{ type: "warning", message: "Unsafe call to import" },
					],
				},
			},
		],
	});
	const error = await mozilla.run().catch((e) => e);
	assert.ok(error instanceof StoreError);
	assert.match(
		error.message,
		/refused the package\.\n- manifest\.json: Bad key$/,
	);
	assert.ok(!mozilla.called().includes("createVersion"));
});

test("doesn't submit a package Mozilla reads another version in", async () => {
	const mozilla = fakeMozilla({
		addon: [addon],
		versions: [live],
		upload: [{ ...valid, version: "1.1.5" }],
	});
	await assert.rejects(
		mozilla.run(),
		/read 1\.1\.5 in the package, not 1\.2\.0/,
	);
	assert.ok(!mozilla.called().includes("createVersion"));
});

test("does nothing for a version already submitted or published", async () => {
	for (const [status, line] of [
		["unreviewed", "1.2.0 is already submitted."],
		["public", "1.2.0 is already published."],
	]) {
		const mozilla = fakeMozilla({
			addon: [addon],
			versions: [{ results: [version("1.2.0", status), version("1.1.0")] }],
		});
		assert.deepEqual(await mozilla.run(), { state: status, skipped: true });
		assert.ok(mozilla.lines.includes(line));
		assert.deepEqual(mozilla.called(), ["addon", "versions"]);
	}
});

test("stops on a version that can't go out", () => {
	assert.throws(
		() => plan([version("1.2.0", "disabled")], "1.2.0"),
		/1\.2\.0 was rejected or disabled/,
	);
	assert.throws(
		() => plan([version("1.3.0")], "1.2.0"),
		/1\.2\.0 isn't above the published 1\.3\.0/,
	);
	// A version above that never went public doesn't count.
	assert.deepEqual(plan([version("1.3.0", "disabled")], "1.2.0"), {});
});

test("a dry run only reads, and says what a real run would do", async () => {
	for (const [versions, line] of [
		[live, /A real run would upload 1\.2\.0 and submit it for review/],
		[
			{ results: [version("1.2.0")] },
			/A real run would skip it: 1\.2\.0 is already published/,
		],
		[
			{ results: [version("1.3.0")] },
			/A real run would stop: 1\.2\.0 isn't above the published 1\.3\.0/,
		],
	]) {
		const mozilla = fakeMozilla({ addon: [addon], versions: [versions] });
		assert.deepEqual(await mozilla.run({ dryRun: true }), { state: "DRY_RUN" });
		assert.match(mozilla.lines.at(-1), line);
		assert.deepEqual(mozilla.called(), ["addon", "versions"]);
	}
});

test("says what Mozilla refused and what to check, without the secret", async () => {
	for (const [answers, expected] of [
		[
			{ addon: [{ httpStatus: 401, detail: "Unknown JWT iss (issuer)." }] },
			/401: Unknown JWT iss \(issuer\)\.\nCheck AMO_API_KEY and AMO_API_SECRET/,
		],
		[
			{ addon: [addon], versions: [{ httpStatus: 403, detail: "Not yours." }] },
			/403: Not yours\.\nDoes the API key belong to an author/,
		],
		[
			{ addon: [{ httpStatus: 404, detail: "Not found." }] },
			/404: Not found\.\n.*first version is submitted by hand/,
		],
		[
			{
				addon: [addon],
				versions: [live],
				upload: [valid],
				createVersion: [
					{
						httpStatus: 400,
						license: ["This field is required."],
						non_field_errors: ["Something else."],
					},
				],
			},
			/400: license: This field is required\.\nSomething else\./,
		],
	]) {
		const error = await fakeMozilla(answers)
			.run()
			.catch((e) => e);
		assert.ok(error instanceof StoreError);
		assert.match(error.message, expected);
		assert.doesNotMatch(error.message, /test-secret|JWT ey/);
	}
});

test("the notes for Mozilla's reviewers are there to send", () => {
	const notes = readFileSync(join(root, "store/firefox-reviewers.txt"), "utf8");
	assert.match(notes, /No build step/);
});

// The command, without the variables Info-ZIP reads extra options from.
const scratch = mkdtempSync(join(tmpdir(), "publish-firefox-"));
after(() => rmSync(scratch, { recursive: true, force: true }));
const env = Object.fromEntries(
	Object.entries(process.env).filter(
		([k]) =>
			!k.startsWith("AMO_") &&
			!["ZIP", "ZIPOPT", "UNZIP", "UNZIPOPT"].includes(k),
	),
);

function command(zipPath, variables) {
	return spawnSync(
		process.execPath,
		[join(root, "scripts/publish-firefox.js"), zipPath],
		{ env: { ...env, ...variables }, encoding: "utf8" },
	);
}

test("the command names the variables it's missing", () => {
	const result = command("package.zip", { AMO_API_KEY: "user:1:2" });
	assert.equal(result.status, 1);
	assert.match(result.stderr, /Missing: AMO_API_SECRET/);
});

test("the command refuses a zip that holds another version", () => {
	writeFileSync(join(scratch, "manifest.json"), '{ "version": "9.9.9" }');
	execFileSync("zip", ["-q", "other.zip", "manifest.json"], {
		cwd: scratch,
		env,
	});
	const result = command(join(scratch, "other.zip"), {
		AMO_API_KEY: "user:1:2",
		AMO_API_SECRET: "test-secret",
	});
	assert.equal(result.status, 1);
	assert.match(result.stderr, /holds version 9\.9\.9, and manifest\.json says/);
});
