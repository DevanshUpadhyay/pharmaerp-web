import assert from "node:assert/strict";
import {
  THEME_NAMES,
  colorThemeOptions,
  colorTokens,
} from "../src/theme/tokens.js";
import { getThemeTokens, THEME_MODES } from "../src/theme/getThemeTokens.js";

assert.equal(THEME_NAMES.CLASSIC_BW, "classicBw");
assert.equal(colorThemeOptions.length, 6);

const bwOption = colorThemeOptions.find(
  (opt) => opt.value === THEME_NAMES.CLASSIC_BW,
);
assert.ok(bwOption, "classicBw option must exist in colorThemeOptions");
assert.equal(bwOption.label, "Classic B&W");

const lightTokens = getThemeTokens(THEME_MODES.LIGHT, THEME_NAMES.CLASSIC_BW);
assert.equal(lightTokens.primary, "#111111");
assert.equal(lightTokens.primaryContrast, "#ffffff");
assert.equal(lightTokens.surface, "#ffffff");
assert.equal(lightTokens.bg, "#fafafa");
assert.equal(lightTokens.text, "#0a0a0a");
assert.ok(
  lightTokens.success &&
    lightTokens.error &&
    lightTokens.warning &&
    lightTokens.info,
  "Semantic status tokens must remain present in light mode",
);

const darkTokens = getThemeTokens(THEME_MODES.DARK, THEME_NAMES.CLASSIC_BW);
assert.equal(darkTokens.primary, "#ffffff");
assert.equal(darkTokens.primaryContrast, "#111111");
assert.equal(darkTokens.bg, "#0a0a0a");
assert.equal(darkTokens.surface, "#141414");
assert.equal(darkTokens.text, "#fafafa");
assert.ok(
  darkTokens.success &&
    darkTokens.error &&
    darkTokens.warning &&
    darkTokens.info,
  "Semantic status tokens must remain present in dark mode",
);

assert.ok(
  colorTokens[THEME_NAMES.CLASSIC_BW]?.light &&
    colorTokens[THEME_NAMES.CLASSIC_BW]?.dark,
  "colorTokens.classicBw must define both light and dark modes",
);

console.log("✅ All Classic B&W theme token tests passed!");
