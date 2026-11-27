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
    <template v-if="!isFirstLaunch">
      <TechnicalDisclosure
        class="account-connect account-pairing-disclosure"
        :summary="t('IrohaConnect connection')"
      >
        <div class="account-connect-content">
          <p class="helper">
            {{
              t(
                "Scan a wallet-role QR from an app to connect it to this wallet. Every signing request still requires your approval.",
              )
            }}
          </p>
          <div class="connect-reader">
            <div class="actions connect-reader-actions">
              <button
                class="secondary"
                type="button"
                data-testid="account-connect-scan"
                @click="toggleConnectScanner"
              >
                {{
                  connectScanner.scanning
                    ? t("Stop scan")
                    : "Scan IrohaConnect QR"
                }}
              </button>
              <button
                class="secondary"
                type="button"
                @click="connectScanner.openFilePicker"
              >
                {{ t("Upload QR image") }}
              </button>
              <input
                ref="connectScanner.fileInputRef"
                type="file"
                accept="image/*"
                class="sr-only"
                :aria-label="t('Upload QR image')"
                @change="connectScanner.decodeFile"
              />
            </div>

            <div v-if="connectScanner.scanning" class="connect-scanner">
              <video ref="connectScanner.videoRef" autoplay muted playsinline />
            </div>

            <div v-if="scannedConnectSession" class="connect-scanned">
              <div class="kv">
                <span class="kv-label">{{ t("Approval") }}</span>
                <span class="kv-value">
                  {{
                    connectApprovalLoading
                      ? t("Approving…")
                      : connectApprovalStatus || t("Ready")
                  }}
                </span>
              </div>
              <div class="kv monospace">
                <span class="kv-label">{{ t("Session ID") }}</span>
                <span class="kv-value">{{ scannedConnectSession.sid }}</span>
              </div>
              <div class="kv monospace">
                <span class="kv-label">{{ t("Network ID") }}</span>
                <span class="kv-value">{{
                  scannedConnectSession.networkId
                }}</span>
              </div>
              <div v-if="scannedConnectSession.node" class="kv monospace">
                <span class="kv-label">{{ t("Endpoint") }}</span>
                <span class="kv-value">{{ scannedConnectSession.node }}</span>
              </div>
              <div class="actions">
                <button
                  class="secondary"
                  type="button"
                  @click="copyScannedConnectUri"
                >
                  {{ scannedConnectCopied ? "Copied" : "Copy URI" }}
                </button>
              </div>
            </div>

            <p
              v-if="connectScanError || connectScanner.message"
              class="helper"
              :class="{ error: connectScanError }"
            >
              {{ connectScanError || connectScanner.message }}
            </p>
          </div>
          <p
            v-if="!connectPairingAvailable"
            class="helper warning"
            data-testid="account-connect-prerequisite"
          >
            {{ connectPairingPrerequisite }}
          </p>
        </div>
      </TechnicalDisclosure>

      <AppDialog
        :open="Boolean(pendingConnectSession)"
        :eyebrow="t('IrohaConnect connection')"
        :title="t('Approve connection?')"
        :description="
          t(
            'Review the requesting app details before allowing it to send wallet requests.',
          )
        "
        :busy="connectApprovalLoading"
        :show-close="false"
        initial-focus-selector="[data-testid='account-connect-reject']"
        @close="rejectPendingConnection"
      >
        <div class="connect-modal-grid">
          <div
            v-for="detail in pendingConnectionDetails"
            :key="detail.label"
            class="kv"
            :class="{ monospace: detail.monospace }"
          >
            <span class="kv-label">{{ detail.label }}</span>
            <span class="kv-value">{{ detail.value }}</span>
          </div>
        </div>
        <template #actions>
          <button
            type="button"
            class="secondary"
            data-testid="account-connect-reject"
            :disabled="connectApprovalLoading"
            @click="rejectPendingConnection"
          >
            {{ t("Reject") }}
          </button>
          <button
            type="button"
            :disabled="connectApprovalLoading"
            @click="approvePendingConnection"
          >
            {{
              connectApprovalLoading ? t("Approving…") : t("Approve connection")
            }}
          </button>
        </template>
      </AppDialog>

      <AppDialog
        :open="Boolean(pendingConnectRequest)"
        :eyebrow="t('IrohaConnect request')"
        :title="t('Approve signing request?')"
        :description="
          t(
            'Review the exact request before allowing the connected app to use this wallet.',
          )
        "
        :busy="connectRequestLoading"
        :show-close="false"
        initial-focus-selector="[data-testid='account-connect-request-reject']"
        @close="rejectPendingConnectRequest"
      >
        <div v-if="pendingConnectRequest" class="connect-modal-grid">
          <div class="kv">
            <span class="kv-label">{{ t("Request type") }}</span>
            <span class="kv-value">{{ pendingConnectRequest.label }}</span>
          </div>
          <div class="kv">
            <span class="kv-label">{{ t("Payload bytes") }}</span>
            <span class="kv-value">{{ pendingConnectRequest.byteLength }}</span>
          </div>
          <div v-if="pendingConnectRequest.domainTag" class="kv monospace">
            <span class="kv-label">{{ t("Domain") }}</span>
            <span class="kv-value">{{ pendingConnectRequest.domainTag }}</span>
          </div>
          <div class="kv monospace">
            <span class="kv-label">{{ t("Signing payload preview") }}</span>
            <span class="kv-value">{{ pendingConnectRequest.preview }}</span>
          </div>
        </div>
        <p v-if="connectRequestError" class="helper error">
          {{ connectRequestError }}
        </p>
        <template #actions>
          <button
            type="button"
            class="secondary"
            data-testid="account-connect-request-reject"
            :disabled="connectRequestLoading"
            @click="rejectPendingConnectRequest"
          >
            {{ t("Reject") }}
          </button>
          <button
            type="button"
            :disabled="connectRequestLoading"
            @click="approvePendingConnectRequest"
          >
            {{ connectRequestLoading ? t("Approving…") : t("Approve request") }}
          </button>
        </template>
      </AppDialog>
    </template>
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
import {
  computed,
  nextTick,
  onBeforeUnmount,
  reactive,
  ref,
  shallowRef,
  watch,
} from "vue";
import { useRouter } from "vue-router";
import AppDialog from "@/components/ui/AppDialog.vue";
import RecoveryBackupStep from "@/components/RecoveryBackupStep.vue";
import EncryptedBackupDialog from "@/components/EncryptedBackupDialog.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import StatusBadge from "@/components/ui/StatusBadge.vue";
import TechnicalDisclosure from "@/components/ui/TechnicalDisclosure.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import { useQrScanner } from "@/composables/useQrScanner";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import {
  approveIrohaConnectRequest,
  approveIrohaConnectSession,
  closeIrohaConnectSession,
  copyTextToClipboard,
  deriveAccountFromRecoveryPhrase,
  getWalletSigningAlgorithms,
  inspectEndpoint,
  prepareIrohaConnectSession,
  processIrohaConnectFrame,
  rejectIrohaConnectRequest,
  resetIrohaConnectBoundary,
  setIrohaConnectContext,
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
import {
  assertIrohaConnectEndpointCanPair,
  buildIrohaConnectTokenProtocol,
  buildIrohaConnectWebSocketUrl,
  parseIrohaConnectUri,
  type ParsedIrohaConnectUri,
  validateIrohaConnectNetworkClaim,
} from "@/utils/irohaConnect";
import {
  base64ToBytes,
  bytesToBase64,
  decodeConnectFrame,
  type ConnectPermissions,
} from "@/utils/soraswapConnectWire";

