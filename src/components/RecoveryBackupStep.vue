<template>
  <section class="backup-step">
    <h2>{{ t("Back up") }}</h2>
    <template v-if="!checking">
      <p class="helper">
        {{ t("Write these words down in order. They restore your wallet.") }}
      </p>
      <div class="mnemonic-grid">
        <span v-for="(word, index) in words" :key="index"
          ><strong>{{ index + 1 }}.</strong> {{ word }}</span
        >
      </div>
      <div class="actions">
        <button type="button" @click="startCheck">
          {{ t("Verify written backup") }}
        </button>
        <button type="button" class="secondary" @click="showEncrypted = true">
          {{ t("Save encrypted backup") }}
        </button>
      </div>
    </template>
    <form
      v-else
      ref="checkForm"
      class="word-check"
      @submit.prevent="verifyWords"
    >
      <p>{{ t("Enter the requested words from your written backup.") }}</p>
      <label v-for="(position, index) in positions" :key="position"
        >{{ t("Word {number}", { number: position + 1 })
        }}<input
          v-model="answers[index]"
          autocomplete="off"
          autocapitalize="none"
          :spellcheck="false"
      /></label>
      <p v-if="error" class="helper error" role="alert">{{ error }}</p>
      <div class="actions">
        <button type="submit">{{ t("Verify backup") }}</button
        ><button type="button" class="secondary" @click="checking = false">
          {{ t("Show recovery words") }}
        </button>
      </div>
    </form>
    <EncryptedBackupDialog
      :open="showEncrypted"
      mode="save"
      :recovery-phrase="phrase"
      :identity="identity"
      :display-name="displayName"
      :domain="domain"
      :network-id="networkId"
      :network-prefix="networkPrefix"
      @close="showEncrypted = false"
      @verified="emit('verified')"
    />
  </section>
</template>
<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import EncryptedBackupDialog from "./EncryptedBackupDialog.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import type { AccountAddressView } from "@/types/iroha";
const props = defineProps<{
  phrase: string;
  identity: AccountAddressView;
  displayName: string;
  domain: string;
  networkId: string;
  networkPrefix: number;
}>();
const emit = defineEmits<{ verified: [] }>();
const { t } = useAppI18n();
const words = computed(() => props.phrase.split(" "));
const checking = ref(false);
const positions = ref<number[]>([]);
const answers = ref<string[]>([]);
const error = ref("");
const showEncrypted = ref(false);
const checkForm = ref<HTMLFormElement | null>(null);
watch(
  () => props.phrase,
  () => {
    checking.value = false;
    positions.value = [];
    answers.value = [];
    error.value = "";
  },
);
const randomIndex = (size: number) => {
  const limit = 0x100000000 - (0x100000000 % size);
  const sample = new Uint32Array(1);
  do {
    crypto.getRandomValues(sample);
  } while (sample[0] >= limit);
  return sample[0] % size;
};
const startCheck = async () => {
  const chosen = new Set<number>();
  while (chosen.size < 3) chosen.add(randomIndex(words.value.length));
  positions.value = [...chosen].sort((a, b) => a - b);
  answers.value = ["", "", ""];
  error.value = "";
  checking.value = true;
  await nextTick();
  checkForm.value?.querySelector("input")?.focus();
};
const verifyWords = () => {
  if (
    positions.value.every(
      (position, index) =>
        answers.value[index].trim().toLowerCase() === words.value[position],
    )
  ) {
    answers.value = [];
    emit("verified");
  } else
    error.value = t(
      "These words do not match. Check your written backup and try again.",
    );
};
</script>
<style scoped>
.backup-step,
.word-check {
  display: grid;
  gap: var(--space-4);
}
.backup-step h2,
.backup-step p {
  margin: 0;
}
.mnemonic-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-2);
}
.mnemonic-grid span {
  padding: var(--space-2);
  border-bottom: 1px solid var(--color-border);
}
.mnemonic-grid strong {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}
.word-check label {
  display: grid;
  gap: var(--space-2);
}
@media (max-width: 560px) {
  .mnemonic-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
