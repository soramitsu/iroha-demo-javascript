<template>
  <div class="wallet-layout">
    <RouteHeaderAction
      ><AppButton variant="secondary" :loading="loading" @click="refresh">{{
        t("Refresh")
      }}</AppButton></RouteHeaderAction
    >
    <section class="wallet-summary">
      <header class="wallet-summary-header">
        <div>
          <p class="section-label">{{ t("Available balance") }}</p>
          <h2 data-testid="wallet-primary-balance">{{ primaryQuantity }}</h2>
          <p class="helper" :title="primaryAsset?.asset">
            {{ primaryLabel }}
          </p>
        </div>
        <div class="wallet-quick-actions">
          <AppButton to="/receive" variant="secondary">{{
            t("Receive")
          }}</AppButton>
          <AppButton :to="sendDestination" :disabled="!canSend">{{
            t("Send")
          }}</AppButton>
        </div>
      </header>
      <InlineAlert
        v-if="session.activeAccount?.localOnly"
        tone="neutral"
        :title="t('Local wallet')"
      >
        <p>
          {{
            t(
              "This wallet is saved locally. Balances stay empty until the account appears on-chain or receives an asset.",
            )
          }}
        </p>
      </InlineAlert>
      <InlineAlert v-if="error" tone="danger" :title="t('Balances unavailable')"
        ><p>{{ error }}</p></InlineAlert
      >
      <p
        v-if="state === 'loading'"
        data-testid="wallet-assets-loading"
        role="status"
      >
        {{ t("Refreshing…") }}
      </p>
      <p
        v-else-if="state === 'ready' && !assets.length"
        class="wallet-empty"
        data-testid="wallet-assets-empty"
      >
        {{ t("No assets yet. Receive funds to get started.") }}
      </p>
      <section
        v-if="assets.length"
        class="wallet-assets"
        :aria-label="t('Assets')"
      >
        <h3>{{ t("Assets") }}</h3>
        <ul class="wallet-asset-list">
          <li v-for="asset in visibleAssets" :key="holdingIdentity(asset)">
            <button
              class="wallet-asset-name"
              :aria-label="`${t('Copy asset ID')}: ${asset.asset}`"
              :title="asset.asset"
              @click="copyAsset(asset.asset)"
            >
              <strong>{{ formatAssetDisplayLabel(asset.asset) }}</strong>
              <span v-if="asset.scope !== 'global'">{{ asset.scope }}</span>
              <span
                v-if="
                  formatAssetDisplayLabel(asset.asset) !==
                  compactIdentifier(extractAssetDefinitionId(asset.asset))
                "
                >{{
                  compactIdentifier(extractAssetDefinitionId(asset.asset))
                }}</span
              >
            </button>
            <strong class="wallet-asset-quantity">{{
              formatDisplayQuantity(asset.quantity, localeStore.current)
            }}</strong>
            <AppButton
              :to="assetSendDestination(asset.asset)"
              :disabled="
                asset.scope !== 'global' || !hasBalance(asset.quantity)
              "
              variant="ghost"
              >{{ t("Send") }}</AppButton
            >
          </li>
        </ul>
        <AppButton
          v-if="visibleAssets.length < totalAssets"
          variant="secondary"
          :loading="loading"
          @click="visibleAssetCount += 50"
          >{{ t("Load more assets") }}</AppButton
        >
        <p v-if="copyMessage" role="status" class="helper">{{ copyMessage }}</p>
      </section>
      <TechnicalDisclosure :summary="t('Wallet details')">
        <p class="helper">{{ t("Account ID") }}</p>
        <p class="mono wallet-account-id">{{ session.activeAccountId }}</p>
        <AppButton
          variant="ghost"
          @click="copyAsset(session.activeAccountId || '')"
          >{{ t("Copy address") }}</AppButton
        >
      </TechnicalDisclosure>
    </section>
    <WalletActivity compact :refresh-key="refreshKey" />
  </div>
