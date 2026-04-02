<script setup lang="ts">
import VBadge from '@/components/common/VBadge.vue'
import type { EpisodeStatus } from '@/types'

interface Props {
  status: EpisodeStatus
}

const props = defineProps<Props>()

const statusMap: Record<EpisodeStatus, { variant: InstanceType<typeof VBadge>['$props']['variant']; label: string }> = {
  pending: { variant: 'pending', label: '待处理' },
  compressing: { variant: 'processing', label: '压缩中' },
  uploading: { variant: 'processing', label: '上传中' },
  analyzing: { variant: 'processing', label: '分析中' },
  done: { variant: 'done', label: '已完成' },
  error: { variant: 'error', label: '错误' },
}
</script>

<template>
  <VBadge :variant="statusMap[props.status].variant">
    {{ statusMap[props.status].label }}
  </VBadge>
</template>
