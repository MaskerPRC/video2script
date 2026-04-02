import { ref, onUnmounted } from 'vue'

export interface UseResizableOptions {
  minWidth?: number
  maxWidth?: number
  initialWidth?: number
  onResize?: (width: number) => void
}

export function useResizable(options: UseResizableOptions = {}) {
  const {
    minWidth = 200,
    maxWidth = 500,
    initialWidth = 320,
    onResize,
  } = options

  const width = ref(initialWidth)
  const isDragging = ref(false)

  let startX = 0
  let startWidth = 0

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging.value) return
    // Dragging the left edge of a right-side panel: moving left increases width
    const delta = startX - e.clientX
    const newWidth = Math.min(maxWidth, Math.max(minWidth, startWidth + delta))
    width.value = newWidth
    onResize?.(newWidth)
  }

  function handleMouseUp() {
    isDragging.value = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    document.removeEventListener('mousemove', handleMouseMove)
    document.removeEventListener('mouseup', handleMouseUp)
  }

  function handleMouseDown(e: MouseEvent) {
    e.preventDefault()
    isDragging.value = true
    startX = e.clientX
    startWidth = width.value
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  onUnmounted(() => {
    document.removeEventListener('mousemove', handleMouseMove)
    document.removeEventListener('mouseup', handleMouseUp)
  })

  return {
    width,
    isDragging,
    handleMouseDown,
  }
}
