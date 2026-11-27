<template>
  <div
    class="account-setup"
    :class="{ 'card-grid account-grid': !isFirstLaunch }"
  >
    <SegmentedControl
      v-if="!isFirstLaunch"
      v-model="savedWorkspaceMode"
      class="account-workspace-choice"
      :label="t('Saved Wallets')"
      :options="[
        { value: 'wallets', label: t('Saved Wallets') },
        { value: 'add', label: t('Add another wallet') },
      ]"
    />
    <div v-if="showSetupWizard" class="account-wizard focused-onboarding">
      <header v-if="!generatedIdentity" class="setup-heading">
        <SegmentedControl
          :model-value="accountFlowMode"
          :label="t('Account Setup')"
          :options="accountFlowOptions"
          @update:model-value="selectAccountFlow"
        />
      </header>
      <ol
        v-if="!isRestoreMode"
        class="setup-progress"
        :aria-label="t('Account Setup')"
      >
        <li
          v-for="item in onboardingSteps"
          :key="item.step"
          :aria-current="item.current ? 'step' : undefined"
          :class="{ current: item.current, done: item.done }"
        >
          <span>{{ item.step }}</span
          >{{ item.label }}
        </li>
      </ol>
      <section v-if="onboardingStage === 'identity'" class="setup-stage">
        <label
          >{{ t("Wallet name")
          }}<input v-model.trim="aliasInput" autocomplete="off"
        /></label>
        <details class="technical-details">
          <summary>{{ t("Advanced") }}</summary>
          <div class="form-grid">
            <label v-if="!isRestoreMode"
              >{{ t("Recovery Phrase Length")
              }}<select v-model.number="wordCount">
                <option :value="24">{{ t("24 words") }}</option>
                <option :value="12">{{ t("12 words") }}</option>
              </select></label
            >
            <label
              >{{ t("Signing algorithm")
              }}<select
                v-model="selectedSigningAlgorithm"
                :disabled="
                  generating || restoring || signingAlgorithmsUnavailable
                "
              >
                <option
                  v-for="option in signingAlgorithmOptions"
                  :key="option.id"
                  :value="option.id"
                >
                  {{ option.label }}
                </option>
              </select></label
            >
            <label>{{ t("Domain") }}<input v-model.trim="domainInput" /></label>
          </div>
        </details>
        <p v-if="signingAlgorithmsLoading" class="helper" role="status">
          {{ t("Loading…") }}
        </p>
        <div
          v-else-if="signingAlgorithmLoadError"
          class="setup-network-problem"
          data-testid="setup-network-problem"
        >
          <p role="alert" class="setup-network-message">
            {{
              signingAlgorithmLoadUnreachable
                ? t("Can’t reach the network")
                : signingAlgorithmCapabilityError
            }}
          </p>
          <p v-if="signingAlgorithmLoadUnreachable" class="helper">
            {{ t("Check your internet connection and try again.") }}
          </p>
          <div class="actions">
            <button
              type="button"
              class="secondary"
              @click="retrySigningAlgorithms"
            >
              {{ t("Try again") }}
            </button>
          </div>
          <details class="technical-details">
            <summary>{{ t("Technical details") }}</summary>
            <p class="helper monospace">{{ signingAlgorithmLoadError }}</p>
          </details>
        </div>
        <p
          v-else-if="signingAlgorithmCapabilityError"
          role="alert"
          class="helper error"
        >
          {{ signingAlgorithmCapabilityError }}
        </p>
        <template v-if="isRestoreMode">
          <label
            >{{ t("Recovery Phrase")
            }}<textarea
              v-model="restorePhraseInput"
              rows="4"
              autocomplete="off"
              autocapitalize="none"
              :spellcheck="false"
            ></textarea>
          </label>
          <div class="actions">
            <button
              :disabled="restoring || signingAlgorithmsUnavailable"
              @click="restoreRecovery"
            >
              {{
                restoring ? t("Restoring…") : t("Restore from recovery phrase")
              }}</button
            ><button
              class="secondary"
              :disabled="restoring"
              @click="openBackupImportPicker"
            >
              {{ t("Open encrypted backup") }}
            </button>
          </div>
        </template>
        <button
          v-else
          :disabled="generating || signingAlgorithmsUnavailable"
          @click="generateRecovery"
        >
          {{ generating ? t("Generating…") : t("Create wallet") }}
        </button>
        <p
          v-if="generateError || restoreError"
          role="alert"
          class="helper error"
        >
          {{ generateError || restoreError }}
        </p>
      </section>
      <RecoveryBackupStep
        v-if="onboardingStage === 'backup' && generatedIdentity"
        :phrase="recoveryMnemonic"
        :identity="generatedIdentity"
        :display-name="aliasInput"
        :domain="normalizedDomain"
        :network-id="connectionForm.networkId"
        :network-prefix="connectionForm.networkPrefix"
        @verified="saveAfterVerifiedBackup"
      />
      <section v-if="onboardingStage === 'register'" class="setup-stage">
        <template v-if="isRestoreMode">
          <h2>{{ aliasInput || t("Wallet") }}</h2>
          <p class="helper">{{ activeNetworkLabel }}</p>
          <p>{{ t("Review this wallet before saving it on this device.") }}</p>
          <details class="technical-details">
            <summary>{{ t("Advanced") }}</summary>
            <dl class="setup-wallet-facts">
              <div>
                <dt>{{ t("I105 Account ID") }}</dt>
                <dd class="mono setup-address">
                  {{ generatedVisibleAccountId }}
                </dd>
              </div>
              <div>
                <dt>{{ t("Domain") }}</dt>
                <dd>{{ normalizedDomain }}</dd>
              </div>
              <div>
                <dt>{{ t("Signing algorithm") }}</dt>
                <dd>{{ generatedSigningAlgorithmLabel }}</dd>
              </div>
            </dl>
          </details>
          <button
            :disabled="!canSaveGenerated || savingIdentity"
            @click="saveGeneratedIdentity"
          >
            {{ savingIdentity ? t("Saving…") : t("Restore wallet") }}
          </button>
          <p v-if="onboardingError" role="alert" class="helper error">
            {{ onboardingError }}
          </p>
        </template>
        <p v-else-if="onboardingStatus" role="status" class="helper success">
          {{ onboardingStatus }}
        </p>
        <template v-else-if="onboardingError && !savingIdentity">
          <p role="alert" class="helper error">{{ onboardingError }}</p>
          <div class="actions">
            <button type="button" @click="saveGeneratedIdentity">
              {{ t("Try again") }}
            </button>
          </div>
        </template>
        <p v-else role="status">{{ t("Saving…") }}</p>
      </section>
      <button
        v-if="generatedIdentity"
        class="secondary setup-cancel"
        :disabled="savingIdentity"
        @click="startNewRegistration"
      >
        {{ t("Cancel setup") }}
      </button>
    </div>
    <section v-else class="account-saved account-section">
      <header class="card-header">
        <div>
          <h2>{{ t("Saved Wallets") }}</h2>
        </div>
      </header>
      <div v-if="session.accounts.length" class="account-roster">
        <article
          v-for="account in session.accounts"
          :key="account.accountId"
          class="account-row"
        >
          <div>
            <p class="account-name">
              {{ getAccountLabel(account) }}
            </p>
            <p class="helper monospace">
              {{
                getPublicAccountId(account, session.connection.networkPrefix)
              }}
            </p>
          </div>
          <div class="account-actions">
            <StatusBadge
              :tone="
                account.accountId === session.activeAccountId
                  ? 'success'
                  : 'neutral'
              "
              dot
            >
              {{
                account.accountId === session.activeAccountId
                  ? t("Active")
                  : t("Available")
              }}
            </StatusBadge>
            <button
              class="secondary"
              @click="setActiveAccount(account.accountId)"
            >
              {{
                account.accountId === session.activeAccountId
                  ? t("Open wallet")
                  : t("Switch to this account")
              }}
            </button>
          </div>
        </article>
      </div>
      <div v-else class="account-roster-empty">
        <p class="helper">
          {{
            t(
              "No saved wallets yet. Complete the wallet setup form to add one.",
            )
          }}
        </p>
      </div>
      <div class="actions">
        <button class="secondary" @click="openNewWalletSetup">
          {{ t("Add another wallet") }}
        </button>
      </div>
    </section>
    <button
      v-if="!isFirstLaunch"
      type="button"
      class="secondary"
      data-testid="account-connect-scan"
      @click="openConnect"
    >
      {{ t("Scan QR Code") }}
    </button>
  </div>
  <EncryptedBackupDialog
    :open="showEncryptedImport"
    mode="restore"
    :network-id="connectionForm.networkId"
    :network-prefix="connectionForm.networkPrefix"
    @close="showEncryptedImport = false"
    @prepared="acceptEncryptedPreview"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import RecoveryBackupStep from "@/components/RecoveryBackupStep.vue";
