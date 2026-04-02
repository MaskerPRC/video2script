<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  PhHouse,
  PhGear,
  PhFilmStrip,
  PhExport,
} from '@phosphor-icons/vue'
import { useProjectStore } from '@/stores/project'

const route = useRoute()
const router = useRouter()
const projectStore = useProjectStore()

const projectId = computed(() => {
  return (route.params.id as string) ?? (route.params.projectId as string) ?? null
})

const isProjectRoute = computed(() => {
  return !!projectId.value
})

const projectName = computed(() => {
  return projectStore.currentProject?.name ?? '当前项目'
})

interface NavItem {
  label: string
  icon: any
  to: string
  routeName?: string
}

const mainNav = computed<NavItem[]>(() => [
  { label: '首页', icon: PhHouse, to: '/', routeName: 'home' },
  { label: '设置', icon: PhGear, to: '/settings', routeName: 'settings' },
])

const projectNav = computed<NavItem[]>(() => {
  if (!projectId.value) return []
  const id = projectId.value
  return [
    { label: '集数管理', icon: PhFilmStrip, to: `/project/${id}`, routeName: 'project' },
    { label: '导出画本', icon: PhExport, to: `/project/${id}/export`, routeName: 'export' },
  ]
})

function isActive(item: NavItem): boolean {
  if (item.routeName) {
    return route.name === item.routeName
  }
  return route.path === item.to
}

function navigate(to: string) {
  router.push(to)
}
</script>

<template>
  <aside class="flex flex-col h-full bg-white/80 backdrop-blur-xl border-r border-warm-border">
    <!-- Logo -->
    <div class="flex items-center gap-2.5 px-5 h-14 shrink-0">
      <div class="w-7 h-7 rounded-lg bg-brand flex items-center justify-center">
        <span class="text-white text-xs font-bold">画</span>
      </div>
      <span class="text-base font-serif font-semibold text-text-dark">画本自动化</span>
    </div>

    <!-- Main navigation -->
    <nav class="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
      <button
        v-for="item in mainNav"
        :key="item.to"
        class="flex items-center gap-2.5 w-full px-3 py-2 rounded-full text-sm transition-colors"
        :class="
          isActive(item)
            ? 'bg-brand/10 text-brand font-medium'
            : 'text-text-light hover:text-text hover:bg-warm-bg'
        "
        @click="navigate(item.to)"
      >
        <component :is="item.icon" :size="18" weight="duotone" />
        <span>{{ item.label }}</span>
      </button>

      <!-- Project section -->
      <template v-if="isProjectRoute">
        <div class="pt-4 pb-1 px-3">
          <p class="text-xs font-medium text-text-light uppercase tracking-wider">{{ projectName }}</p>
        </div>
        <button
          v-for="item in projectNav"
          :key="item.to"
          class="flex items-center gap-2.5 w-full px-3 py-2 rounded-full text-sm transition-colors"
          :class="
            isActive(item)
              ? 'bg-brand/10 text-brand font-medium'
              : 'text-text-light hover:text-text hover:bg-warm-bg'
          "
          @click="navigate(item.to)"
        >
          <component :is="item.icon" :size="18" weight="duotone" />
          <span>{{ item.label }}</span>
        </button>
      </template>
    </nav>

    <!-- Version -->
    <div class="px-5 py-3 shrink-0 border-t border-warm-border">
      <span class="text-xs text-text-light">v0.1.0</span>
    </div>
  </aside>
</template>