const session = useSessionStore();
const endpointStore = useEndpointStore();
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
      preset.connection.networkId === session.connection.networkId &&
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

const connectApprovalGeneration = ref(0);
const scannedConnectSession = ref<ParsedIrohaConnectUri | null>(null);
const pendingConnectSession = ref<ParsedIrohaConnectUri | null>(null);
const connectScanError = ref("");
const scannedConnectCopied = ref(false);
const connectApprovalLoading = ref(false);
const connectApprovalStatus = ref("");
let scannedConnectSocket: WebSocket | null = null;
let scannedConnectExpectedAppSequence = 1;
let scannedConnectExpectedServerSequence = 1;
let scannedConnectApproved = false;
let scannedConnectOpenApprovalInFlight = false;
let scannedConnectBoundaryInitialized = false;
let scannedConnectBoundarySessionToken = "";
let scannedConnectApprovedAccountId = "";
let scannedConnectNetworkContext: {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
} | null = null;
let scannedConnectContextKey = "";
const pendingConnectRequest = shallowRef<{
  socket: WebSocket;
  parsed: ParsedIrohaConnectUri;
  requestToken: string;
  requestType: "sign_request_raw" | "sign_request_tx";
  domainTag: string | null;
  byteLength: number;
  preview: string;
  label: string;
} | null>(null);
const connectRequestLoading = ref(false);
const connectRequestError = ref("");

