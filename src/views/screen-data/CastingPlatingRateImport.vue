<template>
  <div class="casting-plating-import">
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
        <span class="table-unit">单位：%　数据来源：导入</span>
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
      title="铸件刷镀率导入"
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
            仅支持 .xlsx、.xls；导入后覆盖各产线在年度范围内的刷镀率，供质量大屏「铸件刷镀率」展示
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

// ========== 常量：与质量大屏「铸件刷镀率」一致 ==========
const unit = '%'
const metricLabel = '铸件刷镀率'
const STORAGE_KEY = 'mes_screen_data_casting_plating_rate'

const lineNames = [
  '造型一线大件',
  '造型一线中件',
  '造型二线大件',
  '造型二线中件',
  '造型三线HWS',
  '造型三线KW'
]

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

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
 * byLine[产线][年份] = 刷镀率(%)
 * 供质量大屏 QualityDashboard「铸件刷镀率」读取
 */
interface PlatingStore {
  byLine: Record<string, Record<string, number>>
}

function defaultStore(): PlatingStore {
  // 默认近 6 年 × 产线（与质量大屏银镀率图一致量级）
  const byLine: Record<string, Record<string, number>> = {}
  const years = (() => {
    const y = new Date().getFullYear()
    return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
  })()
  // 每年产线基准，轻微波动
  const bases = [1.05, 1.12, 1.08, 1.1, 1.06, 1.09]
  lineNames.forEach((line, i) => {
    byLine[line] = {}
    years.forEach((y, yi) => {
      byLine[line][y] =
        Math.round((bases[i] + Math.sin(i * 0.8 + yi * 0.6) * 0.06) * 100) / 100
    })
  })
  return { byLine }
}

function loadStore(): PlatingStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as PlatingStore
      if (parsed && parsed.byLine) return parsed
    }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<PlatingStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ byLine: store.byLine }))
}

// ========== 表格 ==========
const columns = computed(() => [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' },
  { title: '产线', key: 'name', dataIndex: 'name', width: 150, fixed: 'left' },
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
  return lineNames.map((name, idx) => {
    const row: Record<string, any> = {
      key: name,
      index: idx + 1,
      name
    }
    years.forEach((y, i) => {
      row[`c${i + 1}`] = store.byLine[name]?.[y] ?? 0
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
    `导入各产线铸件刷镀率，覆盖 ${activeYears.value[0]}年~${activeYears.value[activeYears.value.length - 1]}年 数据。列格式：产线、${activeYears.value.map(y => `${y}年`).join('、')}（${unit}）。导入后质量大屏「铸件刷镀率」按此展示。`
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
      lineNames.forEach(name => {
        if (!store.byLine[name]) store.byLine[name] = {}
      })

      rows.forEach(row => {
        const lineName = String(row['产线'] || row['产线名称'] || row['line'] || '').trim()
        if (!lineNames.includes(lineName)) return
        if (!store.byLine[lineName]) store.byLine[lineName] = {}
        years.forEach(y => {
          const v = Number(row[`${y}年`] ?? row[y])
          if (!Number.isNaN(v) && (row[`${y}年`] !== undefined || row[y] !== undefined)) {
            store.byLine[lineName][y] = v || 0
          }
        })
      })

      persistStore()
      message.success(`导入成功，共处理 ${rows.length} 行，质量大屏「铸件刷镀率」将同步使用`)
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
  const header = ['产线', ...years.map(y => `${y}年`)]
  const body = lineNames.map(name => [
    name,
    ...years.map(y => store.byLine[name]?.[y] ?? 0)
  ])
  return { header, body }
}

const handleDownloadTemplate = () => {
  const { header, body } = buildSheetRows()
  const emptyBody = body.map(row => row.map((cell, i) => (i === 0 ? cell : '')))
  const ws = XLSX.utils.aoa_to_sheet([header, ...emptyBody])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '铸件刷镀率')
  XLSX.writeFile(wb, `${metricLabel}_导入模板.xlsx`)
  message.success('模板下载成功')
}

const handleExport = () => {
  const { header, body } = buildSheetRows()
  const ws = XLSX.utils.aoa_to_sheet([header, ...body])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '铸件刷镀率')
  XLSX.writeFile(wb, `${metricLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`)
  message.success('导出成功')
}
</script>

<style scoped>
.casting-plating-import {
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
  margin-bottom: 16px;
}

.table-actions {
  flex-shrink: 0;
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
