import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useIpc } from '@/composables/useIpc'
import type { Project, Episode } from '@/types'

export const useProjectStore = defineStore('project', () => {
  const projects = ref<Project[]>([])
  const currentProject = ref<(Project & { episodes: Episode[] }) | null>(null)
  const loading = ref(false)

  async function fetchProjects() {
    loading.value = true
    try {
      const ipc = useIpc()
      projects.value = await ipc.project.list()
    } catch (err: any) {
      console.error('Failed to fetch projects:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function createProject(data: { name: string; description?: string; total_episodes?: number }) {
    loading.value = true
    try {
      const ipc = useIpc()
      const project = await ipc.project.create(data)
      projects.value.push(project)
      return project
    } catch (err: any) {
      console.error('Failed to create project:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteProject(id: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      await ipc.project.delete(id)
      projects.value = projects.value.filter((p) => p.id !== id)
      if (currentProject.value?.id === id) {
        currentProject.value = null
      }
    } catch (err: any) {
      console.error('Failed to delete project:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function fetchProject(id: number) {
    loading.value = true
    try {
      const ipc = useIpc()
      currentProject.value = await ipc.project.get(id)
      return currentProject.value
    } catch (err: any) {
      console.error('Failed to fetch project:', err.message)
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    projects,
    currentProject,
    loading,
    fetchProjects,
    createProject,
    deleteProject,
    fetchProject,
  }
})
