import fs from "node:fs";
import path from "node:path";
import { GOVERNANCE_TRANSLATION_KEYS } from "../src/i18n/governanceTranslations";
import {
  hasDirectLocaleTranslation,
  SUPPORTED_LOCALES,
  translate,
} from "../src/i18n/messages";
import { QUIET_SAKURA_TRANSLATION_KEYS } from "../src/i18n/quietSakuraTranslations";
import { SUBSCRIPTION_I18N_KEYS } from "../src/utils/subscriptions";

const HISTORICAL_LOCALES = new Set(["egy-Egyp", "akk-Xsux"]);
const SOURCE_EXTENSIONS = new Set([".ts", ".vue"]);

const outputFlagIndex = process.argv.indexOf("--output");
const outputPath =
  outputFlagIndex >= 0 ? process.argv[outputFlagIndex + 1]?.trim() : "";
if (!outputPath) {
  throw new Error(
    "Usage: extract-complete-i18n-catalog --output <catalog.json>",
  );
}

const keys = new Set<string>();
const sourceRoot = path.resolve(process.cwd(), "src");

const walk = (directory: string) => {
  for (const name of fs.readdirSync(directory)) {
    const filePath = path.join(directory, name);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      walk(filePath);
      continue;
    }
    if (!SOURCE_EXTENSIONS.has(path.extname(filePath))) {
      continue;
    }
    if (filePath.includes(`${path.sep}i18n${path.sep}`)) {
      continue;
    }
    const source = fs.readFileSync(filePath, "utf8");
    for (const match of source.matchAll(/\bt\(\s*["']([^"']+)["']/g)) {
      keys.add(match[1]);
    }
    for (const match of source.matchAll(
      /\b(?:titleKey|subtitleKey|navLabelKey|labelKey|descriptionKey)\s*:\s*["']([^"']+)["']/g,
    )) {
      keys.add(match[1]);
    }
  }
};

walk(sourceRoot);
const chainSource = fs.readFileSync(
  path.join(sourceRoot, "constants", "chains.ts"),
  "utf8",
);
const chainRegistryBody = chainSource.match(
  /export const CHAIN_PRESET_I18N_KEYS\s*=\s*\[([\s\S]*?)\]\s*as const/u,
)?.[1];
if (!chainRegistryBody) {
  throw new Error("Could not extract CHAIN_PRESET_I18N_KEYS.");
}
const chainPresetKeys = [
  ...chainRegistryBody.matchAll(/["']([^"']+)["']/g),
].map((match) => match[1]);
const runtimeRegistries: readonly (readonly string[])[] = [
  chainPresetKeys,
  GOVERNANCE_TRANSLATION_KEYS,
  QUIET_SAKURA_TRANSLATION_KEYS,
  Object.values(SUBSCRIPTION_I18N_KEYS),
];
for (const registry of runtimeRegistries) {
  registry.forEach((key) => keys.add(key));
}

const modernLocales = SUPPORTED_LOCALES.filter(
  (locale) => locale !== "en-US" && !HISTORICAL_LOCALES.has(locale),
);
const sortedKeys = [...keys].sort((left, right) => left.localeCompare(right));
const missingKeys = sortedKeys.filter((key) =>
  modernLocales.some((locale) => !hasDirectLocaleTranslation(locale, key)),
);
const englishIdentityKeys = Object.fromEntries(
  modernLocales.map((locale) => [
    locale,
    sortedKeys.filter(
      (key) =>
        hasDirectLocaleTranslation(locale, key) &&
        translate(locale, key) === translate("en-US", key),
    ),
  ]),
);
const entries = missingKeys.map((key) => ({
  key,
  english: translate("en-US", key),
  parameters: [...translate("en-US", key).matchAll(/\{([\w]+)\}/g)]
    .map((match) => match[1])
    .sort(),
}));

const output = path.resolve(process.cwd(), outputPath);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(
  output,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      requiredKeyCount: sortedKeys.length,
      missingKeyCount: missingKeys.length,
      englishIdentityKeys,
      entries,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

process.stdout.write(
  `${JSON.stringify({ requiredKeys: sortedKeys.length, missingKeys: missingKeys.length, output })}\n`,
);
