import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useIpc } from '@/composables/useIpc'
import type { Segment } from '@/types'

export const useSegmentStore = defineStore('segment', () => {
  const segments = ref<Segment[]>([])
  const loading = ref(false)

  const segmentsByCharacter = computed(() => {
    const map: Record<number, Segment[]> = {}
    for (const seg of segments.value) {
      if (!map[seg.character_id]) {
        map[seg.character_id] = []
      }
      map[seg.character_id].push(seg)
    }
    return map
  })

  async function fetchSegments(episodeId: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      segments.value = await ipc.segment.list(episodeId)
      return segments.value
    } catch (err: any) {
      console.error('Failed to fetch segments:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateSegment(id: number, data: Partial<Segment>) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.segment.update(id, data)
      const idx = segments.value.findIndex((s) => s.id === id)
      if (idx !== -1) {
        segments.value[idx] = { ...segments.value[idx], ...data }
      }
    } catch (err: any) {
      console.error('Failed to update segment:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function createSegment(data: Omit<Segment, 'id' | 'created_at' | 'character_name'>) {
    loading.value = true
    try {
      const ipc = useIpc()
      const segment = await ipc.segment.create(data)
      segments.value.push(segment)
      segments.value.sort((a, b) => a.start_time - b.start_time)
      return segment
    } catch (err: any) {
      console.error('Failed to create segment:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteSegment(id: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.segment.delete(id)
      segments.value = segments.value.filter((s) => s.id !== id)
    } catch (err: any) {
      console.error('Failed to delete segment:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    segments,
    loading,
    segmentsByCharacter,
    fetchSegments,
    updateSegment,
    createSegment,
    deleteSegment,
  }
})
