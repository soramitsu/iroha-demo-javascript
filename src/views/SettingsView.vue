<template>
  <div class="settings-shell">
    <section class="settings-card" aria-labelledby="settings-network-status">
      <header class="settings-status">
        <span
          class="network-status-dot"
          :class="`is-${networkTone}`"
          aria-hidden="true"
        ></span>
        <h2 id="settings-network-status" data-testid="settings-network-status">
          {{ networkSummary }}
        </h2>
      </header>

      <div class="settings-rows">
        <div class="settings-row">
          <div class="settings-row-copy">
            <label class="settings-row-label" for="settings-network-select">
              {{ t("Network") }}
            </label>
            <p v-if="activePreset" class="settings-row-hint">
              {{ t(activePreset.description) }}
            </p>
            <p v-else class="settings-row-hint mono" translate="no">
              {{ currentEndpoint }}
            </p>
          </div>
          <select
            id="settings-network-select"
            class="settings-row-control"
            data-testid="network-profile-select"
            :value="activePreset?.id ?? CUSTOM_NETWORK_PROFILE_ID"
            @change="handleNetworkProfileChange"
          >
            <option v-if="!activePreset" :value="CUSTOM_NETWORK_PROFILE_ID">
              {{ t("Custom endpoint") }}
            </option>
            <option
              v-for="preset in CHAIN_PRESETS"
              :key="preset.id"
              :value="preset.id"
            >
              {{ t(preset.label) }}
            </option>
          </select>
        </div>

        <div class="settings-row">
          <div class="settings-row-copy">
            <label class="settings-row-label" for="settings-locale-select">
              {{ t("Language") }}
            </label>
          </div>
          <select
            id="settings-locale-select"
            class="settings-row-control"
            data-testid="locale-select"
            :aria-label="languageControlLabel"
            :value="localeStore.current"
            @change="handleLocaleChange"
          >
            <option
              v-for="option in localeOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </div>

        <div class="settings-row">
          <div class="settings-row-copy">
            <label class="settings-row-label" for="settings-appearance-select">
              {{ t("Appearance") }}
            </label>
            <p v-if="theme.error" class="settings-row-error" role="alert">
              {{ t(theme.error) }}
            </p>
          </div>
          <select
            id="settings-appearance-select"
            class="settings-row-control"
            data-testid="appearance-select"
            :value="theme.preference"
            :disabled="theme.saving"
            @change="handleAppearanceChange"
          >
            <option value="system">{{ t("System") }}</option>
            <option value="light">{{ t("Light") }}</option>
            <option value="dark">{{ t("Dark") }}</option>
          </select>
        </div>

        <RouterLink
          v-if="session.hasAccount && networkHub"
          :to="networkHub.to"
          class="settings-row settings-link-row"
          data-testid="settings-network-details-link"
        >
          <span class="settings-row-copy">
            <span class="settings-row-label">{{ t("Network details") }}</span>
            <span class="settings-row-hint">
              {{ t(networkHub.subtitleKey) }}
            </span>
          </span>
          <AppIcon name="chevron" class="settings-link-chevron" />
        </RouterLink>
      </div>

      <details class="settings-advanced technical-details">
        <summary>{{ t("Advanced") }}</summary>
        <div class="settings-advanced-body">
          <section
            class="settings-server"
            aria-labelledby="settings-server-heading"
          >
            <header class="settings-heading">
              <div>
                <h3 id="settings-server-heading">
                  {{ t("Network connection") }}
                </h3>
                <p class="helper">
                  {{
                    t(
                      "Choose the server used to connect your wallet to the network.",
                    )
                  }}
                </p>
              </div>
              <button
                type="button"
                class="ghost settings-reset"
                :disabled="checkingEndpoint || isDefaultEndpoint"
                @click="handleResetEndpoint"
              >
                {{ t("Reset to default") }}
              </button>
            </header>

            <form
              class="settings-form"
              :aria-busy="checkingEndpoint"
              @submit.prevent="handleCheckAndSaveEndpoint"
            >
              <label class="settings-endpoint-field">
                {{ t("Server address") }}
                <input
                  id="settings-torii-url"
                  ref="endpointInputRef"
                  v-model.trim="endpointDraft"
                  data-testid="settings-torii-url-input"
                  type="url"
                  name="toriiUrl"
                  autocomplete="url"
                  spellcheck="false"
                  translate="no"
                  aria-describedby="settings-endpoint-status settings-endpoint-error"
                  :aria-invalid="Boolean(errorMessage)"
                />
                <span class="field-hint">
                  {{
                    t(
                      "The server must match your selected network before you can send funds.",
                    )
                  }}
                </span>
              </label>
              <button
                type="submit"
                class="settings-primary"
                data-ui-primary-action
                :disabled="checkingEndpoint"
              >
                {{ checkingEndpoint ? t("Checking…") : t("Check & Save") }}
              </button>
            </form>

            <div
              class="settings-feedback"
              :class="{ 'has-feedback': statusMessage || errorMessage }"
            >
              <p
                v-if="statusMessage"
                id="settings-endpoint-status"
                class="message success"
                role="status"
                aria-live="polite"
              >
                {{ statusMessage }}
              </p>
              <p
                v-if="errorMessage"
                id="settings-endpoint-error"
                class="message error"
                role="alert"
              >
                {{ errorMessage }}
              </p>
            </div>

            <div class="settings-unchecked-save">
              <button
                type="button"
                class="secondary"
                :disabled="checkingEndpoint"
                @click="handleSaveEndpoint"
              >
                {{ t("Save without checking") }}
              </button>
            </div>
          </section>

          <dl class="settings-network-facts">
            <div>
              <dt>{{ t("Current endpoint") }}</dt>
              <dd class="mono" translate="no">{{ currentEndpoint }}</dd>
            </div>
            <div>
              <dt>{{ t("Chain ID") }}</dt>
              <dd>
                <input
                  class="settings-fact-input mono"
                  :value="session.connection.chainId"
                  type="text"
                  name="chainId"
                  autocomplete="off"
                  spellcheck="false"
                  translate="no"
                  :aria-label="t('Chain ID')"
                  readonly
                />
              </dd>
            </div>
            <div>
              <dt>{{ t("NetworkId") }}</dt>
              <dd>
                <input
                  class="settings-fact-input mono"
                  :value="session.connection.networkId"
                  type="text"
                  name="networkId"
                  autocomplete="off"
                  spellcheck="false"
                  translate="no"
                  :aria-label="t('NetworkId')"
                  readonly
                />
              </dd>
            </div>
            <div>
              <dt>{{ t("Network Prefix") }}</dt>
              <dd>
                <input
                  class="settings-fact-input mono"
                  :value="session.connection.networkPrefix"
                  type="text"
                  name="networkPrefix"
                  autocomplete="off"
                  spellcheck="false"
                  translate="no"
                  :aria-label="t('Network Prefix')"
                  readonly
                />
              </dd>
            </div>
          </dl>

          <button
            v-if="
              endpointStore.inspection?.identityStatus === 'mismatched' &&
              endpointStore.inspection.observed?.networkId &&
              endpointStore.inspection.observed.networkPrefix ===
                session.connection.networkPrefix
            "
            type="button"
            class="secondary"
            @click="confirmIdentity"
          >
            {{ t("Review") + " · " + t("NetworkId") }}
          </button>
          <dl
            v-if="endpointStore.inspection"
            class="settings-endpoint-diagnostics"
            data-testid="endpoint-diagnostics"
          >
            <div>
              <dt>{{ t("Access mode") }}</dt>
              <dd>{{ accessModeLabel }}</dd>
            </div>
            <div>
              <dt>{{ t("Chain ID") }}</dt>
              <dd class="mono" data-testid="observed-chain-id" translate="no">
                {{
                  endpointStore.inspection.observed?.chainId ||
                  t("Not observed")
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t("NetworkId") }}</dt>
              <dd class="mono" data-testid="observed-network-id" translate="no">
                {{
                  endpointStore.inspection.observed?.networkId ||
                  t("Not observed")
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t("Observed network prefix") }}</dt>
              <dd class="mono" translate="no">
                {{
                  endpointStore.inspection.observed?.networkPrefix ??
                  t("Not observed")
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t("Last checked") }}</dt>
              <dd>{{ lastCheckedLabel }}</dd>
            </div>
          </dl>
          <p
            v-if="endpointStore.inspection"
            class="message"
            :class="
              endpointStore.inspection.accessMode === 'read-write'
                ? 'success'
                : 'warning'
            "
          >
            {{ endpointStore.inspection.diagnostic.message }}
          </p>
          <section
            v-if="endpointStore.inspection"
            class="settings-feature-inventory"
            aria-labelledby="endpoint-features-heading"
          >
            <h3 id="endpoint-features-heading">
              {{ t("Endpoint write features") }}
            </h3>
            <ul>
              <li v-for="feature in endpointFeatureRows" :key="feature.key">
                <span>{{ feature.label }}</span>
                <strong :class="{ unsupported: !feature.supported }">
                  {{ feature.supported ? t("Supported") : t("Unavailable") }}
                </strong>
              </li>
            </ul>
          </section>

          <p class="settings-default-note">
            <span>{{ t("Default endpoint") }}</span>
            <span class="mono" translate="no">{{ defaultEndpoint }}</span>
          </p>
          <p v-if="session.hasAccount" class="settings-advanced-link">
            <RouterLink to="/setup">{{ t("Advanced settings") }}</RouterLink>
          </p>
        </div>
      </details>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { CHAIN_PRESETS, DEFAULT_CHAIN_PRESET } from "@/constants/chains";
