<script setup lang="ts">
import { computed, ref } from 'vue'

import LineDashboardShell from './LineDashboardShell.vue'
import type { EChartsOption } from 'echarts'

/* 熔炼产线：不展示顶部指标栏（Shell 未传 indicators） */

/* =========================
   通用图表样式（与生产运营大屏一致）
   ========================= */
const tooltipBase = {
  backgroundColor: 'rgba(5, 24, 34, 0.96)',
  borderColor: 'rgba(0, 198, 239, 0.55)',
  textStyle: { color: '#dff8ff' }
}

const axisLine = { lineStyle: { color: 'rgba(76, 196, 226, 0.55)' } }
const splitLine = { lineStyle: { type: 'dashed' as const, color: 'rgba(72, 164, 194, 0.24)' } }
const axisLabel = { color: '#a9c9d4', fontSize: 10 }
const axisNameStyle = { color: '#a9c9d4', fontSize: 10 }

/* =========================
   1. 熔炼生产统计：年份下拉（近 6 年）+ 熔化吨位柱 / 出产吨位折线，点击月下钻日明细
   ========================= */
const smeltingMonthlyCategories = Array.from({ length: 12 }, (_, index) => `${index + 1}月`)

const smeltingYearLabels = Array.from(
  { length: 6 },
  (_, index) => `${new Date().getFullYear() - 5 + index}年`
)
const activeSmeltingYear = ref(smeltingYearLabels[smeltingYearLabels.length - 1])
const smeltingYearTabs = smeltingYearLabels.map((label) => ({ key: label, label }))

function daysInMonth(yearLabel: string, monthIndex: number): number {
  const year = Number(String(yearLabel).replace('年', ''))
  return new Date(year, monthIndex + 1, 0).getDate()
}

/** 月度熔化吨位（吨），按年份确定性生成，mock 待业务方确认 */
function buildSmeltingMonthly(yearLabel: string): { melt: number[]; output: number[] } {
  const yearSeed = Number(String(yearLabel).replace('年', '')) || 2025
  const melt: number[] = []
  const output: number[] = []
  for (let m = 0; m < 12; m++) {
    const baseMelt = 3000 + ((yearSeed + m * 37) % 400)
    const wave = Math.round(Math.sin(yearSeed * 0.12 + m * 0.7) * 160)
    const meltTons = baseMelt + wave
    const outRate = 0.94 + (((yearSeed + m * 13) % 5) / 100)
    melt.push(meltTons)
    output.push(Math.round(meltTons * outRate * 10) / 10)
  }
  return { melt, output }
}

/** 选定年份 + 月份的日明细：日期 YYYY-MM-DD，熔化吨位 / 出产吨位 */
function buildSmeltingDailyRows(
  yearLabel: string,
  monthLabel: string
): { key: string; day: string; melt: number; output: number }[] {
  const monthIndex = Math.max(
    0,
    smeltingMonthlyCategories.findIndex((item) => item === monthLabel)
  )
  const yearSeed = Number(String(yearLabel).replace('年', '')) || 2025
  const dayCount = daysInMonth(yearLabel, monthIndex)
  const { melt, output } = buildSmeltingMonthly(yearLabel)
  const monthMelt = melt[monthIndex] ?? 0
  const monthOutput = output[monthIndex] ?? 0

  const rawWeights: number[] = []
  let weightSum = 0
  for (let d = 1; d <= dayCount; d++) {
    const seed = yearSeed * 17 + monthIndex * 31 + d * 7
    const weight = 0.7 + ((seed * 13) % 60) / 100
    rawWeights.push(weight)
    weightSum += weight
  }

  let meltAcc = 0
  let outputAcc = 0
  return rawWeights.map((weight, index) => {
    const day = index + 1
    const isLast = day === dayCount
    const meltTons = isLast
      ? Math.round((monthMelt - meltAcc) * 10) / 10
      : Math.round((monthMelt * weight) / weightSum * 10) / 10
    const outTons = isLast
      ? Math.round((monthOutput - outputAcc) * 10) / 10
      : Math.round((monthOutput * weight) / weightSum * 10) / 10
    meltAcc = Math.round((meltAcc + meltTons) * 10) / 10
    outputAcc = Math.round((outputAcc + outTons) * 10) / 10
    const monthStr = String(monthIndex + 1).padStart(2, '0')
    const dayStr = String(day).padStart(2, '0')
    return {
      key: `${yearSeed}-${monthStr}-${dayStr}`,
      day: `${yearSeed}-${monthStr}-${dayStr}`,
      melt: meltTons,
      output: outTons
    }
  })
}

