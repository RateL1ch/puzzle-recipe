import type { Staple } from '../types'

export const staples = [
  { id: 'b:rice', name: 'ご飯', kind: 'rice', allergens: [], possible: [], spec: '白米を炊いたもの' },
  { id: 'b:udon', name: 'うどん', kind: 'noodles', allergens: ['小麦'], possible: ['そば', '卵'], spec: '加熱済みで電子レンジ調理ができる冷凍うどん' },
  { id: 'b:pasta', name: 'パスタ', kind: 'noodles', allergens: ['小麦'], possible: [], spec: 'デュラム小麦のセモリナのみを原料とする乾麺' },
  { id: 'b:yakisoba', name: '焼きそば麺', kind: 'noodles', allergens: ['小麦'], possible: ['そば', '卵', '乳', 'さけ', '大豆'], spec: '蒸し麺（添付ソースは使わない）' },
  { id: 'b:bread', name: '食パン', kind: 'bread', allergens: ['小麦'], possible: ['乳', '卵', '大豆'], spec: '8枚切りの食パン（1枚約60g）' },
] as const satisfies readonly Staple[]
