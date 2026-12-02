<template>
  <div class="icon-manage">
    <!-- 搜索栏：条件在左，查询/重置居右 -->
    <a-card :bordered="false" class="filter-card">
      <div class="filter-row">
        <a-form layout="inline" :model="query">
          <a-form-item label="节点类型">
            <a-input
              v-model:value="query.name"
              placeholder="请输入节点类型"
              allow-clear
              style="width: 160px"
              @press-enter="handleSearch"
            />
          </a-form-item>
        </a-form>
        <div class="filter-actions">
          <a-button type="primary" @click="handleSearch"><SearchOutlined /> 查询</a-button>
          <a-button @click="handleReset"><ReloadOutlined /> 重置</a-button>
        </div>
      </div>
    </a-card>

    <!-- 节点类型表格：新增在表格左上方 -->
    <a-card :bordered="false" class="panel-card">
      <div class="table-toolbar">
        <a-button type="primary" @click="openTypeModal()"><PlusOutlined /> 新增</a-button>
      </div>
      <a-table
        :columns="typeColumns"
        :data-source="filteredTypes"
        :pagination="false"
        row-key="id"
        size="middle"
        :scroll="{ x: 1100 }"
      >
        <template #bodyCell="{ column, record, index }">
          <template v-if="column.key === 'seq'">
            {{ index + 1 }}
          </template>
          <template v-else-if="column.key === 'name'">
            <b>{{ (record as DeviceTypeItem).name }}</b>
          </template>
          <template v-else-if="column.key === 'icon'">
            <div class="icon-cell">
              <div class="type-icon">
                <component
                  v-if="iconOf((record as DeviceTypeItem).code)?.iconName && iconComp(iconOf((record as DeviceTypeItem).code)!.iconName)"
                  :is="iconComp(iconOf((record as DeviceTypeItem).code)!.iconName)"
                />
                <span v-else>{{ (record as DeviceTypeItem).name.slice(0, 1) }}</span>
              </div>
              <span class="icon-name-text">{{ iconOf((record as DeviceTypeItem).code)?.iconName || '—' }}</span>
            </div>
          </template>
          <template v-else-if="column.key === 'refCount'">
            <a-tag :color="countTypeRefs((record as DeviceTypeItem).code) ? 'blue' : 'default'">
              {{ countTypeRefs((record as DeviceTypeItem).code) }}
            </a-tag>
          </template>
          <template v-else-if="column.key === 'createdBy'">
            {{ (record as DeviceTypeItem).createdBy || '—' }}
          </template>
          <template v-else-if="column.key === 'createdAt'">
            {{ (record as DeviceTypeItem).createdAt || '—' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="4">
              <a-button type="link" size="small" @click="openReference(record as DeviceTypeItem)">
                查看引用
              </a-button>
              <a-button type="link" size="small" @click="openTypeModal(record as DeviceTypeItem)">
                <EditOutlined /> 编辑
              </a-button>
              <a-button type="link" size="small" danger @click="deleteType(record as DeviceTypeItem)">
                <DeleteOutlined /> 删除
              </a-button>
            </a-space>
          </template>
        </template>
      </a-table>
    </a-card>

    <!-- 新增/编辑节点类型（从系统图标库选择） -->
    <a-modal
      v-model:open="typeModalVisible"
      :title="typeModalTitle"
      :width="560"
      ok-text="保存"
      cancel-text="取消"
      @ok="saveType"
    >
      <a-form :label-col="{ span: 5 }" :wrapper-col="{ span: 19 }">
        <a-form-item label="节点类型" required>
          <a-select
            v-model:value="typeForm.name"
            placeholder="请选择节点类型（生产管理字典配置）"
            allow-clear
            style="width: 100%"
            @change="onTypeDictChange"
          >
            <a-select-option
              v-for="d in NODE_TYPE_DICT"
              :key="d.value"
              :value="d.label"
              :disabled="isDictValueUsed(d.value)"
            >
              {{ d.label }}
            </a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="类型编码" required>
          <a-input v-model:value="typeForm.code" placeholder="由字典带出，全局唯一" disabled />
        </a-form-item>
        <a-form-item label="节点图标" required>
          <div class="node-icon-field">
            <div class="icon-pick-input" @click="iconDrawerVisible = true">
              <template v-if="typeForm.iconName">
                <component :is="iconComp(typeForm.iconName)" class="pick-icon" />
                <span class="pick-name">{{ typeForm.iconName }}</span>
              </template>
              <span v-else class="pick-placeholder">点击选择图标</span>
            </div>
            <a-button
              type="primary"
              class="icon-pick-btn"
              @click="iconDrawerVisible = true"
            >
              <AppstoreOutlined />
            </a-button>
            <a-button
              v-if="typeForm.iconName"
              type="text"
              size="small"
              danger
              @click="typeForm.iconName = ''"
            >清除</a-button>
          </div>
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 系统图标抽屉 -->
    <a-drawer
      v-model:open="iconDrawerVisible"
      title="选择节点图标（系统内置）"
      :width="420"
      placement="right"
    >
      <div class="sys-icon-grid drawer-grid">
        <div
          v-for="item in SYSTEM_ICONS"
          :key="item.name"
          class="sys-icon-item"
          :class="{ active: typeForm.iconName === item.name }"
          :title="item.name"
          @click="pickIcon(item.name)"
        >
          <component :is="iconComp(item.name)" class="drawer-icon" />
          <span class="drawer-icon-label">{{ item.label }}</span>
          <span class="drawer-icon-name">{{ item.name }}</span>
        </div>
      </div>
    </a-drawer>

    <!-- 引用查询：与大屏管理 / 设备工位配置同口径（子工位绑定） -->
    <a-modal
      v-model:open="referenceVisible"
      :title="`引用查询 · ${referenceTypeName || ''}`"
      :width="1080"
      :footer="null"
    >
      <a-alert v-if="!referenceList.length" type="success" show-icon message="没有节点引用该类型图标，可安全删除。" />
      <a-table
        v-else
        :columns="[
          { title: '大屏', dataIndex: 'screenName', width: 100 },
          { title: '节点名称', dataIndex: 'label', width: 120 },
          { title: '绑定状态', key: 'bindState', width: 90 },
          { title: '产线', key: 'line', width: 90 },
          { title: '工位 / 子工位', key: 'station', width: 170 },
          { title: '子工位编号', key: 'stationCode', width: 110 },
          { title: '是否设备', key: 'isDevice', width: 80 },
          { title: '设备名称', key: 'deviceName', width: 130 },
          { title: '设备编号', key: 'deviceCode', width: 130 }
        ]"
        :data-source="referenceList"
        :pagination="false"
        size="small"
        row-key="nodeId"
        :scroll="{ x: 1100 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'bindState'">
            <a-tag v-if="record.bindState === 'bound'" color="green">已绑定</a-tag>
            <a-tag v-else-if="record.bindState === 'error'" color="red">异常</a-tag>
            <a-tag v-else>未绑定</a-tag>
          </template>
          <template v-else-if="column.key === 'line'">
            {{ record.lineName || '—' }}
          </template>
          <template v-else-if="column.key === 'station'">
            <template v-if="record.stationName">
              <div>{{ record.stationName }} / {{ record.subStationName }}</div>
            </template>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'stationCode'">
            {{ record.stationCode || '—' }}
          </template>
          <template v-else-if="column.key === 'isDevice'">
            <a-tag v-if="record.isDevice" color="blue">是</a-tag>
            <a-tag v-else-if="record.stationCode" color="default">否</a-tag>
            <span v-else>—</span>
          </template>
          <template v-else-if="column.key === 'deviceName'">
            {{ record.isDevice ? (record.deviceName || '—') : '—' }}
          </template>
          <template v-else-if="column.key === 'deviceCode'">
            <span v-if="record.isDevice && record.deviceCode" class="cell-muted">
              {{ record.deviceCode }}
            </span>
            <span v-else>—</span>
          </template>
        </template>
      </a-table>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, type Component } from 'vue'
