<script lang="ts">
  export let draggable: boolean = false
</script>

<tr {...$$restProps} {draggable}>
  <slot />
</tr>
