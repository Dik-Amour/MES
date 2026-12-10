<script setup lang="ts">

import { computed, onUnmounted, ref, watch } from 'vue'

import dayjs from 'dayjs'

import EChart from '@/components/EChart.vue'
import DashboardHeader from '@/views/dashboard/DashboardHeader.vue'
import type { EChartsOption } from 'echarts'

/* =========================
   页面静态数据
   ========================= */
/** 质量可视化大屏静态数据 */

interface LineSeries {
  name: string
  color: string
  data: number[]
}

interface ProductSeries {
  name: string
  color: string
  value: number[]
}

/** 年度废品率：近 6 年内废 / 外废 / 综合废品率（各自独立计算，非堆叠） */
const yearlyDefectYears = Array.from({ length: 6 }, (_, i) => String(dayjs().year() - 5 + i))

interface YearlyDefectPair {
  inner: number[]
  outer: number[]
  /** 综合废品率：独立口径，不等于内废+外废 */
  total: number[]
}

/** 分厂（默认整体） */
const yearlyDefectFactory: YearlyDefectPair = {
  inner: [2.1, 2.3, 1.9, 2.0, 1.8, 1.6],
  outer: [1.4, 1.5, 1.2, 1.3, 1.1, 1.0],
  total: [2.9, 3.1, 2.7, 2.8, 2.5, 2.3]
}

/** 系列轮播：大机 / 中速机 / 博杜安 / 重潍柴 */
const yearlyDefectSeriesList = ['大机', '中速机', '博杜安', '重潍柴'] as const
const yearlyDefectSeriesMap: Record<string, YearlyDefectPair> = {
  大机: {
    inner: [2.4, 2.6, 2.2, 2.3, 2.0, 1.8],
    outer: [1.6, 1.7, 1.4, 1.5, 1.3, 1.1],
    total: [3.2, 3.4, 3.0, 3.1, 2.8, 2.6]
  },
  中速机: {
    inner: [2.0, 2.2, 1.8, 1.9, 1.7, 1.5],
    outer: [1.3, 1.4, 1.1, 1.2, 1.0, 0.9],
    total: [2.7, 2.9, 2.5, 2.6, 2.4, 2.2]
  },
  博杜安: {
    inner: [2.2, 2.4, 2.0, 2.1, 1.9, 1.7],
    outer: [1.5, 1.6, 1.3, 1.4, 1.2, 1.0],
    total: [3.0, 3.2, 2.8, 2.9, 2.7, 2.5]
  },
  重潍柴: {
    inner: [1.9, 2.1, 1.7, 1.8, 1.6, 1.4],
    outer: [1.2, 1.3, 1.0, 1.1, 0.9, 0.8],
    total: [2.5, 2.7, 2.3, 2.4, 2.2, 2.0]
  }
}

/** 材质轮播已去掉；仅保留分厂 / 系列 */

type YearlyDefectScope = 'factory' | 'series'

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

/** 顶部质量指标栏（6 项，样式对齐其他大屏 top-indicators） */
const qualityTopIndicators: { label: string; value: string; unit: string; tone: string }[] = [
  { label: '综合废品率', value: '2.6', unit: '%', tone: 'output' },
  { label: '内废率', value: '1.5', unit: '%', tone: 'output' },
  { label: '外废率', value: '1.1', unit: '%', tone: 'output' },
  { label: '返修率', value: '1.8', unit: '%', tone: 'output' },
  { label: '生产零公里ppm', value: '28', unit: 'ppm', tone: 'inbound' },
  { label: '废品损失总额', value: '147', unit: '万元', tone: 'output' }
]

const INNER_COLOR = '#31d7ff'
const OUTER_COLOR = '#ff9a3c'
const TOTAL_COLOR = '#4ee6a6'

/** 产线质量分析：熔炼 / 造型 / 清理（废品率、综合返修率） */
type ProductionQualityMetric = 'defectRate' | 'repairRate'

const productionQualityLines: LineSeries[] = [
  { name: '熔炼', color: '#ffd52a', data: [] },
  { name: '造型', color: '#31d7ff', data: [] },
  { name: '清理', color: '#4ee6a6', data: [] }
]

const productionQualityData: Record<ProductionQualityMetric, Record<string, number[]>> = {
  defectRate: {
    熔炼: [2.8, 2.6, 2.9, 2.7, 2.5, 2.8, 2.6, 2.7, 2.9, 2.8, 2.6, 2.7],
    造型: [3.2, 3.0, 3.3, 3.1, 2.9, 3.2, 3.0, 3.1, 3.3, 3.2, 3.0, 3.1],
    清理: [2.2, 2.0, 2.3, 2.1, 1.9, 2.2, 2.0, 2.1, 2.3, 2.2, 2.0, 2.1]
  },
  repairRate: {
    熔炼: [1.6, 1.5, 1.7, 1.4, 1.3, 1.5, 1.4, 1.3, 1.5, 1.4, 1.3, 1.4],
    造型: [2.2, 2.0, 2.3, 1.9, 1.8, 2.1, 2.0, 1.9, 2.1, 1.9, 1.8, 1.9],
    清理: [1.2, 1.1, 1.3, 1.0, 0.9, 1.2, 1.1, 1.0, 1.2, 1.1, 1.0, 1.1]
  }
}

const productionQualityTabs: { key: ProductionQualityMetric; label: string }[] = [
  { key: 'defectRate', label: '废品率' },
  { key: 'repairRate', label: '综合返修率' }
]

/** 生产零公里 PPM：按季度；今年 / 去年演示数据 */
type ZeroPpmPeriod = 'current' | 'last'

const zeroPpmQuarters = ['一季度', '二季度', '三季度', '四季度']

const zeroPpmByPeriod: Record<ZeroPpmPeriod, number[]> = {
  current: [42, 36, 34, 28],
  last: [50, 45, 42, 39]
}

/** 主要产品质量情况：按 Tab 展示内部废品率 / 返工返修率，并带排名；展示保留两位小数 */
type MainProductMetricKey = 'inner' | 'repair'

interface MainProductRow {
  partNo: string
  series: string
  blankName: string
  /** 内部废品率（%） */
  innerDefectRate: number
  /** 返工返修率（%） */
  repairRate: number
}

const mainProductMetricKey = ref<MainProductMetricKey>('inner')

const mainProductTabs: { key: MainProductMetricKey; label: string }[] = [
  { key: 'inner', label: '内部废品率' },
  { key: 'repair', label: '返工返修率' }
]

