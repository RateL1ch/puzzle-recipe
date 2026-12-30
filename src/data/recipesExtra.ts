// 食材100種類化の料理。下ごしらえと量は食材ごとに1か所で持ち、料理は「分類・味・食材」から手順を組み立てる。
// 組み立ては buildExtra.ts にあり、材料の一覧と追加の料理の値は data/ の JSON から読む。
import { buildExtraRecipes, type ExtraJson } from './buildExtra.ts'
import { ingredients } from './ingredients.ts'
import extraJson from '../../data/extra.json' with { type: 'json' }

export const extraRecipes = buildExtraRecipes(extraJson as unknown as ExtraJson, ingredients)
