<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const pageTitle = computed(() => {
  return (route.meta?.title as string) ?? ''
})

interface Breadcrumb {
  label: string
  to?: string
}

const breadcrumbs = computed<Breadcrumb[]>(() => {
  const crumbs: Breadcrumb[] = [{ label: '首页', to: '/' }]

  if (route.name === 'home' || route.name === 'settings') {
    return []
  }

  const projectId = (route.params.id as string) ?? (route.params.projectId as string)
  if (projectId) {
    crumbs.push({
      label: route.meta?.projectName as string ?? '项目',
      to: `/project/${projectId}`,
    })
  }

  if (route.name === 'analysis') {
    crumbs.push({ label: '分析结果' })
  } else if (route.name === 'export') {
    crumbs.push({ label: '导出画本' })
  } else if (route.name === 'project') {
    // Last crumb is current page, no link
    crumbs[crumbs.length - 1] = { label: crumbs[crumbs.length - 1].label }
  }

  return crumbs
})
</script>

<template>
  <header class="h-14 shrink-0 flex items-center justify-between px-6 bg-white/80 backdrop-blur-xl border-b border-warm-border">
    <div class="flex flex-col justify-center">
      <!-- Breadcrumbs -->
      <nav v-if="breadcrumbs.length" class="flex items-center gap-1 text-xs text-text-light mb-0.5">
        <template v-for="(crumb, i) in breadcrumbs" :key="i">
          <span v-if="i > 0" class="mx-1 select-none">/</span>
          <router-link
            v-if="crumb.to"
            :to="crumb.to"
            class="hover:text-brand transition-colors"
          >
            {{ crumb.label }}
          </router-link>
          <span v-else>{{ crumb.label }}</span>
        </template>
      </nav>
      <!-- Page title -->
      <h1 class="text-lg font-serif font-semibold text-text-dark leading-tight">
        {{ pageTitle }}
      </h1>
    </div>
  </header>
</template>
