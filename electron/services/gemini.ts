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
    throw new Error('Gemini API key not configured. Please set it in Settings.')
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

  // Poll until the file is active
  while (file.state === FileState.PROCESSING) {
    await new Promise((resolve) => setTimeout(resolve, 5000))
    file = await fileManager.getFile(file.name)
    onStatus(`文件处理中，状态: ${file.state}...`)
  }

  if (file.state === FileState.FAILED) {
    throw new Error('Gemini file processing failed')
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