import { message, Modal } from 'ant-design-vue'
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  AppstoreOutlined, SearchOutlined, ReloadOutlined,
  // 系统内置图标库（demo：与菜单配置同源，按需增减）
  RobotOutlined, ToolOutlined, FireOutlined, ExperimentOutlined,
  BuildOutlined, CarOutlined, ContainerOutlined, GatewayOutlined,
  DashboardOutlined, ApartmentOutlined, ClusterOutlined, ControlOutlined,
  DesktopOutlined, DatabaseOutlined, ApiOutlined, BgColorsOutlined,
  ThunderboltOutlined, CompassOutlined, HeatMapOutlined, NodeIndexOutlined,
  ShoppingCartOutlined, TeamOutlined, UserOutlined, SafetyOutlined
} from '@ant-design/icons-vue'
import {
  DEVICE_TYPES, SCREENS, stationByCode, stationByDeviceCode,
  type DeviceTypeItem, type IconItem
} from './mockData'

// 系统图标库：名称 + 中文标签（抽屉里图标下方展示）
const SYSTEM_ICONS: Array<{ name: string; label: string }> = [
  { name: 'RobotOutlined', label: '机械手' },
  { name: 'ToolOutlined', label: '工具' },
  { name: 'FireOutlined', label: '热处理' },
  { name: 'ExperimentOutlined', label: '实验检测' },
  { name: 'BuildOutlined', label: '造型' },
  { name: 'CarOutlined', label: '输送' },
  { name: 'ContainerOutlined', label: '容器仓储' },
  { name: 'GatewayOutlined', label: '网关' },
  { name: 'DashboardOutlined', label: '仪表盘' },
  { name: 'ApartmentOutlined', label: '产线' },
  { name: 'ClusterOutlined', label: '集群转运' },
  { name: 'ControlOutlined', label: '电柜控制' },
  { name: 'DesktopOutlined', label: '工控终端' },
  { name: 'DatabaseOutlined', label: '数据' },
  { name: 'ApiOutlined', label: '接口' },
  { name: 'BgColorsOutlined', label: '喷涂着色' },
  { name: 'ThunderboltOutlined', label: '抛丸' },
  { name: 'CompassOutlined', label: '导航定位' },
  { name: 'HeatMapOutlined', label: '熔炉' },
  { name: 'NodeIndexOutlined', label: '工艺节点' },
  { name: 'ShoppingCartOutlined', label: '物料' },
  { name: 'TeamOutlined', label: '人工工位' },
  { name: 'UserOutlined', label: '人员' },
  { name: 'SafetyOutlined', label: '安全' }
]

