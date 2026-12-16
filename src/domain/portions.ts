import type { Amount, Line, Recipe, Servings, Vessel } from '../types'

export type PortionLine = Readonly<{
  id: Line['id']
  unit: Line['unit']
  amount: Amount
  text: string
}>

export type Portions = Readonly<{
  total: readonly PortionLine[]
  single: readonly PortionLine[]
  batches: readonly Readonly<{ servings: Servings, lines: readonly PortionLine[] }>[]
  vessels: readonly Vessel[]
  seasoningWarning: boolean
}>

function gcd(a: number, b: number): number {
  while (b !== 0) {
    const remainder = a % b
    a = b
    b = remainder
  }
  return a
}

function formatAmount({ n, d }: Amount, unit: Line['unit']): string {
  const remainder = n % d
  const whole = (n - remainder) / d
  let number = String(whole)
  if (remainder > 0) {
    const fraction = `${remainder}/${d}`
    number = whole > 0 ? `${whole}と${fraction}` : fraction
  }
  if (unit === '小さじ') return `${unit}${number}`
  if (unit === '個') return `${number}${unit}`
  return `${number} ${unit}`
}

export function portions(recipe: Recipe, servings: Servings): Portions {
  if (!Number.isInteger(servings) || servings < 1 || servings > 4) {
    throw new RangeError('Servings must be an integer from 1 to 4')
  }
  const { lines, cooking: { vessels, maxPerBatch } } = recipe
  const hasSeasoning = lines.some(line => line.id.startsWith('s:'))
  for (const { id, perPerson: { n, d } } of lines) {
    if (!Number.isSafeInteger(n) || n <= 0 || !Number.isSafeInteger(4 * n) ||
        !Number.isSafeInteger(d) || d <= 0 || (d !== 1 && !id.startsWith('s:'))) {
      throw new RangeError(`Invalid amount for ${id}`)
    }
  }

  function scale(count: Servings): readonly PortionLine[] {
    return lines.map(({ id, unit, perPerson: { n, d } }) => {
      const numerator = n * count
      const divisor = gcd(numerator, d)
      const amount = { n: numerator / divisor, d: d / divisor }
      return { id, unit, amount, text: formatAmount(amount, unit) }
    })
  }

  const single = scale(1)
  const total = servings === 1 ? single : scale(servings)
  const batches: Portions['batches'][number][] = []
  for (let remaining: number = servings; remaining > 0; remaining -= maxPerBatch) {
    const count = remaining >= maxPerBatch ? maxPerBatch : 1
    batches.push({ servings: count, lines: count === 1 ? single : count === servings ? total : scale(count) })
  }
  return { total, single, batches, vessels, seasoningWarning: servings >= 3 && hasSeasoning }
}