const smeltingStatsOption = computed<EChartsOption>(() => {
  const { melt, output } = buildSmeltingMonthly(activeSmeltingYear.value)
  const yearLabel = activeSmeltingYear.value

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      ...tooltipBase,
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        if (!list.length) return ''
        const body = list
          .map((item: any) => `${item.marker} ${item.seriesName}: ${item.value} 吨`)
          .join('<br/>')
        return `${yearLabel} · ${list[0]?.name ?? ''}<br/>${body}<br/><span style="color:#9fd9ea">点击查看日明细</span>`
      }
    },
    legend: {
      data: ['熔化吨位', '出产吨位'],
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      top: 4,
      itemWidth: 14,
      itemHeight: 8
    },
    grid: { left: '4%', right: '4%', bottom: '3%', top: '18%', containLabel: true },
    xAxis: {
      type: 'category',
      data: smeltingMonthlyCategories,
      axisLabel: { ...axisLabel, interval: 0 },
      axisLine,
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      name: '吨',
      nameTextStyle: axisNameStyle,
      axisLabel,
      splitLine,
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [
      {
        name: '熔化吨位',
        type: 'bar',
        data: melt,
        barWidth: '42%',
        itemStyle: { color: 'rgba(32, 207, 255, 0.72)', borderRadius: [3, 3, 0, 0] },
        label: { show: true, position: 'top', color: '#a9c9d4', fontSize: 9 }
      },
      {
        name: '出产吨位',
        type: 'line',
        data: output,
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { color: '#ffd52a', width: 3 },
        itemStyle: { color: '#ffd52a', borderColor: '#061821', borderWidth: 2 },
        label: { show: true, position: 'bottom', color: '#ffd52a', fontSize: 9 }
      }
    ]
  }
})

/** 点击月份弹框：当月每日熔化 / 出产吨位 */
const smeltingDailyOpen = ref(false)
const smeltingDailyTitle = ref('')
const smeltingDailyRows = ref<{ key: string; day: string; melt: number; output: number }[]>([])

/* =========================
   2. 熔化牌号占比：年度 / 月度 tab + 年份 / 月份下拉，环形图
   ========================= */
const monthlyCategories = Array.from({ length: 12 }, (_, index) => `${index + 1}月`)

const gradeTabs = [
  { key: 'year', label: '年度' },
  { key: 'month', label: '月度' }
]
const activeGradeKey = ref<'year' | 'month'>('year')

/** 年度可选近 6 年；月度可选当年 12 个月 */
const gradeYearLabels = Array.from(
  { length: 6 },
  (_, index) => `${new Date().getFullYear() - 5 + index}年`
)

/** 次级下拉当前值：年度默认今年，月度默认当月 */
const activeGradeYear = ref(gradeYearLabels[gradeYearLabels.length - 1])
const activeGradeMonth = ref(monthlyCategories[new Date().getMonth()] ?? monthlyCategories[0])

/** 次级下拉选项：随年度 / 月度 tab 切换为年份列表或月份列表 */
const gradeSubTabs = computed(() =>
  activeGradeKey.value === 'year'
    ? gradeYearLabels.map((label) => ({ key: label, label }))
    : monthlyCategories.map((label) => ({ key: label, label }))
)
const gradeSubActiveKey = computed(() =>
  activeGradeKey.value === 'year' ? activeGradeYear.value : activeGradeMonth.value
)

/** 牌号材质系列（顺序与图中圆环一致） */
const gradeSeries = [
  { name: '灰铁', color: '#4ee6a6' },
  { name: '蠕铁', color: '#ffd52a' },
  { name: '球铁', color: '#9b8cff' }
]

/** 各材质的基础占比（%），每期在此基础上确定性抖动后归一到 100 */
const gradeBaseShares = [36, 18, 46]

/** 按周期数生成各牌号占比（每期合计 100%），余数并入第一项保证整数闭合 */
function buildGradeShares(periodCount: number, seedBase: number): number[][] {
  const parts: number[][] = gradeSeries.map(() => [])
  for (let period = 0; period < periodCount; period++) {
    const weights = gradeSeries.map((_, index) => {
      const seed = seedBase + period * 31 + index * 17
      return gradeBaseShares[index] + ((seed * 13) % 11) - 5
    })
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    const shares = weights.map((weight) => Math.floor((weight / total) * 100))
    shares[0] += 100 - shares.reduce((sum, value) => sum + value, 0)
    shares.forEach((value, index) => parts[index].push(value))
  }
  return parts
}

const gradeYearShares = buildGradeShares(gradeYearLabels.length, 101)
const gradeMonthShares = buildGradeShares(monthlyCategories.length, 202)

