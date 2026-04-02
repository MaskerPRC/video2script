<script setup lang="ts">
interface ExportOptionsValue {
  includeDialogue: boolean
  includeHints: boolean
}

const props = defineProps<{
  modelValue: ExportOptionsValue
}>()

const emit = defineEmits<{
  'update:modelValue': [value: ExportOptionsValue]
}>()

function toggle(key: keyof ExportOptionsValue) {
  emit('update:modelValue', {
    ...props.modelValue,
    [key]: !props.modelValue[key],
  })
}
</script>

<template>
  <div class="rounded-2xl border border-warm-border bg-white p-5 space-y-4">
    <h3 class="text-sm font-serif font-semibold text-text-dark">导出选项</h3>

    <label class="flex items-center gap-3 cursor-pointer select-none group">
      <span
        class="relative inline-flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors"
        :class="props.modelValue.includeDialogue
          ? 'bg-brand border-brand'
          : 'border-warm-border bg-white group-hover:border-brand/50'"
        @click="toggle('includeDialogue')"
      >
        <svg
          v-if="props.modelValue.includeDialogue"
          class="h-3 w-3 text-white"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M2 6l3 3 5-5" />
        </svg>
      </span>
      <span class="text-sm text-text" @click="toggle('includeDialogue')">包含台词</span>
    </label>

    <label class="flex items-center gap-3 cursor-pointer select-none group">
      <span
        class="relative inline-flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors"
        :class="props.modelValue.includeHints
          ? 'bg-brand border-brand'
          : 'border-warm-border bg-white group-hover:border-brand/50'"
        @click="toggle('includeHints')"
      >
        <svg
          v-if="props.modelValue.includeHints"
          class="h-3 w-3 text-white"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M2 6l3 3 5-5" />
        </svg>
      </span>
      <span class="text-sm text-text" @click="toggle('includeHints')">包含配音提示</span>
    </label>
  </div>
</template>
