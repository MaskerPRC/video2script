<script setup lang="ts">
import type { Segment } from '@/types'
import VBadge from '@/components/common/VBadge.vue'
import { formatTime } from '@/utils/time'

interface Props {
  segment: Segment
  color: string
  selected: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  click: []
  delete: []
}>()

const segmentTypeLabels: Record<string, string> = {
  dialogue: '对白',
  scream: '惨叫',
  gasp: '喘息',
  os: 'OS',
  monologue: '独白',
  struggle: '挣扎',
  sfx: '音效',
}
</script>

<template>
  <div
    class="rounded-xl px-3 py-2 cursor-pointer transition-all duration-150"
    :class="[
      props.selected
        ? 'ring-2 ring-brand/30 bg-brand/5'
        : 'hover:bg-warm-bg',
    ]"
    @click="emit('click')"
  >
    <div class="flex items-center gap-2 min-w-0">
      <!-- Time range -->
      <span class="text-xs font-mono text-text-light flex-shrink-0 select-none">
        [{{ formatTime(props.segment.start_time) }} - {{ formatTime(props.segment.end_time) }}]
      </span>

      <!-- Character badge -->
      <span
        class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium flex-shrink-0 text-white"
        :style="{ backgroundColor: props.color }"
      >
        {{ props.segment.character_name || '未知' }}
      </span>

      <!-- Type badge (only if not dialogue) -->
      <VBadge v-if="props.segment.segment_type !== 'dialogue'" variant="info">
        {{ segmentTypeLabels[props.segment.segment_type] || props.segment.segment_type }}
      </VBadge>

      <!-- Dialogue preview -->
      <span class="text-sm text-text truncate min-w-0">
        {{ props.segment.dialogue || '' }}
      </span>
    </div>
  </div>
</template>