const connectPairingAvailable = computed(
  () =>
    endpointStore.state === "ready" &&
    endpointStore.writeAllowed &&
    endpointStore.inspection?.features.irohaConnectSessions.supported === true,
);
const connectPairingPrerequisite = computed(() => {
  if (endpointStore.state !== "ready") {
    return t("Wait for endpoint capability inspection to finish.");
  }
  if (!endpointStore.writeAllowed) {
    return (
      endpointStore.diagnostic ||
      t("Writes are blocked until the endpoint identity is verified.")
    );
  }
  return t(
    "The active endpoint does not advertise IrohaConnect session writes.",
  );
});

interface IrohaConnectDetail {
  label: string;
  value: string;
  monospace?: boolean;
}

const activeConnectAccountId = computed(
  () =>
    getPublicAccountId(
      session.activeAccount,
      session.connection.networkPrefix,
    ) || "",
);
const connectContextKey = computed(() =>
  JSON.stringify([
    session.connection.toriiUrl,
    session.connection.networkId,
    session.connection.networkPrefix,
    session.activeAccountId,
  ]),
);

const displayOptional = (value: unknown) => {
  if (value === undefined || value === null || value === "") {
    return t("Not provided");
  }
  return String(value);
};

const pendingConnectionDetails = computed<IrohaConnectDetail[]>(() => {
  const parsed = pendingConnectSession.value;
  if (!parsed) {
    return [];
  }
  return [
    {
      label: t("Active account"),
      value: activeConnectAccountId.value || t("No active wallet"),
      monospace: true,
    },
    { label: t("Session ID"), value: parsed.sid, monospace: true },
    {
      label: t("Network ID"),
      value: displayOptional(parsed.networkId),
      monospace: true,
    },
    {
      label: t("Endpoint"),
      value: parsed.node || session.connection.toriiUrl,
      monospace: true,
    },
    {
      label: t("Wallet token"),
      value: parsed.token ? t("Present") : t("Missing"),
    },
    {
      label: t("Relay token"),
      value: parsed.relayToken ? t("Present") : t("Missing"),
    },
  ];
});

const clearScannedConnectState = () => {
  if (scannedConnectBoundarySessionToken) {
    closeIrohaConnectSession({
      sessionToken: scannedConnectBoundarySessionToken,
    });
  }
  if (scannedConnectBoundaryInitialized) {
    resetIrohaConnectBoundary();
  }
  scannedConnectSocket = null;
  scannedConnectExpectedAppSequence = 1;
  scannedConnectExpectedServerSequence = 1;
  scannedConnectApproved = false;
  scannedConnectOpenApprovalInFlight = false;
  scannedConnectBoundaryInitialized = false;
  scannedConnectBoundarySessionToken = "";
  scannedConnectApprovedAccountId = "";
  scannedConnectNetworkContext = null;
  scannedConnectContextKey = "";
  pendingConnectRequest.value = null;
  connectRequestLoading.value = false;
  connectRequestError.value = "";
};

