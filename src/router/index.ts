import { createRouter, createWebHashHistory, RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/stores/user'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/Home.vue'),
    meta: { requiresAuth: true }
  },
  // 清理计划路由
  {
    path: '/cleaning/monthly',
    name: 'MonthlyCleaningPlan',
    component: () => import('@/views/cleaning/MonthlyCleaningPlan.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning/feeding',
    name: 'FeedingSchedule',
    component: () => import('@/views/cleaning/FeedingSchedule.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning/molding',
    name: 'MoldingSchedule',
    component: () => import('@/views/cleaning/MoldingSchedule.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning/heat-treatment',
    name: 'HeatTreatmentSchedule',
    component: () => import('@/views/cleaning/HeatTreatmentSchedule.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning/fine-cleaning',
    name: 'FineCleaningSchedule',
    component: () => import('@/views/cleaning/FineCleaningSchedule.vue'),
    meta: { requiresAuth: true }
  },
  // 清理生产记录路由
  {
    path: '/cleaning-production/manipulator',
    name: 'ManipulatorRecord',
    component: () => import('@/views/cleaning-production/ManipulatorRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/rough-cleaning',
    name: 'RoughCleaningRecord',
    component: () => import('@/views/cleaning-production/RoughCleaningRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/annealing',
    name: 'AnnealingRecord',
    component: () => import('@/views/cleaning-production/AnnealingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/barcode',
    name: 'BarcodeRecognitionRecord',
    component: () => import('@/views/cleaning-production/BarcodeRecognitionRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/coding',
    name: 'CodingRecord',
    component: () => import('@/views/cleaning-production/CodingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/fine-polishing',
    name: 'FinePolishingRecord',
    component: () => import('@/views/cleaning-production/FinePolishingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/blow-cleaning',
    name: 'BlowCleaningRecord',
    component: () => import('@/views/cleaning-production/BlowCleaningRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/grinding',
    name: 'GrindingRecord',
    component: () => import('@/views/cleaning-production/GrindingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/inner-cavity',
    name: 'InnerCavityShotBlastingRecord',
    component: () => import('@/views/cleaning-production/InnerCavityShotBlastingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/intelligent-polishing',
    name: 'IntelligentPolishingRecord',
    component: () => import('@/views/cleaning-production/IntelligentPolishingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/powder-coating',
    name: 'PowderCoatingRecord',
    component: () => import('@/views/cleaning-production/PowderCoatingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/robot-loading',
    name: 'RobotLoadingRecord',
    component: () => import('@/views/cleaning-production/RobotLoadingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/rough-polishing',
    name: 'RoughPolishingRecord',
    component: () => import('@/views/cleaning-production/RoughPolishingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/cleaning-production/vibration-core',
    name: 'VibrationCoreRecord',
    component: () => import('@/views/cleaning-production/VibrationCoreRecord.vue'),
    meta: { requiresAuth: true }
  },
  // 在制品管理路由
  {
    path: '/wip/initial-data',
    name: 'WipInitialData',
    component: () => import('@/views/wip/WipInitialData.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/wip/detail',
    name: 'WipDetail',
    component: () => import('@/views/wip/WipDetail.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/wip/summary',
    name: 'WipSummary',
    component: () => import('@/views/wip/WipSummary.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/wip/monthly-report',
    name: 'WipMonthlyReport',
    component: () => import('@/views/wip/WipMonthlyReport.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/wip/annual-report',
    name: 'WipAnnualReport',
    component: () => import('@/views/wip/WipAnnualReport.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/wip/material-stat',
    name: 'WipMaterialStat',
    component: () => import('@/views/wip/WipMaterialStat.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/wip/settlement-cycle-config',
    name: 'SettlementCycleConfig',
    component: () => import('@/views/wip/SettlementCycleConfig.vue'),
    meta: { requiresAuth: true }
  },
  // 安灯异常管理路由
  {
    path: '/andon/config',
    name: 'AndonExceptionConfig',
    component: () => import('@/views/andon/AndonExceptionConfig.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/andon/record',
    name: 'AndonExceptionRecord',
    component: () => import('@/views/andon/AndonExceptionRecord.vue'),
    meta: { requiresAuth: true }
  },
  // 生产报表路由
  {
    path: '/molding/monthly-storage',
    name: 'MonthlyProductionStorage',
    component: () => import('@/views/molding/MonthlyProductionStorage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/molding/daily-stats',
    name: 'ProductDailyStats',
    component: () => import('@/views/molding/ProductDailyStats.vue'),
    meta: { requiresAuth: true }
  },
  // 可视化路由
  {
    path: '/dashboard/production',
    name: 'ProductionDashboard',
    component: () => import('@/views/dashboard/ProductionDashboard.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/equipment',
    name: 'EquipmentDashboard',
    component: () => import('@/views/dashboard/EquipmentDashboard.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/quality',
    name: 'QualityDashboard',
    component: () => import('@/views/dashboard/QualityDashboard.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/personnel',
    name: 'PersonnelDashboard',
    component: () => import('@/views/dashboard/PersonnelDashboard.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/safety',
    name: 'SafetyDashboard',
    component: () => import('@/views/dashboard/SafetyDashboard.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/plant',
    name: 'PlantDashboard',
    component: () => import('@/views/dashboard/PlantDashboard.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/virtual-line',
    name: 'VirtualLine',
    component: () => import('@/views/dashboard/VirtualLine.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/dashboard/plant-virtual-line',
    name: 'PlantVirtualLine',
    component: () => import('@/views/dashboard/PlantVirtualLine.vue'),
    meta: { requiresAuth: true }
  },
  // 滨海可视化（移植自潍柴可视化项目的 Vue 大屏页面）
  {
    path: '/binhai-dashboard/production-ops',
    name: 'BinhaiProductionOpsDashboard',
    component: () => import('@/views/binhai-dashboard/ProductionOpsDashboard.vue'),
    meta: { requiresAuth: true, title: '生产可视化大屏' }
  },
  {
    path: '/binhai-dashboard/equipment',
    name: 'BinhaiEquipmentDashboard',
    component: () => import('@/views/binhai-dashboard/EquipmentDashboard.vue'),
    meta: { requiresAuth: true, title: '设备可视化大屏' }
  },
  {
    path: '/binhai-dashboard/quality',
    name: 'BinhaiQualityDashboard',
    component: () => import('@/views/binhai-dashboard/QualityDashboard.vue'),
    meta: { requiresAuth: true, title: '质量可视化大屏' }
  },
  {
    path: '/binhai-dashboard/personnel',
    name: 'BinhaiPersonnelDashboard',
    component: () => import('@/views/binhai-dashboard/PersonnelDashboard.vue'),
    meta: { requiresAuth: true, title: '人员可视化大屏' }
  },
  {
    path: '/binhai-dashboard/cost',
    name: 'BinhaiCostDashboard',
    component: () => import('@/views/binhai-dashboard/CostDashboard.vue'),
    meta: { requiresAuth: true, title: '成本可视化大屏' }
  },
  {
    path: '/binhai-dashboard/molding-line',
    name: 'BinhaiMoldingLineDashboard',
    component: () => import('@/views/binhai-dashboard/MoldingLineDashboard.vue'),
    meta: { requiresAuth: true, title: '造型产线可视化' }
  },
  {
    path: '/binhai-dashboard/cleaning-line',
    name: 'BinhaiCleaningLineDashboard',
    component: () => import('@/views/binhai-dashboard/CleaningLineDashboard.vue'),
    meta: { requiresAuth: true, title: '清理产线可视化' }
  },
  {
    path: '/binhai-dashboard/smelting-line',
    name: 'BinhaiSmeltingLineDashboard',
    component: () => import('@/views/binhai-dashboard/SmeltingLineDashboard.vue'),
    meta: { requiresAuth: true, title: '熔炼产线可视化' }
  },
  {
    path: '/binhai-dashboard/team-line',
    name: 'BinhaiTeamLineDashboard',
    component: () => import('@/views/binhai-dashboard/TeamLineDashboard.vue'),
    meta: { requiresAuth: true, title: '造型班组可视化' }
  },
  {
    path: '/binhai-dashboard/core-team',
    name: 'BinhaiCoreTeamDashboard',
    component: () => import('@/views/binhai-dashboard/CoreTeamDashboard.vue'),
    meta: { requiresAuth: true, title: '制芯班组可视化' }
  },
  // 大屏指标数据管理路由
  {
    path: '/screen-data/equipment',
    name: 'EquipmentDataImport',
    component: () => import('@/views/screen-data/EquipmentDataImport.vue'),
    meta: { requiresAuth: true, title: '设备数据导入' }
  },
  {
    path: '/screen-data/repair-cost',
    name: 'RepairCostDataImport',
    component: () => import('@/views/screen-data/RepairCostDataImport.vue'),
    meta: { requiresAuth: true, title: '吨均设备维修费用' }
  },
  {
    path: '/screen-data/spare-part',
    name: 'SparePartDataImport',
    component: () => import('@/views/screen-data/SparePartDataImport.vue'),
    meta: { requiresAuth: true, title: '备件库存金额' }
  },
  {
    path: '/screen-data/cost',
    name: 'CostDataImport',
    component: () => import('@/views/screen-data/CostDataImport.vue'),
    meta: { requiresAuth: true, title: '吨均制造成本' }
  },
  {
    path: '/screen-data/external-scrap-report',
    name: 'ExternalScrapRateReport',
    component: () => import('@/views/screen-data/ExternalScrapRateReport.vue'),
    meta: { requiresAuth: true, title: '外部废品率报表' }
  },
  {
    path: '/screen-data/casting-plating-rate',
    name: 'CastingPlatingRateImport',
    component: () => import('@/views/screen-data/CastingPlatingRateImport.vue'),
    meta: { requiresAuth: true, title: '铸件刷镀率' }
  },
  {
    path: '/screen-data/test-fault-rate',
    name: 'TestFaultRateImport',
    component: () => import('@/views/screen-data/TestFaultRateImport.vue'),
    meta: { requiresAuth: true, title: '试车故障率' }
  },
  {
    path: '/screen-data/scrap-loss',
    redirect: '/cost-indicators/scrap-loss'
  },
  // 生产指标（滨海生产可视化数据导入）
  {
    path: '/production-indicators',
    redirect: '/production-indicators/output-inbound'
  },
  {
    path: '/production-indicators/output-inbound',
    name: 'OutputInboundImport',
    component: () => import('@/views/production-indicators/OutputInboundImport.vue'),
    meta: { requiresAuth: true, title: '出产入库统计' }
  },
  // 成本指标（滨海成本可视化数据导入）
  {
    path: '/cost-indicators',
    redirect: '/cost-indicators/line-cost'
  },
  {
    path: '/cost-indicators/indicator-data',
    name: 'CostIndicatorDataImport',
    component: () => import('@/views/cost-indicators/IndicatorDataImport.vue'),
    meta: { requiresAuth: true, title: '成本指标管理' }
  },
  {
    path: '/cost-indicators/line-cost',
    name: 'LineCostImport',
    component: () => import('@/views/cost-indicators/LineCostImport.vue'),
    meta: { requiresAuth: true, title: '产线成本管理' }
  },
  {
    path: '/cost-indicators/manufacturing-cost',
    name: 'ManufacturingCostImport',
    component: () => import('@/views/cost-indicators/ManufacturingCostImport.vue'),
    meta: { requiresAuth: true, title: '制造成本管理' }
  },
  {
    path: '/cost-indicators/scrap-loss',
    name: 'ScrapLossImport',
    component: () => import('@/views/screen-data/ScrapLossImport.vue'),
    meta: { requiresAuth: true, title: '吨均废品损失' }
  },
  // 兼容旧路径
  {
    path: '/cost-indicators/subject-cost',
    redirect: '/cost-indicators/line-cost'
  },
  // 质量指标（滨海质量可视化数据导入）
  {
    path: '/quality-indicators',
    redirect: '/quality-indicators/indicator-data'
  },
  {
    path: '/quality-indicators/indicator-data',
    name: 'YearlyDefectRateImport',
    component: () => import('@/views/quality-indicators/IndicatorDataImport.vue'),
    meta: { requiresAuth: true, title: '年度废品率' }
  },
  {
    path: '/quality-indicators/zero-ppm',
    name: 'ZeroPpmImport',
    component: () => import('@/views/quality-indicators/YearMonthMetricImport.vue'),
    meta: { requiresAuth: true, title: '生产零公里PPM', metric: 'zero-ppm' }
  },
  {
    path: '/quality-indicators/scrap-loss-total',
    name: 'ScrapLossTotalImport',
    component: () => import('@/views/quality-indicators/YearMonthMetricImport.vue'),
    meta: { requiresAuth: true, title: '废品损失总额', metric: 'scrap-loss-total' }
  },
  {
    path: '/quality-indicators/process-quality',
    name: 'ProcessQualityImport',
    component: () => import('@/views/quality-indicators/ProcessQualityImport.vue'),
    meta: { requiresAuth: true, title: '工艺质量分析' }
  },
  {
    path: '/quality-indicators/series-scrap',
    redirect: '/quality-indicators/series-scrap/daji'
  },
  {
    path: '/quality-indicators/series-scrap/:seriesKey',
    name: 'SeriesScrapImport',
    component: () => import('@/views/quality-indicators/SeriesScrapImport.vue'),
    meta: { requiresAuth: true, title: '系列废品率' }
  },
  // 人员指标（滨海人员可视化数据导入）
  {
    path: '/personnel-indicators',
    redirect: '/personnel-indicators/position-stats'
  },
  {
    path: '/personnel-indicators/position-stats',
    name: 'PersonPositionStatsImport',
    component: () => import('@/views/personnel-indicators/PositionStatsImport.vue'),
    meta: { requiresAuth: true, title: '人员岗位统计' }
  },
  {
    path: '/personnel-indicators/training-stats',
    name: 'PersonTrainingStatsImport',
    component: () => import('@/views/personnel-indicators/TrainingStatsImport.vue'),
    meta: { requiresAuth: true, title: '人员培训统计' }
  },
  {
    path: '/personnel-indicators/multi-skill',
    name: 'MultiSkillImport',
    component: () => import('@/views/personnel-indicators/MultiSkillImport.vue'),
    meta: { requiresAuth: true, title: '多技能水平' }
  },
  // PDA操作路由
  {
    path: '/pda/sand-core-inbound',
    name: 'SandCoreInbound',
    component: () => import('@/views/pda/SandCoreInbound.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/sand-core-outbound',
    name: 'SandCoreOutbound',
    component: () => import('@/views/pda/SandCoreOutbound.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/exception-handle',
    name: 'ExceptionHandle',
    component: () => import('@/views/pda/ExceptionHandle.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/core-lowering',
    name: 'CoreLowering',
    component: () => import('@/views/pda/CoreLowering.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/core-marking',
    name: 'CoreMarking',
    component: () => import('@/views/pda/CoreMarking.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/core-making-task',
    name: 'CoreMakingTask',
    component: () => import('@/views/pda/CoreMakingTask.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/manual-core-marking',
    name: 'ManualCoreMarking',
    component: () => import('@/views/pda/ManualCoreMarking.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/core-transfer',
    name: 'CoreTransfer',
    component: () => import('@/views/pda/CoreTransfer.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/manual-transfer',
    name: 'ManualTransfer',
    component: () => import('@/views/pda/ManualTransfer.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/exception-handling',
    name: 'ExceptionHandling',
    component: () => import('@/views/pda/ExceptionHandling.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/assembly-marking',
    name: 'AssemblyMarking',
    component: () => import('@/views/pda/AssemblyMarking.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/pda/tooling-machine-inspection',
    name: 'ToolingMachineInspection',
    component: () => import('@/views/pda/ToolingMachineInspection.vue'),
    meta: { requiresAuth: true, title: '工装上机点检' }
  },
  // 制芯计划路由
  {
    path: '/core-making/binhai-scheduling',
    name: 'BinhaiCoreMakingScheduling',
    component: () => import('@/views/core-making/BinhaiCoreMakingScheduling.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-making/sand-core-takt',
    name: 'SandCoreTaktTime',
    component: () => import('@/views/core-making/SandCoreTaktTime.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-making/station-workhour-config',
    name: 'StationWorkHourConfig',
    component: () => import('@/views/core-making/StationWorkHourConfig.vue'),
    meta: { requiresAuth: true }
  },
  // 制芯生产管理路由
  {
    path: '/core-production/binhai-storage',
    name: 'BinhaiCoreStorage',
    component: () => import('@/views/core-production/BinhaiCoreStorage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-production/body-line-storage',
    name: 'BodyLineCoreStorage',
    component: () => import('@/views/core-production/BodyLineCoreStorage.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-production/inbound-record',
    name: 'CoreStorageInboundRecord',
    component: () => import('@/views/core-production/CoreStorageInboundRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-production/outbound-record',
    name: 'CoreStorageOutboundRecord',
    component: () => import('@/views/core-production/CoreStorageOutboundRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-production/marking-record',
    name: 'CoreMarkingRecord',
    component: () => import('@/views/core-production/CoreMarkingRecord.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/core-production/material-mapping',
    name: 'CoreMaterialMapping',
    component: () => import('@/views/core-production/MaterialMapping.vue'),
    meta: { requiresAuth: true, title: '物料映射' }
  },
  {
    path: '/core-production/port-device-mapping',
    name: 'CorePortDeviceMapping',
    component: () => import('@/views/core-production/PortDeviceMapping.vue'),
    meta: { requiresAuth: true, title: '上料口设备映射' }
  },
  // 毛坯排产路由
  {
    path: '/blank-scheduling',
    redirect: '/blank-scheduling/plan'
  },
  {
    path: '/blank-scheduling/plan',
    name: 'BlankSchedulingPlan',
    component: () => import('@/views/blank-scheduling/SchedulingPlan.vue'),
    meta: { requiresAuth: true, title: '毛坯排产计划' }
  },
  {
    path: '/blank-scheduling/rule',
    name: 'BlankSchedulingRule',
    component: () => import('@/views/blank-scheduling/SchedulingRule.vue'),
    meta: { requiresAuth: true, title: '排产规则' }
  },
  {
    path: '/blank-scheduling/area',
    name: 'BlankSchedulingArea',
    component: () => import('@/views/blank-scheduling/AreaManagement.vue'),
    meta: { requiresAuth: true, title: '排产区域管理' }
  },
  // 现场管理路由
  {
    path: '/site/safety-inspection',
    name: 'SafetyInspection',
    component: () => import('@/views/site/SafetyInspection.vue'),
    meta: { requiresAuth: true }
  },
  // 大屏组态管理路由（虚拟大屏）
  {
    path: '/screen-config',
    name: 'ScreenConfig',
    component: () => import('../../虚拟大屏管理/ScreenConfig.vue'),
    meta: { requiresAuth: true, title: '大屏管理' }
  },
  {
    path: '/screen-config/device-binding',
    name: 'ScreenDeviceBinding',
    component: () => import('../../虚拟大屏管理/DeviceBinding.vue'),
    meta: { requiresAuth: true, title: '设备工位配置' }
  },
  {
    path: '/screen-config/icon-manage',
    name: 'ScreenIconManage',
    component: () => import('../../虚拟大屏管理/IconManage.vue'),
    meta: { requiresAuth: true, title: '节点图标管理' }
  },
  {
    path: '/screen-config/node-status',
    name: 'ScreenNodeStatus',
    component: () => import('../../虚拟大屏管理/NodeStatusManage.vue'),
    meta: { requiresAuth: true, title: '节点状态管理' }
  },
  // 工艺管理路由
  {
    path: '/craft/common-sand-core',
    name: 'CommonSandCoreConfig',
    component: () => import('@/views/craft/CommonSandCoreConfig.vue'),
    meta: { requiresAuth: true, title: '通用砂芯配置' }
  },
  // 工装管理路由
  {
    path: '/tooling/inspection-template',
    name: 'ToolingInspectionTemplate',
    component: () => import('@/views/tooling/ToolingInspectionTemplate.vue'),
    meta: { requiresAuth: true, title: '工装点检模板' }
  },
  {
    path: '/tooling/inspection-record',
    name: 'ToolingInspectionRecord',
    component: () => import('@/views/tooling/ToolingInspectionRecord.vue'),
    meta: { requiresAuth: true, title: '工装点检记录' }
  },
  // 用户管理路由
  {
    path: '/users',
    name: 'Users',
    component: () => import('@/views/Home.vue'),
    meta: { requiresAuth: true }
  },
  // 系统管理路由
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/Home.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/security',
    name: 'Security',
    component: () => import('@/views/Home.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/permissions',
    name: 'Permissions',
    component: () => import('@/views/Home.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    redirect: '/'
  }
]

const router = createRouter({
  // file:// 协议下没有服务器做 URL 重写，必须使用 hash 模式
  history: createWebHashHistory(),
  routes
})

// 路由守卫
router.beforeEach((to, _from, next) => {
  const userStore = useUserStore()
  const requiresAuth = to.meta.requiresAuth !== false

  if (requiresAuth && !userStore.isLoggedIn) {
    next('/login')
  } else if (to.path === '/login' && userStore.isLoggedIn) {
    next('/')
  } else {
    next()
  }
})

export default router
