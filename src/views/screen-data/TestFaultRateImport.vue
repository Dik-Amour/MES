<template>
  <div class="test-fault-rate-import">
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

    <!-- 报表卡片：操作按钮在表格上方左侧 -->
    <a-card :bordered="false" class="report-card">
      <div class="table-toolbar">
        <a-space :size="8" class="table-actions">
          <a-tabs v-model:activeKey="dimKey" class="inline-tabs">
            <a-tab-pane key="factory" tab="专业厂" />
            <a-tab-pane key="line" tab="产线" />
          </a-tabs>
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
        <span class="table-unit">单位：ppm　数据来源：导入</span>
      </div>
      <a-table
        :columns="columns"
        :data-source="tableData"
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
      title="试车故障率导入"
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
          <div class="upload-tip">
            仅支持 .xlsx、.xls；导入后覆盖当前维度在年度范围内的数据，供质量大屏「试车故障率 ppm」展示
          </div>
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

// ========== 常量：与质量大屏「试车故障率 ppm」一致 ==========
const unit = 'ppm'
const metricLabel = '试车故障率'
const STORAGE_KEY = 'mes_screen_data_test_fault_rate'

type DimKey = 'factory' | 'line'

/** 专业厂（默认 tab，与大屏 faultMode=factory 对应） */
const factoryNames = [
  '一号厂',
  '二号厂',
  '三号厂',
  '四号厂',
  '燃气动力',
  '博杜安',
  '材料成型中心'
]

/** 产线（与大屏 faultXLine 一致） */
const lineNames = [
  '造型一线大件',
  '造型一线中件',
  '造型二线大件',
  '造型二线中件',
  '造型三线KW',
  '造型三线HWS'
]

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

const dimKey = ref<DimKey>('factory')

const dimLabel = computed(() => (dimKey.value === 'factory' ? '专业厂' : '产线'))

const rowNames = computed(() =>
  dimKey.value === 'factory' ? factoryNames : lineNames
)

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
 * factory/line → 维度名 → 年份 → ppm
 * 供质量大屏 QualityDashboard「试车故障率 ppm」读取
 */
interface FaultStore {
  factory: Record<string, Record<string, number>>
  line: Record<string, Record<string, number>>
}

/** 默认近 6 年数据 */
function buildFromYears(
  names: string[],
  yearData: number[][]
): Record<string, Record<string, number>> {
  const years = (() => {
    const y = new Date().getFullYear()
    return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
  })()
  const out: Record<string, Record<string, number>> = {}
  names.forEach((name, i) => {
    out[name] = {}
    years.forEach((y, yi) => {
      const row = yearData[yi % yearData.length] ?? yearData[0]
      out[name][y] = row[i] ?? 0
    })
  })
  return out
}

function defaultStore(): FaultStore {
  return {
    factory: buildFromYears(factoryNames, [
      [1.0, 1.08, 1.05, 1.1, 1.06, 1.08, 1.12],
      [1.1, 1.05, 1.08, 1.04, 1.09, 1.05, 1.06],
      [1.0, 1.02, 1.03, 1.01, 1.04, 1.02, 1.0],
      [1.05, 1.07, 1.04, 1.08, 1.05, 1.06, 1.1],
      [1.08, 1.03, 1.06, 1.02, 1.07, 1.04, 1.05],
      [1.02, 1.04, 1.01, 1.05, 1.03, 1.02, 1.02]
    ]),
    line: buildFromYears(lineNames, [
      [1.12, 1.05, 1.15, 0.98, 1.06, 1.1],
      [1.08, 1.02, 1.1, 0.95, 1.04, 1.08],
      [1.0, 0.98, 1.05, 0.92, 1.02, 1.03],
      [1.1, 1.04, 1.12, 0.96, 1.05, 1.09],
      [1.06, 1.0, 1.08, 0.94, 1.03, 1.06],
      [1.02, 0.99, 1.06, 0.93, 1.01, 1.04]
    ])
  }
}

function loadStore(): FaultStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as FaultStore
      if (parsed && parsed.factory && parsed.line) return parsed
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<FaultStore>(loadStore())

function persistStore() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ factory: store.factory, line: store.line })
  )
}

// ========== 表格 ==========
const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  {
    title: dimKey.value === 'factory' ? '专业厂' : '产线',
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

const tableData = computed(() => {
  const years = activeYears.value
  const map = dimKey.value === 'factory' ? store.factory : store.line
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

const importTip = computed(
  () =>
    `导入【${dimLabel.value}】试车故障率，覆盖 ${activeYears.value[0]}年~${activeYears.value[activeYears.value.length - 1]}年 数据。列格式：${dimLabel.value}、${activeYears.value.map(y => `${y}年`).join('、')}（${unit}）。导入后质量大屏「试车故障率 ppm」按此展示。`
)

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
      const dim = dimKey.value
      const names = rowNames.value
      const map = dim === 'factory' ? store.factory : store.line

      names.forEach(name => {
        if (!map[name]) map[name] = {}
      })

      const nameKey = dim === 'factory' ? '专业厂' : '产线'
      rows.forEach(row => {
        const item = String(
          row[nameKey] || row['专业厂'] || row['产线'] || row['name'] || ''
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

      persistStore()
      message.success(
        `导入成功（${dimLabel.value}），共处理 ${rows.length} 行，质量大屏「试车故障率 ppm」将同步使用`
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
  const names = rowNames.value
  const map = dimKey.value === 'factory' ? store.factory : store.line
  const firstCol = dimKey.value === 'factory' ? '专业厂' : '产线'
  const header = [firstCol, ...years.map(y => `${y}年`)]
  const body = names.map(name => [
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
  XLSX.writeFile(wb, `${metricLabel}_${dimLabel.value}_导入模板.xlsx`)
  message.success('模板下载成功')
}

const handleExport = () => {
  const { header, body } = buildSheetRows()
  const ws = XLSX.utils.aoa_to_sheet([header, ...body])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, dimLabel.value.slice(0, 20))
  XLSX.writeFile(
    wb,
    `${metricLabel}_${dimLabel.value}_${new Date().toISOString().slice(0, 10)}.xlsx`
  )
  message.success('导出成功')
}
</script>

<style scoped>
.test-fault-rate-import {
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
  gap: 8px;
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
