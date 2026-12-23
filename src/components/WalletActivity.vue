<template>
  <section class="activity-section">
    <header class="activity-heading">
      <h2>{{ compact ? t("Recent activity") : t("Activity") }}</h2>
      <AppButton v-if="compact" to="/activity" variant="ghost">{{
        t("View all activity")
      }}</AppButton>
      <AppButton
        v-else
        variant="secondary"
        :loading="loading"
        @click="refresh"
        >{{ t("Refresh") }}</AppButton
      >
    </header>
    <p v-if="error" class="helper error" role="alert">
      {{ error }}
      <button class="ghost" @click="refresh">{{ t("Try again") }}</button>
    </p>
    <p v-if="loading" class="helper" role="status">
      {{ t("Loading activity…") }}
    </p>
    <p v-else-if="!error && !items.length" class="activity-empty">
      {{ t("No activity yet. Your transfers will appear here.") }}
    </p>
    <ol v-if="items.length" class="activity-list">
      <li v-for="item in items" :key="item.id">
        <button class="activity-row" @click="openDetail(item)">
          <span class="activity-direction" aria-hidden="true">{{
            item.direction === "incoming"
              ? "↙"
              : item.direction === "outgoing"
                ? "↗"
                : "·"
          }}</span>
          <span class="activity-description"
            ><strong>{{ directionLabel(item) }}</strong
            ><span :title="item.counterparty_account_id">{{
              counterpartyLabel(item)
            }}</span></span
          >
          <span class="activity-amount"
            ><strong>{{ amountLabel(item) }}</strong
            ><time>{{ dateLabel(item.timestamp_ms) }}</time></span
          >
          <StatusBadge
            :tone="item.result_ok === false ? 'danger' : 'neutral'"
            >{{ t(item.status) }}</StatusBadge
          >
          <span class="sr-only">{{ t("View transaction details") }}</span>
        </button>
      </li>
    </ol>
    <div v-if="!compact" class="activity-pagination">
      <AppButton
        variant="secondary"
        :disabled="loading || pageIndex === 0"
        @click="movePage(-1)"
        >{{ t("Previous") }}</AppButton
      >
      <span>{{ t("Page {page}", { page: pageIndex + 1 }) }}</span>
      <AppButton
        variant="secondary"
        :disabled="loading || nextCursor === null"
        @click="movePage(1)"
        >{{ t("Next") }}</AppButton
      >
    </div>
    <AppDialog
      :open="Boolean(selected)"
      variant="drawer"
      :title="t('Transaction details')"
      :close-label="t('Close')"
      @close="closeDetail"
    >
      <template v-if="selected">
        <MetricList :items="detailItems" />
        <p v-if="detailLoading" role="status">
          {{ t("Loading transaction details…") }}
        </p>
        <p v-if="detailError" class="helper error" role="alert">
          {{ detailError }}
        </p>
        <p v-if="detail?.rejectionReason" class="helper error">
          {{ detail.rejectionReason }}
        </p>
        <div class="activity-copy-actions">
          <AppButton
            v-if="selected.tx_hash"
            variant="secondary"
            @click="copy(selected.tx_hash)"
            >{{ t("Copy transaction ID") }}</AppButton
          >
          <AppButton
            v-if="selected.counterparty_account_id"
            variant="secondary"
            @click="copy(selected.counterparty_account_id)"
            >{{ t("Copy address") }}</AppButton
          >
        </div>
        <p v-if="copyMessage" role="status">{{ copyMessage }}</p>
      </template>
    </AppDialog>
  </section>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { AppButton, AppDialog, MetricList, StatusBadge } from "@/components/ui";
import { useSessionStore } from "@/stores/session";
import { useAppI18n } from "@/composables/useAppI18n";
import { compactIdentifier, formatAssetDisplayLabel } from "@/utils/assetId";
import { formatDisplayQuantity } from "@/utils/quantity";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";
import type {
  AccountActivityItem,
  AccountTransactionDetail,
} from "@/types/activity";
const props = withDefaults(
  defineProps<{ compact?: boolean; refreshKey?: number }>(),
  { compact: false, refreshKey: 0 },
);
const session = useSessionStore();
const { t, localeStore } = useAppI18n();
const items = ref<AccountActivityItem[]>([]);
const pageIndex = ref(0);
const pageCursors = ref<Array<string | undefined>>([undefined]);
const nextCursor = ref<string | null>(null);
const loading = ref(false);
const error = ref("");
const selected = ref<AccountActivityItem | null>(null);
const detail = ref<AccountTransactionDetail | null>(null);
const detailLoading = ref(false);
const detailError = ref("");
const copyMessage = ref("");
let generation = 0;
let detailGeneration = 0;
const context = () => ({
  toriiUrl: session.connection.toriiUrl,
  networkId: session.connection.networkId,
  networkPrefix: session.connection.networkPrefix,
  accountId: session.activeAccountId || "",
});
const refresh = async () => {
  const request = ++generation;
  error.value = "";
  items.value = [];
  nextCursor.value = null;
  if (!session.hasAccount) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const page = await window.iroha.fetchAccountActivity({
      ...context(),
      limit: props.compact ? 5 : 25,
      ...(pageCursors.value[pageIndex.value]
        ? { cursor: pageCursors.value[pageIndex.value] }
        : {}),
    });
    if (request === generation) {
      items.value = page.items;
      nextCursor.value = page.nextCursor;
    }
  } catch (cause) {
    if (request === generation)
      error.value = t(
        toUserFacingErrorMessage(cause, t("Unable to load activity.")),
      );
  } finally {
    if (request === generation) loading.value = false;
  }
};
const movePage = (direction: number) => {
  if (loading.value) return;
  if (direction < 0) {
    if (!pageIndex.value) return;
    pageIndex.value -= 1;
  } else {
    if (nextCursor.value === null) return;
    pageCursors.value = [
      ...pageCursors.value.slice(0, pageIndex.value + 1),
      nextCursor.value,
    ];
    pageIndex.value += 1;
  }
  closeDetail();
  void refresh();
};
const closeDetail = () => {
  detailGeneration++;
  selected.value = null;
  detail.value = null;
  detailError.value = "";
  detailLoading.value = false;
  copyMessage.value = "";
};
const openDetail = async (item: AccountActivityItem) => {
  closeDetail();
  selected.value = item;
  if (!item.tx_hash) return;
  const request = ++detailGeneration;
  detailLoading.value = true;
  try {
    const value = await window.iroha.getAccountTransactionDetail({
      ...context(),
      hash: item.tx_hash,
    });
    if (request === detailGeneration) detail.value = value;
  } catch (cause) {
    if (request === detailGeneration)
      detailError.value = t(
        toUserFacingErrorMessage(cause, t("Transaction details unavailable.")),
      );
  } finally {
    if (request === detailGeneration) detailLoading.value = false;
  }
};
const directionLabel = (item: AccountActivityItem) =>
  t(
    item.direction === "incoming"
      ? "Received"
      : item.direction === "outgoing"
        ? "Sent"
        : "Activity",
  );
