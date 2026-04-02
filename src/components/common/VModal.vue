<script setup lang="ts">
import { PhX } from '@phosphor-icons/vue'

interface Props {
  modelValue: boolean
  title?: string
  size?: 'sm' | 'md' | 'lg'
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  size: 'md',
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

function close() {
  emit('update:modelValue', false)
}

const sizeClasses: Record<string, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
}
</script>

<template>
  <Teleport to="body">
    <transition name="fade-slide-up">
      <div
        v-if="props.modelValue"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <!-- Backdrop -->
        <div
          class="absolute inset-0 bg-black/20 backdrop-blur-sm"
          @click="close"
        />

        <!-- Dialog -->
        <div
          class="relative w-full bg-white rounded-3xl shadow-float overflow-hidden"
          :class="sizeClasses[props.size]"
        >
          <!-- Header -->
          <div v-if="props.title" class="flex items-center justify-between px-6 pt-5 pb-0">
            <h2 class="text-lg font-serif font-semibold text-text-dark">
              {{ props.title }}
            </h2>
            <button
              class="p-1 rounded-full text-text-light hover:text-text hover:bg-warm-bg transition-colors"
              @click="close"
            >
              <PhX :size="18" />
            </button>
          </div>

          <!-- Close button when no title -->
          <button
            v-else
            class="absolute top-4 right-4 p-1 rounded-full text-text-light hover:text-text hover:bg-warm-bg transition-colors z-10"
            @click="close"
          >
            <PhX :size="18" />
          </button>

          <!-- Body -->
          <div class="p-6">
            <slot />
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>