const mainProductRows: MainProductRow[] = [
  { partNo: 'WP12-001', series: '中速机', blankName: '缸体毛坯', innerDefectRate: 1.2, repairRate: 1.8 },
  { partNo: 'WP12-002', series: '中速机', blankName: '缸盖毛坯', innerDefectRate: 1.5, repairRate: 2.1 },
  { partNo: 'WP13-011', series: '博杜安', blankName: '曲轴毛坯', innerDefectRate: 0.9, repairRate: 1.4 },
  { partNo: 'WP13-012', series: '博杜安', blankName: '飞轮毛坯', innerDefectRate: 1.1, repairRate: 1.6 },
  { partNo: 'WD615-03', series: '重潍柴', blankName: '缸体毛坯', innerDefectRate: 1.4, repairRate: 2.0 },
  { partNo: 'WD615-04', series: '重潍柴', blankName: '油底壳毛坯', innerDefectRate: 1.0, repairRate: 1.5 },
  { partNo: 'WP10-021', series: '重潍柴', blankName: '进气歧管毛坯', innerDefectRate: 1.3, repairRate: 1.9 },
  { partNo: 'M55-008', series: '大机', blankName: '缸体毛坯', innerDefectRate: 0.8, repairRate: 1.2 },
  { partNo: 'M55-009', series: '大机', blankName: '缸盖毛坯', innerDefectRate: 1.0, repairRate: 1.5 },
  { partNo: 'WP15-016', series: '大机', blankName: '曲轴毛坯', innerDefectRate: 1.6, repairRate: 2.3 },
  { partNo: 'WP6-031', series: '中速机', blankName: '飞轮毛坯', innerDefectRate: 1.2, repairRate: 1.7 },
  { partNo: 'WP12T-05', series: '博杜安', blankName: '缸体毛坯', innerDefectRate: 1.1, repairRate: 1.6 },
  { partNo: 'WP2.3-07', series: '重潍柴', blankName: '曲轴毛坯', innerDefectRate: 1.5, repairRate: 2.2 },
  { partNo: 'HT250-12', series: '中速机', blankName: '轴承座毛坯', innerDefectRate: 0.7, repairRate: 1.1 },
  { partNo: 'QT600-09', series: '大机', blankName: '齿轮毛坯', innerDefectRate: 1.3, repairRate: 1.8 },
  { partNo: 'RuT450-3', series: '博杜安', blankName: '缸盖毛坯', innerDefectRate: 1.0, repairRate: 1.5 },
  { partNo: 'WP10.5H-2', series: '重潍柴', blankName: '排气歧管毛坯', innerDefectRate: 1.4, repairRate: 2.0 },
  { partNo: 'M55-014', series: '大机', blankName: '油底壳毛坯', innerDefectRate: 0.9, repairRate: 1.3 },
  { partNo: 'WP12-018', series: '中速机', blankName: '皮带轮毛坯', innerDefectRate: 1.1, repairRate: 1.6 },
  { partNo: '合金铸铁-1', series: '重潍柴', blankName: '缸套毛坯', innerDefectRate: 1.7, repairRate: 2.4 },
  { partNo: 'WP13-022', series: '博杜安', blankName: '凸轮轴毛坯', innerDefectRate: 1.2, repairRate: 1.7 },
  { partNo: 'WD615-08', series: '重潍柴', blankName: '飞轮壳毛坯', innerDefectRate: 1.0, repairRate: 1.4 },
  { partNo: 'WP6-040', series: '中速机', blankName: '水泵壳毛坯', innerDefectRate: 0.8, repairRate: 1.2 },
  { partNo: 'M55-021', series: '大机', blankName: '连杆毛坯', innerDefectRate: 1.5, repairRate: 2.1 }
]

/** 按当前 Tab 指标降序排名（不良率越高越靠前），展示固定两位小数 */
const mainProductDisplayRows = computed(() => {
  const metric = mainProductMetricKey.value
  const rateKey = metric === 'inner' ? 'innerDefectRate' : 'repairRate'
  const sorted = [...mainProductRows].sort((a, b) => b[rateKey] - a[rateKey])
  return sorted.map((row, index) => ({
    ...row,
    rank: index + 1,
    rate: `${row[rateKey].toFixed(2)}%`,
    rateClass: metric === 'inner' ? 'inner' : 'repair'
  }))
})

/** 无缝自动滚动：数据复制两份，动画位移 50% */
const productScrollRows = computed(() => [
  ...mainProductDisplayRows.value,
  ...mainProductDisplayRows.value
])

/* =========================
   ECharts 配置
   ========================= */
const tooltipBase = {
  backgroundColor: 'rgba(5, 24, 34, 0.96)',
  borderColor: 'rgba(0, 198, 239, 0.55)',
  textStyle: { color: '#dff8ff' }
}

const categoryAxis = {
  type: 'category' as const,
  axisLine: { lineStyle: { color: 'rgba(76, 196, 226, 0.55)' } },
  axisLabel: { color: '#a9c9d4', fontSize: 10 },
  axisTick: { show: false }
}

const valueAxis = {
  type: 'value' as const,
  nameTextStyle: { color: '#a9c9d4', fontSize: 10 },
  axisLine: { show: false },
  axisTick: { show: false },
  splitLine: {
    lineStyle: {
      type: 'dashed' as const,
      color: 'rgba(72, 164, 194, 0.24)'
    }
  },
  axisLabel: { color: '#a9c9d4', fontSize: 10 }
}

/** 年度废品率：近 6 年内废/外废/综合 分组柱（不堆叠，各自独立计算） */
function createYearlyDefectOption(pair: YearlyDefectPair, subtitle: string): EChartsOption {
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        if (!list.length) return ''
        const head = subtitle ? `${subtitle} · ${list[0].axisValue}` : list[0].axisValue
        let body = ''
        list.forEach((item: any) => {
          body += `${item.marker}${item.seriesName}: ${Number(item.value).toFixed(2)}%<br/>`
        })
        return `${head}<br/>${body}`
      }
    },
    title: {
      text: subtitle,
      left: 8,
      top: 2,
      textStyle: {
        color: '#ffd91a',
        fontSize: 12,
        fontWeight: 700
      }
    },
    legend: {
      data: ['内废', '外废', '综合废品率'],
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      top: 2,
      left: 'center',
      itemWidth: 12,
      itemHeight: 10,
      selectedMode: true
    },
    grid: {
      left: 48,
      right: 16,
      bottom: 12,
      top: 40,
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: yearlyDefectYears,
      axisLabel: { color: '#a9c9d4', fontSize: 11, interval: 0 }
    },
    yAxis: {
      ...valueAxis,
      name: '%',
      nameLocation: 'end',
      nameGap: 16,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11, align: 'left' },
      axisLabel: {
        color: '#a9c9d4',
        fontSize: 10,
        formatter: '{value}%'
      }
    },
    series: [
      {
        name: '内废',
        type: 'bar' as const,
        barWidth: '22%',
        barGap: '30%',
        data: pair.inner,
        itemStyle: { color: INNER_COLOR, borderRadius: [3, 3, 0, 0] },
        emphasis: { itemStyle: { shadowBlur: 6, shadowColor: `${INNER_COLOR}66` } }
      },
      {
        name: '外废',
        type: 'bar' as const,
        barWidth: '22%',
        data: pair.outer,
        itemStyle: { color: OUTER_COLOR, borderRadius: [3, 3, 0, 0] },
        emphasis: { itemStyle: { shadowBlur: 6, shadowColor: `${OUTER_COLOR}66` } }
      },
      {
        name: '综合废品率',
        type: 'bar' as const,
        barWidth: '22%',
        data: pair.total,
        itemStyle: { color: TOTAL_COLOR, borderRadius: [3, 3, 0, 0] },
        emphasis: { itemStyle: { shadowBlur: 6, shadowColor: `${TOTAL_COLOR}66` } }
      }
    ]
  } as EChartsOption
}

