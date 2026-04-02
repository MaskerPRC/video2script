<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PhPlus, PhTrash, PhPlay } from '@phosphor-icons/vue'
import VButton from '@/components/common/VButton.vue'
import VModal from '@/components/common/VModal.vue'
import VInput from '@/components/common/VInput.vue'
import EpisodeList from '@/components/episode/EpisodeList.vue'
import EpisodeUpload from '@/components/episode/EpisodeUpload.vue'
import { useProjectStore } from '@/stores/project'
import { useEpisodeStore } from '@/stores/episode'
import { useIpc } from '@/composables/useIpc'

const route = useRoute()
const router = useRouter()
const projectStore = useProjectStore()
const episodeStore = useEpisodeStore()

const projectId = computed(() => Number(route.params.id))

// Episode creation
const showAddEpisode = ref(false)
const newEpisodeNumber = ref(1)

// Script modal
const showScriptModal = ref(false)
const scriptEpisodeId = ref<number | null>(null)
const scriptText = ref('')

onMounted(() => {
  loadProject()
})

watch(
  () => route.params.id,
  () => {
    if (route.params.id) loadProject()
  },
)

async function loadProject() {
  try {
    await projectStore.fetchProject(projectId.value)
    await episodeStore.fetchEpisodes(projectId.value)
    // Set initial new episode number
    if (episodeStore.episodes.length > 0) {
      const maxNum = Math.max(...episodeStore.episodes.map((e) => e.episode_number))
      newEpisodeNumber.value = maxNum + 1
    }
  } catch {
    // error logged in store
  }
}

async function handleAddEpisode() {
  try {
    await episodeStore.createEpisode({
      project_id: projectId.value,
      episode_number: newEpisodeNumber.value,
    })
    newEpisodeNumber.value++
    showAddEpisode.value = false
  } catch {
    // error logged in store
  }
}

async function handleDeleteEpisode(id: number) {
  try {
    await episodeStore.deleteEpisode(id)
  } catch {
    // error logged in store
  }
}

async function handleSetVideo(episodeId: number) {
  try {
    await episodeStore.setVideo(episodeId)
  } catch {
    // dialog cancelled or error
  }
}

function handleSetScript(episodeId: number) {
  const episode = episodeStore.episodes.find((e) => e.id === episodeId)
  scriptText.value = episode?.script_text ?? ''
  scriptEpisodeId.value = episodeId
  showScriptModal.value = true
}

async function handleSaveScript() {
  if (scriptEpisodeId.value === null) return
  try {
    await episodeStore.setScript(scriptEpisodeId.value, scriptText.value)
    showScriptModal.value = false
    scriptEpisodeId.value = null
    scriptText.value = ''
  } catch {
    // error logged in store
  }
}

async function handleAnalyze(episodeId: number) {
  try {
    const ipc = useIpc()
    await ipc.analysis.run(episodeId)
    // Refresh episodes to get updated status
    await episodeStore.fetchEpisodes(projectId.value)
  } catch (err: any) {
    console.error('Analysis failed:', err.message)
  }
}

function handleViewResult(episodeId: number) {
  router.push(`/project/${projectId.value}/episode/${episodeId}`)
}

async function handleAnalyzeAll() {
  const pending = episodeStore.episodes.filter(
    (e) => e.video_path && ['pending', 'error'].includes(e.status),
  )
  for (const ep of pending) {
    try {
      const ipc = useIpc()
      await ipc.analysis.run(ep.id)
    } catch {
      // continue with remaining
    }
  }
  await episodeStore.fetchEpisodes(projectId.value)
}

async function handleDeleteProject() {
  if (!projectStore.currentProject) return
  if (!confirm(`确定删除项目「${projectStore.currentProject.name}」吗？此操作不可撤销。`)) return
  try {
    await projectStore.deleteProject(projectStore.currentProject.id)
    router.push('/')
  } catch {
    // error logged in store
  }
}

function handleEpisodeUploaded() {
  episodeStore.fetchEpisodes(projectId.value)
}

const pendingCount = computed(() => {
  return episodeStore.episodes.filter(
    (e) => e.video_path && ['pending', 'error'].includes(e.status),
  ).length
})
</script>

<template>
  <div class="p-6 max-w-5xl mx-auto">
    <!-- Loading -->
    <div v-if="projectStore.loading && !projectStore.currentProject" class="text-center py-20">
      <p class="text-text-light text-sm">加载中...</p>
    </div>

    <template v-else-if="projectStore.currentProject">
      <!-- Header -->
      <div class="flex items-start justify-between mb-8">
        <div>
          <h1 class="text-2xl font-serif font-bold text-text-dark">
            {{ projectStore.currentProject.name }}
          </h1>
          <p class="text-sm text-text-light mt-1">
            {{ projectStore.currentProject.description || '暂无描述' }}
          </p>
        </div>
        <VButton variant="ghost" size="sm" @click="handleDeleteProject">
          <PhTrash :size="16" />
          <span>删除项目</span>
        </VButton>
      </div>

      <!-- Upload zone -->
      <div class="mb-6">
        <EpisodeUpload :project-id="projectId" @uploaded="handleEpisodeUploaded" />
      </div>

      <!-- Episode management header -->
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-serif font-semibold text-text-dark">
          集数管理
          <span class="text-sm font-sans font-normal text-text-light ml-2">
            共 {{ episodeStore.episodes.length }} 集
          </span>
        </h2>
        <div class="flex items-center gap-2">
          <VButton
            v-if="pendingCount > 0"
            variant="secondary"
            size="sm"
            @click="handleAnalyzeAll"
          >
            <PhPlay :size="14" />
            <span>分析全部待处理 ({{ pendingCount }})</span>
          </VButton>
          <VButton variant="primary" size="sm" @click="showAddEpisode = true">
            <PhPlus :size="14" weight="bold" />
            <span>添加集数</span>
          </VButton>
        </div>
      </div>

      <!-- Episode list -->
      <EpisodeList
        :episodes="episodeStore.episodes"
        :project-id="projectId"
        @analyze="handleAnalyze"
        @delete="handleDeleteEpisode"
        @view-result="handleViewResult"
        @set-video="handleSetVideo"
        @set-script="handleSetScript"
      />
    </template>

    <!-- Add episode modal -->
    <VModal v-model="showAddEpisode" title="添加集数" size="sm">
      <form class="space-y-4" @submit.prevent="handleAddEpisode">
        <VInput
          v-model="newEpisodeNumber"
          label="集数编号"
          type="number"
          placeholder="如：1"
        />
        <div class="flex justify-end gap-3 pt-2">
          <VButton variant="secondary" type="button" @click="showAddEpisode = false">
            取消
          </VButton>
          <VButton variant="primary" type="submit" :loading="episodeStore.loading">
            添加
          </VButton>
        </div>
      </form>
    </VModal>

    <!-- Script modal -->
    <VModal v-model="showScriptModal" title="输入剧本" size="lg">
      <form class="space-y-4" @submit.prevent="handleSaveScript">
        <div class="flex flex-col gap-1">
          <label class="text-sm text-text-light">剧本文本</label>
          <textarea
            v-model="scriptText"
            rows="12"
            class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand resize-y"
            placeholder="粘贴或输入剧本文本..."
          />
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <VButton variant="secondary" type="button" @click="showScriptModal = false">
            取消
          </VButton>
          <VButton variant="primary" type="submit">
            保存剧本
          </VButton>
        </div>
      </form>
    </VModal>
  </div>
</template>
