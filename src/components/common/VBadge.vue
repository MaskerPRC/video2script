<script setup lang="ts">
interface Props {
  variant?: 'pending' | 'processing' | 'done' | 'error' | 'info'
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'info',
})

const variantClasses: Record<string, string> = {
  pending: 'bg-stone-100 text-stone-500',
  processing: 'bg-sky-50 text-sky-600 animate-organic-pulse',
  done: 'bg-emerald-50 text-emerald-600',
  error: 'bg-rose-50 text-rose-600',
  info: 'bg-violet-50 text-violet-600',
}
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
    :class="variantClasses[props.variant]"
  >
    <slot />
  </span>
</template>
