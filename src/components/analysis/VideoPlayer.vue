<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { PhPlay, PhPause, PhSpeakerHigh, PhSpeakerSlash } from '@phosphor-icons/vue'
import { formatTime } from '@/utils/time'

interface Props {
  src: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  timeupdate: [currentTime: number]
}>()

const videoRef = ref<HTMLVideoElement | null>(null)
const playing = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const volume = ref(1)
const muted = ref(false)
const progressPercent = computed(() => (duration.value > 0 ? (currentTime.value / duration.value) * 100 : 0))

const videoSrc = computed(() => {
  if (!props.src) return ''
  // Add file:// protocol for local paths
  if (/^[a-zA-Z]:[\\/]/.test(props.src) || props.src.startsWith('/')) {
    return `file://${props.src.replace(/\\/g, '/')}`
  }
  return props.src
})

function togglePlay() {
  const video = videoRef.value
  if (!video) return
  if (video.paused) {
    video.play()
  } else {
    video.pause()
  }
}

function onPlay() {
  playing.value = true
}

function onPause() {
  playing.value = false
}

function onTimeUpdate() {
  const video = videoRef.value
  if (!video) return
  currentTime.value = video.currentTime
  emit('timeupdate', video.currentTime)
}

function onLoadedMetadata() {
  const video = videoRef.value
  if (!video) return
  duration.value = video.duration
}

function onProgressClick(e: MouseEvent) {
  const video = videoRef.value
  const target = e.currentTarget as HTMLElement
  if (!video || !target) return
  const rect = target.getBoundingClientRect()
  const ratio = (e.clientX - rect.left) / rect.width
  video.currentTime = ratio * duration.value
}

function toggleMute() {
  muted.value = !muted.value
  if (videoRef.value) {
    videoRef.value.muted = muted.value
  }
}

function onVolumeChange(e: Event) {
  const target = e.target as HTMLInputElement
  volume.value = Number(target.value)
  if (videoRef.value) {
    videoRef.value.volume = volume.value
    muted.value = volume.value === 0
  }
}

function seekTo(seconds: number) {
  const video = videoRef.value
  if (!video) return
  video.currentTime = seconds
}

watch(() => props.src, () => {
  playing.value = false
  currentTime.value = 0
  duration.value = 0
})

defineExpose({ seekTo })
</script>

<template>
  <div class="rounded-2xl overflow-hidden shadow-subtle bg-black">
    <!-- Video element -->
    <video
      ref="videoRef"
      class="w-full block"
      :src="videoSrc"
      preload="metadata"
      @play="onPlay"
      @pause="onPause"
      @timeupdate="onTimeUpdate"
      @loadedmetadata="onLoadedMetadata"
      @click="togglePlay"
    />

    <!-- Custom controls -->
    <div class="bg-neutral-900 px-3 py-2 flex items-center gap-3">
      <!-- Play/Pause -->
      <button
        class="text-white/80 hover:text-white transition-colors flex-shrink-0"
        @click="togglePlay"
      >
        <PhPause v-if="playing" :size="20" weight="fill" />
        <PhPlay v-else :size="20" weight="fill" />
      </button>

      <!-- Time display -->
      <span class="text-white/70 text-xs font-mono flex-shrink-0 select-none">
        {{ formatTime(currentTime) }} / {{ formatTime(duration) }}
      </span>

      <!-- Progress bar -->
      <div
        class="flex-1 h-1.5 bg-white/20 rounded-full cursor-pointer relative group"
        @click="onProgressClick"
      >
        <div
          class="absolute inset-y-0 left-0 bg-brand rounded-full transition-[width] duration-75"
          :style="{ width: `${progressPercent}%` }"
        />
        <div
          class="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover:opacity-100 transition-opacity"
          :style="{ left: `calc(${progressPercent}% - 6px)` }"
        />
      </div>

      <!-- Volume -->
      <button
        class="text-white/80 hover:text-white transition-colors flex-shrink-0"
        @click="toggleMute"
      >
        <PhSpeakerSlash v-if="muted || volume === 0" :size="18" />
        <PhSpeakerHigh v-else :size="18" />
      </button>
      <input
        type="range"
        min="0"
        max="1"
        step="0.05"
        :value="volume"
        class="w-16 h-1 accent-brand flex-shrink-0"
        @input="onVolumeChange"
      />
    </div>
  </div>
</template>
