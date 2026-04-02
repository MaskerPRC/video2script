import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { LogEntry } from '@/types'

const LOG_PANEL_WIDTH_KEY = 'v2s:logPanelWidth'

function loadPanelWidth(): number {
  const saved = localStorage.getItem(LOG_PANEL_WIDTH_KEY)
  if (saved) {
    const n = Number(saved)
    if (n >= 200 && n <= 500) return n
  }
  return 320
}

export const useUiStore = defineStore('ui', () => {
  const logPanelWidth = ref(loadPanelWidth())
  const logPanelCollapsed = ref(false)
  const logEntries = ref<LogEntry[]>([])

  watch(logPanelWidth, (w) => {
    localStorage.setItem(LOG_PANEL_WIDTH_KEY, String(w))
  })

  function setLogPanelWidth(width: number) {
    logPanelWidth.value = Math.min(500, Math.max(200, width))
  }

  function addLog(entry: Omit<LogEntry, 'id' | 'timestamp'>) {
    logEntries.value.push({
      ...entry,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
    })
  }

  function clearLogs() {
    logEntries.value = []
  }

  return {
    logPanelWidth,
    logPanelCollapsed,
    logEntries,
    setLogPanelWidth,
    addLog,
    clearLogs,
  }
})
