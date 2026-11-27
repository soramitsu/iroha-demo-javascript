import { OFFLINE_EVIDENCE_TRANSLATION_KEYS } from "@/i18n/offlineEvidenceTranslations";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import ts from "typescript";
import { parse as parseSfc } from "@vue/compiler-sfc";
import {
  NodeTypes,
  parse as parseVueTemplate,
  type TemplateChildNode,
} from "@vue/compiler-dom";
import {
  DEFAULT_LOCALE,
  detectPreferredLocale,
  getLocaleDirection,
  hasDirectLocaleTranslation,
  hasLocaleTranslation,
  HISTORICAL_UI_TRANSLATION_KEYS,
  isSupportedLocale,
  LOCALE_LABELS,
  isRtlLocale,
  SUPPORTED_LOCALES,
  translate,
} from "@/i18n/messages";
import {
  getUntranslatedOldAkkadianTokens,
  isHistoricalTechnicalToken,
} from "@/i18n/ancientTranslations";
import { GOVERNANCE_TRANSLATION_KEYS } from "@/i18n/governanceTranslations";
import { QUIET_SAKURA_TRANSLATION_KEYS } from "@/i18n/quietSakuraTranslations";
import { WALLET_UX_TRANSLATION_KEYS } from "@/i18n/walletUxTranslations";
import { KAIGI_UX_TRANSLATION_KEYS } from "@/i18n/kaigiUxTranslations";
import { ONBOARDING_UX_TRANSLATION_KEYS } from "@/i18n/onboardingUxTranslations";
import { NAVIGATION_UX_TRANSLATION_KEYS } from "@/i18n/navigationUxTranslations";
import { STAKING_UX_TRANSLATION_KEYS } from "@/i18n/stakingUxTranslations";
import {
  COMPLETE_UI_ENGLISH_VALUES as COMPLETE_UI_BASE_ENGLISH_VALUES,
  COMPLETE_UI_TRANSLATION_KEYS as COMPLETE_UI_BASE_KEYS,
  COMPLETE_UI_TRANSLATIONS as COMPLETE_UI_BASE_TRANSLATIONS,
} from "@/i18n/completeUiTranslations";
import {
  COMPLETE_UI_ENGLISH_VALUES as COMPLETE_UI_DELTA_ENGLISH_VALUES,
  COMPLETE_UI_TRANSLATION_KEYS as COMPLETE_UI_DELTA_KEYS,
  COMPLETE_UI_TRANSLATIONS as COMPLETE_UI_DELTA_TRANSLATIONS,
} from "@/i18n/completeUiTranslationDelta";
import { useLocaleStore } from "@/stores/locale";
import { useAppI18n } from "@/composables/useAppI18n";
import { SUBSCRIPTION_I18N_KEYS } from "@/utils/subscriptions";

const RUNTIME_TRANSLATION_KEY_REGISTRIES: readonly (readonly string[])[] = [
  OFFLINE_EVIDENCE_TRANSLATION_KEYS,
  GOVERNANCE_TRANSLATION_KEYS,
  QUIET_SAKURA_TRANSLATION_KEYS,
  WALLET_UX_TRANSLATION_KEYS,
  KAIGI_UX_TRANSLATION_KEYS,
  ONBOARDING_UX_TRANSLATION_KEYS,
  NAVIGATION_UX_TRANSLATION_KEYS,
  STAKING_UX_TRANSLATION_KEYS,
  Object.values(SUBSCRIPTION_I18N_KEYS),
];

const parseTypeScriptSource = (relativePath: string) => {
  const filePath = path.resolve(process.cwd(), relativePath);
  return {
    filePath,
    sourceFile: ts.createSourceFile(
      filePath,
      fs.readFileSync(filePath, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    ),
  };
};

const findExportedVariableInitializer = (
  sourceFile: ts.SourceFile,
  exportName: string,
): ts.Expression => {
  for (const statement of sourceFile.statements) {
    if (
      !ts.isVariableStatement(statement) ||
      !statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      )
    ) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        declaration.name.text === exportName &&
        declaration.initializer
      ) {
        return declaration.initializer;
      }
    }
  }
  throw new Error(`${sourceFile.fileName} must export ${exportName}.`);
};

const unwrapTypeScriptExpression = (expression: ts.Expression) => {
  let current = expression;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
};

