<template>
  <section
    class="card offline-evidence"
    aria-labelledby="offline-status-heading"
  >
    <header class="card-header">
      <h2 id="offline-status-heading">{{ t("Offline evidence") }}</h2>
      <StatusBadge tone="neutral">{{ t("Read only") }}</StatusBadge>
    </header>
    <p class="helper">{{ t("Evidence must be verified before use.") }}</p>
    <p v-if="!canRead" class="helper">
      {{ t("Set up network and wallet first.") }}
    </p>
    <form class="offline-evidence-form" @submit.prevent="readEvidence">
      <label>
        <span id="offline-kind-label">{{ t("Action") }}</span>
        <select
          v-model="kind"
          data-testid="offline-kind"
          aria-labelledby="offline-kind-label"
        >
          <option
            v-for="option in kinds"
            :key="option.kind"
            :value="option.kind"
          >
            {{ t(option.label) }}
          </option>
        </select>
      </label>
      <label
        ><span>{{ t("Scheme ID") }}</span
        ><input
          v-model="schemeId"
          data-testid="offline-scheme"
          autocomplete="off"
          spellcheck="false"
          required
          pattern="[0-9a-f]{64}"
          maxlength="64"
      /></label>
      <label
        ><span>{{ t("Wallet ID") }}</span
        ><input
          v-model="walletId"
          data-testid="offline-wallet"
          autocomplete="off"
          spellcheck="false"
          required
          pattern="[0-9a-f]{64}"
          maxlength="64"
      /></label>
      <label
        ><span>{{ ledger ? t("Entrypoint hash") : t("Request ID") }}</span
        ><input
          v-model="requestId"
          data-testid="offline-request"
          autocomplete="off"
          spellcheck="false"
          required
          pattern="[0-9a-f]{64}"
          maxlength="64"
      /></label>
      <label v-if="epoch"
        ><span>{{ t("Epoch boundary") }}</span
        ><input
          v-model="boundary"
          data-testid="offline-boundary"
          inputmode="numeric"
          required
          pattern="[1-9][0-9]*"
          maxlength="20"
      /></label>
      <AppButton type="submit" :disabled="loading || !canRead">{{
        loading ? t("Loading…") : t("Load")
      }}</AppButton>
    </form>
    <p v-if="error" class="message error" role="alert">{{ error }}</p>
    <div v-if="result" class="offline-result" role="status">
      <StatusBadge tone="warning">{{ t("Unverified evidence") }}</StatusBadge>
      <dl>
        <dt>{{ t("Payload bytes") }}</dt>
        <dd>{{ n(result.canonicalResponseOriginal.byteLength) }}</dd>
      </dl>
      <AppButton variant="secondary" @click="saveOriginal">{{
        t("Save")
      }}</AppButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { AppButton, StatusBadge } from "@/components/ui";
import { useAppI18n } from "@/composables/useAppI18n";
import { getOfflineWalletOriginal } from "@/services/iroha";
import { useSessionStore } from "@/stores/session";
import type {
  OfflineWalletOriginal,
  OfflineWalletSelection,
} from "@/types/offline";

const { t, n } = useAppI18n();
const session = useSessionStore();
const kinds = [
  { kind: "load-issuance", label: "Load receipt" },
  { kind: "load-finality", label: "Load finality" },
  { kind: "load-epoch", label: "Load epoch" },
  { kind: "ledger-finality", label: "Ledger finality" },
  { kind: "ledger-epoch", label: "Ledger epoch" },
] as const;
const kind = ref<OfflineWalletSelection["kind"]>("load-issuance");
const schemeId = ref("");
const walletId = ref("");
const requestId = ref("");
const boundary = ref("2");
const ledger = computed(() => kind.value.startsWith("ledger-"));
const epoch = computed(() => kind.value.endsWith("-epoch"));
const loading = ref(false);
const result = ref<OfflineWalletOriginal | null>(null);
const error = ref("");
let generation = 0;
const context = computed(() => ({
  toriiUrl: session.connection.toriiUrl,
  networkId: session.connection.networkId,
  networkPrefix: session.connection.networkPrefix,
  accountId: session.activeAccount?.accountId ?? "",
}));
const canRead = computed(() =>
  Boolean(
    context.value.accountId &&
      context.value.networkId &&
      session.activeAccount?.hasStoredSecret &&
      !session.activeAccount.localOnly,
  ),
);
const clearResult = () => {
  generation += 1;
  loading.value = false;
  result.value = null;
  error.value = "";
};
watch([context, kind, schemeId, walletId, requestId, boundary], clearResult, {
  flush: "sync",
});
onBeforeUnmount(clearResult);

const downloadUrls = new Set<string>();
const saveOriginal = () => {
  if (!result.value) return;
  const url = URL.createObjectURL(
    new Blob([Uint8Array.from(result.value.canonicalResponseOriginal)], {
      type: "application/x-norito",
    }),
  );
  downloadUrls.add(url);
  const link = document.createElement("a");
  link.href = url;
  link.download = `offline-${result.value.kind}.norito`;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    downloadUrls.delete(url);
  }, 1000);
};
onBeforeUnmount(() => {
  for (const url of downloadUrls) URL.revokeObjectURL(url);
  downloadUrls.clear();
});

const readEvidence = async () => {
  if (!canRead.value || loading.value) return;
  const current = ++generation;
  result.value = null;
  error.value = "";
  loading.value = true;
  const common = { schemeId: schemeId.value, walletId: walletId.value };
  const selection: OfflineWalletSelection =
    kind.value === "load-epoch"
      ? {
          kind: kind.value,
          selection: {
            ...common,
            requestId: requestId.value,
            boundary: boundary.value,
          },
        }
      : kind.value === "ledger-epoch"
        ? {
            kind: kind.value,
            selection: {
              ...common,
              entrypointHash: requestId.value,
              boundary: boundary.value,
            },
          }
        : kind.value === "ledger-finality"
          ? {
              kind: kind.value,
              selection: { ...common, entrypointHash: requestId.value },
            }
          : {
              kind: kind.value,
              selection: { ...common, requestId: requestId.value },
            };
  try {
    const response = await getOfflineWalletOriginal({
      ...context.value,
      ...selection,
    });
    if (generation === current) result.value = response;
  } catch (cause) {
    if (generation === current)
      error.value =
        cause instanceof Error ? cause.message : t("Action failed.");
  } finally {
    if (generation === current) loading.value = false;
  }
};
</script>

<style scoped>
.offline-evidence-form {
  display: grid;
  gap: var(--space-4);
  max-width: 44rem;
  margin-block: var(--space-4);
}
.offline-evidence-form label {
  display: grid;
  gap: var(--space-2);
  min-width: 0;
}
.offline-evidence-form input,
.offline-evidence-form select {
  width: 100%;
  min-width: 0;
}
.offline-evidence-form button {
  justify-self: start;
}
.offline-result {
  display: grid;
  gap: var(--space-3);
}
.offline-result dl {
  display: flex;
  gap: var(--space-3);
}
.offline-result button {
  justify-self: start;
}
.offline-result dd {
  margin: 0;
}
</style>