const ICON_COMP_MAP: Record<string, Component> = {
  RobotOutlined, ToolOutlined, FireOutlined, ExperimentOutlined,
  BuildOutlined, CarOutlined, ContainerOutlined, GatewayOutlined,
  DashboardOutlined, ApartmentOutlined, ClusterOutlined, ControlOutlined,
  DesktopOutlined, DatabaseOutlined, ApiOutlined, BgColorsOutlined,
  ThunderboltOutlined, CompassOutlined, HeatMapOutlined, NodeIndexOutlined,
  ShoppingCartOutlined, TeamOutlined, UserOutlined, SafetyOutlined
}

const iconComp = (name?: string): Component | null => (name ? ICON_COMP_MAP[name] || null : null)

// ---------- 图标（与类型 1:1） ----------
const allIcons = ref<IconItem[]>([
  { id: 'ic_01', name: '机械手-默认', deviceType: 'robot', iconName: 'RobotOutlined', dataUrl: '', uploadTime: '2026-03-01 10:00', refs: 0 },
  { id: 'ic_02', name: '热处理炉-默认', deviceType: 'heat_treatment', iconName: 'FireOutlined', dataUrl: '', uploadTime: '2026-03-01 10:05', refs: 0 },
  { id: 'ic_03', name: '磨床-默认', deviceType: 'grinder', iconName: 'ToolOutlined', dataUrl: '', uploadTime: '2026-03-02 09:20', refs: 0 },
  { id: 'ic_04', name: '造型机-默认', deviceType: 'molding', iconName: 'BuildOutlined', dataUrl: '', uploadTime: '2026-03-02 09:30', refs: 0 },
  { id: 'ic_05', name: '制芯机-默认', deviceType: 'core_machine', iconName: 'ExperimentOutlined', dataUrl: '', uploadTime: '2026-03-03 14:00', refs: 0 },
  { id: 'ic_06', name: '抛丸机-默认', deviceType: 'shot_blast', iconName: 'ThunderboltOutlined', dataUrl: '', uploadTime: '2026-03-03 14:10', refs: 0 },
  { id: 'ic_07', name: '喷粉机-默认', deviceType: 'powder_coating', iconName: 'BgColorsOutlined', dataUrl: '', uploadTime: '2026-03-04 11:00', refs: 0 },
  { id: 'ic_08', name: '输送线-默认', deviceType: 'conveyor', iconName: 'CarOutlined', dataUrl: '', uploadTime: '2026-03-04 11:20', refs: 0 },
  { id: 'ic_09', name: 'AGV-默认', deviceType: 'agv', iconName: 'ClusterOutlined', dataUrl: '', uploadTime: '2026-03-05 16:40', refs: 0 },
  { id: 'ic_10', name: '检测台-默认', deviceType: 'inspect', iconName: 'DashboardOutlined', dataUrl: '', uploadTime: '2026-03-05 16:45', refs: 0 },
  { id: 'ic_11', name: '熔炉-默认', deviceType: 'furnace', iconName: 'HeatMapOutlined', dataUrl: '', uploadTime: '2026-03-06 08:30', refs: 0 },
  { id: 'ic_12', name: '电柜-默认', deviceType: 'electric_cabinet', iconName: 'ControlOutlined', dataUrl: '', uploadTime: '2026-03-06 08:35', refs: 0 },
  { id: 'ic_13', name: '人工工位-通用', deviceType: 'manual_station', iconName: 'TeamOutlined', dataUrl: '', uploadTime: '2026-03-07 10:00', refs: 0 }
])

