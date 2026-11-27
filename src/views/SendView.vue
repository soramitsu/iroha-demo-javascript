<template>
  <section class="send-shell">
    <header class="send-header">
      <div>
        <p class="section-label">{{ t("From") }}</p>
        <h2>{{ activeAccountLabel }}</h2>
      </div>
      <div v-if="!review" class="send-tools">
        <AppButton variant="secondary" @click="toggleScanner">{{
          t("Scan payment QR")
        }}</AppButton>
        <AppButton variant="ghost" @click="scanner.openFilePicker">{{
          t("Upload QR image")
        }}</AppButton>
        <input
          ref="scannerFileInputRef"
          type="file"
          accept="image/*"
          class="sr-only"
          :aria-label="t('Upload QR image')"
          @change="scanner.decodeFile"
        />
      </div>
    </header>
    <QrScannerSheet
      :open="scannerSheetOpen"
      :title="t('Scan payment QR')"
      :description="t('Scan a wallet address QR.')"
      :close-label="t('Cancel')"
      @close="closeScanner"
    >
      <div class="scanner-frame active">
        <div class="scanner">
          <video ref="scannerVideoRef" autoplay muted playsinline></video>
        </div>
      </div>
    </QrScannerSheet>
    <div class="send-layout">
      <aside class="send-balance-card">
        <p class="section-label">{{ t("Available balance") }}</p>
        <strong>{{ displayQuantity(activeAssetBalance) }}</strong>
        <span>{{ activeAssetLabel }}</span>
        <p v-if="assetsError" class="helper error" role="alert">
          {{ assetsError }}
        </p>
      </aside>
      <section class="send-form-card">
        <form v-if="!review" @submit.prevent="openReview">
          <div class="form-grid">
            <label>
              {{ t("Asset") }}
              <select
                v-model="selectedAssetDefinitionId"
                :disabled="preparing || assetsLoading"
                data-testid="send-asset-select"
              >
                <option
                  v-for="asset in assetOptions"
                  :key="asset.id"
                  :value="asset.id"
                >
                  {{ asset.label }}
                </option>
              </select>
            </label>
            <label>
              {{ t("Recipient") }}
              <input
                v-model="form.destination"
                data-testid="destination-account-input"
                autocomplete="off"
                spellcheck="false"
                required
                aria-describedby="send-recipient-hint"
              />
              <span id="send-recipient-hint" class="helper">{{
                t("Paste a wallet address or enter a registered alias.")
              }}</span>
            </label>
            <label>
              {{ t("Amount") }}
              <input
                v-model="form.quantity"
                type="text"
                inputmode="decimal"
                data-testid="send-amount-input"
                required
                aria-required="true"
                :aria-describedby="
                  amountValidationMessage ? 'send-amount-feedback' : undefined
                "
                :aria-invalid="amountValidationMessage ? 'true' : undefined"
                @blur="amountTouched = true"
              />
              <span
                v-if="amountValidationMessage"
                id="send-amount-feedback"
                class="field-feedback error"
                data-testid="send-amount-feedback"
                role="alert"
                >{{ amountValidationMessage }}</span
              >
            </label>
            <label
              >{{ t("Memo (optional)")
              }}<input v-model="form.memo" maxlength="256"
            /></label>
          </div>
          <p class="helper">
            {{
              t(
                "Your network fee and maximum total will appear before you send.",
              )
            }}
          </p>
          <p
            v-if="!networkWriteSupported"
            class="helper"
            data-testid="send-write-prerequisite"
          >
            {{ networkWritePrerequisite }}
          </p>
          <p v-if="scannerMessage" class="helper">{{ scannerMessage }}</p>
          <div class="send-actions">
            <AppButton
              v-if="pendingRecoveryFailed"
              variant="secondary"
              data-testid="send-pending-retry"
              @click="recoverPendingPayment(currentContext, reviewGeneration)"
              >{{ t("Try again") }}</AppButton
            >
            <AppButton
              v-if="preparing"
              variant="secondary"
              @click="cancelReview"
              >{{ t("Cancel") }}</AppButton
            >
            <AppButton
              type="submit"
              data-testid="send-review-button"
              :loading="preparing || recoveringPending"
              :disabled="
                preparing ||
                recoveringPending ||
                pendingRecoveryFailed ||
                !isValid
              "
              >{{
                preparing
                  ? t("Checking recipient and fee…")
                  : recoveringPending
                    ? t("Please wait…")
                    : t("Review payment")
              }}</AppButton
            >
          </div>
        </form>
        <template v-else>
          <header class="review-header">
            <p class="section-label">
              {{ pendingHash ? t("Payment submitted") : t("Review payment") }}
            </p>
            <h2>
              {{ displayQuantity(review.transfer.quantity) }}
              {{
                formatAssetDefinitionLabel(review.transfer.assetDefinitionId)
              }}
            </h2>
          </header>
          <MetricList :items="reviewItems" />
          <dl class="send-fee-summary">
            <template
              v-for="(line, index) in review.feeLines"
              :key="`${line.kind}:${line.assetDefinitionId}:${index}`"
            >
              <dt>
                {{ t("Maximum network fee") }}
                <span class="helper">{{
                  line.kind === "nexus" ? t("Network") : t("Execution")
                }}</span>
              </dt>
              <dd>
                {{ displayQuantity(line.maximumAmount) }}
                {{ formatAssetDefinitionLabel(line.assetDefinitionId) }}
              </dd>
            </template>
            <template v-if="!review.feeLines.length"
              ><dt>{{ t("Maximum network fee") }}</dt>
              <dd>{{ displayQuantity("0") }}</dd></template
            >
            <template
              v-for="line in review.maximumDebits"
              :key="line.assetDefinitionId"
            >
              <dt class="send-total">{{ t("Maximum total debit") }}</dt>
              <dd class="send-total">
                {{ displayQuantity(line.maximumAmount) }}
                {{ formatAssetDefinitionLabel(line.assetDefinitionId) }}
              </dd>
            </template>
          </dl>
          <p class="helper">
            {{
              t(
                "These are the maximum amounts you authorize. The final fee may be lower.",
              )
            }}
          </p>
          <TechnicalDisclosure :summary="t('Payment details')">
            <MetricList
              :items="[
                { label: t('NetworkId'), value: review.context.networkId },
                { label: t('Torii endpoint'), value: review.context.toriiUrl },
                {
                  label: t('Asset ID'),
                  value: review.transfer.assetDefinitionId,
                },
              ]"
            />
          </TechnicalDisclosure>
          <p v-if="reviewExpired && !pendingHash" class="helper" role="status">
            {{ t("Review timed out. Review this payment again.") }}
          </p>
          <div class="send-actions split">
            <AppButton
              v-if="!pendingHash"
              variant="secondary"
              :disabled="sending"
              @click="cancelReview"
              >{{ t("Edit payment") }}</AppButton
            >
            <AppButton
              v-if="reviewExpired && !pendingHash"
              data-testid="send-review-again-button"
              :loading="preparing"
              @click="openReview"
              >{{ t("Review again") }}</AppButton
            >
            <AppButton
              v-else
              data-testid="send-confirm-button"
              :loading="sending"
              :disabled="sending"
              @click="handleSend"
              >{{
                pendingHash ? t("Check payment status") : t("Confirm and send")
              }}</AppButton
            >
          </div>
        </template>
        <InlineAlert
          v-if="statusMessage"
          :tone="statusTone"
          :title="statusTitle"
          ><p>{{ statusMessage }}</p></InlineAlert
        >
        <div v-if="pendingHash" class="send-pending-hash">
          <p class="helper">
            {{
              t(
                "Payment status is still being confirmed. Checking again will not send another payment.",
              )
            }}
          </p>
          <p class="mono">{{ pendingHash }}</p>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { readWalletHoldings } from "@/utils/walletHoldings";
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue";
import {
  AppButton,
  InlineAlert,
  MetricList,
  QrScannerSheet,
  TechnicalDisclosure,
} from "@/components/ui";
import { useAppI18n } from "@/composables/useAppI18n";
import { useQrScanner } from "@/composables/useQrScanner";
import {
  fetchAccountAssets,
  getPendingAssetTransfer,
  prepareAssetTransfer,
  confirmAssetTransfer,
  cancelAssetTransfer,
} from "@/services/iroha";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import type { AccountAssetsResponse } from "@/types/iroha";
import type {
  AssetTransferContext,
  PreparedAssetTransfer,
} from "@/types/assetTransfer";
import { CHAIN_PRESETS } from "@/constants/chains";
import { getAccountDisplayLabel, getPublicAccountId } from "@/utils/accountId";
import {
  extractAssetDefinitionId,
  formatAssetDefinitionLabel,
  resolveWalletAsset,
} from "@/utils/assetId";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";
import {
  compareCanonicalQuantities,
  formatDisplayQuantity,
  parseCanonicalQuantity,
  type CanonicalQuantity,
} from "@/utils/quantity";
import { appendTransactionFee } from "@/utils/transactionFee";
import { assertFinalizedSubmissionResult } from "@/utils/transactionFinality";

