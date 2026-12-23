<template>
  <section
    class="card sccp-status"
    aria-labelledby="sccp-status-heading"
    :aria-busy="loading || undefined"
  >
    <header class="card-header">
      <div>
        <h2 id="sccp-status-heading">{{ t("SCCP Bridge") }}</h2>
        <p class="helper">{{ t("Recent SCCP messages from Torii") }}</p>
      </div>
      <StatusBadge tone="neutral" data-testid="sccp-status">{{
        t("Read only")
      }}</StatusBadge>
    </header>
    <div class="sccp-controls">
      <label>
        <span id="sccp-network-label">{{ t("Network") }}</span>
        <select
          v-model="network"
          data-testid="sccp-network"
          aria-labelledby="sccp-network-label"
        >
          <option value="">{{ t("All") }}</option>
          <option v-for="key in networks" :key="key" :value="key">
            {{ key }}
          </option>
        </select>
      </label>
      <label>
        <span id="sccp-direction-label">{{ t("Bridge direction") }}</span>
        <select
          v-model="direction"
          data-testid="sccp-direction"
          aria-labelledby="sccp-direction-label"
        >
          <option value="outbound">{{ t("TAIRA source") }}</option>
          <option value="inbound">{{ t("Source-chain return") }}</option>
        </select>
      </label>
      <AppButton
        variant="secondary"
        :loading="loading"
        :disabled="!context.networkId"
        data-testid="sccp-refresh"
        @click="refresh"
      >
        {{ t("Refresh") }}
      </AppButton>
    </div>
    <p v-if="error" class="message error" role="alert">{{ error }}</p>
    <EmptyState
      v-else-if="!context.networkId"
      :title="t('Network unavailable')"
    />
    <p v-else-if="loading && !snapshot" role="status">
      {{ t("Checking route") }}
    </p>
    <template v-if="snapshot">
      <p class="helper" data-testid="sccp-height">
        {{ t("Block height") }}:
        {{ String(snapshot.capabilities.committed_height) }}
      </p>
      <p v-if="snapshot.capabilities.parameters === null" class="helper">
        {{ t("Unavailable on this network") }}
      </p>
      <section aria-labelledby="sccp-routes-heading">
        <h3 id="sccp-routes-heading">{{ t("SCCP route") }}</h3>
        <div class="sccp-table-scroll">
          <table v-if="routeRows.length" class="sccp-table">
            <thead>
              <tr>
                <th scope="col">{{ t("Network") }}</th>
                <th scope="col">{{ t("Route") }}</th>
                <th scope="col">{{ t("Version") }}</th>
                <th scope="col">{{ t("Status") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in routeRows"
                :key="row.key"
                data-testid="sccp-route"
              >
                <td :data-label="t('Network')">{{ row.network }}</td>
                <td :data-label="t('Route')">
                  <code>{{ row.route }}</code>
                </td>
                <td :data-label="t('Version')">{{ row.revision }}</td>
                <td :data-label="t('Status')">
                  <code>{{ row.activation }}</code>
                </td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-else :title="t('Unavailable')" />
        </div>
      </section>
      <section aria-labelledby="sccp-activity-heading">
        <h3 id="sccp-activity-heading">{{ t("Route activity") }}</h3>
        <div class="sccp-table-scroll">
          <table v-if="snapshot.recent.messages.length" class="sccp-table">
            <thead>
              <tr>
                <th scope="col">{{ t("Message ID") }}</th>
                <th scope="col">{{ t("Network") }}</th>
                <th scope="col">{{ t("Block height") }}</th>
                <th scope="col">{{ t("Status") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="message in snapshot.recent.messages"
                :key="message.detail.message_id"
                data-testid="sccp-message"
              >
                <td class="sccp-message-id" :data-label="t('Message ID')">
                  <code>{{ message.detail.message_id }}</code>
                </td>
                <td :data-label="t('Network')">
                  {{ profileKeys[message.detail.record.network.network] }}
                </td>
                <td :data-label="t('Block height')">
                  {{
                    String(
                      message.direction === "outbound"
                        ? message.detail.record.height
                        : message.detail.record.proven_at_height,
                    )
                  }}
                </td>
                <td :data-label="t('Status')">
                  <code>{{ message.detail.record.status.status }}</code>
                </td>
              </tr>
            </tbody>
          </table>
          <EmptyState v-else :title="t('No recent SCCP messages found.')" />
        </div>
        <AppButton
          v-if="snapshot.recent.next_before !== null"
          variant="secondary"
          :loading="loading"
          data-testid="sccp-next"
          @click="nextPage"
        >
          {{ t("Next") }}
        </AppButton>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import type { SccpExternalNetworkKeyV1 } from "@iroha/iroha-js";
import { AppButton, EmptyState, StatusBadge } from "@/components/ui";
import { useAppI18n } from "@/composables/useAppI18n";
import { getSccpSnapshot } from "@/services/iroha";
import { useSessionStore } from "@/stores/session";
import type { SccpSnapshot } from "@/types/sccp";

const { t } = useAppI18n();
const session = useSessionStore();
const networks = [
  "ethereum-mainnet",
  "bsc-mainnet",
  "ton-mainnet",
  "ton-testnet",
  "ton-testnet-kusd",
] as const;
const profileKeys = {
  ethereum_mainnet: "ethereum-mainnet",
  bsc_mainnet: "bsc-mainnet",
  ton_mainnet: "ton-mainnet",
  ton_testnet: "ton-testnet",
  ton_testnet_kusd: "ton-testnet-kusd",
} as const;
const network = ref<SccpExternalNetworkKeyV1 | "">("");
const direction = ref<"outbound" | "inbound">("outbound");
const snapshot = ref<SccpSnapshot | null>(null);
const loading = ref(false);
const error = ref("");
const context = computed(() => ({
  toriiUrl: session.connection.toriiUrl,
  networkId: session.connection.networkId,
}));
let generation = 0;
const routeRows = computed(() =>
  (snapshot.value?.routes ?? [])
    .filter(
      (route) =>
        !network.value || profileKeys[route.network.network] === network.value,
    )
    .flatMap((route) =>
      Object.values(route.revisions).map((revision) => ({
        key: `${route.route_id}:${revision.revision}`,
        network: profileKeys[route.network.network],
        route: route.route_id,
        revision: revision.revision,
        activation: revision.activation.activation,
      })),
    ),
);

const readPage = async (before?: string) => {
  const current = ++generation;
  snapshot.value = null;
  error.value = "";
  if (!context.value.networkId) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const result = await getSccpSnapshot({
      ...context.value,
      direction: direction.value,
      ...(network.value ? { network: network.value } : {}),
      ...(before === undefined ? {} : { before }),
      limit: 20,
    });
    if (current === generation) snapshot.value = result;
  } catch (cause) {
    if (current === generation)
      error.value =
        cause instanceof Error ? cause.message : t("Action failed.");
  } finally {
    if (current === generation) loading.value = false;
  }
};
const refresh = () => readPage();
const nextPage = () => {
  const before = snapshot.value?.recent.next_before;
  if (!loading.value && before !== null && before !== undefined)
    void readPage(before);
};
watch([context, direction, network], refresh, {
  immediate: true,
  flush: "sync",
});
onBeforeUnmount(() => {
  generation += 1;
});
</script>

<style scoped>
.sccp-status {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
}
.sccp-status .card-header {
  flex-wrap: wrap;
  gap: var(--space-3);
}
.sccp-status .card-header > div {
  min-width: 0;
}
.sccp-status h3 {
  margin-bottom: 0.75rem;
}
.sccp-controls {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 1rem;
}
.sccp-controls label {
  display: grid;
  gap: 0.4rem;
  min-width: 12rem;
}
.sccp-controls select {
  width: 100%;
  min-width: 0;
}
.sccp-table-scroll {
  overflow-x: auto;
  margin-bottom: 1rem;
}
.sccp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: start;
}
.sccp-table th,
.sccp-table td {
  padding: 0.85rem 0.75rem;
  border-bottom: 1px solid var(--color-border);
  text-align: start;
}
.sccp-table th {
  font-weight: 500;
}
.sccp-message-id {
  min-width: 12rem;
  max-width: 20rem;
  overflow-wrap: anywhere;
}
@media (max-width: 640px) {
  .sccp-controls label {
    min-width: 0;
    width: 100%;
  }
  .sccp-table,
  .sccp-table tbody,
  .sccp-table tr {
    display: block;
    width: 100%;
  }
  .sccp-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .sccp-table tr {
    padding-block: var(--space-3);
    border-bottom: 1px solid var(--color-border);
  }
  .sccp-table td {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border: 0;
    min-width: 0;
    max-width: none;
    overflow-wrap: anywhere;
  }
  .sccp-table td::before {
    content: attr(data-label);
    color: var(--color-text-muted);
  }
  .sccp-table td code {
    min-width: 0;
  }
}
</style>