const iconOf = (typeCode: string) => allIcons.value.find(i => i.deviceType === typeCode)
const iconsOf = (typeCode: string) => allIcons.value.filter(i => i.deviceType === typeCode)

// ---------- 节点类型表格 ----------
const types = ref<DeviceTypeItem[]>(
  (JSON.parse(JSON.stringify(DEVICE_TYPES)) as DeviceTypeItem[]).map((t, i) => ({
    ...t,
    createdBy: ['张工', '李工', '王工'][i % 3],
    createdAt: `2026-03-${String(1 + (i % 20)).padStart(2, '0')} ${String(8 + (i % 10)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`
  }))
)
const sortedTypes = computed(() => [...types.value].sort((a, b) => a.sort - b.sort))

// 搜索
const query = reactive({ name: '' })
const applied = reactive({ name: '' })

const handleSearch = () => {
  applied.name = query.name.trim()
}
const handleReset = () => {
  query.name = ''
  handleSearch()
}

const filteredTypes = computed(() =>
  sortedTypes.value.filter(t => {
    if (applied.name && !t.name.includes(applied.name)) return false
    return true
  })
)

const typeColumns = [
  { title: '序号', key: 'seq', width: 70 },
  { title: '节点类型', key: 'name', width: 140 },
  { title: '类型编码', dataIndex: 'code', width: 150 },
  { title: '节点图标', key: 'icon', width: 200 },
  { title: '引用数量', key: 'refCount', width: 90 },
  { title: '创建人', key: 'createdBy', width: 90 },
  { title: '创建时间', key: 'createdAt', width: 150 },
  { title: '操作', key: 'action', width: 240 }
]

