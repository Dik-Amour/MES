<template>
  <div class="quality-dashboard">
    <!-- 大屏标题 -->
    <DashboardHeader title="材料成型中心运营大屏" :show-weather="false" variant="fui"  show-nav />

    <div class="quality-grid">
      <!-- 第一行：铸件综合废品率 | 过程检验分析 | 铸件刷镀率 -->
      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">铸件综合废品率</span>
          <div class="mini-tabs">
            <button
              :class="{ active: scrapScope === 'line' }"
              @click="scrapScope = 'line'"
            >产线</button>
            <button
              :class="{ active: scrapScope === 'material' }"
              @click="scrapScope = 'material'"
            >材质</button>
          </div>
        </div>
        <div ref="scrapChartRef" class="chart-body"></div>
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">过程检验分析</span>
        </div>
        <div ref="processChartRef" class="chart-body"></div>
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">铸件刷镀率</span>
        </div>
        <div ref="silverChartRef" class="chart-body"></div>
      </div>

      <!-- 第二行：主要产品废品率 | 成品检验分析 | 试车故障率 -->
      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">主要产品废品率</span>
          <select v-model="productScrapSeries" class="series-select">
            <option v-for="s in productSeriesOptions" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div ref="productScrapChartRef" class="chart-body"></div>
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">成品检验分析</span>
          <select v-model="repairLine" class="series-select">
            <option v-for="l in repairLineOptions" :key="l" :value="l">{{ l }}</option>
          </select>
        </div>
        <div ref="repairChartRef" class="chart-body"></div>
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">试车故障率 ppm</span>
          <div class="mini-tabs">
            <button :class="{ active: faultMode === 'factory' }" @click="faultMode = 'factory'">专业厂</button>
            <button :class="{ active: faultMode === 'line' }" @click="faultMode = 'line'">产线</button>
          </div>
        </div>
        <div ref="faultChartRef" class="chart-body"></div>
      </div>

      <!-- 第三行：工艺变更分析 | 异常数据分析 | 吨均废品损失 -->
      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">工艺变更分析</span>
        </div>
        <div class="verify-grid">
          <div class="verify-box" v-for="v in verifyItems" :key="v.label">
            <div class="verify-label">{{ v.label }}</div>
            <div class="verify-value">
              {{ v.value }}<span class="verify-unit">{{ v.unit }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">异常数据分析</span>
          <select v-model="abnormalPeriod" class="series-select">
            <option value="day">按天</option>
            <option value="week">按周</option>
            <option value="month">按月</option>
          </select>
        </div>
        <div ref="abnormalChartRef" class="chart-body"></div>
      </div>

      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">吨均废品损失</span>
          <select v-model="lossScope" class="series-select">
            <option value="factory">厂区</option>
            <option value="line">产线</option>
            <option value="material">材质</option>
            <option value="product">主要产品系列</option>
          </select>
        </div>
        <div ref="lossChartRef" class="chart-body"></div>
      </div>
    </div>

    <!-- 过程检验分析 - 当月各模块弹框 -->
    <div v-if="processModalVisible" class="q-modal-mask" @click.self="processModalVisible = false">
      <div class="q-modal">
        <div class="q-modal-header">
          <span class="q-modal-title">{{ processModalMonth }}各模块过程检验数据</span>
          <button class="q-modal-close" @click="processModalVisible = false">✕</button>
        </div>
        <div ref="processModalChartRef" class="q-modal-chart"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as echarts from 'echarts'
import DashboardHeader from './DashboardHeader.vue'

// ========== 图表DOM与实例 ==========
const scrapChartRef = ref<HTMLElement>()
const productScrapChartRef = ref<HTMLElement>()
const silverChartRef = ref<HTMLElement>()
const lossChartRef = ref<HTMLElement>()
const repairChartRef = ref<HTMLElement>()
const faultChartRef = ref<HTMLElement>()
const processChartRef = ref<HTMLElement>()
const abnormalChartRef = ref<HTMLElement>()
const processModalChartRef = ref<HTMLElement>()
let processModalChart: echarts.ECharts | null = null
const processModalVisible = ref(false)
const processModalMonth = ref('1月')
const charts: Record<string, echarts.ECharts> = {}

// ========== 状态 ==========
type ScrapScope = 'line' | 'material'
const scrapScope = ref<ScrapScope>('line')
const productScrapSeries = ref('WP12')
const lossScope = ref('factory')
const repairLine = ref('造型一线大件')
const faultMode = ref<'factory' | 'line'>('factory')

const repairLineOptions = [
  '造型一线大件', '造型一线中件', '造型二线大件', '造型二线中件', '造型三线HWS', '造型三线KW'
]

// 材质选项（吨均废品损失等仍用；铸件综合废品率材质 Tab 另用 scrapMaterialOptions）
const materialOptions = ['HT250', 'HT300', 'RuT450', 'QT600', '合金铸铁']

// ========== 模拟数据 ==========
const years3 = ['2024', '2025', '2026']
const colors3 = ['#4472c4', '#3ba8a0', '#70ad47']
const months = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月']

const baseAxis = {
  axisLine: { lineStyle: { color: '#999' } },
  axisLabel: { color: '#666', fontSize: 10 },
  splitLine: { lineStyle: { color: '#e8e8e8' } }
}

const legend3 = {
  data: years3, top: 0, textStyle: { color: '#666', fontSize: 10 }, itemWidth: 14, itemHeight: 9
}

// 通用分组柱状图配置
const groupedBarOption = (x: string[], data: number[][], unitFormatter = false) => ({
  tooltip: {
    trigger: 'axis',
    valueFormatter: unitFormatter ? (v: any) => v + '%' : undefined
  },
  legend: legend3,
  grid: { left: 44, right: 10, top: 30, bottom: 26 },
  xAxis: { type: 'category', data: x, ...baseAxis, splitLine: { show: false }, axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 9, rotate: x.length > 5 ? 20 : 0 } },
  yAxis: { type: 'value', ...baseAxis, axisLabel: { ...baseAxis.axisLabel, formatter: unitFormatter ? '{value}%' : '{value}' } },
  series: years3.map((y, i) => ({
    name: y, type: 'bar', data: data[i], barWidth: 10,
    itemStyle: { color: colors3[i] }
  }))
})

