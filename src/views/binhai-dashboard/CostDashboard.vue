<script setup lang="ts">

import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts'

import EChart from '@/components/EChart.vue'
import DashboardHeader from '@/views/dashboard/DashboardHeader.vue'
import type { EChartsOption } from 'echarts'

/* =========================
   页面静态数据
   ========================= */
/** 成本可视化大屏静态数据 */

interface KpiIconPath {
  d: string
  fillRule?: 'evenodd' | 'nonzero'
}

type RateTone = 'up' | 'down'

interface KpiCard {
  title: string
  value: string
  unit?: string
  mom: string
  momTone: RateTone
  yoy: string
  yoyTone: RateTone
  paths: KpiIconPath[]
}

interface PieDatum {
  name: string
  value: number
  color: string
}

const coinPaths: KpiIconPath[] = [
  {
    d: 'M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z'
  },
  {
    d: 'M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z',
    fillRule: 'evenodd'
  }
]

const starPaths: KpiIconPath[] = [
  { d: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z' }
]

const calendarPaths: KpiIconPath[] = [
  {
    d: 'M9 11H7v6h2v-6zm4 0h-2v6h2v-6zm4 0h-2v6h2v-6zm2.5-9H19V1h-2v1H7V1H5v1H4.5C3.11 2 2 3.11 2 4.5v15C2 20.89 3.11 22 4.5 22h15c1.39 0 2.5-1.11 2.5-2.5v-15C22 3.11 20.89 2 19.5 2z'
  }
]

const listPaths: KpiIconPath[] = [
  {
    d: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z'
  }
]

const checkPaths: KpiIconPath[] = [
  { d: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z' }
]

/** 顶部指标：单位均为元/吨，环比 + 同比（参考成本管理大屏） */
const kpiCards: KpiCard[] = [
  { title: '年单位成本', value: '11511', unit: '元/吨', mom: '-3.92%', momTone: 'down', yoy: '-14.60%', yoyTone: 'down', paths: coinPaths },
  { title: '月单位成本', value: '10996', unit: '元/吨', mom: '-7.44%', momTone: 'down', yoy: '-11.26%', yoyTone: 'down', paths: starPaths },
  { title: '原材料成本', value: '3427', unit: '元/吨', mom: '-13.08%', momTone: 'down', yoy: '-21.04%', yoyTone: 'down', paths: calendarPaths },
  { title: '辅助材料成本', value: '1929', unit: '元/吨', mom: '+14.02%', momTone: 'up', yoy: '+31.27%', yoyTone: 'up', paths: listPaths },
  { title: '燃动力成本', value: '1631', unit: '元/吨', mom: '-1.05%', momTone: 'down', yoy: '-25.74%', yoyTone: 'down', paths: checkPaths },
  { title: '废品损失成本', value: '145', unit: '元/吨', mom: '-22.58%', momTone: 'down', yoy: '-42.48%', yoyTone: 'down', paths: calendarPaths },
  { title: '设备维修成本', value: '201', unit: '元/吨', mom: '-10.44%', momTone: 'down', yoy: '+5.65%', yoyTone: 'up', paths: starPaths },
  { title: '工具工装成本', value: '430', unit: '元/吨', mom: '+168.78%', momTone: 'up', yoy: '+181.71%', yoyTone: 'up', paths: listPaths },
  { title: '机物料成本', value: '31', unit: '元/吨', mom: '+105.59%', momTone: 'up', yoy: '+119.84%', yoyTone: 'up', paths: listPaths },
  { title: '低值易耗成本', value: '53', unit: '元/吨', mom: '-2.12%', momTone: 'down', yoy: '-3.01%', yoyTone: 'down', paths: listPaths }
]

/** 单位产品制造成本：近六年（含今年），元/吨 */
function createUnitManufacturingYears(): string[] {
  const currentYear = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, index) => String(currentYear - 5 + index))
}

const unitManufacturingData = {
  years: createUnitManufacturingYears(),
  // 静态演示数据：按年份从旧到新
  manufacturing: [2200, 2350, 2280, 2420, 2380, 2450],
  controllable: [1850, 1920, 1880, 1950, 1920, 1980]
}

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

/** 科目月度成本：下拉科目 + 今年/去年 月度序列（元/吨） */
const subjectOptions = [
  { key: 'material', label: '机物料成本' },
  { key: 'raw', label: '原材料成本' },
  { key: 'aux', label: '辅助材料成本' },
  { key: 'energy', label: '燃动力成本' },
  { key: 'repair', label: '设备维修成本' },
  { key: 'scrap', label: '废品损失成本' },
  { key: 'tooling', label: '工具工装成本' },
  { key: 'lowValue', label: '低值易耗成本' }
] as const

type SubjectKey = (typeof subjectOptions)[number]['key']

const subjectMonthlyData: Record<
  SubjectKey,
  { target: number; current: number[]; last: number[] }
> = {
  material: {
    target: 30,
    current: [28, 31, 29, 32, 30, 33, 31, 30, 29, 32, 31, 30],
    last: [25, 26, 24, 27, 25, 26, 24, 25, 26, 24, 25, 26]
  },
  raw: {
    target: 3500,
    current: [3380, 3450, 3400, 3480, 3420, 3510, 3460, 3430, 3400, 3490, 3440, 3420],
    last: [4200, 4380, 4250, 4410, 4300, 4360, 4280, 4350, 4400, 4320, 4370, 4340]
  },
  aux: {
    target: 1800,
    current: [1750, 1880, 1820, 1920, 1860, 1950, 1890, 1840, 1800, 1930, 1870, 1830],
    last: [1400, 1450, 1380, 1500, 1420, 1480, 1390, 1440, 1470, 1410, 1460, 1430]
  },
  energy: {
    target: 1700,
    current: [1650, 1720, 1680, 1750, 1700, 1780, 1730, 1690, 1660, 1760, 1710, 1670],
    last: [2100, 2250, 2150, 2300, 2180, 2280, 2160, 2240, 2290, 2170, 2260, 2210]
  },
  repair: {
    target: 190,
    current: [185, 195, 188, 205, 198, 210, 200, 192, 186, 208, 196, 190],
    last: [175, 182, 178, 188, 180, 185, 176, 183, 187, 179, 184, 181]
  },
  scrap: {
    target: 150,
    current: [142, 155, 148, 160, 152, 165, 158, 150, 145, 162, 154, 148],
    last: [240, 255, 245, 260, 248, 265, 252, 244, 240, 258, 250, 246]
  },
  tooling: {
    target: 400,
    current: [380, 420, 400, 450, 430, 470, 440, 410, 390, 460, 425, 405],
    last: [140, 155, 145, 160, 148, 165, 152, 142, 138, 158, 150, 146]
  },
  lowValue: {
    target: 55,
    current: [52, 56, 54, 58, 55, 60, 57, 54, 53, 59, 56, 55],
    last: [54, 57, 55, 59, 56, 61, 58, 55, 54, 60, 57, 56]
  }
}

