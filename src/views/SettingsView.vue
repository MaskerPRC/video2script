<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useIpc } from '@/composables/useIpc'
import VButton from '@/components/common/VButton.vue'
import VInput from '@/components/common/VInput.vue'
import { PhEye, PhEyeSlash, PhPlugsConnected, PhCheckCircle, PhWarningCircle } from '@phosphor-icons/vue'

const settingsStore = useSettingsStore()
const ipc = useIpc()

// Local form state
const apiKey = ref('')
const baseUrl = ref('')
const modelName = ref('')
const compressionThreshold = ref<number>(200)
const ffmpegPreset = ref('ultrafast')
const enableDubbingHints = ref(false)

// UI state
const showApiKey = ref(false)
const testingConnection = ref(false)
const connectionStatus = ref<'idle' | 'success' | 'error'>('idle')
const connectionMessage = ref('')

// Cost stats
const totalInputTokens = ref(0)
const totalOutputTokens = ref(0)
const loadingStats = ref(true)

// Debounce timer
let debounceTimers: Record<string, ReturnType<typeof setTimeout>> = {}

function debouncedSave(key: string, value: string, delay = 500) {
  if (debounceTimers[key]) {
    clearTimeout(debounceTimers[key])
  }
  debounceTimers[key] = setTimeout(async () => {
    try {
      await settingsStore.setSetting(key, value)
    } catch (err: any) {
      console.error(`Failed to save ${key}:`, err.message)
    }
  }, delay)
}

// Watch local values and auto-save
watch(apiKey, (v) => debouncedSave('gemini_api_key', v))
watch(baseUrl, (v) => debouncedSave('gemini_base_url', v))
watch(modelName, (v) => debouncedSave('gemini_model', v))
watch(compressionThreshold, (v) => debouncedSave('compression_threshold_mb', String(v)))
watch(ffmpegPreset, (v) => debouncedSave('ffmpeg_preset', v))
watch(enableDubbingHints, (v) => debouncedSave('enable_dubbing_hints', String(v)))

async function testConnection() {
  testingConnection.value = true
  connectionStatus.value = 'idle'
  connectionMessage.value = ''

  try {
    // Simple test: try listing models via the Gemini API
    const url = `${baseUrl.value || 'https://generativelanguage.googleapis.com'}/v1beta/models?key=${apiKey.value}`
    const resp = await fetch(url)
    if (resp.ok) {
      connectionStatus.value = 'success'
      connectionMessage.value = '连接成功'
    } else {
      const body = await resp.text()
      connectionStatus.value = 'error'
      connectionMessage.value = `连接失败 (${resp.status}): ${body.substring(0, 100)}`
    }
  } catch (err: any) {
    connectionStatus.value = 'error'
    connectionMessage.value = `连接失败: ${err.message}`
  } finally {
    testingConnection.value = false
  }
}

async function loadCostStats() {
  loadingStats.value = true
  try {
    // Query total tokens from all episodes via settings:get-all approach
    // We'll use the raw ipc since there's no dedicated endpoint
    const episodes = await ipc.project.list()
    // We need to sum tokens from all episodes in all projects.
    // Use a simple approach: fetch all projects, get episodes for each.
    let inputTotal = 0
    let outputTotal = 0
    for (const project of episodes) {
      try {
        const projectData = await ipc.project.get(project.id)
        for (const ep of projectData.episodes || []) {
          inputTotal += ep.cost_input_tokens || 0
          outputTotal += ep.cost_output_tokens || 0
        }
      } catch { /* skip */ }
    }
    totalInputTokens.value = inputTotal
    totalOutputTokens.value = outputTotal
  } catch (err: any) {
    console.error('Failed to load cost stats:', err.message)
  } finally {
    loadingStats.value = false
  }
}

onMounted(async () => {
  await settingsStore.fetchSettings()

  // Populate local state from store
  apiKey.value = settingsStore.getSetting('gemini_api_key')
  baseUrl.value = settingsStore.getSetting('gemini_base_url')
  modelName.value = settingsStore.getSetting('gemini_model')
  compressionThreshold.value = Number(settingsStore.getSetting('compression_threshold_mb')) || 200
  ffmpegPreset.value = settingsStore.getSetting('ffmpeg_preset')
  enableDubbingHints.value = settingsStore.getSetting('enable_dubbing_hints') === 'true'

  loadCostStats()
})

// Gemini pricing (per 1M tokens)
const GEMINI_INPUT_PRICE = 0.075 // USD per 1M input tokens (Flash)
const GEMINI_OUTPUT_PRICE = 0.30 // USD per 1M output tokens (Flash)
const USD_TO_CNY = 7.2

function formatTokenCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`
  return String(count)
}

function estimatedCostUSD(): number {
  return (
    (totalInputTokens.value / 1_000_000) * GEMINI_INPUT_PRICE +
    (totalOutputTokens.value / 1_000_000) * GEMINI_OUTPUT_PRICE
  )
}

function estimatedCostCNY(): number {
  return estimatedCostUSD() * USD_TO_CNY
}
</script>

<template>
  <div class="min-h-full bg-warm-base">
    <div class="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <!-- Page header -->
      <div class="mb-2">
        <h1 class="text-2xl font-serif font-semibold text-text-dark">设置</h1>
        <p class="mt-1 text-sm text-text-light">管理 API 配置、压缩参数和功能开关</p>
      </div>

      <!-- Section 1: API 配置 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">API 配置</h2>

        <!-- API Key with show/hide -->
        <div class="flex flex-col gap-1">
          <label class="text-sm text-text-light">API Key</label>
          <div class="relative">
            <input
              v-model="apiKey"
              :type="showApiKey ? 'text' : 'password'"
              placeholder="输入 Gemini API Key"
              class="w-full px-3.5 py-2 pr-10 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
            />
            <button
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-light hover:text-text transition-colors"
              @click="showApiKey = !showApiKey"
            >
              <PhEye v-if="!showApiKey" :size="18" />
              <PhEyeSlash v-else :size="18" />
            </button>
          </div>
        </div>

        <VInput
          v-model="baseUrl"
          label="Base URL"
          placeholder="https://generativelanguage.googleapis.com"
        />

        <VInput
          v-model="modelName"
          label="模型名称"
          placeholder="gemini-2.0-flash"
        />

        <!-- Test connection -->
        <div class="flex items-center gap-3">
          <VButton
            variant="secondary"
            size="sm"
            :loading="testingConnection"
            :disabled="!apiKey"
            @click="testConnection"
          >
            <PhPlugsConnected :size="16" />
            测试连接
          </VButton>

          <div
            v-if="connectionStatus === 'success'"
            class="flex items-center gap-1.5 text-sm text-emerald-600"
          >
            <PhCheckCircle :size="16" weight="fill" />
            {{ connectionMessage }}
          </div>
          <div
            v-if="connectionStatus === 'error'"
            class="flex items-center gap-1.5 text-sm text-rose-500"
          >
            <PhWarningCircle :size="16" weight="fill" />
            {{ connectionMessage }}
          </div>
        </div>
      </div>

      <!-- Section 2: 视频压缩 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">视频压缩</h2>

        <VInput
          v-model="compressionThreshold"
          label="压缩阈值 (MB)"
          type="number"
          placeholder="200"
        />

        <div class="flex flex-col gap-1">
          <label class="text-sm text-text-light">FFmpeg 预设</label>
          <select
            v-model="ffmpegPreset"
            class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand appearance-none cursor-pointer"
          >
            <option value="ultrafast">ultrafast (最快，文件较大)</option>
            <option value="fast">fast (较快，平衡)</option>
            <option value="medium">medium (中速，文件较小)</option>
          </select>
        </div>
      </div>

      <!-- Section 3: 功能开关 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">功能开关</h2>

        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-text">配音提示</p>
            <p class="text-xs text-text-light mt-0.5">在分析结果中生成配音提示信息</p>
          </div>
          <!-- Toggle switch -->
          <button
            type="button"
            class="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand/30"
            :class="enableDubbingHints ? 'bg-brand' : 'bg-warm-border'"
            role="switch"
            :aria-checked="enableDubbingHints"
            @click="enableDubbingHints = !enableDubbingHints"
          >
            <span
              class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
              :class="enableDubbingHints ? 'translate-x-5' : 'translate-x-0'"
            />
          </button>
        </div>
      </div>

      <!-- Section 4: 成本统计 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">成本统计</h2>

        <div v-if="loadingStats" class="text-sm text-text-light py-4">
          加载统计数据...
        </div>

        <div v-else class="space-y-4">
          <!-- Token usage -->
          <div class="grid grid-cols-2 gap-4">
            <div class="rounded-2xl bg-warm-bg p-4">
              <p class="text-xs text-text-light">输入 Tokens</p>
              <p class="text-xl font-semibold text-text-dark mt-1">
                {{ formatTokenCount(totalInputTokens) }}
              </p>
            </div>
            <div class="rounded-2xl bg-warm-bg p-4">
              <p class="text-xs text-text-light">输出 Tokens</p>
              <p class="text-xl font-semibold text-text-dark mt-1">
                {{ formatTokenCount(totalOutputTokens) }}
              </p>
            </div>
          </div>

          <!-- Cost estimate -->
          <div class="rounded-2xl border border-warm-border p-4 space-y-2">
            <div class="flex justify-between text-sm">
              <span class="text-text-light">Gemini API 成本 (估算)</span>
              <span class="font-medium text-text-dark">
                ${{ estimatedCostUSD().toFixed(4) }}
                <span class="text-text-light ml-1">(约 {{ estimatedCostCNY().toFixed(2) }} 元)</span>
              </span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-text-light">人工成本基准 (1.5元/分钟)</span>
              <span class="font-medium text-text-light">
                以总 token 数估算，AI 方案节省可观成本
              </span>
            </div>
          </div>

          <!-- Pricing note -->
          <p class="text-xs text-text-light">
            * 基于 Gemini 2.0 Flash 定价: 输入 $0.075/1M tokens, 输出 $0.30/1M tokens
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