/** 当前下拉选中周期（年份 / 月份）的各牌号占比（%） */
const gradeShareValues = computed(() => {
  const isYear = activeGradeKey.value === 'year'
  const labels = isYear ? gradeYearLabels : monthlyCategories
  const source = isYear ? gradeYearShares : gradeMonthShares
  const selected = isYear ? activeGradeYear.value : activeGradeMonth.value
  const periodIndex = Math.max(0, labels.indexOf(selected))
  return gradeSeries.map((_, index) => source[index][periodIndex])
})

/** 当前下拉选中周期下三个材质圆环的展示数据 */
const gradeRingItems = computed(() =>
  gradeSeries.map((series, index) => ({
    name: series.name,
    color: series.color,
    value: gradeShareValues.value[index]
  }))
)

/* =========================
   3. 电炉熔化耗电量：今年 / 去年 tab，熔化量（柱）+ 吨均耗电量（折线）双纵轴
   ========================= */
const powerTabs = [
  { key: 'thisYear', label: '今年' },
  { key: 'lastYear', label: '去年' }
]
const activePowerKey = ref<'thisYear' | 'lastYear'>('thisYear')

/** 熔化量（吨）与吨均耗电量（kWh/吨），今年 / 去年各 12 个月，mock 数据待业务方确认 */
const powerYearData: Record<'thisYear' | 'lastYear', { melt: number[]; kwh: number[] }> = {
  thisYear: {
    melt: [3120, 3040, 3260, 3380, 3460, 3540, 3420, 3620, 3680, 3590, 3740, 3660],
    kwh: [368, 365, 362, 359, 356, 354, 352, 349, 347, 345, 343, 341]
  },
  lastYear: {
    melt: [2860, 2740, 2980, 3080, 3160, 3240, 3120, 3300, 3380, 3290, 3420, 3360],
    kwh: [392, 389, 386, 383, 380, 377, 375, 372, 369, 367, 364, 362]
  }
}

function createPowerOption(yearKey: 'thisYear' | 'lastYear'): EChartsOption {
  const { melt, kwh } = powerYearData[yearKey]
  const yearLabel = powerTabs.find((tab) => tab.key === yearKey)?.label ?? ''

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      ...tooltipBase,
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        if (!list.length) return ''
        const body = list
          .map((item: any) => {
            const unit = item.seriesName === '吨均耗电量' ? 'kWh/吨' : '吨'
            return `${item.marker} ${item.seriesName}: ${item.value} ${unit}`
          })
          .join('<br/>')
        return `${yearLabel} · ${list[0]?.axisValue ?? ''}<br/>${body}`
      }
    },
    legend: {
      data: ['熔化量', '吨均耗电量'],
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      top: 5,
      itemWidth: 14,
      itemHeight: 8
    },
    grid: { left: '4%', right: '6%', bottom: '3%', top: '18%', containLabel: true },
    xAxis: {
      type: 'category',
      data: monthlyCategories,
      axisLabel: { ...axisLabel, interval: 1 },
      axisLine,
      axisTick: { show: false }
    },
    yAxis: [
      {
        type: 'value',
        name: '吨',
        nameTextStyle: axisNameStyle,
        axisLabel,
        splitLine,
        axisLine: { show: false },
        axisTick: { show: false }
      },
      {
        type: 'value',
        name: 'kWh/吨',
        nameTextStyle: axisNameStyle,
        axisLabel: { ...axisLabel, formatter: '{value}' },
        splitLine: { show: false },
        axisLine: { show: false },
        axisTick: { show: false }
      }
    ],
    series: [
      {
        name: '熔化量',
        type: 'bar',
        data: melt,
        barWidth: '46%',
        itemStyle: { color: 'rgba(32, 207, 255, 0.65)', borderRadius: [3, 3, 0, 0] },
        label: { show: true, position: 'top', color: '#a9c9d4', fontSize: 9 }
      },
      {
        name: '吨均耗电量',
        type: 'line',
        yAxisIndex: 1,
        data: kwh,
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { color: '#ffd52a', width: 3 },
        itemStyle: { color: '#ffd52a', borderColor: '#061821', borderWidth: 2 },
        label: {
          show: true,
          position: 'top',
          color: '#ffd52a',
          fontSize: 9,
          formatter: '{c}'
        }
      }
    ]
  }
}

const powerOption = computed(() => createPowerOption(activePowerKey.value))

/* =========================
   4. 质量分析：年度（近 6 年）/ 月度（当年 12 个月）tab，综合废品率 / 返修率折线
   ========================= */
