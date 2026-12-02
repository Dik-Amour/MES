// 大屏组态管理 —— 共享 Mock 数据（后续替换为后端接口）
// 核心映射：nodeId（大屏座位号） ↔ deviceCode（MES 设备编码）

export type NodeStatus = string
export type LineType = 'main_flow' | 'aux_flow' | 'agv'
export type ScreenStatus = 'draft' | 'published' | 'offline'

export interface ScreenNode {
  nodeId: string
  /** 绑定的子工位编号（统一绑定工位） */
  stationCode?: string
  /** 工位带设备时同步的设备编码（取数/详情用） */
  deviceCode?: string
  deviceType: string
  x: number
  y: number
  w: number
  h: number
  label: string
  visible: boolean
  remark?: string
  status?: NodeStatus
}

export interface ScreenLine {
  id: string
  from: string
  to: string
  type: LineType
}

export interface ScreenConfig {
  screenId: string
  screenName: string
  code: string
  designWidth: number
  designHeight: number
  background: string
  status: ScreenStatus
  version: number
  updatedAt: string
  nodes: ScreenNode[]
  lines: ScreenLine[]
}

export interface MesDevice {
  deviceCode: string
  deviceName: string
  deviceType: string
  workshop: string
  line: string
  process: string
  online: boolean
}

/** MES 工位（含可选设备）——节点统一绑到工位 */
export interface MesStation {
  lineName: string
  stationName: string
  subStationName: string
  subStationCode: string
  isDevice: boolean
  deviceName?: string
  deviceCode?: string
  /** 设备资产编号 */
  assetCode?: string
  online?: boolean
}

export interface DeviceTypeItem {
  id: string
  code: string
  name: string
  sort: number
  /** 创建人 */
  createdBy?: string
  /** 创建时间 */
  createdAt?: string
  /** 节点属性：设备 / 工位（缺省时按 code 推断，页面已不再展示） */
  attr?: 'device' | 'station'
}

export interface IconItem {
  id: string
  name: string
  deviceType: string
  /** 系统内置图标名（如 RobotOutlined）；与 dataUrl 二选一 */
  iconName?: string
  dataUrl: string
  uploadTime: string
  refs: number
}

export type StatusEffect = 'none' | 'blink' | 'breath'

/** 状态样式 = 显示名 + 数采真实值映射 + 颜色/动效（图标固定为节点类型那一张） */
export interface StatusStyle {
  /** 系统 key（内置 working/idle/fault，或 custom_*） */
  key: string
  /** 大屏显示状态名 */
  label: string
  /** 数采真实状态值，如 1 / RUN；空串表示 null/无数据 */
  realValue: string
  color: string
  effect: StatusEffect
  /** 内置状态不可删除 */
  builtin?: boolean
}

export interface BindingLog {
  id: string
  time: string
  operator: string
  action: string
  detail: string
}

/** 初始仅三条内置状态，其余由使用人员自行新增维护 */
export const STATUS_STYLES: StatusStyle[] = [
  { key: 'working', label: '作业', realValue: '1', color: '#52c41a', effect: 'none', builtin: true },
  { key: 'idle', label: '待机', realValue: '2', color: '#faad14', effect: 'breath', builtin: true },
  { key: 'fault', label: '故障', realValue: '3', color: '#ff4d4f', effect: 'blink', builtin: true }
]

// 节点类型（设备 + 人工工位等；人工工位共用一个图标）
export const DEVICE_TYPES: DeviceTypeItem[] = [
  { id: 't01', code: 'robot', name: '机械手', sort: 1 },
  { id: 't02', code: 'heat_treatment', name: '热处理', sort: 2 },
  { id: 't03', code: 'grinder', name: '磨床', sort: 3 },
  { id: 't04', code: 'molding', name: '造型机', sort: 4 },
  { id: 't05', code: 'core_machine', name: '制芯机', sort: 5 },
  { id: 't06', code: 'shot_blast', name: '抛丸机', sort: 6 },
  { id: 't07', code: 'powder_coating', name: '喷粉机', sort: 7 },
  { id: 't08', code: 'conveyor', name: '输送线', sort: 8 },
  { id: 't09', code: 'agv', name: 'AGV', sort: 9 },
  { id: 't10', code: 'inspect', name: '检测台', sort: 10 },
  { id: 't11', code: 'furnace', name: '熔炉', sort: 11 },
  { id: 't12', code: 'electric_cabinet', name: '电柜', sort: 12 },
  { id: 't13', code: 'cooling', name: '冷却塔', sort: 13 },
  { id: 't14', code: 'manual_station', name: '人工工位', sort: 14 },
  { id: 't15', code: 'other', name: '其他', sort: 15 }
]

