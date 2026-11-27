<template>
  <RouteHeaderAction>
    <AppButton
      variant="secondary"
      :loading="cloud.loading"
      :disabled="!canRead"
      data-testid="soracloud-refresh"
      @click="refreshStatus"
    >
      {{ cloud.loading ? t("Refreshing") : t("Refresh lease") }}
    </AppButton>
  </RouteHeaderAction>

  <div class="soracloud-shell" :aria-busy="busy || undefined">
    <section class="soracloud-hero" aria-labelledby="soracloud-heading">
      <div>
        <p class="soracloud-kicker">SoraCloud · HF lease v1</p>
        <h2 id="soracloud-heading">{{ t("Hugging Face shared leases") }}</h2>
        <p class="soracloud-intro">
          {{
            t(
              "Join one immutable model source and inspect its authoritative lease state on Torii.",
            )
          }}
        </p>
      </div>
      <StatusBadge :tone="statusTone" dot data-testid="soracloud-status-badge">
        {{ statusLabel }}
      </StatusBadge>
    </section>

    <section
      class="soracloud-api-strip"
      :aria-label="t('Current SoraCloud API')"
    >
      <span class="soracloud-route is-ready">
        <strong>GET</strong> /v1/soracloud/hf/lease/status
      </span>
      <span class="soracloud-route is-ready">
        <strong>POST</strong> /v1/soracloud/hf/lease/join
      </span>
      <span class="soracloud-route is-pending">
        <strong>POST</strong> /v1/soracloud/hf/lease/leave
      </span>
      <span class="soracloud-route is-pending">
        <strong>POST</strong> /v1/soracloud/hf/lease/renew
      </span>
    </section>

    <InlineAlert
      v-if="!session.connection.networkId"
      tone="danger"
      :title="t('NetworkId required')"
    >
      {{
        t(
          "Select a current network profile with an exact NetworkId before reading or joining a lease.",
        )
      }}
    </InlineAlert>

    <div class="soracloud-workspace">
      <section class="soracloud-editor" aria-labelledby="lease-input-heading">
        <header class="soracloud-section-heading">
          <div>
            <p class="soracloud-kicker">{{ t("Immutable source") }}</p>
            <h3 id="lease-input-heading">{{ t("Lease coordinates") }}</h3>
          </div>
          <span class="soracloud-step">{{ n(1, stepNumberOptions) }}</span>
        </header>

        <form class="soracloud-form" @submit.prevent="joinLease">
          <label class="soracloud-field soracloud-field-wide">
            <span>{{ t("Hugging Face repository") }}</span>
            <input
              v-model.trim="form.repoId"
              autocomplete="off"
              placeholder="namespace/repository"
              data-testid="soracloud-repo"
            />
          </label>

          <label class="soracloud-field soracloud-field-wide">
            <span>{{ t("Pinned revision") }}</span>
            <input
              v-model.trim="form.revision"
              class="mono"
              autocomplete="off"
              maxlength="40"
              :placeholder="t('40-character lowercase commit OID')"
              data-testid="soracloud-revision"
            />
          </label>

          <label class="soracloud-field">
            <span>{{ t("Storage class") }}</span>
            <select v-model="form.storageClass" data-testid="soracloud-storage">
              <option value="hot">{{ t("Hot") }}</option>
              <option value="warm">{{ t("Warm") }}</option>
              <option value="cold">{{ t("Cold") }}</option>
            </select>
          </label>

          <label class="soracloud-field">
            <span>{{ t("Lease term (hours)") }}</span>
            <input
              v-model.number="form.leaseTermHours"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              data-testid="soracloud-term"
            />
          </label>

          <div class="soracloud-divider" aria-hidden="true"></div>

          <label class="soracloud-field">
            <span>{{ t("Service name") }}</span>
            <input
              v-model.trim="form.serviceName"
              autocomplete="off"
              placeholder="model_service"
              data-testid="soracloud-service"
            />
          </label>

          <label class="soracloud-field">
            <span>{{ t("Apartment name (optional)") }}</span>
            <input
              v-model.trim="form.apartmentName"
              autocomplete="off"
              placeholder="agent_apartment"
              data-testid="soracloud-apartment"
            />
          </label>

          <label class="soracloud-field soracloud-field-wide">
            <span>{{ t("Lease asset definition") }}</span>
            <input
              v-model.trim="form.leaseAssetDefinitionId"
              class="mono"
              autocomplete="off"
              :placeholder="t('Canonical Base58 asset definition ID')"
              data-testid="soracloud-asset"
            />
          </label>

          <label class="soracloud-field">
            <span>{{ t("Base fee") }}</span>
            <input
              v-model.trim="form.baseFee"
              inputmode="decimal"
              autocomplete="off"
              placeholder="1"
              data-testid="soracloud-fee"
            />
          </label>

          <div class="soracloud-form-actions">
            <AppButton
              type="button"
              variant="secondary"
              :loading="cloud.loading"
              :disabled="!canRead"
              @click="refreshStatus"
            >
              {{ t("Inspect status") }}
            </AppButton>
            <AppButton
              type="submit"
              :loading="cloud.mutating"
              :disabled="!canJoin"
              data-testid="soracloud-join"
            >
              {{ t("Join shared lease") }}
            </AppButton>
          </div>
        </form>

        <InlineAlert
          v-if="joinBlocker"
          :tone="endpointStore.writeAllowed ? 'warning' : 'danger'"
          :title="t('Join unavailable')"
        >
          {{ joinBlocker }}
        </InlineAlert>

        <InlineAlert
          v-if="cloud.mutationError"
          tone="danger"
          :title="t('Lease mutation failed')"
        >
          <details>
            <summary>{{ t("Technical details") }}</summary>
            <span class="mono">{{ cloud.mutationError }}</span>
          </details>
        </InlineAlert>

        <div class="soracloud-lifecycle-actions">
          <div>
            <strong>{{ t("Member lifecycle") }}</strong>
            <span>{{ lifecycleUnavailableReason }}</span>
          </div>
          <AppButton size="sm" variant="secondary" disabled>
            {{ t("Leave") }}
          </AppButton>
          <AppButton size="sm" variant="secondary" disabled>
            {{ t("Renew") }}
          </AppButton>
        </div>
      </section>

      <section
        class="soracloud-state-panel"
        aria-labelledby="lease-state-heading"
      >
        <header class="soracloud-section-heading">
          <div>
            <p class="soracloud-kicker">{{ t("Torii projection") }}</p>
            <h3 id="lease-state-heading">{{ t("Authoritative state") }}</h3>
          </div>
          <span class="soracloud-step">{{ n(2, stepNumberOptions) }}</span>
        </header>

        <InlineAlert
          v-if="cloud.error"
          tone="danger"
          :title="t('Status unavailable')"
        >
          <details>
            <summary>{{ t("Technical details") }}</summary>
            <span class="mono">{{ cloud.error }}</span>
          </details>
        </InlineAlert>

        <div v-if="cloud.loading" class="soracloud-empty" role="status">
          <span class="soracloud-pulse" aria-hidden="true"></span>
          <p>{{ t("Reading the exact lease from Torii...") }}</p>
        </div>

        <div v-else-if="!cloud.status" class="soracloud-empty">
          <span class="soracloud-empty-mark" aria-hidden="true">HF</span>
          <p>
            {{ t("Enter an immutable source, then inspect its lease status.") }}
          </p>
        </div>

        <template v-else>
          <dl class="soracloud-source-grid">
            <div>
              <dt>{{ t("Repository") }}</dt>
              <dd>{{ cloud.status.source.repo_id }}</dd>
            </div>
            <div>
              <dt>{{ t("Revision") }}</dt>
              <dd class="mono" :title="cloud.status.source.resolved_revision">
                {{ compactHash(cloud.status.source.resolved_revision) }}
              </dd>
            </div>
            <div>
              <dt>{{ t("Source ID") }}</dt>
              <dd class="mono" :title="cloud.status.source.source_id">
                {{ compactHash(cloud.status.source.source_id) }}
              </dd>
            </div>
            <div>
              <dt>{{ t("Storage base fee") }}</dt>
              <dd>{{ cloud.status.storage_base_fee }}</dd>
            </div>
          </dl>

          <article v-if="cloud.status.pool" class="soracloud-state-block">
            <header>
              <div>
                <p class="soracloud-kicker">{{ t("Pool") }}</p>
                <h4>
                  {{ storageClassLabel(cloud.status.pool.storage_class) }}
                </h4>
              </div>
              <StatusBadge :tone="poolTone">
                {{ leaseStatusLabel(cloud.status.pool.status.status) }}
              </StatusBadge>
            </header>
            <dl class="soracloud-detail-list">
              <div>
                <dt>{{ t("Window") }}</dt>
                <dd>
                  {{ formatTime(cloud.status.pool.window_started_at_ms) }} →
                  {{ formatTime(cloud.status.pool.window_expires_at_ms) }}
                </dd>
              </div>
              <div>
                <dt>{{ t("Active members") }}</dt>
                <dd>{{ n(cloud.status.pool.active_member_count) }}</dd>
              </div>
              <div>
                <dt>{{ t("Settlement") }}</dt>
                <dd>
                  {{ cloud.status.pool.base_fee }} ·
                  <span class="mono">{{
                    compactHash(cloud.status.pool.lease_asset_definition_id)
                  }}</span>
                </dd>
              </div>
            </dl>
          </article>
          <InlineAlert v-else :title="t('No lease pool yet')">
            {{
              t(
                "The model source exists, but this exact storage class and term has no pool.",
              )
            }}
          </InlineAlert>

          <article v-if="cloud.status.member" class="soracloud-state-block">
            <header>
              <div>
                <p class="soracloud-kicker">{{ t("Member") }}</p>
                <h4>{{ t("Wallet membership") }}</h4>
              </div>
              <StatusBadge
                :tone="
                  cloud.status.member.status.status === 'Active'
                    ? 'success'
                    : 'neutral'
                "
              >
                {{ leaseStatusLabel(cloud.status.member.status.status) }}
              </StatusBadge>
            </header>
            <dl class="soracloud-detail-list">
              <div>
                <dt>{{ t("Last charge") }}</dt>
                <dd>{{ cloud.status.member.last_charge }}</dd>
              </div>
              <div>
                <dt>{{ t("Paid / refunded") }}</dt>
                <dd>
                  {{ cloud.status.member.total_paid }} /
                  {{ cloud.status.member.total_refunded }}
                </dd>
              </div>
              <div>
                <dt>{{ t("Bindings") }}</dt>
                <dd>
                  {{
                    cloud.status.member.service_bindings.join(", ") || t("None")
                  }}
                </dd>
              </div>
            </dl>
          </article>
          <InlineAlert v-else :title="t('Wallet is not a member')">
            {{ t("This exact pool has no membership for the active wallet.") }}
          </InlineAlert>

          <article
            v-if="cloud.status.latest_audit_event"
            class="soracloud-audit"
          >
            <span>{{ t("Latest audit") }}</span>
            <strong>{{ cloud.status.latest_audit_event.action.action }}</strong>
            <time
              :datetime="
                new Date(
                  cloud.status.latest_audit_event.occurred_at_ms,
                ).toISOString()
              "
            >
              {{ formatTime(cloud.status.latest_audit_event.occurred_at_ms) }}
            </time>
            <small>#{{ cloud.status.latest_audit_event.sequence }}</small>
          </article>
        </template>

        <InlineAlert
          v-if="cloud.lastMutation"
          tone="success"
          :title="t('Join finalized')"
        >
          <span class="mono">{{ cloud.lastMutation.hash }}</span>
          · {{ t("block") }} {{ n(cloud.lastMutation.finality.blockHeight) }}
        </InlineAlert>
      </section>
    </div>

    <footer class="soracloud-network-bar">
      <span>
        <strong>{{ t("Endpoint") }}</strong>
        <span class="mono">{{ session.connection.toriiUrl }}</span>
      </span>
      <span>
        <strong>chainId</strong>
        <span class="mono">{{ session.connection.chainId }}</span>
      </span>
      <span>
        <strong>NetworkId</strong>
        <span class="mono">{{ session.connection.networkId || "—" }}</span>
      </span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, watch } from "vue";