const qualityTabs = [
  { key: 'year', label: '年度' },
  { key: 'month', label: '月度' }
]
const activeQualityKey = ref<'year' | 'month'>('year')

/** 年度 6 期：综合废品率 / 返修率（%），mock 数据待业务方确认 */
const qualityYearData = {
  scrap: [1.62, 1.55, 1.48, 1.42, 1.36, 1.28],
  repair: [3.4, 3.2, 3.1, 2.9, 2.8, 2.6]
}

/** 月度 12 期：综合废品率 / 返修率（%），mock 数据待业务方确认 */
const qualityMonthData = {
  scrap: [1.34, 1.32, 1.3, 1.27, 1.25, 1.22, 1.2, 1.18, 1.15, 1.13, 1.1, 1.08],
  repair: [2.7, 2.68, 2.64, 2.6, 2.56, 2.52, 2.48, 2.44, 2.4, 2.36, 2.32, 2.28]
}

function createQualityOption(periodKey: 'year' | 'month'): EChartsOption {
  const isYear = periodKey === 'year'
  const categories = isYear ? gradeYearLabels : monthlyCategories
  const seriesData = isYear ? qualityYearData : qualityMonthData

  const createLineSeries = (name: string, data: number[], color: string) => ({
    name,
    type: 'line' as const,
    data,
    smooth: true,
    symbol: 'circle',
    symbolSize: 7,
    lineStyle: { color, width: 3 },
    itemStyle: { color, borderColor: '#061821', borderWidth: 2 },
    label: { show: true, position: 'top' as const, color: '#dff8ff', fontSize: 9, formatter: '{c}%' }
  })

  return {
    tooltip: {
      trigger: 'axis',
      ...tooltipBase,
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        if (!list.length) return ''
        const body = list
          .map((item: any) => `${item.marker} ${item.seriesName}: ${item.value}%`)
          .join('<br/>')
        return `${list[0]?.axisValue ?? ''}<br/>${body}`
      }
    },
    legend: {
      data: ['综合废品率', '返修率'],
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      top: 5,
      itemWidth: 14,
      itemHeight: 8
    },
    grid: { left: '4%', right: '4%', bottom: '3%', top: '18%', containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      boundaryGap: false,
      axisLabel: { ...axisLabel, interval: isYear ? 0 : 1 },
      axisLine,
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      name: '%',
      nameTextStyle: axisNameStyle,
      axisLabel: { ...axisLabel, formatter: '{value}%' },
      splitLine,
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [
      createLineSeries('综合废品率', seriesData.scrap, '#ff4f8b'),
      createLineSeries('返修率', seriesData.repair, '#ffd52a')
    ]
  }
}

const qualityOption = computed(() => createQualityOption(activeQualityKey.value))

/* —— 质量分析弹框：点击综合废品率 / 返修率数据点，展示该周期前五件号 —— */
interface QualityTopRow {
  key: number
  partNo: string
  series: string
  blankName: string
  rate: string
}

const qualityModalOpen = ref(false)
const qualityModalMetric = ref<'综合废品率' | '返修率'>('综合废品率')
const qualityModalPeriod = ref('')
const qualityModalRows = ref<QualityTopRow[]>([])

/** 毛坯候选池：系列 + 毛坯名称 */
const qualityBlankPool = [
  { series: '大机', blankName: '缸体毛坯' },
  { series: '新产品', blankName: '缸盖毛坯' },
  { series: '曲轴', blankName: '曲轴毛坯' },
  { series: '机体', blankName: '机体毛坯' },
  { series: '大机', blankName: '飞轮毛坯' },
  { series: '新产品', blankName: '油底壳毛坯' },
  { series: '曲轴', blankName: '凸轮轴毛坯' },
  { series: '机体', blankName: '端盖毛坯' }
]

/** 按指标 + 周期确定性生成该周期废品率前五件号（降序），刷新不跳变 */
function buildQualityTop5(metric: '综合废品率' | '返修率', period: string): QualityTopRow[] {
  const text = `${metric}-${period}`
  let seed = 7
  for (let index = 0; index < text.length; index++) {
    seed = (seed * 31 + text.charCodeAt(index)) % 99991
  }
  const base = metric === '综合废品率' ? 3 : 5
  const spread = metric === '综合废品率' ? 7 : 9

  return qualityBlankPool
    .map((item, index) => {
      const rand = (seed * (index + 3) * 17) % 1000
      const rate = base + rand / 100 + (spread * index) / 100
      const partNo = `BL-${(((seed * 3 + index * 137) % 9000) + 1000)}`
      return {
        key: index,
        partNo,
        series: item.series,
        blankName: item.blankName,
        rate: `${rate.toFixed(2)}%`
      }
    })
    .sort((left, right) => parseFloat(right.rate) - parseFloat(left.rate))
    .slice(0, 5)
}

