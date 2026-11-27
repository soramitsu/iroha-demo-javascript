<template>
  <AppDialog
    :open="open"
    :title="
      mode === 'restore'
        ? t('Restore encrypted backup')
        : t('Save encrypted backup')
    "
    :close-label="t('Cancel')"
    @close="close"
  >
    <p v-if="mode === 'save'" class="helper">
      {{
        t(
          "Choose where to save your file. A lost backup password cannot be recovered.",
        )
      }}
    </p>
    <form class="backup-form" @submit.prevent="submit">
      <template v-if="mode === 'save'">
        <label
          >{{ t("Backup password")
          }}<input
            v-model="password"
            type="password"
            autocomplete="new-password"
            :disabled="busy"
        /></label>
        <p class="helper">
          {{
            t(
              "Use at least 12 characters. Spaces and pasted passwords are supported.",
            )
          }}
        </p>
        <label
          >{{ t("Confirm password")
          }}<input
            v-model="confirmation"
            type="password"
            autocomplete="new-password"
            :disabled="busy"
        /></label>
      </template>
      <template v-else>
        <button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="chooseFile"
        >
          {{ t("Open encrypted backup") }}
        </button>
        <p v-if="fileName" class="helper">{{ fileName }}</p>
        <label
          >{{ t("Backup password")
          }}<input
            v-model="password"
            type="password"
            autocomplete="current-password"
            :disabled="busy"
        /></label>
      </template>
      <p v-if="error" role="alert" class="helper error">{{ error }}</p>
      <p v-if="busy" role="status">{{ t("Protecting your wallet…") }}</p>
      <div class="actions">
        <button
          type="submit"
          :disabled="
            busy ||
            !password ||
            (mode === 'save' ? !confirmation : !encryptedJson)
          "
        >
          {{
            busy
              ? t("Please wait…")
              : mode === "save"
                ? t("Save encrypted backup")
                : t("Verify backup")
          }}
        </button>
        <button type="button" class="secondary" @click="close">
          {{ t("Cancel") }}
        </button>
      </div>
    </form>
  </AppDialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import AppDialog from "@/components/ui/AppDialog.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import type { AccountAddressView } from "@/types/iroha";
import { toUserFacingErrorMessage } from "@/utils/errorMessage";

const props = defineProps<{
  open: boolean;
  mode: "save" | "restore";
  recoveryPhrase?: string;
  identity?: AccountAddressView | null;
  displayName?: string;
  domain?: string;
  networkId: string;
  networkPrefix: number;
}>();
type PreparedImport = Awaited<
  ReturnType<typeof window.iroha.prepareEncryptedBackupImport>
>;
const emit = defineEmits<{
  close: [];
  verified: [];
  prepared: [preview: PreparedImport];
}>();
const { t } = useAppI18n();
const password = ref("");
const confirmation = ref("");
const encryptedJson = ref("");
const fileName = ref("");
const busy = ref(false);
const error = ref("");
let generation = 0;
let transferred = false;
const clear = () => {
  password.value = "";
  confirmation.value = "";
  encryptedJson.value = "";
  fileName.value = "";
  busy.value = false;
};
const cancel = () => {
  generation += 1;
  if (!transferred) window.iroha.cancelBackupOperation();
  clear();
};
const close = () => {
  cancel();
  emit("close");
};
watch(
  () => props.open,
  (open) => {
    if (open) {
      transferred = false;
      error.value = "";
      clear();
    } else cancel();
  },
);
watch(
  () => [props.networkId, props.networkPrefix, props.identity?.accountId],
  () => {
    if (props.open) close();
  },
);
onBeforeUnmount(cancel);
const chooseFile = async () => {
  const request = generation;
  error.value = "";
  busy.value = true;
  try {
    const result = await window.iroha.openEncryptedBackup();
    if (request !== generation || result.status === "cancelled") return;
    encryptedJson.value = result.encryptedJson;
    fileName.value = result.fileName;
    password.value = "";
  } catch (cause) {
    if (request === generation)
      error.value = t(
        toUserFacingErrorMessage(cause, t("Unable to open backup.")),
      );
  } finally {
    if (request === generation) busy.value = false;
  }
};
/**
 * Saves the file, then verifies the exact path just written: the main process
 * re-reads it (no second file picker) and the confirmation password, the single
 * re-entry, must unlock it to the same wallet identity.
 */
const saveAndVerify = async (request: number) => {
  const identity = props.identity;
  if (!identity || !props.recoveryPhrase)
    throw new Error(t("Recovery phrase is unavailable."));
  const reentered = confirmation.value;
  const result = await window.iroha.exportEncryptedBackup({
    recoveryPhrase: props.recoveryPhrase,
    signingAlgorithm: identity.signingAlgorithm,
    networkPrefix: props.networkPrefix,
    displayName: props.displayName || "",
    domain: props.domain || "",
    password: password.value,
    passwordConfirmation: reentered,
  });
  if (request !== generation || result.status !== "saved") return;
  const saved = await window.iroha.readSavedEncryptedBackup();
  if (request !== generation || saved.status !== "selected") return;
  const preview = await window.iroha.prepareEncryptedBackupImport({
    encryptedJson: saved.encryptedJson,
    password: reentered,
    networkId: props.networkId,
    networkPrefix: props.networkPrefix,
  });
  if (request !== generation) return;
  // Verification never restores; drop the prepared import immediately.
  window.iroha.cancelBackupOperation();
  if (
    preview.identity.accountId !== identity.accountId ||
    preview.identity.publicKeyHex !== identity.publicKeyHex ||
    preview.identity.signingAlgorithm !== identity.signingAlgorithm
  )
    throw new Error(t("This backup belongs to a different wallet."));
  clear();
  emit("verified");
  emit("close");
};
const submit = async () => {
  if (busy.value) return;
  const request = generation;
  busy.value = true;
  error.value = "";
  try {
    if (props.mode === "save") {
      await saveAndVerify(request);
      return;
    }
    const preview = await window.iroha.prepareEncryptedBackupImport({
      encryptedJson: encryptedJson.value,
      password: password.value,
      networkId: props.networkId,
      networkPrefix: props.networkPrefix,
    });
    if (request !== generation) return;
    clear();
    transferred = true;
    emit("prepared", preview);
    emit("close");
  } catch (cause) {
    if (request === generation)
      error.value = t(
        toUserFacingErrorMessage(cause, t("Unable to verify backup.")),
      );
  } finally {
    if (request === generation) {
      busy.value = false;
      password.value = "";
      confirmation.value = "";
    }
  }
};
</script>

<style scoped>
.backup-form {
  display: grid;
  gap: var(--space-3);
}
.backup-form label {
  display: grid;
  gap: var(--space-2);
}
</style>