const counterpartyLabel = (item: AccountActivityItem) => {
  const account = session.accounts.find(
    (account) => account.accountId === item.counterparty_account_id,
  );
  return (
    account?.displayName ||
    (item.counterparty_account_id
      ? compactIdentifier(item.counterparty_account_id)
      : t("Network activity"))
  );
};
const amountLabel = (
  item: Pick<AccountActivityItem, "amount" | "asset_definition_id">,
) =>
  item.amount !== undefined && item.asset_definition_id
    ? `${formatDisplayQuantity(item.amount, localeStore.current)} ${formatAssetDisplayLabel(item.asset_definition_id)}`
    : t("Unavailable");
const dateLabel = (timestamp?: number) => {
  if (timestamp === undefined) return t("Unavailable");
  try {
    return new Intl.DateTimeFormat(localeStore.current, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString();
  }
};
const detailItems = computed(() => {
  const row = selected.value;
  if (!row) return [];
  const unavailable = t("Unavailable");
  return [
    { label: t("Amount"), value: amountLabel(row) },
    ...(row.nexus_fee_receipt
      ? [
          {
            label: t("Fee"),
            value: amountLabel({
              amount: row.nexus_fee_receipt.fee_amount,
              asset_definition_id: row.nexus_fee_receipt.fee_asset_id,
            }),
          },
        ]
      : []),
    {
      label: t("Asset Definition ID"),
      value: row.asset_definition_id || unavailable,
    },
    { label: t("Asset ID"), value: row.asset_id || unavailable },
    { label: t("Account"), value: row.account_id },
    {
      label: t("Counterparty"),
      value: row.counterparty_account_id || unavailable,
    },
    { label: t("Transaction ID"), value: row.tx_hash || unavailable },
    {
      label: t("Time"),
      value: detail.value?.createdAt || dateLabel(row.timestamp_ms),
    },
    { label: t("Status"), value: t(detail.value?.status || row.status) },
    ...(row.result_ok === false
      ? [
          {
            label: t("Rejection reason"),
            value: detail.value?.rejectionReason || unavailable,
          },
        ]
      : []),
    { label: t("Block hash"), value: detail.value?.blockHash || unavailable },
    {
      label: t("Block height"),
      value: detail.value ? String(detail.value.blockHeight) : unavailable,
    },
    {
      label: t("Network fee"),
      value: detail.value?.fee
        ? `${formatDisplayQuantity(detail.value.fee.amount, localeStore.current)} ${formatAssetDisplayLabel(detail.value.fee.assetId)}`
        : unavailable,
    },
  ];
});
const copy = async (text: string) => {
  try {
    await window.iroha.copyTextToClipboard({ text });
    copyMessage.value = t("Copied.");
  } catch {
    copyMessage.value = t("Copy failed. Try again.");
  }
};
watch(
  () => JSON.stringify([context(), props.refreshKey, session.hasAccount]),
  () => {
    pageIndex.value = 0;
    pageCursors.value = [undefined];
    closeDetail();
    void refresh();
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  generation++;
  closeDetail();
});
</script>
<style scoped>
.activity-section {
  min-width: 0;
}
.activity-heading,
.activity-pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
.activity-heading {
  margin-block-end: 16px;
}
.activity-heading h2 {
  margin: 0;
}
.activity-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.activity-list li + li {
  border-top: 1px solid var(--color-border);
}
.activity-row {
  width: 100%;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto auto;
  gap: 16px;
  align-items: center;
  padding: 16px 4px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: var(--color-text);
  text-align: start;
}
.activity-row:hover:not(:disabled) {
  background: var(--color-surface-soft);
  transform: none;
}
.activity-direction {
  font-size: 1.4rem;
  color: var(--color-text-muted);
}
.activity-description,
.activity-amount {
  min-width: 0;
  display: grid;
  gap: 5px;
}
.activity-description > span,
time {
  color: var(--color-text-muted);
  font-size: 0.78rem;
}
.activity-amount {
  text-align: end;
}
.activity-amount strong {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.activity-pagination {
  margin-top: 24px;
}
.activity-empty {
  padding: 24px 0;
  color: var(--color-text-muted);
}
.activity-copy-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 24px;
}
@container (max-width: 680px) {
  .activity-row {
    grid-template-columns: 24px minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px;
  }
  .activity-row > :deep(.ui-status-badge) {
    grid-column: 2 / -1;
    justify-self: start;
  }
}
</style>