const collectStaticRegistryKeys = (): string[] => {
  const keys = new Set<string>();
  const { sourceFile: chainSource } = parseTypeScriptSource(
    "src/constants/chains.ts",
  );
  const chainRegistry = unwrapTypeScriptExpression(
    findExportedVariableInitializer(chainSource, "CHAIN_PRESET_I18N_KEYS"),
  );
  if (!ts.isArrayLiteralExpression(chainRegistry)) {
    throw new Error("CHAIN_PRESET_I18N_KEYS must remain a static array.");
  }
  for (const element of chainRegistry.elements) {
    if (
      !ts.isStringLiteral(element) &&
      !ts.isNoSubstitutionTemplateLiteral(element)
    ) {
      throw new Error(
        "CHAIN_PRESET_I18N_KEYS may contain only static strings.",
      );
    }
    keys.add(element.text);
  }

  const { sourceFile: routerSource } = parseTypeScriptSource(
    "src/router/index.ts",
  );
  const navRegistry = findExportedVariableInitializer(
    routerSource,
    "APP_NAV_I18N_KEYS",
  );
  const registryProperties = new Set<string>();
  const visitRegistryExpression = (node: ts.Node) => {
    if (ts.isPropertyAccessExpression(node)) {
      registryProperties.add(node.name.text);
    }
    ts.forEachChild(node, visitRegistryExpression);
  };
  visitRegistryExpression(navRegistry);
  for (const requiredProperty of [
    "labelKey",
    "titleKey",
    "subtitleKey",
    "navLabelKey",
  ]) {
    if (!registryProperties.has(requiredProperty)) {
      throw new Error(
        `APP_NAV_I18N_KEYS must collect ${requiredProperty} values.`,
      );
    }
  }

  const navKeyProperties = new Set([
    "labelKey",
    "titleKey",
    "subtitleKey",
    "navLabelKey",
  ]);
  const visitRouterSource = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) &&
      ((ts.isIdentifier(node.name) && navKeyProperties.has(node.name.text)) ||
        (ts.isStringLiteral(node.name) && navKeyProperties.has(node.name.text)))
    ) {
      const initializer = unwrapTypeScriptExpression(node.initializer);
      if (
        ts.isStringLiteral(initializer) ||
        ts.isNoSubstitutionTemplateLiteral(initializer)
      ) {
        keys.add(initializer.text);
      }
    }
    ts.forEachChild(node, visitRouterSource);
  };
  visitRouterSource(routerSource);
  return [...keys];
};

const collectTranslationKeys = (): string[] => {
  const sourceRoot = path.resolve(process.cwd(), "src");
  const sourceExtensions = new Set([".ts", ".vue"]);
  const keys = new Set<string>();

  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const filePath = path.join(dir, name);
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        walk(filePath);
        continue;
      }
      if (!sourceExtensions.has(path.extname(filePath))) {
        continue;
      }
      if (filePath.includes(`${path.sep}i18n${path.sep}`)) {
        continue;
      }
      const content = fs.readFileSync(filePath, "utf8");
      for (const match of content.matchAll(/\bt\(\s*["']([^"']+)["']/g)) {
        keys.add(match[1]);
      }
      for (const match of content.matchAll(
        /\b(?:titleKey|subtitleKey|navLabelKey|labelKey|descriptionKey)\s*:\s*["']([^"']+)["']/g,
      )) {
        keys.add(match[1]);
      }
    }
  };

  walk(sourceRoot);
  RUNTIME_TRANSLATION_KEY_REGISTRIES.forEach((registry) => {
    registry.forEach((key) => keys.add(key));
  });
  collectStaticRegistryKeys().forEach((key) => keys.add(key));
  return [...keys].sort((a, b) => a.localeCompare(b));
};

type StaticTemplateCopy = {
  filePath: string;
  line: number;
  kind: "text" | "placeholder" | "aria-label" | "title" | "alt";
  value: string;
};

const STATIC_COPY_ATTRIBUTE_NAMES = new Set([
  "placeholder",
  "aria-label",
  "title",
  "alt",
]);

// These exact values are visible protocol versions, route paths, or schema
// field names at these exact call sites. Keying by file and copy kind prevents
// the same word from excusing ordinary UI copy elsewhere.
const STATIC_TECHNICAL_COPY_ALLOWLIST = new Set([
  "src/views/ExploreView.vue|text|v",
  "src/views/SoraCloudView.vue|text|SoraCloud · HF lease v1",
  "src/views/SoraCloudView.vue|text|GET",
  "src/views/SoraCloudView.vue|text|POST",
  "src/views/SoraCloudView.vue|text|/v1/soracloud/hf/lease/status",
  "src/views/SoraCloudView.vue|text|/v1/soracloud/hf/lease/join",
  "src/views/SoraCloudView.vue|text|/v1/soracloud/hf/lease/leave",
  "src/views/SoraCloudView.vue|text|/v1/soracloud/hf/lease/renew",
  "src/views/SoraCloudView.vue|placeholder|namespace/repository",
  "src/views/SoraCloudView.vue|placeholder|model_service",
  "src/views/SoraCloudView.vue|placeholder|agent_apartment",
  "src/views/SoraCloudView.vue|placeholder|1",
  "src/views/SoraCloudView.vue|text|HF",
  "src/views/SoraCloudView.vue|text|chainId",
  "src/views/SoraCloudView.vue|text|NetworkId",
]);

const normalizeStaticCopy = (value: string) =>
  value.replace(/\s+/g, " ").trim();

