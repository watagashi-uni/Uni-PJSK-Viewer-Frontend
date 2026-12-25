<script setup lang="ts">
import { usePlayerStore } from '@/stores/player'
import PlayerScrubber from '@/components/player/PlayerScrubber.vue'

// The scrubber on the site player's clock. A component of its own, so that the clock redraws
// only this, several times a second, and not everything around it.
withDefaults(defineProps<{
  /** The site player is on what this scrubber belongs to. */
  active?: boolean
}>(), { active: true })
const player = usePlayerStore()
</script>

<template>
  <PlayerScrubber
    :time="active ? player.currentTime : 0"
    :duration="active ? player.duration : 0"
    :disabled="!active || !player.isLoaded"
    @seek="player.seek"
  />
</template>