const session = useSessionStore();
const endpoint = useEndpointStore();
const { t, localeStore } = useAppI18n();
const activeAccount = computed(() => session.activeAccount);
const activeAccountId = computed(() =>
  getPublicAccountId(activeAccount.value, session.connection.networkPrefix),
);
const activeAccountLabel = computed(() =>
  getAccountDisplayLabel(
    activeAccount.value,
    t("Configure account first"),
    session.connection.networkPrefix,
  ),
);
const currentContext = computed<AssetTransferContext>(() => ({
  toriiUrl: session.connection.toriiUrl,
  chainId: session.connection.chainId,
  networkId: session.connection.networkId,
  networkPrefix: session.connection.networkPrefix,
  accountId: activeAccountId.value,
}));
const displayQuantity = (value: string) =>
  formatDisplayQuantity(value, localeStore.current);
const form = reactive({ destination: "", quantity: "", memo: "" });
const assets = ref<AccountAssetsResponse["items"]>([]);
const assetsError = ref("");
const assetsLoading = ref(false);
const review = ref<PreparedAssetTransfer | null>(null);
const preparing = ref(false);
const recoveringPending = ref(false);
const pendingRecoveryFailed = ref(false);
const sending = ref(false);
const pendingHash = ref("");
const reviewExpired = ref(false);
const statusMessage = ref("");
const statusTitle = ref("");
const statusTone = ref<"success" | "danger" | "neutral">("neutral");
const amountTouched = ref(false);
let assetRequestGeneration = 0;
let reviewGeneration = 0;
let reviewTimer: ReturnType<typeof setTimeout> | undefined;
const requestedAsset =
  new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("asset") ??
  "";
