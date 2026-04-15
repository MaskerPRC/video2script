import { GoogleGenerativeAI } from '@google/generative-ai'
import { GoogleAIFileManager, FileState } from '@google/generative-ai/server'
import type Database from 'better-sqlite3'

export interface GeminiConfig {
  apiKey: string
  baseUrl: string
  model: string
}

export function getGeminiConfig(db: Database.Database): GeminiConfig {
  const getSetting = (key: string): string | undefined => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
    return row?.value ?? undefined
  }

  const apiKey = getSetting('gemini_api_key')
  if (!apiKey) {
    throw new Error('Gemini API key 未配置，请在设置页面中填写。')
  }

  const baseUrl = getSetting('gemini_base_url') || 'https://generativelanguage.googleapis.com'
  const model = getSetting('gemini_model') || 'gemini-2.0-flash'

  return { apiKey, baseUrl, model }
}

export async function uploadVideoToGemini(
  filePath: string,
  config: GeminiConfig,
  onStatus: (msg: string) => void,
): Promise<string> {
  const fileManager = new GoogleAIFileManager(config.apiKey)

  onStatus('正在上传视频文件到 Gemini...')

  const uploadResult = await fileManager.uploadFile(filePath, {
    mimeType: 'video/mp4',
  })

  let file = uploadResult.file
  onStatus(`文件已上传，状态: ${file.state}，等待处理...`)

  while (file.state === FileState.PROCESSING) {
    await new Promise((resolve) => setTimeout(resolve, 5000))
    file = await fileManager.getFile(file.name)
    onStatus(`文件处理中，状态: ${file.state}...`)
  }

  if (file.state === FileState.FAILED) {
    throw new Error('Gemini 文件处理失败')
  }

  onStatus('文件处理完成，准备分析...')
  return file.uri
}

export async function analyzeVideo(
  fileUri: string,
  config: GeminiConfig,
  prompt: string,
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const genAI = new GoogleGenerativeAI(config.apiKey)

  const model = genAI.getGenerativeModel(
    { model: config.model },
    { baseUrl: config.baseUrl },
  )

  const result = await model.generateContent([
    {
      fileData: {
        mimeType: 'video/mp4',
        fileUri,
      },
    },
    { text: prompt },
  ])

  const response = result.response
  const text = response.text()
  const usageMetadata = response.usageMetadata
  const inputTokens = usageMetadata?.promptTokenCount ?? 0
  const outputTokens = usageMetadata?.candidatesTokenCount ?? 0

  return { text, inputTokens, outputTokens }
}

/**
 * 使用 LLM 合并多个视频片段的分析结果
 *
 * 每个片段分析时使用的是片段内部的相对时间，需要加上 timeOffset 转换为全局时间。
 * 同一个角色可能在不同片段中出现，需要统一去重。
 * 片段交界处可能存在重叠或截断的对话，需要 LLM 智能合并。
 */
export async function mergeSegmentResults(
  segmentResults: {
    index: number
    timeOffset: number  // 该片段在原视频中的起始秒数
    duration: number
    rawText: string
  }[],
  config: GeminiConfig,
  onStatus?: (msg: string) => void,
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const genAI = new GoogleGenerativeAI(config.apiKey)
  const model = genAI.getGenerativeModel(
    { model: config.model },
    { baseUrl: config.baseUrl },
  )

  // 构建合并提示词
  const mergePrompt = buildMergePrompt(segmentResults)

  onStatus?.('正在用 AI 合并多段分析结果...')

  const result = await model.generateContent([{ text: mergePrompt }])

  const response = result.response
  const text = response.text()
  const usageMetadata = response.usageMetadata
  const inputTokens = usageMetadata?.promptTokenCount ?? 0
  const outputTokens = usageMetadata?.candidatesTokenCount ?? 0

  return { text, inputTokens, outputTokens }
}

function buildMergePrompt(
  segmentResults: {
    index: number
    timeOffset: number
    duration: number
    rawText: string
  }[],
): string {
  const segmentDescriptions = segmentResults.map((seg) => {
    return `### 片段 ${seg.index + 1}（原视频 ${formatSec(seg.timeOffset)} ~ ${formatSec(seg.timeOffset + seg.duration)}）

以下是该片段的 AI 分析结果（注意：其中的时间是片段内的相对时间，需要加上 ${seg.timeOffset} 秒偏移量来得到原视频的绝对时间）：

${seg.rawText}`
  }).join('\n\n')

  return `你是一个专业的配音画本合并助手。

## 任务背景

一段长视频被切割成了 ${segmentResults.length} 个片段，每个片段已经分别被 AI 分析，提取了角色、时间段和台词信息。
现在需要你将这些片段的分析结果合并成一个完整的、统一的分析结果。

## 合并规则

1. **时间校准**：每个片段分析结果中的 start_time 和 end_time 是**片段内的相对时间**，你需要加上该片段的时间偏移量，转换为原视频的绝对时间。
2. **角色去重**：同一角色可能在多个片段中出现，合并后 characters 数组中每个角色只出现一次。注意判断不同片段中名称略有差异的角色是否实为同一人（如"林香玉"和"香玉姐"、"叶长贵"和"长贵"）。
3. **片段边界处理**：切割点附近可能存在被截断的对话，请智能判断：
   - 如果前一片段末尾和后一片段开头有同一角色的连续对话，合并为一条
   - 如果有明显重复的片段，去除重复
4. **segments 按绝对时间的 start_time 升序排列**
5. **保持所有字段完整**：dialogue、type、dubbing_hint 等字段正常保留

## 各片段分析结果

${segmentDescriptions}

## 输出格式

请输出合并后的完整 JSON，格式与各片段相同：

\`\`\`json
{
  "characters": [
    { "name": "角色名", "alias": "别名（如有）" }
  ],
  "segments": [
    {
      "character": "角色名",
      "start_time": 0.0,
      "end_time": 0.0,
      "dialogue": "台词",
      "type": "dialogue",
      "dubbing_hint": ""
    }
  ]
}
\`\`\`

只输出 JSON，不要包含任何其他说明文字。`
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.round((sec % 60) * 10) / 10
  return m > 0 ? `${m}分${s}秒` : `${s}秒`
}