import {
  AppButton,
  InlineAlert,
  RouteHeaderAction,
  StatusBadge,
} from "@/components/ui";
import { useAppI18n } from "@/composables/useAppI18n";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import { useSoraCloudStore } from "@/stores/soracloud";
import type { SoraCloudStorageClassView } from "@/types/iroha";
import {
  normalizeSoraCloudHfLeaseSelector,
  validateSoraCloudBaseFee,
  validateSoraCloudLeaseAssetDefinitionId,
  validateSoraCloudServiceName,
} from "@/utils/soracloud";

const session = useSessionStore();
const endpointStore = useEndpointStore();
const cloud = useSoraCloudStore();
const { t, d, n } = useAppI18n();
const stepNumberOptions: Intl.NumberFormatOptions = {
  minimumIntegerDigits: 2,
  useGrouping: false,
};

const form = reactive({
  repoId: "",
  revision: "",
  storageClass: "warm" as SoraCloudStorageClassView,
  leaseTermHours: 168,
  serviceName: "",
  apartmentName: "",
  leaseAssetDefinitionId: "",
  baseFee: "1",
});

const accountId = computed(
  () => session.activeAccount?.accountId?.trim() ?? "",
);
const leaseTermMs = computed(() => {
  const hours = Number(form.leaseTermHours);
  const milliseconds = hours * 60 * 60 * 1_000;
  return Number.isSafeInteger(milliseconds) && milliseconds > 0
    ? milliseconds
    : 0;
});