// 铸件综合废品率（产线 / 材质；数据来自「大屏指标数据管理 → 外部废品率报表」导入）
const scrapMaterialOptions = ['球铁', '灰铁', '蠕铁']

const scrapX: Record<ScrapScope, string[]> = {
  line: ['造型一线大件', '造型一线中件', '造型二线大件', '造型二线中件', '造型三线HWS', '造型三线KW'],
  material: scrapMaterialOptions
}

const scrapDefaultData: Record<ScrapScope, number[][]> = {
  line: [
    [1.1, 1.6, 1.3, 1.8, 1.5, 1.2],
    [1.3, 1.8, 1.5, 1.6, 1.4, 1.3],
    [1.2, 1.5, 1.4, 1.5, 1.6, 1.2]
  ],
  material: [
    [1.12, 1.35, 1.48],
    [1.25, 1.42, 1.55],
    [1.18, 1.38, 1.5]
  ]
}
const SCRAP_RATES_STORAGE_KEY = 'mes_screen_data_scrap_rates'

function loadScrapData(): Record<ScrapScope, number[][]> {
  try {
    const raw = localStorage.getItem(SCRAP_RATES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as {
        line?: Record<string, Record<string, number>>
        material?: Record<string, Record<string, number>>
      }
      if (parsed.line && parsed.material) {
        const toMatrix = (
          names: string[],
          map: Record<string, Record<string, number>>
        ) => years3.map(y => names.map(n => Number(map[n]?.[y] ?? 0)))
        return {
          line: toMatrix(scrapX.line, parsed.line),
          material: toMatrix(scrapX.material, parsed.material)
        }
      }
    }
  } catch {
    // ignore
  }
  return scrapDefaultData
}

const scrapData: Record<ScrapScope, number[][]> = loadScrapData()

/** 横向分组柱：y 轴为维度类目，x 轴为废品率(%)，按年分组 */
function renderScrap() {
  const x = scrapX[scrapScope.value]
  const data = scrapData[scrapScope.value]
  charts.scrap?.setOption({
    tooltip: {
      trigger: 'axis',
      valueFormatter: (v: any) => v + '%'
    },
    legend: legend3,
    grid: { left: 100, right: 36, top: 30, bottom: 26 },
    xAxis: {
      type: 'value',
      ...baseAxis,
      axisLabel: { ...baseAxis.axisLabel, formatter: '{value}%' }
    },
    yAxis: {
      type: 'category',
      data: x,
      ...baseAxis,
      splitLine: { show: false },
      axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 10 }
    },
    series: years3.map((y, i) => ({
      name: y,
      type: 'bar',
      data: data[i],
      barWidth: 10,
      itemStyle: { color: colors3[i] }
    }))
  }, { notMerge: true })
}

// 主要产品废品率：近6年 × 内部/外部堆叠（数据来自外部废品率报表导入）
const productSeriesOptions = ['WP12', 'WP13', 'WP10/WD615', 'WP10.5H', 'WP15', 'WP6', 'WP12T', 'WP2.3']
const productX = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()
/** 产品系列 → 各年内废 / 外废（%） */
const productScrapDefault: Record<string, { internal: number[]; external: number[] }> = {
  WP12: {
    internal: [0.62, 0.60, 0.64, 0.61, 0.63, 0.60],
    external: [0.45, 0.44, 0.48, 0.46, 0.44, 0.43]
  },
  WP13: {
    internal: [0.64, 0.62, 0.63, 0.65, 0.61, 0.62],
    external: [0.47, 0.45, 0.46, 0.48, 0.44, 0.45]
  },
  'WP10/WD615': {
    internal: [0.60, 0.61, 0.59, 0.62, 0.60, 0.58],
    external: [0.44, 0.46, 0.43, 0.45, 0.44, 0.42]
  },
  'WP10.5H': {
    internal: [0.63, 0.61, 0.65, 0.62, 0.64, 0.60],
    external: [0.46, 0.44, 0.47, 0.45, 0.46, 0.43]
  },
  WP15: {
    internal: [0.59, 0.62, 0.60, 0.63, 0.61, 0.59],
    external: [0.43, 0.45, 0.44, 0.46, 0.44, 0.42]
  },
  WP6: {
    internal: [0.61, 0.60, 0.63, 0.59, 0.62, 0.61],
    external: [0.45, 0.44, 0.46, 0.43, 0.45, 0.44]
  },
  WP12T: {
    internal: [0.65, 0.63, 0.66, 0.62, 0.64, 0.63],
    external: [0.48, 0.46, 0.49, 0.45, 0.47, 0.46]
  },
  'WP2.3': {
    internal: [0.58, 0.60, 0.57, 0.61, 0.59, 0.58],
    external: [0.42, 0.44, 0.41, 0.45, 0.43, 0.42]
  }
}