import { useAppI18n } from "@/composables/useAppI18n";
import { useNetworkStatus } from "@/composables/useNetworkStatus";
import type { SupportedLocale } from "@/i18n/runtimeMessages";
import { APP_NAV_ITEMS, NETWORK_HUB_PATH } from "@/router";
import { inspectEndpoint } from "@/services/iroha";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import { useThemeStore } from "@/stores/theme";
import { getPublicAccountId } from "@/utils/accountId";
import { normalizeEndpointUrl } from "@/utils/endpoint";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";

const CUSTOM_NETWORK_PROFILE_ID = "__custom_network_profile__";

const session = useSessionStore();
const endpointStore = useEndpointStore();
const theme = useThemeStore();
const { localeStore, localeOptions, t } = useAppI18n();
const {
  activePreset,
  tone: networkTone,
  summary: networkSummary,
} = useNetworkStatus();
const defaultEndpoint = DEFAULT_CHAIN_PRESET.connection.toriiUrl;
const networkHub = APP_NAV_ITEMS.find((item) => item.to === NETWORK_HUB_PATH);

const endpointDraft = ref(session.connection.toriiUrl || defaultEndpoint);
const endpointInputRef = ref<HTMLInputElement | null>(null);
const checkingEndpoint = ref(false);
const statusMessage = ref("");
const errorMessage = ref("");
let candidateInspectionGeneration = 0;