const selectorValid = computed(() => {
  try {
    normalizeSoraCloudHfLeaseSelector({
      repoId: form.repoId,
      revision: form.revision,
      storageClass: form.storageClass,
      leaseTermMs: leaseTermMs.value,
      accountId: accountId.value,
    });
    return true;
  } catch {
    return false;
  }
});

const joinFieldsValid = computed(
  () =>
    validateSoraCloudServiceName(form.serviceName) &&
    (!form.apartmentName || validateSoraCloudServiceName(form.apartmentName)) &&
    validateSoraCloudLeaseAssetDefinitionId(form.leaseAssetDefinitionId) &&
    validateSoraCloudBaseFee(form.baseFee),
);

const hasNetworkContext = computed(
  () =>
    Boolean(
      session.connection.chainId.trim() &&
        session.connection.networkId.trim() &&
        accountId.value,
    ) && Number.isInteger(session.connection.networkPrefix),
);
const canRead = computed(
  () => selectorValid.value && hasNetworkContext.value && !cloud.mutating,
);
const canJoin = computed(
  () =>
    canRead.value &&
    joinFieldsValid.value &&
    endpointStore.writeAllowed &&
    !cloud.loading,
);
const busy = computed(() => cloud.loading || cloud.mutating);

const joinBlocker = computed(() => {
  if (!hasNetworkContext.value) {
    return t(
      "Stable chainId, exact NetworkId, network prefix, and wallet are required.",
    );
  }
  if (!selectorValid.value) {
    return t(
      "Enter one exact repository, full lowercase commit OID, storage class, and term.",
    );
  }
  if (!joinFieldsValid.value) {
    return t(
      "Complete the canonical service, asset definition, and positive base fee fields.",
    );
  }
  if (!endpointStore.writeAllowed) {
    return (
      endpointStore.diagnostic ||
      t("Endpoint identity is not authorized for writes.")
    );
  }
  return "";
});