const closeScannedConnectSocket = (reason = "approval complete") => {
  const socket = scannedConnectSocket;
  clearScannedConnectState();
  if (socket && socket.readyState !== WebSocket.CLOSED) {
    socket.close(1000, reason);
  }
};

const closeSpecificConnectSocket = (
  socket: WebSocket,
  reason = "approval complete",
) => {
  if (scannedConnectSocket === socket) {
    clearScannedConnectState();
  }
  if (socket.readyState !== WebSocket.CLOSED) {
    socket.close(1000, reason);
  }
};

const handleScannedSocketTermination = (socket: WebSocket, reason: string) => {
  if (socket !== scannedConnectSocket) {
    return;
  }
  clearScannedConnectState();
  connectApprovalStatus.value = "";
  connectScanError.value = reason;
};

const waitForConnectSocketOpen = (socket: WebSocket) =>
  new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error("IrohaConnect approval timed out."));
    }, 10_000);
    socket.addEventListener(
      "open",
      () => {
        window.clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
    socket.addEventListener(
      "error",
      () => {
        window.clearTimeout(timeout);
        reject(new Error("IrohaConnect relay connection failed."));
      },
      { once: true },
    );
    socket.addEventListener(
      "close",
      () => {
        window.clearTimeout(timeout);
        reject(new Error("IrohaConnect relay connection closed."));
      },
      { once: true },
    );
  });