const currentEndpoint = computed(
  () => session.connection.toriiUrl || defaultEndpoint,
);
const isDefaultEndpoint = computed(
  () => currentEndpoint.value === defaultEndpoint,
);
const accessModeLabel = computed(() => {
  switch (endpointStore.inspection?.accessMode) {
    case "read-write":
      return t("Read and write");
    case "read-only":
      return t("Read only");
    case "offline":
      return t("Offline");
    default:
      return t("Not observed");
  }
});
const lastCheckedLabel = computed(() => {
  const checkedAtMs = endpointStore.inspection?.checkedAtMs;
  return checkedAtMs
    ? new Date(checkedAtMs).toLocaleString()
    : t("Not observed");
});
const endpointFeatureRows = computed(() => {
  const features = endpointStore.inspection?.features;
  if (!features) return [];
  return [
    {
      key: "accountRegistration",
      label: t("Account registration"),
      supported: features.accountRegistration.supported,
    },
    {
      key: "assetTransfers",
      label: t("Asset transfers"),
      supported: features.assetTransfers.supported,
    },
    {
      key: "kaigiMeetings",
      label: t("Kaigi meetings"),
      supported: features.kaigiMeetings.supported,
    },
    {
      key: "governanceWrites",
      label: t("Governance writes"),
      supported: features.governanceWrites.supported,
    },
    {
      key: "stakingWrites",
      label: t("Staking writes"),
      supported: features.stakingWrites.supported,
    },
    {
      key: "subscriptionWrites",
      label: t("Subscription writes"),
      supported: features.subscriptionWrites.supported,
    },
    {
      key: "soraCloudLeases",
      label: t("SoraCloud leases"),
      supported: features.soraCloudLeases.supported,
    },
    {
      key: "vpnSessions",
      label: t("VPN sessions"),
      supported: features.vpnSessions.supported,
    },
    {
      key: "irohaConnectSessions",
      label: t("IrohaConnect sessions"),
      supported: features.irohaConnectSessions.supported,
    },
  ];
});

