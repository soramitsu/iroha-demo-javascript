<template>
  <section class="receive-shell">
    <div class="receive-layout">
      <div class="receive-qr-workspace">
        <div class="qr-panel" :aria-busy="loading || undefined">
          <img
            v-if="qrImageSrc"
            class="qr"
            data-testid="receive-qr-image"
            :src="qrImageSrc"
            :alt="t('Wallet address QR code')"
          />
          <p v-else class="helper">{{ message }}</p>
        </div>
        <div class="receive-actions">
          <AppButton
            variant="secondary"
            :disabled="!receiveLiteral"
            @click="copyAddress"
          >
            {{ t("Copy address") }}
          </AppButton>
          <AppButton :disabled="!qrSnapshot?.svg" @click="saveQr">
            {{ t("Save QR") }}
          </AppButton>
          <AppButton
            v-if="canShareQr"
            variant="secondary"
            :disabled="!qrSnapshot?.svg"
            @click="shareQr"
          >
            {{ t("Share QR") }}
          </AppButton>
        </div>
        <p
          v-if="message && qrImageSrc"
          class="helper receive-message"
          role="status"
        >
          {{ message }}
        </p>
      </div>

      <aside class="receive-context">
        <header>
          <p class="section-label">{{ t("Receive") }}</p>
          <h2>{{ t("Receive funds") }}</h2>
          <p>
            {{ activeAccount?.displayName || t("Wallet") }} ·
            {{ networkLabel }}
          </p>
          <p class="mono receive-address">{{ receiveLiteral }}</p>
          <p class="helper">
            {{
              t(
                "Share this address with the sender. Make sure they use the same network.",
              )
            }}
          </p>
        </header>

        <TechnicalDisclosure :summary="t('Technical details')">
          <dl class="receive-details">
            <div>
              <dt>{{ t("I105 Account ID") }}</dt>
              <dd class="mono">{{ receiveLiteral || t("—") }}</dd>
            </div>
            <div>
              <dt>{{ t("Network ID") }}</dt>
              <dd class="mono">{{ session.connection.networkId }}</dd>
            </div>
            <div>
              <dt>{{ t("Network prefix") }}</dt>
              <dd>
                {{
                  qrSnapshot?.networkPrefix ?? session.connection.networkPrefix
                }}
              </dd>
            </div>
            <div>
              <dt>{{ t("QR version") }}</dt>
              <dd>{{ qrSnapshot?.qrVersion ?? t("—") }}</dd>
            </div>
          </dl>
        </TechnicalDisclosure>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { AppButton, TechnicalDisclosure } from "@/components/ui";
import { useAppI18n } from "@/composables/useAppI18n";
import { CHAIN_PRESETS } from "@/constants/chains";
import { getExplorerAccountQr } from "@/services/iroha";
import { useSessionStore } from "@/stores/session";
import type { ExplorerAccountQrResponse } from "@/types/iroha";
import { getPublicAccountId } from "@/utils/accountId";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";

const session = useSessionStore();
const { t } = useAppI18n();
const networkLabel = computed(() => {
  const preset = CHAIN_PRESETS.find(
    (item) =>
      item.connection.networkId === session.connection.networkId &&
      item.connection.toriiUrl === session.connection.toriiUrl,
  );
  return preset ? t(preset.label) : t("Custom network");
});
const activeAccount = computed(() => session.activeAccount);
const accountId = computed(() =>
  getPublicAccountId(activeAccount.value, session.connection.networkPrefix),
);
const qrSnapshot = ref<ExplorerAccountQrResponse | null>(null);
const qrImageSrc = ref("");
const loading = ref(false);
const message = ref("");
let requestGeneration = 0;

const receiveLiteral = computed(
  () => qrSnapshot.value?.literal || accountId.value || "",
);

