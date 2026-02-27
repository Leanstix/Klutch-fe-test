<script lang="ts">
  import {onMount} from 'svelte'
  import type {ListableTask, TaskStatus, TaskTableColumnConfig} from './types'
  import {ValidationError} from './types'
  import {MOCK_TASKS} from './mockData'
  import {initializeMockAPI, getMockAPI} from './mockApi'
  import TaskTableRow from './components/TaskTableRow.svelte'

  let tasks: ListableTask[] = []
  let selectedTaskIds = new Set<string>()
  let lastInteractedRowIndex: number | null = null
  let bulkStatus: TaskStatus = 'Open'
  let isBatchUpdating = false
  let batchError = ''
  let batchSuccess = ''
  const isSelectColumnVisible = true

  const statusOptions: TaskStatus[] = ['Open', 'InProgress', 'InReview', 'Completed', 'Canceled']

  const columnConfig: TaskTableColumnConfig = {
    showCheckbox: true,
    showStatus: true,
    showNumber: true,
    showTitle: true,
    showProjectName: true,
    showDueDate: true,
    showCoordinator: true,
    showAssignedTo: true,
    showUpdates: true,
    showTags: true,
    showWorkOrder: true,
    showArea: true,
  }

  onMount(() => {
    initializeMockAPI(MOCK_TASKS)
    const api = getMockAPI()
    tasks = api.getAllTasks()
  })

  function handleTaskSelected(event: CustomEvent<ListableTask>): void {
    console.log('Task selected:', event.detail)
  }

  function handleTaskUpdated(event: CustomEvent<ListableTask>): void {
    const updatedTask = event.detail
    batchError = ''
    batchSuccess = ''
    tasks = tasks.map(t => t.id === updatedTask.id ? updatedTask : t)
  }

  function handleCheckboxChange(event: CustomEvent<{
    taskId: string
    selected: boolean
    shiftKey: boolean
    rowIndex: number
  }>): void {
    const {taskId, selected, shiftKey, rowIndex} = event.detail
    const nextSelection = new Set(selectedTaskIds)

    if (shiftKey && lastInteractedRowIndex !== null) {
      const rangeStart = Math.min(lastInteractedRowIndex, rowIndex)
      const rangeEnd = Math.max(lastInteractedRowIndex, rowIndex)
      const taskIdsInRange = tasks.slice(rangeStart, rangeEnd + 1).map(task => task.id)

      taskIdsInRange.forEach(id => {
        if (selected) {
          nextSelection.add(id)
        } else {
          nextSelection.delete(id)
        }
      })
    } else {
      if (selected) {
        nextSelection.add(taskId)
      } else {
        nextSelection.delete(taskId)
      }
    }

    selectedTaskIds = nextSelection
    lastInteractedRowIndex = rowIndex
    batchError = ''
    batchSuccess = ''
  }

  function selectAll(): void {
    selectedTaskIds = new Set(tasks.map(t => t.id))
    lastInteractedRowIndex = tasks.length ? tasks.length - 1 : null
    batchError = ''
    batchSuccess = ''
  }

  function clearSelection(): void {
    selectedTaskIds = new Set()
    lastInteractedRowIndex = null
    batchError = ''
    batchSuccess = ''
  }

  function handleHeaderCheckboxChange(event: Event): void {
    const target = event.currentTarget as HTMLInputElement
    if (target.checked) {
      selectAll()
    } else {
      clearSelection()
    }
  }

  async function applyBulkStatusUpdate(): Promise<void> {
    if (isBatchUpdating || selectedTaskIds.size === 0) return

    const selectedIdsInDisplayOrder = tasks
      .filter(task => selectedTaskIds.has(task.id))
      .map(task => task.id)

    const previousTasks = tasks
    const optimisticUpdatedAt = Date.now()
    tasks = tasks.map(task => (
      selectedTaskIds.has(task.id)
        ? {...task, status: bulkStatus, updatedAt: optimisticUpdatedAt}
        : task
    ))

    isBatchUpdating = true
    batchError = ''
    batchSuccess = ''

    try {
      const api = getMockAPI()
      const updatedTasks = await api.updateTasksBatch(selectedIdsInDisplayOrder, {status: bulkStatus})
      const updatedTaskById = new Map(updatedTasks.map(task => [task.id, task]))
      tasks = tasks.map(task => updatedTaskById.get(task.id) ?? task)
      batchSuccess = `Updated ${updatedTasks.length} task${updatedTasks.length === 1 ? '' : 's'} to ${bulkStatus}.`
    } catch (error: unknown) {
      tasks = previousTasks
      if (error instanceof ValidationError) {
        batchError = error.messages.join(', ')
      } else if (error instanceof Error) {
        batchError = error.message
      } else {
        batchError = 'Unable to update selected tasks'
      }
    } finally {
      isBatchUpdating = false
    }
  }