const selectedAssetDefinitionId = ref(requestedAsset);
const assetOptions = computed(() =>
  assets.value
    .filter((asset) => asset.scope === "global")
    .map((asset) => ({
      id: extractAssetDefinitionId(asset.asset),
      label: formatAssetDefinitionLabel(asset.asset),
    })),
);
const activeAsset = computed(() =>
  selectedAssetDefinitionId.value
    ? (assets.value.find(
        (asset) =>
          asset.scope === "global" &&
          extractAssetDefinitionId(asset.asset) ===
            selectedAssetDefinitionId.value,
      ) ?? null)
    : resolveWalletAsset(assets.value, session.connection.assetDefinitionId),
);
const activeAssetDefinitionId = computed(() =>
  extractAssetDefinitionId(activeAsset.value?.asset),
);
const activeAssetLabel = computed(() =>
  formatAssetDefinitionLabel(activeAssetDefinitionId.value, t("—")),
);
const activeAssetBalance = computed(
  () =>
    activeAsset.value?.quantity ??
    (assetsLoading.value
      ? t("Refreshing…")
      : assetsError.value
        ? t("Unavailable")
        : t("—")),
);
const normalizedQuantity = computed(() => form.quantity);
const parsedQuantity = computed<CanonicalQuantity | null>(() => {
  try {
    return form.quantity ? parseCanonicalQuantity(form.quantity) : null;
  } catch {
    return null;
  }
});
const parsedBalance = computed<CanonicalQuantity | null>(() => {
  try {
    return activeAsset.value
      ? parseCanonicalQuantity(activeAsset.value.quantity)
      : null;
  } catch {
    return null;
  }
});
const scannerSheetOpen = ref(false);
const scanner = useQrScanner(
  (payload) => {
    form.destination = payload.trim();
    closeScanner();
  },
  { translate: t },
);
const scannerVideoRef = scanner.videoRef;
const scannerFileInputRef = scanner.fileInputRef;
const scannerMessage = scanner.message;
const amountValidationMessage = computed(() => {
  if (!normalizedQuantity.value) {
    return amountTouched.value
      ? t("{label} must be greater than zero.", { label: t("Amount") })
      : "";
  }
  if (!parsedQuantity.value) {
    try {
      parseCanonicalQuantity(normalizedQuantity.value);
    } catch (cause) {
      return t(toUserFacingErrorMessage(cause, t("Transaction failed.")));
    }
  }
  if (!parsedQuantity.value || parsedQuantity.value.mantissa <= 0n) {
    return t("{label} must be greater than zero.", { label: t("Amount") });
  }
  if (assetsLoading.value) return t("Refreshing…");
  if (assetsError.value) return assetsError.value;
  if (!activeAsset.value || !parsedBalance.value) {
    return t("No assets found for this account.");
  }
  if (
    compareCanonicalQuantities(parsedQuantity.value, parsedBalance.value) > 0
  ) {
    return t("Amount exceeds available {label} ({amount} {symbol}).", {
      label: activeAssetLabel.value,
      amount: activeAssetBalance.value,
      symbol: activeAssetLabel.value,
    });
  }
  return "";
});
const networkWriteSupported = computed(
  () =>
    endpoint.writeAllowed &&
    endpoint.inspection?.features.assetTransfers.supported === true,
);
const networkWritePrerequisite = computed(() => {
  if (endpoint.state === "checking") {
    return t("Wait for endpoint capability inspection to finish.");
  }
  if (!endpoint.writeAllowed) {
    return (
      endpoint.diagnostic ||
      t("Writes are blocked until the endpoint identity is verified.")
    );
  }
  return t(
    "This endpoint does not advertise the required asset transfer operation.",
  );
});
const isValid = computed(() =>
  Boolean(
    activeAccount.value &&
      activeAccountId.value &&
      activeAssetDefinitionId.value &&
      activeAsset.value &&
      form.destination.trim() &&
      parsedQuantity.value &&
      parsedQuantity.value.mantissa > 0n &&
      !amountValidationMessage.value &&
      networkWriteSupported.value,
  ),
);

