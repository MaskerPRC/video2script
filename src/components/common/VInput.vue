<script setup lang="ts">
interface Props {
  modelValue?: string | number
  placeholder?: string
  type?: 'text' | 'number' | 'password'
  label?: string
  error?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '',
  type: 'text',
  label: '',
  error: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
}>()

function onInput(e: Event) {
  const target = e.target as HTMLInputElement
  const value = props.type === 'number' ? Number(target.value) : target.value
  emit('update:modelValue', value)
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <label v-if="props.label" class="text-sm text-text-light">
      {{ props.label }}
    </label>
    <input
      :type="props.type"
      :value="props.modelValue"
      :placeholder="props.placeholder"
      class="w-full px-3.5 py-2 rounded-xl border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
      :class="props.error ? 'border-rose-400' : 'border-warm-border'"
      @input="onInput"
    />
    <p v-if="props.error" class="text-sm text-rose-500">
      {{ props.error }}
    </p>
  </div>
</template>
