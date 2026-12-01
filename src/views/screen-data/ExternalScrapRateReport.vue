<template>
  <div class="external-scrap-report">
    <!-- 筛选操作区 -->
    <a-card :bordered="false" class="filter-card">
      <a-row align="middle" justify="space-between">
        <a-col>
          <a-form layout="inline" :model="searchForm">
            <a-form-item label="年度范围">
              <a-space :size="8">
                <a-select
                  v-model:value="searchForm.yearFrom"
                  placeholder="开始年份"
                  style="width: 140px"
                >
                  <a-select-option v-for="y in yearOptions" :key="y" :value="y">
                    {{ y }}年
                  </a-select-option>
                </a-select>
                <span>至</span>
                <a-select
                  v-model:value="searchForm.yearTo"
                  placeholder="结束年份"
                  style="width: 140px"
                >
                  <a-select-option v-for="y in yearOptions" :key="y" :value="y">
                    {{ y }}年
                  </a-select-option>
                </a-select>
              </a-space>
            </a-form-item>
          </a-form>
        </a-col>
        <a-col>
          <a-space :size="8">
            <a-button type="primary" @click="handleSearch">
              <SearchOutlined />
              查询
            </a-button>
            <a-button @click="handleReset">
              <ReloadOutlined />
              重置
            </a-button>
          </a-space>
        </a-col>
      </a-row>
    </a-card>

    <!-- 报表卡片 -->
    <a-card :bordered="false" class="report-card">
      <div class="table-toolbar">
        <div class="table-actions">
          <a-tabs v-model:activeKey="dimKey" class="inline-tabs">
            <a-tab-pane key="month" tab="年度废品率" />
            <a-tab-pane key="line" tab="产线" />
            <a-tab-pane key="material" tab="材质" />
            <a-tab-pane key="product" tab="主要产品" />
          </a-tabs>
          <a-space :size="8">
            <a-button @click="handleDownloadTemplate">
              <DownloadOutlined />
              下载模板
            </a-button>
            <a-button @click="handleExport">
              <ExportOutlined />
              导出
            </a-button>
            <a-button type="primary" @click="handleImport">
              <UploadOutlined />
              导入
            </a-button>
          </a-space>
        </div>
        <span class="table-unit">单位：%　数据来源：导入</span>
      </div>

      <!-- 月度内部废品率数据：年份 × 12月（Tab 文案为年度废品率） -->
      <a-table
        v-if="dimKey === 'month'"
        :columns="monthColumns"
        :data-source="monthTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1400 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('c')">
            <span :class="{ 'zero-value': !record[column.key] }">
              {{ formatRate(record[column.key]) }}
            </span>
          </template>
          <template v-else-if="column.key === 'avg'">
            <strong>{{ formatRate(record.avg) }}</strong>
          </template>
        </template>
      </a-table>

      <!-- 产线 / 材质 / 主要产品：维度 × 各年废品率 -->
      <a-table
        v-else
        :columns="entityColumns"
        :data-source="entityTableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 1200 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('c')">
            <span :class="{ 'zero-value': !record[column.key] }">
              {{ formatRate(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 导入弹窗 -->
    <a-modal
      v-model:open="importModalVisible"
      :title="`废品率导入 - ${dimLabel}`"
      :width="600"
      @ok="handleImportConfirm"
      @cancel="handleImportCancel"
    >
      <a-alert
        message="导入说明"
        :description="importTip"
        type="warning"
        show-icon
        style="margin-bottom: 16px"
      />
      <a-form :label-col="{ span: 6 }" :wrapper-col="{ span: 18 }">
        <a-form-item label="统计维度">
          <a-tag color="blue">{{ dimLabel }}</a-tag>
        </a-form-item>
        <a-form-item label="选择文件" required>
          <a-upload
            :file-list="fileList"
            :before-upload="beforeUpload"
            @remove="handleRemoveFile"
            :accept="'.xlsx,.xls'"
          >
            <a-button>
              <UploadOutlined />
              选择Excel文件
            </a-button>
          </a-upload>
          <div class="upload-tip">{{ importFileTip }}</div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { message } from 'ant-design-vue'
import {
  SearchOutlined,
  ReloadOutlined,
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

// ========== 常量 ==========
const unit = '%'
const monthLabels = [
  '1月', '2月', '3月', '4月', '5月', '6月',
  '7月', '8月', '9月', '10月', '11月', '12月'
]

const yearOptions = (() => {
  const y = new Date().getFullYear()
  // 产线 / 材质 / 主要产品展示近 6 年
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

type DimKey = 'month' | 'line' | 'material' | 'product'

const dimMeta: Record<DimKey, { label: string; firstCol: string; names: string[] }> = {
  month: { label: '年度废品率', firstCol: '年份', names: [] },
  line: {
    label: '产线废品率',
    firstCol: '产线',
    names: [
      '造型一线大件',
      '造型一线中件',
      '造型二线大件',
      '造型二线中件',
      '造型三线HWS',
      '造型三线KW'
    ]
  },
  material: {
    label: '材质废品率',
    firstCol: '材质',
    names: ['球铁', '灰铁', '蠕铁']
  },
  product: {
    label: '主要产品废品率',
    firstCol: '产品系列',
    names: ['WP12', 'WP13', 'WP10/WD615', 'WP10.5H', 'WP15', 'WP6', 'WP12T', 'WP2.3']
  }
}

const dimKey = ref<DimKey>('month')
const dimLabel = computed(() => dimMeta[dimKey.value].label)
const firstCol = computed(() => dimMeta[dimKey.value].firstCol)
const rowNames = computed(() => dimMeta[dimKey.value].names)

// ========== 查询表单 ==========
const searchForm = reactive({
  yearFrom: yearOptions[0],
  yearTo: yearOptions[yearOptions.length - 1]
})

const activeYears = computed(() => {
  const from = yearOptions.indexOf(searchForm.yearFrom)
  const to = yearOptions.indexOf(searchForm.yearTo)
  const [a, b] = from >= 0 && to >= 0 && from <= to ? [from, to] : [0, yearOptions.length - 1]
  return yearOptions.slice(a, b + 1)
})

const handleSearch = () => {
  // 年度范围变化后由 computed 自动刷新表格
}

const handleReset = () => {
  searchForm.yearFrom = yearOptions[0]
  searchForm.yearTo = yearOptions[yearOptions.length - 1]
  handleSearch()
}

/**
 * 数据来源：Excel 导入后写入本地。
 * - monthly[年][月] = 内部废品率
 * - line/material/product: 维度名 → 年 → 废品率
 *   （product 与产线/材质同为单值，不再区分内废/外废）
 */
const STORAGE_KEY = 'mes_screen_data_scrap_rates'

interface ScrapRatesStore {
  monthly: Record<string, number[]>
  line: Record<string, Record<string, number>>
  material: Record<string, Record<string, number>>
  product: Record<string, Record<string, number>>
}

function buildFromMatrix(
  names: string[],
  data: number[][]
): Record<string, Record<string, number>> {
  const years = ['2024', '2025', '2026']
  const out: Record<string, Record<string, number>> = {}
  names.forEach((name, i) => {
    out[name] = {}
    years.forEach((y, yi) => {
      out[name][y] = data[yi][i]
    })
  })
  return out
}

function defaultStore(): ScrapRatesStore {
  // 主要产品：与产线/材质一致，单值（内废+外废综合，约 1.0% 量级）
  const productMatrix = [
    [1.07, 1.04, 1.12, 1.07, 1.07, 1.03],
    [1.11, 1.07, 1.09, 1.13, 1.05, 1.07],
    [1.04, 1.07, 1.02, 1.07, 1.06, 1.0],
    [1.09, 1.05, 1.12, 1.07, 1.1, 1.03],
    [1.02, 1.07, 1.04, 1.09, 1.05, 1.01],
    [1.06, 1.04, 1.09, 1.02, 1.07, 1.05],
    [1.13, 1.09, 1.15, 1.07, 1.11, 1.09],
    [1.0, 1.04, 0.98, 1.06, 1.02, 1.0]
  ]

  return {
    monthly: {
      2022: [1.42, 1.38, 1.45, 1.31, 1.29, 1.36, 1.4, 1.33, 1.28, 1.3, 1.34, 1.27],
      2023: [1.35, 1.3, 1.28, 1.32, 1.26, 1.24, 1.29, 1.25, 1.22, 1.27, 1.3, 1.24],
      2024: [1.28, 1.25, 1.22, 1.2, 1.19, 1.24, 1.26, 1.21, 1.18, 1.2, 1.23, 1.17],
      2025: [1.22, 1.19, 1.18, 1.15, 1.14, 1.17, 1.2, 1.16, 1.13, 1.15, 1.18, 1.12],
      2026: [1.18, 1.16, 1.15, 1.12, 1.1, 1.14, 1.16, 1.13, 1.11, 1.12, 1.15, 1.09]
    },
    line: buildFromMatrix(metaLineNames(), [
      [1.1, 1.6, 1.3, 1.8, 1.5, 1.2],
      [1.3, 1.8, 1.5, 1.6, 1.4, 1.3],
      [1.2, 1.5, 1.4, 1.5, 1.6, 1.2]
    ]),
    material: buildFromMatrix(metaMaterialNames(), [
      [1.12, 1.35, 1.48],
      [1.25, 1.42, 1.55],
      [1.18, 1.38, 1.5]
    ]),
    product: buildFromMatrix(metaProductNames(), productMatrix)
  }
}

function metaLineNames() {
  return dimMeta.line.names
}
function metaMaterialNames() {
  return dimMeta.material.names
}
function metaProductNames() {
  return dimMeta.product.names
}

function loadStore(): ScrapRatesStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as ScrapRatesStore
      if (parsed && parsed.monthly && parsed.line && parsed.material && parsed.product) {
        // 兼容旧版 product 内废/外废结构：合并为单值
        const product: Record<string, Record<string, number>> = {}
        Object.entries(parsed.product).forEach(([name, val]) => {
          if (val && typeof val === 'object' && 'internal' in (val as any)) {
            const p = val as any
            product[name] = {}
            Object.keys(p.internal || {}).forEach(y => {
              product[name][y] =
                (Number(p.internal[y]) || 0) + (Number(p.external?.[y]) || 0)
            })
          } else {
            product[name] = val as Record<string, number>
          }
        })
        return {
          monthly: parsed.monthly,
          line: parsed.line,
          material: parsed.material,
          product
        }
      }
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<ScrapRatesStore>(loadStore())

function persistStore() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      monthly: store.monthly,
      line: store.line,
      material: store.material,
      product: store.product
    })
  )
}

// ========== 表格列 ==========
const monthColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  { title: '年份', key: 'name', dataIndex: 'name', width: 100, fixed: 'left' },
  ...monthLabels.map((label, i) => ({
    title: label,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 90,
    align: 'center'
  })),
  { title: '年平均', key: 'avg', dataIndex: 'avg', width: 110, align: 'center' }
])

