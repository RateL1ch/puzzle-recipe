import type { Ingredient } from '../types.ts'
import data from '../../data/ingredients.json' with { type: 'json' }

// JSON は型を持たない。形と値は src/data/rules.ts の検査（data.test.ts）で確かめる。
export const ingredients = data as unknown as readonly Ingredient[]