const typeModalVisible = ref(false)
const iconDrawerVisible = ref(false)
const typeModalTitle = ref('新增节点类型')
const typeForm = reactive({ id: '', name: '', code: '', iconName: '' })

/** 引用数量：与「查看引用」同口径（该类型下的节点数） */
const countTypeRefs = (typeCode: string) => {
  let n = 0
  SCREENS.forEach(s => {
    s.nodes.forEach(node => {
      if (node.deviceType === typeCode) n++
    })
  })
  return n
}

// 生产管理 · 字典配置（节点类型），demo 静态数据
const NODE_TYPE_DICT = [
  { label: '机械手', value: 'robot' },
  { label: '热处理', value: 'heat_treatment' },
  { label: '磨床', value: 'grinder' },
  { label: '造型机', value: 'molding' },
  { label: '制芯机', value: 'core_machine' },
  { label: '抛丸机', value: 'shot_blast' },
  { label: '喷粉机', value: 'powder_coating' },
  { label: '输送线', value: 'conveyor' },
  { label: 'AGV', value: 'agv' },
  { label: '检测台', value: 'inspect' },
  { label: '熔炉', value: 'furnace' },
  { label: '电柜', value: 'electric_cabinet' },
  { label: '冷却塔', value: 'cooling' },
  { label: '人工工位', value: 'manual_station' },
  { label: '其他', value: 'other' }
]

/** 字典 value 已被当前列表占用（编辑时锁定原编码；新增时禁选已用） */
const isDictValueUsed = (value: string) => {
  // 编辑当前项时允许保持自己的 value
  if (typeForm.code === value) return false
  return types.value.some(t => t.code === value)
}

const onTypeDictChange = (label: string) => {
  const hit = NODE_TYPE_DICT.find(d => d.label === label)
  if (!hit) {
    typeForm.code = ''
    return
  }
  // 编辑时不覆盖原编码；新增时从字典带出
  if (!typeForm.id) {
    typeForm.code = hit.value
  }
}

const pickIcon = (name: string) => {
  typeForm.iconName = name
  iconDrawerVisible.value = false
}

const openTypeModal = (t?: DeviceTypeItem) => {
  typeModalTitle.value = t ? '编辑节点类型' : '新增节点类型'
  if (t) {
    Object.assign(typeForm, {
      id: t.id, name: t.name, code: t.code,
      iconName: iconOf(t.code)?.iconName || ''
    })
  } else {
    Object.assign(typeForm, {
      id: '', name: '', code: '',
      iconName: ''
    })
  }
  typeModalVisible.value = true
}

const saveType = () => {
  const name = typeForm.name.trim()
  const code = typeForm.code.trim()
  if (!name) {
    message.warning('请选择节点类型（字典）')
    return
  }
  if (!code) {
    message.warning('类型编码未带出，请选择有效的节点类型')
    return
  }
  if (!typeForm.id && types.value.some(t => t.code === code)) {
    message.warning('该节点类型已维护过图标，无需重复新增')
    return
  }
  if (!typeForm.iconName) {
    message.warning('请选择系统图标')
    return
  }

  let typeCode = code
  if (typeForm.id) {
    const t = types.value.find(x => x.id === typeForm.id)!
    t.name = name
    typeCode = t.code
  } else {
    types.value.push({
      id: 't_' + Date.now(),
      code,
      name,
      sort: types.value.length + 1,
      createdBy: '当前用户',
      createdAt: nowStr()
    })
  }

  const existing = iconOf(typeCode)
  if (existing) {
    existing.iconName = typeForm.iconName
    existing.name = `${name}-默认`
    existing.dataUrl = ''
  } else {
    allIcons.value.unshift({
      id: 'ic_' + Date.now(),
      name: `${name}-默认`,
      deviceType: typeCode,
      iconName: typeForm.iconName,
      dataUrl: '',
      uploadTime: nowStr(),
      refs: 0
    })
  }

  message.success(typeForm.id ? '已保存' : '已新增')
  typeModalVisible.value = false
}