import EncryptedBackupDialog from "@/components/EncryptedBackupDialog.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import StatusBadge from "@/components/ui/StatusBadge.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import { useSessionStore } from "@/stores/session";
import {
  deriveAccountFromRecoveryPhrase,
  getWalletSigningAlgorithms,
  storeAccountFromRecoveryPhrase,
} from "@/services/iroha";
import {
  generateMnemonicWords,
  normalizeMnemonicPhrase,
} from "@/utils/mnemonic";
import type { AccountAddressView, SigningAlgorithmOption } from "@/types/iroha";
import {
  DEFAULT_SIGNING_ALGORITHM,
  signingAlgorithmLabel,
} from "@/utils/signingAlgorithms";
import { CHAIN_PRESETS, DEFAULT_CHAIN_PRESET } from "@/constants/chains";
import { getAccountDisplayLabel, getPublicAccountId } from "@/utils/accountId";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";
const session = useSessionStore();
const router = useRouter();
const { t, n } = useAppI18n();
const stepNumberOptions: Intl.NumberFormatOptions = {
  minimumIntegerDigits: 2,
  useGrouping: false,
};
const DEFAULT_DOMAIN_LABEL = "default";
// Transport-level failures (timeouts, refused or unresolvable connections) as
// they surface from the preload Torii client. Endpoint answers that do not
// match this wallet stay signing-capability errors.
const NETWORK_UNREACHABLE_ERROR =
  /\b(?:timed? ?out|aborted|fetch failed|failed to fetch|network ?error|socket hang up|socket disconnected|ECONNREFUSED|ECONNRESET|ECONNABORTED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|ENETDOWN|ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_CONNECTION_[A-Z_]+|ERR_NETWORK_CHANGED|ERR_TIMED_OUT)\b/i;
