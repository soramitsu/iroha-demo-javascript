<template>
  <div class="app-navigation-content">
    <div class="sidebar-heading">
      <p class="nav-title">{{ t("Navigate") }}</p>
      <button
        v-if="showClose"
        type="button"
        class="sidebar-close"
        :aria-label="t('Close navigation')"
        @click="emit('navigate')"
      >
        <AppIcon name="close" />
      </button>
    </div>

    <div class="sidebar-scroll">
      <nav class="nav-groups" :aria-label="t('Navigate')">
        <div
          v-for="group in groups"
          :key="group.id"
          class="nav-group"
          :data-nav-group="group.id"
        >
          <button
            v-if="group.id === 'services'"
            class="nav-group-toggle"
            type="button"
            :aria-expanded="servicesOpen"
            @click="servicesOpen = !servicesOpen"
          >
            <span>{{ t(group.labelKey) }}</span
            ><AppIcon name="chevron" :class="{ 'is-expanded': servicesOpen }" />
          </button>
          <p v-else class="nav-group-label">{{ t(group.labelKey) }}</p>
          <div
            v-show="group.id !== 'services' || servicesOpen"
            class="nav-group-items"
          >
            <RouterLink
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              class="nav-link"
              :class="{ active: isActive(item) }"
              :aria-label="t(item.navLabelKey)"
              :aria-current="
                activeSemantics && isActive(item) ? 'page' : undefined
              "
              @click="emit('navigate')"
            >
              <span class="nav-icon-shell" aria-hidden="true">
                <AppIcon :name="item.icon" class="nav-icon" />
              </span>
              <span class="nav-label">{{ t(item.navLabelKey) }}</span>
              <span class="nav-tooltip" role="tooltip" aria-hidden="true">
                {{ t(item.navLabelKey) }}
              </span>
            </RouterLink>
          </div>
        </div>
      </nav>
    </div>

    <nav class="sidebar-footer" :aria-label="t('Settings')">
      <RouterLink
        v-for="item in footerItems"
        :key="item.to"
        :to="item.to"
        class="nav-link"
        :class="{ active: isActive(item) }"
        :aria-label="t(item.navLabelKey)"
        :aria-current="activeSemantics && isActive(item) ? 'page' : undefined"
        @click="emit('navigate')"
      >
        <span class="nav-icon-shell" aria-hidden="true">
          <AppIcon :name="item.icon" class="nav-icon" />
        </span>
        <span class="nav-label">{{ t(item.navLabelKey) }}</span>
        <span class="nav-tooltip" role="tooltip" aria-hidden="true">
          {{ t(item.navLabelKey) }}
        </span>
      </RouterLink>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { RouterLink } from "vue-router";
import AppIcon from "@/components/AppIcon.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import type { AppNavGroupDefinition, AppNavItem } from "@/types/navigation";

const props = withDefaults(
  defineProps<{
    groups: ReadonlyArray<
      AppNavGroupDefinition & { items: ReadonlyArray<AppNavItem> }
    >;
    footerItems: ReadonlyArray<AppNavItem>;
    activePath: string;
    activeSemantics?: boolean;
    showClose?: boolean;
  }>(),
  {
    activeSemantics: true,
    showClose: false,
  },
);

const emit = defineEmits<{ navigate: [] }>();
const { t } = useAppI18n();

const servicesOpen = ref(false);
watch(
  () => props.activePath,
  (path) => {
    if (
      props.groups.some(
        (group) =>
          group.id === "services" &&
          group.items.some((item) => item.to === path),
      )
    )
      servicesOpen.value = true;
  },
  { immediate: true },
);

const isActive = (item: AppNavItem) => props.activePath === item.to;
</script>
