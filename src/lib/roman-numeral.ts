/** Lower-case roman numerals for numbered sections: 1 → "i", 4 → "iv". */
export function romanNumeral(n: number): string {
  const steps: [number, string][] = [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
  let out = "";
  for (const [value, numeral] of steps) {
    while (n >= value) {
      out += numeral;
      n -= value;
    }
  }
  return out;
}
