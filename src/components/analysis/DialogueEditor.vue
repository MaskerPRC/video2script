<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import type { Segment, SegmentType, Character } from '@/types'
import VButton from '@/components/common/VButton.vue'
import VInput from '@/components/common/VInput.vue'

interface Props {
  segment: Segment | null
  characters: Character[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  save: [data: Partial<Segment>]
  delete: [id: number]
  'create-new': []
}>()

const SEGMENT_TYPE_OPTIONS: { value: SegmentType; label: string }[] = [
  { value: 'dialogue', label: '对白' },
  { value: 'scream', label: '惨叫' },
  { value: 'gasp', label: '喘息' },
  { value: 'os', label: 'OS（画外音）' },
  { value: 'monologue', label: '独白' },
  { value: 'struggle', label: '挣扎' },
  { value: 'sfx', label: '音效' },
]

// Editable form state
const characterId = ref<number>(0)
const startTime = ref(0)
const endTime = ref(0)
const segmentType = ref<SegmentType>('dialogue')
const dialogue = ref('')
const dubbingHint = ref('')

// Sync form state when segment changes
watch(
  () => props.segment,
  (seg) => {
    if (seg) {
      characterId.value = seg.character_id
      startTime.value = seg.start_time
      endTime.value = seg.end_time
      segmentType.value = seg.segment_type
      dialogue.value = seg.dialogue || ''
      dubbingHint.value = seg.dubbing_hint || ''
    }
  },
  { immediate: true },
)

const hasChanges = computed(() => {
  if (!props.segment) return false
  return (
    characterId.value !== props.segment.character_id ||
    startTime.value !== props.segment.start_time ||
    endTime.value !== props.segment.end_time ||
    segmentType.value !== props.segment.segment_type ||
    dialogue.value !== (props.segment.dialogue || '') ||
    dubbingHint.value !== (props.segment.dubbing_hint || '')
  )
})

function handleSave() {
  if (!props.segment) return
  emit('save', {
    id: props.segment.id,
    character_id: characterId.value,
    start_time: startTime.value,
    end_time: endTime.value,
    segment_type: segmentType.value,
    dialogue: dialogue.value,
    dubbing_hint: dubbingHint.value || undefined,
  })
}

function handleDelete() {
  if (!props.segment) return
  emit('delete', props.segment.id)
}

function autoResizeTextarea(e: Event) {
  const textarea = e.target as HTMLTextAreaElement
  textarea.style.height = 'auto'
  textarea.style.height = textarea.scrollHeight + 'px'
}
</script>

<template>
  <div class="flex flex-col h-full">
    <!-- Header -->
    <div class="flex items-center justify-between px-4 py-2 border-b border-warm-border">
      <h3 class="text-sm font-serif font-semibold text-text-dark">片段编辑</h3>
      <VButton variant="ghost" size="sm" @click="emit('create-new')">
        + 新增片段
      </VButton>
    </div>

    <!-- Empty state -->
    <div
      v-if="!props.segment"
      class="flex-1 flex items-center justify-center text-sm text-text-light"
    >
      选择一个片段进行编辑
    </div>

    <!-- Editor form -->
    <div v-else class="flex-1 overflow-y-auto p-4 space-y-4">
      <!-- Character dropdown -->
      <div class="flex flex-col gap-1">
        <label class="text-sm text-text-light">角色</label>
        <select
          v-model="characterId"
          class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        >
          <option
            v-for="char in props.characters"
            :key="char.id"
            :value="char.id"
          >
            {{ char.name }}
          </option>
        </select>
      </div>

      <!-- Time inputs -->
      <div class="grid grid-cols-2 gap-3">
        <VInput
          v-model="startTime"
          label="开始时间 (秒)"
          type="number"
          placeholder="0.0"
        />
        <VInput
          v-model="endTime"
          label="结束时间 (秒)"
          type="number"
          placeholder="0.0"
        />
      </div>

      <!-- Segment type -->
      <div class="flex flex-col gap-1">
        <label class="text-sm text-text-light">片段类型</label>
        <select
          v-model="segmentType"
          class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
        >
          <option
            v-for="opt in SEGMENT_TYPE_OPTIONS"
            :key="opt.value"
            :value="opt.value"
          >
            {{ opt.label }}
          </option>
        </select>
      </div>

      <!-- Dialogue textarea -->
      <div class="flex flex-col gap-1">
        <label class="text-sm text-text-light">对白内容</label>
        <textarea
          v-model="dialogue"
          rows="3"
          class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand resize-none"
          placeholder="输入对白内容..."
          @input="autoResizeTextarea"
        />
      </div>

      <!-- Dubbing hint textarea -->
      <div class="flex flex-col gap-1">
        <label class="text-sm text-text-light">配音提示 (可选)</label>
        <textarea
          v-model="dubbingHint"
          rows="2"
          class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand resize-none"
          placeholder="如：语气愤怒、轻声细语..."
          @input="autoResizeTextarea"
        />
      </div>

      <!-- Action buttons -->
      <div class="flex items-center gap-3 pt-2">
        <VButton
          variant="primary"
          size="md"
          :disabled="!hasChanges"
          @click="handleSave"
        >
          保存修改
        </VButton>
        <VButton
          variant="ghost"
          size="md"
          @click="handleDelete"
        >
          删除片段
        </VButton>
      </div>
    </div>
  </div>
</template>
