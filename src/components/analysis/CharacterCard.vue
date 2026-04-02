<script setup lang="ts">
import { ref, nextTick } from 'vue'
import type { Character } from '@/types'
import { formatDuration } from '@/utils/time'

interface Props {
  character: Character
  segmentCount: number
  totalDuration: number
  color: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  edit: [name: string]
  delete: []
}>()

const editing = ref(false)
const editName = ref('')
const inputRef = ref<HTMLInputElement | null>(null)

function startEdit() {
  editName.value = props.character.name
  editing.value = true
  nextTick(() => {
    inputRef.value?.focus()
    inputRef.value?.select()
  })
}

function confirmEdit() {
  const trimmed = editName.value.trim()
  if (trimmed && trimmed !== props.character.name) {
    emit('edit', trimmed)
  }
  editing.value = false
}

function cancelEdit() {
  editing.value = false
}
</script>

<template>
  <div class="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-warm-bg transition-colors group">
    <!-- Color dot -->
    <span
      class="w-3 h-3 rounded-full flex-shrink-0"
      :style="{ backgroundColor: props.color }"
    />

    <!-- Name (editable) -->
    <div class="flex-1 min-w-0">
      <input
        v-if="editing"
        ref="inputRef"
        v-model="editName"
        class="w-full px-2 py-0.5 rounded-lg border border-brand text-sm text-text bg-white focus:outline-none focus:ring-2 focus:ring-brand/30"
        @keydown.enter="confirmEdit"
        @keydown.escape="cancelEdit"
        @blur="confirmEdit"
      />
      <span
        v-else
        class="text-sm text-text cursor-pointer hover:text-brand transition-colors"
        @click="startEdit"
      >
        {{ props.character.name }}
      </span>
    </div>

    <!-- Segment count badge -->
    <span class="inline-flex items-center rounded-full bg-warm-bg px-2 py-0.5 text-xs text-text-light flex-shrink-0">
      {{ props.segmentCount }} 段
    </span>

    <!-- Total duration -->
    <span class="text-xs text-text-light flex-shrink-0">
      {{ formatDuration(props.totalDuration) }}
    </span>
  </div>
</template>
