import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {MockAPI} from './mockApi'
import {MOCK_TASKS} from './mockData'
import {ValidationError} from './types'
import type {ListableTask} from './types'

function cloneMockTasks(): ListableTask[] {
  return JSON.parse(JSON.stringify(MOCK_TASKS)) as ListableTask[]
}

describe('MockAPI.updateTasksBatch', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('updates all selected tasks and returns updated entities', async () => {
    const api = new MockAPI(cloneMockTasks())
    vi.spyOn(Math, 'random').mockReturnValue(0.5)

    const updatePromise = api.updateTasksBatch(['task-1', 'task-2'], {status: 'Completed'})
    await vi.runAllTimersAsync()
    const updatedTasks = await updatePromise

    expect(updatedTasks).toHaveLength(2)
    expect(updatedTasks.every(task => task.status === 'Completed')).toBe(true)
    expect(api.getTask('task-1')?.status).toBe('Completed')
    expect(api.getTask('task-2')?.status).toBe('Completed')
  })

  it('fails batch updates atomically when at least one task id is invalid', async () => {
    const api = new MockAPI(cloneMockTasks())
    const previousTaskOneStatus = api.getTask('task-1')?.status
    vi.spyOn(Math, 'random').mockReturnValue(0.5)

    const updatePromise = api.updateTasksBatch(['task-1', 'missing-task'], {status: 'Canceled'})
    const rejectionAssertion = expect(updatePromise).rejects.toBeInstanceOf(ValidationError)
    await vi.runAllTimersAsync()

    await rejectionAssertion
    expect(api.getTask('task-1')?.status).toBe(previousTaskOneStatus)
  })

  it('returns network failure errors without persisting partial state', async () => {
    const api = new MockAPI(cloneMockTasks())
    const previousTaskThreeStatus = api.getTask('task-3')?.status
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0.05)

    const updatePromise = api.updateTasksBatch(['task-3'], {status: 'InProgress'})
    const rejectionAssertion = expect(updatePromise).rejects.toBeInstanceOf(ValidationError)
    await vi.runAllTimersAsync()

    await rejectionAssertion
    expect(api.getTask('task-3')?.status).toBe(previousTaskThreeStatus)
  })
})
