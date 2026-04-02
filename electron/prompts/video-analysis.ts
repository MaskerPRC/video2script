export function buildAnalysisPrompt(scriptText?: string, enableHints?: boolean): string {
  let prompt = `你是一个专业的影视配音台本分析助手。请仔细观看提供的视频，完成以下任务：

## 分析要求

1. **角色识别**：识别视频中所有说话或发出声音的角色，包括画外音角色。
2. **时间标注**：精确标注每段声音事件的开始时间和结束时间，精确到小数点后一位秒数。
3. **声音事件分类**：识别所有可配音的声音事件，包括但不限于：
   - dialogue（台词对话）
   - scream（惨叫、尖叫）
   - gasp（喘息、倒吸气）
   - os（画外音、旁白、内心独白）
   - monologue（独白）
   - struggle（挣扎声）
   - sfx（需要配音的音效，如打斗声、撞击声等）
4. **未知角色处理**：只闻其声不见其人的角色，根据音色标记为"未知男声"或"未知女声"。如果有多个未知角色，请标记为"未知男声1"、"未知男声2"等。
5. **台词转录**：准确转录每段对话的台词内容。

## 输出格式

请严格按照以下 JSON 格式输出，不要包含任何其他文字说明：

\`\`\`json
{
  "characters": [
    { "name": "角色名", "alias": "别名（如有）" }
  ],
  "segments": [
    {
      "character": "角色名",
      "start_time": 22.7,
      "end_time": 35.2,
      "dialogue": "台词内容",
      "type": "dialogue",
      "dubbing_hint": "配音提示"
    }
  ]
}
\`\`\`

## 重要规则

- characters 数组中列出视频中所有出现的角色
- segments 数组中每个元素代表一段连续的声音事件
- type 字段只能是以下值之一：dialogue、scream、gasp、os、monologue、struggle、sfx
- start_time 和 end_time 为秒数，精确到小数点后一位
- 必须输出严格合法的 JSON，不要添加注释或额外文字
- segments 按 start_time 升序排列`

  if (scriptText && scriptText.trim()) {
    prompt += `

## 参考剧本

以下是该集的剧本文本，请用于辅助角色识别和台词校正。当视频中听到的台词与剧本有出入时，以视频中实际听到的为准，但可以参考剧本来：
- 确认角色名称
- 校正不清晰的台词
- 补充可能遗漏的角色别名

剧本内容：
---
${scriptText.trim()}
---`
  }

  if (enableHints === false) {
    prompt += `

## 配音提示

dubbing_hint 字段请留空（设为空字符串 ""）。`
  } else {
    prompt += `

## 配音提示

dubbing_hint 字段请填写配音演员在录制该段时需要注意的要点，例如：
- 情绪状态（愤怒、悲伤、惊恐等）
- 语速语调（急促、低沉、颤抖等）
- 特殊演绎要求（带哭腔、咬牙切齿、虚弱无力等）`
  }

  return prompt
}