// Historical scripts are not readable by screen readers, so the language
// picker keeps an English accessible name while one of them is active.
const historicalLocaleAccessibleNames: Partial<
  Record<SupportedLocale, string>
> = {
  "egy-Egyp": "Ancient Egyptian",
  "akk-Xsux": "Old Akkadian",
};
const languageControlLabel = computed(() => {
  const historicalName = historicalLocaleAccessibleNames[localeStore.current];
  return historicalName ? `Language — ${historicalName}` : t("Language");
});

watch(
  () => session.connection.toriiUrl,
  (value) => {
    endpointDraft.value = value || defaultEndpoint;
  },
);

const normalizeDraftEndpoint = () => normalizeEndpointUrl(endpointDraft.value);

const clearMessages = () => {
  statusMessage.value = "";
  errorMessage.value = "";
};

const formatEndpointError = (error: unknown, fallback: string) =>
  t(toUserFacingErrorMessage(error, fallback));

const activeSessionEndpointContext = () =>
  JSON.stringify([
    session.connection.toriiUrl,
    session.connection.networkId,
    session.connection.networkPrefix,
    session.activeAccountId,
  ]);

const focusEndpointInput = () => {
  endpointInputRef.value?.focus();
};

const handleNetworkProfileChange = (event: Event) => {
  const preset = CHAIN_PRESETS.find(
    (item) => item.id === (event.target as HTMLSelectElement).value,
  );
  if (!preset) {
    return;
  }
  // A newer explicit choice supersedes any custom server still being checked.
  candidateInspectionGeneration += 1;
  checkingEndpoint.value = false;
  clearMessages();
  session.useChainProfile({ ...preset.connection });
  session.persistState();
};

const handleLocaleChange = (event: Event) => {
  void localeStore.setLocale(
    (event.target as HTMLSelectElement).value as SupportedLocale,
  );
};

const handleAppearanceChange = (event: Event) => {
  const value = (event.target as HTMLSelectElement).value;
  if (value === "system" || value === "light" || value === "dark") {
    void theme.setTheme(value);
  }
};

const applyEndpoint = (
  endpoint: string,
  expected?: {
    chainId: string;
    networkId: string;
    networkPrefix: number;
  },
) => {
  const nextConnection = expected
    ? {
        toriiUrl: endpoint,
        chainId: expected.chainId,
        networkId: expected.networkId,
        networkPrefix: expected.networkPrefix,
      }
    : { toriiUrl: endpoint };
  session.updateConnection(nextConnection);
  session.persistState();
  endpointDraft.value = session.connection.toriiUrl;
};

const expectedContextForEndpoint = (endpoint: string) => {
  const preset = CHAIN_PRESETS.find(
    (candidate) =>
      normalizeEndpointUrl(candidate.connection.toriiUrl) === endpoint,
  );
  return {
    toriiUrl: endpoint,
    chainId: preset?.connection.chainId ?? session.connection.chainId,
    networkId: preset?.connection.networkId ?? session.connection.networkId,
    networkPrefix:
      preset?.connection.networkPrefix ?? session.connection.networkPrefix,
    accountId:
      getPublicAccountId(
        session.activeAccount,
        preset?.connection.networkPrefix ?? session.connection.networkPrefix,
      ) || undefined,
  };
};

const confirmIdentity = async () => {
  const inspection = endpointStore.inspection;
  if (
    !inspection?.observed?.networkId ||
    inspection.toriiUrl !== session.connection.toriiUrl
  )
    return;
  try {
    await window.iroha.confirmEndpointIdentity(
      inspection.toriiUrl,
      inspection.observed.networkId,
    );
    const result = await endpointStore.inspect(session.connection);
    if (result?.identityStatus === "matched" && result.observed?.networkId) {
      applyEndpoint(result.toriiUrl, {
        ...session.connection,
        networkId: result.observed.networkId,
      });
    }
  } catch (error) {
    errorMessage.value = formatEndpointError(
      error,
      t("Unable to inspect endpoint identity."),
    );
  }
};

