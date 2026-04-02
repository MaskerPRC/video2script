import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useIpc } from '@/composables/useIpc'

const DEFAULTS: Record<string, string> = {
  gemini_api_key: '',
  gemini_base_url: 'https://generativelanguage.googleapis.com',
  gemini_model: 'gemini-2.0-flash',
  compression_threshold_mb: '200',
  ffmpeg_preset: 'ultrafast',
  enable_dubbing_hints: 'false',
}

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Record<string, string>>({})
  const loading = ref(false)

  async function fetchSettings() {
    loading.value = true
    try {
      const ipc = useIpc()
      const stored = await ipc.settings.getAll()
      // Merge defaults with stored values
      settings.value = { ...DEFAULTS, ...stored }
    } catch (err: any) {
      console.error('Failed to fetch settings:', err.message)
      // Fall back to defaults
      settings.value = { ...DEFAULTS }
    } finally {
      loading.value = false
    }
  }

  async function setSetting(key: string, value: string) {
    try {
      const ipc = useIpc()
      await ipc.settings.set(key, value)
      settings.value[key] = value
    } catch (err: any) {
      console.error(`Failed to set setting ${key}:`, err.message)
      throw err
    }
  }

  function getSetting(key: string): string {
    return settings.value[key] ?? DEFAULTS[key] ?? ''
  }

  return {
    settings,
    loading,
    fetchSettings,
    setSetting,
    getSetting,
  }
})
