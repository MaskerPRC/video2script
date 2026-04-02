import type { IpcResult } from '@/types'
import type { ElectronAPI } from '@/types/electron'

function unwrap<T>(result: IpcResult<T>): T {
  if (result.success) return result.data
  throw new Error(result.error)
}

type UnwrapApi<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<IpcResult<infer R>>
    ? (...args: A) => Promise<R>
    : T[K] extends Record<string, unknown>
      ? UnwrapApi<T[K]>
      : T[K]
}

function wrapNamespace<T extends Record<string, any>>(ns: T): UnwrapApi<T> {
  const wrapped = {} as any
  for (const key of Object.keys(ns)) {
    const val = ns[key]
    if (typeof val === 'function') {
      wrapped[key] = async (...args: any[]) => {
        const result = await val(...args)
        if (result && typeof result === 'object' && 'success' in result) {
          return unwrap(result)
        }
        return result
      }
    } else if (typeof val === 'object' && val !== null) {
      wrapped[key] = wrapNamespace(val)
    } else {
      wrapped[key] = val
    }
  }
  return wrapped
}

export function useIpc() {
  const api = window.electronAPI
  if (!api) {
    throw new Error('electronAPI is not available. Are you running in Electron?')
  }

  return wrapNamespace(api) as UnwrapApi<ElectronAPI>
}