function loadProductScrapData(): Record<string, { internal: number[]; external: number[] }> {
  try {
    const raw = localStorage.getItem(SCRAP_RATES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as {
        product?: Record<string, any>
      }
      if (parsed.product) {
        const out: Record<string, { internal: number[]; external: number[] }> = {}
        productSeriesOptions.forEach(name => {
          const p = parsed.product![name]
          // 新格式：单值（产品 × 年）；旧格式：{ internal, external }
          if (p && typeof p === 'object' && p.internal && typeof p.internal === 'object') {
            out[name] = {
              internal: productX.map(y => Number(p.internal?.[y] ?? 0)),
              external: productX.map(y => Number(p.external?.[y] ?? 0))
            }
          } else {
            const single = productX.map(y => Number((p as Record<string, number>)?.[y] ?? 0))
            // 单值视为综合废品率：全部计入内部，外部为 0（堆叠仍显示综合）
            out[name] = { internal: single, external: productX.map(() => 0) }
          }
        })
        return out
      }
    }
  } catch {
    // ignore
  }
  return productScrapDefault
}

const productScrapData = loadProductScrapData()
function renderProductScrap() {
  const data = productScrapData[productScrapSeries.value] ?? productScrapData.WP12
  const comprehensive = data.internal.map((v, i) =>
    Math.round((v + (data.external[i] || 0)) * 100) / 100
  )
  charts.productScrap?.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        if (!list.length) return ''
        let barSum = 0
        const lines: string[] = []
        list.forEach((item: any) => {
          if (item.seriesName === '综合废品率') {
            lines.push(`${item.marker} ${item.seriesName}: ${item.value}%`)
          } else {
            barSum += Number(item.value) || 0
            lines.push(`${item.marker} ${item.seriesName}: ${item.value}%`)
          }
        })
        const comp = list.find((item: any) => item.seriesName === '综合废品率')
        const compText = comp
          ? `综合废品率: ${comp.value}%`
          : `综合废品率: ${barSum.toFixed(2)}%`
        return `${list[0]?.axisValue ?? ''}<br/>${lines.join('<br/>')}<br/>${compText}`
      }
    },
    legend: {
      data: ['内部废品率', '外部废品率', '综合废品率'], top: 0,
      textStyle: { color: '#666', fontSize: 10 }, itemWidth: 14, itemHeight: 9
    },
    grid: { left: 44, right: 10, top: 36, bottom: 30 },
    xAxis: {
      type: 'category', data: productX, ...baseAxis, splitLine: { show: false },
      axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 10 }
    },
    yAxis: {
      type: 'value', ...baseAxis,
      axisLabel: { ...baseAxis.axisLabel, formatter: '{value}%' },
      name: '%', nameTextStyle: { color: '#666', fontSize: 10 }
    },
    series: [
      {
        name: '内部废品率',
        type: 'bar',
        stack: 'total',
        data: data.internal,
        barWidth: '40%',
        itemStyle: { color: '#4472c4' },
        label: {
          show: true, position: 'inside', color: '#fff', fontSize: 9,
          formatter: (params: any) => `${params.value}%`
        }
      },
      {
        name: '外部废品率',
        type: 'bar',
        stack: 'total',
        data: data.external,
        itemStyle: { color: '#ed7d31', borderRadius: [3, 3, 0, 0] },
        label: {
          show: true, position: 'inside', color: '#fff', fontSize: 9,
          formatter: (params: any) => `${params.value}%`
        }
      },
      {
        name: '综合废品率',
        type: 'line',
        data: comprehensive,
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        z: 10,
        lineStyle: { width: 2.5, color: '#70ad47' },
        itemStyle: { color: '#70ad47', borderColor: '#fff', borderWidth: 1 },
        label: {
          show: true, position: 'top', color: '#70ad47', fontSize: 9,
          formatter: (params: any) => `${params.value}%`
        }
      }
    ]
  }, { notMerge: true })
}

