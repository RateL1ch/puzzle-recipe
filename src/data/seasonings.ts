import type { Seasoning } from '../types.ts'
import data from '../../data/seasonings.json' with { type: 'json' }

// JSON は型を持たない。形と値は src/data/rules.ts の検査（data.test.ts）で確かめる。
export const seasonings = data as unknown as readonly Seasoning[]
