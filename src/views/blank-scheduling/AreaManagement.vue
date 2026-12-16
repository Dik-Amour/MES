<template>
  <div class="area-management">
    <!-- 顶部查询栏 -->
    <a-card :bordered="false" class="filter-card">
      <a-form layout="inline" :model="searchForm">
        <a-form-item label="区域名称">
          <a-input
            v-model:value="searchForm.areaName"
            placeholder="请输入区域名称"
            allow-clear
            style="width: 180px"
            @press-enter="handleSearch"
          />
        </a-form-item>
        <a-form-item label="产线名称">
          <a-select
            v-model:value="searchForm.lineName"
            placeholder="请选择产线"
            allow-clear
            style="width: 160px"
          >
            <a-select-option v-for="l in lineOptions" :key="l" :value="l">{{ l }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item>
          <a-space :size="8">
            <a-button type="primary" @click="handleSearch">
              <SearchOutlined /> 查询
            </a-button>
            <a-button @click="handleReset">
              <ReloadOutlined /> 重置
            </a-button>
          </a-space>
        </a-form-item>
      </a-form>
    </a-card>

    <!-- 功能按钮卡片 -->
    <a-card :bordered="false" class="action-card">
      <a-space :size="8">
        <a-button type="primary" @click="handleAdd">
          <PlusOutlined /> 新增区域
        </a-button>
        <a-button :disabled="!selectedRowKeys.length" @click="handleBatchDelete">
          <DeleteOutlined /> 批量删除
        </a-button>
        <a-button @click="handleExport">
          <ExportOutlined /> 导出
        </a-button>
      </a-space>
      <span v-if="selectedRowKeys.length" class="selected-tip">已选 {{ selectedRowKeys.length }} 条</span>
    </a-card>

    <!-- 主表格：排产区域列表 -->
    <a-card :bordered="false" class="table-card">
      <a-table
        :columns="columns"
        :data-source="filteredData"
        :loading="loading"
        :pagination="pagination"
        :row-selection="rowSelection"
        :scroll="{ x: 1500 }"
        row-key="id"
        size="middle"
        @change="handleTableChange"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'stationCount'">
            {{ (record as AreaRow).stationCount }}
          </template>
          <template v-else-if="column.key === 'disabledStations'">
            {{ (record as AreaRow).disabledStations }}
          </template>
          <template v-else-if="column.key === 'occupied'">
            <a-tag :color="occupiedOf(record as AreaRow) > 0 ? 'orange' : 'default'">
              {{ occupiedOf(record as AreaRow) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="handleViewOccupation(record as AreaRow)">
                <ProfileOutlined /> 占用详情
              </a-button>
              <a-button type="link" size="small" @click="handleEdit(record as AreaRow)">
                <EditOutlined /> 编辑
              </a-button>
              <a-button type="link" size="small" danger @click="handleDelete(record as AreaRow)">
                <DeleteOutlined /> 删除
              </a-button>
            </a-space>
          </template>
        </template>
        <template #emptyText>
          <span>暂无排产区域</span>
        </template>
      </a-table>
    </a-card>

    <!-- 新增/编辑区域弹窗 -->
    <a-modal
      v-model:open="modalVisible"
      :title="isEdit ? '编辑排产区域' : '新增排产区域'"
      :width="720"
      ok-text="保存"
      cancel-text="取消"
      :confirm-loading="saving"
      @ok="handleModalOk"
      @cancel="handleModalCancel"
    >
      <a-form :model="formData" :label-col="{ span: 6 }" :wrapper-col="{ span: 17 }">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="区域名称" required>
              <a-input
                v-model:value="formData.areaName"
                placeholder="请输入区域名称"
                :maxlength="30"
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="区域编号" required>
              <a-input
                v-model:value="formData.areaCode"
                placeholder="请输入区域编号"
                :maxlength="20"
                allow-clear
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="产线名称" required>
              <a-select v-model:value="formData.lineName" placeholder="请选择产线">
                <a-select-option v-for="l in lineOptions" :key="l" :value="l">{{ l }}</a-select-option>
              </a-select>
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="区域工位数量" required>
              <a-input-number
                v-model:value="formData.stationCount"
                :min="1"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="停用工位">
              <a-input-number
                v-model:value="formData.disabledStations"
                :min="0"
                :precision="0"
                placeholder="请输入"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="已占用">
              <a-input-number :value="formData.occupied" disabled style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :span="24">
            <a-form-item label="备注" :label-col="{ span: 3 }" :wrapper-col="{ span: 20 }">
              <a-textarea
                v-model:value="formData.remark"
                placeholder="请输入备注"
                :rows="2"
                :maxlength="200"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-modal>

    <!-- 占用详情弹窗 -->
    <a-modal
      v-model:open="occupationVisible"
      :title="`占用详情 - ${currentArea?.areaName ?? ''}`"
      :width="900"
      :footer="null"
      @cancel="occupationVisible = false"
    >
      <div class="occupation-summary">
        <a-space :size="24">
          <span>区域工位：<b>{{ currentArea?.stationCount ?? 0 }}</b></span>
          <span>停用工位：<b>{{ currentArea?.disabledStations ?? 0 }}</b></span>
          <span>已占用：<b class="highlight">{{ occupiedOf(currentArea) }}</b></span>
          <span>可用工位：<b>{{ availableOf(currentArea) }}</b></span>
        </a-space>
      </div>
      <a-table
        :columns="occupationColumns"
        :data-source="currentArea?.occupations ?? []"
        :pagination="false"
        :scroll="{ x: 720 }"
        row-key="blankPartNo"
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'stations'">
            {{ (record as Occupation).stations }}
          </template>
          <template v-else-if="column.key === 'startTime'">
            {{ formatTime((record as Occupation).startTime) }}
          </template>
          <template v-else-if="column.key === 'expectedRelease'">
            {{ formatTime((record as Occupation).expectedRelease) }}
          </template>
          <template v-else-if="column.key === 'status'">
            <a-tag v-if="record.status === '生产中'" color="processing">生产中</a-tag>
            <a-tag v-else-if="record.status === '已预约'" color="orange">已预约</a-tag>
            <a-tag v-else>已释放</a-tag>
          </template>
        </template>
        <template #emptyText>
          <span>该区域暂无工位占用</span>
        </template>
      </a-table>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { message, Modal } from 'ant-design-vue'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx'
import {
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ExportOutlined,
  ProfileOutlined
} from '@ant-design/icons-vue'

// ---------- 类型定义 ----------
interface Occupation {
  blankPartNo: string
  blankName: string
  stations: number
  startTime: string
  expectedRelease: string
  status: '生产中' | '已预约' | '已释放'
}

interface AreaRow {
  id: number
  areaName: string
  areaCode: string
  lineName: string
  stationCount: number
  disabledStations: number
  lastUpdater: string
  updateTime: string
  remark: string
  occupations: Occupation[]
}

// ---------- 主数据（mock） ----------
const lineOptions = ['新产品线', '大机线', '曲轴线', '机体线']

const formatTime = (value: string) => (value ? dayjs(value).format('MM-DD HH:mm') : '-')

// 已占用 = 状态为「生产中 / 已预约」的占用工位之和
const occupiedOf = (row?: { occupations?: Occupation[] } | null) => {
  if (!row?.occupations) return 0
  return row.occupations
    .filter(o => o.status !== '已释放')
    .reduce((sum, o) => sum + o.stations, 0)
}

const availableOf = (row?: { stationCount?: number | null; disabledStations?: number | null; occupations?: Occupation[] } | null) => {
  if (!row) return 0
  return Math.max((row.stationCount ?? 0) - (row.disabledStations ?? 0) - occupiedOf(row), 0)
}

// ---------- 区域 mock 数据 ----------
const areas = ref<AreaRow[]>([
  {
    id: 1,
    areaName: '新产品线',
    areaCode: 'XCP01',
    lineName: '新产品线',
    stationCount: 20,
    disabledStations: 0,
    lastUpdater: '胡锦其',
    updateTime: '2026-01-26 09:43:32',
    remark: '',
    occupations: [
      {
        blankPartNo: 'A003',
        blankName: '新品机体',
        stations: 4,
        startTime: '2026-01-25 08:00',
        expectedRelease: '2026-01-27 08:00',
        status: '生产中'
      }
    ]
  },
  {
    id: 2,
    areaName: '大机地坑',
    areaCode: 'AREA001',
    lineName: '大机线',
    stationCount: 20,
    disabledStations: 2,
    lastUpdater: '胡锦其',
    updateTime: '2026-01-26 09:43:17',
    remark: '2 个工位检修停用',
    occupations: [
      {
        blankPartNo: 'A001',
        blankName: '机体A',
        stations: 3,
        startTime: '2025-12-16 08:00',
        expectedRelease: '2025-12-17 08:00',
        status: '生产中'
      },
      {
        blankPartNo: 'A002',
        blankName: '机体B',
        stations: 2,
        startTime: '2025-12-16 08:00',
        expectedRelease: '2025-12-18 08:00',
        status: '已预约'
      }
    ]
  },
  {
    id: 3,
    areaName: '曲轴线',
    areaCode: 'QZ01',
    lineName: '曲轴线',
    stationCount: 10,
    disabledStations: 1,
    lastUpdater: '胡锦其',
    updateTime: '2026-01-26 09:42:13',
    remark: '',
    occupations: [
      {
        blankPartNo: 'Q001',
        blankName: '曲轴A',
        stations: 4,
        startTime: '2026-01-24 08:00',
        expectedRelease: '2026-01-26 08:00',
        status: '生产中'
      }
    ]
  },
  {
    id: 4,
    areaName: '曲轴线',
    areaCode: 'QZ02',
    lineName: '大机线',
    stationCount: 20,
    disabledStations: 0,
    lastUpdater: '胡锦其',
    updateTime: '2026-01-26 09:42:59',
    remark: '',
    occupations: []
  },
  {
    id: 5,
    areaName: '200地坑',
    areaCode: '200',
    lineName: '大机线',
    stationCount: 20,
    disabledStations: 3,
    lastUpdater: '胡锦其',
    updateTime: '2026-01-26 09:44:00',
    remark: '地坑改造中',
    occupations: [
      {
        blankPartNo: 'B011',
        blankName: '机体C',
        stations: 5,
        startTime: '2026-01-25 08:00',
        expectedRelease: '2026-01-28 08:00',
        status: '生产中'
      },
      {
        blankPartNo: 'B012',
        blankName: '机体D',
        stations: 3,
        startTime: '2026-01-26 08:00',
        expectedRelease: '2026-01-29 08:00',
        status: '已预约'
      }
    ]
  },
  {
    id: 6,
    areaName: '机体线',
    areaCode: 'YXQY1',
    lineName: '机体线',
    stationCount: 20,
    disabledStations: 0,
    lastUpdater: '胡锦其',
    updateTime: '2026-01-26 09:43:47',
    remark: '',
    occupations: [
      {
        blankPartNo: 'A002',
        blankName: '机体B',
        stations: 6,
        startTime: '2026-01-23 08:00',
        expectedRelease: '2026-01-27 08:00',
        status: '生产中'
      }
    ]
  }
])

// ---------- 顶部查询 ----------
const searchForm = reactive({
  areaName: '',
  lineName: undefined as string | undefined
})

const loading = ref(false)
const selectedRowKeys = ref<number[]>([])

const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0,
  showSizeChanger: true,
  showQuickJumper: true,
  showTotal: (total: number) => `共 ${total} 条`
})

const filteredData = computed(() => {
  let list = areas.value
  const nameKw = searchForm.areaName.trim().toLowerCase()
  if (nameKw) list = list.filter(a => a.areaName.toLowerCase().includes(nameKw))
  if (searchForm.lineName) list = list.filter(a => a.lineName === searchForm.lineName)
  pagination.total = list.length
  return list
})

const columns = [
  { title: '区域名称', dataIndex: 'areaName', key: 'areaName', width: 150 },
  { title: '区域编号', dataIndex: 'areaCode', key: 'areaCode', width: 130 },
  { title: '产线名称', dataIndex: 'lineName', key: 'lineName', width: 140 },
  { title: '区域工位数量', key: 'stationCount', width: 130 },
  { title: '停用工位', key: 'disabledStations', width: 110 },
  { title: '已占用', key: 'occupied', width: 100 },
  { title: '最后更新人', dataIndex: 'lastUpdater', key: 'lastUpdater', width: 120 },
  { title: '更新时间', dataIndex: 'updateTime', key: 'updateTime', width: 170 },
  { title: '备注', dataIndex: 'remark', key: 'remark', width: 200 },
  { title: '操作', key: 'action', width: 220, fixed: 'right' as const }
]

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys: Array<string | number>) => {
    selectedRowKeys.value = keys as number[]
  }
}))