const isNetworkUnreachableError = (error: unknown) =>
  NETWORK_UNREACHABLE_ERROR.test(
    error instanceof Error
      ? `${error.name} ${error.message}`
      : String(error ?? ""),
  );
const getAccountLabel = (account: (typeof session.accounts)[number]) =>
  getAccountDisplayLabel(
    account,
    account.accountId,
    session.connection.networkPrefix,
  );

const connectionForm = reactive({
  toriiUrl: session.connection.toriiUrl,
  chainId: session.connection.chainId,
  networkId: session.connection.networkId,
  networkPrefix: session.connection.networkPrefix,
});
const signingAlgorithmOptions = ref<SigningAlgorithmOption[]>([]);
const signingAlgorithmsLoading = ref(true);
const signingAlgorithmLoadError = ref("");
const signingAlgorithmLoadUnreachable = ref(false);
let signingAlgorithmRequest = 0;
const selectedSigningAlgorithm = ref(DEFAULT_SIGNING_ALGORITHM);
const activeNetworkPreset = computed(() =>
  CHAIN_PRESETS.find(
    (preset) =>
      preset.connection.toriiUrl === session.connection.toriiUrl &&
      preset.connection.chainId === session.connection.chainId &&
      preset.connection.networkPrefix === session.connection.networkPrefix,
  ),
);
const activeNetworkLabel = computed(() =>
  activeNetworkPreset.value
    ? t(activeNetworkPreset.value.label)
    : t("Custom endpoint"),
);

const findSigningAlgorithmOption = (algorithm: string) =>
  signingAlgorithmOptions.value.find((option) => option.id === algorithm);
const signingAlgorithmsUnavailable = computed(
  () => signingAlgorithmOptions.value.length === 0,
);
const signingAlgorithmCapabilityError = computed(() =>
  signingAlgorithmsUnavailable.value
    ? t("No supported wallet signing algorithm is available.")
    : "",
);
const selectedSigningAlgorithmLabel = computed(() =>
  signingAlgorithmsUnavailable.value
    ? t("Unavailable")
    : (findSigningAlgorithmOption(selectedSigningAlgorithm.value)?.label ??
      signingAlgorithmLabel(selectedSigningAlgorithm.value)),
);

