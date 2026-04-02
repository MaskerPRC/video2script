<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  value?: number
  showLabel?: boolean
  size?: 'sm' | 'md'
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  showLabel: false,
  size: 'md',
})

const clampedValue = computed(() => Math.min(100, Math.max(0, props.value)))

const trackHeight: Record<string, string> = {
  sm: 'h-1',
  md: 'h-2',
}
</script>

<template>
  <div class="flex items-center gap-2">
    <div class="flex-1 rounded-full bg-warm-border overflow-hidden" :class="trackHeight[props.size]">
      <div
        class="h-full rounded-full bg-brand transition-all duration-300"
        :style="{ width: `${clampedValue}%` }"
      />
    </div>
    <span v-if="props.showLabel" class="text-xs text-text-light tabular-nums shrink-0">
      {{ clampedValue }}%
    </span>
  </div>
</template>