// MES 设备主数据（mock）
export const MES_DEVICES: MesDevice[] = [
  { deviceCode: 'EQ-HEAT-001', deviceName: '1号热处理炉', deviceType: 'heat_treatment', workshop: '铸造车间', line: '造型三线', process: '热处理', online: true },
  { deviceCode: 'EQ-HEAT-002', deviceName: '2号热处理炉', deviceType: 'heat_treatment', workshop: '铸造车间', line: '造型三线', process: '热处理', online: true },
  { deviceCode: 'EQ-MOLD-001', deviceName: '1号造型机', deviceType: 'molding', workshop: '铸造车间', line: '造型三线', process: '造型', online: true },
  { deviceCode: 'EQ-MOLD-002', deviceName: '2号造型机', deviceType: 'molding', workshop: '铸造车间', line: '造型三线', process: '造型', online: false },
  { deviceCode: 'EQ-ROBOT-001', deviceName: '上料机械手', deviceType: 'robot', workshop: '铸造车间', line: '造型三线', process: '上料', online: true },
  { deviceCode: 'EQ-ROBOT-002', deviceName: '下料机械手', deviceType: 'robot', workshop: '铸造车间', line: '造型三线', process: '下料', online: true },
  { deviceCode: 'EQ-GRIND-001', deviceName: '1号磨床', deviceType: 'grinder', workshop: '清理车间', line: '清理一线', process: '磨削', online: true },
  { deviceCode: 'EQ-GRIND-002', deviceName: '2号磨床', deviceType: 'grinder', workshop: '清理车间', line: '清理一线', process: '磨削', online: true },
  { deviceCode: 'EQ-BLAST-001', deviceName: '抛丸机A', deviceType: 'shot_blast', workshop: '清理车间', line: '清理一线', process: '抛丸', online: true },
  { deviceCode: 'EQ-POWDER-001', deviceName: '喷粉线主机', deviceType: 'powder_coating', workshop: '清理车间', line: '清理一线', process: '喷粉', online: false },
  { deviceCode: 'EQ-CORE-001', deviceName: '1号制芯机', deviceType: 'core_machine', workshop: '制芯车间', line: '制芯一线', process: '制芯', online: true },
  { deviceCode: 'EQ-CORE-002', deviceName: '2号制芯机', deviceType: 'core_machine', workshop: '制芯车间', line: '制芯一线', process: '制芯', online: true },
  { deviceCode: 'EQ-INSP-001', deviceName: '终检检测台', deviceType: 'inspect', workshop: '铸造车间', line: '造型三线', process: '检测', online: true },
  { deviceCode: 'EQ-CONV-001', deviceName: '主输送线', deviceType: 'conveyor', workshop: '铸造车间', line: '造型三线', process: '输送', online: true },
  { deviceCode: 'EQ-FURN-001', deviceName: '熔炼炉', deviceType: 'furnace', workshop: '铸造车间', line: '造型三线', process: '熔炼', online: true },
  { deviceCode: 'AGV-001', deviceName: 'AGV-01', deviceType: 'agv', workshop: '铸造车间', line: '全厂', process: '转运', online: true },
  { deviceCode: 'AGV-002', deviceName: 'AGV-02', deviceType: 'agv', workshop: '铸造车间', line: '全厂', process: '转运', online: false },
  { deviceCode: 'EQ-CAB-001', deviceName: '主电柜', deviceType: 'electric_cabinet', workshop: '铸造车间', line: '造型三线', process: '供电', online: true }
]