const entityColumns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  {
    title: firstCol.value,
    key: 'name',
    dataIndex: 'name',
    width: 150,
    fixed: 'left'
  },
  ...activeYears.value.map((y, i) => ({
    title: `${y}年`,
    key: `c${i + 1}`,
    dataIndex: `c${i + 1}`,
    width: 110,
    align: 'center'
  }))
])

// ========== 表格数据 ==========
const monthTableData = computed(() => {
  return activeYears.value.map((y, idx) => {
    const values = store.monthly[y] ?? monthLabels.map(() => 0)
    const row: Record<string, any> = {
      key: y,
      index: idx + 1,
      name: `${y}年`,
      avg:
        values.length > 0
          ? Math.round((values.reduce((s, v) => s + (v || 0), 0) / values.length) * 100) / 100
          : 0
    }
    values.forEach((v, i) => {
      row[`c${i + 1}`] = v ?? 0
    })
    return row
  })
})

const entityTableData = computed(() => {
  const years = activeYears.value
  const dim = dimKey.value
  const map =
    dim === 'line' ? store.line : dim === 'material' ? store.material : store.product
  return rowNames.value.map((name, idx) => {
    const row: Record<string, any> = {
      key: name,
      index: idx + 1,
      name
    }
    years.forEach((y, i) => {
      row[`c${i + 1}`] = map[name]?.[y] ?? 0
    })
    return row
  })
})