const refreshAssets = async () => {
  const toriiUrl = session.connection.toriiUrl;
  const accountId = activeAccountId.value;
  const generation = ++assetRequestGeneration;
  assets.value = [];
  assetsError.value = "";
  assetsLoading.value = false;
  if (!toriiUrl || !accountId) return;
  assetsLoading.value = true;
  try {
    const networkId = session.connection.networkId;
    const networkPrefix = session.connection.networkPrefix;
    const result = await readWalletHoldings(
      (page) =>
        fetchAccountAssets({
          toriiUrl,
          networkId,
          accountId,
          networkPrefix,
          ...page,
        }),
      () => generation === assetRequestGeneration,
    );
    if (generation !== assetRequestGeneration) return;
    assets.value = result;
  } catch (cause) {
    if (generation !== assetRequestGeneration) return;
    assetsError.value = t(
      toUserFacingErrorMessage(cause, t("Unable to load wallet balances.")),
    );
  } finally {
    if (generation === assetRequestGeneration) assetsLoading.value = false;
  }
};

const reviewItems = computed(() =>
  review.value
    ? [
        { label: t("From"), value: review.value.context.accountId },
        {
          label: t("Recipient"),
          value: review.value.transfer.destinationAccountId,
        },
        {
          label: t("Network"),
          value:
            CHAIN_PRESETS.find(
              (preset) =>
                preset.connection.toriiUrl === review.value?.context.toriiUrl &&
                preset.connection.chainId === review.value?.context.chainId &&
                preset.connection.networkPrefix ===
                  review.value?.context.networkPrefix,
            )?.label ?? review.value.context.toriiUrl,
        },
        {
          label: t("Memo (optional)"),
          value: review.value.transfer.memo || t("—"),
        },
      ]
    : [],
);