const handleSearch = () => {
  pagination.current = 1
}

const handleReset = () => {
  searchForm.areaName = ''
  searchForm.lineName = undefined
  pagination.current = 1
}

const handleTableChange = (pag: { current?: number; pageSize?: number }) => {
  pagination.current = pag.current ?? 1
  pagination.pageSize = pag.pageSize ?? pagination.pageSize
}

// ---------- 导出 ----------
const handleExport = () => {
  const list = filteredData.value
  if (!list.length) {
    message.warning('当前筛选结果无数据可导出')
    return
  }
  const header = [
    '区域名称',
    '区域编号',
    '产线名称',
    '区域工位数量',
    '停用工位',
    '已占用',
    '最后更新人',
    '更新时间',
    '备注'
  ]
  const rows = list.map(a => [
    a.areaName,
    a.areaCode,
    a.lineName,
    a.stationCount,
    a.disabledStations,
    occupiedOf(a),
    a.lastUpdater,
    a.updateTime,
    a.remark
  ])
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '排产区域管理')
  XLSX.writeFile(wb, `排产区域管理_${dayjs().format('YYYYMMDDHHmm')}.xlsx`)
  message.success(`导出成功，共 ${list.length} 条`)
}

// ---------- 占用详情 ----------
const occupationVisible = ref(false)
const currentArea = ref<AreaRow | null>(null)

