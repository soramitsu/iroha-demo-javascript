<template>
  <div class="parliament-page">
    <RouteHeaderAction>
      <AppButton variant="secondary" :disabled="loading" @click="load">
        {{ loading ? t("Refreshing…") : t("Refresh ledger") }}
      </AppButton>
    </RouteHeaderAction>

    <section class="card intro">
      <div>
        <h2>{{ t("Governance") }}</h2>
      </div>
      <span class="status" :class="{ ready: Boolean(capabilities) }">
        {{ capabilities ? t("Contract verified") : t("Read only") }}
      </span>
    </section>

    <p v-if="error" class="message error">{{ error }}</p>

    <template v-if="capabilities">
      <section class="facts">
        <article class="card fact wide">
          <span>{{ t("NetworkId") }}</span>
          <strong class="mono">{{ capabilities.networkId }}</strong>
        </article>
        <article class="card fact">
          <span>{{ t("Block height") }}</span>
          <strong>{{ capabilities.currentHeight }}</strong>
        </article>
        <article class="card fact">
          <span>{{ t("I105 prefix") }}</span>
          <strong>{{ capabilities.networkPrefix }}</strong>
        </article>
      </section>

      <section class="columns">
        <article class="card panel">
          <h3>{{ t("Lifecycle windows") }}</h3>
          <dl>
            <div v-for="phase in phases" :key="phase.label">
              <dt>{{ phase.label }}</dt>
              <dd>{{ phase.blocks }} {{ t("blocks") }}</dd>
            </div>
          </dl>
        </article>

        <article class="card panel">
          <h3>{{ t("Closed proposal inventory") }}</h3>
          <ul>
            <li v-for="kind in capabilities.supportedProposalKinds" :key="kind">
              <code>{{ kind }}</code>
            </li>
          </ul>
        </article>

        <article class="card panel">
          <h3>{{ t("Parliament bodies") }}</h3>
          <dl>
            <div
              v-for="(size, body) in capabilities.targetBodySizes"
              :key="body"
            >
              <dt>{{ body }}</dt>
              <dd>{{ size }}</dd>
            </div>
          </dl>
        </article>
      </section>

      <details class="card routes">
        <summary>{{ t("Exact Torii routes") }}</summary>
        <code v-for="route in capabilities.supportedRoutes" :key="route">
          {{ route }}
        </code>
      </details>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useAppI18n } from "@/composables/useAppI18n";
import { AppButton, RouteHeaderAction } from "@/components/ui";
import { getGovernanceCapabilities } from "@/services/iroha";
import { useSessionStore } from "@/stores/session";
import type { GovernanceCapabilitiesV1 } from "@/types/iroha";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";

const session = useSessionStore();
const { t } = useAppI18n();
const capabilities = ref<GovernanceCapabilitiesV1 | null>(null);
const activeAccount = computed(() => session.activeAccount);
const loading = ref(false);
const error = ref("");
let generation = 0;

const phases = computed(() => {
  const value = capabilities.value;
  if (!value) return [];
  return [{ label: t("Invitation"), blocks: value.invitationPhaseBlocks }];
});

const load = async () => {
  const request = ++generation;
  capabilities.value = null;
  loading.value = true;
  error.value = "";
  try {
    if (!activeAccount.value) {
      throw new Error(t("Create or restore a wallet first."));
    }
    const next = await getGovernanceCapabilities({
      toriiUrl: session.connection.toriiUrl,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
      accountId: activeAccount.value.accountId,
    });
    if (request !== generation) return;
    if (
      session.connection.networkId &&
      next.networkId !== session.connection.networkId
    ) {
      throw new Error(
        t("Governance NetworkId does not match the active wallet connection."),
      );
    }
    if (next.networkPrefix !== session.connection.networkPrefix) {
      throw new Error(t("Active session context mismatch"));
    }
    capabilities.value = next;
  } catch (cause) {
    if (request !== generation) return;
    capabilities.value = null;
    error.value = toUserFacingErrorMessage(
      cause,
      t("Governance capabilities are unavailable."),
    );
  } finally {
    if (request === generation) loading.value = false;
  }
};

watch(
  () =>
    [
      session.connection.toriiUrl,
      session.connection.networkId,
      session.connection.networkPrefix,
      activeAccount.value?.accountId,
    ] as const,
  () => void load(),
);
onMounted(() => void load());
</script>

<style scoped>
.parliament-page,
.columns,
.panel,
.routes {
  display: grid;
  gap: 14px;
}

.intro {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 22px;
}

.intro h2,
.panel h3,
.intro p {
  margin: 0;
}

.intro p:not(.eyebrow) {
  max-width: 720px;
  margin-top: 8px;
  color: var(--color-text-muted);
}

.eyebrow,
.fact span {
  color: var(--color-text-muted);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.status {
  padding: 6px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-warning) 14%, transparent);
  color: var(--color-warning);
  white-space: nowrap;
}

.status.ready {
  background: color-mix(in srgb, var(--color-success) 14%, transparent);
  color: var(--color-success);
}

.facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.fact {
  min-width: 0;
  padding: 16px;
}

.fact strong {
  display: block;
  margin-top: 6px;
  overflow-wrap: anywhere;
}

.fact.wide {
  grid-column: 1 / -1;
}

.columns {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.panel,
.routes {
  padding: 18px;
}

dl,
ul {
  margin: 0;
}

dl div {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  padding: 7px 0;
  border-bottom: 1px solid var(--frost-border);
}

dt {
  color: var(--color-text-muted);
}

dd {
  margin: 0;
}

ul {
  padding-left: 18px;
}

li + li,
.routes code + code {
  margin-top: 7px;
}

.routes code {
  display: block;
  overflow-wrap: anywhere;
}

.mono,
code {
  font-family: var(--mono-font);
}

@media (max-width: 900px) {
  .facts,
  .columns {
    grid-template-columns: 1fr 1fr;
  }

  .columns .panel:last-child {
    grid-column: 1 / -1;
  }
}

@media (max-width: 620px) {
  .intro,
  .facts,
  .columns {
    display: grid;
    grid-template-columns: 1fr;
  }

  .columns .panel:last-child {
    grid-column: auto;
  }
}
</style>
