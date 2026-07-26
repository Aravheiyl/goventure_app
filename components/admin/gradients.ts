export const CARD_GRADIENTS: [string, string][] = [
  ['#2EC4B6', '#06D6A0'],
  ['#0D3B66', '#1a5c8a'],
  ['#C9A84C', '#e0a820'],
  ['#5A189A', '#7b2fbe'],
  ['#0074D9', '#2980b9'],
  ['#2D6A4F', '#3d8b68'],
  ['#E07B39', '#c86000'],
  ['#FF6B6B', '#c0392b'],
];

export function gradientFor(id: number): [string, string] {
  return CARD_GRADIENTS[id % CARD_GRADIENTS.length];
}
