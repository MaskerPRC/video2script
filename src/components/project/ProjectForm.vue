<script setup lang="ts">
import { ref, watch } from 'vue'
import VModal from '@/components/common/VModal.vue'
import VInput from '@/components/common/VInput.vue'
import VButton from '@/components/common/VButton.vue'
import { useProjectStore } from '@/stores/project'
import type { Project } from '@/types'

interface Props {
  modelValue: boolean
  project?: Project | null
}

const props = withDefaults(defineProps<Props>(), {
  project: null,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const projectStore = useProjectStore()

const name = ref('')
const description = ref('')
const totalEpisodes = ref<number>(0)
const saving = ref(false)
const error = ref('')

const isEdit = ref(false)

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      error.value = ''
      if (props.project) {
        isEdit.value = true
        name.value = props.project.name
        description.value = props.project.description ?? ''
        totalEpisodes.value = props.project.total_episodes ?? 0
      } else {
        isEdit.value = false
        name.value = ''
        description.value = ''
        totalEpisodes.value = 12
      }
    }
  },
)

async function handleSubmit() {
  if (!name.value.trim()) {
    error.value = '项目名称不能为空'
    return
  }

  saving.value = true
  error.value = ''

  try {
    await projectStore.createProject({
      name: name.value.trim(),
      description: description.value.trim() || undefined,
      total_episodes: totalEpisodes.value > 0 ? totalEpisodes.value : undefined,
    })
    emit('saved')
    emit('update:modelValue', false)
  } catch (err: any) {
    error.value = err.message || '保存失败'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <VModal
    :model-value="props.modelValue"
    :title="isEdit ? '编辑项目' : '创建项目'"
    size="md"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <form class="space-y-4" @submit.prevent="handleSubmit">
      <VInput
        v-model="name"
        label="项目名称"
        placeholder="如：偷偷藏不住"
        :error="error && !name.trim() ? error : ''"
      />

      <VInput
        v-model="description"
        label="项目描述"
        placeholder="可选，简要描述项目内容"
      />

      <VInput
        v-model="totalEpisodes"
        label="总集数"
        type="number"
        placeholder="如：24"
      />

      <p v-if="error && name.trim()" class="text-sm text-rose-500">
        {{ error }}
      </p>

      <div class="flex justify-end gap-3 pt-2">
        <VButton
          variant="secondary"
          type="button"
          @click="emit('update:modelValue', false)"
        >
          取消
        </VButton>
        <VButton
          variant="primary"
          type="submit"
          :loading="saving"
        >
          {{ isEdit ? '保存' : '创建' }}
        </VButton>
      </div>
    </form>
  </VModal>
</template>
