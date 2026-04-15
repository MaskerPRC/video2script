<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useIpc } from '@/composables/useIpc'
import VButton from '@/components/common/VButton.vue'
import VInput from '@/components/common/VInput.vue'
import { PhEye, PhEyeSlash, PhPlugsConnected, PhCheckCircle, PhWarningCircle } from '@phosphor-icons/vue'

const settingsStore = useSettingsStore()
const ipc = useIpc()

// === API 配置 ===
const apiKey = ref('')
const baseUrl = ref('')
const modelName = ref('')

// === 视频压缩 ===
const compressionThreshold = ref<number>(200)
const compressCrf = ref<number>(28)
const compressMaxResolution = ref<number>(720)
const ffmpegPreset = ref('ultrafast')

// === 自动切割 ===
const enableAutoSplit = ref(true)
const splitDurationMin = ref<number>(10) // UI 用分钟，存储用秒

// === 功能开关 ===
const enableDubbingHints = ref(false)

// === UI 状态 ===
const showApiKey = ref(false)
const testingConnection = ref(false)
const connectionStatus = ref<'idle' | 'success' | 'error'>('idle')
const connectionMessage = ref('')

// === 成本统计 ===
const totalInputTokens = ref(0)
const totalOutputTokens = ref(0)
const loadingStats = ref(true)

// Debounce
let debounceTimers: Record<string, ReturnType<typeof setTimeout>> = {}

function debouncedSave(key: string, value: string, delay = 500) {
  if (debounceTimers[key]) clearTimeout(debounceTimers[key])
  debounceTimers[key] = setTimeout(async () => {
    try { await settingsStore.setSetting(key, value) }
    catch (err: any) { console.error(`Failed to save ${key}:`, err.message) }
  }, delay)
}

// Auto-save watchers
watch(apiKey, (v) => debouncedSave('gemini_api_key', v))
watch(baseUrl, (v) => debouncedSave('gemini_base_url', v))
watch(modelName, (v) => debouncedSave('gemini_model', v))
watch(compressionThreshold, (v) => debouncedSave('compression_threshold_mb', String(v)))
watch(compressCrf, (v) => debouncedSave('compress_crf', String(v)))
watch(compressMaxResolution, (v) => debouncedSave('compress_max_resolution', String(v)))
watch(ffmpegPreset, (v) => debouncedSave('ffmpeg_preset', v))
watch(enableAutoSplit, (v) => debouncedSave('enable_auto_split', String(v)))
watch(splitDurationMin, (v) => debouncedSave('split_duration_sec', String(v * 60)))
watch(enableDubbingHints, (v) => debouncedSave('enable_dubbing_hints', String(v)))

async function testConnection() {
  testingConnection.value = true
  connectionStatus.value = 'idle'
  connectionMessage.value = ''
  try {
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
    const projects = await ipc.project.list()
    let inputTotal = 0
    let outputTotal = 0
    for (const project of projects) {
      try {
        const data = await ipc.project.get(project.id)
        for (const ep of (data as any).episodes || []) {
          inputTotal += ep.cost_input_tokens || 0
          outputTotal += ep.cost_output_tokens || 0
        }
      } catch { /* skip */ }
    }
    totalInputTokens.value = inputTotal
    totalOutputTokens.value = outputTotal
  } catch { /* skip */ }
  finally { loadingStats.value = false }
}

onMounted(async () => {
  await settingsStore.fetchSettings()
  apiKey.value = settingsStore.getSetting('gemini_api_key')
  baseUrl.value = settingsStore.getSetting('gemini_base_url')
  modelName.value = settingsStore.getSetting('gemini_model')
  compressionThreshold.value = Number(settingsStore.getSetting('compression_threshold_mb')) || 200
  compressCrf.value = Number(settingsStore.getSetting('compress_crf')) || 28
  compressMaxResolution.value = Number(settingsStore.getSetting('compress_max_resolution')) || 720
  ffmpegPreset.value = settingsStore.getSetting('ffmpeg_preset')
  enableAutoSplit.value = settingsStore.getSetting('enable_auto_split') !== 'false'
  splitDurationMin.value = Math.round((Number(settingsStore.getSetting('split_duration_sec')) || 600) / 60)
  enableDubbingHints.value = settingsStore.getSetting('enable_dubbing_hints') === 'true'
  loadCostStats()
})

// Gemini pricing
const GEMINI_INPUT_PRICE = 0.075
const GEMINI_OUTPUT_PRICE = 0.30
const USD_TO_CNY = 7.2

function formatTokenCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`
  return String(count)
}

function estimatedCostUSD(): number {
  return (totalInputTokens.value / 1_000_000) * GEMINI_INPUT_PRICE +
    (totalOutputTokens.value / 1_000_000) * GEMINI_OUTPUT_PRICE
}

function estimatedCostCNY(): number {
  return estimatedCostUSD() * USD_TO_CNY
}
</script>

<template>
  <div class="min-h-full bg-warm-base">
    <div class="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <div class="mb-2">
        <h1 class="text-2xl font-serif font-semibold text-text-dark">设置</h1>
        <p class="mt-1 text-sm text-text-light">管理 API 配置、视频处理参数和功能开关</p>
      </div>

      <!-- Section 1: API 配置 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">API 配置</h2>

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

        <VInput v-model="baseUrl" label="Base URL" placeholder="https://generativelanguage.googleapis.com" />
        <VInput v-model="modelName" label="模型名称" placeholder="gemini-2.0-flash" />

        <div class="flex items-center gap-3">
          <VButton variant="secondary" size="sm" :loading="testingConnection" :disabled="!apiKey" @click="testConnection">
            <PhPlugsConnected :size="16" />
            测试连接
          </VButton>
          <div v-if="connectionStatus === 'success'" class="flex items-center gap-1.5 text-sm text-emerald-600">
            <PhCheckCircle :size="16" weight="fill" />
            {{ connectionMessage }}
          </div>
          <div v-if="connectionStatus === 'error'" class="flex items-center gap-1.5 text-sm text-rose-500">
            <PhWarningCircle :size="16" weight="fill" />
            {{ connectionMessage }}
          </div>
        </div>
      </div>

      <!-- Section 2: 视频质量压缩 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <div>
          <h2 class="text-lg font-serif font-semibold text-text-dark">视频质量压缩</h2>
          <p class="text-xs text-text-light mt-1">降低分辨率和码率以减少多模态模型的 tokens 消耗，不影响画本识别效果</p>
        </div>

        <VInput v-model="compressionThreshold" label="压缩阈值 (MB)" type="number" placeholder="200" />
        <p class="text-xs text-text-light -mt-3">超过此大小的视频会自动进行质量压缩</p>

        <div class="grid grid-cols-2 gap-4">
          <VInput v-model="compressCrf" label="CRF 质量参数" type="number" placeholder="28" />
          <VInput v-model="compressMaxResolution" label="最大分辨率短边 (px)" type="number" placeholder="720" />
        </div>
        <p class="text-xs text-text-light -mt-3">CRF 越大文件越小质量越低（推荐 23~32）；分辨率建议 480~720，画本识别不需要高清</p>

        <div class="flex flex-col gap-1">
          <label class="text-sm text-text-light">FFmpeg 编码预设</label>
          <select
            v-model="ffmpegPreset"
            class="w-full px-3.5 py-2 rounded-xl border border-warm-border text-sm text-text bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand appearance-none cursor-pointer"
          >
            <option value="ultrafast">ultrafast（最快，文件较大）</option>
            <option value="fast">fast（较快，平衡）</option>
            <option value="medium">medium（中速，文件较小）</option>
          </select>
        </div>
      </div>

      <!-- Section 3: 自动切割 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <div>
          <h2 class="text-lg font-serif font-semibold text-text-dark">视频自动切割</h2>
          <p class="text-xs text-text-light mt-1">长视频会导致模型识别不准确，自动切割成短片段分别分析，再用 AI 合并结果</p>
        </div>

        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-text">启用自动切割</p>
            <p class="text-xs text-text-light mt-0.5">关闭后将整段视频直接发送给模型分析</p>
          </div>
          <button
            type="button"
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand/30"
            :class="enableAutoSplit ? 'bg-brand' : 'bg-warm-border'"
            role="switch"
            :aria-checked="enableAutoSplit"
            @click="enableAutoSplit = !enableAutoSplit"
          >
            <span
              class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
              :class="enableAutoSplit ? 'translate-x-5' : 'translate-x-0'"
            />
          </button>
        </div>

        <div v-if="enableAutoSplit" class="space-y-2">
          <VInput v-model="splitDurationMin" label="每段目标时长（分钟）" type="number" placeholder="10" />
          <p class="text-xs text-text-light">建议 8~15 分钟。切割后各片段分别分析，结果由 AI 自动合并（会额外消耗少量 tokens）</p>
        </div>
      </div>

      <!-- Section 4: 功能开关 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">功能开关</h2>

        <div class="flex items-center justify-between">
          <div>
            <p class="text-sm font-medium text-text">配音提示</p>
            <p class="text-xs text-text-light mt-0.5">在分析结果中生成配音提示信息（情绪、语气等）</p>
          </div>
          <button
            type="button"
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand/30"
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

      <!-- Section 5: 成本统计 -->
      <div class="bg-white rounded-3xl shadow-subtle p-6 space-y-5">
        <h2 class="text-lg font-serif font-semibold text-text-dark">成本统计</h2>

        <div v-if="loadingStats" class="text-sm text-text-light py-4">加载统计数据...</div>

        <div v-else class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="rounded-2xl bg-warm-bg p-4">
              <p class="text-xs text-text-light">输入 Tokens</p>
              <p class="text-xl font-semibold text-text-dark mt-1">{{ formatTokenCount(totalInputTokens) }}</p>
            </div>
            <div class="rounded-2xl bg-warm-bg p-4">
              <p class="text-xs text-text-light">输出 Tokens</p>
              <p class="text-xl font-semibold text-text-dark mt-1">{{ formatTokenCount(totalOutputTokens) }}</p>
            </div>
          </div>

          <div class="rounded-2xl border border-warm-border p-4 space-y-2">
            <div class="flex justify-between text-sm">
              <span class="text-text-light">Gemini API 成本（估算）</span>
              <span class="font-medium text-text-dark">
                ${{ estimatedCostUSD().toFixed(4) }}
                <span class="text-text-light ml-1">（约 {{ estimatedCostCNY().toFixed(2) }} 元）</span>
              </span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-text-light">人工成本基准（1.5元/分钟）</span>
              <span class="font-medium text-text-light">以总 token 数估算，AI 方案节省可观成本</span>
            </div>
          </div>

          <p class="text-xs text-text-light">* 基于 Gemini 2.0 Flash 定价：输入 $0.075/1M tokens，输出 $0.30/1M tokens</p>
        </div>
      </div>
    </div>
  </div>
</template>