/** 月成本趋势：今年 / 去年（tab 切换，默认今年） */
const monthlyTrendData = {
  current: [11800, 12200, 11500, 12000, 11600, 12100, 11900, 12300, 11700, 12400, 11850, 12250],
  last: [12500, 12800, 12100, 12600, 12300, 12700, 12400, 12900, 12200, 13000, 12550, 12850],
  averageLine: 12000,
  averageLabel: '平均: 12000'
}

/** 产线成本分析：纵轴产线，横轴元/吨；按月切换演示数据 */
const lineCostLines = ['造型', '熔炼', '清理'] as const

/** 当年 1–12 月下拉选项 */
function createYearMonthOptions(): { value: number; label: string }[] {
  const year = new Date().getFullYear()
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    return {
      value: month,
      label: `${year}-${String(month).padStart(2, '0')}`
    }
  })
}

const yearMonthOptions = createYearMonthOptions()
const currentMonth = new Date().getMonth() + 1

/** 演示：不同月份的产线成本（元/吨） */
const lineCostByMonth: Record<number, number[]> = {
  1: [4100, 5600, 2000],
  2: [4150, 5700, 2050],
  3: [4200, 5800, 2100],
  4: [4050, 5550, 1980],
  5: [4300, 5900, 2150],
  6: [4250, 5750, 2080],
  7: [4180, 5820, 2120],
  8: [4350, 5950, 2200],
  9: [4220, 5780, 2060],
  10: [4120, 5650, 2020],
  11: [4280, 5880, 2140],
  12: [4320, 5920, 2180]
}

/** 弹框：产线 × 月份 × 成本项 — 读取导入页 mes_cost_line_data.subjects */
const LINE_COST_STORAGE_KEY = 'mes_cost_line_data'

const defaultLineSubjectCostByLine: Record<string, { name: string; value: number }[]> = {
  造型: [
    { name: '原材料成本', value: 1680 },
    { name: '辅助材料成本', value: 820 },
    { name: '燃动力成本', value: 650 },
    { name: '设备维修成本', value: 380 },
    { name: '废品损失成本', value: 210 },
    { name: '工具工装成本', value: 260 },
    { name: '机物料成本', value: 120 },
    { name: '低值易耗成本', value: 80 }
  ],
  熔炼: [
    { name: '原材料成本', value: 2860 },
    { name: '辅助材料成本', value: 980 },
    { name: '燃动力成本', value: 1120 },
    { name: '设备维修成本', value: 320 },
    { name: '废品损失成本', value: 180 },
    { name: '工具工装成本', value: 140 },
    { name: '机物料成本', value: 65 },
    { name: '低值易耗成本', value: 35 }
  ],
  清理: [
    { name: '原材料成本', value: 520 },
    { name: '辅助材料成本', value: 360 },
    { name: '燃动力成本', value: 280 },
    { name: '设备维修成本', value: 410 },
    { name: '废品损失成本', value: 240 },
    { name: '工具工装成本', value: 150 },
    { name: '机物料成本', value: 95 },
    { name: '低值易耗成本', value: 45 }
  ]
}