const assertSigningAlgorithmAvailable = (algorithm: string) => {
  if (signingAlgorithmsUnavailable.value) {
    throw new Error(signingAlgorithmCapabilityError.value);
  }
  if (!findSigningAlgorithmOption(algorithm)) {
    throw new Error(t("Select a signing algorithm supported by this wallet."));
  }
};
const generatedSigningAlgorithmLabel = computed(() =>
  generatedIdentity.value
    ? signingAlgorithmLabel(generatedIdentity.value.signingAlgorithm)
    : selectedSigningAlgorithmLabel.value,
);

const loadSigningAlgorithmOptions = async () => {
  const request = ++signingAlgorithmRequest;
  const context = {
    toriiUrl: connectionForm.toriiUrl,
    networkId: connectionForm.networkId,
    networkPrefix: connectionForm.networkPrefix,
  };
  signingAlgorithmsLoading.value = true;
  signingAlgorithmOptions.value = [];
  signingAlgorithmLoadError.value = "";
  signingAlgorithmLoadUnreachable.value = false;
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
    signingAlgorithmOptions.value = [];
    signingAlgorithmLoadError.value = toUserFacingErrorMessage(
      error,
      String(error),
    );
    signingAlgorithmLoadUnreachable.value = isNetworkUnreachableError(error);
  } finally {
    if (request === signingAlgorithmRequest)
      signingAlgorithmsLoading.value = false;
  }
  if (
    !generatedIdentity.value ||
    !findSigningAlgorithmOption(selectedSigningAlgorithm.value)
  ) {
    selectedSigningAlgorithm.value =
      signingAlgorithmOptions.value.find((option) => option.isDefault)?.id ??
      "";
  }
};

const retrySigningAlgorithms = () => {
  void loadSigningAlgorithmOptions();
};

