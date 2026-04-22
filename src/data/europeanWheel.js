export const EUROPEAN_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
];

export const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36
]);

export const BLACK_NUMBERS = new Set([
  2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35
]);

export const WHEEL_INDEX = Object.fromEntries(
  EUROPEAN_WHEEL_ORDER.map((number, index) => [number, index])
);

export function getNumberMeta(number) {
  if (number === 0) {
    return {
      number,
      color: 'green',
      parity: 'zero',
      range: 'zero',
      dozen: 'zero',
      column: 'zero'
    };
  }

  return {
    number,
    color: RED_NUMBERS.has(number) ? 'red' : 'black',
    parity: number % 2 === 0 ? 'even' : 'odd',
    range: number <= 18 ? 'low' : 'high',
    dozen: number <= 12 ? 'first' : number <= 24 ? 'second' : 'third',
    column: number % 3 === 1 ? 'first' : number % 3 === 2 ? 'second' : 'third'
  };
}

export function getWheelDistance(a, b) {
  const aIndex = WHEEL_INDEX[a];
  const bIndex = WHEEL_INDEX[b];
  const direct = Math.abs(aIndex - bIndex);
  return Math.min(direct, EUROPEAN_WHEEL_ORDER.length - direct);
}

export function getWheelSector(startIndex, size) {
  const sector = [];
  for (let offset = 0; offset < size; offset += 1) {
    sector.push(
      EUROPEAN_WHEEL_ORDER[(startIndex + offset) % EUROPEAN_WHEEL_ORDER.length]
    );
  }
  return sector;
}