const lifecycleUnavailableReason = computed(() =>
  t(
    "The installed @iroha/iroha-js release has no typed HF lease leave/renew provenance and instruction codecs.",
  ),
);
const storageClassLabel = (storageClass: SoraCloudStorageClassView) => {
  switch (storageClass) {
    case "hot":
      return t("Hot");
    case "warm":
      return t("Warm");
    case "cold":
      return t("Cold");
  }
};
const leaseStatusLabel = (status: string) => {
  switch (status) {
    case "Active":
      return t("Active");
    case "Draining":
      return t("Draining");
    case "Expired":
      return t("Expired");
    default:
      return t("Unknown");
  }
};
const statusLabel = computed(() => {
  if (cloud.loading) return t("Reading");
  if (cloud.error) return t("Unavailable");
  if (cloud.status?.member?.status.status === "Active")
    return t("Member active");
  if (cloud.status?.pool)
    return leaseStatusLabel(cloud.status.pool.status.status);
  if (cloud.status) return t("Source only");
  return t("Not inspected");
});
const statusTone = computed(() => {
  if (cloud.error) return "danger" as const;
  if (cloud.status?.member?.status.status === "Active")
    return "success" as const;
  if (cloud.status?.pool?.status.status === "Active") return "warning" as const;
  return "neutral" as const;
});
const poolTone = computed(() => {
  const state = cloud.status?.pool?.status.status;
  if (state === "Active") return "success" as const;
  if (state === "Draining" || state === "Expired") return "warning" as const;
  return "neutral" as const;
});

