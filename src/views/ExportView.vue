<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useIpc } from '@/composables/useIpc'
import VButton from '@/components/common/VButton.vue'
import ExcelPreview from '@/components/export/ExcelPreview.vue'
import ExportOptions from '@/components/export/ExportOptions.vue'
import { PhFileXls, PhCheckCircle } from '@phosphor-icons/vue'

const route = useRoute()
const ipc = useIpc()
const projectId = Number(route.params.id)

interface PreviewData {
  characters: string[]
  episodes: {
    number: number
    cells: Record<string, string>
  }[]
}

const previewData = ref<PreviewData>({ characters: [], episodes: [] })
const loadingPreview = ref(true)
const exporting = ref(false)
const exportedPath = ref('')
const exportError = ref('')

const options = ref({
  includeDialogue: false,
  includeHints: false,
})

onMounted(async () => {
  try {
    previewData.value = await ipc.export.preview(projectId)
  } catch (err: any) {
    console.error('Failed to load preview:', err.message)
  } finally {
    loadingPreview.value = false
  }
})

async function handleExport() {
  exporting.value = true
  exportedPath.value = ''
  exportError.value = ''

  try {
    const filePath = await ipc.export.generate(projectId, {
      includeDialogue: options.value.includeDialogue,
      includeHints: options.value.includeHints,
    })
    exportedPath.value = filePath
  } catch (err: any) {
    if (err.message !== '导出已取消') {
      exportError.value = err.message
    }
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="min-h-full bg-warm-base">
    <div class="max-w-7xl mx-auto px-6 py-8">
      <!-- Page header -->
      <div class="mb-8">
        <h1 class="text-2xl font-serif font-semibold text-text-dark">导出画本</h1>
        <p class="mt-1 text-sm text-text-light">
          预览并导出标准配音画本 Excel 文件
        </p>
      </div>

      <!-- Options + Export button row -->
      <div class="flex items-start gap-6 mb-6">
        <ExportOptions v-model="options" class="flex-shrink-0 w-56" />

        <div class="flex-1 flex items-center gap-4">
          <VButton
            variant="primary"
            size="lg"
            :loading="exporting"
            :disabled="loadingPreview || previewData.characters.length === 0"
            @click="handleExport"
          >
            <PhFileXls :size="20" />
            导出 Excel
          </VButton>

          <!-- Success message -->
          <div
            v-if="exportedPath"
            class="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-sm"
          >
            <PhCheckCircle :size="18" weight="fill" />
            <span>已导出至: {{ exportedPath }}</span>
          </div>

          <!-- Error message -->
          <div
            v-if="exportError"
            class="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 text-rose-600 text-sm"
          >
            {{ exportError }}
          </div>
        </div>
      </div>

      <!-- Preview section -->
      <div v-if="loadingPreview" class="flex items-center justify-center py-24">
        <div class="bounce-dots flex gap-1">
          <span /><span /><span />
        </div>
        <span class="ml-3 text-sm text-text-light">加载预览数据...</span>
      </div>

      <ExcelPreview v-else :data="previewData" />
    </div>
  </div>
</template>