/** MES 工位主数据（节点统一绑定子工位） */
export const MES_STATIONS: MesStation[] = [
  { lineName: '造型三线', stationName: '上料工位', subStationName: '机械手上料位', subStationCode: 'ST-L3-001', isDevice: true, deviceName: '上料机械手', deviceCode: 'EQ-ROBOT-001', assetCode: 'AST-RB-0001', online: true },
  { lineName: '造型三线', stationName: '造型工位', subStationName: '1号造型机位', subStationCode: 'ST-L3-002', isDevice: true, deviceName: '1号造型机', deviceCode: 'EQ-MOLD-001', assetCode: 'AST-MD-0001', online: true },
  { lineName: '造型三线', stationName: '熔炼工位', subStationName: '熔炼炉位', subStationCode: 'ST-L3-003', isDevice: true, deviceName: '熔炼炉', deviceCode: 'EQ-FURN-001', assetCode: 'AST-FN-0001', online: true },
  { lineName: '造型三线', stationName: '热处理工位', subStationName: '1号炉位', subStationCode: 'ST-L3-004', isDevice: true, deviceName: '1号热处理炉', deviceCode: 'EQ-HEAT-001', assetCode: 'AST-HT-0001', online: true },
  { lineName: '造型三线', stationName: '抛丸工位', subStationName: '抛丸操作位', subStationCode: 'ST-L3-005', isDevice: false },
  { lineName: '清理一线', stationName: '磨削工位', subStationName: '1号磨床位', subStationCode: 'ST-C1-006', isDevice: true, deviceName: '1号磨床', deviceCode: 'EQ-GRIND-001', assetCode: 'AST-GR-0001', online: true },
  { lineName: '造型三线', stationName: '检测工位', subStationName: '终检位', subStationCode: 'ST-L3-007', isDevice: true, deviceName: '终检检测台', deviceCode: 'EQ-INSP-001', assetCode: 'AST-IN-0001', online: true },
  { lineName: '造型三线', stationName: '下料工位', subStationName: '机械手下料位', subStationCode: 'ST-L3-008', isDevice: true, deviceName: '下料机械手', deviceCode: 'EQ-ROBOT-002', assetCode: 'AST-RB-0002', online: true },
  { lineName: '造型三线', stationName: '转运工位', subStationName: 'AGV接驳位', subStationCode: 'ST-L3-009', isDevice: true, deviceName: 'AGV-01', deviceCode: 'AGV-001', assetCode: 'AST-AG-0001', online: true },
  { lineName: '造型三线', stationName: '输送工位', subStationName: '主输送段', subStationCode: 'ST-L3-010', isDevice: true, deviceName: '主输送线', deviceCode: 'EQ-CONV-001', assetCode: 'AST-CV-0001', online: true },
  { lineName: '造型三线', stationName: '检验工位', subStationName: '人工检验位', subStationCode: 'ST-L3-011', isDevice: false },
  { lineName: '清理一线', stationName: '抛丸工位', subStationName: '抛丸机位', subStationCode: 'ST-C1-012', isDevice: true, deviceName: '抛丸机A', deviceCode: 'EQ-BLAST-001', assetCode: 'AST-BS-0001', online: true },
  { lineName: '制芯一线', stationName: '制芯工位', subStationName: '1号制芯位', subStationCode: 'ST-K1-013', isDevice: true, deviceName: '1号制芯机', deviceCode: 'EQ-CORE-001', assetCode: 'AST-CM-0001', online: true }
]

export const stationByCode = (code?: string) =>
  MES_STATIONS.find(s => s.subStationCode === code)

/** 按设备编码反查工位（兼容旧节点只有 deviceCode 的情况） */
export const stationByDeviceCode = (code?: string) =>
  MES_STATIONS.find(s => s.deviceCode === code)

