import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useIpc } from '@/composables/useIpc'
import type { Character } from '@/types'

export const useCharacterStore = defineStore('character', () => {
  const characters = ref<Character[]>([])
  const loading = ref(false)

  async function fetchCharacters(projectId: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      characters.value = await ipc.character.list(projectId)
      return characters.value
    } catch (err: any) {
      console.error('Failed to fetch characters:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateCharacter(id: number, data: Partial<Character>) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.character.update(id, data)
      const idx = characters.value.findIndex((c) => c.id === id)
      if (idx !== -1) {
        characters.value[idx] = { ...characters.value[idx], ...data }
      }
    } catch (err: any) {
      console.error('Failed to update character:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function mergeCharacters(sourceId: number, targetId: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.character.merge(sourceId, targetId)
      characters.value = characters.value.filter((c) => c.id !== sourceId)
    } catch (err: any) {
      console.error('Failed to merge characters:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteCharacter(id: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.character.delete(id)
      characters.value = characters.value.filter((c) => c.id !== id)
    } catch (err: any) {
      console.error('Failed to delete character:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    characters,
    loading,
    fetchCharacters,
    updateCharacter,
    mergeCharacters,
    deleteCharacter,
  }
})
