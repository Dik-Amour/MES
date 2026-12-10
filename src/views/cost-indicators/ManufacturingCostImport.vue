<template>
  <div class="manufacturing-cost-import">
    <a-card :bordered="false" class="table-card">
      <div class="table-toolbar">
        <span class="table-title">单位产品制造成本</span>
        <a-space :size="12">
          <span class="table-unit">单位：元</span>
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

      <!-- 行=年份，列=制造成本 / 可控成本 -->
      <a-table
        :columns="columns"
        :data-source="tableData"
        :pagination="false"
        row-key="key"
        :scroll="{ x: 800 }"
        size="middle"
        bordered
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'manufacturing' || column.key === 'controllable'">
            <span :class="{ 'cell-zero': !record[column.key] }">
              {{ formatValue(record[column.key]) }}
            </span>
          </template>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:open="importModalVisible"
      title="制造成本导入"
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
            仅支持 .xlsx、.xls；按年份覆盖写入。单位为元，大屏展示时由后端除以出产数折算，本页不处理除法。
          </div>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { message } from 'ant-design-vue'
import {
  UploadOutlined,
  DownloadOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'
import * as XLSX from 'xlsx'

/** 制造成本：单位产品制造成本（单位：元），供成本大屏「单位产品制造成本」模块 */
const STORAGE_KEY = 'mes_cost_manufacturing_data'

const yearOptions = (() => {
  const y = new Date().getFullYear()
  return Array.from({ length: 6 }, (_, i) => String(y - 5 + i))
})()

type ManufacturingRow = {
  manufacturing: number
  controllable: number
}

type ManufacturingStore = Record<string, ManufacturingRow>

function defaultStore(): ManufacturingStore {
  const manufacturing = [2200, 2350, 2280, 2420, 2380, 2450]
  const controllable = [1850, 1920, 1880, 1950, 1920, 1980]
  return Object.fromEntries(
    yearOptions.map((y, i) => [
      y,
      {
        manufacturing: manufacturing[i] ?? 0,
        controllable: controllable[i] ?? 0
      }
    ])
  )
}

function loadStore(): ManufacturingStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...defaultStore(), ...(JSON.parse(raw) as ManufacturingStore) }
  } catch {
    // ignore
  }
  return defaultStore()
}

const store = reactive<ManufacturingStore>(loadStore())

function persistStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

const columns = [
  { title: '序号', key: 'index', dataIndex: 'index', width: 70, align: 'center' as const },
  { title: '年份', key: 'year', dataIndex: 'year', width: 120, align: 'center' as const },
  { title: '制造成本', key: 'manufacturing', dataIndex: 'manufacturing', width: 160, align: 'center' as const },
  { title: '可控成本', key: 'controllable', dataIndex: 'controllable', width: 160, align: 'center' as const }
]

const tableData = computed(() =>
  yearOptions.map((year, idx) => {
    const item = store[year] ?? { manufacturing: 0, controllable: 0 }
    return {
      key: year,
      index: idx + 1,
      year: `${year}年`,
      manufacturing: item.manufacturing,
      controllable: item.controllable
    }
  })
)

const formatValue = (v: number | undefined) => {
  if (v === undefined || v === null || v === 0) return '-'
  return v
}

// ========== 导入 ==========
const importModalVisible = ref(false)
const fileList = ref<any[]>([])

const importTip = computed(
  () =>
    `导入【单位产品制造成本】：列含 年份、制造成本、可控成本（单位：元），覆盖近 ${yearOptions.length} 年。按年份覆盖写入；大屏展示时由后端除以出产数，本页不做除法。`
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
        store[year] = {
          manufacturing: Number(row['制造成本'] ?? row['manufacturing'] ?? 0) || 0,
          controllable: Number(row['可控成本'] ?? row['controllable'] ?? 0) || 0
        }
      })
      persistStore()
      message.success('导入成功，成本大屏将同步展示')
      handleImportCancel()
    } catch {
      message.error('解析 Excel 失败，请检查文件格式')
    }
  }
  reader.readAsArrayBuffer(file)
}

// ========== 模板 / 导出 ==========
function downloadWorkbook(filename: string, sheetName: string, data: unknown[][]) {
  const ws = XLSX.utils.aoa_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
}

const buildRows = () =>
  yearOptions.map((y) => {
    const item = store[y] ?? { manufacturing: 0, controllable: 0 }
    return [y, item.manufacturing, item.controllable]
  })

const handleDownloadTemplate = () => {
  downloadWorkbook('制造成本模板.xlsx', '单位产品制造成本', [
    ['年份', '制造成本', '可控成本'],
    ...buildRows()
  ])
}

const handleExport = () => {
  downloadWorkbook('制造成本.xlsx', '单位产品制造成本', [
    ['年份', '制造成本', '可控成本'],
    ...buildRows()
  ])
}
</script>

<style scoped>
.manufacturing-cost-import {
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
