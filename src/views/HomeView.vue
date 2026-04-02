<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { PhPlus, PhMagnifyingGlass } from '@phosphor-icons/vue'
import VButton from '@/components/common/VButton.vue'
import VInput from '@/components/common/VInput.vue'
import ProjectCard from '@/components/project/ProjectCard.vue'
import ProjectForm from '@/components/project/ProjectForm.vue'
import { useProjectStore } from '@/stores/project'

const projectStore = useProjectStore()
const showCreateModal = ref(false)
const searchQuery = ref('')

const filteredProjects = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return projectStore.projects
  return projectStore.projects.filter(
    (p) => p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q),
  )
})

onMounted(() => {
  projectStore.fetchProjects()
})

async function handleDelete(id: number) {
  try {
    await projectStore.deleteProject(id)
  } catch {
    // error already logged in store
  }
}

function handleSaved() {
  projectStore.fetchProjects()
}
</script>

<template>
  <div class="p-6 max-w-6xl mx-auto">
    <!-- Header -->
    <div class="flex items-center justify-between mb-8">
      <div>
        <h1 class="text-3xl font-serif font-bold text-text-dark">画本自动化系统</h1>
        <p class="text-sm text-text-light mt-1">管理你的配音画本项目</p>
      </div>
      <VButton variant="primary" @click="showCreateModal = true">
        <PhPlus :size="16" weight="bold" />
        <span>创建项目</span>
      </VButton>
    </div>

    <!-- Search -->
    <div class="mb-6 max-w-sm">
      <VInput
        v-model="searchQuery"
        placeholder="搜索项目..."
      >
        <template #prefix>
          <PhMagnifyingGlass :size="16" class="text-text-light" />
        </template>
      </VInput>
    </div>

    <!-- Loading -->
    <div v-if="projectStore.loading && projectStore.projects.length === 0" class="text-center py-20">
      <p class="text-text-light text-sm">加载中...</p>
    </div>

    <!-- Empty state -->
    <div
      v-else-if="filteredProjects.length === 0 && !searchQuery"
      class="text-center py-20"
    >
      <div class="w-20 h-20 mx-auto mb-4 rounded-full bg-stone-100 flex items-center justify-center">
        <span class="text-3xl text-text-light">🎬</span>
      </div>
      <h3 class="text-lg font-serif text-text-dark mb-2">还没有项目</h3>
      <p class="text-sm text-text-light mb-6">创建你的第一个画本项目，开始自动化配音流程</p>
      <VButton variant="primary" @click="showCreateModal = true">
        <PhPlus :size="16" weight="bold" />
        <span>创建项目</span>
      </VButton>
    </div>

    <!-- No search results -->
    <div
      v-else-if="filteredProjects.length === 0 && searchQuery"
      class="text-center py-20"
    >
      <p class="text-text-light text-sm">没有找到匹配「{{ searchQuery }}」的项目</p>
    </div>

    <!-- Project grid -->
    <div
      v-else
      class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
    >
      <ProjectCard
        v-for="project in filteredProjects"
        :key="project.id"
        :project="project"
        @delete="handleDelete"
      />
    </div>

    <!-- Create modal -->
    <ProjectForm
      v-model="showCreateModal"
      @saved="handleSaved"
    />
  </div>
</template>