// 铸件刷镀率：近 6 年 × 产线；数据来自「大屏指标数据管理 → 铸件刷镀率」导入
const silverX = ['造型一线大件', '造型一线中件', '造型二线大件', '造型二线中件', '造型三线HWS', '造型三线KW']
const silverYears = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()
const silverColors = ['#4472c4', '#3ba8a0', '#70ad47', '#ed7d31', '#7030a0', '#ffc000']

function buildDefaultSilver(): number[][] {
  const bases = [1.05, 1.12, 1.08, 1.1, 1.06, 1.09]
  return silverYears.map((_, yi) =>
    silverX.map((_, i) => Math.round((bases[i] + Math.sin(i * 0.8 + yi * 0.6) * 0.06) * 100) / 100)
  )
}
const silverDefaultData = buildDefaultSilver()
const CASTING_PLATING_STORAGE_KEY = 'mes_screen_data_casting_plating_rate'

function loadSilverData(): number[][] {
  try {
    const raw = localStorage.getItem(CASTING_PLATING_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { byLine?: Record<string, Record<string, number>> }
      if (parsed.byLine) {
        return silverYears.map(y =>
          silverX.map(line => Number(parsed.byLine![line]?.[y] ?? 0))
        )
      }
    }
  } catch {
    // ignore
  }
  return silverDefaultData
}

const silverData = loadSilverData()

function renderSilver() {
  charts.silver?.setOption(
    {
      tooltip: { trigger: 'axis', valueFormatter: (v: any) => v + '%' },
      legend: {
        data: silverYears,
        top: 0,
        textStyle: { color: '#666', fontSize: 10 },
        itemWidth: 14,
        itemHeight: 9
      },
      grid: { left: 44, right: 10, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: silverX,
        ...baseAxis,
        splitLine: { show: false },
        axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 9, rotate: 20 }
      },
      yAxis: {
        type: 'value',
        ...baseAxis,
        axisLabel: { ...baseAxis.axisLabel, formatter: '{value}%' }
      },
      series: silverYears.map((y, i) => ({
        name: y,
        type: 'bar' as const,
        data: silverData[i] ?? [],
        barWidth: 8,
        itemStyle: { color: silverColors[i % silverColors.length] }
      }))
    },
    { notMerge: true }
  )
}

// 吨均废品损失（元/吨）：近 6 年；数据来自「大屏指标数据管理 → 吨均废品损失」导入
const lossLineX = ['造型一线大件', '造型一线中件', '造型二线大件', '造型二线中件', '造型三线HWS', '造型三线KW']
const lossProductX = ['WP12', 'WP13', 'WP10/WD615', 'WP10.5H', 'WP15', 'WP6', 'WP12T', 'WP2.3']
const lossX: Record<string, string[]> = {
  factory: ['安丘厂区', '寒亭厂区', '材料成型中心'],
  line: lossLineX,
  material: materialOptions,
  product: lossProductX
}
const lossYears = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()
const lossColors = ['#4472c4', '#3ba8a0', '#70ad47', '#ed7d31', '#7030a0', '#ffc000']

/** 按 6 年生成默认损失矩阵（年 × 维度） */
function buildLossDefault(
  baseByYear: number[][],
  dimCount: number
): number[][] {
  // baseByYear: 每年一组维度值（可只有 3 年，循环补齐到 6 年）
  return lossYears.map((_, yi) => {
    const src = baseByYear[yi % baseByYear.length]
    return Array.from({ length: dimCount }, (_, i) => src[i % src.length])
  })
}

const lossDefaultData: Record<string, number[][]> = {
  factory: buildLossDefault(
    [
      [2950, 3100, 3050],
      [2980, 3150, 3080],
      [3050, 3120, 3100]
    ],
    3
  ),
  line: buildLossDefault(
    [
      [2860, 3120, 3050, 2780, 3240, 2980],
      [2940, 3180, 3110, 2850, 3300, 3040],
      [2900, 3150, 3080, 2810, 3270, 3010]
    ],
    6
  ),
  material: buildLossDefault(
    [
      [2880, 3120, 3260, 3050, 3480],
      [2950, 3200, 3340, 3120, 3560],
      [2910, 3160, 3300, 3080, 3520]
    ],
    5
  ),
  product: buildLossDefault(
    [
      [2960, 3020, 2880, 3110, 3240, 2790, 3050, 3170],
      [3040, 3100, 2950, 3190, 3320, 2860, 3120, 3250],
      [3000, 3060, 2910, 3150, 3280, 2820, 3080, 3210]
    ],
    8
  )
}
const SCRAP_LOSS_STORAGE_KEY = 'mes_screen_data_scrap_loss'

function loadLossData(): Record<string, number[][]> {
  // 厂区由组织切换代表，始终用默认；产线/材质/产品可被导入覆盖（近 6 年）
  const out: Record<string, number[][]> = {
    factory: lossDefaultData.factory
  }
  try {
    const raw = localStorage.getItem(SCRAP_LOSS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Record<
        string,
        Record<string, Record<string, number>>
      >
      const scopes = ['line', 'material', 'product'] as const
      let hasImport = false
      scopes.forEach(scope => {
        const map = parsed[scope]
        if (map) {
          hasImport = true
          const names = lossX[scope]
          out[scope] = lossYears.map(y => names.map(n => Number(map[n]?.[y] ?? 0)))
        } else {
          out[scope] = lossDefaultData[scope]
        }
      })
      if (hasImport) return out
    }
  } catch {
    // ignore
  }
  return lossDefaultData
}

