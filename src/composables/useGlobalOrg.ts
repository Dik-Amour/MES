import { ref, computed } from 'vue'

/** 可选组织（与全局查询条一致） */
export const orgOptions = [
  { value: '安丘材料成型中心', label: '安丘材料成型中心' },
  { value: '寒亭材料成型中心', label: '寒亭材料成型中心' },
  { value: '滨海铸造厂', label: '滨海铸造厂' }
] as const

/** 当前所属组织（全局查询条写入，业务页读取） */
export const currentOrg = ref<string>('寒亭材料成型中心')

/** 全局组织 → 首页成本中心厂区 Tab */
const orgToCostSite: Record<string, string> = {
  寒亭材料成型中心: '工业园区',
  安丘材料成型中心: '安丘厂区',
  滨海铸造厂: '材料成型'
}

/** 当前组织对应的成本中心厂区 key */
export const currentCostSite = computed(
  () => orgToCostSite[currentOrg.value] ?? '材料成型'
)
