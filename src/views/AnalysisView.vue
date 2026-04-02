<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PhArrowLeft } from '@phosphor-icons/vue'
import VButton from '@/components/common/VButton.vue'
import VideoPlayer from '@/components/analysis/VideoPlayer.vue'
import SegmentTimeline from '@/components/analysis/SegmentTimeline.vue'
import CharacterList from '@/components/analysis/CharacterList.vue'
import DialogueEditor from '@/components/analysis/DialogueEditor.vue'
import { useEpisodeStore } from '@/stores/episode'
import { useCharacterStore } from '@/stores/character'
import { useSegmentStore } from '@/stores/segment'
import type { Segment, Character } from '@/types'

const route = useRoute()
const router = useRouter()
const episodeStore = useEpisodeStore()
const characterStore = useCharacterStore()
const segmentStore = useSegmentStore()

const projectId = computed(() => Number(route.params.projectId))
const episodeId = computed(() => Number(route.params.episodeId))

const selectedSegment = ref<Segment | null>(null)
const videoPlayerRef = ref<InstanceType<typeof VideoPlayer> | null>(null)

const episode = computed(() =>
  episodeStore.episodes.find((e) => e.id === episodeId.value) ?? null,
)

const videoSrc = computed(() => episode.value?.video_path || '')

onMounted(() => {
  loadData()
})

watch(
  () => route.params.episodeId,
  () => {
    if (route.params.episodeId) loadData()
  },
)

async function loadData() {
  try {
    await Promise.all([
      episodeStore.fetchEpisodes(projectId.value),
      characterStore.fetchCharacters(projectId.value),
      segmentStore.fetchSegments(episodeId.value),
    ])
  } catch {
    // errors logged in stores
  }
}

function goBack() {
  router.push(`/project/${projectId.value}`)
}

function handleSelectSegment(segment: Segment) {
  selectedSegment.value = segment
  // Seek video to segment start
  videoPlayerRef.value?.seekTo(segment.start_time)
}

async function handleSaveSegment(data: Partial<Segment>) {
  if (!data.id) return
  try {
    await segmentStore.updateSegment(data.id, data)
    // Refresh to get updated character_name joins
    await segmentStore.fetchSegments(episodeId.value)
    // Update selectedSegment reference
    selectedSegment.value = segmentStore.segments.find((s) => s.id === data.id) ?? null
  } catch {
    // error logged in store
  }
}

async function handleDeleteSegment(id: number) {
  try {
    await segmentStore.deleteSegment(id)
    if (selectedSegment.value?.id === id) {
      selectedSegment.value = null
    }
  } catch {
    // error logged in store
  }
}

async function handleCreateNewSegment() {
  if (!episode.value) return
  try {
    const defaultCharacter = characterStore.characters[0]
    const seg = await segmentStore.createSegment({
      episode_id: episodeId.value,
      character_id: defaultCharacter?.id ?? 0,
      start_time: 0,
      end_time: 1,
      segment_type: 'dialogue',
      dialogue: '',
    })
    await segmentStore.fetchSegments(episodeId.value)
    selectedSegment.value = segmentStore.segments.find((s) => s.id === seg.id) ?? null
  } catch {
    // error logged in store
  }
}

async function handleMergeCharacters(sourceId: number, targetId: number) {
  try {
    await characterStore.mergeCharacters(sourceId, targetId)
    // Refresh segments since character_ids may have changed
    await segmentStore.fetchSegments(episodeId.value)
    selectedSegment.value = null
  } catch {
    // error logged in store
  }
}

async function handleUpdateCharacter(id: number, data: Partial<Character>) {
  try {
    await characterStore.updateCharacter(id, data)
    // Refresh segments for updated character_name
    await segmentStore.fetchSegments(episodeId.value)
  } catch {
    // error logged in store
  }
}

function handleVideoTimeUpdate(_currentTime: number) {
  // Could be used for auto-highlighting segments at current time
}

const loading = computed(
  () => episodeStore.loading || characterStore.loading || segmentStore.loading,
)

const episodeNumber = computed(() => episode.value?.episode_number ?? '?')
</script>

<template>
  <div class="h-full flex flex-col overflow-hidden">
    <!-- Header -->
    <div class="flex items-center gap-3 px-6 py-4 border-b border-warm-border bg-white flex-shrink-0">
      <VButton variant="ghost" size="sm" @click="goBack">
        <PhArrowLeft :size="16" />
        <span>返回</span>
      </VButton>
      <h1 class="text-xl font-serif font-bold text-text-dark">
        第 {{ episodeNumber }} 集 分析结果
      </h1>
      <div v-if="loading" class="text-xs text-text-light ml-2">加载中...</div>
    </div>

    <!-- Main content: two-panel horizontal split -->
    <div class="flex-1 flex overflow-hidden">
      <!-- Left panel (~60%) -->
      <div class="w-[60%] flex flex-col border-r border-warm-border overflow-hidden">
        <!-- Video player -->
        <div class="p-4 flex-shrink-0">
          <VideoPlayer
            ref="videoPlayerRef"
            :src="videoSrc"
            @timeupdate="handleVideoTimeUpdate"
          />
        </div>

        <!-- Segment timeline -->
        <div class="flex-1 overflow-hidden border-t border-warm-border">
          <SegmentTimeline
            :segments="segmentStore.segments"
            :selected-id="selectedSegment?.id ?? null"
            @select="handleSelectSegment"
          />
        </div>
      </div>

      <!-- Right panel (~40%) -->
      <div class="w-[40%] flex flex-col overflow-hidden bg-white">
        <!-- Character list -->
        <div class="flex-shrink-0 max-h-[45%] overflow-hidden border-b border-warm-border">
          <CharacterList
            :characters="characterStore.characters"
            :segments="segmentStore.segments"
            @merge="handleMergeCharacters"
            @update="handleUpdateCharacter"
          />
        </div>

        <!-- Dialogue editor -->
        <div class="flex-1 overflow-hidden">
          <DialogueEditor
            :segment="selectedSegment"
            :characters="characterStore.characters"
            @save="handleSaveSegment"
            @delete="handleDeleteSegment"
            @create-new="handleCreateNewSegment"
          />
        </div>
      </div>
    </div>
  </div>
</template>
