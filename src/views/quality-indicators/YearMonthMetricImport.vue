<template>
  <!-- key 绑定指标：同组件路由切换时强制重挂载，避免 store/表头串页 -->
  <div :key="metricKey" class="year-month-metric-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <span class="table-title">{{ metricLabel }}</span>
        <a-space :size="12">
          <span class="table-unit">单位：{{ unit }}</span>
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
        </a-space>
      </div>

      <!-- 年份 | 期间列 | 年度 -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: columns.length * 100 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key.startsWith('m') || column.key === 'annual'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      :title="`${metricLabel}导入`"
      :width="640"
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
        <a-form-item label="指标">
          <a-tag color="blue">{{ metricLabel }}</a-tag>
        </a-form-item>
        <a-form-item label="选择文件" required>
          <a-upload
            v-model:file-list="fileList"
            :before-upload="beforeUpload"
            :accept="'.xlsx,.xls'"
            @remove="handleRemoveFile"
          >
            <a-button>
              <UploadOutlined />
              选择Excel文件
            </a-button>
          </a-upload>
          <div class="upload-tip">
            表头统一为：年份、{{ periods.join('、') }}、年度。按年份覆盖写入。
          </div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { message } from 'ant-design-vue'
import {
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

/** 生产零公里PPM（季度）/ 废品损失总额（月度）：年份 | 期间 | 年度 */
const route = useRoute()

const monthPeriods = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
const quarterPeriods = ['一季度', '二季度', '三季度', '四季度']

const metricMeta: Record<
  string,
  {
    label: string
    unit: string
    storageKey: string
    base: number
    amp: number
    periods: string[]
  }
> = {
  'zero-ppm': {
    label: '生产零公里PPM',
    unit: 'ppm',
    storageKey: 'mes_quality_zero_ppm',
    base: 32,
    amp: 8,
    periods: quarterPeriods
  },
  'scrap-loss-total': {
    label: '废品损失总额',
    unit: '万元',
    storageKey: 'mes_quality_scrap_loss_total',
    base: 147,
    amp: 18,
    periods: monthPeriods
  }
}

/** 响应路由：同组件在 zero-ppm / scrap-loss-total 间切换时刷新 */
const metricKey = computed(() =>
  String(route.meta.metric ?? route.path.split('/').pop() ?? 'zero-ppm')
)
const meta = computed(() => metricMeta[metricKey.value] ?? metricMeta['zero-ppm'])
const metricLabel = computed(() => meta.value.label)
const unit = computed(() => meta.value.unit)
const storageKey = computed(() => meta.value.storageKey)
const periods = computed(() => meta.value.periods)
const isQuarter = computed(() => metricKey.value === 'zero-ppm')

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 5 }, (_, i) => String(y - 4 + i))
})()

type MetricYearRow = { months: number[]; annual: number }
type YearStore = Record<string, MetricYearRow>

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

function buildYearRow(
  base: number,
  amp: number,
  yearSeed: number,
  periodList: string[]
): MetricYearRow {
  const monthsData = periodList.map((_, mi) => {
    const raw =
      base + Math.sin(yearSeed * 0.55 + mi * 0.7) * amp + Math.cos(yearSeed + mi * 0.4) * amp * 0.35
    return round2(raw)
  })
  const annual = round2(monthsData.reduce((s, v) => s + v, 0) / periodList.length)
  return { months: monthsData, annual }
}

function defaultStore(m: (typeof metricMeta)[string]): YearStore {
  const out: YearStore = {}
  yearOptions.forEach((y, yi) => {
    out[y] = buildYearRow(m.base, m.amp, Number(y) + yi, m.periods)
  })
  return out
}

function loadStore(key: string): YearStore {
  const m = metricMeta[key] ?? metricMeta['zero-ppm']
  try {
    const raw = localStorage.getItem(m.storageKey)
    if (raw) {
      return { ...defaultStore(m), ...(JSON.parse(raw) as YearStore) }
    }
  } catch {
    // ignore
  }
  return defaultStore(m)
}

const store = reactive<YearStore>(loadStore(metricKey.value))