const readInput = () => ({
  toriiUrl: session.connection.toriiUrl,
  networkId: session.connection.networkId,
  networkPrefix: session.connection.networkPrefix,
  accountId: accountId.value,
  repoId: form.repoId,
  revision: form.revision,
  storageClass: form.storageClass,
  leaseTermMs: leaseTermMs.value,
});

const refreshStatus = async () => {
  if (!canRead.value) return;
  await cloud.refreshLeaseStatus(readInput());
};

const joinLease = async () => {
  if (!canJoin.value) return;
  try {
    await cloud.joinLease({
      ...readInput(),
      chainId: session.connection.chainId,
      serviceName: form.serviceName,
      apartmentName: form.apartmentName || null,
      leaseAssetDefinitionId: form.leaseAssetDefinitionId,
      baseFee: form.baseFee,
    });
  } catch {
    // The store retains the exact bridge error for the inline error surface.
  }
};

const compactHash = (value: string): string =>
  value.length > 20 ? `${value.slice(0, 10)}…${value.slice(-8)}` : value;
const formatTime = (value: number): string =>
  d(value, { dateStyle: "medium", timeStyle: "short" });

watch(
  () => [
    session.connection.toriiUrl,
    session.connection.chainId,
    session.connection.networkId,
    session.connection.networkPrefix,
    accountId.value,
    form.repoId,
    form.revision,
    form.storageClass,
    form.leaseTermHours,
  ],
  () => cloud.clear(),
);

onMounted(() => {
  cloud.hydrate();
  const configuredAsset = session.connection.assetDefinitionId.trim();
  if (validateSoraCloudLeaseAssetDefinitionId(configuredAsset)) {
    form.leaseAssetDefinitionId = configuredAsset;
  }
});
</script>

<style scoped>
.soracloud-shell {
  display: grid;
  gap: 18px;
  max-width: 1280px;
  margin: 0 auto;
}

.soracloud-hero,
.soracloud-editor,
.soracloud-state-panel {
  border: 1px solid var(--border-subtle);
  background: color-mix(in srgb, var(--surface) 88%, transparent);
  box-shadow: var(--shadow-raised);
}

.soracloud-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 28px 30px;
  border-radius: 22px 22px 8px 22px;
  background: color-mix(in srgb, var(--color-accent) 5%, var(--surface) 95%);
}

.soracloud-hero h2,
.soracloud-section-heading h3,
.soracloud-state-block h4 {
  margin: 0;
}

.soracloud-hero h2 {
  max-width: 760px;
  font-size: clamp(1.65rem, 3vw, 2.5rem);
  letter-spacing: -0.045em;
}

.soracloud-intro {
  max-width: 680px;
  margin: 10px 0 0;
  color: var(--color-text-muted);
  line-height: 1.6;
}

.soracloud-kicker {
  margin: 0 0 7px;
  color: var(--color-accent);
  font-size: 0.7rem;
  font-weight: 750;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.soracloud-api-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.soracloud-route {
  padding: 7px 11px;
  border: 1px solid var(--border-subtle);
  border-radius: 999px;
  color: var(--color-text-muted);
  font:
    0.72rem/1.2 ui-monospace,
    SFMono-Regular,
    Menlo,
    Monaco,
    Consolas,
    monospace;
  background: color-mix(in srgb, var(--surface) 75%, transparent);
}

.soracloud-route strong {
  color: var(--color-text);
}

.soracloud-route.is-pending {
  border-style: dashed;
  opacity: 0.64;
}

.soracloud-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr);
  gap: 18px;
  align-items: start;
}

.soracloud-editor,
.soracloud-state-panel {
  display: grid;
  gap: 20px;
  padding: 24px;
  border-radius: 18px;
}

.soracloud-section-heading,
.soracloud-state-block header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.soracloud-step {
  color: color-mix(in srgb, var(--color-accent) 55%, var(--color-text-muted));
  font:
    700 0.78rem/1 ui-monospace,
    SFMono-Regular,
    Menlo,
    Monaco,
    Consolas,
    monospace;
}

.soracloud-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
}

.soracloud-field {
  display: grid;
  gap: 7px;
  min-width: 0;
}

