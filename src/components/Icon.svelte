<script lang="ts">
  import { ICONS, type IconName } from '../lib/icons';
  let { name, size = 20, label = '' }: { name: IconName; size?: number; label?: string } = $props();
  const raw = $derived(ICONS[name] as string);
  const filled = $derived(raw.startsWith('fill:'));
</script>

<svg
  class="icon"
  class:filled
  viewBox="0 0 20 20"
  width={size}
  height={size}
  aria-hidden={label ? undefined : 'true'}
  aria-label={label || undefined}
  role={label ? 'img' : undefined}
>{@html filled ? raw.slice(5) : raw}</svg>

<style>
  .icon {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .filled {
    fill: currentColor;
    stroke: none;
  }
</style>