const lossData: Record<string, number[][]> = loadLossData()
function renderLoss() {
  const scope = lossScope.value
  const needRotate = scope === 'product' || scope === 'material' || scope === 'line'
  const x = lossX[scope]
  const data = lossData[scope] ?? []
  charts.loss?.setOption(
    {
      tooltip: { trigger: 'axis', valueFormatter: (v: any) => v + ' 元/吨' },
      legend: {
        data: lossYears,
        top: 0,
        textStyle: { color: '#666', fontSize: 10 },
        itemWidth: 14,
        itemHeight: 9
      },
      grid: { left: 56, right: 10, top: 34, bottom: needRotate ? 40 : 26 },
      xAxis: {
        type: 'category',
        data: x,
        ...baseAxis,
        splitLine: { show: false },
        axisLabel: {
          ...baseAxis.axisLabel,
          interval: 0,
          fontSize: 9,
          rotate: scope === 'product' ? 25 : scope === 'line' ? 20 : 0
        }
      },
      yAxis: {
        type: 'value',
        ...baseAxis,
        name: '元/吨',
        nameTextStyle: { color: '#666', fontSize: 11, padding: [0, 0, 4, 0] }
      },
      series: lossYears.map((y, i) => ({
        name: y,
        type: 'bar' as const,
        data: data[i] ?? [],
        barWidth: 8,
        itemStyle: { color: lossColors[i % lossColors.length] }
      }))
    },
    { notMerge: true }
  )
}

// 成品检验分析（三条曲线）：返工率/内废率/返修率均为低百分比（%）
const genRepairData = (lineName: string) => {
  const seed = lineName.length + lineName.charCodeAt(0)
  const gen = (base: number, amp: number) => months.map((_, i) =>
    Math.round(
      (base + Math.sin(seed * 0.7 + i * 0.8) * amp + Math.cos(seed + i * 0.5) * amp * 0.6) * 100
    ) / 100)
  return {
    '返工率': gen(1.35, 0.35),
    '内部报废率': gen(1.05, 0.28),
    '返修率': gen(1.2, 0.32)
  }
}
function renderRepair() {
  const d = genRepairData(repairLine.value)
  charts.repair?.setOption({
    tooltip: { trigger: 'axis', valueFormatter: (v: any) => `${v}%` },
    legend: { data: ['返工率', '内部报废率', '返修率'], top: 0, textStyle: { color: '#666', fontSize: 10 }, itemWidth: 14, itemHeight: 8 },
    grid: { left: 44, right: 16, top: 30, bottom: 26 },
    xAxis: { type: 'category', data: months, ...baseAxis, boundaryGap: false, splitLine: { show: false } },
    yAxis: {
      type: 'value',
      ...baseAxis,
      axisLabel: { ...baseAxis.axisLabel, formatter: '{value}%' }
    },
    series: (['返工率', '内部报废率', '返修率'] as const).map((name, i) => ({
      name, type: 'line', smooth: true, symbol: 'none',
      data: d[name], itemStyle: { color: ['#4472c4', '#3ba8a0', '#70ad47'][i] }, lineStyle: { width: 1.5 }
    }))
  }, { notMerge: true })
}

// 试车故障率 ppm：近 6 年；数据来自「大屏指标数据管理 → 试车故障率」导入
const faultXFactory = ['一号厂', '二号厂', '三号厂', '四号厂', '燃气动力', '博杜安', '材料成型中心']
const faultXLine = ['造型一线大件', '造型一线中件', '造型二线大件', '造型二线中件', '造型三线KW', '造型三线HWS']
const faultYears = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()
const faultColors = ['#4472c4', '#3ba8a0', '#70ad47', '#ed7d31', '#7030a0', '#ffc000']

function buildFaultDefault(baseByYear: number[][], dimCount: number): number[][] {
  return faultYears.map((_, yi) => {
    const src = baseByYear[yi % baseByYear.length]
    return Array.from({ length: dimCount }, (_, i) => src[i % src.length])
  })
}

const faultDefaultFactory = buildFaultDefault(
  [
    [1.0, 1.08, 1.05, 1.1, 1.06, 1.08, 1.12],
    [1.1, 1.05, 1.08, 1.04, 1.09, 1.05, 1.06],
    [1.0, 1.02, 1.03, 1.01, 1.04, 1.02, 1.0]
  ],
  7
)
const faultDefaultLine = buildFaultDefault(
  [
    [1.12, 1.05, 1.15, 0.98, 1.06, 1.1],
    [1.08, 1.02, 1.1, 0.95, 1.04, 1.08],
    [1.0, 0.98, 1.05, 0.92, 1.02, 1.03]
  ],
  6
)
const TEST_FAULT_STORAGE_KEY = 'mes_screen_data_test_fault_rate'