.soracloud-field-wide,
.soracloud-divider,
.soracloud-form-actions {
  grid-column: 1 / -1;
}

.soracloud-field > span {
  color: var(--color-text-muted);
  font-size: 0.76rem;
  font-weight: 650;
}

.soracloud-field input,
.soracloud-field select {
  width: 100%;
  min-height: 43px;
  padding: 9px 11px;
  border: 1px solid var(--border-subtle);
  border-radius: 10px;
  color: var(--color-text);
  background: color-mix(in srgb, var(--surface-raised) 82%, transparent);
  outline: none;
}

.soracloud-field input:focus,
.soracloud-field select:focus {
  border-color: color-mix(
    in srgb,
    var(--color-accent) 68%,
    var(--border-subtle)
  );
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 12%, transparent);
}

.soracloud-divider {
  height: 1px;
  margin: 3px 0;
  background: var(--border-subtle);
}

.soracloud-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

.soracloud-lifecycle-actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 10px;
  align-items: center;
  padding-top: 16px;
  border-top: 1px solid var(--border-subtle);
}

.soracloud-lifecycle-actions div {
  display: grid;
  gap: 4px;
}

.soracloud-lifecycle-actions span {
  color: var(--color-text-muted);
  font-size: 0.75rem;
  line-height: 1.4;
}

.soracloud-empty {
  display: grid;
  place-items: center;
  min-height: 210px;
  padding: 28px;
  border: 1px dashed var(--border-subtle);
  border-radius: 14px;
  color: var(--color-text-muted);
  text-align: center;
}

.soracloud-empty-mark {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border: 1px solid
    color-mix(in srgb, var(--color-accent) 35%, var(--border-subtle));
  border-radius: 50%;
  color: var(--color-accent);
  font-weight: 800;
  letter-spacing: 0.08em;
}

.soracloud-pulse {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--color-accent);
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--color-accent) 35%, transparent);
  animation: soracloud-pulse 1.5s infinite;
}

@keyframes soracloud-pulse {
  70% {
    box-shadow: 0 0 0 14px transparent;
  }
}

.soracloud-source-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
  background: var(--border-subtle);
}

.soracloud-source-grid div {
  min-width: 0;
  padding: 13px;
  background: var(--surface);
}

.soracloud-source-grid dt,
.soracloud-detail-list dt {
  color: var(--color-text-muted);
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

.soracloud-source-grid dd,
.soracloud-detail-list dd {
  margin: 5px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.soracloud-state-block {
  display: grid;
  gap: 15px;
  padding: 17px;
  border-left: 3px solid
    color-mix(in srgb, var(--color-accent) 58%, transparent);
  background: color-mix(in srgb, var(--color-accent) 5%, var(--surface));
  border-radius: 4px 12px 12px 4px;
}

.soracloud-detail-list {
  display: grid;
  gap: 11px;
  margin: 0;
}

.soracloud-detail-list div {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 12px;
  align-items: baseline;
}

.soracloud-audit {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  gap: 10px;
  align-items: center;
  padding: 12px 14px;
  border-top: 1px solid var(--border-subtle);
  color: var(--color-text-muted);
  font-size: 0.78rem;
}

.soracloud-audit strong {
  color: var(--color-text);
}

.soracloud-network-bar {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 12px;
  padding: 13px 16px;
  border-top: 1px solid var(--border-subtle);
  color: var(--color-text-muted);
  font-size: 0.72rem;
}

.soracloud-network-bar > span {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.soracloud-network-bar .mono {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

@media (max-width: 940px) {
  .soracloud-workspace {
    grid-template-columns: 1fr;
  }

  .soracloud-network-bar {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 620px) {
  .soracloud-hero {
    align-items: flex-start;
    flex-direction: column;
    padding: 22px;
  }

  .soracloud-editor,
  .soracloud-state-panel {
    padding: 18px;
  }

  .soracloud-form,
  .soracloud-source-grid {
    grid-template-columns: 1fr;
  }

  .soracloud-field-wide,
  .soracloud-divider,
  .soracloud-form-actions {
    grid-column: auto;
  }

  .soracloud-form-actions,
  .soracloud-lifecycle-actions {
    align-items: stretch;
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .soracloud-detail-list div,
  .soracloud-audit {
    grid-template-columns: 1fr;
  }
}
</style>