const occupationColumns = [
  { title: '毛坯件号', dataIndex: 'blankPartNo', key: 'blankPartNo', width: 130 },
  { title: '毛坯名称', dataIndex: 'blankName', key: 'blankName', width: 160 },
  { title: '占用工位', key: 'stations', width: 110 },
  { title: '开始时间', key: 'startTime', width: 140 },
  { title: '预计释放时间', key: 'expectedRelease', width: 150 },
  { title: '状态', key: 'status', width: 110 }
]

const handleViewOccupation = (record: AreaRow) => {
  currentArea.value = record
  occupationVisible.value = true
}

// ---------- 新增/编辑区域 ----------
const modalVisible = ref(false)
const isEdit = ref(false)
const editingId = ref(0)
const saving = ref(false)

const defaultFormData = () => ({
  areaName: '',
  areaCode: '',
  lineName: undefined as string | undefined,
  stationCount: null as number | null,
  disabledStations: 0 as number | null,
  occupied: 0,
  remark: ''
})

const formData = reactive(defaultFormData())

const resetForm = () => {
  Object.assign(formData, defaultFormData())
}

const handleAdd = () => {
  isEdit.value = false
  editingId.value = 0
  resetForm()
  modalVisible.value = true
}

const handleEdit = (record: AreaRow) => {
  isEdit.value = true
  editingId.value = record.id
  Object.assign(formData, {
    areaName: record.areaName,
    areaCode: record.areaCode,
    lineName: record.lineName,
    stationCount: record.stationCount,
    disabledStations: record.disabledStations,
    occupied: occupiedOf(record),
    remark: record.remark
  })
  modalVisible.value = true
}