function loadFaultData(
  dim: 'factory' | 'line',
  names: string[],
  fallback: number[][]
): number[][] {
  try {
    const raw = localStorage.getItem(TEST_FAULT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as {
        factory?: Record<string, Record<string, number>>
        line?: Record<string, Record<string, number>>
      }
      const map = dim === 'factory' ? parsed.factory : parsed.line
      if (map) {
        return faultYears.map(y => names.map(n => Number(map[n]?.[y] ?? 0)))
      }
    }
  } catch {
    // ignore
  }
  return fallback
}

const faultDataFactory = loadFaultData('factory', faultXFactory, faultDefaultFactory)
const faultDataLine = loadFaultData('line', faultXLine, faultDefaultLine)
function renderFault() {
  const isFactory = faultMode.value === 'factory'
  const x = isFactory ? faultXFactory : faultXLine
  const data = isFactory ? faultDataFactory : faultDataLine
  charts.fault?.setOption(
    {
      tooltip: { trigger: 'axis', valueFormatter: (v: any) => v + '%' },
      legend: {
        data: faultYears,
        top: 0,
        textStyle: { color: '#666', fontSize: 10 },
        itemWidth: 14,
        itemHeight: 9
      },
      grid: { left: 44, right: 10, top: 30, bottom: 26 },
      xAxis: {
        type: 'category',
        data: x,
        ...baseAxis,
        splitLine: { show: false },
        axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 9, rotate: 20 }
      },
      yAxis: {
        type: 'value',
        ...baseAxis,
        axisLabel: { ...baseAxis.axisLabel, formatter: '{value}%' }
      },
      series: faultYears.map((y, i) => ({
        name: y,
        type: 'bar' as const,
        data: data[i] ?? [],
        barWidth: 8,
        itemStyle: { color: faultColors[i % faultColors.length] }
      }))
    },
    { notMerge: true }
  )
}

// ========== 过程检验分析（堆叠柱 + 合格率折线双轴，参考滨海造型班组） ==========
const processSeriesNames = ['未检验', '合格数量', '不合格数量']
const processSeriesColors = ['#ffd52a', '#4ee6a6', '#ff4f8b']
const processPassRateName = '合格率'
const processPassRateColor = '#4472c4'
/** 各月：未检验 + 合格 + 不合格 = 过程检验数量 */
const processStackData = {
  pending: [42, 38, 55, 48, 36, 51, 45, 40, 58, 47, 39, 52],
  pass: [1490, 1522, 1440, 1562, 1644, 1549, 1495, 1590, 1622, 1553, 1521, 1578],
  fail: [48, 60, 55, 70, 40, 50, 50, 70, 60, 60, 50, 60]
}
/** 合格率(%) = 合格 / (合格 + 不合格) */
const processPassRates = processStackData.pass.map((p, i) => {
  const inspected = p + processStackData.fail[i]
  return inspected > 0 ? Math.round((p / inspected) * 1000) / 10 : 0
})
// 弹框：各模块与拆分比例
const processModules = ['造型', '制芯', '清理', '混砂']
const processModuleRatios = [0.38, 0.27, 0.21, 0.14]

function renderProcess() {
  charts.process?.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const list = Array.isArray(params) ? params : [params]
        if (!list.length) return ''
        let barTotal = 0
        const lines: string[] = []
        list.forEach((item: any) => {
          if (item.seriesName === processPassRateName) {
            lines.push(`${item.marker} ${item.seriesName}: ${item.value}%`)
          } else {
            barTotal += Number(item.value ?? 0)
            lines.push(`${item.marker} ${item.seriesName}: ${item.value}`)
          }
        })
        return `${list[0]?.axisValue ?? ''}<br/>${lines.join('<br/>')}<br/>过程检验数量: ${barTotal}`
      }
    },
    legend: {
      data: [...processSeriesNames, processPassRateName], top: 0,
      textStyle: { color: '#666', fontSize: 10 }, itemWidth: 12, itemHeight: 8
    },
    grid: { left: 48, right: 48, top: 32, bottom: 34 },
    xAxis: {
      type: 'category', data: months, ...baseAxis, splitLine: { show: false },
      axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 9, rotate: 30 }
    },
    yAxis: [
      {
        type: 'value', name: '数量',
        nameTextStyle: { color: '#666', fontSize: 10 },
        ...baseAxis
      },
      {
        type: 'value', name: '合格率',
        nameTextStyle: { color: '#666', fontSize: 10 },
        min: 90,
        max: 100,
        splitLine: { show: false },
        axisLine: { lineStyle: { color: '#999' } },
        axisLabel: { color: '#666', fontSize: 10, formatter: '{value}%' }
      }
    ],
    series: [
      {
        name: processSeriesNames[0],
        type: 'bar',
        stack: 'total',
        yAxisIndex: 0,
        data: processStackData.pending,
        barWidth: '42%',
        itemStyle: { color: processSeriesColors[0] },
        label: {
          show: true, position: 'inside', color: '#333', fontSize: 9,
          formatter: (params: any) => `${params.value}`
        }
      },
      {
        name: processSeriesNames[1],
        type: 'bar',
        stack: 'total',
        yAxisIndex: 0,
        data: processStackData.pass,
        itemStyle: { color: processSeriesColors[1] },
        label: {
          show: true, position: 'inside', color: '#04202b', fontSize: 9,
          formatter: (params: any) => `${params.value}`
        }
      },
      {
        name: processSeriesNames[2],
        type: 'bar',
        stack: 'total',
        yAxisIndex: 0,
        data: processStackData.fail,
        itemStyle: { color: processSeriesColors[2], borderRadius: [3, 3, 0, 0] },
        label: {
          show: true, position: 'inside', color: '#fff', fontSize: 9,
          formatter: (params: any) => `${params.value}`
        }
      },
      {
        name: processPassRateName,
        type: 'line',
        yAxisIndex: 1,
        data: processPassRates,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 2, color: processPassRateColor },
        itemStyle: { color: processPassRateColor },
        label: {
          show: true, position: 'top', color: processPassRateColor, fontSize: 9,
          formatter: (params: any) => `${params.value}%`
        }
      }
    ]
  }, { notMerge: true })
  charts.process?.off('click')
  charts.process?.on('click', (params: any) => openProcessModal(params.name))
}