/** 面板图表点击：质量分析前五件号；熔炼生产统计月下钻日明细 */
function handleChartClick(payload: { title: string; params: unknown }) {
  if (payload.title === '熔炼生产统计') {
    const params = payload.params as { name?: string | number } | null
    const monthLabel = String(params?.name ?? '')
    if (!smeltingMonthlyCategories.includes(monthLabel)) return
    smeltingDailyTitle.value = `${activeSmeltingYear.value} · ${monthLabel}`
    smeltingDailyRows.value = buildSmeltingDailyRows(activeSmeltingYear.value, monthLabel)
    smeltingDailyOpen.value = true
    return
  }

  if (payload.title !== '质量分析') return
  const params = payload.params as {
    seriesName?: string
    name?: string | number
  } | null
  if (!params?.seriesName) return
  if (params.seriesName !== '综合废品率' && params.seriesName !== '返修率') return

  qualityModalMetric.value = params.seriesName
  qualityModalPeriod.value = String(params.name ?? '')
  qualityModalRows.value = buildQualityTop5(qualityModalMetric.value, qualityModalPeriod.value)
  qualityModalOpen.value = true
}


/* =========================
   5. 铁水利用率：年度（近 6 年）/ 月度（当年 12 个月）tab，折线图
   ========================= */
const lossTabs = [
  { key: 'year', label: '年度' },
  { key: 'month', label: '月度' }
]
const activeLossKey = ref<'year' | 'month'>('year')

/** 近 6 年铁水利用率（%），mock 数据待业务方确认 */
const currentYear = new Date().getFullYear()
const lossYearLabels = Array.from({ length: 6 }, (_, index) => `${currentYear - 5 + index}年`)
const lossYearRates = [89.2, 89.6, 90.1, 90.4, 90.8, 91.2]

/** 当年 12 个月铁水利用率（%），mock 数据待业务方确认 */
const lossMonthRates = [89.4, 89.7, 90.0, 90.2, 90.5, 90.6, 90.8, 91.0, 91.1, 91.3, 91.4, 91.6]

function createLossOption(periodKey: 'year' | 'month'): EChartsOption {
  const isYear = periodKey === 'year'
  const categories = isYear ? lossYearLabels : monthlyCategories
  const data = isYear ? lossYearRates : lossMonthRates
  const periodLabel = isYear ? '年度' : '月度'

  return {
    tooltip: {
      trigger: 'axis',
      ...tooltipBase,
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const item = list[0]
        if (!item) return ''
        return `${periodLabel} · ${item.name}<br/>${item.marker} 铁水利用率: ${item.value}%`
      }
    },
    grid: { left: '4%', right: '4%', bottom: '3%', top: '14%', containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      boundaryGap: false,
      axisLabel: { ...axisLabel, interval: isYear ? 0 : 1 },
      axisLine,
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      name: '%',
      nameTextStyle: axisNameStyle,
      min: 85,
      max: 95,
      axisLabel: { ...axisLabel, formatter: '{value}%' },
      splitLine,
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [
      {
        name: '铁水利用率',
        type: 'line',
        data,
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { color: '#4ee6a6', width: 3 },
        itemStyle: { color: '#4ee6a6', borderColor: '#061821', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(78, 230, 166, 0.35)' },
              { offset: 1, color: 'rgba(78, 230, 166, 0.02)' }
            ]
          }
        },
        label: { show: true, position: 'top', color: '#dff8ff', fontSize: 9, formatter: '{c}%' }
      }
    ]
  }
}

const lossOption = computed(() => createLossOption(activeLossKey.value))

/* =========================
   6. 成本分析：年度（近 6 年）/ 月度（当年 12 个月）tab + 成本项下拉，折线图
   ========================= */
const costTabs = [
  { key: 'year', label: '年度' },
  { key: 'month', label: '月度' }
]
const activeCostKey = ref<'year' | 'month'>('year')

/** 成本项下拉：原材料、辅助材料、动能 */
const costItems = [
  { key: 'raw', label: '原材料', color: '#20cfff' },
  { key: 'aux', label: '辅助材料', color: '#4ee6a6' },
  { key: 'energy', label: '动能', color: '#ffd52a' }
]

const costItemTabs = costItems.map((item) => ({ key: item.key, label: item.label }))
const activeCostItemKey = ref('raw')