const handleModalCancel = () => {
  modalVisible.value = false
}

const handleModalOk = () => {
  const areaName = formData.areaName.trim()
  const areaCode = formData.areaCode.trim()
  if (!areaName) {
    message.warning('请输入区域名称')
    return
  }
  if (!areaCode) {
    message.warning('请输入区域编号')
    return
  }
  if (!formData.lineName) {
    message.warning('请选择产线名称')
    return
  }
  if (formData.stationCount === null) {
    message.warning('请输入区域工位数量')
    return
  }
  const duplicate = areas.value.some(
    a => a.areaCode === areaCode && a.id !== editingId.value
  )
  if (duplicate) {
    message.warning(`区域编号「${areaCode}」已存在`)
    return
  }
  const existing = areas.value.find(a => a.id === editingId.value)
  const occupied = existing ? occupiedOf(existing) : 0
  const disabled = formData.disabledStations ?? 0
  if (disabled + occupied > formData.stationCount!) {
    message.warning('停用工位与已占用之和不能大于区域工位数量')
    return
  }

  saving.value = true
  setTimeout(() => {
    const payload = {
      areaName,
      areaCode,
      lineName: formData.lineName!,
      stationCount: formData.stationCount!,
      disabledStations: disabled,
      remark: formData.remark.trim(),
      lastUpdater: 'admin',
      updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss')
    }

    if (isEdit.value) {
      const idx = areas.value.findIndex(a => a.id === editingId.value)
      if (idx !== -1) {
        areas.value[idx] = { ...areas.value[idx], ...payload }
      }
      message.success('保存成功')
    } else {
      areas.value.unshift({ id: Date.now(), ...payload, occupations: [] })
      message.success('新增成功')
      pagination.current = 1
    }
    saving.value = false
    modalVisible.value = false
  }, 400)
}

// ---------- 删除 ----------
const handleDelete = (record: AreaRow) => {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除区域「${record.areaName}」（${record.areaCode}）吗？`,
    okButtonProps: { danger: true },
    onOk() {
      areas.value = areas.value.filter(a => a.id !== record.id)
      selectedRowKeys.value = selectedRowKeys.value.filter(k => k !== record.id)
      message.success('删除成功')
    }
  })
}

const handleBatchDelete = () => {
  Modal.confirm({
    title: '确认批量删除',
    content: `确定删除选中的 ${selectedRowKeys.value.length} 个区域吗？`,
    okButtonProps: { danger: true },
    onOk() {
      areas.value = areas.value.filter(a => !selectedRowKeys.value.includes(a.id))
      selectedRowKeys.value = []
      message.success('删除成功')
    }
  })
}
</script>

<style scoped>
.area-management {
  padding: 16px;
}

.filter-card {
  margin-bottom: 16px;
}

.action-card {
  margin-bottom: 16px;
  display: flex;
  align-items: center;
}

.selected-tip {
  margin-left: 12px;
  color: #999;
}

.table-card {
  margin-bottom: 16px;
}

.occupation-summary {
  margin-bottom: 12px;
  padding: 8px 12px;
  background: #fafafa;
  border: 1px solid #f0f0f0;
  border-radius: 4px;
}

.occupation-summary .highlight {
  color: #fa8c16;
}
</style>