watch(
  () => session.connection,
  (value) => {
    const nextConnection = {
      toriiUrl: value.toriiUrl || DEFAULT_CHAIN_PRESET.connection.toriiUrl,
      chainId: value.chainId || DEFAULT_CHAIN_PRESET.connection.chainId,
      networkId: value.networkId || DEFAULT_CHAIN_PRESET.connection.networkId,
      networkPrefix:
        value.networkPrefix ?? DEFAULT_CHAIN_PRESET.connection.networkPrefix,
      assetDefinitionId:
        value.assetDefinitionId ||
        DEFAULT_CHAIN_PRESET.connection.assetDefinitionId,
    };
    connectionForm.toriiUrl = nextConnection.toriiUrl;
    connectionForm.chainId = nextConnection.chainId;
    connectionForm.networkId = nextConnection.networkId;
    connectionForm.networkPrefix = nextConnection.networkPrefix;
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

const aliasInput = ref(session.activeAccount?.displayName || "");
const domainInput = ref(session.activeAccount?.domain || DEFAULT_DOMAIN_LABEL);
const wordCount = ref<12 | 24>(24);
const mnemonicWords = ref<string[]>([]);
const recoveryMnemonic = ref("");
const showEncryptedImport = ref(false);
const pendingImportToken = ref("");
const savingIdentity = ref(false);
let setupGeneration = 0;
const setupContextKey = () =>
  JSON.stringify([
    session.activeAccountId,
    session.connection.toriiUrl,
    session.connection.chainId,
    session.connection.networkId,
    session.connection.networkPrefix,
    session.connection.assetDefinitionId,
  ]);
const generatedIdentity = ref<AccountAddressView | null>(null);
const restorePhraseInput = ref("");
const backupConfirmed = ref(false);
const showRestorePanel = ref(false);
const accountFlowMode = ref<"generate" | "restore">("generate");
const savedWorkspaceMode = ref<"wallets" | "add">("wallets");
const generating = ref(false);
const restoring = ref(false);
const generateError = ref("");
const restoreError = ref("");
const onboardingError = ref("");
const onboardingStatus = ref("");
const hasSavedAccounts = computed(() => session.accounts.length > 0);
const isFirstLaunch = computed(() => !hasSavedAccounts.value);
const isRestoreMode = computed(() => accountFlowMode.value === "restore");
const accountFlowOptions = computed(() => [
  { value: "generate", label: t("Create wallet") },
  { value: "restore", label: t("Restore wallet") },
]);
// "Add another wallet" reuses the first-launch wizard unchanged.
const showSetupWizard = computed(
  () => isFirstLaunch.value || savedWorkspaceMode.value === "add",
);
const normalizedDomain = computed(
  () => domainInput.value.trim() || DEFAULT_DOMAIN_LABEL,
);
const generatedAccountSummary = computed(() => {
  return generatedIdentity.value;
});
const generatedAccountId = computed(
  () => generatedAccountSummary.value?.accountId ?? "",
);
const generatedVisibleAccountId = computed(() =>
  getPublicAccountId(
    generatedAccountSummary.value,
    session.connection.networkPrefix,
  ),
);
const onboardingStage = computed<"identity" | "backup" | "register">(() => {
  if (!generatedIdentity.value) {
    return "identity";
  }
  if (!backupConfirmed.value) {
    return "backup";
  }
  return "register";
});
const onboardingSteps = computed(() => [
  {
    step: n(1, stepNumberOptions),
    label: t("Create wallet"),
    done: Boolean(generatedIdentity.value),
    current: onboardingStage.value === "identity",
  },
  {
    step: n(2, stepNumberOptions),
    label: t("Back up"),
    done: backupConfirmed.value,
    current: onboardingStage.value !== "identity",
  },
]);

const startNewRegistration = () => {
  setupGeneration += 1;
  savingIdentity.value = false;
  window.iroha.cancelBackupOperation();
  pendingImportToken.value = "";
  showEncryptedImport.value = false;
  aliasInput.value = "";
  domainInput.value = DEFAULT_DOMAIN_LABEL;
  wordCount.value = 24;
  mnemonicWords.value = [];
  recoveryMnemonic.value = "";
  generatedIdentity.value = null;
  selectedSigningAlgorithm.value =
    signingAlgorithmOptions.value.find((option) => option.isDefault)?.id ??
    signingAlgorithmOptions.value[0]?.id ??
    "";
  restorePhraseInput.value = "";
  backupConfirmed.value = false;
  showRestorePanel.value = false;
  accountFlowMode.value = "generate";
  generating.value = false;
  restoring.value = false;
  generateError.value = "";
  restoreError.value = "";
  onboardingStatus.value = "";
  onboardingError.value = "";
};

// Entering either workspace mode resets the wizard (see the watch below).
const openNewWalletSetup = () => {
  savedWorkspaceMode.value = "add";
};

const selectAccountFlow = (mode: string) => {
  if (mode !== "generate" && mode !== "restore") {
    return;
  }
  if (
    mode === accountFlowMode.value &&
    (mode === "generate" || showRestorePanel.value)
  ) {
    return;
  }
  startNewRegistration();
  if (mode === "restore") {
    accountFlowMode.value = "restore";
    showRestorePanel.value = true;
  }
};

const applyBackupMetadata = (payload: {
  displayName?: string;
  domain?: string;
  signingAlgorithm?: string;
}) => {
  if (typeof payload.displayName === "string") {
    aliasInput.value = payload.displayName;
  }
  if (typeof payload.domain === "string" && payload.domain.trim()) {
    domainInput.value = payload.domain;
  }
  if (typeof payload.signingAlgorithm === "string") {
    selectedSigningAlgorithm.value = payload.signingAlgorithm;
  }
};

const openBackupImportPicker = () => {
  restoreError.value = "";
  showEncryptedImport.value = true;
};
const acceptEncryptedPreview = (
  preview: Awaited<
    ReturnType<typeof window.iroha.prepareEncryptedBackupImport>
  >,
) => {
  pendingImportToken.value = preview.importToken;
  generatedIdentity.value = preview.identity;
  recoveryMnemonic.value = "";
  mnemonicWords.value = [];
  restorePhraseInput.value = "";
  accountFlowMode.value = "restore";
  showRestorePanel.value = false;
  backupConfirmed.value = true;
  applyBackupMetadata({
    ...preview,
    signingAlgorithm: preview.identity.signingAlgorithm,
  });
};

const setActiveAccount = async (accountId: string) => {
  session.setActiveAccount(accountId);
  session.persistState();
  const active = session.activeAccount;
  if (active) {
    aliasInput.value = active.displayName;
    domainInput.value = active.domain;
  }
  if (session.hasAccount) {
    await router.push("/wallet");
  }
};

watch(
  () => session.activeAccount,
  (account) => {
    if (!account) return;
    aliasInput.value = account.displayName;
    domainInput.value = account.domain;
  },
  { deep: true },
);

const deriveIdentityFromRecoveryPhrase = (
  mnemonic: string,
  signingAlgorithm: string,
) => {
  assertSigningAlgorithmAvailable(signingAlgorithm);
  return deriveAccountFromRecoveryPhrase({
    recoveryPhrase: mnemonic,
    signingAlgorithm,
    networkPrefix: connectionForm.networkPrefix,
  });
};

const generateRecovery = async () => {
  generateError.value = "";
  restoreError.value = "";
  onboardingError.value = "";
  onboardingStatus.value = "";
  accountFlowMode.value = "generate";
  showRestorePanel.value = false;
  restorePhraseInput.value = "";
  try {
    generating.value = true;
    const words = generateMnemonicWords(wordCount.value);
    mnemonicWords.value = words;
    const mnemonic = normalizeMnemonicPhrase(words.join(" "));
    recoveryMnemonic.value = mnemonic;
    generatedIdentity.value = deriveIdentityFromRecoveryPhrase(
      mnemonic,
      selectedSigningAlgorithm.value,
    );
    backupConfirmed.value = false;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    generateError.value = message;
    generatedIdentity.value = null;
  } finally {
    generating.value = false;
  }
};

const restoreFromPhrase = async (
  phrase: string,
  signingAlgorithm = selectedSigningAlgorithm.value,
) => {
  const normalizedPhrase = normalizeMnemonicPhrase(phrase);
  if (!normalizedPhrase) {
    throw new Error(t("Enter a recovery phrase."));
  }

  const wordTotal = normalizedPhrase.split(" ").filter(Boolean).length;
  if (wordTotal !== 12 && wordTotal !== 24) {
    throw new Error(t("Recovery phrase must contain 12 or 24 words."));
  }

  mnemonicWords.value = [];
  recoveryMnemonic.value = normalizedPhrase;
  selectedSigningAlgorithm.value = signingAlgorithm;
  generatedIdentity.value = deriveIdentityFromRecoveryPhrase(
    normalizedPhrase,
    signingAlgorithm,
  );
  wordCount.value = wordTotal as 12 | 24;
  backupConfirmed.value = true;
  restorePhraseInput.value = "";
  showRestorePanel.value = false;
};

const restoreRecovery = async () => {
  restoreError.value = "";
  generateError.value = "";
  onboardingError.value = "";
  onboardingStatus.value = "";
  accountFlowMode.value = "restore";

  try {
    restoring.value = true;
    await restoreFromPhrase(restorePhraseInput.value);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    restoreError.value =
      message === "Invalid recovery phrase"
        ? t("Invalid recovery phrase")
        : message;
    generatedIdentity.value = null;
  } finally {
    restoring.value = false;
  }
};

const canSaveGenerated = computed(() => {
  return Boolean(
    generatedIdentity.value &&
      generatedAccountId.value &&
      backupConfirmed.value &&
      !signingAlgorithmsUnavailable.value &&
      connectionForm.toriiUrl &&
      connectionForm.networkId,
  );
});

const persistGeneratedIdentity = async (
  localOnly: boolean,
  isCurrent: () => boolean,
) => {
  const accountSummary = generatedAccountSummary.value;
  if (!generatedIdentity.value || !accountSummary?.accountId) {
    return false;
  }
  const connection = {
    ...connectionForm,
    assetDefinitionId: session.connection.assetDefinitionId,
  };
  const displayName = aliasInput.value.trim();
  const domain = normalizedDomain.value;
  const storedIdentity = pendingImportToken.value
    ? (
        await window.iroha.confirmEncryptedBackupImport({
          importToken: pendingImportToken.value,
          networkId: connectionForm.networkId,
          networkPrefix: connectionForm.networkPrefix,
        })
      ).identity
    : await storeAccountFromRecoveryPhrase({
        recoveryPhrase: recoveryMnemonic.value,
        signingAlgorithm: generatedIdentity.value.signingAlgorithm,
        networkPrefix: connectionForm.networkPrefix,
      });
  // A confirmed vault write may finish after cancellation. It must not publish
  // into a different setup, account, or network, or redirect a departed page.
  if (!isCurrent()) return false;
  if (
    storedIdentity.accountId !== accountSummary.accountId ||
    storedIdentity.publicKeyHex !== accountSummary.publicKeyHex ||
    storedIdentity.signingAlgorithm !== accountSummary.signingAlgorithm
  ) {
    throw new Error("Stored account identity does not match the preview.");
  }
  session.updateConnection(connection);
  session.addAccount({
    displayName,
    domain,
    accountId: storedIdentity.accountId,
    publicKeyHex: storedIdentity.publicKeyHex,
    signingAlgorithm: storedIdentity.signingAlgorithm,
    hasStoredSecret: true,
    localOnly,
  });
  session.persistState();
  return true;
};

const saveGeneratedIdentity = async () => {
  if (savingIdentity.value) return;
  onboardingError.value = "";
  onboardingStatus.value = "";
  if (!generatedIdentity.value) {
    onboardingError.value = t("Generate a keypair first.");
    return;
  }
  try {
    assertSigningAlgorithmAvailable(generatedIdentity.value.signingAlgorithm);
  } catch (error) {
    onboardingError.value =
      error instanceof Error ? error.message : String(error);
    return;
  }
  if (!generatedAccountId.value) {
    onboardingError.value = t("Generate a keypair first.");
    return;
  }
  if (!backupConfirmed.value) {
    onboardingError.value = t("Confirm that you stored the recovery phrase.");
    return;
  }
  if (!connectionForm.toriiUrl || !connectionForm.networkId) {
    onboardingError.value = t(
      "Network connection is unavailable. Reload and try again.",
    );
    return;
  }
  const generation = setupGeneration;
  const context = setupContextKey();
  const isCurrent = () =>
    generation === setupGeneration && context === setupContextKey();
  try {
    savingIdentity.value = true;
    const published = await persistGeneratedIdentity(true, isCurrent);
    if (!published || generation !== setupGeneration) return;
    pendingImportToken.value = "";
  } catch (error) {
    if (!isCurrent()) return;
    onboardingError.value = t(
      toUserFacingErrorMessage(
        error,
        t("Secure OS-backed key storage is unavailable on this device."),
      ),
    );
    return;
  } finally {
    if (generation === setupGeneration) savingIdentity.value = false;
  }
  onboardingStatus.value = isRestoreMode.value
    ? t("Wallet {accountId} restored locally.", {
        accountId: generatedVisibleAccountId.value || generatedAccountId.value,
      })
    : t("Account {accountId} saved locally.", {
        accountId: generatedVisibleAccountId.value || generatedAccountId.value,
      });
  recoveryMnemonic.value = "";
  mnemonicWords.value = [];
  restorePhraseInput.value = "";
  await router.push("/wallet");
};

/** A verified written or encrypted backup completes setup: save right away. */
const saveAfterVerifiedBackup = () => {
  if (backupConfirmed.value) return;
  backupConfirmed.value = true;
  void saveGeneratedIdentity();
};

const openConnect = () =>
  window.dispatchEvent(new Event("iroha-connect:open-scanner"));

watch(
  () => [
    connectionForm.toriiUrl,
    connectionForm.networkId,
    connectionForm.networkPrefix,
  ],
  () => {
    if (generatedIdentity.value || showEncryptedImport.value)
      startNewRegistration();
  },
);
watch(savedWorkspaceMode, () => {
  startNewRegistration();
});

onBeforeUnmount(() => {
  setupGeneration += 1;
  signingAlgorithmRequest += 1;
  window.iroha.cancelBackupOperation();
  recoveryMnemonic.value = "";
  mnemonicWords.value = [];
  restorePhraseInput.value = "";
  pendingImportToken.value = "";
});
</script>

<style scoped>
.focused-onboarding {
  max-width: 740px;
  margin-inline: auto;
  display: grid;
  gap: var(--space-5);
}
.setup-heading,
.setup-stage {
  display: grid;
  gap: var(--space-4);
}
.setup-heading h2,
.setup-stage p {
  margin: 0;
}
.setup-stage label {
  display: grid;
  gap: var(--space-2);
}
.setup-progress {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-3);
}
.setup-progress li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding-bottom: var(--space-3);
  border-bottom: 2px solid var(--color-border);
  color: var(--color-text-muted);
}
.setup-progress .current,
.setup-progress .done {
  color: var(--color-text);
  border-color: var(--color-accent);
}
.setup-progress span {
  font-size: 0.8rem;
}
.setup-cancel {
  justify-self: start;
}
.setup-address {
  overflow-wrap: anywhere;
}
.setup-network-problem {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface-soft);
}
.setup-network-problem .actions {
  margin: 0;
}
.setup-network-message {
  font-weight: 700;
}
.setup-wallet-facts {
  display: grid;
  gap: var(--space-3);
  margin: var(--space-3) 0 0;
}
.setup-wallet-facts dt {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}
.setup-wallet-facts dd {
  margin: var(--space-1) 0 0;
}

