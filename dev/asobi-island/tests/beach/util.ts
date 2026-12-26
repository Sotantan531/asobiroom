import { BeachGame, idle } from '../../src/mini/beach/rules/base';
import type { Input } from '../../src/contracts';

export function tick(s: BeachGame, input: Input = idle, opponent: Input = idle) {
  s.tick([input, opponent, idle, idle], 1);
}

export function until(s: BeachGame, frame: number, poll: () => Input = () => idle) {
  while (s.frame < frame && !s.done) tick(s, poll());
}