const staticBoundLiteral = (expression: string): string | null => {
  const normalized = expression.trim();
  const match = normalized.match(/^(["'`])([\s\S]*)\1$/);
  if (!match || match[2].includes("${")) {
    return null;
  }
  return match[2];
};

const collectStaticTemplateCopy = (): StaticTemplateCopy[] => {
  const sourceRoot = path.resolve(process.cwd(), "src");
  const entries: StaticTemplateCopy[] = [];

  const addEntry = (
    filePath: string,
    templateLine: number,
    nodeLine: number,
    kind: StaticTemplateCopy["kind"],
    rawValue: string,
  ) => {
    const value = normalizeStaticCopy(rawValue);
    if (!/[\p{L}\p{N}]/u.test(value)) {
      return;
    }
    entries.push({
      filePath,
      line: templateLine + nodeLine - 1,
      kind,
      value,
    });
  };

  const visitNode = (
    node: TemplateChildNode,
    filePath: string,
    templateLine: number,
  ) => {
    switch (node.type) {
      case NodeTypes.TEXT:
        addEntry(
          filePath,
          templateLine,
          node.loc.start.line,
          "text",
          node.content,
        );
        break;
      case NodeTypes.ELEMENT:
        for (const prop of node.props) {
          if (
            prop.type === NodeTypes.ATTRIBUTE &&
            STATIC_COPY_ATTRIBUTE_NAMES.has(prop.name) &&
            prop.value
          ) {
            addEntry(
              filePath,
              templateLine,
              prop.loc.start.line,
              prop.name as StaticTemplateCopy["kind"],
              prop.value.content,
            );
            continue;
          }
          if (
            prop.type === NodeTypes.DIRECTIVE &&
            prop.name === "bind" &&
            prop.arg?.type === NodeTypes.SIMPLE_EXPRESSION &&
            STATIC_COPY_ATTRIBUTE_NAMES.has(prop.arg.content) &&
            prop.exp?.type === NodeTypes.SIMPLE_EXPRESSION
          ) {
            const value = staticBoundLiteral(prop.exp.content);
            if (value !== null) {
              addEntry(
                filePath,
                templateLine,
                prop.loc.start.line,
                prop.arg.content as StaticTemplateCopy["kind"],
                value,
              );
            }
          }
        }
        node.children.forEach((child) =>
          visitNode(child, filePath, templateLine),
        );
        break;
      case NodeTypes.IF:
        node.branches.forEach((branch) => {
          branch.children.forEach((child) =>
            visitNode(child, filePath, templateLine),
          );
        });
        break;
      case NodeTypes.FOR:
        node.children.forEach((child) =>
          visitNode(child, filePath, templateLine),
        );
        break;
      default:
        break;
    }
  };

  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir)) {
      const filePath = path.join(dir, name);
      const stat = fs.statSync(filePath);
      if (stat.isDirectory()) {
        walk(filePath);
        continue;
      }
      if (path.extname(filePath) !== ".vue") {
        continue;
      }
      const source = fs.readFileSync(filePath, "utf8");
      const { descriptor, errors } = parseSfc(source, { filename: filePath });
      if (errors.length) {
        throw new Error(`Could not parse ${filePath}: ${errors.join("\n")}`);
      }
      if (!descriptor.template) {
        continue;
      }
      const template = parseVueTemplate(descriptor.template.content, {
        comments: false,
      });
      template.children.forEach((node) =>
        visitNode(node, filePath, descriptor.template?.loc.start.line ?? 1),
      );
    }
  };

  walk(sourceRoot);
  return entries;
};

const relativeSourcePath = (filePath: string) =>
  path.relative(process.cwd(), filePath).split(path.sep).join("/");

const staticTemplateCopyKey = ({ filePath, kind, value }: StaticTemplateCopy) =>
  `${relativeSourcePath(filePath)}|${kind}|${value}`;

const HISTORICAL_LOCALES = ["egy-Egyp", "akk-Xsux"] as const;
const isHistoricalLocale = (locale: (typeof SUPPORTED_LOCALES)[number]) =>
  HISTORICAL_LOCALES.some((historicalLocale) => historicalLocale === locale);