/** 不良品分析：指标 tab，各指标纵轴量级独立 */
type InspectMetricKey = 'rework' | 'repair' | 'scrap'

interface InspectMetricMeta {
  key: InspectMetricKey
  label: string
  color: string
  /** 纵轴范围 */
  yMin: number
  yMax: number
}

const inspectMetrics: InspectMetricMeta[] = [
  { key: 'rework', label: '返工率', color: '#31d7ff', yMin: 0, yMax: 5 },
  { key: 'repair', label: '返修率', color: '#9b8cff', yMin: 0, yMax: 5 },
  { key: 'scrap', label: '报废率', color: '#4ee6a6', yMin: 0, yMax: 5 }
]

/** 按产线名确定性生成各指标月度数据（%） */
function genInspectSeries(lineName: string): Record<InspectMetricKey, number[]> {
  const seed = lineName.length + lineName.charCodeAt(0)
  const gen = (base: number, amp: number, digits = 2) =>
    months.map((_, i) => {
      const raw =
        base + Math.sin(seed * 0.7 + i * 0.8) * amp + Math.cos(seed + i * 0.5) * amp * 0.6
      return Number(raw.toFixed(digits))
    })
  return {
    // 返工率：低百分数
    rework: gen(1.8, 0.7, 2),
    // 返修率：低百分数
    repair: gen(2.2, 0.8, 2),
    // 报废率：低百分数
    scrap: gen(1.2, 0.5, 2)
  }
}

function createInspectOption(metricKey: InspectMetricKey): EChartsOption {
  const meta = inspectMetrics.find((item) => item.key === metricKey) ?? inspectMetrics[0]
  const data = genInspectSeries('造型一线大件')[metricKey]

  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const item = list[0]
        if (!item) return ''
        return `${item.axisValue}<br/>${item.marker}${meta.label}: ${item.value}%`
      }
    },
    legend: { show: false },
    grid: {
      left: 48,
      right: 16,
      top: 24,
      bottom: 28,
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: months,
      boundaryGap: false,
      axisLabel: { color: '#a9c9d4', fontSize: 10, interval: 0 }
    },
    yAxis: {
      ...valueAxis,
      min: meta.yMin,
      max: meta.yMax,
      name: '%',
      nameLocation: 'end',
      nameGap: 14,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11, align: 'left' },
      axisLabel: {
        color: '#a9c9d4',
        fontSize: 10,
        formatter: '{value}%'
      }
    },
    series: [
      {
        name: meta.label,
        type: 'line' as const,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        data,
        lineStyle: { color: meta.color, width: 2.5 },
        itemStyle: { color: meta.color, borderColor: '#061821', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear' as const,
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${meta.color}40` },
              { offset: 1, color: `${meta.color}08` }
            ]
          }
        }
      }
    ]
  } as EChartsOption
}

/** 产品检验一次合格率：独立面板，今年 / 去年切换 */
type ProductFirstPassPeriod = 'current' | 'last'

function createProductFirstPassOption(period: ProductFirstPassPeriod): EChartsOption {
  const meta = { label: '检验一次合格率', color: '#ffd52a', yMin: 90, yMax: 100 }
  const baseSeed = '造型一线大件'.length + '造型一线大件'.charCodeAt(0)
  // 去年整体略低一点，便于区分两年曲线
  const yearOffset = period === 'current' ? 0 : -1.2
  const yearPhase = period === 'current' ? 0 : 0.4
  const data = months.map((_, i) => {
    const raw =
      97.5 +
      yearOffset +
      Math.sin(baseSeed * 0.7 + (i + yearPhase) * 0.8) * 1.2 +
      Math.cos(baseSeed + (i + yearPhase) * 0.5) * 1.2 * 0.6
    return Number(raw.toFixed(2))
  })

  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const item = list[0]
        if (!item) return ''
        const yearLabel = period === 'current' ? dayjs().year() : dayjs().year() - 1
        return `${item.axisValue}<br/>${item.marker}${yearLabel}年${meta.label}: ${item.value}%`
      }
    },
    legend: { show: false },
    grid: {
      left: 48,
      right: 16,
      top: 24,
      bottom: 28,
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: months,
      boundaryGap: false,
      axisLabel: { color: '#a9c9d4', fontSize: 10, interval: 0 }
    },
    yAxis: {
      ...valueAxis,
      min: meta.yMin,
      max: meta.yMax,
      name: '%',
      nameLocation: 'end',
      nameGap: 14,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11, align: 'left' },
      axisLabel: {
        color: '#a9c9d4',
        fontSize: 10,
        formatter: '{value}%'
      }
    },
    series: [
      {
        name: meta.label,
        type: 'line' as const,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        data,
        lineStyle: { color: meta.color, width: 2.5 },
        itemStyle: { color: meta.color, borderColor: '#061821', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear' as const,
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${meta.color}40` },
              { offset: 1, color: `${meta.color}08` }
            ]
          }
        }
      }
    ]
  } as EChartsOption
}

