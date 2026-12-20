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
  if (!match) throw new Error('Enter a fraction like 2/3 or a whole number.');
  const n = Number(match[1]);
  const d = Number(match[2] ?? 1);
  if (!d) throw new Error('A denominator must be greater than zero.');
  if (operand && (!n || n >= d || d > 12)) {
    throw new Error('Use a positive proper fraction with a denominator up to 12.');
  }
  return [n, d];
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