const cancelReview = () => {
  reviewGeneration += 1;
  cancelAssetTransfer(
    review.value ? { reviewToken: review.value.reviewToken } : {},
  );
  clearTimeout(reviewTimer);
  review.value = null;
  reviewExpired.value = false;
  preparing.value = false;
  recoveringPending.value = false;
  pendingRecoveryFailed.value = false;
  sending.value = false;
  statusMessage.value = "";
};
const adoptReview = (prepared: PreparedAssetTransfer) => {
  clearTimeout(reviewTimer);
  review.value = prepared;
  reviewExpired.value = Date.now() >= prepared.reviewExpiresAtMs;
  reviewTimer = setTimeout(
    () => {
      reviewExpired.value = true;
    },
    Math.max(0, prepared.reviewExpiresAtMs - Date.now()),
  );
  void nextTick(() =>
    document
      .querySelector<HTMLButtonElement>('[data-testid="send-confirm-button"]')
      ?.focus(),
  );
};
const openReview = async () => {
  if (
    !isValid.value ||
    preparing.value ||
    recoveringPending.value ||
    pendingRecoveryFailed.value ||
    sending.value ||
    pendingHash.value
  )
    return;
  cancelReview();
  const generation = reviewGeneration;
  preparing.value = true;
  try {
    const prepared = await prepareAssetTransfer({
      ...currentContext.value,
      assetDefinitionId: activeAssetDefinitionId.value,
      destinationAccountId: form.destination.trim(),
      quantity: normalizedQuantity.value,
      ...(form.memo.trim() ? { memo: form.memo.trim() } : {}),
    });
    if (generation !== reviewGeneration) {
      cancelAssetTransfer({ reviewToken: prepared.reviewToken });
      return;
    }
    adoptReview(prepared);
  } catch (cause) {
    if (generation !== reviewGeneration) return;
    statusTone.value = "danger";
    statusTitle.value = t("Payment review unavailable");
    statusMessage.value = t(
      t(
        toUserFacingErrorMessage(
          cause,
          t("Unable to check the recipient and network fee."),
        ),
      ),
    );
  } finally {
    if (generation === reviewGeneration) preparing.value = false;
  }
};

