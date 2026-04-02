<script setup lang="ts">
interface Props {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  loading: false,
  disabled: false,
})

const variantClasses: Record<string, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark shadow-pill',
  secondary: 'bg-white text-text border border-warm-border hover:bg-warm-bg',
  ghost: 'text-text-light hover:text-text hover:bg-warm-bg',
}

const sizeClasses: Record<string, string> = {
  sm: 'px-3 py-1 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-2.5 text-base',
}
</script>

<template>
  <button
    class="inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-50 disabled:cursor-not-allowed"
    :class="[variantClasses[props.variant], sizeClasses[props.size]]"
    :disabled="props.disabled || props.loading"
  >
    <!-- Loading dots -->
    <span v-if="props.loading" class="bounce-dots flex gap-0.5">
      <span /><span /><span />
    </span>
    <slot v-else />
  </button>
</template>
