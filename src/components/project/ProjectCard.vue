<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { PhTrash } from '@phosphor-icons/vue'
import VButton from '@/components/common/VButton.vue'
import type { Project } from '@/types'

interface Props {
  project: Project
}

const props = defineProps<Props>()

const emit = defineEmits<{
  delete: [id: number]
}>()

const router = useRouter()

const progressPercent = computed(() => {
  const total = props.project.episode_count ?? 0
  const done = props.project.done_count ?? 0
  if (total === 0) return 0
  return Math.round((done / total) * 100)
})

const formattedDate = computed(() => {
  const d = new Date(props.project.created_at)
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
})

function handleClick() {
  router.push(`/project/${props.project.id}`)
}

function handleDelete(e: Event) {
  e.stopPropagation()
  if (confirm(`确定删除项目「${props.project.name}」吗？此操作不可撤销。`)) {
    emit('delete', props.project.id)
  }
}
</script>

<template>
  <div
    class="bg-warm-card rounded-3xl shadow-subtle hover:shadow-float transition-shadow duration-300 cursor-pointer flex flex-col"
    @click="handleClick"
  >
    <!-- Content -->
    <div class="p-5 flex-1">
      <h3 class="font-serif text-lg font-semibold text-text-dark mb-1 truncate">
        {{ project.name }}
      </h3>
      <p class="text-sm text-text-light line-clamp-2 mb-4 min-h-[2.5rem]">
        {{ project.description || '暂无描述' }}
      </p>

      <!-- Progress -->
      <div class="mb-2">
        <div class="flex items-center justify-between text-xs text-text-light mb-1">
          <span>进度</span>
          <span>{{ project.done_count ?? 0 }} / {{ project.episode_count ?? 0 }}</span>
        </div>
        <div class="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
          <div
            class="h-full bg-brand rounded-full transition-all duration-500"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </div>

      <p class="text-xs text-text-light">
        共 {{ project.episode_count ?? 0 }} 集
      </p>
    </div>

    <!-- Footer -->
    <div class="px-5 py-3 border-t border-warm-border flex items-center justify-between">
      <span class="text-xs text-text-light">{{ formattedDate }}</span>
      <VButton variant="ghost" size="sm" @click="handleDelete">
        <PhTrash :size="14" />
        <span>删除</span>
      </VButton>
    </div>
  </div>
</template>