/** 产线质量分析：横轴月份、纵轴 %，熔炼/造型/清理折线 */
function createProductionQualityOption(metric: ProductionQualityMetric): EChartsOption {
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        let body = ''
        list.forEach((item: any) => {
          body += `${item.marker}${item.seriesName}: ${item.value}%<br/>`
        })
        return `${list[0]?.axisValue ?? ''}<br/>${body}`
      }
    },
    legend: {
      data: productionQualityLines.map((line) => line.name),
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      top: 0,
      left: 'center',
      itemWidth: 14,
      itemHeight: 10
    },
    grid: {
      left: 48,
      right: 16,
      bottom: 28,
      top: 36,
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: months,
      axisLabel: { color: '#a9c9d4', fontSize: 10, interval: 0 }
    },
    yAxis: {
      ...valueAxis,
      name: '%',
      nameLocation: 'end',
      nameGap: 14,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11, align: 'left' },
      axisLabel: {
        color: '#a9c9d4',
        fontSize: 10,
        formatter: '{value}%'
      }
    },
    series: productionQualityLines.map((line) => ({
      name: line.name,
      type: 'line' as const,
      smooth: true,
      symbol: 'circle',
      symbolSize: 5,
      data: productionQualityData[metric][line.name],
      lineStyle: { color: line.color, width: 2.5 },
      itemStyle: { color: line.color, borderColor: '#061821', borderWidth: 2 },
      areaStyle: {
        color: {
          type: 'linear' as const,
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: `${line.color}33` },
            { offset: 1, color: `${line.color}08` }
          ]
        }
      }
    }))
  } as EChartsOption
}

/** 生产零公里 PPM：季度柱状图，柱体颜色随数值变化；今年 / 去年切换 */
function createZeroPpmOption(period: ZeroPpmPeriod): EChartsOption {
  const data = zeroPpmByPeriod[period]
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => `${params[0].axisValue}<br/>${params[0].marker}PPM: ${params[0].value}`
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '8%',
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: zeroPpmQuarters,
      axisLabel: { color: '#a9c9d4', fontSize: 11 }
    },
    yAxis: {
      ...valueAxis,
      name: 'PPM',
      nameTextStyle: { color: '#a9c9d4', fontSize: 11 },
      axisLabel: { color: '#a9c9d4', fontSize: 11 }
    },
    series: [
      {
        name: 'PPM',
        type: 'bar',
        barWidth: '50%',
        data,
        itemStyle: {
          color: (params: any) => {
            const value = params.value as number
            if (value <= 30) {
              return {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: '#4ee6a6' },
                  { offset: 1, color: '#20b98a' }
                ]
              }
            }
            if (value <= 40) {
              return {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: '#ffd52a' },
                  { offset: 1, color: '#d69a0e' }
                ]
              }
            }
            return {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: '#FF6B6B' },
                { offset: 1, color: '#C92A2A' }
              ]
            }
          },
          borderRadius: [4, 4, 0, 0]
        },
        label: {
          show: true,
          position: 'top',
          color: '#dff8ff',
          fontSize: 11,
          fontWeight: 'bold'
        }
      }
    ]
  } as EChartsOption
}


/* =========================
   页面状态与交互
   ========================= */

/** 工艺质量分析：横向柱状图（分类 × 问题数/整改封闭数，合计口径） */
const processQualityRows = [
  {
    name: '工艺分层审核',
    issue: 153,
    closed: 148,
    lines: [
      { name: '造型线', issue: 60, closed: 58 },
      { name: '熔炼线', issue: 46, closed: 45 },
      { name: '清理线', issue: 47, closed: 45 }
    ]
  },
  {
    name: '工艺纪律检查',
    issue: 193,
    closed: 189,
    lines: [
      { name: '造型线', issue: 84, closed: 82 },
      { name: '熔炼线', issue: 42, closed: 42 },
      { name: '清理线', issue: 67, closed: 65 }
    ]
  },
  {
    name: '工艺质量巡查',
    issue: 40,
    closed: 36,
    lines: [
      { name: '造型线', issue: 12, closed: 11 },
      { name: '熔炼线', issue: 15, closed: 14 },
      { name: '清理线', issue: 13, closed: 11 }
    ]
  }
]

function createProcessQualityOption(): EChartsOption {
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        let body = ''
        list.forEach((p: any) => {
          body += `${p.marker}${p.seriesName}: ${p.value}<br/>`
        })
        return `${list[0]?.axisValue ?? ''}<br/>${body}<div style="opacity:.75;margin-top:4px">点击查看详情</div>`
      }
    },
    legend: {
      data: ['问题数', '整改封闭数'],
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      top: 0,
      left: 'center',
      itemWidth: 14,
      itemHeight: 10
    },
    grid: {
      left: 8,
      right: 56,
      top: 32,
      bottom: 28,
      containLabel: true
    },
    xAxis: {
      type: 'value',
      name: '个',
      nameLocation: 'middle',
      nameGap: 22,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11 },
      axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
      axisLabel: { color: '#a9c9d4', fontSize: 11 },
      axisTick: { show: false },
      splitLine: {
        lineStyle: {
          type: 'dashed' as const,
          color: 'rgba(72, 164, 194, 0.24)'
        }
      }
    },
    yAxis: {
      type: 'category',
      data: processQualityRows.map((r) => r.name),
      axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
      axisLabel: { color: '#dff8ff', fontSize: 12 },
      axisTick: { show: false }
    },
    series: [
      {
        name: '问题数',
        type: 'bar',
        barWidth: '32%',
        barGap: '30%',
        data: processQualityRows.map((r) => r.issue),
        cursor: 'pointer',
        label: {
          show: true,
          position: 'right',
          color: '#f4fdff',
          fontSize: 12,
          fontWeight: 700
        },
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#20cfff' },
              { offset: 1, color: '#0284c766' }
            ]
          },
          borderRadius: [0, 4, 4, 0]
        }
      },
      {
        name: '整改封闭数',
        type: 'bar',
        barWidth: '32%',
        data: processQualityRows.map((r) => r.closed),
        cursor: 'pointer',
        label: {
          show: true,
          position: 'right',
          color: '#f4fdff',
          fontSize: 12,
          fontWeight: 700
        },
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#4ee6a6' },
              { offset: 1, color: '#20b98a66' }
            ]
          },
          borderRadius: [0, 4, 4, 0]
        }
      }
    ]
  } as EChartsOption
}

/** 工艺质量分析弹框：分类 → 产线明细 */
const processQualityModalOpen = ref(false)
const processQualityModalRow = ref<(typeof processQualityRows)[number] | null>(null)

function openProcessQualityModal(params: unknown) {
  const p = params as { name?: string; axisValue?: string } | null
  const name = p?.name ?? p?.axisValue
  if (!name) return
  const row = processQualityRows.find((r) => r.name === name)
  if (!row) return
  processQualityModalRow.value = row
  processQualityModalOpen.value = true
}

function closeProcessQualityModal() {
  processQualityModalOpen.value = false
  processQualityModalRow.value = null
}

type YearlyDefectScopeKey = YearlyDefectScope

const yearlyDefectScope = ref<YearlyDefectScopeKey>('factory')
const yearlyDefectSeriesIndex = ref(0)