function openProcessModal(monthName: string) {
  processModalMonth.value = monthName
  processModalVisible.value = true
}

watch(processModalVisible, (v) => {
  if (!v) return
  nextTick(() => {
    if (!processModalChartRef.value) return
    if (processModalChart) processModalChart.dispose()
    processModalChart = echarts.init(processModalChartRef.value)
    const idx = months.indexOf(processModalMonth.value)
    const safeIdx = idx >= 0 ? idx : 0
    // 按模块比例拆分当月三类数量
    const monthTotals = [
      processStackData.pending[safeIdx],
      processStackData.pass[safeIdx],
      processStackData.fail[safeIdx]
    ]
    const modulePassRates = processModuleRatios.map((_, mi) => {
      const pass = Math.round(monthTotals[1] * processModuleRatios[mi])
      const fail = Math.round(monthTotals[2] * processModuleRatios[mi])
      const inspected = pass + fail
      return inspected > 0 ? Math.round((pass / inspected) * 1000) / 10 : 0
    })
    const moduleSeries = [
      ...processSeriesNames.map((name, si) => ({
        name,
        type: 'bar' as const,
        stack: 'total',
        yAxisIndex: 0,
        data: processModuleRatios.map(r => Math.round(monthTotals[si] * r)),
        barWidth: 28,
        itemStyle: { color: processSeriesColors[si] },
        label: {
          show: true, position: 'inside', color: si === 0 ? '#333' : '#04202b', fontSize: 10,
          formatter: (params: any) => `${params.value}`
        }
      })),
      {
        name: processPassRateName,
        type: 'line' as const,
        yAxisIndex: 1,
        data: modulePassRates,
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { width: 2, color: processPassRateColor },
        itemStyle: { color: processPassRateColor },
        label: {
          show: true, position: 'top', color: processPassRateColor, fontSize: 10,
          formatter: (params: any) => `${params.value}%`
        }
      }
    ]
    processModalChart.setOption({
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const list = Array.isArray(params) ? params : [params]
          if (!list.length) return ''
          let barTotal = 0
          const lines: string[] = []
          list.forEach((item: any) => {
            if (item.seriesName === processPassRateName) {
              lines.push(`${item.marker} ${item.seriesName}: ${item.value}%`)
            } else {
              barTotal += Number(item.value ?? 0)
              lines.push(`${item.marker} ${item.seriesName}: ${item.value}`)
            }
          })
          return `${list[0]?.axisValue ?? ''}<br/>${lines.join('<br/>')}<br/>过程检验数量: ${barTotal}`
        }
      },
      legend: {
        data: [...processSeriesNames, processPassRateName], top: 0,
        textStyle: { color: '#666', fontSize: 11 }, itemWidth: 14, itemHeight: 9
      },
      grid: { left: 58, right: 52, top: 40, bottom: 30 },
      xAxis: {
        type: 'category', data: processModules, ...baseAxis,
        splitLine: { show: false },
        axisLabel: { ...baseAxis.axisLabel, fontSize: 11 }
      },
      yAxis: [
        {
          type: 'value', name: '数量',
          nameTextStyle: { color: '#666', fontSize: 10 },
          ...baseAxis
        },
        {
          type: 'value', name: '合格率',
          nameTextStyle: { color: '#666', fontSize: 10 },
          min: 90,
          max: 100,
          splitLine: { show: false },
          axisLine: { lineStyle: { color: '#999' } },
          axisLabel: { color: '#666', fontSize: 10, formatter: '{value}%' }
        }
      ],
      series: moduleSeries
    }, { notMerge: true })
  })
})

