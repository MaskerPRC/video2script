<script setup lang="ts">
import { ref, computed } from 'vue'
import { PhArrowsMerge } from '@phosphor-icons/vue'
import type { Character, Segment } from '@/types'
import VButton from '@/components/common/VButton.vue'
import CharacterCard from './CharacterCard.vue'

interface Props {
  characters: Character[]
  segments: Segment[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  merge: [sourceId: number, targetId: number]
  update: [id: number, data: Partial<Character>]
}>()

const CHARACTER_COLORS = [
  '#e05d34', '#8b5cf6', '#10b981', '#f59e0b',
  '#0ea5e9', '#f43f5e', '#6366f1', '#14b8a6',
]

const mergeMode = ref(false)
const mergeSelection = ref<number[]>([])

const characterColorMap = computed(() => {
  const map: Record<number, string> = {}
  const uniqueIds = [...new Set(props.segments.map((s) => s.character_id))]
  uniqueIds.forEach((id, idx) => {
    map[id] = CHARACTER_COLORS[idx % CHARACTER_COLORS.length]
  })
  // Also map characters that may not have segments
  props.characters.forEach((c, idx) => {
    if (!map[c.id]) {
      map[c.id] = CHARACTER_COLORS[(uniqueIds.length + idx) % CHARACTER_COLORS.length]
    }
  })
  return map
})

function getSegmentCount(characterId: number): number {
  return props.segments.filter((s) => s.character_id === characterId).length
}

function getTotalDuration(characterId: number): number {
  return props.segments
    .filter((s) => s.character_id === characterId)
    .reduce((sum, s) => sum + (s.end_time - s.start_time), 0)
}

function handleEdit(characterId: number, name: string) {
  emit('update', characterId, { name })
}

function toggleMergeMode() {
  mergeMode.value = !mergeMode.value
  mergeSelection.value = []
}

function toggleMergeSelect(id: number) {
  if (!mergeMode.value) return
  const idx = mergeSelection.value.indexOf(id)
  if (idx >= 0) {
    mergeSelection.value.splice(idx, 1)
  } else if (mergeSelection.value.length < 2) {
    mergeSelection.value.push(id)
  }
}

function confirmMerge() {
  if (mergeSelection.value.length === 2) {
    emit('merge', mergeSelection.value[0], mergeSelection.value[1])
    mergeMode.value = false
    mergeSelection.value = []
  }
}
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- Header -->
    <div class="flex items-center justify-between px-4 py-2 border-b border-warm-border">
      <h3 class="text-sm font-serif font-semibold text-text-dark">
        角色列表
        <span class="text-xs font-sans font-normal text-text-light ml-1">
          ({{ props.characters.length }})
        </span>
      </h3>
      <div class="flex items-center gap-2">
        <VButton
          v-if="mergeMode && mergeSelection.length === 2"
          variant="primary"
          size="sm"
          @click="confirmMerge"
        >
          确认合并
        </VButton>
        <VButton
          variant="ghost"
          size="sm"
          @click="toggleMergeMode"
        >
          <PhArrowsMerge :size="14" />
          <span>{{ mergeMode ? '取消' : '合并角色' }}</span>
        </VButton>
      </div>
    </div>

    <!-- Merge instruction -->
    <div
      v-if="mergeMode"
      class="px-4 py-2 bg-amber-50 text-amber-700 text-xs"
    >
      请选择两个角色进行合并（已选 {{ mergeSelection.length }}/2）
    </div>

    <!-- Character list -->
    <div class="flex-1 overflow-y-auto p-2 space-y-0.5">
      <div
        v-for="char in props.characters"
        :key="char.id"
        :class="[
          mergeMode ? 'cursor-pointer' : '',
          mergeSelection.includes(char.id) ? 'ring-2 ring-brand/30 rounded-xl' : '',
        ]"
        @click="toggleMergeSelect(char.id)"
      >
        <CharacterCard
          :character="char"
          :segment-count="getSegmentCount(char.id)"
          :total-duration="getTotalDuration(char.id)"
          :color="characterColorMap[char.id] || '#9ca3af'"
          @edit="(name: string) => handleEdit(char.id, name)"
        />
      </div>

      <!-- Empty state -->
      <div
        v-if="props.characters.length === 0"
        class="flex items-center justify-center h-20 text-sm text-text-light"
      >
        暂无角色
      </div>
    </div>
  </div>
</template>
