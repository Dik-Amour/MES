<template>
  <div class="device-binding">
    <!-- 搜索：条件在左，查询/重置居右 -->
    <a-card :bordered="false" class="filter-card">
      <div class="filter-row">
        <a-form layout="inline" :model="query">
          <a-form-item label="所属大屏">
            <a-select v-model:value="query.screenId" placeholder="全部大屏" allow-clear style="width: 150px">
              <a-select-option v-for="s in screens" :key="s.screenId" :value="s.screenId">{{ s.screenName }}</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="绑定状态">
            <a-select v-model:value="query.bindState" placeholder="全部" allow-clear style="width: 110px">
              <a-select-option value="bound">已绑定</a-select-option>
              <a-select-option value="unbound">未绑定</a-select-option>
              <a-select-option value="error">异常</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="节点类型">
            <a-select v-model:value="query.deviceType" placeholder="全部" allow-clear style="width: 120px">
              <a-select-option v-for="t in DEVICE_TYPES" :key="t.code" :value="t.code">{{ t.name }}</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="产线">
            <a-select v-model:value="query.line" placeholder="全部" allow-clear style="width: 120px">
              <a-select-option v-for="l in lineOptions" :key="l" :value="l">{{ l }}</a-select-option>
            </a-select>
          </a-form-item>
        </a-form>
        <div class="filter-actions">
          <a-button type="primary" @click="handleSearch"><SearchOutlined /> 查询</a-button>
          <a-button @click="handleReset"><ReloadOutlined /> 重置</a-button>
        </div>
      </div>
    </a-card>

    <!-- 主表：节点 ↔ 子工位 -->
    <a-card :bordered="false" class="table-card">
      <a-table
        :columns="columns"
        :data-source="filteredRows"
        :pagination="pagination"
        :scroll="{ x: 1500 }"
        row-key="rowKey"
        size="middle"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'screen'">
            {{ record.screenName }}
          </template>
          <template v-else-if="column.key === 'node'">
            <div>
              <div class="cell-strong">{{ record.label }}</div>
              <div class="cell-muted">{{ record.nodeId }}</div>
            </div>
          </template>
          <template v-else-if="column.key === 'deviceType'">
            {{ typeName(record.deviceType) }}
          </template>
          <template v-else-if="column.key === 'bindState'">
            <a-tag v-if="record.bindState === 'bound'" color="green">已绑定</a-tag>
            <a-tag v-else-if="record.bindState === 'error'" color="red">异常</a-tag>
            <a-tag v-else>未绑定</a-tag>
          </template>
          <template v-else-if="column.key === 'station'">
            <template v-if="record.stationCode && record.station">
              <div class="cell-strong">{{ record.station.stationName }} / {{ record.station.subStationName }}</div>
              <div class="cell-muted">{{ record.station.subStationCode }}</div>
            </template>
            <span v-else class="cell-muted">—</span>
          </template>
          <template v-else-if="column.key === 'line'">
            {{ record.station?.lineName || '—' }}
          </template>
          <template v-else-if="column.key === 'isDevice'">
            <a-tag v-if="record.station?.isDevice" color="blue">是</a-tag>
            <a-tag v-else-if="record.station" color="default">否</a-tag>
            <span v-else class="cell-muted">—</span>
          </template>
          <template v-else-if="column.key === 'device'">
            <template v-if="record.station?.isDevice">
              <div class="cell-strong">{{ record.station.deviceName || '—' }}</div>
              <div class="cell-muted">{{ record.station.deviceCode || '—' }}</div>
            </template>
            <span v-else class="cell-muted">—</span>
          </template>
          <template v-else-if="column.key === 'asset'">
            {{ record.station?.assetCode || '—' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="openSingleBind(record as BindRow)">
                {{ record.stationCode ? '换绑' : '绑定' }}
              </a-button>
              <a-button
                type="link" size="small" danger
                :disabled="!record.stationCode"
                @click="singleUnbind(record as BindRow)"
              >解绑</a-button>
            </a-space>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 绑定/换绑弹窗：选子工位（与大屏管理一致） -->
    <a-modal
      v-model:open="bindModalVisible"
      title="绑定工位"
      :width="1040"
      ok-text="确认绑定"
      cancel-text="取消"
      @ok="confirmBind"
    >
      <a-form layout="inline" style="margin-bottom: 10px">
        <a-form-item label="产线">
          <a-input v-model:value="stationQuery.line" placeholder="产线名称" allow-clear style="width: 130px" />
        </a-form-item>
        <a-form-item label="工位名称">
          <a-input v-model:value="stationQuery.station" placeholder="工位名称" allow-clear style="width: 130px" />
        </a-form-item>
        <a-form-item label="子工位名称">
          <a-input v-model:value="stationQuery.sub" placeholder="子工位名称" allow-clear style="width: 130px" />
        </a-form-item>
        <a-form-item label="是否设备">
          <a-select v-model:value="stationQuery.isDevice" placeholder="全部" allow-clear style="width: 100px">
            <a-select-option :value="true">是</a-select-option>
            <a-select-option :value="false">否</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item>
          <a-checkbox v-model:checked="stationQuery.onlyFree">仅看可用</a-checkbox>
        </a-form-item>
      </a-form>
      <a-table
        :columns="stationPickColumns"
        :data-source="stationPickRows"
        :pagination="{ pageSize: 6 }"
        :scroll="{ y: 300 }"
        size="small"
        row-key="subStationCode"
        @row-click="onStationRowClick"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'isDevice'">
            <a-tag :color="(record as MesStation).isDevice ? 'blue' : 'default'">
              {{ (record as MesStation).isDevice ? '是' : '否' }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'device'">
            <span v-if="(record as MesStation).isDevice">{{ (record as MesStation).deviceName || '—' }}</span>
            <span v-else class="cell-muted">—</span>
          </template>
          <template v-else-if="column.key === 'bound'">
            <a-tag v-if="conflictOf(record as MesStation)" color="orange">
              {{ conflictOf(record as MesStation) }}
            </a-tag>
            <span v-else class="cell-muted">可用</span>
          </template>
          <template v-else-if="column.key === 'pick'">
            <a-radio
              :checked="pickedStationCode === (record as MesStation).subStationCode"
              @click.stop="pickedStationCode = (record as MesStation).subStationCode"
            />
          </template>
        </template>
      </a-table>
      <div class="picked-bar">
        <span>已选：</span>
        <a-tag v-if="pickedStation" color="blue">
          {{ pickedStation.subStationCode }} · {{ pickedStation.stationName }} / {{ pickedStation.subStationName }}
        </a-tag>
        <span v-else class="cell-muted">未选择</span>
      </div>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { message, Modal } from 'ant-design-vue'
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import {
  SCREENS, MES_STATIONS, DEVICE_TYPES,
  typeName, stationByCode,
  type ScreenConfig, type MesStation
} from './mockData'

// ---------- 与大屏管理共用：节点绑定子工位 ----------
interface BindRow {
  rowKey: string
  screenId: string
  screenName: string
  nodeId: string
  label: string
  deviceType: string
  stationCode?: string
  station?: MesStation
  bindState: 'bound' | 'unbound' | 'error'
}

const screens = ref<ScreenConfig[]>(JSON.parse(JSON.stringify(SCREENS)))

const deriveRows = (): BindRow[] => {
  const rows: BindRow[] = []
  screens.value.forEach(s => {
    s.nodes.forEach(n => {
      const st = stationByCode(n.stationCode)
      let bindState: BindRow['bindState'] = 'unbound'
      if (n.stationCode && st) bindState = 'bound'
      else if (n.stationCode && !st) bindState = 'error'
      rows.push({
        rowKey: `${s.screenId}::${n.nodeId}`,
        screenId: s.screenId,
        screenName: s.screenName,
        nodeId: n.nodeId,
        label: n.label,
        deviceType: n.deviceType,
        stationCode: n.stationCode,
        station: st,
        bindState
      })
    })
  })
  return rows
}

const rows = ref<BindRow[]>(deriveRows())

const syncToScreens = () => {
  screens.value.forEach(s => {
    s.nodes.forEach(n => {
      const row = rows.value.find(r => r.screenId === s.screenId && r.nodeId === n.nodeId)
      if (!row) return
      n.stationCode = row.stationCode
      n.deviceCode = row.station?.isDevice ? row.station.deviceCode : undefined
    })
  })
}

// ---------- 筛选 ----------
const query = reactive({
  screenId: undefined as string | undefined,
  bindState: undefined as string | undefined,
  deviceType: undefined as string | undefined,
  line: undefined as string | undefined
})
const applied = reactive({
  screenId: undefined as string | undefined,
  bindState: undefined as string | undefined,
  deviceType: undefined as string | undefined,
  line: undefined as string | undefined
})

const lineOptions = computed(() => [...new Set(MES_STATIONS.map(s => s.lineName))])

const handleSearch = () => {
  Object.assign(applied, {
    screenId: query.screenId,
    bindState: query.bindState,
    deviceType: query.deviceType,
    line: query.line
  })
  pagination.current = 1
}
const handleReset = () => {
  query.screenId = undefined
  query.bindState = undefined
  query.deviceType = undefined
  query.line = undefined
  handleSearch()
}

const filteredRows = computed(() =>
  rows.value.filter(r => {
    if (applied.screenId && r.screenId !== applied.screenId) return false
    if (applied.bindState && r.bindState !== applied.bindState) return false
    if (applied.deviceType && r.deviceType !== applied.deviceType) return false
    if (applied.line && r.station?.lineName !== applied.line) return false
    return true
  })
)

const pagination = reactive({ pageSize: 10, current: 1, showSizeChanger: true })

const columns = [
  { title: '所属大屏', key: 'screen', width: 110 },
  { title: '节点', key: 'node', width: 160 },
  { title: '节点类型', key: 'deviceType', width: 100 },
  { title: '绑定状态', key: 'bindState', width: 90 },
  { title: '产线', key: 'line', width: 100 },
  { title: '工位 / 子工位', key: 'station', width: 200 },
  { title: '是否设备', key: 'isDevice', width: 90 },
  { title: '设备', key: 'device', width: 160 },
  { title: '设备资产编号', key: 'asset', width: 130 },
  { title: '操作', key: 'action', width: 120, fixed: 'right' as const }
]

// ---------- 绑定弹窗（选子工位） ----------
const bindModalVisible = ref(false)
const singleTargetKey = ref('')
const pickedStationCode = ref('')
const stationQuery = reactive({
  line: '',
  station: '',
  sub: '',
  isDevice: undefined as boolean | undefined,
  onlyFree: true
})

const stationPickColumns = [
  { title: '选择', key: 'pick', width: 50 },
  { title: '产线', dataIndex: 'lineName', width: 100 },
  { title: '工位', dataIndex: 'stationName', width: 100 },
  { title: '子工位', dataIndex: 'subStationName', width: 120 },
  { title: '子工位编号', dataIndex: 'subStationCode', width: 120 },
  { title: '是否设备', key: 'isDevice', width: 80 },
  { title: '设备', key: 'device', width: 120 },
  { title: '占用', key: 'bound', width: 130 }
]

const conflictOf = (s: MesStation) => {
  const owner = rows.value.find(
    r => r.stationCode === s.subStationCode && r.rowKey !== singleTargetKey.value
  )
  return owner ? `${owner.screenName}/${owner.label}` : ''
}

const stationPickRows = computed(() => {
  const lineKw = stationQuery.line.trim().toLowerCase()
  const stKw = stationQuery.station.trim().toLowerCase()
  const subKw = stationQuery.sub.trim().toLowerCase()
  return MES_STATIONS.filter(s => {
    if (lineKw && !s.lineName.toLowerCase().includes(lineKw)) return false
    if (stKw && !s.stationName.toLowerCase().includes(stKw)) return false
    if (subKw && !s.subStationName.toLowerCase().includes(subKw)) return false
    if (stationQuery.isDevice !== undefined && stationQuery.isDevice !== null && s.isDevice !== stationQuery.isDevice) return false
    if (stationQuery.onlyFree && conflictOf(s)) return false
    return true
  })
})

const pickedStation = computed(() => stationByCode(pickedStationCode.value))
const onStationRowClick = (record: MesStation) => {
  pickedStationCode.value = record.subStationCode
}

const resetStationQuery = (onlyFree: boolean) => {
  stationQuery.line = ''
  stationQuery.station = ''
  stationQuery.sub = ''
  stationQuery.isDevice = undefined
  stationQuery.onlyFree = onlyFree
}

const openSingleBind = (r: BindRow) => {
  singleTargetKey.value = r.rowKey
  pickedStationCode.value = r.stationCode || ''
  resetStationQuery(false) // 换绑时可见含自己的占用
  bindModalVisible.value = true
}

const stationDisplayName = (s: MesStation) =>
  s.isDevice && s.deviceName ? s.deviceName : s.subStationName

const applyStationToRow = (row: BindRow, st: MesStation) => {
  row.stationCode = st.subStationCode
  row.station = st
  row.bindState = 'bound'
  row.label = stationDisplayName(st)
}

const confirmBind = () => {
  if (!pickedStationCode.value) {
    message.warning('请选择工位')
    return
  }
  const st = stationByCode(pickedStationCode.value)
  if (!st) {
    message.warning('子工位编号不存在')
    return
  }
  const row = rows.value.find(r => r.rowKey === singleTargetKey.value)
  if (!row) return
  const conflict = rows.value.find(
    r => r.stationCode === st.subStationCode && r.rowKey !== row.rowKey
  )
  if (conflict) {
    message.warning(`该工位已被「${conflict.screenName}/${conflict.label}」绑定，请先解绑或换绑`)
    return
  }
  const old = row.stationCode
  applyStationToRow(row, st)
  syncToScreens()
  message.success(old ? '换绑成功' : '绑定成功')
  bindModalVisible.value = false
}

const singleUnbind = (r: BindRow) => {
  Modal.confirm({
    title: '确认解绑',
    content: `确定解除「${r.label}」与工位 ${r.stationCode} 的绑定吗？`,
    okButtonProps: { danger: true },
    onOk() {
      r.stationCode = undefined
      r.station = undefined
      r.bindState = 'unbound'
      syncToScreens()
      message.success('已解绑')
    }
  })
}
</script>

<style scoped>
.device-binding {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-card,
.table-card {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
}

.filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cell-strong {
  font-size: 13px;
  color: #262626;
}

.cell-muted {
  font-size: 12px;
  color: #8c8c8c;
}

.picked-bar {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed #f0f0f0;
}
</style>
