<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { PhMagnifyingGlass, PhList, PhUsers } from '@phosphor-icons/vue'
import type { Segment } from '@/types'
import SegmentRow from './SegmentRow.vue'

interface Props {
  segments: Segment[]
  selectedId: number | null
}

const props = defineProps<Props>()

const emit = defineEmits<{
  select: [segment: Segment]
}>()

const CHARACTER_COLORS = [
  '#e05d34', // brand
  '#8b5cf6', // violet
  '#10b981', // emerald
  '#f59e0b', // amber
  '#0ea5e9', // sky
  '#f43f5e', // rose
  '#6366f1', // indigo
  '#14b8a6', // teal
]

const searchQuery = ref('')
const groupMode = ref<'time' | 'character'>('time')
const containerRef = ref<HTMLElement | null>(null)

// Assign a color to each unique character_id
const characterColorMap = computed(() => {
  const map: Record<number, string> = {}
  const uniqueIds = [...new Set(props.segments.map((s) => s.character_id))]
  uniqueIds.forEach((id, idx) => {
    map[id] = CHARACTER_COLORS[idx % CHARACTER_COLORS.length]
  })
  return map
})

// Filter segments by search query
const filteredSegments = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return props.segments
  return props.segments.filter((s) => {
    const name = (s.character_name || '').toLowerCase()
    const text = (s.dialogue || '').toLowerCase()
    return name.includes(q) || text.includes(q)
  })
})

// Sorted or grouped segments
const sortedSegments = computed(() => {
  const segs = [...filteredSegments.value]
  if (groupMode.value === 'time') {
    return segs.sort((a, b) => a.start_time - b.start_time)
  }
  // Group by character: sort by character_id, then by start_time within each group
  return segs.sort((a, b) => {
    if (a.character_id !== b.character_id) return a.character_id - b.character_id
    return a.start_time - b.start_time
  })
})

// Character group headers (only used in character mode)
const characterGroups = computed(() => {
  if (groupMode.value !== 'character') return []
  const groups: { characterId: number; name: string; startIdx: number }[] = []
  let lastId: number | null = null
  sortedSegments.value.forEach((seg, idx) => {
    if (seg.character_id !== lastId) {
      groups.push({
        characterId: seg.character_id,
        name: seg.character_name || '未知',
        startIdx: idx,
      })
      lastId = seg.character_id
    }
  })
  return groups
})

function getGroupForIndex(idx: number): string | null {
  if (groupMode.value !== 'character') return null
  const group = characterGroups.value.find((g) => g.startIdx === idx)
  return group ? group.name : null
}

// Scroll selected segment into view
watch(
  () => props.selectedId,
  async (id) => {
    if (id == null || !containerRef.value) return
    await nextTick()
    const el = containerRef.value.querySelector(`[data-segment-id="${id}"]`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  },
)
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- Toolbar -->
    <div class="flex items-center gap-2 px-3 py-2 border-b border-warm-border">
      <!-- Search -->
      <div class="relative flex-1">
        <PhMagnifyingGlass
          :size="14"
          class="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-light"
        />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索角色或对白..."
          class="w-full pl-8 pr-3 py-1.5 rounded-lg border border-warm-border text-xs text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        />
      </div>

      <!-- Group toggle -->
      <button
        class="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs transition-colors"
        :class="groupMode === 'time' ? 'bg-warm-bg text-text' : 'text-text-light hover:text-text hover:bg-warm-bg'"
        @click="groupMode = 'time'"
        title="按时间排序"
      >
        <PhList :size="14" />
        <span class="hidden sm:inline">时间</span>
      </button>
      <button
        class="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs transition-colors"
        :class="groupMode === 'character' ? 'bg-warm-bg text-text' : 'text-text-light hover:text-text hover:bg-warm-bg'"
        @click="groupMode = 'character'"
        title="按角色分组"
      >
        <PhUsers :size="14" />
        <span class="hidden sm:inline">角色</span>
      </button>
    </div>

    <!-- Segment list -->
    <div ref="containerRef" class="flex-1 overflow-y-auto p-2 space-y-0.5">
      <template v-if="sortedSegments.length > 0">
        <template v-for="(seg, idx) in sortedSegments" :key="seg.id">
          <!-- Character group header -->
          <div
            v-if="getGroupForIndex(idx)"
            class="px-3 pt-3 pb-1 text-xs font-medium text-text-light uppercase tracking-wider"
          >
            <span
              class="inline-block w-2 h-2 rounded-full mr-1.5"
              :style="{ backgroundColor: characterColorMap[seg.character_id] }"
            />
            {{ getGroupForIndex(idx) }}
          </div>

          <div :data-segment-id="seg.id">
            <SegmentRow
              :segment="seg"
              :color="characterColorMap[seg.character_id] || '#9ca3af'"
              :selected="props.selectedId === seg.id"
              @click="emit('select', seg)"
            />
          </div>
        </template>
      </template>

      <!-- Empty state -->
      <div
        v-else
        class="flex items-center justify-center h-32 text-sm text-text-light"
      >
        {{ searchQuery ? '无匹配结果' : '暂无片段' }}
      </div>
    </div>
  </div>
</template>