.account-workspace-choice {
  grid-column: 1 / -1;
}

.account-wizard-intro,
.wizard-stage.card,
.account-saved {
  border-color: var(--frost-border);
  background: var(--frost-panel-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
}

.account-wizard-rail {
  border-color: var(--frost-border);
  background: var(--frost-panel);
  -webkit-backdrop-filter: var(--frost-filter-soft);
  backdrop-filter: var(--frost-filter-soft);
}

.account-grid {
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 24px;
}

.account-saved {
  grid-column: 1;
}

.account-connect {
  grid-column: 1;
}

.account-section {
  min-width: 0;
  padding: 4px 0;
}

.account-connect-content {
  display: grid;
  gap: 16px;
}

.keygen-form {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.keygen-form label:last-child {
  grid-column: 1 / -1;
}

.keygen-form label textarea {
  resize: vertical;
}

.mnemonic-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
  gap: 10px;
  font-family: var(--mono-font);
  margin-bottom: 12px;
}

.mnemonic-grid span {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-control);
}

.backup-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.backup-confirm {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 0.85rem;
}

.error {
  color: var(--color-danger);
}

.success {
  color: var(--color-success);
}

.connect-preview {
  margin-bottom: 16px;
  display: grid;
  gap: 14px;
  justify-items: center;
}