// 路由切换后重载对应指标数据（配合 :key 重挂载也会走这里）
watch(metricKey, (key) => {
  const next = loadStore(key)
  Object.keys(store).forEach((k) => delete store[k])
  Object.assign(store, next)
})

function persistStore() {
  localStorage.setItem(storageKey.value, JSON.stringify(store))
}

const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 60, align: 'center' as const, fixed: 'left' as const },
  { title: '年份', key: 'year', dataIndex: 'year', width: 90, align: 'center' as const, fixed: 'left' as const },
  ...periods.value.map((p, i) => ({
    title: p,
    key: `m${i + 1}`,
    dataIndex: `m${i + 1}`,
    width: isQuarter.value ? 100 : 88,
    align: 'center' as const
  })),
  { title: '年度', key: 'annual', dataIndex: 'annual', width: 100, align: 'center' as const }
])

const tableData = computed(() =>
  yearOptions.map((year, idx) => {
    const row = store[year]
    const item: Record<string, any> = {
      key: year,
      index: idx + 1,
      year: `${year}年`,
      annual: row?.annual ?? 0
    }
    periods.value.forEach((_, mi) => {
      item[`m${mi + 1}`] = row?.months?.[mi] ?? 0
    })
    return item
  })
)

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(
  () =>
    `导入【${metricLabel.value}】：列含 年份、${periods.value.join('、')}、年度（${unit.value}）。按年份覆盖写入。${
      isQuarter.value ? '零公里PPM 按季度统计。' : ''
    }`
)

const handleImport = () => {
  fileList.value = []
  importModalVisible.value = true
}

const handleImportCancel = () => {
  importModalVisible.value = false
  fileList.value = []
}

const handleRemoveFile = () => {
  fileList.value = []
}

const beforeUpload = (file: File) => {
  fileList.value = [file]
  return false
}

const handleImportConfirm = () => {
  if (!fileList.value.length) {
    message.warning('请选择 Excel 文件')
    return
  }
  const file = fileList.value[0] as unknown as File
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target?.result as ArrayBuffer)
      const wb = XLSX.read(data, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' })
      rows.forEach((row) => {
        const year = String(row['年份'] ?? row['year'] ?? '')
          .trim()
          .replace(/年$/, '')
        if (!year) return
        const periodList = periods.value
        const monthsData = periodList.map((_, mi) => {
          const raw = row[`${mi + 1}月`] ?? row[periodList[mi]] ?? row[`${periodList[mi]}`]
          if (raw === undefined || raw === null || raw === '') return 0
          return Number(raw) || 0
        })
        const annualRaw = row['年度']
        const annual =
          annualRaw !== undefined && annualRaw !== null && annualRaw !== ''
            ? Number(annualRaw) || 0
            : round2(monthsData.reduce((s, v) => s + v, 0) / periodList.length)
        store[year] = { months: monthsData, annual }
      })
      persistStore()
      message.success(`导入成功：${metricLabel.value}`)
      handleImportCancel()
    } catch {
      message.error('解析 Excel 失败，请检查文件格式')
    }
  }
  reader.readAsArrayBuffer(file)
}

function downloadWorkbook(filename: string, sheetName: string, data: unknown[][]) {
  const ws = XLSX.utils.aoa_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
}

function buildSheetRows() {
  const periodList = periods.value
  return [
    ['年份', ...periodList, '年度'],
    ...tableData.value.map((r) => [
      r.year,
      ...periodList.map((_, i) => r[`m${i + 1}`] ?? 0),
      r.annual ?? 0
    ])
  ]
}

const handleDownloadTemplate = () => {
  downloadWorkbook(`${metricLabel.value}模板.xlsx`, metricLabel.value, buildSheetRows())
}

const handleExport = () => {
  downloadWorkbook(`${metricLabel.value}.xlsx`, metricLabel.value, buildSheetRows())
}
</script>

<style scoped>
.year-month-metric-import {
  padding: 16px;
}

.table-card {
  margin-bottom: 16px;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.table-title {
  font-size: 15px;
  font-weight: 600;
}

.table-unit {
  color: #666;
  font-size: 13px;
}

.cell-zero {
  color: #bbb;
}

.upload-tip {
  margin-top: 8px;
  color: #888;
  font-size: 12px;
}
</style>