// 初始大屏：造型三线工艺路线（部分节点故意未绑定，用于演示发布校验）
export const SCREENS: ScreenConfig[] = [
  {
    screenId: 'line_3',
    screenName: '造型三线',
    code: 'SCREEN-LINE3',
    designWidth: 3840,
    designHeight: 2160,
    background: 'line_3_bg.svg',
    status: 'draft',
    version: 3,
    updatedAt: '2026-03-20 14:30',
    nodes: [
      { nodeId: 'node_001', stationCode: 'ST-L3-001', deviceCode: 'EQ-ROBOT-001', deviceType: 'robot', x: 80, y: 420, w: 140, h: 76, label: '上料机械手', visible: true, status: 'working' },
      { nodeId: 'node_002', stationCode: 'ST-L3-002', deviceCode: 'EQ-MOLD-001', deviceType: 'molding', x: 300, y: 420, w: 140, h: 76, label: '1号造型机', visible: true, status: 'working' },
      { nodeId: 'node_003', stationCode: 'ST-L3-003', deviceCode: 'EQ-FURN-001', deviceType: 'furnace', x: 520, y: 420, w: 140, h: 76, label: '熔炼炉', visible: true, status: 'idle' },
      { nodeId: 'node_004', stationCode: 'ST-L3-004', deviceCode: 'EQ-HEAT-001', deviceType: 'heat_treatment', x: 740, y: 420, w: 140, h: 76, label: '1号热处理炉', visible: true, status: 'fault' },
      { nodeId: 'node_005', stationCode: 'ST-L3-005', deviceType: 'shot_blast', x: 960, y: 420, w: 140, h: 76, label: '抛丸工位', visible: true, status: 'idle' },
      { nodeId: 'node_006', stationCode: 'ST-C1-006', deviceCode: 'EQ-GRIND-001', deviceType: 'grinder', x: 1180, y: 420, w: 140, h: 76, label: '1号磨床', visible: true, status: 'working' },
      { nodeId: 'node_007', stationCode: 'ST-L3-007', deviceCode: 'EQ-INSP-001', deviceType: 'inspect', x: 1400, y: 420, w: 140, h: 76, label: '终检检测台', visible: true, status: 'idle' },
      { nodeId: 'node_008', stationCode: 'ST-L3-008', deviceCode: 'EQ-ROBOT-002', deviceType: 'robot', x: 1620, y: 420, w: 140, h: 76, label: '下料机械手', visible: true, status: 'working' },
      { nodeId: 'node_009', stationCode: 'ST-L3-009', deviceCode: 'AGV-001', deviceType: 'agv', x: 960, y: 640, w: 140, h: 76, label: 'AGV转运', visible: true, status: 'working' },
      { nodeId: 'node_010', stationCode: 'ST-L3-010', deviceCode: 'EQ-CONV-001', deviceType: 'conveyor', x: 300, y: 220, w: 140, h: 76, label: '主输送线', visible: true, status: 'working' },
      { nodeId: 'node_011', stationCode: 'ST-L3-011', deviceType: 'manual_station', x: 1180, y: 640, w: 140, h: 76, label: '人工检验工位', visible: true, status: 'working' }
    ],
    lines: [
      { id: 'ln_01', from: 'node_001', to: 'node_002', type: 'main_flow' },
      { id: 'ln_02', from: 'node_002', to: 'node_003', type: 'main_flow' },
      { id: 'ln_03', from: 'node_003', to: 'node_004', type: 'main_flow' },
      { id: 'ln_04', from: 'node_004', to: 'node_005', type: 'main_flow' },
      { id: 'ln_05', from: 'node_005', to: 'node_006', type: 'main_flow' },
      { id: 'ln_06', from: 'node_006', to: 'node_007', type: 'main_flow' },
      { id: 'ln_07', from: 'node_007', to: 'node_008', type: 'main_flow' },
      { id: 'ln_08', from: 'node_005', to: 'node_009', type: 'agv' },
      { id: 'ln_09', from: 'node_010', to: 'node_002', type: 'aux_flow' },
      { id: 'ln_10', from: 'node_007', to: 'node_011', type: 'aux_flow' }
    ]
  },
  {
    screenId: 'clean_line_1',
    screenName: '清理一线',
    code: 'SCREEN-CLEAN1',
    designWidth: 3840,
    designHeight: 2160,
    background: 'clean_1_bg.svg',
    status: 'published',
    version: 5,
    updatedAt: '2026-03-18 09:12',
    nodes: [
      { nodeId: 'cnode_001', deviceCode: 'EQ-BLAST-001', deviceType: 'shot_blast', x: 200, y: 400, w: 140, h: 76, label: '抛丸机A', visible: true, status: 'working' },
      { nodeId: 'cnode_002', deviceCode: 'EQ-GRIND-001', deviceType: 'grinder', x: 480, y: 400, w: 140, h: 76, label: '1号磨床', visible: true, status: 'working' },
      { nodeId: 'cnode_003', deviceCode: 'EQ-POWDER-001', deviceType: 'powder_coating', x: 760, y: 400, w: 140, h: 76, label: '喷粉线主机', visible: true, status: 'fault' }
    ],
    lines: [
      { id: 'cln_01', from: 'cnode_001', to: 'cnode_002', type: 'main_flow' },
      { id: 'cln_02', from: 'cnode_002', to: 'cnode_003', type: 'main_flow' }
    ]
  },
  {
    screenId: 'core_line_1',
    screenName: '制芯一线',
    code: 'SCREEN-CORE1',
    designWidth: 3840,
    designHeight: 2160,
    background: 'core_1_bg.svg',
    status: 'offline',
    version: 1,
    updatedAt: '2026-03-10 16:45',
    nodes: [
      { nodeId: 'dnode_001', deviceCode: 'EQ-CORE-001', deviceType: 'core_machine', x: 400, y: 400, w: 140, h: 76, label: '1号制芯机', visible: true, status: 'idle' },
      { nodeId: 'dnode_002', deviceCode: 'EQ-CORE-002', deviceType: 'core_machine', x: 680, y: 400, w: 140, h: 76, label: '2号制芯机', visible: true, status: 'idle' }
    ],
    lines: [{ id: 'dln_01', from: 'dnode_001', to: 'dnode_002', type: 'main_flow' }]
  }
]

