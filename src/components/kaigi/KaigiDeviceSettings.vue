<template>
  <div class="kaigi-device-settings">
    <div class="kaigi-device-grid">
      <label>
        {{ t("Camera") }}
        <select
          v-model="videoDeviceModel"
          :disabled="disabled"
          @change="emit('change')"
        >
          <option :value="autoVideoDeviceId">
            {{ t("Auto-select camera") }}
          </option>
          <option value="">{{ t("Default camera") }}</option>
          <option
            v-for="device in videoDevices"
            :key="device.deviceId || device.label"
            :value="device.deviceId"
          >
            {{ device.label }}
          </option>
        </select>
      </label>
      <label>
        {{ t("Microphone") }}
        <select
          v-model="audioDeviceModel"
          :disabled="disabled"
          @change="emit('change')"
        >
          <option value="">{{ t("Default microphone") }}</option>
          <option
            v-for="device in audioDevices"
            :key="device.deviceId || device.label"
            :value="device.deviceId"
          >
            {{ device.label }}
          </option>
        </select>
      </label>
    </div>
    <div class="actions-inline kaigi-device-actions">
      <button
        type="button"
        class="secondary"
        :disabled="disabled"
        @click="emit('refresh')"
      >
        {{ t("Refresh devices") }}
      </button>
      <button
        type="button"
        class="secondary"
        :disabled="disabled"
        @click="emit('find-camera')"
      >
        {{ t("Find working camera") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useAppI18n } from "@/composables/useAppI18n";

type KaigiMediaDeviceChoice = {
  deviceId: string;
  label: string;
};

const props = defineProps<{
  videoDevices: KaigiMediaDeviceChoice[];
  audioDevices: KaigiMediaDeviceChoice[];
  videoDeviceId: string;
  audioDeviceId: string;
  autoVideoDeviceId: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:videoDeviceId": [deviceId: string];
  "update:audioDeviceId": [deviceId: string];
  change: [];
  refresh: [];
  "find-camera": [];
}>();

const { t } = useAppI18n();

// v-model keeps the native selection in sync when device options load late;
// the select's own change listener runs first, so "change" sees the new value.
const videoDeviceModel = computed({
  get: () => props.videoDeviceId,
  set: (deviceId: string) => emit("update:videoDeviceId", deviceId),
});

const audioDeviceModel = computed({
  get: () => props.audioDeviceId,
  set: (deviceId: string) => emit("update:audioDeviceId", deviceId),
});
</script>

<style scoped>
.kaigi-device-settings {
  min-width: 0;
  display: grid;
  gap: var(--space-3);
}

.kaigi-device-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.kaigi-device-grid label {
  min-width: 0;
  display: grid;
  gap: 7px;
}

.kaigi-device-grid select {
  width: 100%;
}

.kaigi-device-actions button {
  min-height: 40px;
}

@media (max-width: 560px) {
  .kaigi-device-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
