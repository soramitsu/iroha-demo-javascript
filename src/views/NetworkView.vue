<template>
  <div class="network-hub">
    <ul class="network-hub-list" data-testid="network-hub-links">
      <li v-for="page in networkPages" :key="page.to">
        <RouterLink :to="page.to" class="network-hub-link">
          <span class="network-hub-icon" aria-hidden="true">
            <AppIcon :name="page.icon" />
          </span>
          <span class="network-hub-copy">
            <span class="network-hub-title">{{ t(page.titleKey) }}</span>
            <span class="network-hub-description">
              {{ t(page.subtitleKey) }}
            </span>
          </span>
          <AppIcon name="chevron" class="network-hub-chevron" />
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import AppIcon from "@/components/AppIcon.vue";
import { useAppI18n } from "@/composables/useAppI18n";
import { APP_NAV_ITEMS, NETWORK_HUB_PATH } from "@/router";

const { t } = useAppI18n();

const networkPages = APP_NAV_ITEMS.filter(
  (item) => item.navParent === NETWORK_HUB_PATH,
).sort((left, right) => left.navOrder - right.navOrder);
</script>

<style scoped>
.network-hub {
  position: relative;
  z-index: 1;
  max-width: 920px;
}

.network-hub-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--frost-border);
  border-radius: 22px;
  background: var(--frost-panel-raised);
  box-shadow: var(--shadow-raised);
  -webkit-backdrop-filter: var(--frost-filter-panel);
  backdrop-filter: var(--frost-filter-panel);
  overflow: hidden;
}

.network-hub-list > li + li {
  border-top: 1px solid var(--panel-border);
}

.network-hub-link {
  min-height: 76px;
  padding: 16px 20px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  color: var(--color-text);
  text-decoration: none;
  transition: background var(--duration-fast) var(--ease-standard);
}

.network-hub-link:hover {
  color: var(--color-text-strong);
  background: var(--color-surface-soft);
}

.network-hub-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  color: var(--color-accent);
  background: var(--color-surface-raised);
}

.network-hub-icon .app-icon {
  width: 20px;
  height: 20px;
}

.network-hub-copy {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.network-hub-title {
  color: var(--color-text-strong);
  font-weight: 700;
}

.network-hub-description {
  color: var(--color-text-muted);
  font-size: 0.82rem;
  line-height: 1.4;
}

.network-hub-chevron {
  width: 18px;
  height: 18px;
  color: var(--color-text-muted);
}

:root[dir="rtl"] .network-hub-chevron {
  transform: scaleX(-1);
}

@media (max-width: 760px) {
  .network-hub-link {
    padding: 14px 16px;
    gap: 12px;
  }
}
</style>