const handleSend = async () => {
  const prepared = review.value;
  if (!prepared || sending.value || (!pendingHash.value && reviewExpired.value))
    return;
  const generation = reviewGeneration;
  sending.value = true;
  statusMessage.value = "";
  try {
    const outcome = await confirmAssetTransfer({
      reviewToken: prepared.reviewToken,
      expectedContext: currentContext.value,
    });
    if (generation !== reviewGeneration) return;
    if (outcome.kind === "review_changed") {
      adoptReview(outcome.review);
      statusTone.value = "neutral";
      statusTitle.value = t("Network fee updated");
      statusMessage.value = t(
        "Review the updated maximum amounts before confirming again.",
      );
    } else if (outcome.kind === "pending") {
      pendingHash.value = outcome.transactionHash;
      statusTone.value = "neutral";
      statusTitle.value = t("Waiting for confirmation");
      statusMessage.value = t(
        "Your payment has a transaction reference. Its final status is not available yet.",
      );
    } else if (outcome.kind === "rejected") {
      pendingHash.value = "";
      cancelReview();
      statusTone.value = "danger";
      statusTitle.value = t("Payment rejected");
      statusMessage.value = outcome.message;
    } else {
      assertFinalizedSubmissionResult(outcome.result);
      pendingHash.value = "";
      cancelReview();
      const completionGeneration = reviewGeneration;
      form.quantity = "";
      amountTouched.value = false;
      form.memo = "";
      await nextTick();
      if (completionGeneration !== reviewGeneration) return;
      statusTone.value = "success";
      statusTitle.value = t("Transfer finalized");
      statusMessage.value = appendTransactionFee(
        t("Transfer finalized in block {height}: {hash}", {
          height: outcome.result.finality.blockHeight,
          hash: outcome.result.hash,
        }),
        outcome.result,
        t,
      );
      await refreshAssets();
    }
  } catch (cause) {
    if (generation !== reviewGeneration) return;
    statusTone.value = "danger";
    statusTitle.value = t("Payment confirmation unavailable");
    statusMessage.value = t(
      t(
        toUserFacingErrorMessage(
          cause,
          t("Review this payment again before sending."),
        ),
      ),
    );
    if (!pendingHash.value) reviewExpired.value = true;
  } finally {
    if (generation === reviewGeneration) sending.value = false;
  }
};
const toggleScanner = async () => {
  scannerSheetOpen.value = true;
  await scanner.start();
};
const closeScanner = () => {
  scannerSheetOpen.value = false;
  scanner.stop();
};
const recoverPendingPayment = async (
  context: AssetTransferContext,
  generation: number,
) => {
  if (!context.accountId) return;
  recoveringPending.value = true;
  pendingRecoveryFailed.value = false;
  statusMessage.value = "";
  try {
    const pending = await getPendingAssetTransfer(context);
    if (generation !== reviewGeneration || !pending) return;
    pendingHash.value = pending.transactionHash;
    adoptReview(pending.review);
    statusTone.value = "neutral";
    statusTitle.value = t("Waiting for confirmation");
    statusMessage.value = t(
      "Payment status is still being confirmed. Checking again will not send another payment.",
    );
  } catch (cause) {
    if (generation !== reviewGeneration) return;
    pendingRecoveryFailed.value = true;
    statusTone.value = "danger";
    statusTitle.value = t("Payment confirmation unavailable");
    statusMessage.value = t(
      toUserFacingErrorMessage(cause, t("Payment confirmation unavailable")),
    );
  } finally {
    if (generation === reviewGeneration) recoveringPending.value = false;
  }
};
watch(
  () =>
    JSON.stringify([
      currentContext.value,
      session.connection.assetDefinitionId,
    ]),
  () => {
    cancelReview();
    const generation = reviewGeneration;
    pendingHash.value = "";
    selectedAssetDefinitionId.value = requestedAsset;
    // A slow or unavailable balance read must not hide a submitted payment.
    void refreshAssets();
    void recoverPendingPayment({ ...currentContext.value }, generation);
  },
  { immediate: true },
);
watch(
  () => JSON.stringify([form, selectedAssetDefinitionId.value]),
  () => {
    if (!pendingHash.value && (review.value || preparing.value)) cancelReview();
  },
);
watch(assets, () => {
  if (
    !assets.value.some(
      (asset) =>
        asset.scope === "global" &&
        extractAssetDefinitionId(asset.asset) ===
          selectedAssetDefinitionId.value,
    )
  ) {
    selectedAssetDefinitionId.value = extractAssetDefinitionId(
      resolveWalletAsset(assets.value, session.connection.assetDefinitionId)
        ?.asset,
    );
  }
});
onBeforeUnmount(() => {
  cancelReview();
  scanner.stop();
});
</script>

<style scoped>
.send-shell {
  display: grid;
  gap: var(--space-5);
  max-width: 1080px;
  margin-inline: auto;
}

.send-header,
.send-tools,
.send-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.send-header h2,
.send-header p,
.review-header h2,
.review-header p,
.send-balance-card p {
  margin: 0;
}

.send-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-5);
}

.send-balance-card {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-3);
  padding-block: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}
.send-balance-card strong {
  font-size: clamp(1.5rem, 3vw, 2rem);
  line-height: 1.2;
}
.send-form-card {
  min-width: 0;
  display: grid;
  gap: var(--space-4);
}
.send-form-card label {
  min-width: 0;
}
.send-form-card :is(input, select, textarea) {
  min-width: 0;
  width: 100%;
}

.send-actions {
  justify-content: flex-end;
}

.send-actions.split {
  justify-content: space-between;
}

.send-fee-summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-3);
  margin: 0;
}
.send-fee-summary dd {
  margin: 0;
  text-align: end;
  overflow-wrap: anywhere;
}
.send-total {
  font-weight: 600;
  padding-block-start: var(--space-3);
  border-top: 1px solid var(--color-border);
}
.send-pending-hash,
.send-balance-card strong {
  overflow-wrap: anywhere;
  min-width: 0;
}
.send-form-card form {
  display: grid;
  gap: var(--space-4);
}

.field-feedback {
  overflow-wrap: anywhere;
  unicode-bidi: plaintext;
}

.error {
  color: var(--color-danger);
}

@media (max-width: 760px) {
  .send-header,
  .send-tools,
  .send-actions,
  .send-actions.split {
    align-items: stretch;
    flex-direction: column;
  }

  .send-layout {
    grid-template-columns: 1fr;
  }
}
</style>