const formatRate = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return Number(v).toFixed(2)
}

// ========== 导入 ==========
const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(() => {
  const years = activeYears.value
  const yRange = `${years[0]}年~${years[years.length - 1]}年`
  if (dimKey.value === 'month') {
    return `导入年度废品率（月度明细），覆盖 ${yRange} 各月数据。列格式：年份、${monthLabels.join('、')}（${unit}）。`
  }
  if (dimKey.value === 'product') {
    return `导入主要产品废品率，覆盖 ${yRange}。列格式：产品系列、${years.map(y => `${y}年`).join('、')}（${unit}）。与产线/材质一致，不区分内废/外废。`
  }
  return `导入${dimLabel.value}，覆盖 ${yRange} 综合废品率。列格式：${firstCol.value}、${years.map(y => `${y}年`).join('、')}（${unit}）。供质量大屏「铸件综合废品率」展示。`
})

const importFileTip = computed(() => {
  if (dimKey.value === 'month') {
    return '仅支持 .xlsx、.xls；导入后覆盖年度范围内各月数据'
  }
  if (dimKey.value === 'product') {
    return '仅支持 .xlsx、.xls；导入后覆盖产品在年度范围内的废品率，不区分内废/外废'
  }
  return `仅支持 .xlsx、.xls；导入后覆盖${dimLabel.value}在年度范围内的数据，供质量大屏「铸件综合废品率」展示`
})

