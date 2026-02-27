<script lang="ts">
  import {createEventDispatcher, tick} from 'svelte'
  import type {ListableTask, TaskTableColumnConfig} from '../types'
  import {ValidationError} from '../types'
  import {getMockAPI} from '../mockApi'
  import Tr from './stubs/Tr.svelte'
  import Td from './stubs/Td.svelte'
  import StatusBadge from './stubs/StatusBadge.svelte'
  import UserAvatar from './stubs/UserAvatar.svelte'
  import Pill from './stubs/Pill.svelte'
  import MediaThumbnail from './stubs/MediaThumbnail.svelte'
  import {formatDisplayDate} from '../utils'

  export let task: ListableTask
  export let columnConfig: TaskTableColumnConfig
  export let isSelected: boolean = false
  export let isSelectColumnVisible: boolean = true
  export let rowIndex: number = 0

  type EditableField = 'title' | 'dueDate' | 'assignedTo' | null

  const dispatch = createEventDispatcher<{
    selected: ListableTask
    updated: ListableTask
    checkboxSelectionChange: {
      taskId: string
      selected: boolean
      shiftKey: boolean
      rowIndex: number
    }
  }>()

  let editingField: EditableField = null
  let editedTitle = ''
  let editedDueDate = ''
  let editedAssignedTo = ''
  let fieldError = ''
  let isSavingField = false
  let isShiftSelecting = false

  let titleInputEl: HTMLInputElement | null = null
  let dueDateInputEl: HTMLInputElement | null = null
  let assignedInputEl: HTMLInputElement | null = null

  function handleClick(): void {
    dispatch('selected', task)
  }

  function handleCheckboxChange(event: Event): void {
    const target = event.target as HTMLInputElement

    dispatch('checkboxSelectionChange', {
      taskId: task.id,
      selected: target.checked,
      shiftKey: isShiftSelecting,
      rowIndex,
    })

    isShiftSelecting = false
  }

  function handleCheckboxClick(event: MouseEvent): void {
    event.stopPropagation()
    isShiftSelecting = event.shiftKey
  }

  function getInitials(name: string): string {
    const tokens = name.split(' ').map(token => token.trim()).filter(Boolean)
    if (tokens.length === 0) return ''
    if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase()
    return tokens.slice(0, 2).map(token => token[0].toUpperCase()).join('')
  }

  async function startEdit(field: Exclude<EditableField, null>, event?: Event): Promise<void> {
    event?.stopPropagation()
    if (isSavingField) return

    fieldError = ''
    editingField = field

    if (field === 'title') editedTitle = task.title
    if (field === 'dueDate') editedDueDate = task.dueDate ?? ''
    if (field === 'assignedTo') editedAssignedTo = task.assignedToName ?? ''

    await tick()
    if (field === 'title') titleInputEl?.focus()
    if (field === 'dueDate') dueDateInputEl?.focus()
    if (field === 'assignedTo') assignedInputEl?.focus()
  }

  function cancelEdit(event?: Event): void {
    event?.stopPropagation()
    if (isSavingField) return

    editingField = null
    fieldError = ''
  }

  async function saveEdit(event?: Event): Promise<void> {
    event?.stopPropagation()
    if (isSavingField || !editingField) return

    let payload: Partial<ListableTask> = {}

    if (editingField === 'title') {
      const nextTitle = editedTitle.trim()
      if (nextTitle.length === 0) {
        fieldError = 'Title cannot be empty'
        return
      }
      if (nextTitle === task.title) {
        editingField = null
        fieldError = ''
        return
      }
      payload = {title: nextTitle}
    }

    if (editingField === 'dueDate') {
      const nextDueDate = editedDueDate || null
      if (nextDueDate === task.dueDate) {
        editingField = null
        fieldError = ''
        return
      }
      payload = {dueDate: nextDueDate}
    }

    if (editingField === 'assignedTo') {
      const nextAssigneeName = editedAssignedTo.trim()
      const currentAssigneeName = task.assignedToName ?? ''

      if (nextAssigneeName === currentAssigneeName) {
        editingField = null
        fieldError = ''
        return
      }

      if (!nextAssigneeName) {
        payload = {
          assignedToId: null,
          assignedToName: null,
          assignedToInitials: null,
        }
      } else {
        payload = {
          assignedToId: task.assignedToName === nextAssigneeName ? task.assignedToId : null,
          assignedToName: nextAssigneeName,
          assignedToInitials: getInitials(nextAssigneeName) || null,
        }
      }
    }

    isSavingField = true
    fieldError = ''

    try {
      const api = getMockAPI()
      const updatedTask = await api.updateTask(task.id, payload)
      dispatch('updated', updatedTask)
      editingField = null
    } catch (error: unknown) {
      if (error instanceof ValidationError) {
        fieldError = error.messages.join(', ')
      } else if (error instanceof Error) {
        fieldError = error.message
      } else {
        fieldError = 'Unable to save changes'
      }
    } finally {
      isSavingField = false
    }
  }

  function handleEditorKeydown(event: KeyboardEvent): void {
    event.stopPropagation()
    if (event.key === 'Enter') {
      event.preventDefault()
      void saveEdit()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      cancelEdit()
    }
  }