const handleSaveEndpoint = () => {
  candidateInspectionGeneration += 1;
  checkingEndpoint.value = false;
  clearMessages();
  try {
    applyEndpoint(normalizeDraftEndpoint());
    endpointStore.invalidate();
    statusMessage.value = t("Endpoint saved.");
  } catch (error) {
    errorMessage.value = formatEndpointError(
      error,
      t("Enter a valid Torii endpoint URL."),
    );
    focusEndpointInput();
  }
};

const handleResetEndpoint = () => {
  candidateInspectionGeneration += 1;
  checkingEndpoint.value = false;
  clearMessages();
  applyEndpoint(defaultEndpoint, {
    chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
    networkId: DEFAULT_CHAIN_PRESET.connection.networkId,
    networkPrefix: DEFAULT_CHAIN_PRESET.connection.networkPrefix,
  });
  endpointStore.invalidate();
  statusMessage.value = t("Default endpoint restored.");
};

const handleCheckAndSaveEndpoint = async () => {
  clearMessages();
  let endpoint: string;
  try {
    endpoint = normalizeDraftEndpoint();
  } catch (error) {
    errorMessage.value = formatEndpointError(
      error,
      t("Enter a valid Torii endpoint URL."),
    );
    focusEndpointInput();
    return;
  }

  const generation = ++candidateInspectionGeneration;
  const requestDraft = endpointDraft.value;
  const activeContext = activeSessionEndpointContext();
  const isCurrentCandidate = () =>
    generation === candidateInspectionGeneration &&
    requestDraft === endpointDraft.value &&
    activeContext === activeSessionEndpointContext();

  checkingEndpoint.value = true;
  try {
    const expected = expectedContextForEndpoint(endpoint);
    const inspection = await inspectEndpoint(expected);
    if (!isCurrentCandidate()) return;
    if (inspection.identityStatus === "unreachable") {
      throw new Error(inspection.diagnostic.message);
    }
    applyEndpoint(endpoint, expected);
    endpointStore.adoptInspection(inspection);
    statusMessage.value =
      inspection.accessMode === "read-write"
        ? t("Endpoint identity verified and saved.")
        : t("Endpoint saved in read-only mode: {message}", {
            message: inspection.diagnostic.message,
          });
  } catch (error) {
    if (isCurrentCandidate()) {
      errorMessage.value = formatEndpointError(
        error,
        t("Unable to inspect endpoint identity."),
      );
      focusEndpointInput();
    }
  } finally {
    if (generation === candidateInspectionGeneration) {
      checkingEndpoint.value = false;
    }
  }
};
</script>

<style scoped>
.settings-shell {
  position: relative;
  z-index: 1;
  max-width: 920px;
}