const deleteType = (t: DeviceTypeItem) => {
  const used = iconsOf(t.code).length
  Modal.confirm({
    title: '确认删除类型',
    content: used
      ? `类型「${t.name}」下还有 ${used} 个图标，删除类型将一并删除这些图标，确定吗？`
      : `确定删除类型「${t.name}」吗？`,
    okButtonProps: { danger: true },
    onOk() {
      types.value = types.value.filter(x => x.id !== t.id)
      allIcons.value = allIcons.value.filter(i => i.deviceType !== t.code)
      message.success('已删除')
    }
  })
}

// ---------- 引用查询（按节点类型；绑定信息对齐子工位口径） ----------
const referenceVisible = ref(false)
const referenceTypeName = ref('')
const referenceList = ref<Array<{
  screenName: string
  label: string
  nodeId: string
  bindState: 'bound' | 'unbound' | 'error'
  stationCode?: string
  lineName?: string
  stationName?: string
  subStationName?: string
  isDevice?: boolean
  deviceName?: string
  deviceCode?: string
}>>([])

const openReference = (t: DeviceTypeItem) => {
  referenceTypeName.value = `${t.name}（${t.code}）`
  const list: typeof referenceList.value = []
  SCREENS.forEach(s => {
    s.nodes.forEach(n => {
      if (n.deviceType !== t.code) return
      const st = stationByCode(n.stationCode) || stationByDeviceCode(n.deviceCode)
      let bindState: 'bound' | 'unbound' | 'error' = 'unbound'
      if (n.stationCode && st) bindState = 'bound'
      else if (n.stationCode && !st) bindState = 'error'
      list.push({
        screenName: s.screenName,
        label: n.label,
        nodeId: n.nodeId,
        bindState,
        stationCode: n.stationCode || st?.subStationCode,
        lineName: st?.lineName,
        stationName: st?.stationName,
        subStationName: st?.subStationName,
        isDevice: st?.isDevice,
        deviceName: st?.deviceName,
        deviceCode: st?.deviceCode || n.deviceCode
      })
    })
  })
  referenceList.value = list
  referenceVisible.value = true
}

const nowStr = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
</script>

<style scoped>
.icon-manage {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-card,
.panel-card {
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

.table-toolbar {
  margin-bottom: 12px;
}

.icon-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.type-icon {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: #f5f5f5;
  border: 1px solid #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 700;
  color: #1890ff;
}

.icon-name-text {
  font-size: 12px;
  color: #8c8c8c;
  font-family: monospace;
}

.cell-muted {
  font-size: 12px;
  color: #8c8c8c;
}

/* 节点图标：输入框样式 + 右侧按钮 */
.node-icon-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon-pick-input {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.15s;
}

.icon-pick-input:hover {
  border-color: #4096ff;
}

.pick-icon {
  font-size: 16px;
  color: #1890ff;
  flex-shrink: 0;
}

.pick-name {
  font-size: 13px;
  color: #262626;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pick-placeholder {
  font-size: 13px;
  color: #bfbfbf;
}

.icon-pick-btn {
  width: 32px;
  min-width: 32px;
  height: 32px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
}

/* 系统图标抽屉 */
.sys-icon-grid.drawer-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.sys-icon-item {
  width: 100%;
  min-height: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px 6px 8px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  font-size: 20px;
  color: #595959;
  transition: all 0.15s;
}

.sys-icon-item:hover {
  border-color: #91d5ff;
  color: #1890ff;
  background: #f0f9ff;
}

.sys-icon-item.active {
  border-color: #1890ff;
  background: #e6f7ff;
  color: #1890ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}

.drawer-icon {
  font-size: 28px;
}

.drawer-icon-label {
  font-size: 13px;
  color: #262626;
  line-height: 1.3;
  text-align: center;
}

.drawer-icon-name {
  font-size: 11px;
  color: #8c8c8c;
  line-height: 1.3;
  text-align: center;
  word-break: break-all;
}
</style>
