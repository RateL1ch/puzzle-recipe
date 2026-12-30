import type { Recipe } from '../types.ts'
import data from '../../data/recipes.json' with { type: 'json' }

// 基本の料理。分量と手順の文は data/recipes.json にある。JSON は型を持たないため、
// 形と参照は src/data/rules.ts の検査（data.test.ts）で確かめる。
export const recipes = data as unknown as readonly Recipe[]