.settings-card {
  display: grid;
  gap: 20px;
  padding: clamp(20px, 4vw, 36px);
  border: 1px solid var(--frost-border);
  border-radius: 22px;
  background: var(--frost-panel-raised);
  box-shadow: var(--shadow-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.settings-status {
  display: flex;
  align-items: center;
  gap: 14px;
}

.settings-status .network-status-dot {
  width: 11px;
  height: 11px;
  flex-basis: 11px;
}

.settings-status h2 {
  margin: 0;
  min-width: 0;
  color: var(--color-text-strong);
  font-size: clamp(1.1rem, 1.9vw, 1.35rem);
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.settings-rows {
  display: grid;
  border-block: 1px solid var(--panel-border);
}

.settings-row {
  min-height: 68px;
  padding-block: 14px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 280px);
  align-items: center;
  gap: 16px 24px;
}

.settings-row + .settings-row {
  border-top: 1px solid var(--panel-border);
}

.settings-row-copy {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.settings-row-label {
  color: var(--color-text-strong);
  font-weight: 700;
}

.settings-row-hint,
.settings-row-error {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.45;
}

.settings-row-hint {
  color: var(--iroha-muted);
  overflow-wrap: anywhere;
}

.settings-row-error {
  color: var(--color-danger);
}

.settings-row-control {
  width: 100%;
  min-height: 44px;
}

.settings-link-row {
  grid-template-columns: minmax(0, 1fr) auto;
  color: inherit;
  text-decoration: none;
}

.settings-link-row:hover .settings-row-label {
  color: var(--iroha-accent);
}

.settings-link-chevron {
  width: 18px;
  height: 18px;
  color: var(--iroha-muted);
}

:root[dir="rtl"] .settings-link-chevron {
  transform: scaleX(-1);
}

.settings-advanced-body {
  display: grid;
  gap: 22px;
}

.settings-server {
  display: grid;
  gap: 16px;
}

.settings-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
}

.settings-heading h3 {
  margin: 0 0 6px;
  font-size: 1rem;
}

.settings-heading .helper {
  max-width: 62ch;
  margin: 0;
}

.settings-reset {
  flex: 0 0 auto;
  min-height: 44px;
  padding-inline: 10px;
  background: transparent;
  box-shadow: none;
}

.settings-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: end;
}

.settings-endpoint-field {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.settings-endpoint-field input {
  width: 100%;
}

.field-hint {
  color: var(--iroha-muted);
  font-size: 0.78rem;
  font-weight: 400;
  line-height: 1.45;
}

.settings-primary {
  min-width: 148px;
}

.settings-feedback:not(.has-feedback) {
  display: none;
}

.settings-feedback .message {
  margin: 0;
}

.settings-unchecked-save {
  display: flex;
  align-items: center;
  justify-content: flex-start;
}

.settings-network-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  border-block: 1px solid var(--panel-border);
  border-radius: 14px;
  background: var(--color-surface-inset);
  box-shadow: var(--shadow-inset);
  overflow: hidden;
}

.settings-network-facts > div {
  min-width: 0;
  padding: 16px 18px;
}

.settings-network-facts > div + div {
  border-inline-start: 1px solid var(--panel-border);
}

.settings-network-facts dt {
  margin-bottom: 6px;
  color: var(--iroha-muted);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.settings-network-facts dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.settings-fact-input {
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: inherit;
}

.settings-endpoint-diagnostics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  margin: 0;
  border: 1px solid var(--panel-border);
  border-radius: 14px;
  background: var(--panel-border);
  overflow: hidden;
}

.settings-endpoint-diagnostics > div {
  min-width: 0;
  padding: 14px;
  background: var(--color-surface-inset);
}

.settings-endpoint-diagnostics dt {
  margin-bottom: 5px;
  color: var(--iroha-muted);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.settings-endpoint-diagnostics dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.settings-feature-inventory {
  display: grid;
  gap: 10px;
}

.settings-feature-inventory h3 {
  margin: 0;
  font-size: 0.9rem;
}

.settings-feature-inventory ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.settings-feature-inventory li {
  min-width: 0;
  padding: 10px 12px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  border: 1px solid var(--panel-border);
  border-radius: 10px;
  background: var(--color-surface-inset);
}

.settings-feature-inventory strong {
  color: var(--color-success);
  font-size: 0.75rem;
}

.settings-feature-inventory strong.unsupported {
  color: var(--color-warning);
}

.settings-default-note {
  display: grid;
  gap: 4px;
  margin: 0;
  color: var(--iroha-muted);
  font-size: 0.78rem;
}

.settings-default-note .mono {
  overflow-wrap: anywhere;
}

.settings-advanced-link {
  margin: 0;
}

.settings-advanced-link a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
}

@media (max-width: 760px) {
  .settings-card {
    gap: 16px;
    padding: 20px;
  }

  .settings-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .settings-link-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .settings-heading,
  .settings-unchecked-save {
    align-items: stretch;
    flex-direction: column;
  }

  .settings-reset {
    align-self: flex-start;
  }

  .settings-form,
  .settings-network-facts,
  .settings-endpoint-diagnostics,
  .settings-feature-inventory ul {
    grid-template-columns: minmax(0, 1fr);
  }

  .settings-network-facts > div {
    padding-inline: 0;
  }

  .settings-network-facts > div + div {
    border-inline-start: 0;
    border-top: 1px solid var(--panel-border);
  }

  .settings-primary,
  .settings-unchecked-save button {
    width: 100%;
  }
}
</style>