</script>

<Tr on:click={handleClick}>
  {#if isSelectColumnVisible && columnConfig.showCheckbox}
    <Td
      style="text-align: center; padding: 0.5rem;"
      on:click={(e) => {
        e.stopPropagation()
      }}
    >
      <input
        type="checkbox"
        checked={isSelected}
        on:change={handleCheckboxChange}
        on:click={handleCheckboxClick}
      />
    </Td>
  {/if}

  {#if columnConfig.showStatus}
    <Td style="padding: 0.5rem;">
      <StatusBadge status={task.status} />
    </Td>
  {/if}

  {#if columnConfig.showNumber}
    <Td style="padding: 0.5rem;">
      <span style="font-family: monospace; color: #71717a;">{task.number}</span>
    </Td>
  {/if}

  {#if columnConfig.showTitle}
    <Td style="padding: 0.5rem;">
      <div style="display: flex; align-items: center; gap: 0.5rem;">
        {#if task.photoCount > 0}
          <MediaThumbnail
            src={task.featuredPhotoUrl}
            alt={task.title}
            photoCount={task.photoCount}
            on:click={(e) => {
              e.stopPropagation()
            }}
          />
        {/if}
        {#if editingField === 'title'}
          <div style="display: flex; flex-direction: column; gap: 0.25rem; width: 100%;">
            <div style="display: flex; align-items: center; gap: 0.25rem; width: 100%;">
              <input
                type="text"
                bind:value={editedTitle}
                bind:this={titleInputEl}
                disabled={isSavingField}
                on:keydown={handleEditorKeydown}
                on:click={(e) => {
                  e.stopPropagation()
                }}
                style="flex: 1; min-width: 0;"
              />
              <button
                type="button"
                on:click={saveEdit}
                disabled={isSavingField}
              >
                {isSavingField ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                on:click={cancelEdit}
                disabled={isSavingField}
              >
                Cancel
              </button>
            </div>
            {#if fieldError}
              <span style="font-size: 0.75rem; color: #dc2626;">{fieldError}</span>
            {/if}
          </div>
        {:else}
          <button
            type="button"
            on:click={(event) => {
              void startEdit('title', event)
            }}
            style="border: none; background: transparent; padding: 0; color: inherit; cursor: text; text-align: left;"
            title="Click to edit title"
          >
            {task.title}
          </button>
        {/if}
      </div>
    </Td>
  {/if}

  {#if columnConfig.showProjectName}
    <Td style="padding: 0.5rem;">
      {task.projectName}
    </Td>
  {/if}

  {#if columnConfig.showDueDate}
    <Td style="padding: 0.5rem;">
      {#if editingField === 'dueDate'}
        <div style="display: flex; flex-direction: column; gap: 0.25rem;">
          <div style="display: flex; align-items: center; gap: 0.25rem;">
            <input
              type="date"
              bind:value={editedDueDate}
              bind:this={dueDateInputEl}
              disabled={isSavingField}
              on:keydown={handleEditorKeydown}
              on:click={(e) => {
                e.stopPropagation()
              }}
            />
            <button
              type="button"
              on:click={saveEdit}
              disabled={isSavingField}
            >
              {isSavingField ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              on:click={cancelEdit}
              disabled={isSavingField}
            >
              Cancel
            </button>
          </div>
          {#if fieldError}
            <span style="font-size: 0.75rem; color: #dc2626;">{fieldError}</span>
          {/if}
        </div>
      {:else}
        <button
          type="button"
          on:click={(event) => {
            void startEdit('dueDate', event)
          }}
          style="border: none; background: transparent; padding: 0; color: inherit; cursor: pointer; text-align: left;"
          title="Click to edit due date"
        >
          {task.dueDate ? formatDisplayDate(task.dueDate) : '—'}
        </button>
      {/if}
    </Td>
  {/if}

  {#if columnConfig.showCoordinator}
    <Td style="padding: 0.5rem;">
      {#if task.coordinatorInitials}
        <UserAvatar
          initials={task.coordinatorInitials}
          fullName={task.coordinatorName || undefined}
        />
      {:else}
        <span style="color: #a1a1aa;">—</span>
      {/if}
    </Td>
  {/if}

  {#if columnConfig.showAssignedTo}
    <Td style="padding: 0.5rem;">
      {#if editingField === 'assignedTo'}
        <div style="display: flex; flex-direction: column; gap: 0.25rem;">
          <div style="display: flex; align-items: center; gap: 0.25rem;">
            <input
              type="text"
              bind:value={editedAssignedTo}
              bind:this={assignedInputEl}
              disabled={isSavingField}
              placeholder="Assignee name"
              on:keydown={handleEditorKeydown}
              on:click={(e) => {
                e.stopPropagation()
              }}
            />
            <button
              type="button"
              on:click={saveEdit}
              disabled={isSavingField}
            >
              {isSavingField ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              on:click={cancelEdit}
              disabled={isSavingField}
            >
              Cancel
            </button>
          </div>
          {#if fieldError}
            <span style="font-size: 0.75rem; color: #dc2626;">{fieldError}</span>
          {/if}
        </div>
      {:else}
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          {#if task.assignedToInitials}
            <UserAvatar
              initials={task.assignedToInitials}
              fullName={task.assignedToName || undefined}
            />
          {/if}
          <button
            type="button"
            on:click={(event) => {
              void startEdit('assignedTo', event)
            }}
            style="border: none; background: transparent; padding: 0; color: inherit; cursor: pointer; text-align: left;"
            title="Click to edit assignee"
          >
            {#if task.assignedToName}
              {task.assignedToName}
            {:else}
              <span style="color: #a1a1aa;">—</span>
            {/if}
          </button>
        </div>
      {/if}
    </Td>
  {/if}

  {#if columnConfig.showUpdates}
    <Td style="padding: 0.5rem;">
      {#if task.updatesCount > 0}
        <span style="font-size: 0.875rem; color: #71717a;">
          {task.updatesCount} update{task.updatesCount > 1 ? 's' : ''}
        </span>
      {:else}
        <span style="color: #a1a1aa;">—</span>
      {/if}
    </Td>
  {/if}

  {#if columnConfig.showTags}
    <Td style="padding: 0.5rem;">
      {#if task.tags && task.tags.length > 0}
        <div style="display: flex; gap: 0.25rem; flex-wrap: wrap;">
          {#each task.tags.slice(0, 2) as tag}
            <Pill {tag} />
          {/each}
          {#if task.tags.length > 2}
            <Pill label={`+${task.tags.length - 2}`} variant="default" />
          {/if}
        </div>
      {:else}
        <span style="color: #a1a1aa;">—</span>
      {/if}
    </Td>
  {/if}

  {#if columnConfig.showWorkOrder}
    <Td style="padding: 0.5rem;">
      {#if task.workOrderId}
        <a
          href={`/work-orders/${task.workOrderId}`}
          style="color: #3b82f6; text-decoration: underline; cursor: pointer;"
          on:click={(e) => {
            e.stopPropagation()
          }}
        >
          #{task.workOrderNumber}
        </a>
      {:else}
        <span style="color: #a1a1aa;">—</span>
      {/if}
    </Td>
  {/if}

  {#if columnConfig.showArea}
    <Td style="padding: 0.5rem;">
      {task.areaName || '—'}
    </Td>
  {/if}
</Tr>