const MODERN_NON_ENGLISH_LOCALES = SUPPORTED_LOCALES.filter(
  (locale) => locale !== "en-US" && !isHistoricalLocale(locale),
);
const GLOBAL_ENGLISH_IDENTITY_ALLOWLIST = new Set([
  // Locale-neutral punctuation, numerals, and value/unit layouts.
  "—",
  "{amount} {asset}",
  "{unit} --",
  "{unit} {amount}",
  "{value} ms",
  "{value} s",
  "{value} sec",
  "{value}%",
  "0",
  // Published protocol/schema labels whose spelling is copy-sensitive.
  "ABI hash (32-byte hex)",
  "Asset Definition ID",
  "Fee asset ID",
  "Genesis hash",
  "Gini",
  "HHI",
  "I105 prefix",
  // Product, network, and protocol names.
  "Iroha Wallet",
  "IrohaConnect",
  "Kaigi",
  "Lane",
  "MINAMOTO Mainnet",
  "Nakamoto 51",
  "NetworkId",
  "Peer ID",
  "Plan ID",
  "Relay",
  "Relay token",
  "Sora VPN",
  "SoraCloud",
  "Staking",
  "TAIRA Testnet",
  "Torii",
  "Torii URL",
  "Tunnel MTU",
  "VPN",
]);
const LOCALE_ENGLISH_IDENTITY_ALLOWLIST = {
  "az-AZ": new Set(["Referendum"]),
  "cs-CZ": new Set(["Max", "Offline", "Referendum"]),
  "de-DE": new Set([
    "Alias",
    "Block {height}",
    "Controller",
    "Max",
    "Offline",
    "Pause",
    "Referendum",
    "Standard",
    "Status",
    "Validator",
  ]),
  "es-ES": new Set(["{count} total", "Alias"]),
  "fi-FI": new Set(["Alias"]),
  "fr-FR": new Set([
    "{count} total",
    "Alias",
    "Commission (bps)",
    "Concentration",
    "Consensus",
    "Distribution",
    "Microphone",
    "Page {page}", // French uses the same word and page-number syntax.
    "Pause",
  ]),
  "hu-HU": new Set(["Max", "Offline"]),
  "id-ID": new Set(["Alias", "Domain", "Referendum", "Validator"]),
  "it-IT": new Set([
    "Alias",
    "Camera",
    "Camera {number}",
    "Controller",
    "Endpoint offline",
    "Governance",
    "Standard",
  ]),
  "ms-MY": new Set(["Alias", "Domain", "Referendum", "Status"]),
  "nb-NO": new Set([
    "Alias",
    "Pause",
    "Send",
    "Standard",
    "Status",
    "Validator",
  ]),
  "nl-NL": new Set([
    "Alias",
    "Camera {number}",
    "Consensus",
    "Controller",
    "Max",
    "Offline",
    "Pool",
    "Referendum",
    "Standard",
    "Status",
    "Validator",
    "Warm",
  ]),
  "pl-PL": new Set(["Referendum"]),
  "pt-PT": new Set(["Alias"]),
  "sl-SI": new Set(["Referendum", "Standard", "Validator"]),
  "vi-VN": new Set(["Camera {number}"]),
} satisfies Partial<
  Record<(typeof SUPPORTED_LOCALES)[number], ReadonlySet<string>>
>;
const localeIdentityKey = (locale: string, key: string) =>
  `${locale}\u0000${key}`;
