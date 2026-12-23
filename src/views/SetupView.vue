<template>
  <div class="setup-shell">
    <section class="card setup-connection-card">
      <header class="card-header">
        <h2>{{ t("Torii Connection") }}</h2>
        <span class="status-pill" :class="pingIndicator.class">
          {{ pingIndicator.label }}
        </span>
      </header>
      <div class="chain-picker">
        <div class="preset-row">
          <div class="preset-chip active fixed" role="status">
            <span class="chip-title">{{ activeNetworkLabel }}</span>
            <span class="chip-sub">{{ activeNetworkDescription }}</span>
          </div>
        </div>
      </div>
      <div class="form-grid">
        <label>
          {{ t("Torii URL") }}
          <input v-model="connectionForm.toriiUrl" readonly />
        </label>
        <label>
          {{ t("NetworkId") }}
          <input v-model="connectionForm.networkId" readonly />
        </label>
        <label>
          {{ t("Asset Definition ID") }}
          <input :value="displayAssetDefinitionId" readonly />
        </label>
        <label>
          {{ t("Network Prefix") }}
          <input
            v-model.number="connectionForm.networkPrefix"
            type="number"
            min="0"
            max="65535"
            readonly
          />
        </label>
      </div>
      <details class="setup-asset-literal">
        <summary>{{ t("Edit raw asset ID") }}</summary>
        <label>
          {{ t("Raw asset ID") }}
          <input
            v-model="assetDefinitionDraft"
            data-testid="raw-asset-id-input"
          />
        </label>
      </details>
      <div class="actions">
        <button :disabled="pingLoading" @click="handlePing">
          {{ t("Check health") }}
        </button>
        <button class="secondary" @click="saveConnection">
          {{ t("Save") }}
        </button>
      </div>
      <p v-if="pingMessage" class="helper">{{ pingMessage }}</p>
    </section>

    <section class="card setup-identity-card">
      <header class="card-header">
        <h2>{{ t("Wallet identity") }}</h2>
      </header>
      <div class="form-grid">
        <label>
          {{ t("Display Name (local only, not on-chain)") }}
          <input v-model="userForm.displayName" />
        </label>
        <label>
          {{ t("Domain") }}
          <input v-model="userForm.domain" />
        </label>
        <label>
          {{ t("Signing algorithm") }}
          <input
            :value="signingAlgorithmLabel(userForm.signingAlgorithm)"
            readonly
          />
        </label>
        <p v-if="signingAlgorithmCapabilityError" class="helper error">
          {{ signingAlgorithmCapabilityError }}
        </p>
        <label>
          {{ t("Public Key") }}
          <textarea
            v-model="userForm.publicKeyHex"
            rows="2"
            readonly
          ></textarea>
        </label>
        <label>
          {{ t("Canonical I105 Account ID") }}
          <input :value="userForm.accountId" readonly />
        </label>
      </div>
      <p class="helper">
        {{
          t(
            "The domain label defaults to {domain}. It is a neutral SDK label for local derivation, not an on-chain dataspace alias.",
            {
              domain: t("default"),
            },
          )
        }}
      </p>
      <div class="actions">
        <button
          class="secondary"
          :disabled="!userForm.accountId || signingAlgorithmsUnavailable"
          @click="saveUser"
        >
          {{ t("Save identity") }}
        </button>
        <button
          class="secondary"
          @click="showAdvancedRegistration = !showAdvancedRegistration"
        >
          {{ showAdvancedRegistration ? t("Hide advanced") : t("Advanced") }}
        </button>
      </div>
      <p v-if="registerMessage && !showAdvancedRegistration" class="helper">
        {{ registerMessage }}
      </p>
    </section>

    <section v-if="showAdvancedRegistration" class="card setup-register-card">
      <header class="card-header">
        <h2>{{ t("Create on-chain account") }}</h2>
        <p class="helper">
          {{
            t("Requires authority credentials to create the account on-chain.")
          }}
        </p>
      </header>
      <div class="form-grid">
        <label>
          {{ t("Authority Account ID") }}
          <input v-model="authorityForm.accountId" />
        </label>
        <label>
          {{ t("Authority signing algorithm") }}
          <select
            v-model="authorityForm.signingAlgorithm"
            :disabled="signingAlgorithmsUnavailable"
          >
            <option
              v-for="option in signingAlgorithmOptions"
              :key="option.id"
              :value="option.id"
            >
              {{ option.label }}
            </option>
          </select>
        </label>
        <p v-if="signingAlgorithmCapabilityError" class="helper error">
          {{ signingAlgorithmCapabilityError }}
        </p>
        <label>
          {{ t("Account Metadata (JSON)") }}
          <textarea v-model="metadataInput" rows="4"></textarea>
        </label>
      </div>
      <p class="transaction-fee-note">
        <span>{{ t("Fee") }}</span>
        <strong>{{
          formatTransactionFee(
            transactionFeeHintForEndpoint(connectionForm.toriiUrl),
            t,
          )
        }}</strong>
      </p>
      <div class="actions">
        <button :disabled="registering || !canRegister" @click="handleRegister">
          {{ registering ? t("Submitting…") : t("Create on-chain account") }}
        </button>
        <button
          class="secondary"
          :disabled="signingAlgorithmsUnavailable"
          @click="saveAuthority"
        >
          {{ t("Save authority") }}
        </button>
      </div>
      <p v-if="registerMessage" class="helper">{{ registerMessage }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { z } from "zod";
import { useAppI18n } from "@/composables/useAppI18n";
import { useSessionStore } from "@/stores/session";
import {
  deriveAccountAddress,
  getWalletSigningAlgorithms,
  listAccountSecretFlags,
  pingTorii,
  registerAccount,
} from "@/services/iroha";
import { CHAIN_PRESETS, DEFAULT_CHAIN_PRESET } from "@/constants/chains";
import { formatAssetDefinitionLabel } from "@/utils/assetId";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";
import {
  appendTransactionFee,
  formatTransactionFee,
  transactionFeeHintForEndpoint,
} from "@/utils/transactionFee";
import { assertFinalizedSubmissionResult } from "@/utils/transactionFinality";
import {
  DEFAULT_SIGNING_ALGORITHM,
  signingAlgorithmLabel,
} from "@/utils/signingAlgorithms";

type PingState = "idle" | "ok" | "error";

const session = useSessionStore();
const { t } = useAppI18n();
const DEFAULT_DOMAIN_LABEL = "default";

const connectionForm = reactive({ ...session.connection });
const signingAlgorithmOptions = ref<
  Awaited<ReturnType<typeof getWalletSigningAlgorithms>>
>([]);
let signingAlgorithmRequest = 0;
const assetDefinitionDraft = ref("");
const activeNetworkPreset = computed(() =>
  CHAIN_PRESETS.find(
    (preset) =>
      preset.connection.toriiUrl === connectionForm.toriiUrl &&
      preset.connection.chainId === connectionForm.chainId &&
      preset.connection.networkPrefix === connectionForm.networkPrefix,
  ),
);
const activeNetworkLabel = computed(() =>
  activeNetworkPreset.value
    ? t(activeNetworkPreset.value.label)
    : t("Custom endpoint"),
);
const activeNetworkDescription = computed(() =>
  activeNetworkPreset.value
    ? t(activeNetworkPreset.value.description)
    : t("Settings-managed network profile."),
);
const displayAssetDefinitionId = computed(() =>
  formatAssetDefinitionLabel(
    connectionForm.assetDefinitionId,
    t("Asset not set"),
  ),
);
const emptyAccount = () => ({
  displayName: "",
  domain: DEFAULT_DOMAIN_LABEL,
  accountId: "",
  publicKeyHex: "",
  signingAlgorithm: DEFAULT_SIGNING_ALGORITHM,
  hasStoredSecret: false,
  localOnly: false,
});
const userForm = reactive({
  ...emptyAccount(),
  ...(session.activeAccount ?? {}),
});
const authorityForm = reactive(
  Object.assign(
    {
      accountId: "",
      signingAlgorithm: DEFAULT_SIGNING_ALGORITHM,
      hasStoredSecret: false,
    },
    session.authority,
  ),
);
const metadataInput = ref(
  JSON.stringify(
    { nickname: session.activeAccount?.displayName || "" },
    null,
    2,
  ),
);

const pingState = ref<PingState>("idle");
const pingMessage = ref("");
const pingLoading = ref(false);
const registering = ref(false);
const registerMessage = ref("");
const showAdvancedRegistration = ref(false);
const signingAlgorithmsUnavailable = computed(
  () => signingAlgorithmOptions.value.length === 0,
);
const signingAlgorithmCapabilityError = computed(() =>
  signingAlgorithmsUnavailable.value
    ? t("No supported wallet signing algorithm is available.")
    : "",
);

const assertSigningAlgorithmAvailable = (algorithm: string) => {
  if (signingAlgorithmsUnavailable.value) {
    throw new Error(signingAlgorithmCapabilityError.value);
  }
  if (
    !signingAlgorithmOptions.value.some((option) => option.id === algorithm)
  ) {
    throw new Error(t("Select a signing algorithm supported by this wallet."));
  }
};

const initializeEmptySigningAlgorithms = () => {
  const advertisedDefault =
    signingAlgorithmOptions.value.find((option) => option.isDefault)?.id ?? "";
  // A capability change must never reinterpret an existing public key or account.
  if (!userForm.publicKeyHex && !userForm.accountId)
    userForm.signingAlgorithm = advertisedDefault;
  if (!authorityForm.accountId)
    authorityForm.signingAlgorithm = advertisedDefault;
};

const loadSigningAlgorithmOptions = async () => {
  const request = ++signingAlgorithmRequest;
  const context = {
    toriiUrl: connectionForm.toriiUrl,
    networkId: connectionForm.networkId,
    networkPrefix: connectionForm.networkPrefix,
  };
  signingAlgorithmOptions.value = [];
  try {
    const options = await getWalletSigningAlgorithms(context);
    if (
      request !== signingAlgorithmRequest ||
      context.toriiUrl !== connectionForm.toriiUrl ||
      context.networkId !== connectionForm.networkId ||
      context.networkPrefix !== connectionForm.networkPrefix
    )
      return;
    signingAlgorithmOptions.value = options;
  } catch (error) {
    if (request !== signingAlgorithmRequest) return;
    console.warn("Failed to load wallet signing algorithms", error);
  }
  initializeEmptySigningAlgorithms();
};

watch(
  () => session.connection,
  (value) => {
    const nextConnection = {
      ...DEFAULT_CHAIN_PRESET.connection,
      toriiUrl: value.toriiUrl || DEFAULT_CHAIN_PRESET.connection.toriiUrl,
      chainId: value.chainId || DEFAULT_CHAIN_PRESET.connection.chainId,
      networkId: value.networkId || DEFAULT_CHAIN_PRESET.connection.networkId,
      networkPrefix:
        value.networkPrefix ?? DEFAULT_CHAIN_PRESET.connection.networkPrefix,
      assetDefinitionId:
        value.assetDefinitionId ||
        DEFAULT_CHAIN_PRESET.connection.assetDefinitionId,
    };
    Object.assign(connectionForm, nextConnection);
    assetDefinitionDraft.value = "";
  },
  { deep: true, immediate: true },
);

watch(
  () => [
    connectionForm.toriiUrl,
    connectionForm.networkId,
    connectionForm.networkPrefix,
  ],
  () => {
    void loadSigningAlgorithmOptions();
  },
  { immediate: true },
);

watch(
  () => session.activeAccount,
  (value) => Object.assign(userForm, { ...emptyAccount(), ...(value ?? {}) }),
  { deep: true },
);

watch(
  () => session.activeAccountId,
  () => {
    metadataInput.value = JSON.stringify(
      { nickname: session.activeAccount?.displayName || "" },
      null,
      2,
    );
  },
);

watch(
  () => session.authority,
  (value) => Object.assign(authorityForm, value),
  { deep: true },
);

watch(
  () => [userForm.domain, userForm.publicKeyHex, userForm.signingAlgorithm],
  () => {
    if (!userForm.publicKeyHex || !userForm.domain) return;
    try {
      const summary = deriveAccountAddress({
        publicKeyHex: userForm.publicKeyHex,
        networkPrefix: connectionForm.networkPrefix,
        signingAlgorithm: userForm.signingAlgorithm,
      });
      Object.assign(userForm, summary);
    } catch (error) {
      console.warn("Failed to derive address", error);
    }
  },
  { deep: true },
);

const pingIndicator = computed(() => {
  switch (pingState.value) {
    case "ok":
      return { label: t("Healthy"), class: "status-pill ok" };
    case "error":
      return { label: t("Offline"), class: "status-pill error" };
    default:
      return { label: t("Idle"), class: "status-pill" };
  }
});

const authorityHasSavedSecret = computed(() =>
  Boolean(
    authorityForm.accountId.trim() &&
      authorityForm.accountId.trim() === session.authority.accountId.trim() &&
      session.authority.hasStoredSecret,
  ),
);

const canRegister = computed(() =>
  Boolean(
    connectionForm.toriiUrl &&
      connectionForm.networkId &&
      !signingAlgorithmsUnavailable.value &&
      userForm.accountId &&
      authorityForm.accountId &&
      authorityHasSavedSecret.value,
  ),
);

const metadataSchema = z.record(z.string(), z.any()).catch(() => ({}));

const buildConnectionFromForm = (includeAssetDraft = false) => {
  const nextAssetDefinitionId =
    (includeAssetDraft ? assetDefinitionDraft.value.trim() : "") ||
    connectionForm.assetDefinitionId ||
    DEFAULT_CHAIN_PRESET.connection.assetDefinitionId;
  return {
    toriiUrl:
      connectionForm.toriiUrl || DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    chainId: connectionForm.chainId || DEFAULT_CHAIN_PRESET.connection.chainId,
    networkId:
      connectionForm.networkId || DEFAULT_CHAIN_PRESET.connection.networkId,
    networkPrefix:
      connectionForm.networkPrefix ??
      DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    assetDefinitionId: nextAssetDefinitionId,
  };
};

const syncConnectionFormToSession = () => {
  const nextConnection = buildConnectionFromForm();
  Object.assign(connectionForm, nextConnection);
  session.updateConnection(nextConnection);
};

const saveConnection = () => {
  const nextConnection = buildConnectionFromForm(true);
  Object.assign(connectionForm, nextConnection);
  assetDefinitionDraft.value = "";
  session.updateConnection(nextConnection);
  session.persistState();
};

const saveUser = async () => {
  try {
    assertSigningAlgorithmAvailable(userForm.signingAlgorithm);
  } catch (error) {
    registerMessage.value =
      error instanceof Error ? error.message : String(error);
    return;
  }
  if (!userForm.accountId || !userForm.publicKeyHex) {
    registerMessage.value = t("Generate a keypair first.");
    return;
  }
  try {
    const secretFlags = await listAccountSecretFlags({
      accountIds: [userForm.accountId],
    });
    userForm.hasStoredSecret = secretFlags[userForm.accountId] === true;
  } catch (error) {
    registerMessage.value = toUserFacingErrorMessage(
      error,
      t("Secure OS-backed key storage is unavailable on this device."),
    );
    return;
  }
  if (!userForm.hasStoredSecret) {
    registerMessage.value = t(
      "Secure OS-backed key storage is unavailable on this device.",
    );
    return;
  }
  session.updateActiveAccount({
    displayName: userForm.displayName,
    domain: userForm.domain,
    accountId: userForm.accountId,
    publicKeyHex: userForm.publicKeyHex,
    signingAlgorithm: userForm.signingAlgorithm,
    hasStoredSecret: userForm.hasStoredSecret,
    localOnly: userForm.localOnly,
  });
  session.persistState();
  registerMessage.value = t("Account {accountId} saved locally.", {
    accountId: userForm.accountId,
  });
};

const saveAuthority = async () => {
  try {
    assertSigningAlgorithmAvailable(authorityForm.signingAlgorithm);
  } catch (error) {
    registerMessage.value =
      error instanceof Error ? error.message : String(error);
    return;
  }
  const accountId = authorityForm.accountId.trim();
  if (!accountId) {
    registerMessage.value = t("Failed to save the authority account.");
    return;
  }
  try {
    const secretFlags = await listAccountSecretFlags({
      accountIds: [accountId],
    });
    authorityForm.hasStoredSecret = secretFlags[accountId] === true;
  } catch (error) {
    registerMessage.value = toUserFacingErrorMessage(
      error,
      t("Secure OS-backed key storage is unavailable on this device."),
    );
    return;
  }
  if (!authorityForm.hasStoredSecret) {
    registerMessage.value = t(
      "Secure OS-backed key storage is unavailable on this device.",
    );
    return;
  }
  session.updateAuthority({
    accountId,
    signingAlgorithm: authorityForm.signingAlgorithm,
    hasStoredSecret: authorityForm.hasStoredSecret,
  });
  session.persistState();
  registerMessage.value = t("Authority saved to secure storage.");
};

const handlePing = async () => {
  pingLoading.value = true;
  pingMessage.value = "";
  try {
    const result = await pingTorii(connectionForm.toriiUrl);
    pingState.value = result ? "ok" : "error";
    pingMessage.value = result
      ? t("Torii responded successfully.")
      : t("No response from Torii.");
  } catch (error) {
    pingState.value = "error";
    pingMessage.value = toUserFacingErrorMessage(
      error,
      t("Unable to reach Torii."),
    );
  } finally {
    pingLoading.value = false;
  }
};

const handleRegister = async () => {
  if (!canRegister.value) return;
  registering.value = true;
  registerMessage.value = "";
  try {
    const metadata = metadataSchema.parse(
      JSON.parse(metadataInput.value || "{}"),
    );
    const result = await registerAccount({
      toriiUrl: connectionForm.toriiUrl,
      chainId: connectionForm.chainId,
      networkId: connectionForm.networkId,
      networkPrefix: connectionForm.networkPrefix,
      accountId: userForm.accountId,
      domainId: userForm.domain,
      metadata,
      authorityAccountId: authorityForm.accountId,
    });
    assertFinalizedSubmissionResult(result);
    syncConnectionFormToSession();
    session.updateActiveAccount({
      displayName: userForm.displayName,
      domain: userForm.domain,
      accountId: userForm.accountId,
      publicKeyHex: userForm.publicKeyHex,
      signingAlgorithm: userForm.signingAlgorithm,
      hasStoredSecret: userForm.hasStoredSecret,
      localOnly: userForm.localOnly,
    });
    session.persistState();
    registerMessage.value = appendTransactionFee(
      t("Account registration finalized in block {block}: {hash}", {
        block: result.finality.blockHeight,
        hash: result.hash,
      }),
      result,
      t,
      transactionFeeHintForEndpoint(connectionForm.toriiUrl),
    );
  } catch (error) {
    registerMessage.value = toUserFacingErrorMessage(
      error,
      t("Failed to save the authority account."),
    );
  } finally {
    registering.value = false;
  }
};
</script>

<style scoped>
.setup-connection-card,
.setup-identity-card,
.setup-register-card {
  border-color: var(--frost-border);
  background: var(--frost-panel-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.setup-asset-literal {
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface-inset);
  box-shadow: var(--shadow-inset);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.helper {
  margin-top: 12px;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.chain-picker {
  margin-bottom: 12px;
  display: grid;
  gap: 10px;
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.preset-chip {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface-raised);
  box-shadow: var(--shadow-control);
  padding: 10px 12px;
  min-width: 140px;
  text-align: start;
  display: grid;
  gap: 2px;
  cursor: pointer;
  color: inherit;
}

.preset-chip.active {
  border-color: var(--color-accent);
  color: var(--color-accent);
  background: var(--color-accent-soft);
  box-shadow: var(--shadow-inset);
}

.preset-chip.fixed {
  cursor: default;
}

.chip-title {
  font-weight: 700;
}

.chip-sub {
  font-size: 0.82rem;
  color: var(--color-text-muted);
}
</style>