const yearlyDefectTabs: { key: YearlyDefectScope; label: string }[] = [
  { key: 'factory', label: '分厂' },
  { key: 'series', label: '系列' }
]

const yearlyDefectSubtitle = computed(() => {
  if (yearlyDefectScope.value === 'series') {
    return yearlyDefectSeriesList[yearlyDefectSeriesIndex.value]
  }
  return '分厂'
})

const yearlyDefectPair = computed<YearlyDefectPair>(() => {
  if (yearlyDefectScope.value === 'series') {
    return yearlyDefectSeriesMap[yearlyDefectSeriesList[yearlyDefectSeriesIndex.value]]
  }
  return yearlyDefectFactory
})

const yearlyDefectOption = computed(() =>
  createYearlyDefectOption(yearlyDefectPair.value, yearlyDefectSubtitle.value)
)

/** 系列 Tab 自动轮播 */
const YEARLY_DEFECT_ROTATE_MS = 4000
let yearlyDefectRotateTimer: ReturnType<typeof setInterval> | null = null

function stopYearlyDefectRotate() {
  if (yearlyDefectRotateTimer) {
    clearInterval(yearlyDefectRotateTimer)
    yearlyDefectRotateTimer = null
  }
}

function startYearlyDefectRotate() {
  stopYearlyDefectRotate()
  yearlyDefectRotateTimer = setInterval(() => {
    if (yearlyDefectScope.value === 'series') {
      yearlyDefectSeriesIndex.value =
        (yearlyDefectSeriesIndex.value + 1) % yearlyDefectSeriesList.length
    }
  }, YEARLY_DEFECT_ROTATE_MS)
}

watch(yearlyDefectScope, (scope) => {
  if (scope === 'factory') {
    stopYearlyDefectRotate()
  } else {
    yearlyDefectSeriesIndex.value = 0
    startYearlyDefectRotate()
  }
})

onUnmounted(() => {
  stopYearlyDefectRotate()
})

const productFirstPassPeriod = ref<ProductFirstPassPeriod>('current')
const productFirstPassOption = computed(() =>
  createProductFirstPassOption(productFirstPassPeriod.value)
)
const inspectMetricKey = ref<InspectMetricKey>('rework')
const inspectOption = computed(() => createInspectOption(inspectMetricKey.value))
const productionQualityMetric = ref<ProductionQualityMetric>('defectRate')
const productionQualityOption = computed(() =>
  createProductionQualityOption(productionQualityMetric.value)
)
const zeroPpmPeriod = ref<ZeroPpmPeriod>('current')
const zeroPpmOption = computed(() => createZeroPpmOption(zeroPpmPeriod.value))
const processQualityOption = createProcessQualityOption()
</script>

<template>
  <div class="dashboard-container">
    <DashboardHeader
      title="质量可视化大屏"
      weather="潍坊 18℃ 晴"
      variant="fui"
    />

    <!-- 顶部质量指标栏 -->
    <div class="top-indicators">
      <div
        v-for="item in qualityTopIndicators"
        :key="item.label"
        class="top-indicator-card"
        :class="`tone-${item.tone}`"
      >
        <div class="top-indicator-content">
          <div class="top-indicator-label">{{ item.label }}</div>
          <div class="top-indicator-value">
            {{ item.value }}<span class="top-indicator-unit">{{ item.unit }}</span>
          </div>
        </div>
        <div class="top-indicator-icon" aria-hidden="true">
          <svg width="28" height="28" fill="currentColor" viewBox="0 0 20 20">
            <path
              d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
            />
          </svg>
        </div>
      </div>
    </div>

    <!-- 两行三列：1不良品分析 2年度废品率 3产线质量 / 4主要产品 5零公里 6工艺质量分析 -->
    <div class="dashboard-row dashboard-grid-2x3">
<div class="data-panel">
        <div class="corner-tl"></div>
        <div class="corner-tr"></div>
        <div class="corner-bl"></div>
        <div class="corner-br"></div>
        <div class="panel-header">
          <div class="panel-icon">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fill-rule="evenodd"
                d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
          </div>
          <h3 class="panel-title">不良品分析</h3>
          <div class="tab-buttons">
            <button
              v-for="metric in inspectMetrics"
              :key="metric.key"
              type="button"
              class="tab-button"
              :class="{ active: inspectMetricKey === metric.key }"
              @click="inspectMetricKey = metric.key"
            >
              {{ metric.label }}
            </button>
          </div>
        </div>
        <div class="chart-area">
          <EChart :option="inspectOption" />
        </div>
      </div>

<div class="data-panel">
        <div class="corner-tl"></div>
        <div class="corner-tr"></div>
        <div class="corner-bl"></div>
        <div class="corner-br"></div>
        <div class="panel-header">
          <div class="panel-icon">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fill-rule="evenodd"
                d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 9.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
          </div>
          <h3 class="panel-title">年度废品率</h3>
          <div class="tab-buttons">
            <button
              v-for="tab in yearlyDefectTabs"
              :key="tab.key"
              type="button"
              class="tab-button"
              :class="{ active: yearlyDefectScope === tab.key }"
              @click="yearlyDefectScope = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div class="chart-area defect-chart-area">
          <EChart :option="yearlyDefectOption" />
        </div>
      </div>

<div class="data-panel">
        <div class="corner-tl"></div>
        <div class="corner-tr"></div>
        <div class="corner-bl"></div>
        <div class="corner-br"></div>
        <div class="panel-header">
          <div class="panel-icon">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fill-rule="evenodd"
                d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
          </div>
          <h3 class="panel-title">产线质量分析</h3>
          <div class="tab-buttons">
            <button
              v-for="tab in productionQualityTabs"
              :key="tab.key"
              type="button"
              class="tab-button"
              :class="{ active: productionQualityMetric === tab.key }"
              @click="productionQualityMetric = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div class="chart-container">
          <div class="chart-area">
            <EChart :option="productionQualityOption" />
          </div>
        </div>
      </div>

