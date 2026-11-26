import type { Car } from './car'

// Audio (design.md §14): filled in at step 7. The game calls these from the start so nothing changes
// when the sounds arrive.

export const audio = {
  music(_name: string) {},
  sfx(_name: string, _volume = 1) {},
  engine(_car: Car, _state: string) {},
  pause(_on: boolean) {},
  volume(_music: number, _sfx: number) {},
}
