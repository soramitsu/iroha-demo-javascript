<template>
  <canvas ref="canvas" class="sakura-layer" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { SakuraField } from "@iroha/connect-widget/sakura";
import { useThemeStore } from "@/stores/theme";

// Every SORA Nexus app draws the same sakura layer from the sibling
// `@iroha/connect-widget`: petal shape and colors, density, pointer wind,
// parallax (`--iroha-parallax-x` / `--iroha-parallax-y`), reduced motion,
// low-power pacing and hidden-tab pausing. Change the animation there; this
// component only hosts its canvas behind the wallet and follows the theme.
const canvas = ref<HTMLCanvasElement | null>(null);
const theme = useThemeStore();
let field: SakuraField | null = null;

onMounted(() => {
  const el = canvas.value;
  if (!el) return;
  field = new SakuraField(el, { theme: theme.current }).start();
});

onBeforeUnmount(() => {
  field?.destroy();
  field = null;
});

watch(
  () => theme.current,
  (current) => field?.setTheme(current),
);
</script>

<style scoped>
.sakura-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  contain: strict;
  transform: translateZ(0);
  backface-visibility: hidden;
}
</style>