</template>
<script setup lang="ts">
import { holdingIdentity, readWalletHoldings } from "@/utils/walletHoldings";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import {
  AppButton,
  InlineAlert,
  RouteHeaderAction,
  TechnicalDisclosure,
} from "@/components/ui";
import WalletActivity from "@/components/WalletActivity.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import { fetchAccountAssets } from "@/services/iroha";
import { useSessionStore } from "@/stores/session";
import type { AccountAssetItem } from "@/types/iroha";
import {
  compactIdentifier,
  extractAssetDefinitionId,
  formatAssetDisplayLabel,
  resolveWalletAsset,
} from "@/utils/assetId";
import {
  formatDisplayQuantity,
  parseCanonicalQuantity,
} from "@/utils/quantity";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";
const session = useSessionStore();
const { localeStore, t } = useAppI18n();
const assets = ref<AccountAssetItem[]>([]);
const totalAssets = ref(0);
const state = ref<"unknown" | "loading" | "ready" | "error">("unknown");
const loading = ref(false);
const error = ref("");
const copyMessage = ref("");
const refreshKey = ref(0);
let generation = 0;
const visibleAssetCount = ref(50);
const visibleAssets = computed(() =>
  assets.value.slice(0, visibleAssetCount.value),
);
const primaryAsset = computed(() =>
  resolveWalletAsset(assets.value, session.connection.assetDefinitionId),
);
const primaryLabel = computed(() =>
  state.value === "loading"
    ? t("Loading…")
    : state.value === "error"
      ? t("Unavailable")
      : primaryAsset.value
        ? formatAssetDisplayLabel(primaryAsset.value.asset)
        : t("No holding"),
);
const primaryQuantity = computed(() => {
  if (state.value === "loading") return t("—");
  if (state.value === "error") return t("Unavailable");
  return primaryAsset.value
    ? formatDisplayQuantity(primaryAsset.value.quantity, localeStore.current)
    : t("—");
});
const hasBalance = (quantity: string) => {
  try {
    return parseCanonicalQuantity(quantity).mantissa > 0n;
  } catch {
    return false;
  }
};
const canSend = computed(() =>
  Boolean(
    primaryAsset.value &&
      state.value === "ready" &&
      hasBalance(primaryAsset.value.quantity),
  ),
);
const assetSendDestination = (assetId: string) =>
  `/send?asset=${encodeURIComponent(extractAssetDefinitionId(assetId))}`;
const sendDestination = computed(() =>
  primaryAsset.value ? assetSendDestination(primaryAsset.value.asset) : "/send",
);
const loadAssets = async () => {
  const request = ++generation;
  error.value = "";
  loading.value = true;
  assets.value = [];
  totalAssets.value = 0;
  visibleAssetCount.value = 50;
  state.value = "loading";
  if (!session.hasAccount) {
    loading.value = false;
    state.value = "unknown";
    return;
  }
  try {
    const response = await readWalletHoldings(
      (page) =>
        fetchAccountAssets({
          toriiUrl: session.connection.toriiUrl,
          networkId: session.connection.networkId,
          accountId: session.activeAccountId || "",
          networkPrefix: session.connection.networkPrefix,
          ...page,
        }),
      () => request === generation,
    );
    if (request !== generation) return;
    assets.value = response;
    totalAssets.value = response.length;
    state.value = "ready";
    if (assets.value.length && session.activeAccount?.localOnly)
      session.updateActiveAccount({ localOnly: false });
  } catch (cause) {
    if (request !== generation) return;
    state.value = "error";
    error.value = t(
      toUserFacingErrorMessage(cause, t("Unable to load wallet balances.")),
    );
  } finally {
    if (request === generation) loading.value = false;
  }
};
const refresh = () => {
  refreshKey.value++;
  void loadAssets();
};
const copyAsset = async (text: string) => {
  try {
    await window.iroha.copyTextToClipboard({ text });
    copyMessage.value = t("Copied.");
  } catch {
    copyMessage.value = t("Copy failed. Try again.");
  }
};
watch(
  () =>
    JSON.stringify([
      session.connection,
      session.activeAccountId,
      session.hasAccount,
    ]),
  () => {
    copyMessage.value = "";
    void loadAssets();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  generation++;
});
</script>
<style scoped>
.wallet-layout {
  display: grid;
  gap: 32px;
  max-width: 1120px;
  margin-inline: auto;
}
.wallet-summary {
  display: grid;
  gap: 24px;
  padding-block-end: 28px;
  border-bottom: 1px solid var(--color-border);
}
.wallet-summary-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding-block: 12px;
}
.wallet-summary-header h2 {
  margin: 6px 0;
  font-size: clamp(2rem, 5vw, 3.5rem);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.wallet-summary-header p {
  margin: 0;
}
.wallet-quick-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.wallet-assets h3 {
  margin: 0 0 12px;
}
.wallet-asset-list {
  list-style: none;
  padding: 0;
  margin: 0 0 12px;
}
.wallet-asset-list li {
  display: grid;
  grid-template-columns: minmax(150px, 1fr) minmax(0, 2fr) auto;
  gap: 16px;
  align-items: center;
  min-height: 76px;
  border-bottom: 1px solid var(--color-border);
}
.wallet-asset-name {
  display: grid;
  gap: 4px;
  min-width: 0;
  min-height: 52px;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--color-text);
  text-align: start;
  box-shadow: none;
}
.wallet-asset-name span {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}
.wallet-asset-quantity {
  text-align: end;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.wallet-account-id {
  overflow-wrap: anywhere;
}
.wallet-empty {
  margin: 0;
  color: var(--color-text-muted);
}
@container (max-width: 580px) {
  .wallet-summary-header {
    align-items: start;
    flex-direction: column;
  }
  .wallet-asset-list li {
    gap: 8px;
  }
}
</style>
