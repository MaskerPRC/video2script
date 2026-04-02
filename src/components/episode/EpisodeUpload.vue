<script setup lang="ts">
import { ref } from 'vue'
import { PhUploadSimple, PhFilmStrip } from '@phosphor-icons/vue'
import { useEpisodeStore } from '@/stores/episode'

interface Props {
  projectId: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  uploaded: []
}>()

const episodeStore = useEpisodeStore()
const isDragOver = ref(false)
const uploading = ref(false)

/**
 * Detect episode number from filename.
 * Matches patterns like: 第3集, EP03, E03, ep3, 03, etc.
 */
function detectEpisodeNumber(filename: string): number | null {
  // 第N集
  const cnMatch = filename.match(/第(\d+)集/)
  if (cnMatch) return parseInt(cnMatch[1], 10)

  // EP03, E03 (case insensitive)
  const epMatch = filename.match(/[Ee][Pp]?(\d+)/)
  if (epMatch) return parseInt(epMatch[1], 10)

  // Standalone number in filename (e.g. "03.mp4")
  const numMatch = filename.match(/(\d+)/)
  if (numMatch) return parseInt(numMatch[1], 10)

  return null
}

function handleDragOver(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = true
}

function handleDragLeave() {
  isDragOver.value = false
}

async function handleDrop(e: DragEvent) {
  e.preventDefault()
  isDragOver.value = false

  const files = e.dataTransfer?.files
  if (!files || files.length === 0) return

  await processFiles(files)
}

async function processFiles(files: FileList) {
  uploading.value = true

  try {
    for (const file of Array.from(files)) {
      const epNum = detectEpisodeNumber(file.name)
      if (epNum === null) continue

      // Create episode and then set video
      const episode = await episodeStore.createEpisode({
        project_id: props.projectId,
        episode_number: epNum,
      })

      // Set video for the created episode
      try {
        await episodeStore.setVideo(episode.id)
      } catch {
        // Video dialog may have been cancelled, episode still created
      }
    }

    emit('uploaded')
  } catch (err: any) {
    console.error('Upload failed:', err.message)
  } finally {
    uploading.value = false
  }
}
</script>

<template>
  <div
    class="relative rounded-2xl border-2 border-dashed transition-colors p-8 text-center"
    :class="isDragOver ? 'border-brand bg-brand/5' : 'border-warm-border hover:border-stone-300'"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <div class="flex flex-col items-center gap-3">
      <div class="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center">
        <PhFilmStrip v-if="!isDragOver" :size="24" class="text-text-light" weight="duotone" />
        <PhUploadSimple v-else :size="24" class="text-brand" weight="duotone" />
      </div>

      <div>
        <p class="text-sm text-text font-medium">
          {{ uploading ? '正在处理...' : '拖放视频文件到此处' }}
        </p>
        <p class="text-xs text-text-light mt-1">
          自动识别文件名中的集数编号（如 第3集.mp4、EP03.mp4）
        </p>
      </div>
    </div>
  </div>
</template>
