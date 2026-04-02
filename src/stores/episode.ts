import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useIpc } from '@/composables/useIpc'
import type { Episode } from '@/types'

export const useEpisodeStore = defineStore('episode', () => {
  const episodes = ref<Episode[]>([])
  const currentEpisode = ref<Episode | null>(null)
  const loading = ref(false)

  async function fetchEpisodes(projectId: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      episodes.value = await ipc.episode.list(projectId)
      return episodes.value
    } catch (err: any) {
      console.error('Failed to fetch episodes:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function createEpisode(data: { project_id: number; episode_number: number }) {
    loading.value = true
    try {
      const ipc = useIpc()
      const episode = await ipc.episode.create(data)
      episodes.value.push(episode)
      // Sort by episode number
      episodes.value.sort((a, b) => a.episode_number - b.episode_number)
      return episode
    } catch (err: any) {
      console.error('Failed to create episode:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteEpisode(id: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.episode.delete(id)
      episodes.value = episodes.value.filter((e) => e.id !== id)
      if (currentEpisode.value?.id === id) {
        currentEpisode.value = null
      }
    } catch (err: any) {
      console.error('Failed to delete episode:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateEpisode(id: number, data: Partial<Episode>) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.episode.update(id, data)
      const idx = episodes.value.findIndex((e) => e.id === id)
      if (idx !== -1) {
        episodes.value[idx] = { ...episodes.value[idx], ...data }
      }
    } catch (err: any) {
      console.error('Failed to update episode:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function setVideo(episodeId: number) {
    try {
      const ipc = useIpc()
      const result = await ipc.episode.setVideo(episodeId)
      const idx = episodes.value.findIndex((e) => e.id === episodeId)
      if (idx !== -1) {
        episodes.value[idx] = { ...episodes.value[idx], video_path: result.path }
      }
      return result
    } catch (err: any) {
      console.error('Failed to set video:', err.message)
      throw err
    }
  }

  async function setScript(episodeId: number, text: string) {
    try {
      const ipc = useIpc()
      await ipc.episode.setScript(episodeId, text)
      const idx = episodes.value.findIndex((e) => e.id === episodeId)
      if (idx !== -1) {
        episodes.value[idx] = { ...episodes.value[idx], script_text: text }
      }
    } catch (err: any) {
      console.error('Failed to set script:', err.message)
      throw err
    }
  }

  return {
    episodes,
    currentEpisode,
    loading,
    fetchEpisodes,
    createEpisode,
    deleteEpisode,
    updateEpisode,
    setVideo,
    setScript,
  }
})
