<script setup lang="ts">
interface PreviewData {
  characters: string[]
  episodes: {
    number: number
    cells: Record<string, string>
  }[]
}

const props = defineProps<{
  data: PreviewData
}>()
</script>

<template>
  <div class="rounded-2xl border border-warm-border bg-white overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-sm">
        <!-- Header row: character names -->
        <thead>
          <tr class="bg-warm-bg">
            <th
              class="sticky left-0 z-10 bg-warm-bg px-3 py-2.5 text-left font-serif font-semibold text-text-dark border-b border-r border-warm-border whitespace-nowrap"
              style="min-width: 60px"
            >
              集数
            </th>
            <th
              v-for="name in props.data.characters"
              :key="name"
              class="px-3 py-2.5 text-center font-medium text-text-dark border-b border-r border-warm-border whitespace-nowrap"
              style="min-width: 140px"
            >
              {{ name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="ep in props.data.episodes"
            :key="ep.number"
            class="hover:bg-warm-bg/50 transition-colors"
          >
            <!-- Episode number (sticky) -->
            <td
              class="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-text-dark border-b border-r border-warm-border text-center whitespace-nowrap"
            >
              第{{ ep.number }}集
            </td>
            <!-- Character cells -->
            <td
              v-for="name in props.data.characters"
              :key="name"
              class="px-3 py-2 border-b border-r border-warm-border text-xs text-text align-top whitespace-pre-line"
              :class="ep.cells[name] ? 'bg-[#FFF9C4]/60' : 'bg-white'"
            >
              {{ ep.cells[name] || '' }}
            </td>
          </tr>
          <!-- Empty state -->
          <tr v-if="props.data.episodes.length === 0">
            <td
              :colspan="props.data.characters.length + 1"
              class="px-6 py-12 text-center text-text-light"
            >
              暂无集数数据
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <!-- Empty characters state -->
    <div
      v-if="props.data.characters.length === 0"
      class="px-6 py-12 text-center text-text-light"
    >
      暂无角色数据，请先完成视频分析
    </div>
  </div>
</template>
