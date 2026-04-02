<script setup lang="ts">
import { computed } from 'vue'
import {
  PhVideoCamera,
  PhFileText,
  PhPlay,
  PhEye,
  PhTrash,
} from '@phosphor-icons/vue'
import VButton from '@/components/common/VButton.vue'
import EpisodeStatusBadge from './EpisodeStatusBadge.vue'
import type { Episode } from '@/types'

interface Props {
  episode: Episode
}

const props = defineProps<Props>()

const emit = defineEmits<{
  analyze: [id: number]
  delete: [id: number]
  'view-result': [id: number]
  'set-video': [id: number]
  'set-script': [id: number]
}>()

const videoFilename = computed(() => {
  if (!props.episode.video_path) return null
  const parts = props.episode.video_path.replace(/\\/g, '/').split('/')
  return parts[parts.length - 1]
})

const canAnalyze = computed(() => {
  return !!props.episode.video_path && ['pending', 'error'].includes(props.episode.status)
})

const hasResult = computed(() => {
  return props.episode.status === 'done'
})

const hasScript = computed(() => {
  return !!props.episode.script_text
})

function confirmDelete() {
  if (confirm(`确定删除第 ${props.episode.episode_number} 集吗？`)) {
    emit('delete', props.episode.id)
  }
}
</script>

<template>
  <div class="flex items-center gap-3 px-4 py-3 rounded-2xl bg-warm-card border border-warm-border hover:shadow-subtle transition-shadow">
    <!-- Episode number badge -->
    <div class="w-9 h-9 shrink-0 rounded-full bg-stone-100 flex items-center justify-center">
      <span class="text-sm font-medium text-text">{{ episode.episode_number }}</span>
    </div>

    <!-- Video filename -->
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-2">
        <span v-if="videoFilename" class="text-sm text-text truncate">{{ videoFilename }}</span>
        <span v-else class="text-sm text-text-light italic">未上传视频</span>
        <!-- Script indicator -->
        <span
          v-if="hasScript"
          class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
          title="已设置剧本"
        />
      </div>
    </div>

    <!-- Status badge -->
    <EpisodeStatusBadge :status="episode.status" />

    <!-- Actions -->
    <div class="flex items-center gap-1 shrink-0">
      <VButton variant="ghost" size="sm" @click="emit('set-video', episode.id)">
        <PhVideoCamera :size="14" />
        <span class="hidden sm:inline">设置视频</span>
      </VButton>

      <VButton variant="ghost" size="sm" @click="emit('set-script', episode.id)">
        <PhFileText :size="14" />
        <span class="hidden sm:inline">输入剧本</span>
      </VButton>

      <VButton
        variant="ghost"
        size="sm"
        :disabled="!canAnalyze"
        @click="emit('analyze', episode.id)"
      >
        <PhPlay :size="14" />
        <span class="hidden sm:inline">开始分析</span>
      </VButton>

      <VButton
        v-if="hasResult"
        variant="ghost"
        size="sm"
        @click="emit('view-result', episode.id)"
      >
        <PhEye :size="14" />
        <span class="hidden sm:inline">查看结果</span>
      </VButton>

      <VButton variant="ghost" size="sm" @click="confirmDelete">
        <PhTrash :size="14" />
      </VButton>
    </div>
  </div>
</template>
