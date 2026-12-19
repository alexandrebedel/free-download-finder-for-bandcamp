// The label's own colours, so the bands and the free list read as part of
// its page rather than stickers dropped on it. Labels and artists pick them
// in Bandcamp's design settings, and Bandcamp writes them, as hex without
// the #, in the data-design JSON of #custom-design-rules-style: body_color
// (behind the grid), text_color, secondary_text_color and link_color.

// WCAG's minimum for large text and controls. Below it the link colour can't
// carry the strip's buttons and detail line (Ghostly's lilac links on white
// sit at 1.5:1), and the main text colour stands in.
const READABLE = 3;
// Below this, secondary text all but disappears. Above it the strip keeps
// the label's choice, as faint as its own page shows it (ARTS: 2.9:1).
const FAINT = 2;
// WCAG's minimum for small text: the band's 11px "FREE · name your price"
// on the accent colour.
const SMALL_TEXT = 4.5;
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

const HEX = /^(?:[0-9a-f]{3}){1,2}$/i;

// [r, g, b] from Bandcamp's "FAFAFA", or null for anything else.
function channels(value) {
	if (typeof value !== "string" || !HEX.test(value)) {
		return null;
	}
	const pairs =
		value.length === 3 ? [...value].map((d) => d + d) : value.match(/../g);
	return pairs.map((pair) => Number.parseInt(pair, 16));
}

function luminance(rgb) {
	const [r, g, b] = rgb.map((c) => {
		const s = c / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// WCAG contrast ratio, from 1 (same colour) to 21 (black on white).
export function contrast(a, b) {
	const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (light + 0.05) / (dark + 0.05);
}

const hex = (rgb) =>
	`#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;

// What to write on the accent: the label's background colour when it reads
// there as small text, as on its own page; otherwise black or white, which
// ever reads better (one of them always clears 4.5:1). Skryptöm's blue links
// on white sit at 3.6:1, so its bands take black text.
function inkFor(accent, body) {
	if (contrast(body, accent) >= SMALL_TEXT) {
		return body;
	}
	return contrast(BLACK, accent) >= contrast(WHITE, accent) ? BLACK : WHITE;
}

// { body, text, muted, accent, ink } as #rrggbb, or null when the theme is
// missing or its text doesn't read on its background: the extension then
// keeps its own green and dark sleeve. `ink` is the text on the accent.
export function labelColors(design) {
	const body = channels(design?.body_color);
	const text = channels(design?.text_color);
	if (!body || !text || contrast(text, body) < READABLE) {
		return null;
	}
	const secondary = channels(design.secondary_text_color);
	const link = channels(design.link_color);
	const muted =
		secondary && contrast(secondary, body) >= FAINT ? secondary : text;
	const accent = link && contrast(link, body) >= READABLE ? link : text;
	return {
		body: hex(body),
		text: hex(text),
		muted: hex(muted),
		accent: hex(accent),
		ink: hex(inkFor(accent, body)),
	};
}

export function readLabelColors() {
	const style = document.getElementById("custom-design-rules-style");
	try {
		return labelColors(JSON.parse(style?.dataset.design ?? "null"));
	} catch {
		return null;
	}
}

// Hands the colours to the CSS (css/tokens.css) on `scope`, an element that
// holds both the strip and the grid's covers.
export function wearLabelColors(scope, colors) {
	for (const [name, value] of Object.entries(colors)) {
		scope.style.setProperty(`--bff-label-${name}`, value);
	}
	scope.classList.add("bff-label");
}