const handleImport = () => {
  fileList.value = []
  importModalVisible.value = true
}

const handleImportCancel = () => {
  fileList.value = []
}

const beforeUpload = (file: any) => {
  fileList.value = [file]
  return false
}

const handleRemoveFile = () => {
  fileList.value = []
}

const parseYear = (row: any): string =>
  String(row['年份'] || row['年度'] || row['year'] || '')
    .replace(/年$/, '')
    .trim()

const handleImportConfirm = () => {
  if (fileList.value.length === 0) {
    message.warning('请选择要导入的文件')
    return
  }
  const file = fileList.value[0]
  const reader = new FileReader()
  reader.onload = e => {
    try {
      const workbook = XLSX.read(e.target?.result, { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      if (rows.length === 0) {
        message.warning('导入文件无有效数据')
        return
      }

      const years = activeYears.value

      if (dimKey.value === 'month') {
        years.forEach(y => {
          if (!store.monthly[y]) store.monthly[y] = monthLabels.map(() => 0)
        })
        rows.forEach(row => {
          const year = parseYear(row)
          if (!years.includes(year)) return
          if (!store.monthly[year]) store.monthly[year] = monthLabels.map(() => 0)
          store.monthly[year] = monthLabels.map(
            m => Number(row[m]) || Number(row[m.replace('月', '')]) || 0
          )
        })
      } else {
        // 产线 / 材质 / 主要产品：统一单值导入
        const dim = dimKey.value
        const map =
          dim === 'line' ? store.line : dim === 'material' ? store.material : store.product
        const names = rowNames.value
        const keyCol = firstCol.value
        names.forEach(name => {
          if (!map[name]) map[name] = {}
        })
        rows.forEach(row => {
          const item = String(
            row[keyCol] || row['产线'] || row['材质'] || row['产品系列'] || row['产品'] || row['name'] || ''
          ).trim()
          if (!names.includes(item)) return
          if (!map[item]) map[item] = {}
          years.forEach(y => {
            const v = Number(row[`${y}年`] ?? row[y])
            if (!Number.isNaN(v) && (row[`${y}年`] !== undefined || row[y] !== undefined)) {
              map[item][y] = v || 0
            }
          })
        })
      }

      persistStore()
      message.success(
        `导入成功（${dimLabel.value}），共处理 ${rows.length} 行，质量大屏相关模块将同步使用`
      )
      importModalVisible.value = false
      fileList.value = []
    } catch {
      message.error('文件解析失败，请检查文件格式是否正确')
    }
  }
  reader.readAsArrayBuffer(file)
}

// ========== 模板下载 / 导出 ==========
const buildSheetRows = () => {
  const years = activeYears.value
  if (dimKey.value === 'month') {
    const header = ['年份', ...monthLabels]
    const body = years.map(y => {
      const values = store.monthly[y] ?? monthLabels.map(() => 0)
      return [`${y}年`, ...values]
    })
    return { header, body }
  }
  const dim = dimKey.value
  const map =
    dim === 'line' ? store.line : dim === 'material' ? store.material : store.product
  const header = [firstCol.value, ...years.map(y => `${y}年`)]
  const body = rowNames.value.map(name => [
    name,
    ...years.map(y => map[name]?.[y] ?? 0)
  ])
  return { header, body }
}

const handleDownloadTemplate = () => {
  const { header, body } = buildSheetRows()
  const emptyBody = body.map(row => row.map((cell, i) => (i === 0 ? cell : '')))
  const ws = XLSX.utils.aoa_to_sheet([header, ...emptyBody])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  XLSX.writeFile(wb, `废品率_${dimLabel.value}_导入模板.xlsx`)
  message.success('模板下载成功')
}

const handleExport = () => {
  const { header, body } = buildSheetRows()
  const ws = XLSX.utils.aoa_to_sheet([header, ...body])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  XLSX.writeFile(
    wb,
    `废品率_${dimLabel.value}_${new Date().toISOString().slice(0, 10)}.xlsx`
  )
  message.success('导出成功')
}
</script>

<style scoped>
.external-scrap-report {
  /* 依赖 style.css 公共 filter-card / report-card */
}

.filter-card :deep(.ant-form-item) {
  margin-bottom: 0;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
}

.table-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
}

.inline-tabs :deep(.ant-tabs-nav) {
  margin-bottom: 0;
}

.inline-tabs :deep(.ant-tabs-tab) {
  padding: 8px 0;
}

.table-unit {
  flex-shrink: 0;
  font-size: 13px;
  color: #666;
}

.zero-value {
  color: #bfbfbf;
}

.upload-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
}
</style>
