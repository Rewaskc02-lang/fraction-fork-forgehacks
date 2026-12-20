function gcd(a, b) {
  return b ? gcd(b, a % b) : a;
}

export function reduce([n, d]) {
  const divisor = gcd(n, d);
  return [n / divisor, d / divisor];
}

export function key(value) {
  return reduce(value).join('/');
}

export function parseFraction(text, { operand = false } = {}) {
  const match = /^\s*(\d{1,3})(?:\s*\/\s*(\d{1,3}))?\s*$/.exec(text);
  if (match) {
    const n = Number(match[1]);
    const d = Number(match[2] ?? 1);
    if (!d) throw new Error('A denominator must be greater than zero.');
    if (operand && (!n || n >= d || d > 12)) {
      throw new Error('Use a positive proper fraction with a denominator up to 12.');
    }
    return [n, d];
  }
  if (operand) throw new Error('Enter a fraction like 2/3.');

  const decimal = /^\s*(\d{0,3})\.(\d{1,3})\s*$/.exec(text);
  if (decimal) {
    const [, whole, places] = decimal;
    const denominator = 10 ** places.length;
    return reduce([Number(whole) * denominator + Number(places), denominator]);
  }

  const mixed = /^\s*(\d{1,3})\s+(\d{1,3})\s*\/\s*(\d{1,3})\s*$/.exec(text);
  if (mixed) {
    const [whole, numerator, denominator] = mixed.slice(1).map(Number);
    if (!denominator) throw new Error('A denominator must be greater than zero.');
    if (numerator >= denominator) throw new Error('Write a mixed number like 1 1/4.');
    return reduce([whole * denominator + numerator, denominator]);
  }

  throw new Error('Enter a fraction like 2/3, a decimal like 0.75, or a mixed number like 1 1/4.');
}

export function add([a, b], [c, d]) {
  return reduce([a * d + c * b, b * d]);
}

export function commonUnits([a, b], [c, d]) {
  const units = b * d / gcd(b, d);
  return { units, left: a * units / b, right: c * units / d };
}

export function problemKey({ left, right }) {
  return [left.join('/'), right.join('/')].sort().join('+');
}
