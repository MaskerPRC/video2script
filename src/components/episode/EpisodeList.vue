<script setup lang="ts">
import type { Episode } from '@/types'
import EpisodeRow from './EpisodeRow.vue'

interface Props {
  episodes: Episode[]
  projectId: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  analyze: [id: number]
  delete: [id: number]
  'view-result': [id: number]
  'set-video': [id: number]
  'set-script': [id: number]
}>()
</script>

<template>
  <div>
    <div v-if="props.episodes.length === 0" class="text-center py-12">
      <p class="text-text-light text-sm">暂无集数，请点击上方按钮添加</p>
    </div>

    <div v-else class="space-y-2">
      <EpisodeRow
        v-for="episode in props.episodes"
        :key="episode.id"
        :episode="episode"
        @analyze="emit('analyze', $event)"
        @delete="emit('delete', $event)"
        @view-result="emit('view-result', $event)"
        @set-video="emit('set-video', $event)"
        @set-script="emit('set-script', $event)"
      />
    </div>
  </div>
</template>
