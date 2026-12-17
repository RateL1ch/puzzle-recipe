import type { Amount, Line, Recipe, Servings } from '../types'

export type PortionLine = Readonly<{
  id: Line['id']
  unit: Line['unit']
  amount: Amount
  text: string
}>

export type Portions = Readonly<{
  total: readonly PortionLine[]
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

function formatNumber({ n, d }: Amount): string {
  const remainder = n % d
  const whole = (n - remainder) / d
  if (remainder === 0) return String(whole)
  const fraction = `${remainder}/${d}`
  return whole > 0 ? `${whole}と${fraction}` : fraction
}

function formatAmount({ n, d }: Amount, unit: Line['unit']): string {
  // Display only: three teaspoons make one tablespoon. The stored amount is unchanged.
  if (unit === '小さじ' && n >= 3 * d) {
    const spoonSize = 3 * d
    const tablespoons = (n - n % spoonSize) / spoonSize
    const rest = n - spoonSize * tablespoons
    const spoon = `大さじ${tablespoons}`
    return rest === 0 ? spoon : `${spoon}と小さじ${formatNumber({ n: rest, d })}`
  }
  const number = formatNumber({ n, d })
  if (unit === '小さじ') return `${unit}${number}`
  if (unit === '個') return `${number}${unit}`
  return `${number} ${unit}`
}

export function portions(recipe: Recipe, servings: Servings): Portions {
  if (!Number.isInteger(servings) || servings < 1 || servings > 4) {
    throw new RangeError('Servings must be an integer from 1 to 4')
  }
  const { lines } = recipe
  const hasSeasoning = lines.some(line => line.id.startsWith('s:'))
  for (const { id, perPerson: { n, d } } of lines) {
    if (!Number.isSafeInteger(n) || n <= 0 || !Number.isSafeInteger(4 * n) ||
        !Number.isSafeInteger(d) || d <= 0 || (d !== 1 && !id.startsWith('s:'))) {
      throw new RangeError(`Invalid amount for ${id}`)
    }
  }

  const total = lines.map(({ id, unit, perPerson: { n, d } }) => {
    const numerator = n * servings
    const divisor = gcd(numerator, d)
    const amount = { n: numerator / divisor, d: d / divisor }
    return { id, unit, amount, text: formatAmount(amount, unit) }
  })
  return { total, seasoningWarning: servings >= 3 && hasSeasoning }
}