/** 年度 6 期成本（元/吨），mock 数据待业务方确认 */
const costYearData: Record<string, number[]> = {
  raw: [2180, 2135, 2088, 2042, 1996, 1958],
  aux: [186, 182, 178, 174, 170, 166],
  energy: [272, 265, 259, 252, 246, 241]
}

/** 月度 12 期成本（元/吨），mock 数据待业务方确认 */
const costMonthData: Record<string, number[]> = {
  raw: [2042, 2028, 2015, 2001, 1988, 1976, 1965, 1954, 1944, 1935, 1927, 1920],
  aux: [174, 173, 172, 171, 170, 169, 168, 167, 166, 165, 164, 163],
  energy: [252, 250, 248, 246, 245, 243, 242, 240, 239, 238, 236, 235]
}

/** 选中周期 + 成本项的折线图（元/吨） */
function createCostOption(periodKey: 'year' | 'month', itemKey: string): EChartsOption {
  const isYear = periodKey === 'year'
  const categories = isYear ? gradeYearLabels : monthlyCategories
  const item = costItems.find((cost) => cost.key === itemKey) ?? costItems[0]
  const data = isYear ? costYearData[item.key] : costMonthData[item.key]

  return {
    tooltip: {
      trigger: 'axis',
      ...tooltipBase,
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const point = list[0]
        if (!point) return ''
        return `${point.name}<br/>${item.label}: ${point.value} 元/吨`
      }
    },
    grid: { left: '4%', right: '4%', bottom: '3%', top: '14%', containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      boundaryGap: false,
      axisLabel: { ...axisLabel, interval: isYear ? 0 : 1 },
      axisLine,
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      name: '元/吨',
      nameTextStyle: axisNameStyle,
      axisLabel,
      splitLine,
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [
      {
        name: item.label,
        type: 'line',
        data,
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { color: item.color, width: 3 },
        itemStyle: { color: item.color, borderColor: '#061821', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${item.color}59` },
              { offset: 1, color: `${item.color}05` }
            ]
          }
        },
        label: { show: true, position: 'top', color: '#dff8ff', fontSize: 9 }
      }
    ]
  }
}

const costOption = computed(() => createCostOption(activeCostKey.value, activeCostItemKey.value))

/** 六宫格：3 列 × 2 行，与生产运营大屏布局一致 */
const panels = computed(() => [
  {
    title: '熔炼生产统计',
    option: smeltingStatsOption.value,
    subTabs: smeltingYearTabs,
    subActiveKey: activeSmeltingYear.value
  },
  { title: '电炉熔化耗电量', option: powerOption.value, tabs: powerTabs, activeKey: activePowerKey.value },
  {
    title: '熔化牌号占比',
    contentKey: 'gradeRings',
    tabs: gradeTabs,
    activeKey: activeGradeKey.value,
    subTabs: gradeSubTabs.value,
    subActiveKey: gradeSubActiveKey.value
  },
  { title: '质量分析', option: qualityOption.value, tabs: qualityTabs, activeKey: activeQualityKey.value },
  {
    title: '铁水利用率',
    option: lossOption.value,
    tabs: lossTabs,
    activeKey: activeLossKey.value
  },
  {
    title: '成本分析',
    option: costOption.value,
    tabs: costTabs,
    activeKey: activeCostKey.value,
    subTabs: costItemTabs,
    subActiveKey: activeCostItemKey.value
  }
])

/** 面板 tab 切换：熔化牌号占比按周期、电炉熔化耗电量按年份、质量分析按周期、铁水利用率按周期、成本分析按周期 */
function handleTabChange(payload: { title: string; key: string }) {
  if (payload.title === '熔化牌号占比') {
    activeGradeKey.value = payload.key as 'year' | 'month'
  } else if (payload.title === '电炉熔化耗电量') {
    activePowerKey.value = payload.key as 'thisYear' | 'lastYear'
  } else if (payload.title === '质量分析') {
    activeQualityKey.value = payload.key as 'year' | 'month'
  } else if (payload.title === '铁水利用率') {
    activeLossKey.value = payload.key as 'year' | 'month'
  } else if (payload.title === '成本分析') {
    activeCostKey.value = payload.key as 'year' | 'month'
  }
}

/** 次级下拉切换：熔炼生产统计年份、熔化牌号占比的年份 / 月份、成本分析成本项 */
function handleSubChange(payload: { title: string; key: string }) {
  if (payload.title === '熔炼生产统计') {
    activeSmeltingYear.value = payload.key
  } else if (payload.title === '熔化牌号占比') {
    if (activeGradeKey.value === 'year') {
      activeGradeYear.value = payload.key
    } else {
      activeGradeMonth.value = payload.key
    }
  } else if (payload.title === '成本分析') {
    activeCostItemKey.value = payload.key
  }
}
</script>

<template>
  <LineDashboardShell
    title="熔炼产线可视化"
    :panels="panels"
    @tab-change="handleTabChange"
    @sub-change="handleSubChange"
    @chart-click="handleChartClick"
  >
    <!-- 熔化牌号占比：三个材质圆环（灰铁 / 蠕铁 / 球铁） -->
    <template #gradeRings>
      <div class="grade-ring-row">
        <div v-for="item in gradeRingItems" :key="item.name" class="grade-ring-item">
          <div
            class="grade-ring"
            :style="{
              background: `conic-gradient(${item.color} 0deg ${item.value * 3.6}deg, rgba(32, 207, 255, 0.22) ${
                item.value * 3.6
              }deg 360deg)`
            }"
          >
            <div class="grade-ring-hole">
              <span class="grade-ring-value">{{ item.value.toFixed(2) }}%</span>
            </div>
          </div>
          <div class="grade-ring-name" :style="{ color: item.color }">{{ item.name }}</div>
        </div>
      </div>
    </template>
  </LineDashboardShell>

  <!-- 熔炼生产统计：当月每日熔化/出产吨位 -->
  <Teleport to="body">
    <div
      v-if="smeltingDailyOpen"
      class="quality-modal-mask"
      @click.self="smeltingDailyOpen = false"
    >
      <div class="quality-modal" role="dialog" aria-modal="true">
        <div class="quality-modal-corner tl"></div>
        <div class="quality-modal-corner tr"></div>
        <div class="quality-modal-corner bl"></div>
        <div class="quality-modal-corner br"></div>

        <button
          type="button"
          class="quality-modal-close"
          aria-label="关闭"
          @click="smeltingDailyOpen = false"
        >
          ×
        </button>

        <div class="quality-modal-header">
          <h3 class="quality-modal-title">日熔化 / 出产吨位（{{ smeltingDailyTitle }}）</h3>
        </div>

        <div class="quality-modal-body">
          <div class="quality-modal-meta">
            <span>周期：{{ smeltingDailyTitle }}</span>
            <span>单位：吨 · 按日明细</span>
          </div>

          <div class="quality-modal-table-wrap">
            <table class="quality-modal-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>熔化吨位</th>
                  <th>出产吨位</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in smeltingDailyRows" :key="row.key">
                  <td>{{ row.day }}</td>
                  <td class="num">{{ row.melt }}</td>
                  <td class="num accent">{{ row.output }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- 质量分析：该月/年综合废品率、返修率前五件号（大屏深色弹框风格） -->
  <Teleport to="body">
    <div
      v-if="qualityModalOpen"
      class="quality-modal-mask"
      @click.self="qualityModalOpen = false"
    >
      <div class="quality-modal" role="dialog" aria-modal="true">
        <div class="quality-modal-corner tl"></div>
        <div class="quality-modal-corner tr"></div>
        <div class="quality-modal-corner bl"></div>
        <div class="quality-modal-corner br"></div>

        <button
          type="button"
          class="quality-modal-close"
          aria-label="关闭"
          @click="qualityModalOpen = false"
        >
          ×
        </button>

        <div class="quality-modal-header">
          <h3 class="quality-modal-title">
            {{ qualityModalMetric }}前五件号（{{ qualityModalPeriod }}）
          </h3>
        </div>

        <div class="quality-modal-body">
          <div class="quality-modal-meta">
            <span>指标：{{ qualityModalMetric }}</span>
            <span>周期：{{ qualityModalPeriod }} · 按数值降序取前五</span>
          </div>

          <div class="quality-modal-table-wrap">
            <table class="quality-modal-table">
              <thead>
                <tr>
                  <th>毛坯件号</th>
                  <th>系列</th>
                  <th>毛坯名称</th>
                  <th>{{ qualityModalMetric }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in qualityModalRows" :key="row.key">
                  <td>{{ row.partNo }}</td>
                  <td>{{ row.series }}</td>
                  <td>{{ row.blankName }}</td>
                  <td class="num accent">{{ row.rate }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/* 三圆环布局：横向均分，环下配材质名 */
.grade-ring-row {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-around;
  min-height: 0;
  width: 100%;
}

.grade-ring-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.grade-ring {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 148px;
  height: 148px;
  border-radius: 50%;
}

.grade-ring-hole {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 108px;
  height: 108px;
  border-radius: 50%;
  /* 面板底色，用于在 conic-gradient 中心挖孔 */
  background: #08232f;
}

.grade-ring-value {
  color: #dff8ff;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.grade-ring-name {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
}

/* 质量分析弹框：与质量大屏 defect-modal 同风格 */
.quality-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4vh 4vw;
  background: rgba(2, 12, 18, 0.72);
  backdrop-filter: blur(2px);
}

.quality-modal {
  position: relative;
  width: min(680px, 94vw);
  max-height: min(86vh, 720px);
  display: flex;
  flex-direction: column;
  color: #dff8ff;
  background:
    linear-gradient(180deg, rgba(8, 48, 72, 0.96), rgba(4, 24, 36, 0.98)),
    radial-gradient(ellipse at 50% 0%, rgba(0, 180, 230, 0.18), transparent 55%);
  border: 1px solid rgba(0, 210, 255, 0.75);
  border-radius: 4px;
  box-shadow:
    0 0 0 1px rgba(0, 120, 180, 0.25),
    0 0 28px rgba(0, 190, 255, 0.28),
    inset 0 0 40px rgba(0, 100, 150, 0.12);
}

.quality-modal::before,
.quality-modal::after {
  content: '';
  position: absolute;
  left: 12%;
  right: 12%;
  height: 2px;
  pointer-events: none;
}

.quality-modal::before {
  top: 0;
  background: linear-gradient(90deg, transparent, #18d2ff, transparent);
  box-shadow: 0 0 10px rgba(24, 210, 255, 0.85);
}

.quality-modal::after {
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(24, 210, 255, 0.55), transparent);
}

.quality-modal-corner {
  position: absolute;
  width: 18px;
  height: 18px;
  z-index: 2;
  pointer-events: none;
}

.quality-modal-corner.tl {
  top: -1px;
  left: -1px;
  border-top: 3px solid #1bd5ff;
  border-left: 3px solid #1bd5ff;
}

.quality-modal-corner.tr {
  top: -1px;
  right: -1px;
  border-top: 3px solid #1bd5ff;
  border-right: 3px solid #1bd5ff;
}

.quality-modal-corner.bl {
  bottom: -1px;
  left: -1px;
  border-bottom: 3px solid #1bd5ff;
  border-left: 3px solid #1bd5ff;
}

.quality-modal-corner.br {
  bottom: -1px;
  right: -1px;
  border-bottom: 3px solid #1bd5ff;
  border-right: 3px solid #1bd5ff;
}

.quality-modal-close {
  position: absolute;
  top: 10px;
  right: 14px;
  z-index: 3;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  color: #9fd9ea;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
}

.quality-modal-close:hover {
  color: #fff;
  text-shadow: 0 0 8px rgba(24, 210, 255, 0.9);
}

.quality-modal-header {
  flex-shrink: 0;
  padding: 22px 48px 12px;
  text-align: center;
}

.quality-modal-title {
  margin: 0;
  display: inline-block;
  padding-bottom: 10px;
  color: #f4fdff;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 2px;
  text-shadow: 0 0 14px rgba(31, 204, 255, 0.35);
}

.quality-modal-title::after {
  content: '';
  display: block;
  width: 64px;
  height: 3px;
  margin: 10px auto 0;
  background: #ffd91a;
  box-shadow: 0 0 10px rgba(255, 217, 26, 0.75);
}

.quality-modal-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 28px 28px;
}

.quality-modal-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: #a9c9d4;
  font-size: 13px;
}

.quality-modal-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid rgba(0, 190, 235, 0.28);
  border-radius: 2px;
}

.quality-modal-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.quality-modal-table th,
.quality-modal-table td {
  padding: 12px 10px;
  text-align: center;
  white-space: nowrap;
}

.quality-modal-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(0, 160, 210, 0.45), rgba(0, 100, 150, 0.35));
  color: #f4fdff;
  font-weight: 600;
  border-bottom: 1px solid rgba(0, 200, 240, 0.45);
}

.quality-modal-table tbody td {
  background: rgba(6, 40, 58, 0.72);
  color: #dff8ff;
  border-bottom: 1px solid rgba(0, 150, 190, 0.18);
}

.quality-modal-table tbody tr:nth-child(odd) td {
  background: rgba(10, 52, 74, 0.78);
}

.quality-modal-table .num {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.quality-modal-table .num.accent {
  color: #ffd91a;
}

.quality-modal-table-wrap::-webkit-scrollbar {
  width: 6px;
}

.quality-modal-table-wrap::-webkit-scrollbar-thumb {
  background: rgba(26, 202, 242, 0.55);
  border-radius: 3px;
}
</style>