const connectEventBytes = async (data: MessageEvent["data"]) => {
  if (data instanceof Uint8Array) {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (data instanceof Blob) {
    return new Uint8Array(await data.arrayBuffer());
  }
  throw new Error("IrohaConnect relay returned a non-binary frame.");
};

const requireCurrentScannedConnection = (socket: WebSocket) => {
  if (
    socket !== scannedConnectSocket ||
    socket.readyState !== WebSocket.OPEN ||
    !scannedConnectContextKey ||
    scannedConnectContextKey !== connectContextKey.value ||
    !scannedConnectNetworkContext
  ) {
    throw new Error(
      "The active wallet changed while IrohaConnect approval was pending.",
    );
  }
  return scannedConnectNetworkContext;
};

const approveOpenConnectFrame = async (
  socket: WebSocket,
  parsed: ParsedIrohaConnectUri,
  appPublicKeyHex: string,
  requestedNetworkId: string,
  permissions: ConnectPermissions | null,
) => {
  const network = requireCurrentScannedConnection(socket);
  if (!parsed.relayToken) {
    throw new Error("IrohaConnect relay token is missing.");
  }
  if (
    scannedConnectOpenApprovalInFlight ||
    scannedConnectApproved ||
    scannedConnectBoundarySessionToken
  ) {
    throw new Error("IrohaConnect relay sent a duplicate Open frame.");
  }
  scannedConnectOpenApprovalInFlight = true;
  validateIrohaConnectNetworkClaim({ networkId: requestedNetworkId }, network, {
    label: "The IrohaConnect relay request",
    requireNetworkId: true,
  });
  const accountId = scannedConnectApprovedAccountId;
  if (!accountId) {
    throw new Error("Choose an active wallet before approving IrohaConnect.");
  }
  const prepared = await prepareIrohaConnectSession({
    context: {
      toriiUrl: network.toriiUrl,
      chainId: network.chainId,
      networkId: network.networkId,
      networkPrefix: network.networkPrefix,
      accountId,
    },
    sid: parsed.sid,
    appPublicKeyHex,
    relayToken: parsed.relayToken,
    requestedNetworkId,
    permissions,
  });
  requireCurrentScannedConnection(socket);
  const approved = await approveIrohaConnectSession(prepared);
  requireCurrentScannedConnection(socket);
  scannedConnectBoundarySessionToken = approved.sessionToken;
  socket.send(base64ToBytes(approved.frameBase64));
  scannedConnectApproved = true;
  connectApprovalStatus.value = accountId;
  connectScanner.message.value = t("IrohaConnect approved.");
};

const queueConnectSigningRequest = (
  socket: WebSocket,
  parsed: ParsedIrohaConnectUri,
  request: Extract<
    ReturnType<typeof processIrohaConnectFrame>,
    { kind: "request" }
  >,
) => {
  requireCurrentScannedConnection(socket);
  if (pendingConnectRequest.value) {
    throw new Error(
      "IrohaConnect returned a second pending request from the preload boundary.",
    );
  }
  pendingConnectRequest.value = {
    socket,
    parsed,
    requestToken: request.requestToken,
    requestType: request.requestType,
    domainTag: request.domainTag,
    byteLength: request.byteLength,
    preview: request.payloadPreviewHex,
    label:
      request.requestType === "sign_request_raw"
        ? t("Raw message signature")
        : t("Transaction signature"),
  };
  connectRequestError.value = "";
};

const handleProcessedConnectFrame = (
  socket: WebSocket,
  parsed: ParsedIrohaConnectUri,
  processed: ReturnType<typeof processIrohaConnectFrame>,
) => {
  requireCurrentScannedConnection(socket);
  if (processed.kind === "response") {
    socket.send(base64ToBytes(processed.frameBase64));
    if (processed.error) {
      connectApprovalStatus.value = processed.error;
    }
    return;
  }
  if (processed.kind === "request") {
    queueConnectSigningRequest(socket, parsed, processed);
    return;
  }
  if (processed.kind === "closed") {
    closeSpecificConnectSocket(socket, processed.reason);
  }
};

const handleScannedConnectMessage = async (
  socket: WebSocket,
  parsed: ParsedIrohaConnectUri,
  event: MessageEvent,
) => {
  try {
    requireCurrentScannedConnection(socket);
    const bytes = await connectEventBytes(event.data);
    requireCurrentScannedConnection(socket);
    const frame = decodeConnectFrame(bytes);
    if (frame.sid !== parsed.sid || frame.direction !== "app_to_wallet") {
      throw new Error(
        "IrohaConnect relay sent a frame with invalid session or direction.",
      );
    }
    if (frame.control?.type === "server_event") {
      if (frame.seq !== scannedConnectExpectedServerSequence) {
        throw new Error(
          `IrohaConnect relay sent server event sequence ${frame.seq}; expected ${scannedConnectExpectedServerSequence}.`,
        );
      }
      scannedConnectExpectedServerSequence += 1;
      return;
    }
    if (scannedConnectApproved) {
      if (!scannedConnectBoundarySessionToken) {
        throw new Error("IrohaConnect preload session is unavailable.");
      }
      handleProcessedConnectFrame(
        socket,
        parsed,
        processIrohaConnectFrame({
          sessionToken: scannedConnectBoundarySessionToken,
          frameBase64: bytesToBase64(bytes),
        }),
      );
      return;
    }
    if (frame.seq !== scannedConnectExpectedAppSequence) {
      throw new Error(
        `IrohaConnect app sent sequence ${frame.seq}; expected ${scannedConnectExpectedAppSequence}.`,
      );
    }
    scannedConnectExpectedAppSequence += 1;

    if (frame.kind !== "control" || frame.control?.type !== "open") {
      throw new Error("IrohaConnect first app frame must be Open sequence 1.");
    }
    await approveOpenConnectFrame(
      socket,
      parsed,
      frame.control.appPublicKeyHex,
      frame.control.constraints.networkId,
      frame.control.permissions,
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    connectScanError.value = reason;
    closeSpecificConnectSocket(socket, reason);
  }
};

const approveScannedConnectSession = async (parsed: ParsedIrohaConnectUri) => {
  const approvalGeneration = connectApprovalGeneration.value + 1;
  connectApprovalGeneration.value = approvalGeneration;
  const approvalContextKey = connectContextKey.value;
  const isCurrentApproval = () =>
    approvalGeneration === connectApprovalGeneration.value &&
    approvalContextKey === connectContextKey.value;
  connectApprovalLoading.value = true;
  connectApprovalStatus.value = "";
  connectScanError.value = "";
  closeScannedConnectSocket();
  let approvalSocket: WebSocket | null = null;

  try {
    if (!parsed.token) {
      throw new Error("IrohaConnect wallet token is missing.");
    }
    if (!parsed.relayToken) {
      throw new Error("IrohaConnect relay token is missing.");
    }
    const activeAccount = session.activeAccount;
    if (!activeAccount) {
      throw new Error("Choose an active wallet before approving IrohaConnect.");
    }
    const network = validateIrohaConnectNetworkClaim(
      parsed,
      session.connection,
      {
        requireNetworkId: true,
        requireNode: true,
      },
    );
    const accountId =
      getPublicAccountId(activeAccount, network.networkPrefix) || "";
    if (!accountId) {
      throw new Error("Choose an active wallet before approving IrohaConnect.");
    }
    const inspection = await inspectEndpoint({ ...network, accountId });
    if (!isCurrentApproval()) {
      return;
    }
    assertIrohaConnectEndpointCanPair(inspection);
    const validatedSession: ParsedIrohaConnectUri = {
      ...parsed,
      networkId: network.networkId,
      node: network.toriiUrl,
    };
    setIrohaConnectContext({
      toriiUrl: network.toriiUrl,
      chainId: network.chainId,
      networkId: network.networkId,
      networkPrefix: network.networkPrefix,
      accountId,
    });
    scannedConnectBoundaryInitialized = true;

    const socket = new WebSocket(
      buildIrohaConnectWebSocketUrl(validatedSession, network.toriiUrl),
      [buildIrohaConnectTokenProtocol(parsed.token)],
    );
    approvalSocket = socket;
    socket.binaryType = "arraybuffer";
    scannedConnectSocket = socket;
    scannedConnectNetworkContext = network;
    scannedConnectContextKey = approvalContextKey;
    scannedConnectApprovedAccountId = accountId;
    socket.addEventListener("message", (event) => {
      void handleScannedConnectMessage(socket, validatedSession, event);
    });
    socket.addEventListener("error", () => {
      handleScannedSocketTermination(
        socket,
        "IrohaConnect relay connection failed.",
      );
    });
    socket.addEventListener("close", () => {
      handleScannedSocketTermination(
        socket,
        "IrohaConnect relay connection closed.",
      );
    });
    await waitForConnectSocketOpen(socket);
    if (
      !isCurrentApproval() ||
      socket !== scannedConnectSocket ||
      socket.readyState !== WebSocket.OPEN
    ) {
      closeSpecificConnectSocket(socket, "wallet context changed");
      return;
    }
    connectApprovalStatus.value = t("Waiting for wallet request...");
    connectScanner.message.value = t("Waiting for wallet request...");
  } catch (error) {
    if (approvalSocket) {
      closeSpecificConnectSocket(approvalSocket);
    }
    if (!isCurrentApproval()) {
      return;
    }
    connectApprovalStatus.value = "";
    connectScanError.value =
      error instanceof Error ? error.message : String(error);
  } finally {
    if (isCurrentApproval()) {
      connectApprovalLoading.value = false;
    }
  }
};

const approvePendingConnection = async () => {
  const parsed = pendingConnectSession.value;
  if (!parsed) {
    return;
  }
  await approveScannedConnectSession(parsed);
  if (!connectScanError.value) {
    pendingConnectSession.value = null;
  }
};

const rejectPendingConnection = () => {
  pendingConnectSession.value = null;
  connectApprovalStatus.value = t("Rejected");
  connectScanner.message.value = t("IrohaConnect connection rejected.");
};

const approvePendingConnectRequest = async () => {
  const pending = pendingConnectRequest.value;
  if (!pending || connectRequestLoading.value) {
    return;
  }
  connectRequestLoading.value = true;
  connectRequestError.value = "";
  try {
    requireCurrentScannedConnection(pending.socket);
    const sessionToken = scannedConnectBoundarySessionToken;
    if (!sessionToken) {
      throw new Error("IrohaConnect preload session is unavailable.");
    }
    const result = await approveIrohaConnectRequest({
      sessionToken,
      requestToken: pending.requestToken,
    });
    requireCurrentScannedConnection(pending.socket);
    if (sessionToken !== scannedConnectBoundarySessionToken) {
      throw new Error("IrohaConnect preload session changed while approving.");
    }
    pending.socket.send(base64ToBytes(result.frameBase64));
    pendingConnectRequest.value = null;
    connectApprovalStatus.value = result.signed
      ? scannedConnectApprovedAccountId
      : t("Rejected");
  } catch (error) {
    if (
      pending.socket === scannedConnectSocket &&
      pendingConnectRequest.value === pending
    ) {
      connectRequestError.value =
        error instanceof Error ? error.message : String(error);
    }
  } finally {
    if (pending.socket === scannedConnectSocket) {
      connectRequestLoading.value = false;
    }
  }
};

const rejectPendingConnectRequest = () => {
  const pending = pendingConnectRequest.value;
  if (!pending || connectRequestLoading.value) {
    return;
  }
  try {
    requireCurrentScannedConnection(pending.socket);
    if (!scannedConnectBoundarySessionToken) {
      throw new Error("IrohaConnect preload session is unavailable.");
    }
    const result = rejectIrohaConnectRequest({
      sessionToken: scannedConnectBoundarySessionToken,
      requestToken: pending.requestToken,
    });
    pending.socket.send(base64ToBytes(result.frameBase64));
    pendingConnectRequest.value = null;
    connectRequestError.value = "";
    connectApprovalStatus.value = t("Rejected");
  } catch (error) {
    connectRequestError.value =
      error instanceof Error ? error.message : String(error);
  }
};

const connectScanner = useQrScanner(
  (payload) => {
    connectScanError.value = "";
    scannedConnectCopied.value = false;
    connectApprovalStatus.value = "";
    try {
      const parsed = parseIrohaConnectUri(payload);
      if (parsed.role !== "wallet") {
        throw new Error("Scan the wallet-role IrohaConnect QR from the app.");
      }
      connectApprovalGeneration.value += 1;
      closeScannedConnectSocket("new pairing scanned");
      scannedConnectSession.value = parsed;
      connectScanner.stop();
      pendingConnectSession.value = parsed;
      connectScanner.message.value = t(
        "Review connection details before approving.",
      );
    } catch (error) {
      scannedConnectSession.value = null;
      pendingConnectSession.value = null;
      connectScanError.value =
        error instanceof Error ? error.message : String(error);
    }
  },
  { translate: t },
);

const toggleConnectScanner = async () => {
  connectScanError.value = "";
  scannedConnectCopied.value = false;
  if (connectScanner.scanning.value) {
    connectScanner.stop();
    return;
  }
  await nextTick();
  connectScanner.message.value = "";
  connectScanner.start();
};

const copyScannedConnectUri = async () => {
  if (!scannedConnectSession.value) {
    return;
  }
  try {
    await copyTextToClipboard(scannedConnectSession.value.canonicalUri);
    scannedConnectCopied.value = true;
    connectScanError.value = "";
  } catch (_error) {
    scannedConnectCopied.value = false;
    connectScanError.value = t(
      "Clipboard access failed. Copy the phrase manually.",
    );
  }
};

const resetConnect = () => {
  connectApprovalGeneration.value += 1;
  scannedConnectSession.value = null;
  pendingConnectSession.value = null;
  connectScanError.value = "";
  scannedConnectCopied.value = false;
  connectApprovalLoading.value = false;
  connectApprovalStatus.value = "";
  closeScannedConnectSocket();
  connectScanner.stop();
  connectScanner.message.value = "";
};

watch(connectContextKey, resetConnect, { flush: "sync" });
watch(
  connectPairingAvailable,
  (available) => {
    if (!available) {
      resetConnect();
    }
  },
  { flush: "sync" },
);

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
  closeScannedConnectSocket();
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