<div class="data-panel">
        <div class="corner-tl"></div>
        <div class="corner-tr"></div>
        <div class="corner-bl"></div>
        <div class="corner-br"></div>
        <div class="panel-header">
          <div class="panel-icon">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fill-rule="evenodd"
                d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
          </div>
          <h3 class="panel-title">主要产品质量情况</h3>
          <div class="tab-buttons">
            <button
              v-for="tab in mainProductTabs"
              :key="tab.key"
              type="button"
              class="tab-button"
              :class="{ active: mainProductMetricKey === tab.key }"
              @click="mainProductMetricKey = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div class="product-table-wrap">
          <div class="product-table-head">
            <span>排名</span>
            <span>产品件号</span>
            <span>产品系列</span>
            <span>毛坯名称</span>
            <span>{{ mainProductMetricKey === 'inner' ? '内部废品率' : '返工返修率' }}</span>
          </div>
          <div class="product-table-viewport">
            <!-- 双份数据无缝循环上滚；key 绑定 Tab，切换时重置滚动 -->
            <div :key="mainProductMetricKey" class="product-table-track">
              <div
                v-for="(row, index) in productScrollRows"
                :key="`${mainProductMetricKey}-${row.partNo}-${index}`"
                class="product-table-row"
                :class="{ ghost: index >= mainProductDisplayRows.length }"
              >
                <span class="rank">{{ row.rank }}</span>
                <span>{{ row.partNo }}</span>
                <span>{{ row.series }}</span>
                <span>{{ row.blankName }}</span>
                <span class="rate" :class="row.rateClass">{{ row.rate }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

<div class="data-panel">
        <div class="corner-tl"></div>
        <div class="corner-tr"></div>
        <div class="corner-bl"></div>
        <div class="corner-br"></div>
        <div class="panel-header">
          <div class="panel-icon">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fill-rule="evenodd"
                d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
          </div>
          <h3 class="panel-title">生产零公里PPM</h3>
          <div class="tab-buttons">
            <button
              type="button"
              class="tab-button"
              :class="{ active: zeroPpmPeriod === 'current' }"
              @click="zeroPpmPeriod = 'current'"
            >
              今年
            </button>
            <button
              type="button"
              class="tab-button"
              :class="{ active: zeroPpmPeriod === 'last' }"
              @click="zeroPpmPeriod = 'last'"
            >
              去年
            </button>
          </div>
        </div>
        <div class="chart-area">
          <EChart :option="zeroPpmOption" />
        </div>
      </div>


      <div class="data-panel">
        <div class="corner-tl"></div>
        <div class="corner-tr"></div>
        <div class="corner-bl"></div>
        <div class="corner-br"></div>
        <div class="panel-header">
          <div class="panel-icon">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fill-rule="evenodd"
                d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 9.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
          </div>
          <h3 class="panel-title">工艺质量分析</h3>
        </div>
        <div class="chart-area">
          <EChart :option="processQualityOption" @click="openProcessQualityModal" />
        </div>
      </div>
    </div>

    <!-- 工艺质量分析：点击柱 → 各产线问题数/整改封闭数 -->
    <Teleport to="body">
      <div
        v-if="processQualityModalOpen && processQualityModalRow"
        class="defect-modal-mask"
        @click.self="closeProcessQualityModal"
      >
        <div class="defect-modal" role="dialog" aria-modal="true">
          <div class="defect-modal-corner tl"></div>
          <div class="defect-modal-corner tr"></div>
          <div class="defect-modal-corner bl"></div>
          <div class="defect-modal-corner br"></div>

          <button
            type="button"
            class="defect-modal-close"
            aria-label="关闭"
            @click="closeProcessQualityModal"
          >
            ×
          </button>

          <div class="defect-modal-header">
            <h3 class="defect-modal-title">
              {{ processQualityModalRow.name }} · 产线明细
            </h3>
          </div>

          <div class="defect-modal-body">
            <div class="defect-modal-stats">
              <div class="stat-card">
                <span class="stat-label">合计问题数</span>
                <span class="stat-value accent">{{ processQualityModalRow.issue }}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">合计整改封闭数</span>
                <span class="stat-value">{{ processQualityModalRow.closed }}</span>
              </div>
              <div class="stat-card">
                <span class="stat-label">闭环率</span>
                <span class="stat-value accent">
                  {{ processQualityModalRow.issue ? ((processQualityModalRow.closed / processQualityModalRow.issue) * 100).toFixed(1) : '0.0' }}%
                </span>
              </div>
            </div>

            <div class="defect-modal-meta">
              <span>口径：造型 / 熔炼 / 清理三产线汇总</span>
            </div>

            <div class="defect-modal-table-wrap">
              <table class="defect-modal-table">
                <thead>
                  <tr>
                    <th>产线</th>
                    <th>问题数</th>
                    <th>整改封闭数</th>
                    <th>闭环率</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="line in processQualityModalRow.lines" :key="line.name">
                    <td>{{ line.name }}</td>
                    <td class="num">{{ line.issue }}</td>
                    <td class="num">{{ line.closed }}</td>
                    <td class="num accent">
                      {{ line.issue ? ((line.closed / line.issue) * 100).toFixed(1) : '0.0' }}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style src="./dashboard-common.css"></style>
<style scoped>
.dashboard-container {
  width: 100%;
  min-height: calc(100vh - 132px) !important;
  padding: 10px !important;
  box-sizing: border-box;
  position: relative;
  overflow-y: auto;
  /* 背景沿用生产 / 设备可视化大屏 */
  color: #dff8ff !important;
  background-color: #041019 !important;
  background-image:
    radial-gradient(circle at 18% 12%, rgba(0, 166, 216, 0.12), transparent 27%),
    radial-gradient(circle at 82% 78%, rgba(0, 119, 177, 0.1), transparent 31%),
    linear-gradient(rgba(35, 146, 177, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(35, 146, 177, 0.055) 1px, transparent 1px) !important;
  background-size: auto, auto, 32px 32px, 32px 32px;
  box-shadow: inset 0 0 80px rgba(0, 0, 0, 0.46) !important;
  font-family: 'DIN Alternate', 'Bahnschrift', 'Segoe UI', sans-serif;
}



/* 网格布局：默认三列；质量大屏为两行三列 */
.dashboard-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px !important;
  margin-bottom: 15px;
}

.dashboard-row.dashboard-grid-2x3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: minmax(0, 1fr);
}

.dashboard-row.two-columns {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
}

.dashboard-row.wide-columns {
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
}

/* 年度废品率图区域 */
.defect-chart-area {
  min-height: 0;
  flex: 1;
}