</script>

<div class="p-4">
  <div class="flex items-center justify-between gap-4" style="margin-bottom: 1rem;">
    <h1 style="font-size: 1.5rem; font-weight: 600; margin: 0;">
      Task Management Table
    </h1>
    <div class="flex gap-2">
      <button on:click={selectAll}>Select All</button>
      <button on:click={clearSelection}>Clear Selection</button>
    </div>
  </div>

  {#if selectedTaskIds.size > 0}
    <div class="p-4 bg-white border rounded-lg" style="margin-bottom: 1rem;">
      <div class="flex items-center justify-between gap-4" style="flex-wrap: wrap;">
        <div>
          <strong>{selectedTaskIds.size}</strong> task{selectedTaskIds.size === 1 ? '' : 's'} selected
        </div>
        <div class="flex items-center gap-2">
          <label for="bulk-status-select">Change Status</label>
          <select
            id="bulk-status-select"
            bind:value={bulkStatus}
            disabled={isBatchUpdating}
          >
            {#each statusOptions as statusOption}
              <option value={statusOption}>{statusOption}</option>
            {/each}
          </select>
          <button
            type="button"
            on:click={applyBulkStatusUpdate}
            disabled={isBatchUpdating}
          >
            {isBatchUpdating ? 'Applying...' : 'Apply'}
          </button>
          <button
            type="button"
            on:click={clearSelection}
            disabled={isBatchUpdating}
          >
            Cancel
          </button>
        </div>
      </div>
      {#if batchError}
        <p style="margin: 0.5rem 0 0; color: #dc2626;">{batchError}</p>
      {/if}
      {#if batchSuccess}
        <p style="margin: 0.5rem 0 0; color: #16a34a;">{batchSuccess}</p>
      {/if}
    </div>
  {/if}

  <div class="rounded-lg shadow" style="overflow-x: auto;">
    <table>
      <thead>
        <tr>
          {#if columnConfig.showCheckbox}
            <th style="width: 50px; text-align: center;">
              <input
                type="checkbox"
                checked={selectedTaskIds.size === tasks.length && tasks.length > 0}
                indeterminate={selectedTaskIds.size > 0 && selectedTaskIds.size < tasks.length}
                on:change={handleHeaderCheckboxChange}
              />
            </th>
          {/if}
          {#if columnConfig.showStatus}<th style="width: 80px;">Status</th>{/if}
          {#if columnConfig.showNumber}<th style="width: 100px;">Number</th>{/if}
          {#if columnConfig.showTitle}<th>Title</th>{/if}
          {#if columnConfig.showProjectName}<th style="width: 180px;">Project</th>{/if}
          {#if columnConfig.showDueDate}<th style="width: 120px;">Due Date</th>{/if}
          {#if columnConfig.showCoordinator}<th style="width: 80px;">Coordinator</th>{/if}
          {#if columnConfig.showAssignedTo}<th style="width: 120px;">Assigned To</th>{/if}
          {#if columnConfig.showUpdates}<th style="width: 120px;">Updates</th>{/if}
          {#if columnConfig.showTags}<th style="width: 150px;">Tags</th>{/if}
          {#if columnConfig.showWorkOrder}<th style="width: 120px;">Work Order</th>{/if}
          {#if columnConfig.showArea}<th style="width: 120px;">Area</th>{/if}
        </tr>
      </thead>
      <tbody>
        {#each tasks as task, index (task.id)}
          <TaskTableRow
            {task}
            {columnConfig}
            isSelected={selectedTaskIds.has(task.id)}
            {isSelectColumnVisible}
            rowIndex={index}
            on:selected={handleTaskSelected}
            on:updated={handleTaskUpdated}
            on:checkboxSelectionChange={handleCheckboxChange}
          />
        {/each}
      </tbody>
    </table>
  </div>

  <div class="p-4 bg-white border rounded-lg" style="margin-top: 2rem;">
    <h2 style="font-size: 1.25rem; font-weight: 600; margin-top: 0;">Your Tasks</h2>
    <ul style="line-height: 1.8;">
      <li><strong>Task 1:</strong> Inline editing for title with loading/error/cancel</li>
      <li><strong>Task 2:</strong> Batch status updates through bulk actions</li>
      <li><strong>Bonus:</strong> Shift+Click ranges, keyboard shortcuts, optimistic updates, extra field editing, tests</li>
    </ul>
    <p style="margin-top: 1rem; color: #52525b;">
      <strong>Current state:</strong> Table supports inline edits and multi-task status updates.
    </p>
  </div>
</div>