const HISTORICAL_SCRIPTS = {
  "egy-Egyp": /\p{Script=Egyptian_Hieroglyphs}/u,
  "akk-Xsux": /\p{Script=Cuneiform}/u,
} as const;
const SEMANTIC_CONNECTORS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "from",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "to",
  "via",
  "with",
]);
const LATIN_OR_MACHINE_TOKEN_PATTERN =
  /https?:\/\/[^\s]+|\/v\d+\/[^\s]+|[A-Za-z][A-Za-z0-9]*(?:[-_.:/+@#][A-Za-z0-9]+)*/g;

const getTemplateParameters = (text: string): string[] =>
  [...text.matchAll(/\{([\w]+)\}/g)].map((match) => match[1]).sort();

const getVisibleLatinOrMachineTokens = (text: string): string[] =>
  text.replace(/\{[\w]+\}/g, "").match(LATIN_OR_MACHINE_TOKEN_PATTERN) ?? [];

const sourceNeedsNativeScript = (text: string): boolean =>
  getVisibleLatinOrMachineTokens(text).some(
    (token) =>
      !isHistoricalTechnicalToken(token) &&
      !SEMANTIC_CONNECTORS.has(token.toLowerCase()),
  );

describe("i18n messages", () => {
  it("falls back to key text and interpolates params", () => {
    expect(translate("en-US", "Hello {name}", { name: "Alice" })).toBe(
      "Hello Alice",
    );
    expect(translate("ja-JP", "Iroha Points")).toBe("Irohaポイント");
    expect(translate("ru-RU", "Iroha Points")).toBe("Ироха Очки");
    expect(translate("zh-CN", "Amount (XOR)")).toBe("金额（XOR）");
    expect(translate("ar-SA", "SORA Parliament")).toBe("برلمان SORA");
    expect(translate("fa-IR", "SORA Parliament")).toBe("پارلمان SORA");
    expect(translate("he-IL", "SORA Parliament")).toBe("פרלמנט SORA");
    expect(translate("ur-PK", "SORA Parliament")).toBe("سورا پارلیمنٹ");
    expect(translate("ar-SA", "Torii control deck")).toBe("لوحة تحكم Torii");
    expect(translate("ur-PK", "Torii control deck")).toBe("Torii کنٹرول ڈیک");
    expect(translate("ja-JP", "Share QR or Account ID")).toContain("I105");
    expect(translate("hi-IN", "I105")).toBe("I105");
    expect(
      translate(
        "en-US",
        "Canonical I105 account IDs are compact literals and may look like 6cmz..., not i105:.",
      ),
    ).toContain("testu...");
    expect(
      translate(
        "ko-KR",
        "referendumId is required before submitting a ballot.",
      ),
    ).toContain("referendumId");
  });

  it("overrides broken TAIRA chrome strings in manual locale tables", () => {
    expect(translate("ja-JP", "TAIRA connection ready")).toBe(
      "TAIRA接続準備完了",
    );
    expect(translate("ja-JP", "Open Taira Explorer")).toBe(
      "TAIRA Explorerを開く",
    );
    expect(translate("zh-CN", "TAIRA locked")).toBe("TAIRA 已锁定");
    expect(translate("zh-CN", "TAIRA Torii ready")).toBe("TAIRA Torii 已就绪");
    expect(translate("zh-CN", "Open Taira Explorer")).toBe(
      "打开 TAIRA Explorer",
    );
    expect(translate("zh-TW", "TAIRA locked")).toBe("TAIRA 已鎖定");
    expect(translate("zh-TW", "TAIRA Torii ready")).toBe("TAIRA Torii 已就緒");
    expect(translate("zh-TW", "Open Taira Explorer")).toBe(
      "開啟 TAIRA Explorer",
    );
  });

  it("translates wallet-first runtime status keys", () => {
    expect(translate("en-US", "Set up network and wallet first.")).toBe(
      "Set up network and wallet first.",
    );
    expect(
      hasDirectLocaleTranslation("nl-NL", "Set up network and wallet first."),
    ).toBe(true);
    expect(translate("nl-NL", "Set up network and wallet first.")).not.toBe(
      "Set up network and wallet first.",
    );
    expect(translate("en-US", "Create on-chain account")).toBe(
      "Authority-only registration",
    );
    expect(translate("ja-JP", "Create on-chain account")).not.toBe(
      "Authority-only registration",
    );
    expect(
      translate(
        "en-US",
        "This wallet is saved locally. If the account is not live on-chain yet, balances and transfers can stay empty until it is funded or otherwise created on-chain.",
      ),
    ).toBe(
      "This wallet is local only. Balances stay empty until it is funded or otherwise created on-chain.",
    );
  });

  it("uses consistent Japanese wallet and recovery terminology", () => {
    for (const [key, value] of [
      ["Send", "送金"],
      ["Receive", "受け取り"],
      ["Recipient", "送金先"],
      ["Amount", "金額"],
      ["Available balance", "利用可能な残高"],
      ["Close", "閉じる"],
      ["Recovery Phrase", "リカバリーフレーズ"],
      ["Torii", "Torii"],
    ]) {
      expect(translate("ja-JP", key)).toBe(value);
    }
    expect(
      translate("ja-JP", "Recovery phrase must contain 12 or 24 words."),
    ).toContain("12単語");
    expect(translate("ja-JP", "No response from Torii.")).toBe(
      "Toriiから応答がありません。",
    );
    expect(translate("egy-Egyp", "Dark")).not.toBe(
      translate("egy-Egyp", "Light"),
    );
    expect(translate("akk-Xsux", "Dark")).not.toBe(
      translate("akk-Xsux", "Light"),
    );
  });

  it("validates locale support", () => {
    expect(isSupportedLocale("en-US")).toBe(true);
    expect(isSupportedLocale("ar-SA")).toBe(true);
    expect(isSupportedLocale("akk-Xsux")).toBe(true);
    expect(isSupportedLocale("egy-Egyp")).toBe(true);
    expect(isSupportedLocale("fr-FR")).toBe(true);
    expect(isSupportedLocale("ja-JP")).toBe(true);
    expect(isSupportedLocale("pt-PT")).toBe(true);
    expect(isSupportedLocale("ru-RU")).toBe(true);
    expect(isSupportedLocale("ko-KR")).toBe(true);
    expect(isSupportedLocale("uk-UA")).toBe(true);
    expect(isSupportedLocale("ur-PK")).toBe(true);
    expect(isSupportedLocale("zh-CN")).toBe(true);
    expect(isSupportedLocale("zh-TW")).toBe(true);
    expect(isSupportedLocale("xx-YY")).toBe(false);
  });

  it("exposes locale writing direction helpers", () => {
    expect(getLocaleDirection("en-US")).toBe("ltr");
    expect(getLocaleDirection("ja-JP")).toBe("ltr");
    expect(getLocaleDirection("egy-Egyp")).toBe("ltr");
    expect(getLocaleDirection("akk-Xsux")).toBe("ltr");
    expect(getLocaleDirection("ar-SA")).toBe("rtl");
    expect(getLocaleDirection("he-IL")).toBe("rtl");
    expect(getLocaleDirection("ur-PK")).toBe("rtl");
    expect(isRtlLocale("fa-IR")).toBe(true);
    expect(isRtlLocale("egy-Egyp")).toBe(false);
    expect(isRtlLocale("akk-Xsux")).toBe(false);
    expect(isRtlLocale("ru-RU")).toBe(false);
  });

  it("detects preferred locale from browser settings", () => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValue("ja-JP");
    const languagesSpy = vi
      .spyOn(window.navigator, "languages", "get")
      .mockReturnValue(["ja-JP", "en-US"]);

    expect(detectPreferredLocale()).toBe("ja-JP");

    languageSpy.mockRestore();
    languagesSpy.mockRestore();
  });

  it("maps language prefixes to supported locales", () => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValue("xx-YY");
    const languagesSpy = vi
      .spyOn(window.navigator, "languages", "get")
      .mockReturnValue(["zh-Hans", "ru", "en-US"]);

    expect(detectPreferredLocale()).toBe("zh-CN");

    languageSpy.mockRestore();
    languagesSpy.mockRestore();
  });

  it("maps traditional chinese and hebrew legacy prefixes", () => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValue("zh-Hant-HK");
    const languagesSpy = vi
      .spyOn(window.navigator, "languages", "get")
      .mockReturnValue(["iw-IL", "en-US"]);

    expect(detectPreferredLocale()).toBe("zh-TW");

    languageSpy.mockRestore();
    languagesSpy.mockRestore();
  });

  it("maps legacy hebrew prefix from navigator languages", () => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValue("xx-YY");
    const languagesSpy = vi
      .spyOn(window.navigator, "languages", "get")
      .mockReturnValue(["iw-IL", "en-US"]);

    expect(detectPreferredLocale()).toBe("he-IL");

    languageSpy.mockRestore();
    languagesSpy.mockRestore();
  });

  it("maps urdu prefix from navigator languages", () => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValue("xx-YY");
    const languagesSpy = vi
      .spyOn(window.navigator, "languages", "get")
      .mockReturnValue(["ur-IN", "en-US"]);

    expect(detectPreferredLocale()).toBe("ur-PK");

    languageSpy.mockRestore();
    languagesSpy.mockRestore();
  });

  it.each([
    ["egy", "egy-Egyp"],
    ["akk", "akk-Xsux"],
  ] as const)("maps the %s language prefix", (language, expected) => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValue("xx-YY");
    const languagesSpy = vi
      .spyOn(window.navigator, "languages", "get")
      .mockReturnValue([language, "en-US"]);

    expect(detectPreferredLocale()).toBe(expected);

    languageSpy.mockRestore();
    languagesSpy.mockRestore();
  });

  it("uses semantic native-script labels for core historical-locale actions", () => {
    const egyptian = {
      Wallet: "𓉐𓌉",
      Send: "𓊄𓃀𓂻",
      Receive: "𓊏𓊪𓂡",
    } as const;
    const oldAkkadian = {
      Wallet: "𒋢𒇻𒌒 · 𒆬𒌓",
      Send: "𒌅𒌴𒁕",
      Receive: "𒈠𒄩𒊒𒌝",
    } as const;

    for (const [key, value] of Object.entries(egyptian)) {
      expect(translate("egy-Egyp", key)).toBe(value);
      expect(value).toMatch(/\p{Script=Egyptian_Hieroglyphs}/u);
      expect(value).not.toMatch(/[A-Za-z]/u);
    }
    for (const [key, value] of Object.entries(oldAkkadian)) {
      expect(translate("akk-Xsux", key)).toBe(value);
      expect(value).toMatch(/\p{Script=Cuneiform}/u);
      expect(value).not.toMatch(/[A-Za-z]/u);
    }

    expect(translate("egy-Egyp", "Torii URL")).toBe("Torii URL");
    expect(translate("akk-Xsux", "Torii URL")).toBe("Torii URL");
  });

  it("keeps modern Old Akkadian concepts distinct through poetic rubrics", () => {
    expect(translate("akk-Xsux", "Account")).toBe("𒁾 · 𒋃");
    expect(translate("akk-Xsux", "Network")).toBe("𒆜𒈨𒌍 · 𒊏𒅗𒋧");
    expect(translate("akk-Xsux", "Private")).toBe("𒆷 𒄿𒈾 𒅆 𒊭 𒌦");
    expect(translate("akk-Xsux", "Finality lag")).toContain("𒄀𒉡𒌝 𒌋 𒂵𒈨𒊒𒌝");
    expect(translate("akk-Xsux", "Subscriptions")).toBe("𒊭𒅗𒇻𒌝 · 𒁄");

    const semanticContrasts = [
      "Private",
      "Offline",
      "Unavailable",
      "Error",
      "Finality lag",
    ].map((key) => translate("akk-Xsux", key));
    expect(new Set(semanticContrasts).size).toBe(semanticContrasts.length);
  });

  it("covers every natural-language catalog token with a reviewed Old Akkadian gloss", () => {
    const missing = HISTORICAL_UI_TRANSLATION_KEYS.flatMap((key) => {
      const english = translate("en-US", key);
      return getUntranslatedOldAkkadianTokens(english).map(
        (token) => `${key}: ${token}`,
      );
    });

    expect(missing).toEqual([]);
  });

  it("materializes every historical UI key without silent English fallback", () => {
    expect(LOCALE_LABELS["egy-Egyp"]).toMatch(HISTORICAL_SCRIPTS["egy-Egyp"]);
    expect(LOCALE_LABELS["akk-Xsux"]).toMatch(HISTORICAL_SCRIPTS["akk-Xsux"]);

    const allUiKeys = new Set([
      ...HISTORICAL_UI_TRANSLATION_KEYS,
      ...collectTranslationKeys(),
    ]);

    for (const locale of HISTORICAL_LOCALES) {
      for (const key of allUiKeys) {
        const english = translate("en-US", key);
        const translated = translate(locale, key);

        expect(hasLocaleTranslation(locale, key), `${locale}: ${key}`).toBe(
          true,
        );
        expect(
          getTemplateParameters(translated),
          `${locale} must preserve parameters for ${key}`,
        ).toEqual(getTemplateParameters(english));

        const unsupportedLatin = getVisibleLatinOrMachineTokens(
          translated,
        ).filter((token) => !isHistoricalTechnicalToken(token));
        expect(
          unsupportedLatin,
          `${locale} leaked English for ${key}: ${translated}`,
        ).toEqual([]);

        if (sourceNeedsNativeScript(english)) {
          expect(
            translated,
            `${locale} needs native-script semantics for ${key}`,
          ).toMatch(HISTORICAL_SCRIPTS[locale]);
          expect(translated, `${locale} fell back on ${key}`).not.toBe(english);
        }
      }
    }

    expect(
      hasLocaleTranslation("egy-Egyp", "Unregistered English sentinel"),
    ).toBe(false);
    expect(
      hasLocaleTranslation("akk-Xsux", "Unregistered English sentinel"),
    ).toBe(false);
  });

  it("requires direct locale-owned copy for every modern UI key", () => {
    const keys = collectTranslationKeys();
    const failures: string[] = [];

    for (const locale of MODERN_NON_ENGLISH_LOCALES) {
      // This deliberately checks the locale-owned table only. The shared
      // English runtime fallback keeps rendering resilient, but is not proof
      // that a locale is complete.
      const missing = keys.filter(
        (key) => !hasDirectLocaleTranslation(locale, key),
      );
      if (missing.length) {
        const preview = missing.slice(0, 40);
        const remainder = missing.length - preview.length;
        failures.push(
          `${locale} (${missing.length}): ${preview.join(", ")}${remainder ? `, … +${remainder} more` : ""}`,
        );
      }
    }

    expect(
      failures.length,
      `Direct locale translations are missing:\n${failures.join("\n")}`,
    ).toBe(0);
  });

  it("rejects accidental English identities in modern locale copy", () => {
    const keys = collectTranslationKeys();
    const failures: string[] = [];
    const usedGlobalAllowances = new Set<string>();
    const usedLocaleAllowances = new Set<string>();
    const expectedLocaleAllowances = new Set(
      Object.entries(LOCALE_ENGLISH_IDENTITY_ALLOWLIST).flatMap(
        ([locale, allowedKeys]) =>
          [...allowedKeys].map((key) => localeIdentityKey(locale, key)),
      ),
    );

    for (const locale of MODERN_NON_ENGLISH_LOCALES) {
      const localeAllowlist =
        locale in LOCALE_ENGLISH_IDENTITY_ALLOWLIST
          ? LOCALE_ENGLISH_IDENTITY_ALLOWLIST[
              locale as keyof typeof LOCALE_ENGLISH_IDENTITY_ALLOWLIST
            ]
          : undefined;
      for (const key of keys) {
        const english = translate("en-US", key);
        const translated = translate(locale, key);
        if (translated !== english) {
          continue;
        }
        if (GLOBAL_ENGLISH_IDENTITY_ALLOWLIST.has(key)) {
          usedGlobalAllowances.add(key);
          continue;
        }
        if (localeAllowlist?.has(key)) {
          usedLocaleAllowances.add(localeIdentityKey(locale, key));
          continue;
        }
        failures.push(`${locale}: ${key}`);
      }
    }

    expect(
      failures.length,
      `Modern locale copy still equals English:\n${failures.join("\n")}`,
    ).toBe(0);
    expect(
      [...GLOBAL_ENGLISH_IDENTITY_ALLOWLIST].filter(
        (key) => !usedGlobalAllowances.has(key),
      ),
      "Remove stale global English-identity allowances.",
    ).toEqual([]);
    expect(
      [...expectedLocaleAllowances].filter(
        (key) => !usedLocaleAllowances.has(key),
      ),
      "Remove stale locale-specific English-identity allowances.",
    ).toEqual([]);
  });

  it("keeps every generated locale matrix aligned with the supported locales", () => {
    const expectedLocales = [...MODERN_NON_ENGLISH_LOCALES].sort();
    const catalogs = [
      {
        keys: COMPLETE_UI_BASE_KEYS,
        english: COMPLETE_UI_BASE_ENGLISH_VALUES,
        translations: COMPLETE_UI_BASE_TRANSLATIONS,
      },
      {
        keys: COMPLETE_UI_DELTA_KEYS,
        english: COMPLETE_UI_DELTA_ENGLISH_VALUES,
        translations: COMPLETE_UI_DELTA_TRANSLATIONS,
      },
    ];

    for (const catalog of catalogs) {
      expect(new Set(catalog.keys).size).toBe(catalog.keys.length);
      expect(catalog.english).toHaveLength(catalog.keys.length);
      expect(Object.keys(catalog.translations).sort()).toEqual(expectedLocales);
      for (const locale of expectedLocales) {
        const table =
          catalog.translations[locale as keyof typeof catalog.translations];
        expect(Object.keys(table)).toEqual([...catalog.keys]);
      }
    }
  });

  it("preserves exact interpolation parameters in every supported locale", () => {
    const failures: string[] = [];

    for (const key of collectTranslationKeys()) {
      const expected = getTemplateParameters(translate("en-US", key));
      for (const locale of SUPPORTED_LOCALES) {
        const actual = getTemplateParameters(translate(locale, key));
        if (actual.join("\u0000") !== expected.join("\u0000")) {
          failures.push(
            `${locale}: ${key} expected {${expected.join(", ")}} but found {${actual.join(", ")}}`,
          );
        }
      }
    }

    expect(
      failures.length,
      `Interpolation parameter mismatches:\n${failures.join("\n")}`,
    ).toBe(0);
  });

  it("rejects blank translations and damaged placeholder markers", () => {
    const damagedPlaceholderMarker = /@@(?:PH|ПХ)_\d+@@/iu;
    const failures: string[] = [];

    for (const key of collectTranslationKeys()) {
      for (const locale of SUPPORTED_LOCALES) {
        const translated = translate(locale, key);
        if (!translated.trim()) {
          failures.push(`${locale}: ${key} is blank`);
        }
        if (damagedPlaceholderMarker.test(translated)) {
          failures.push(`${locale}: ${key} contains ${translated}`);
        }
      }
    }

    expect(
      failures.length,
      `Invalid translation output:\n${failures.join("\n")}`,
    ).toBe(0);
  });

  it("uses locale-specific copy for every Quiet Sakura UI key", () => {
    const nonEnglishLocales = SUPPORTED_LOCALES.filter(
      (locale) => locale !== "en-US",
    );

    for (const locale of nonEnglishLocales) {
      for (const key of QUIET_SAKURA_TRANSLATION_KEYS) {
        const ownsTranslation = isHistoricalLocale(locale)
          ? hasLocaleTranslation(locale, key)
          : hasDirectLocaleTranslation(locale, key);
        expect(ownsTranslation).toBe(true);
        expect(
          translate(locale, key),
          `${locale} should translate ${key}`,
        ).not.toBe(key);
      }
    }
  });

  it("routes visible Vue template copy through i18n", () => {
    const entries = collectStaticTemplateCopy();
    const offenders = entries.filter(
      (entry) =>
        !STATIC_TECHNICAL_COPY_ALLOWLIST.has(staticTemplateCopyKey(entry)),
    );
    const unusedAllowlistEntries = [...STATIC_TECHNICAL_COPY_ALLOWLIST].filter(
      (key) => !entries.some((entry) => staticTemplateCopyKey(entry) === key),
    );
    const formatEntry = ({ filePath, line, kind, value }: StaticTemplateCopy) =>
      `${relativeSourcePath(filePath)}:${line} [${kind}] ${JSON.stringify(value)}`;

    expect(
      offenders.length,
      `Static user-facing template copy must use t():\n${offenders.map(formatEntry).join("\n")}`,
    ).toBe(0);
    expect(
      unusedAllowlistEntries.length,
      `Remove stale static-copy allowlist entries: ${unusedAllowlistEntries.join(", ")}`,
    ).toBe(0);
  });
});

