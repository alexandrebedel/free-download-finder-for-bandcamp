import assert from "node:assert/strict";
import { test } from "node:test";
import {
	contrast,
	labelColors,
	readLabelColors,
	wearLabelColors,
} from "../js/content/theme.js";

// data-design as these labels' pages had it on 2026-12-19.
const arts = {
	bg_color: "F8F8F8",
	text_color: "FAFAFA",
	secondary_text_color: "A66868",
	link_color: "FFFFFF",
	body_color: "333333",
};
const ghostly = {
	bg_color: "DFD5E1",
	text_color: "363636",
	secondary_text_color: "666666",
	link_color: "CCCCFF",
	body_color: "FFFFFF",
};
const kompakt = {
	bg_color: "000000",
	text_color: "737373",
	secondary_text_color: "A1A1A1",
	link_color: "000000",
	body_color: "FFFFFF",
};

test("contrast ratios", () => {
	assert.equal(contrast([0, 0, 0], [255, 255, 255]), 21);
	assert.equal(contrast([51, 51, 51], [51, 51, 51]), 1);
	assert.equal(
		contrast([255, 255, 255], [0, 0, 0]),
		contrast([0, 0, 0], [255, 255, 255]),
	);
});

test("the strip takes the label's colours from its theme", () => {
	// The body colour is behind the grid; bg_color is the page around it.
	assert.deepEqual(labelColors(arts), {
		body: "#333333",
		text: "#fafafa",
		// 2.9:1 on its background, as faint as the label's own page.
		muted: "#a66868",
		accent: "#ffffff",
		ink: "#333333",
	});
	assert.deepEqual(labelColors(kompakt), {
		body: "#ffffff",
		text: "#737373",
		muted: "#a1a1a1",
		accent: "#000000",
		ink: "#ffffff",
	});
	assert.deepEqual(
		labelColors({ ...arts, body_color: "333" }),
		labelColors(arts),
	);
});

test("links too faint for the buttons give way to the text colour", () => {
	// Lilac on white, 1.5:1.
	assert.equal(labelColors(ghostly).accent, "#363636");
	assert.equal(labelColors(ghostly).muted, "#666666");
	assert.equal(
		labelColors({ ...ghostly, secondary_text_color: "F4F4F4" }).muted,
		"#363636",
	);
	assert.equal(
		labelColors({ ...ghostly, link_color: undefined }).accent,
		"#363636",
	);
});

test("the band's text reads on the accent as small text", () => {
	// Skryptöm's blue links on white: 3.6:1, enough for the buttons, not for
	// the band's 11px text. Black reads at 5.8:1.
	const skryptom = {
		text_color: "363636",
		link_color: "0687F5",
		body_color: "FFFFFF",
	};
	assert.equal(labelColors(skryptom).accent, "#0687f5");
	assert.equal(labelColors(skryptom).ink, "#000000");
	// A mid-tone accent on black: white reads better than black.
	assert.equal(
		labelColors({
			text_color: "FFFFFF",
			link_color: "D04040",
			body_color: "000000",
		}).ink,
		"#ffffff",
	);
	// Whatever the accent, the ink clears 4.5:1.
	for (let level = 0; level <= 255; level += 5) {
		const colors = labelColors({
			text_color: "000000",
			body_color: "FFFFFF",
			link_color: [level, 255 - level, 128]
				.map((c) => c.toString(16).padStart(2, "0"))
				.join(""),
		});
		const rgb = (h) =>
			h
				.slice(1)
				.match(/../g)
				.map((p) => Number.parseInt(p, 16));
		assert.ok(contrast(rgb(colors.ink), rgb(colors.accent)) >= 4.5);
	}
});

test("no theme, or one the strip can't use, keeps the dark sleeve", () => {
	assert.equal(labelColors(null), null);
	assert.equal(labelColors({}), null);
	// Bandcamp writes "#" for an unset colour.
	assert.equal(labelColors({ ...arts, body_color: "" }), null);
	assert.equal(labelColors({ ...arts, text_color: "red" }), null);
	assert.equal(
		labelColors({ ...arts, body_color: "333333; background: url(x)" }),
		null,
	);
	assert.equal(labelColors({ ...arts, body_color: 0x333333 }), null);
	// Text that doesn't read on its own background.
	assert.equal(labelColors({ ...ghostly, text_color: "FAFAFA" }), null);
});

test("the theme is read from the page's design rules", (t) => {
	const page = (design) => ({
		getElementById: (id) =>
			id === "custom-design-rules-style" ? { dataset: { design } } : null,
	});
	t.after(() => {
		delete globalThis.document;
	});
	globalThis.document = page(JSON.stringify(arts));
	assert.deepEqual(readLabelColors(), labelColors(arts));
	globalThis.document = page("{not json");
	assert.equal(readLabelColors(), null);
	globalThis.document = page(undefined);
	assert.equal(readLabelColors(), null);
	globalThis.document = { getElementById: () => null };
	assert.equal(readLabelColors(), null);
});

test("the colours go to the CSS as --bff-label-* on the scope", () => {
	const props = {};
	const classes = new Set();
	const scope = {
		style: {
			setProperty(name, value) {
				props[name] = value;
			},
		},
		classList: { add: (name) => classes.add(name) },
	};
	wearLabelColors(scope, labelColors(arts));
	assert.deepEqual(props, {
		"--bff-label-body": "#333333",
		"--bff-label-text": "#fafafa",
		"--bff-label-muted": "#a66868",
		"--bff-label-accent": "#ffffff",
		"--bff-label-ink": "#333333",
	});
	assert.deepEqual([...classes], ["bff-label"]);
});