// 初始绑定关系（nodeId → 子工位编号）
export const BINDINGS: Record<string, string> = {}
SCREENS.forEach(s => s.nodes.forEach(n => {
  if (n.stationCode) BINDINGS[n.nodeId] = n.stationCode
}))

export const BINDING_LOGS: BindingLog[] = [
  { id: 'log_01', time: '2026-03-20 14:22', operator: '张工', action: '绑定', detail: 'node_004 → EQ-HEAT-001（造型三线）' },
  { id: 'log_02', time: '2026-03-20 11:05', operator: '李工', action: '解绑', detail: 'node_005 解除绑定（造型三线）' },
  { id: 'log_03', time: '2026-03-19 16:40', operator: '张工', action: '批量绑定', detail: '造型三线 5 个节点批量绑定成功' },
  { id: 'log_04', time: '2026-03-18 09:10', operator: '王工', action: '换绑', detail: 'cnode_003：EQ-POWDER-000 → EQ-POWDER-001' }
]

// 状态色
export const statusColor = (s?: NodeStatus) =>
  STATUS_STYLES.find(x => x.key === s)?.color || '#8c8c8c'

export const statusLabel = (s?: NodeStatus) =>
  STATUS_STYLES.find(x => x.key === s)?.label || '待机'

/** 按数采真实值解析状态 key（演示：精确匹配 realValue；未命中回退待机） */
export const statusKeyByRealValue = (raw: string | null | undefined): string => {
  if (raw === null || raw === undefined || raw === '') {
    // 无数据：若有人配置了空真实值的自定义状态则用它，否则回退待机
    return STATUS_STYLES.find(s => s.realValue === '')?.key || 'idle'
  }
  const hit = STATUS_STYLES.find(s => s.realValue !== '' && s.realValue === String(raw))
  return hit?.key || 'idle'
}

export const lineTypeLabel = (t: LineType) =>
  t === 'main_flow' ? '主物料流' : t === 'aux_flow' ? '辅助流' : 'AGV'

export const lineTypeColor = (t: LineType) =>
  t === 'main_flow' ? '#1890ff' : t === 'aux_flow' ? '#8c8c8c' : '#fa8c16'

export const screenStatusLabel = (s: ScreenStatus) =>
  s === 'draft' ? '草稿' : s === 'published' ? '已发布' : '已下线'

export const screenStatusColor = (s: ScreenStatus) =>
  s === 'draft' ? 'orange' : s === 'published' ? 'green' : 'default'

export const typeName = (code: string) =>
  DEVICE_TYPES.find(t => t.code === code)?.name || code

// 人工工位是否共用类型（所有人工工位同一图标）
export const isManualStation = (code: string) => code === 'manual_station'

export const deviceByCode = (code?: string) =>
  MES_DEVICES.find(d => d.deviceCode === code)