/* 废品率明细弹窗 */
.defect-modal-mask {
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

.defect-modal {
  position: relative;
  width: min(720px, 94vw);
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

.defect-modal::before,
.defect-modal::after {
  content: '';
  position: absolute;
  left: 12%;
  right: 12%;
  height: 2px;
  pointer-events: none;
}

.defect-modal::before {
  top: 0;
  background: linear-gradient(90deg, transparent, #18d2ff, transparent);
  box-shadow: 0 0 10px rgba(24, 210, 255, 0.85);
}

.defect-modal::after {
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(24, 210, 255, 0.55), transparent);
}

.defect-modal-corner {
  position: absolute;
  width: 18px;
  height: 18px;
  z-index: 2;
  pointer-events: none;
}

.defect-modal-corner.tl {
  top: -1px;
  left: -1px;
  border-top: 3px solid #1bd5ff;
  border-left: 3px solid #1bd5ff;
}

.defect-modal-corner.tr {
  top: -1px;
  right: -1px;
  border-top: 3px solid #1bd5ff;
  border-right: 3px solid #1bd5ff;
}

.defect-modal-corner.bl {
  bottom: -1px;
  left: -1px;
  border-bottom: 3px solid #1bd5ff;
  border-left: 3px solid #1bd5ff;
}

.defect-modal-corner.br {
  bottom: -1px;
  right: -1px;
  border-bottom: 3px solid #1bd5ff;
  border-right: 3px solid #1bd5ff;
}

.defect-modal-close {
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

.defect-modal-close:hover {
  color: #fff;
  text-shadow: 0 0 8px rgba(24, 210, 255, 0.9);
}

.defect-modal-header {
  flex-shrink: 0;
  padding: 22px 48px 12px;
  text-align: center;
}

.defect-modal-title {
  margin: 0;
  display: inline-block;
  padding-bottom: 10px;
  color: #f4fdff;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 2px;
  text-shadow: 0 0 14px rgba(31, 204, 255, 0.35);
}

.defect-modal-title::after {
  content: '';
  display: block;
  width: 64px;
  height: 3px;
  margin: 10px auto 0;
  background: #ffd91a;
  box-shadow: 0 0 10px rgba(255, 217, 26, 0.75);
}

.defect-modal-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 28px 28px;
}

.defect-modal-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.stat-card {
  padding: 12px;
  text-align: center;
  background: rgba(6, 40, 58, 0.78);
  border: 1px solid rgba(0, 190, 235, 0.32);
  border-radius: 4px;
}

.stat-label {
  display: block;
  margin-bottom: 6px;
  color: #a9c9d4;
  font-size: 12px;
}

.stat-value {
  display: block;
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.stat-value.accent {
  color: #ffd91a;
  text-shadow: 0 0 10px rgba(255, 217, 26, 0.3);
}

.defect-modal-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: #a9c9d4;
  font-size: 13px;
}

.series-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 4px;
  border: 2px solid;
  border-radius: 2px;
  vertical-align: middle;
}

.defect-modal-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid rgba(0, 190, 235, 0.28);
  border-radius: 2px;
}

.defect-modal-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.defect-modal-table th,
.defect-modal-table td {
  padding: 12px 10px;
  text-align: center;
  white-space: nowrap;
}

.defect-modal-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(0, 160, 210, 0.45), rgba(0, 100, 150, 0.35));
  color: #f4fdff;
  font-weight: 600;
  border-bottom: 1px solid rgba(0, 200, 240, 0.45);
}

.defect-modal-table tbody td {
  background: rgba(6, 40, 58, 0.72);
  color: #dff8ff;
  border-bottom: 1px solid rgba(0, 150, 190, 0.18);
}

.defect-modal-table tbody tr:nth-child(odd) td {
  background: rgba(10, 52, 74, 0.78);
}

.defect-modal-table .num {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.defect-modal-table .num.accent {
  color: #ffd91a;
}

.defect-modal-table-wrap::-webkit-scrollbar {
  width: 6px;
}

.defect-modal-table-wrap::-webkit-scrollbar-thumb {
  background: rgba(26, 202, 242, 0.55);
  border-radius: 3px;
}

/* 数据面板：沿用生产 / 设备可视化大屏 */
.dashboard-container .data-panel {
  height: 360px !important;
  min-height: 360px !important;
  max-height: 360px !important;
  box-sizing: border-box !important;
  color: #dff8ff !important;
  background-color: #061821 !important;
  background-image:
    linear-gradient(180deg, rgba(8, 35, 47, 0.96), rgba(5, 23, 32, 0.97)),
    linear-gradient(90deg, rgba(0, 184, 226, 0.035), transparent 32%) !important;
  border: 1px solid rgba(0, 191, 235, 0.48) !important;
  border-radius: 2px !important;
  padding: 12px 14px !important;
  box-shadow:
    inset 0 0 24px rgba(0, 157, 205, 0.055),
    0 0 12px rgba(0, 0, 0, 0.24) !important;
  display: flex;
  flex-direction: column;
  position: relative;
  /* 与其他滨海大屏模块高度一致 */
  height: 360px;
  overflow: hidden;
  box-sizing: border-box;
}

.dashboard-container .data-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14px;
  width: 74px;
  height: 2px;
  background: #18d2ff;
  box-shadow: 0 0 8px rgba(24, 210, 255, 0.9);
}