// ========== 异常数据分析 ==========
const abnormalPeriod = ref<'day' | 'week' | 'month'>('day')
const abnormalLines = [
  '造型一线大件', '造型一线中件', '造型二线大件',
  '造型二线中件', '造型三线HWS', '造型三线KW'
]
const abnormalData: Record<string, number[]> = {
  day: [18, 12, 26, 9, 21, 15],
  week: [126, 88, 174, 62, 143, 105],
  month: [542, 386, 728, 271, 615, 448]
}

function renderAbnormal() {
  const data = abnormalData[abnormalPeriod.value] || abnormalData.day
  const maxVal = Math.max(...data)
  charts.abnormal?.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 48, right: 14, top: 24, bottom: 42 },
    xAxis: {
      type: 'category', data: abnormalLines, ...baseAxis, splitLine: { show: false },
      axisLabel: { ...baseAxis.axisLabel, interval: 0, fontSize: 9, rotate: 30 }
    },
    yAxis: {
      type: 'value', max: Math.ceil(maxVal * 1.15),
      name: '数量', nameTextStyle: { color: '#666', fontSize: 10 },
      ...baseAxis
    },
    series: [{
      type: 'bar', data, barWidth: 22,
      itemStyle: { color: '#ed7d31' },
      label: { show: true, position: 'top', color: '#666', fontSize: 10 }
    }]
  }, { notMerge: true })
}

// ========== 工艺变更分析（验证计划指标） ==========
const verifyItems = [
  { label: '验证计划总数量', value: '128', unit: '项' },
  { label: '进行中数量', value: '32', unit: '项' },
  { label: '待验证数量', value: '45', unit: '项' },
  { label: '已封闭数量', value: '51', unit: '项' }
]

// ========== 初始化 ==========
const initChart = (el: HTMLElement | undefined, key: string) => {
  if (el) charts[key] = echarts.init(el)
}

const renderAll = () => {
  renderScrap()
  renderProductScrap()
  renderSilver()
  renderLoss()
  renderRepair()
  renderFault()
  renderProcess()
  renderAbnormal()
}

const handleResize = () => {
  Object.values(charts).forEach(c => c.resize())
  processModalChart?.resize()
}

onMounted(async () => {
  await nextTick()
  initChart(scrapChartRef.value, 'scrap')
  initChart(productScrapChartRef.value, 'productScrap')
  initChart(silverChartRef.value, 'silver')
  initChart(lossChartRef.value, 'loss')
  initChart(repairChartRef.value, 'repair')
  initChart(faultChartRef.value, 'fault')
  initChart(processChartRef.value, 'process')
  initChart(abnormalChartRef.value, 'abnormal')
  renderAll()
  window.addEventListener('resize', handleResize)
})

watch([scrapScope], renderScrap)
watch([productScrapSeries], renderProductScrap)
watch([lossScope], renderLoss)
watch([repairLine], renderRepair)
watch([faultMode], renderFault)
watch([abnormalPeriod], renderAbnormal)

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  Object.values(charts).forEach(c => c.dispose())
  processModalChart?.dispose()
})
</script>

<style src="./dashboard-common.css"></style>

<style scoped>
.quality-dashboard {
  padding: 8px;
  background: #f0f2f5;
  min-height: calc(100vh - 90px);
  min-width: 1180px;
  display: flex;
  flex-direction: column;
}

/* 待生成模块占位 */
.module-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #bbb;
  font-size: 12px;
  letter-spacing: 2px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  background: #fafafa;
}

/* 工艺变更分析 - 验证计划指标 */
.verify-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  flex: 1 1 auto;
  min-height: 0;
  align-content: center;
}

.verify-box {
  background: #fff;
  border: 1px solid #e8ecf0;
  border-left: 3px solid #4472c4;
  border-radius: 4px;
  padding: 10px 12px;
  min-width: 0;
}

.verify-label {
  font-size: 11px;
  color: #666;
  margin-bottom: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.verify-value {
  font-size: 20px;
  font-weight: 700;
  color: #1a1a1a;
  line-height: 1.1;
  white-space: nowrap;
}

.verify-unit {
  font-size: 11px;
  font-weight: 400;
  color: #888;
  margin-left: 4px;
}

/* 九宫格：去掉顶部指标后撑满剩余高度，行高加大 */
.quality-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-rows: minmax(320px, 1fr);
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
}

.quality-grid .chart-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.quality-grid .chart-header {
  margin-bottom: 6px;
  flex-shrink: 0;
}

.quality-grid .chart-body {
  flex: 1 1 auto;
  height: auto;
  min-height: 260px;
}

/* 弹框 */
.q-modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.45);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.q-modal {
  background: #fff;
  border-radius: 6px;
  width: 780px;
  max-width: 92vw;
  box-shadow: 0 8px 30px rgba(0,0,0,0.2);
  overflow: hidden;
}

.q-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 18px;
  border-bottom: 1px solid #e8e8e8;
}

.q-modal-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.q-modal-close {
  border: none;
  background: none;
  font-size: 18px;
  color: #999;
  cursor: pointer;
  padding: 2px 6px;
  line-height: 1;
}

.q-modal-close:hover {
  color: #333;
}

.q-modal-chart {
  height: 400px;
  padding: 12px;
}
</style>