.connect-qr {
  width: min(220px, 100%);
  aspect-ratio: 1 / 1;
  object-fit: contain;
  border-radius: var(--radius-control);
  background: var(--color-qr-surface);
  padding: 12px;
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-control);
}

.connect-reader {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
  padding: 14px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-surface-soft);
  box-shadow: var(--shadow-inset);
}

.connect-reader-actions {
  margin: 0;
}

.connect-scanner {
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-media-stage);
}

.connect-scanner video {
  display: block;
  width: 100%;
  min-height: 220px;
  object-fit: cover;
  background: var(--color-media-stage);
}

.connect-scanned {
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid
    color-mix(in srgb, var(--color-accent) 34%, var(--color-border));
  border-radius: var(--radius-control);
  background: var(--color-accent-soft);
}

.connect-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.connect-modal-grid .kv {
  min-width: 0;
}

.connect-modal-grid .kv:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.monospace {
  font-family: var(--mono-font);
  word-break: break-all;
}

.account-roster {
  display: grid;
  gap: 0;
  padding-inline: var(--space-4);
  border-block: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface-inset);
  box-shadow: var(--shadow-inset);
  overflow: hidden;
}

.account-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid var(--color-border);
  background: transparent;
}

.account-row:last-child {
  border-bottom: 0;
}

.account-name {
  margin: 0 0 4px;
  font-weight: 700;
}

.account-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.chain-quickpick {
  display: grid;
  gap: 8px;
  margin-bottom: 8px;
}

@media (max-width: 1080px) {
  .keygen-form {
    grid-template-columns: 1fr;
  }

  .keygen-form label:last-child {
    grid-column: auto;
  }
}

@media (max-width: 760px) {
  .account-row {
    grid-template-columns: 1fr;
  }

  .account-actions {
    justify-content: flex-start;
  }

  .connect-modal-grid {
    grid-template-columns: 1fr;
  }
}
</style>