.dashboard-container .data-panel::after {
  content: '';
  position: absolute;
  right: -1px;
  bottom: 14px;
  width: 3px;
  height: 42px;
  background: linear-gradient(180deg, transparent, #18d2ff, transparent);
  opacity: 0.75;
}

.dashboard-container .data-panel > .panel-header {
  display: flex;
  align-items: center;
  width: 100%;
  overflow: hidden;
  flex-shrink: 0;
  min-height: 34px;
  margin-bottom: 10px !important;
  padding-bottom: 8px !important;
  border-bottom: 1px dashed rgba(0, 185, 226, 0.34) !important;
}

.dashboard-container .data-panel .panel-icon {
  display: flex !important;
  width: 28px;
  height: 28px;
  margin-right: 9px;
  align-items: center;
  justify-content: center;
  color: #40e3ff;
  background: rgba(0, 176, 220, 0.14);
  border: 1px solid rgba(35, 211, 255, 0.48);
  border-radius: 2px;
  box-shadow: inset 0 0 10px rgba(35, 211, 255, 0.12);
}

.dashboard-container .data-panel .panel-title {
  display: inline-block;
  margin: 0;
  padding: 0;
  color: #f4fdff !important;
  background: transparent !important;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1px;
  text-shadow: 0 0 8px rgba(31, 204, 255, 0.25);
  flex: 1;
}

.dashboard-container .data-panel .panel-title::after {
  content: '';
  display: inline-block;
  width: 28px;
  height: 1px;
  margin-left: 10px;
  vertical-align: middle;
  background: linear-gradient(90deg, #17cfff, transparent);
}

/* data-panel 角装饰 */
.dashboard-container .data-panel .corner-tl,
.dashboard-container .data-panel .corner-tr,
.dashboard-container .data-panel .corner-bl,
.dashboard-container .data-panel .corner-br {
  display: block !important;
  position: absolute;
  width: 14px;
  height: 14px;
  border-color: #1bd5ff !important;
  filter: drop-shadow(0 0 4px rgba(27, 213, 255, 0.75));
  z-index: 10;
}

.corner-tl {
  top: 0;
  left: 0;
  border-top: 2px solid #1bd5ff;
  border-left: 2px solid #1bd5ff;
}

.corner-tr {
  top: 0;
  right: 0;
  border-top: 2px solid #1bd5ff;
  border-right: 2px solid #1bd5ff;
}

.corner-bl {
  bottom: 0;
  left: 0;
  border-bottom: 2px solid #1bd5ff;
  border-left: 2px solid #1bd5ff;
}

.corner-br {
  bottom: 0;
  right: 0;
  border-bottom: 2px solid #1bd5ff;
  border-right: 2px solid #1bd5ff;
}

/* 废品率表格样式 */
.defect-rate-table {
  font-family: 'Microsoft YaHei', 'Source Han Sans CN', sans-serif;
  flex: 1;
  min-height: 0;
  color: #cde7ee;
}

.table-header {
  background: rgba(0, 143, 184, 0.17) !important;
  margin-bottom: 4px;
}

.header-row {
  display: grid;
  grid-template-columns: 80px 1fr 1fr;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(0, 192, 235, 0.44);
}

.header-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}

.column-title {
  color: #75dff7;
  font-size: 14px;
  font-weight: bold;
  text-align: center;
  line-height: 1.2;
}

.table-body {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.data-row {
  display: grid;
  grid-template-columns: 80px 1fr 1fr;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(0, 154, 197, 0.16);
  transition: background-color 0.2s ease;
}

.data-row:nth-child(odd) {
  background: rgba(7, 36, 48, 0.5);
}

.data-row:hover {
  background: rgba(0, 169, 215, 0.13);
}

.product-label {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding-left: 8px;
}

.product-name {
  color: #cde7ee;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.2;
  text-align: center;
}

.data-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
}

.rate-value {
  color: #f4fdff;
  font-weight: 700;
  font-family: 'DIN Alternate', 'Source Han Sans CN', sans-serif;
  font-size: 16px;
  text-shadow: 0 0 8px rgba(31, 204, 255, 0.25);
}

/* 切换按钮样式：与成本/设备大屏一致（分段拼接，无 gap） */
.tab-buttons {
  display: flex;
  margin-left: auto;
  flex-shrink: 0;
}

.tab-button {
  background: rgba(4, 24, 33, 0.88);
  border: 1px solid rgba(0, 184, 225, 0.4);
  color: #9cc8d5;
  font-size: 12px;
  padding: 6px 12px;
  cursor: pointer;
  transition: all 0.3s;
  white-space: nowrap;
}

.tab-button:first-child {
  border-radius: 4px 0 0 4px;
}

.tab-button:last-child {
  border-radius: 0 4px 4px 0;
}

.tab-button.active {
  background: linear-gradient(180deg, rgba(0, 177, 220, 0.46), rgba(0, 101, 135, 0.34));
  border-color: #26d5ff;
  color: #effcff;
  box-shadow: inset 0 0 10px rgba(38, 213, 255, 0.18);
}

.tab-button:hover {
  color: #effcff;
  background: linear-gradient(180deg, rgba(0, 177, 220, 0.46), rgba(0, 101, 135, 0.34));
  border-color: #26d5ff;
}

/* 主要产品质量情况：表头固定 + 内容自动上滚 */
.product-table-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border: 1px solid rgba(0, 190, 235, 0.22);
  border-radius: 2px;
}

.product-table-head {
  display: grid;
  grid-template-columns: 0.55fr 1.2fr 0.9fr 1.2fr 0.95fr;
  flex-shrink: 0;
  background: rgba(0, 143, 184, 0.28);
  border-bottom: 1px solid rgba(0, 192, 235, 0.44);
}

.product-table-head span {
  padding: 9px 4px;
  color: #75dff7;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
}

.product-table-viewport {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
}

.product-table-track {
  will-change: transform;
  animation: product-table-scroll 60s linear infinite;
}

.product-table-wrap:hover .product-table-track {
  animation-play-state: paused;
}

@keyframes product-table-scroll {
  0% {
    transform: translateY(0);
  }
  100% {
    /* 双份数据，滚完第一份回到起点 */
    transform: translateY(-50%);
  }
}

.product-table-row {
  display: grid;
  grid-template-columns: 0.55fr 1.2fr 0.9fr 1.2fr 0.95fr;
  align-items: center;
  border-bottom: 1px solid rgba(0, 154, 197, 0.16);
  background: rgba(5, 27, 37, 0.72);
}

.product-table-row:nth-child(even) {
  background: rgba(7, 36, 48, 0.78);
}

.product-table-row:hover {
  background: rgba(0, 169, 215, 0.13);
}

.product-table-row span {
  padding: 9px 4px;
  color: #cde7ee;
  font-size: 12px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.product-table-row .rate {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.product-table-row .rate.inner {
  color: #31d7ff;
}

.product-table-row .rate.repair {
  color: #ffd52a;
}

.product-table-row .rank {
  color: #ffd91a;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .product-table-track {
    animation: none;
  }
}

.dashboard-container .tab-button {
  color: #9cc8d5 !important;
  background: rgba(4, 24, 33, 0.88) !important;
  border: 1px solid rgba(0, 184, 225, 0.4) !important;
  padding: 6px 12px !important;
  border-radius: 0 !important;
  font-size: 12px !important;
  cursor: pointer;
  transition: all 0.3s ease;
  text-align: center;
  white-space: nowrap;
}

.dashboard-container .tab-button:first-child {
  border-radius: 4px 0 0 4px !important;
}

.dashboard-container .tab-button:last-child {
  border-radius: 0 4px 4px 0 !important;
}

.dashboard-container .tab-button:hover,
.dashboard-container .tab-button.active {
  color: #effcff !important;
  background: linear-gradient(180deg, rgba(0, 177, 220, 0.46), rgba(0, 101, 135, 0.34)) !important;
  border-color: #26d5ff !important;
  box-shadow: inset 0 0 10px rgba(38, 213, 255, 0.18);
}

.dashboard-container .tab-buttons {
  display: flex !important;
  margin-left: auto !important;
  flex-shrink: 0 !important;
  gap: 0 !important;
}

/* 质量指标tab样式 */
.quality-indicator-tabs {
  display: flex;
  justify-content: center;
  gap: 8px;
  padding: 8px 0;
  flex-wrap: wrap;
  margin-top: auto;
  flex-shrink: 0;
}

/* 图表容器 */
.chart-container {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  position: relative;
}

.chart-area {
  flex: 1;
  min-height: 0;
  width: 100%;
}

@media (max-width: 1200px) {
  .dashboard-row,
  .dashboard-row.two-columns,
  .dashboard-row.wide-columns,
  .dashboard-row.dashboard-grid-2x3 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