const refresh = async () => {
  const toriiUrl = session.connection.toriiUrl.trim();
  const requestedAccountId = accountId.value.trim();
  const generation = ++requestGeneration;
  qrSnapshot.value = null;
  qrImageSrc.value = "";
  message.value = "";
  if (!toriiUrl || !requestedAccountId) {
    message.value = t("Configure an account before generating QR codes.");
    return;
  }
  loading.value = true;
  try {
    const snapshot = await getExplorerAccountQr({
      toriiUrl,
      accountId: requestedAccountId,
    });
    if (generation !== requestGeneration) return;
    qrSnapshot.value = snapshot;
    qrImageSrc.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      snapshot.svg,
    )}`;
    message.value = t("QR ready.");
  } catch (cause) {
    if (generation !== requestGeneration) return;
    message.value = t(
      toUserFacingErrorMessage(cause, t("Failed to render QR.")),
    );
  } finally {
    if (generation === requestGeneration) loading.value = false;
  }
};

const copyAddress = async () => {
  if (!receiveLiteral.value) return;
  try {
    await navigator.clipboard.writeText(receiveLiteral.value);
    message.value = t("Address copied.");
  } catch (cause) {
    message.value = t(
      toUserFacingErrorMessage(cause, t("Address copy failed.")),
    );
  }
};

const qrFile = computed(() =>
  qrSnapshot.value?.svg && typeof File === "function"
    ? new File([qrSnapshot.value.svg], "sora-wallet-address.svg", {
        type: "image/svg+xml",
      })
    : null,
);
const canShareQr = computed(() => {
  try {
    return Boolean(
      qrFile.value &&
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [qrFile.value] }),
    );
  } catch {
    return false;
  }
});
const saveQr = async () => {
  if (!qrSnapshot.value?.svg) return;
  const generation = requestGeneration;
  try {
    const result = await window.iroha.saveAccountQr({
      svg: qrSnapshot.value.svg,
    });
    if (generation === requestGeneration && result.status === "saved")
      message.value = t("QR saved.");
  } catch (cause) {
    if (generation === requestGeneration)
      message.value = t(toUserFacingErrorMessage(cause, t("QR save failed.")));
  }
};
const shareQr = async () => {
  if (!qrFile.value || !canShareQr.value) return;
  const generation = requestGeneration;
  try {
    await navigator.share({ title: t("Receive"), files: [qrFile.value] });
    if (generation === requestGeneration) message.value = t("QR shared.");
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") return;
    if (generation === requestGeneration)
      message.value = t(toUserFacingErrorMessage(cause, t("QR share failed.")));
  }
};
onBeforeUnmount(() => {
  requestGeneration += 1;
});

watch(
  () =>
    JSON.stringify([
      session.connection.toriiUrl,
      session.connection.networkId,
      session.connection.networkPrefix,
      accountId.value,
    ]),
  () => void refresh(),
  { immediate: true },
);
</script>

<style scoped>
.receive-shell {
  max-width: 1040px;
  margin-inline: auto;
}

.receive-layout {
  display: grid;
  grid-template-columns: minmax(320px, 1fr) minmax(280px, 0.8fr);
  gap: clamp(var(--space-5), 6vw, var(--space-7));
  align-items: center;
}

.receive-qr-workspace,
.receive-context {
  display: grid;
  gap: var(--space-4);
  min-width: 0;
}

.qr-panel {
  display: grid;
  place-items: center;
  min-height: 380px;
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--frost-panel-raised);
}

.qr-panel .qr {
  width: min(100%, 320px);
  height: auto;
  padding: var(--space-3);
  border-radius: var(--radius-control);
  background: #fff;
}

.receive-actions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: var(--space-2);
}

.receive-address {
  overflow-wrap: anywhere;
}

.receive-context h2,
.receive-context p,
.receive-message {
  margin: 0;
}

.receive-context header .helper {
  margin-top: var(--space-2);
}

.receive-details {
  display: grid;
  gap: var(--space-3);
  margin: 0;
}

.receive-details div {
  display: grid;
  gap: var(--space-1);
}

.receive-details dt {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.receive-details dd {
  margin: 0;
  overflow-wrap: anywhere;
  unicode-bidi: plaintext;
}

@media (max-width: 760px) {
  .receive-layout {
    grid-template-columns: 1fr;
  }
}
</style>
