<script setup lang="ts">
import { computed } from 'vue'
import { useUiStore } from '@/stores/ui'
import Sidebar from './Sidebar.vue'
import Header from './Header.vue'
import LogPanel from './LogPanel.vue'

const ui = useUiStore()

const gridCols = computed(() => {
  const logWidth = ui.logPanelCollapsed ? '36px' : `${ui.logPanelWidth}px`
  return `240px 1fr ${logWidth}`
})
</script>

<template>
  <div
    class="h-screen w-screen overflow-hidden bg-warm-bg"
    :style="{ display: 'grid', gridTemplateColumns: gridCols }"
  >
    <!-- Left sidebar -->
    <Sidebar />

    <!-- Center area -->
    <div class="flex flex-col overflow-hidden">
      <Header />
      <main class="flex-1 overflow-y-auto">
        <router-view v-slot="{ Component }">
          <transition name="fade-slide-up" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>

    <!-- Right log panel -->
    <LogPanel />
  </div>
</template>