describe("locale store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    document.documentElement.removeAttribute("lang");
    document.documentElement.removeAttribute("dir");
  });

  it("hydrates locale from storage and applies html lang attribute", async () => {
    localStorage.setItem("iroha-demo:locale", "ja-JP");

    const store = useLocaleStore();
    await store.hydrate();

    expect(store.current).toBe("ja-JP");
    expect(document.documentElement.getAttribute("lang")).toBe("ja-JP");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
  });

  it("falls back to default locale when storage is invalid", async () => {
    localStorage.setItem("iroha-demo:locale", "xx-YY");

    const store = useLocaleStore();
    await store.hydrate();

    expect(store.current).toBe(DEFAULT_LOCALE);
    expect(document.documentElement.getAttribute("lang")).toBe(DEFAULT_LOCALE);
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
  });

  it("applies rtl direction for hebrew locale", async () => {
    const store = useLocaleStore();
    await store.setLocale("he-IL");

    expect(store.current).toBe("he-IL");
    expect(document.documentElement.getAttribute("lang")).toBe("he-IL");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
  });

  it("applies rtl direction for urdu locale", async () => {
    const store = useLocaleStore();
    await store.setLocale("ur-PK");

    expect(store.current).toBe("ur-PK");
    expect(document.documentElement.getAttribute("lang")).toBe("ur-PK");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
  });

  it("exposes composable helpers bound to the active locale", async () => {
    const store = useLocaleStore();
    await store.setLocale("ja-JP");

    const { t, setLocale, n } = useAppI18n();
    expect(t("Iroha Points")).toBe("Irohaポイント");
    expect(n(1234)).not.toBe("");

    await setLocale("en-US");
    expect(t("Iroha Points")).toBe(translate("en-US", "Iroha Points"));
  });
});