/** 按产线 + 年月读取成本项；无数据回退演示 */
function loadLineSubjectCost(
  line: string,
  monthIndex: number
): { name: string; value: number }[] {
  try {
    const raw = localStorage.getItem(LINE_COST_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as {
        subjects?: Record<string, Record<string, Record<string, number>>>
      }
      const year = new Date().getFullYear()
      const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`
      const map = parsed.subjects?.[key]?.[line]
      if (map && Object.keys(map).length) {
        return Object.entries(map).map(([name, value]) => ({ name, value }))
      }
      // 兼容任意年：找最近有该产线数据的月
      const subjects = parsed.subjects
      if (subjects) {
        const keys = Object.keys(subjects).sort().reverse()
        for (const k of keys) {
          const m = subjects[k]?.[line]
          if (m && Object.keys(m).length) {
            return Object.entries(m).map(([name, value]) => ({ name, value }))
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return defaultLineSubjectCostByLine[line] ?? []
}

/** 成本占比分析：科目成本（今年 / 去年），单位元/吨 */
const subjectCostCurrent: PieDatum[] = [
  { name: '原材料成本', value: 3427, color: '#20cfff' },
  { name: '辅助材料成本', value: 1929, color: '#4ee6a6' },
  { name: '燃动力成本', value: 1631, color: '#ffd52a' },
  { name: '设备维修成本', value: 201, color: '#9b8cff' },
  { name: '废品损失成本', value: 145, color: '#ff4f8b' },
  { name: '工具工装成本', value: 430, color: '#35e4ff' },
  { name: '低值易耗成本', value: 53, color: '#ff8a65' },
  { name: '机物料成本', value: 31, color: '#7dd3fc' }
]

const subjectCostLast: PieDatum[] = [
  { name: '原材料成本', value: 4340, color: '#20cfff' },
  { name: '辅助材料成本', value: 1473, color: '#4ee6a6' },
  { name: '燃动力成本', value: 2197, color: '#ffd52a' },
  { name: '设备维修成本', value: 190, color: '#9b8cff' },
  { name: '废品损失成本', value: 252, color: '#ff4f8b' },
  { name: '工具工装成本', value: 152, color: '#35e4ff' },
  { name: '低值易耗成本', value: 55, color: '#ff8a65' },
  { name: '机物料成本', value: 15, color: '#7dd3fc' }
]

/** 吨均废品损失（元/吨）：迁自质量大屏；今年只画到上个月 */
const scrapLossCurrentYear = new Date().getFullYear()
/** 上个月（0-based）；今年只展示到上个月 */
const scrapLossLastCompletedMonthIndex = new Date().getMonth() - 1

function mockScrapLossYear(year: number): number[] {
  return months.map((_, index) => {
    const seed = year * 100 + index * 13 + 7
    return 118 + ((seed * 17) % 40)
  })
}

const scrapLossByYear: Record<number, number[]> = {
  [scrapLossCurrentYear]: mockScrapLossYear(scrapLossCurrentYear),
  [scrapLossCurrentYear - 1]: mockScrapLossYear(scrapLossCurrentYear - 1)
}

/* =========================
   ECharts 配置（深色底，对齐生产可视化大屏）
   ========================= */
const tooltipBase = {
  backgroundColor: 'rgba(6, 24, 33, 0.94)',
  borderColor: 'rgba(0, 191, 235, 0.48)',
  textStyle: { color: '#dff8ff' }
}

const categoryAxis = {
  type: 'category' as const,
  axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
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
      color: 'rgba(0, 154, 197, 0.28)'
    }
  },
  axisLabel: { color: '#a9c9d4', fontSize: 10 }
}

/** 单位产品制造成本：近六年单吨制造成本 + 单吨可控成本 */
function createUnitManufacturingOption(): EChartsOption {
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis'
    },
    legend: {
      data: ['单吨可控成本', '单吨制造成本'],
      textStyle: { color: '#a9c9d4', fontSize: 12 },
      top: 0,
      itemWidth: 14,
      itemHeight: 14
    },
    grid: {
      left: '5%',
      right: '5%',
      bottom: '12%',
      top: '18%',
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: unitManufacturingData.years,
      axisLabel: { color: '#a9c9d4', fontSize: 11 }
    },
    yAxis: {
      ...valueAxis,
      name: '元/吨',
      nameTextStyle: { color: '#a9c9d4', fontSize: 11 }
    },
    series: [
      {
        name: '单吨制造成本',
        type: 'bar',
        barWidth: '42%',
        data: unitManufacturingData.manufacturing,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: '#20cfff' },
              { offset: 1, color: '#0284c7' }
            ]
          },
          borderRadius: [4, 4, 0, 0]
        }
      },
      {
        name: '单吨可控成本',
        type: 'line',
        data: unitManufacturingData.controllable,
        lineStyle: {
          width: 3,
          color: '#4ee6a6'
        },
        itemStyle: {
          color: '#4ee6a6',
          borderWidth: 2,
          borderColor: '#061821'
        },
        smooth: true
      }
    ]
  } as EChartsOption
}

/** 月成本趋势：今年 / 去年单系列柱状 + 目标值虚线 */
function createMonthlyTrendOption(period: 'current' | 'last'): EChartsOption {
  const currentYear = new Date().getFullYear()
  const isCurrent = period === 'current'
  const yearLabel = isCurrent ? currentYear : currentYear - 1
  const seriesData = isCurrent ? monthlyTrendData.current : monthlyTrendData.last
  const targetLine = months.map(() => monthlyTrendData.averageLine)
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const lines = list.map((p: any) => `${p.seriesName}：${p.value} 元/吨`)
        return `${list[0]?.name ?? ''}<br/>${lines.join('<br/>')}`
      }
    },
    legend: {
      data: ['目标值'],
      textStyle: { color: '#a9c9d4', fontSize: 12 },
      top: 0,
      itemWidth: 16,
      itemHeight: 10,
      itemGap: 16
    },
    grid: {
      left: '8%',
      right: '4%',
      bottom: '8%',
      top: '16%',
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: months
    },
    yAxis: {
      ...valueAxis,
      name: '元/吨',
      nameTextStyle: { color: '#a9c9d4', fontSize: 11 }
    },
    series: [
      {
        name: `${yearLabel}年`,
        type: 'bar',
        barWidth: '45%',
        data: seriesData,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: isCurrent
              ? [
                  { offset: 0, color: '#20cfff' },
                  { offset: 1, color: '#0284c7' }
                ]
              : [
                  { offset: 0, color: '#4ee6a6' },
                  { offset: 1, color: '#3ba8a0' }
                ]
          },
          borderRadius: [4, 4, 0, 0]
        }
      },
      {
        name: '目标值',
        type: 'line',
        data: targetLine,
        symbol: 'none',
        z: 3,
        lineStyle: {
          color: '#ffd52a',
          width: 2,
          type: 'dashed'
        },
        itemStyle: { color: '#ffd52a' }
      }
    ]
  } as EChartsOption
}

/** 产线成本分析：横向柱状图（纵轴产线，横轴元/吨） */
function createLineCostOption(month: number): EChartsOption {
  const costs = lineCostByMonth[month] ?? lineCostByMonth[3]
  const monthLabel = yearMonthOptions.find((item) => item.value === month)?.label ?? ''
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params
        return `${monthLabel} · ${p.name}：${p.value} 元/吨`
      }
    },
    grid: {
      left: '3%',
      right: '10%',
      bottom: '8%',
      top: '8%',
      containLabel: true
    },
    xAxis: {
      type: 'value',
      name: '元/吨',
      nameLocation: 'middle',
      nameGap: 28,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11 },
      axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
      axisLabel: { color: '#a9c9d4', fontSize: 11 },
      axisTick: { show: false },
      splitLine: {
        lineStyle: {
          type: 'dashed' as const,
          color: 'rgba(0, 154, 197, 0.28)'
        }
      }
    },
    yAxis: {
      type: 'category',
      data: [...lineCostLines],
      axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
      axisLabel: { color: '#a9c9d4', fontSize: 12 },
      axisTick: { show: false }
    },
    series: [
      {
        name: '产线成本',
        type: 'bar',
        barWidth: '48%',
        data: costs,
        label: {
          show: true,
          position: 'right',
          color: '#dff8ff',
          fontSize: 12,
          formatter: '{c} 元/吨'
        },
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#0284c7' },
              { offset: 1, color: '#20cfff' }
            ]
          },
          borderRadius: [0, 4, 4, 0]
        },
        cursor: 'pointer'
      }
    ]
  } as EChartsOption
}

/** 弹框：产线科目成本横向柱状图 */
const SUBJECT_BAR_COLORS: Record<string, string> = {
  原材料成本: '#20cfff',
  辅助材料成本: '#4ee6a6',
  燃动力成本: '#ffd52a',
  设备维修成本: '#9b8cff',
  废品损失成本: '#ff4f8b',
  工具工装成本: '#35e4ff',
  机物料成本: '#7dd3fc',
  低值易耗成本: '#ff8a65'
}

function createLineSubjectCostOption(lineName: string): EChartsOption {
  const items = loadLineSubjectCost(lineName, selectedLineCostMonth.value).sort(
    (a, b) => a.value - b.value
  )
  const monthLabel =
    yearMonthOptions.find((item) => item.value === selectedLineCostMonth.value)?.label ?? ''
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params
        return `${monthLabel} · ${p.name}<br/><b>${p.value} 元</b>`
      }
    },
    grid: {
      left: 8,
      right: 88,
      top: 16,
      bottom: 36,
      containLabel: true
    },
    xAxis: {
      type: 'value',
      name: '元',
      nameLocation: 'middle',
      nameGap: 24,
      nameTextStyle: { color: '#a9c9d4', fontSize: 12 },
      axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
      axisLabel: { color: '#a9c9d4', fontSize: 12 },
      axisTick: { show: false },
      splitLine: {
        lineStyle: {
          type: 'dashed' as const,
          color: 'rgba(0, 154, 197, 0.28)'
        }
      }
    },
    yAxis: {
      type: 'category',
      data: items.map((item) => item.name),
      axisLine: { lineStyle: { color: 'rgba(0, 191, 235, 0.35)' } },
      axisLabel: { color: '#dff8ff', fontSize: 13 },
      axisTick: { show: false }
    },
    series: [
      {
        name: '科目成本',
        type: 'bar',
        barWidth: '55%',
        data: items.map((item) => {
          const base = SUBJECT_BAR_COLORS[item.name] ?? '#20cfff'
          return {
            value: item.value,
            itemStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 1,
                y2: 0,
                colorStops: [
                  { offset: 0, color: base },
                  { offset: 1, color: base + '66' }
                ]
              },
              borderRadius: [0, 4, 4, 0]
            }
          }
        }),
        label: {
          show: true,
          position: 'right',
          color: '#f4fdff',
          fontSize: 13,
          fontWeight: 700,
          formatter: '{c} 元'
        }
      }
    ]
  } as EChartsOption
}

/** 成本占比环形图：科目成本，单位元/吨 */
function createCostPieOption(data: PieDatum[]): EChartsOption {
  const total = data.reduce((sum, item) => sum + item.value, 0)
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'item',
      formatter: '{b}: {c}元/吨 ({d}%)'
    },
    legend: {
      orient: 'vertical',
      right: '2%',
      top: 'center',
      textStyle: { color: '#a9c9d4', fontSize: 11 },
      itemWidth: 12,
      itemHeight: 12,
      itemGap: 8,
      formatter: (name: string) => {
        const item = data.find((entry) => entry.name === name)
        if (!item) return name
        const percent = ((item.value / total) * 100).toFixed(1)
        return `${name} ${item.value}元/吨（${percent}%）`
      }
    },
    series: [
      {
        name: '科目成本',
        type: 'pie',
        radius: ['40%', '65%'],
        center: ['30%', '50%'],
        data: data.map((item) => ({
          value: item.value,
          name: item.name,
          itemStyle: { color: item.color }
        })),
        label: { show: false },
        labelLine: { show: false },
        emphasis: {
          itemStyle: {
            shadowBlur: 15,
            shadowOffsetX: 0,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        }
      }
    ]
  } as EChartsOption
}

/** 科目月度成本：科目实际 + 目标值虚线，今年/去年切换 */
function createSubjectMonthlyOption(
  subjectKey: SubjectKey,
  period: 'current' | 'last'
): EChartsOption {
  const subject = subjectOptions.find((item) => item.key === subjectKey)
  const subjectLabel = subject?.label ?? '科目成本'
  const config = subjectMonthlyData[subjectKey]
  const seriesData = period === 'current' ? config.current : config.last
  const targetLine = months.map(() => config.target)
  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const lines = list.map((p: any) => `${p.seriesName}：${p.value} 元/吨`)
        return `${list[0]?.name ?? ''}<br/>${lines.join('<br/>')}`
      }
    },
    legend: {
      data: [subjectLabel, '目标值'],
      textStyle: { color: '#a9c9d4', fontSize: 12 },
      top: 0,
      itemWidth: 16,
      itemHeight: 10,
      itemGap: 16
    },
    grid: {
      left: '8%',
      right: '4%',
      bottom: '8%',
      top: '16%',
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: months
    },
    yAxis: {
      ...valueAxis,
      name: '元/吨',
      nameTextStyle: { color: '#a9c9d4', fontSize: 11 }
    },
    series: [
      {
        name: subjectLabel,
        type: 'line',
        data: seriesData,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 2.5, color: '#20cfff' },
        itemStyle: { color: '#20cfff', borderColor: '#061821', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(32, 207, 255, 0.28)' },
              { offset: 1, color: 'rgba(32, 207, 255, 0.02)' }
            ]
          }
        }
      },
      {
        name: '目标值',
        type: 'line',
        data: targetLine,
        symbol: 'none',
        lineStyle: {
          color: '#ffd52a',
          width: 2,
          type: 'dashed'
        },
        itemStyle: { color: '#ffd52a' }
      }
    ]
  } as EChartsOption
}

/** 吨均废品损失：横轴固定 1~12 月；今年只画到上个月，其余月无柱 */
function createScrapLossOption(period: 'current' | 'last'): EChartsOption {
  const year = period === 'current' ? scrapLossCurrentYear : scrapLossCurrentYear - 1
  const fullData = scrapLossByYear[year] ?? []
  const dataMonths =
    period === 'current' ? months.slice(0, scrapLossLastCompletedMonthIndex + 1) : months
  const data = months.map((month) => {
    const index = dataMonths.indexOf(month)
    return index >= 0 ? (fullData[index] ?? null) : null
  })

  return {
    tooltip: {
      ...tooltipBase,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        const item = list[0]
        if (!item || item.value == null) return `${item?.axisValue ?? ''}（暂无数据）`
        return `${item.axisValue}<br/>${item.marker}吨均废品损失: ${item.value} 元/吨`
      }
    },
    grid: {
      left: 48,
      right: 16,
      bottom: 12,
      top: 36,
      containLabel: true
    },
    xAxis: {
      ...categoryAxis,
      data: months,
      axisLabel: { color: '#a9c9d4', fontSize: 11, interval: 0 }
    },
    yAxis: {
      ...valueAxis,
      name: '元/吨',
      nameLocation: 'end',
      nameGap: 16,
      nameTextStyle: { color: '#a9c9d4', fontSize: 11, align: 'left' },
      axisLabel: { color: '#a9c9d4', fontSize: 10 }
    },
    series: [
      {
        name: '吨均废品损失',
        type: 'bar',
        barWidth: '50%',
        data,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: '#31d7ff' },
              { offset: 1, color: '#189fd9' }
            ]
          },
          borderRadius: [4, 4, 0, 0]
        }
      }
    ]
  } as EChartsOption
}

/* =========================
   页面状态与交互
   ========================= */

type CompositionTab = 'current' | 'last'
type MonthlyTrendPeriod = 'current' | 'last'
type SubjectPeriod = 'current' | 'last'
type ScrapLossPeriod = 'current' | 'last'

const compositionTab = ref<CompositionTab>('current')
const monthlyTrendPeriod = ref<MonthlyTrendPeriod>('current')
const subjectPeriod = ref<SubjectPeriod>('current')
const scrapLossPeriod = ref<ScrapLossPeriod>('current')
const selectedSubject = ref<SubjectKey>('material')

/** 科目轮播：每隔数秒自动切换下一个科目 */
const SUBJECT_ROTATE_MS = 4000
let subjectRotateTimer: ReturnType<typeof setInterval> | null = null

function startSubjectRotate() {
  stopSubjectRotate()
  subjectRotateTimer = setInterval(() => {
    const index = subjectOptions.findIndex((item) => item.key === selectedSubject.value)
    const next = (index + 1) % subjectOptions.length
    selectedSubject.value = subjectOptions[next].key
  }, SUBJECT_ROTATE_MS)
}

function stopSubjectRotate() {
  if (subjectRotateTimer) {
    clearInterval(subjectRotateTimer)
    subjectRotateTimer = null
  }
}

onMounted(() => {
  startSubjectRotate()
})

onUnmounted(() => {
  stopSubjectRotate()
})

const unitManufacturingOption = createUnitManufacturingOption()
const monthlyTrendOption = computed(() => createMonthlyTrendOption(monthlyTrendPeriod.value))
const selectedLineCostMonth = ref<number>(currentMonth)
const lineCostOption = computed(() => createLineCostOption(selectedLineCostMonth.value))
const scrapLossOption = computed(() => createScrapLossOption(scrapLossPeriod.value))
const costPieOption = computed(() =>
  createCostPieOption(compositionTab.value === 'current' ? subjectCostCurrent : subjectCostLast)
)
const subjectMonthlyOption = computed(() =>
  createSubjectMonthlyOption(selectedSubject.value, subjectPeriod.value)
)

/** 产线成本点击 → 科目成本弹框 */
const lineCostModalOpen = ref(false)
const lineCostModalLine = ref<string>('')
const lineCostModalMonthLabel = computed(
  () => yearMonthOptions.find((item) => item.value === selectedLineCostMonth.value)?.label ?? ''
)
const lineSubjectCostOption = computed(() =>
  createLineSubjectCostOption(lineCostModalLine.value)
)
const lineSubjectCostCount = computed(
  () => loadLineSubjectCost(lineCostModalLine.value, selectedLineCostMonth.value).length
)
const lineCostModalChartRef = ref<HTMLElement | null>(null)
let lineCostModalChart: echarts.ECharts | null = null

function openLineCostModal(params: unknown) {
  const p = params as { name?: string; seriesType?: string } | null
  if (!p?.name || p.seriesType !== 'bar') return
  if (!lineCostLines.includes(p.name as (typeof lineCostLines)[number])) return
  lineCostModalLine.value = p.name
  lineCostModalOpen.value = true
}

function closeLineCostModal() {
  lineCostModalOpen.value = false
  lineCostModalLine.value = ''
}

function disposeLineCostModalChart() {
  lineCostModalChart?.dispose()
  lineCostModalChart = null
}

/** 打开后等 DOM 尺寸就绪再初始化，避免 0 尺寸空白图 */
async function initLineCostModalChart() {
  await nextTick()
  const el = lineCostModalChartRef.value
  if (!el) return
  disposeLineCostModalChart()
  lineCostModalChart = echarts.init(el)
  lineCostModalChart.setOption(lineSubjectCostOption.value, true)
}

watch(lineCostModalOpen, (open) => {
  if (open) {
    void initLineCostModalChart()
  } else {
    disposeLineCostModalChart()
  }
})

watch(lineSubjectCostOption, (option) => {
  if (lineCostModalOpen.value && lineCostModalChart) {
    lineCostModalChart.setOption(option, true)
  }
})

onUnmounted(() => {
  disposeLineCostModalChart()
})
</script>

<template>
  <div class="dashboard-container">
    <DashboardHeader
      title="成本可视化大屏"
      weather="潍坊 18℃ 晴"
      variant="fui"
    />

    <!-- 主要指标展示：10 项单位成本 + 环比/同比 -->
    <div class="top-indicators cost-kpis">
      <div
        v-for="item in kpiCards"
        :key="item.title"
        class="top-indicator-card"
      >
        <div class="top-indicator-icon" aria-hidden="true">
          <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
            <path
              v-for="(iconPath, pIndex) in item.paths"
              :key="pIndex"
              :d="iconPath.d"
              :fill-rule="iconPath.fillRule"
              :clip-rule="iconPath.fillRule"
            />
          </svg>
        </div>
        <div class="top-indicator-content">
          <div class="top-indicator-label">{{ item.title }}</div>
          <div class="top-indicator-value">
            {{ item.value }}<span v-if="item.unit" class="top-indicator-unit">{{ item.unit }}</span>
          </div>
        </div>
        <div class="top-indicator-rates">
          <div class="rate-row">
            <span class="rate-label">环比</span>
            <span class="rate-value" :class="item.momTone">{{ item.mom }}</span>
          </div>
          <div class="rate-row">
            <span class="rate-label">同比</span>
            <span class="rate-value" :class="item.yoyTone">{{ item.yoy }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 主内容区域 -->
    <div class="main-content">
      <!-- 左侧列 -->
      <div class="column">
        <!-- 单位产品制造成本 -->
        <div class="data-panel">
          <div class="corner-tl"></div>
          <div class="corner-tr"></div>
          <div class="corner-bl"></div>
          <div class="corner-br"></div>
          <div class="panel-header">
            <div class="panel-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path
                  d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z"
                />
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-13a1 1 0 10-2 0v.092a4.535 4.535 0 00-1.676.662C6.602 6.234 6 7.009 6 8c0 .99.602 1.765 1.324 2.246.48.32 1.054.545 1.676.662v1.941c-.391-.127-.68-.317-.843-.504a1 1 0 10-1.51 1.31c.562.649 1.413 1.076 2.353 1.253V15a1 1 0 102 0v-.092a4.535 4.535 0 001.676-.662C13.398 13.766 14 12.991 14 12c0-.99-.602-1.765-1.324-2.246A4.535 4.535 0 0011 9.092V7.151c.391.127.68.317.843.504a1 1 0 101.511-1.31c-.563-.649-1.413-1.076-2.354-1.253V5z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>
            <h3 class="panel-title">单位产品制造成本</h3>
          </div>
          <div class="panel-content">
            <div class="chart-container">
              <EChart :option="unitManufacturingOption" />
            </div>
          </div>
        </div>

        <!-- 科目月度成本 -->
        <div class="data-panel">
          <div class="corner-tl"></div>
          <div class="corner-tr"></div>
          <div class="corner-bl"></div>
          <div class="corner-br"></div>
          <div class="panel-header">
            <div class="panel-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path
                  fill-rule="evenodd"
                  d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>
            <h3 class="panel-title">科目月度成本</h3>
            <div class="tab-buttons">
              <button
                class="tab-button"
                :class="{ active: subjectPeriod === 'current' }"
                @click="subjectPeriod = 'current'"
              >
                今年
              </button>
              <button
                class="tab-button"
                :class="{ active: subjectPeriod === 'last' }"
                @click="subjectPeriod = 'last'"
              >
                去年
              </button>
            </div>
          </div>
          <div class="panel-content">
            <div class="chart-container">
              <EChart :option="subjectMonthlyOption" />
            </div>
          </div>
        </div>
      </div>

      <!-- 中间列 -->
      <div class="column">
        <!-- 月成本趋势 -->
        <div class="data-panel">
          <div class="corner-tl"></div>
          <div class="corner-tr"></div>
          <div class="corner-bl"></div>
          <div class="corner-br"></div>
          <div class="panel-header">
            <div class="panel-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path
                  fill-rule="evenodd"
                  d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>
            <h3 class="panel-title">月成本趋势</h3>
            <div class="tab-buttons">
              <button
                class="tab-button"
                :class="{ active: monthlyTrendPeriod === 'current' }"
                @click="monthlyTrendPeriod = 'current'"
              >
                今年
              </button>
              <button
                class="tab-button"
                :class="{ active: monthlyTrendPeriod === 'last' }"
                @click="monthlyTrendPeriod = 'last'"
              >
                去年
              </button>
            </div>
          </div>
          <div class="panel-content">
            <div class="chart-container">
              <EChart :option="monthlyTrendOption" />
            </div>
          </div>
        </div>

        <!-- 产线成本分析 -->
        <div class="data-panel">
          <div class="corner-tl"></div>
          <div class="corner-tr"></div>
          <div class="corner-bl"></div>
          <div class="corner-br"></div>
          <div class="panel-header">
            <div class="panel-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path
                  fill-rule="evenodd"
                  d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>
            <h3 class="panel-title">产线成本分析</h3>
            <div class="panel-header-actions">
              <a-select
                class="panel-select"
                :value="selectedLineCostMonth"
                size="small"
                :dropdown-match-select-width="false"
                @update:value="(value: number) => (selectedLineCostMonth = value)"
              >
                <a-select-option
                  v-for="opt in yearMonthOptions"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ opt.label }}
                </a-select-option>
              </a-select>
            </div>
          </div>
          <div class="panel-content">
            <div class="chart-container">
              <EChart :option="lineCostOption" @click="openLineCostModal" />
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧列 -->
      <div class="column">
        <!-- 成本占比分析 -->
        <div class="data-panel">
          <div class="corner-tl"></div>
          <div class="corner-tr"></div>
          <div class="corner-bl"></div>
          <div class="corner-br"></div>
          <div class="panel-header">
            <div class="panel-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path
                  d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z"
                />
              </svg>
            </div>
            <h3 class="panel-title">成本占比分析</h3>
            <div class="tab-buttons">
              <button
                class="tab-button"
                :class="{ active: compositionTab === 'current' }"
                @click="compositionTab = 'current'"
              >
                今年
              </button>
              <button
                class="tab-button"
                :class="{ active: compositionTab === 'last' }"
                @click="compositionTab = 'last'"
              >
                去年
              </button>
            </div>
          </div>
          <div class="panel-content">
            <div class="chart-container">
              <EChart :option="costPieOption" />
            </div>
          </div>
        </div>

        <!-- 吨均废品损失 -->
        <div class="data-panel">
          <div class="corner-tl"></div>
          <div class="corner-tr"></div>
          <div class="corner-bl"></div>
          <div class="corner-br"></div>
          <div class="panel-header">
            <div class="panel-icon">
              <svg fill="currentColor" viewBox="0 0 20 20">
                <path
                  fill-rule="evenodd"
                  d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>
            <h3 class="panel-title">吨均废品损失</h3>
            <div class="tab-buttons">
              <button
                class="tab-button"
                :class="{ active: scrapLossPeriod === 'current' }"
                @click="scrapLossPeriod = 'current'"
              >
                今年
              </button>
              <button
                class="tab-button"
                :class="{ active: scrapLossPeriod === 'last' }"
                @click="scrapLossPeriod = 'last'"
              >
                去年
              </button>
            </div>
          </div>
          <div class="panel-content">
            <div class="chart-container">
              <EChart :option="scrapLossOption" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 产线科目成本弹框 -->
    <Teleport to="body">
      <div
        v-if="lineCostModalOpen"
        class="line-cost-modal-mask"
        @click.self="closeLineCostModal"
      >
        <div
          class="line-cost-modal"
          role="dialog"
          aria-modal="true"
          :aria-label="`${lineCostModalLine}科目成本统计`"
        >
          <div class="line-cost-modal-corner tl"></div>
          <div class="line-cost-modal-corner tr"></div>
          <div class="line-cost-modal-corner bl"></div>
          <div class="line-cost-modal-corner br"></div>

          <button
            type="button"
            class="line-cost-modal-close"
            aria-label="关闭"
            @click="closeLineCostModal"
          >
            ×
          </button>

          <div class="line-cost-modal-header">
            <h3 class="line-cost-modal-title">
              {{ lineCostModalLine }} · 科目成本统计
            </h3>
            <div class="line-cost-modal-meta">
              <span>月份：{{ lineCostModalMonthLabel }}</span>
              <span>单位：元</span>
              <span>共 {{ lineSubjectCostCount }} 项</span>
            </div>
          </div>

          <div class="line-cost-modal-body">
            <div
              ref="lineCostModalChartRef"
              class="line-cost-modal-chart"
            ></div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style src="./dashboard-common.css"></style>
<style scoped>
/* 表格视觉：dashboard-common.css；此处仅布局 */
.equipment-table { flex: 1; min-height: 0; overflow: hidden !important; }




.dashboard-container {
  width: 100%;
  min-height: calc(100vh - 132px);
  padding: 10px;
  box-sizing: border-box;
  position: relative;
  overflow-y: auto;
  color: #dff8ff;
  background-color: #041019;
  background-image:
    radial-gradient(circle at 18% 12%, rgba(0, 166, 216, 0.12), transparent 27%),
    radial-gradient(circle at 82% 78%, rgba(0, 119, 177, 0.1), transparent 31%),
    linear-gradient(rgba(35, 146, 177, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(35, 146, 177, 0.055) 1px, transparent 1px);
  background-size: auto, auto, 32px 32px, 32px 32px;
  box-shadow: inset 0 0 80px rgba(0, 0, 0, 0.46);
  font-family: 'DIN Alternate', 'Bahnschrift', 'Segoe UI', sans-serif;
}

.corner-bl {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 14px;
  height: 14px;
  z-index: 10;
  border-bottom: 2px solid #1bd5ff;
  border-left: 2px solid #1bd5ff;
  filter: drop-shadow(0 0 4px rgba(27, 213, 255, 0.75));
}

.corner-br {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 14px;
  height: 14px;
  z-index: 10;
  border-bottom: 2px solid #1bd5ff;
  border-right: 2px solid #1bd5ff;
  filter: drop-shadow(0 0 4px rgba(27, 213, 255, 0.75));
}

/* 主内容区域 */
.main-content {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;
  min-height: calc(100vh - 320px);
}

.column {
  display: grid;
  /* 与人员大屏一致：上下两行各 360px */
  grid-template-rows: 360px 360px;
  gap: 15px;
  min-width: 0;
  min-height: 0;
}

.column > .data-panel {
  height: 100% !important;
  min-height: 0 !important;
  max-height: none !important;
}

/* 数据面板样式：沿用生产可视化大屏 */
.data-panel {
  color: #dff8ff;
  background-color: #061821;
  background-image:
    linear-gradient(180deg, rgba(8, 35, 47, 0.96), rgba(5, 23, 32, 0.97)),
    linear-gradient(90deg, rgba(0, 184, 226, 0.035), transparent 32%);
  border: 1px solid rgba(0, 191, 235, 0.48);
  border-radius: 2px;
  padding: 12px 14px;
  box-shadow:
    inset 0 0 24px rgba(0, 157, 205, 0.055),
    0 0 12px rgba(0, 0, 0, 0.24);
  display: flex;
  flex-direction: column;
  position: relative;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
  height: 360px;
}

.data-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14px;
  width: 74px;
  height: 2px;
  background: #18d2ff;
  box-shadow: 0 0 8px rgba(24, 210, 255, 0.9);
}

.data-panel::after {
  content: '';
  position: absolute;
  right: -1px;
  bottom: 14px;
  width: 3px;
  height: 42px;
  background: linear-gradient(180deg, transparent, #18d2ff, transparent);
  opacity: 0.75;
}

.data-panel .corner-tl,
.data-panel .corner-tr,
.data-panel .corner-bl,
.data-panel .corner-br {
  position: absolute;
  width: 14px;
  height: 14px;
  z-index: 10;
  border-color: #1bd5ff;
  filter: drop-shadow(0 0 4px rgba(27, 213, 255, 0.75));
}

.data-panel .corner-tl {
  top: 0;
  left: 0;
  border-top: 2px solid #1bd5ff;
  border-left: 2px solid #1bd5ff;
}

.data-panel .corner-tr {
  top: 0;
  right: 0;
  border-top: 2px solid #1bd5ff;
  border-right: 2px solid #1bd5ff;
}

.data-panel .corner-bl {
  bottom: 0;
  left: 0;
  border-bottom: 2px solid #1bd5ff;
  border-left: 2px solid #1bd5ff;
}

.data-panel .corner-br {
  bottom: 0;
  right: 0;
  border-bottom: 2px solid #1bd5ff;
  border-right: 2px solid #1bd5ff;
}

.panel-header {
  display: flex;
  align-items: center;
  width: 100%;
  overflow: hidden;
  flex-shrink: 0;
  min-height: 34px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed rgba(0, 185, 226, 0.34);
}

.panel-icon {
  display: flex;
  width: 28px;
  height: 28px;
  margin-right: 9px;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #40e3ff;
  background: rgba(0, 176, 220, 0.14);
  border: 1px solid rgba(35, 211, 255, 0.48);
  border-radius: 2px;
  box-shadow: inset 0 0 10px rgba(35, 211, 255, 0.12);
}

.panel-icon svg {
  width: 16px;
  height: 16px;
}

.panel-title {
  display: inline-block;
  margin: 0;
  padding: 0;
  color: #f4fdff;
  background: transparent;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1px;
  text-shadow: 0 0 8px rgba(31, 204, 255, 0.25);
  white-space: nowrap;
  flex-shrink: 0;
}

.panel-title::after {
  content: '';
  display: inline-block;
  width: 28px;
  height: 1px;
  margin-left: 10px;
  vertical-align: middle;
  background: linear-gradient(90deg, #17cfff, transparent);
}

.panel-header:has(.tab-buttons) .panel-title::after {
  display: none;
}

.panel-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.panel-content .unit-hint {
  margin-bottom: 8px;
  color: #a9c9d4;
  font-size: 12px;
}

.chart-container {
  flex: 1;
  min-height: 0;
  position: relative;
}

/* 表格样式 */








.text-green {
  color: #4ee6a6;
  font-weight: 600;
}

.text-red {
  color: #ff5f87;
  font-weight: 600;
}

/* 切换按钮样式 */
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




@media (max-width: 1400px) {
  .main-content {
    grid-template-columns: minmax(0, 1fr);
    gap: 15px;
  }
}

/* =========================================================
   强制覆盖全局 style.css 浅色 !important（对齐生产可视化深色）
   ========================================================= */
.dashboard-container {
  width: 100% !important;
  height: auto !important;
  min-height: calc(100vh - 132px) !important;
  padding: 10px !important;
  box-sizing: border-box !important;
  position: relative !important;
  overflow-y: auto !important;
  color: #dff8ff !important;
  background: #041019 !important;
  background-color: #041019 !important;
  background-image:
    radial-gradient(circle at 18% 12%, rgba(0, 166, 216, 0.12), transparent 27%),
    radial-gradient(circle at 82% 78%, rgba(0, 119, 177, 0.1), transparent 31%),
    linear-gradient(rgba(35, 146, 177, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(35, 146, 177, 0.055) 1px, transparent 1px) !important;
  background-size: auto, auto, 32px 32px, 32px 32px !important;
  box-shadow: inset 0 0 80px rgba(0, 0, 0, 0.46) !important;
  font-family: 'DIN Alternate', 'Bahnschrift', 'Segoe UI', sans-serif !important;
}

.dashboard-container .data-panel {
  height: 360px !important;
  min-height: 360px !important;
  max-height: 360px !important;
  box-sizing: border-box !important;
  color: #dff8ff !important;
  background: #061821 !important;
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
}

.dashboard-container .data-panel::before {
  content: '' !important;
  position: absolute !important;
  top: 0 !important;
  left: 14px !important;
  width: 74px !important;
  height: 2px !important;
  background: #18d2ff !important;
  box-shadow: 0 0 8px rgba(24, 210, 255, 0.9) !important;
  z-index: 2 !important;
}

.dashboard-container .data-panel::after {
  content: '' !important;
  position: absolute !important;
  right: -1px !important;
  bottom: 14px !important;
  width: 3px !important;
  height: 42px !important;
  background: linear-gradient(180deg, transparent, #18d2ff, transparent) !important;
  opacity: 0.75 !important;
  z-index: 2 !important;
}

.dashboard-container .data-panel > .panel-header {
  display: flex !important;
  align-items: center !important;
  width: 100% !important;
  overflow: hidden !important;
  flex-shrink: 0 !important;
  min-height: 34px !important;
  margin-bottom: 10px !important;
  padding-bottom: 8px !important;
  border-bottom: 1px dashed rgba(0, 185, 226, 0.34) !important;
}

.dashboard-container .data-panel .panel-icon,
.dashboard-container .data-panel .panel-title {
  display: inline-block !important;
  margin: 0 !important;
  padding: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: #f4fdff !important;
  font-size: 15px !important;
  font-weight: 700 !important;
  letter-spacing: 1px !important;
  text-shadow: 0 0 8px rgba(31, 204, 255, 0.25) !important;
  white-space: nowrap !important;
}

.dashboard-container .data-panel .panel-title::after {
  content: '' !important;
  display: inline-block !important;
  width: 28px !important;
  height: 1px !important;
  margin-left: 10px !important;
  vertical-align: middle !important;
  background: linear-gradient(90deg, #17cfff, transparent) !important;
}

.dashboard-container .data-panel .panel-header:has(.tab-buttons) .panel-title::after {
  display: none !important;
}

.dashboard-container .data-panel .corner-tl,
.dashboard-container .data-panel .corner-tr,
.dashboard-container .data-panel .corner-bl,
.dashboard-container .data-panel .corner-br,
.dashboard-container .kpi-card .corner-bl,
.dashboard-container .data-panel .corner-tl,
.dashboard-container .data-panel .corner-tr,
.dashboard-container .data-panel .corner-bl,
.dashboard-container .data-panel .corner-br,
.dashboard-container .tab-buttons {
  display: flex !important;
  margin-left: auto !important;
  flex-shrink: 0 !important;
}

.dashboard-container .tab-button {
  background: rgba(4, 24, 33, 0.88) !important;
  border: 1px solid rgba(0, 184, 225, 0.4) !important;
  color: #9cc8d5 !important;
  font-size: 11px !important;
  padding: 4px 8px !important;
  cursor: pointer !important;
  white-space: nowrap !important;
}

.dashboard-container .tab-button:first-child {
  border-radius: 4px 0 0 4px !important;
}

.dashboard-container .tab-button:last-child {
  border-radius: 0 4px 4px 0 !important;
}

.dashboard-container .tab-button.active,
.dashboard-container .tab-button:hover {
  color: #effcff !important;
  background: linear-gradient(180deg, rgba(0, 177, 220, 0.46), rgba(0, 101, 135, 0.34)) !important;
  border-color: #26d5ff !important;
  box-shadow: inset 0 0 10px rgba(38, 213, 255, 0.18) !important;
}

.dashboard-container .kpi-value,
.dashboard-container .panel-title {
  color: #ffd91a !important;
}

.dashboard-container .data-panel .panel-title {
  color: #f4fdff !important;
}

.dashboard-container .kpi-title,
.dashboard-container .panel-note,
.dashboard-container .unit-label {
  color: #a9c9d4 !important;
}

.dashboard-container .data-panel table th,
.dashboard-container .data-panel table td {
  border-color: rgba(0, 154, 197, 0.16) !important;
}

.dashboard-container .data-panel table thead th {
  background: rgba(0, 143, 184, 0.17) !important;
  color: #75dff7 !important;
  border-bottom: 1px solid rgba(0, 192, 235, 0.44) !important;
}

.dashboard-container .data-panel table tbody tr:nth-child(odd) {
  background: rgba(7, 36, 48, 0.78) !important;
}

.dashboard-container .data-panel table tbody tr:hover {
  background: rgba(0, 169, 215, 0.13) !important;
}

.dashboard-container .data-panel table tbody td {
  color: #cde7ee !important;
  background: rgba(5, 27, 37, 0.72) !important;
}

.dashboard-container .data-panel table tbody tr:nth-child(odd) td {
  background: rgba(7, 36, 48, 0.78) !important;
}

.dashboard-container .success-text,
.dashboard-container .rate-value.success,
.dashboard-container .text-green {
  color: #4ee6a6 !important;
}

.dashboard-container .error-text,
.dashboard-container .rate-value.error,
.dashboard-container .text-red {
  color: #ff5f87 !important;
}

.dashboard-container .dashboard-row,
.dashboard-container .main-content,
.dashboard-container .kpi-grid-container,
.dashboard-container .column,
.dashboard-container .column-wrapper {
  gap: 15px !important;
}

.dashboard-container .unit-hint {
  color: #a9c9d4 !important;
}






.dashboard-container .main-content {
  gap: 15px !important;
}

/* 成本指标行：5×2，图标 | 标题/数值 | 环比同比 */
.dashboard-container .top-indicators.cost-kpis {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.dashboard-container .top-indicators.cost-kpis .top-indicator-card {
  gap: 10px;
  padding: 12px 12px;
}

.dashboard-container .top-indicators.cost-kpis .top-indicator-icon {
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
}

.dashboard-container .top-indicators.cost-kpis .top-indicator-content {
  flex: 1;
  min-width: 0;
}

.dashboard-container .top-indicators.cost-kpis .top-indicator-label {
  margin-bottom: 6px;
  font-size: 13px;
}

.dashboard-container .top-indicators.cost-kpis .top-indicator-value {
  color: #f4fdff;
  font-size: 26px;
  text-shadow: none;
}

.dashboard-container .top-indicators.cost-kpis .top-indicator-unit {
  color: #c5e4ee;
  font-size: 12px;
}

.top-indicator-rates {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 72px;
}

.rate-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  white-space: nowrap;
}

.rate-label {
  color: #8aafbe;
  font-size: 11px;
}

.rate-value {
  font-family: 'DIN Alternate', 'Bahnschrift', 'Segoe UI', sans-serif;
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: right;
  min-width: 58px;
}

.rate-value.up {
  color: #4ee6a6;
}

.rate-value.down {
  color: #ff5f87;
}

/* 标题栏右侧下拉（如产线成本月份） */
.panel-header-actions {
  display: flex;
  align-items: center;
  margin-left: auto;
  flex-shrink: 0;
}

.panel-select {
  width: 110px;
}

.panel-select :deep(.ant-select-selector) {
  background: rgba(6, 31, 42, 0.92) !important;
  border-color: rgba(0, 190, 235, 0.5) !important;
  color: #dff8ff !important;
}

.panel-select :deep(.ant-select-selection-item) {
  color: #dff8ff !important;
  line-height: 22px !important;
}

.panel-select :deep(.ant-select-arrow) {
  color: #62e8ff !important;
}

.dashboard-container .panel-select :deep(.ant-select-selector) {
  background: rgba(6, 31, 42, 0.92) !important;
  border-color: rgba(0, 190, 235, 0.5) !important;
}

.dashboard-container .panel-select :deep(.ant-select-selection-item) {
  color: #dff8ff !important;
}

.dashboard-container .panel-select :deep(.ant-select-arrow) {
  color: #62e8ff !important;
}

@media (max-width: 1400px) {
  .dashboard-container .top-indicators.cost-kpis {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

</style>

<!-- 产线科目成本弹框：Teleport 到 body，需全局样式 -->
<style>
.line-cost-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4vh 4vw;
  background: rgba(2, 12, 18, 0.78);
  backdrop-filter: blur(3px);
}

.line-cost-modal {
  position: relative;
  width: min(900px, 94vw);
  height: min(560px, 86vh);
  display: flex;
  flex-direction: column;
  color: #dff8ff;
  background:
    linear-gradient(180deg, rgba(8, 48, 72, 0.97), rgba(4, 24, 36, 0.99)),
    radial-gradient(ellipse at 50% 0%, rgba(0, 180, 230, 0.2), transparent 55%);
  border: 1px solid rgba(0, 210, 255, 0.75);
  border-radius: 4px;
  box-shadow:
    0 0 0 1px rgba(0, 120, 180, 0.25),
    0 0 28px rgba(0, 190, 255, 0.28),
    inset 0 0 40px rgba(0, 100, 150, 0.12);
  overflow: hidden;
}

.line-cost-modal::before,
.line-cost-modal::after {
  content: '';
  position: absolute;
  left: 12%;
  right: 12%;
  height: 2px;
  pointer-events: none;
  z-index: 2;
}

.line-cost-modal::before {
  top: 0;
  background: linear-gradient(90deg, transparent, #18d2ff, transparent);
  box-shadow: 0 0 10px rgba(24, 210, 255, 0.85);
}

.line-cost-modal::after {
  bottom: 0;
  background: linear-gradient(90deg, transparent, #18d2ff, transparent);
  opacity: 0.55;
}

.line-cost-modal-corner {
  position: absolute;
  width: 16px;
  height: 16px;
  pointer-events: none;
  border-color: #43e5ff;
  border-style: solid;
  z-index: 3;
}

.line-cost-modal-corner.tl {
  top: -1px;
  left: -1px;
  border-width: 3px 0 0 3px;
}

.line-cost-modal-corner.tr {
  top: -1px;
  right: -1px;
  border-width: 3px 3px 0 0;
}

.line-cost-modal-corner.bl {
  bottom: -1px;
  left: -1px;
  border-width: 0 0 3px 3px;
}

.line-cost-modal-corner.br {
  bottom: -1px;
  right: -1px;
  border-width: 0 3px 3px 0;
}

.line-cost-modal-close {
  position: absolute;
  top: 12px;
  right: 14px;
  z-index: 4;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(0, 200, 240, 0.45);
  border-radius: 2px;
  background: rgba(0, 80, 120, 0.35);
  color: #dff8ff;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.line-cost-modal-close:hover {
  background: rgba(0, 160, 210, 0.4);
  border-color: #43e5ff;
}

.line-cost-modal-header {
  flex: 0 0 auto;
  padding: 20px 56px 14px 24px;
  text-align: center;
  border-bottom: 1px solid rgba(0, 190, 235, 0.28);
}

.line-cost-modal-title {
  margin: 0;
  color: #f4fdff;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 2px;
  text-shadow: 0 0 12px rgba(31, 204, 255, 0.3);
}

.line-cost-modal-title::after {
  content: '';
  display: block;
  width: 64px;
  height: 3px;
  margin: 10px auto 0;
  background: #ffd91a;
  box-shadow: 0 0 10px rgba(255, 217, 26, 0.75);
}

.line-cost-modal-meta {
  display: flex;
  justify-content: center;
  gap: 24px;
  margin-top: 10px;
  color: #a9c9d4;
  font-size: 13px;
}

.line-cost-modal-body {
  flex: 1;
  min-height: 0;
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
}

.line-cost-modal-chart {
  flex: 1;
  width: 100%;
  min-height: 0;
  height: 100%;
}
</style>
