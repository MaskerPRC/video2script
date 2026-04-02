<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { useUiStore } from '@/stores/ui'
import { useResizable } from '@/composables/useResizable'
import {
  PhCaretLeft,
  PhCaretRight,
  PhTrash,
} from '@phosphor-icons/vue'

const ui = useUiStore()

const scrollContainer = ref<HTMLElement | null>(null)

const { isDragging, handleMouseDown } = useResizable({
  minWidth: 200,
  maxWidth: 500,
  initialWidth: ui.logPanelWidth,
  onResize: (w) => ui.setLogPanelWidth(w),
})

function toggleCollapsed() {
  ui.logPanelCollapsed = !ui.logPanelCollapsed
}

// Auto-scroll to bottom when new log entries arrive
watch(
  () => ui.logEntries.length,
  async () => {
    await nextTick()
    if (scrollContainer.value) {
      scrollContainer.value.scrollTop = scrollContainer.value.scrollHeight
    }
  },
)

const levelColors: Record<string, string> = {
  debug: 'bg-stone-100 text-stone-500',
  info: 'bg-sky-50 text-sky-600',
  warn: 'bg-amber-50 text-amber-600',
  error: 'bg-rose-50 text-rose-600',
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <!-- Collapsed state -->
  <div
    v-if="ui.logPanelCollapsed"
    class="h-full flex flex-col items-center bg-white border-l border-warm-border py-3"
  >
    <button
      class="p-1 rounded-full text-text-light hover:text-text hover:bg-warm-bg transition-colors"
      title="展开日志"
      @click="toggleCollapsed"
    >
      <PhCaretLeft :size="14" />
    </button>
  </div>

  <!-- Expanded state -->
  <div
    v-else
    class="relative h-full flex flex-col bg-white border-l border-warm-border"
  >
    <!-- Drag handle -->
    <div
      class="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize z-10 hover:bg-brand/20 transition-colors"
      :class="{ 'bg-brand/30': isDragging }"
      @mousedown="handleMouseDown"
    />

    <!-- Header -->
    <div class="flex items-center justify-between px-4 h-10 shrink-0 border-b border-warm-border">
      <span class="text-xs font-medium text-text-dark">日志</span>
      <div class="flex items-center gap-1">
        <button
          class="p-1 rounded-full text-text-light hover:text-text hover:bg-warm-bg transition-colors"
          title="清空日志"
          @click="ui.clearLogs()"
        >
          <PhTrash :size="14" />
        </button>
        <button
          class="p-1 rounded-full text-text-light hover:text-text hover:bg-warm-bg transition-colors"
          title="收起日志"
          @click="toggleCollapsed"
        >
          <PhCaretRight :size="14" />
        </button>
      </div>
    </div>

    <!-- Log entries -->
    <div ref="scrollContainer" class="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
      <div
        v-for="entry in ui.logEntries"
        :key="entry.id"
        class="text-xs leading-relaxed"
      >
        <div class="flex items-center gap-1.5 mb-0.5">
          <span class="text-text-light shrink-0">{{ formatTime(entry.timestamp) }}</span>
          <span
            class="inline-block px-1.5 py-0 rounded-full text-[10px] font-medium leading-4"
            :class="levelColors[entry.level] ?? levelColors.info"
          >
            {{ entry.level.toUpperCase() }}
          </span>
        </div>
        <p class="text-text break-all">{{ entry.message }}</p>
        <p v-if="entry.context" class="text-text-light mt-0.5 break-all">{{ entry.context }}</p>
      </div>

      <!-- Empty state -->
      <div
        v-if="ui.logEntries.length === 0"
        class="flex items-center justify-center h-full text-xs text-text-light"
      >
        暂无日志
      </div>
    </div>
  </div>
</template>
