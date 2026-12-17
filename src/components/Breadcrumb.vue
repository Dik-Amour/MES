<template>
  <a-breadcrumb class="breadcrumb">
    <a-breadcrumb-item v-for="(item, index) in breadcrumbItems" :key="index">
      <router-link v-if="item.path" :to="item.path">
        <component :is="item.icon" class="breadcrumb-icon" />
        {{ item.title }}
      </router-link>
      <span v-else>
        <component :is="item.icon" class="breadcrumb-icon" />
        {{ item.title }}
      </span>
    </a-breadcrumb-item>
  </a-breadcrumb>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  HomeOutlined,
  SettingOutlined,
  UserOutlined,
  SafetyOutlined,
  KeyOutlined,
  CalendarOutlined,
  InboxOutlined,
  ToolOutlined,
} from '@ant-design/icons-vue'

interface BreadcrumbItem {
  title: string
  path?: string
  icon: any
}

const route = useRoute()

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const pathMap: Record<string, BreadcrumbItem> = {
    '/': { title: '首页', path: '/', icon: HomeOutlined },
    '/home': { title: '首页', path: '/', icon: HomeOutlined },
    '/login': { title: '登录', icon: UserOutlined },
    '/users': { title: '用户管理', path: '/users', icon: UserOutlined },
    '/settings': { title: '系统设置', path: '/settings', icon: SettingOutlined },
    '/security': { title: '安全管理', path: '/security', icon: SafetyOutlined },
    '/permissions': { title: '权限管理', path: '/permissions', icon: KeyOutlined },
    // 清理计划路径
    '/cleaning': { title: '清理计划', path: '/cleaning/monthly', icon: CalendarOutlined },
    '/cleaning/monthly': { title: '月度清理计划', path: '/cleaning/monthly', icon: CalendarOutlined },
    '/cleaning/feeding': { title: '投料排产', path: '/cleaning/feeding', icon: CalendarOutlined },
    '/cleaning/molding': { title: '打箱排产', path: '/cleaning/molding', icon: CalendarOutlined },
    '/cleaning/heat-treatment': { title: '热处理排产', path: '/cleaning/heat-treatment', icon: CalendarOutlined },
    '/cleaning/fine-cleaning': { title: '细清排产', path: '/cleaning/fine-cleaning', icon: CalendarOutlined },
    // 在制品管理路径
    '/wip': { title: '在制品管理', path: '/wip/initial-data', icon: InboxOutlined },
    '/wip/initial-data': { title: '在制品初始数据', path: '/wip/initial-data', icon: InboxOutlined },
    '/wip/detail': { title: '在制品明细', path: '/wip/detail', icon: InboxOutlined },
    '/wip/summary': { title: '在制品汇总', path: '/wip/summary', icon: InboxOutlined },
    '/wip/monthly-report': { title: '生产月度统计', path: '/wip/monthly-report', icon: InboxOutlined },
    '/wip/annual-report': { title: '生产年度统计', path: '/wip/annual-report', icon: InboxOutlined },
    '/wip/material-stat': { title: '毛坯材质生产统计', path: '/wip/material-stat', icon: InboxOutlined },
    '/wip/settlement-cycle-config': { title: '生产结算周期配置', path: '/wip/settlement-cycle-config', icon: InboxOutlined },
    // 清理生产记录路径
    '/cleaning-production': { title: '清理生产记录', path: '/cleaning-production/manipulator', icon: CalendarOutlined },
    '/cleaning-production/manipulator': { title: '机械手', path: '/cleaning-production/manipulator', icon: CalendarOutlined },
    '/cleaning-production/rough-cleaning': { title: '粗清', path: '/cleaning-production/rough-cleaning', icon: CalendarOutlined },
    '/cleaning-production/annealing': { title: '热处理', path: '/cleaning-production/annealing', icon: CalendarOutlined },
    '/cleaning-production/vibration-core': { title: '振芯', path: '/cleaning-production/vibration-core', icon: CalendarOutlined },
    '/cleaning-production/grinding': { title: '磨床', path: '/cleaning-production/grinding', icon: CalendarOutlined },
    '/cleaning-production/rough-polishing': { title: '粗抛', path: '/cleaning-production/rough-polishing', icon: CalendarOutlined },
    '/cleaning-production/intelligent-polishing': { title: '智能磨削', path: '/cleaning-production/intelligent-polishing', icon: CalendarOutlined },
    '/cleaning-production/inner-cavity': { title: '内腔抛丸', path: '/cleaning-production/inner-cavity', icon: CalendarOutlined },
    '/cleaning-production/fine-polishing': { title: '精抛', path: '/cleaning-production/fine-polishing', icon: CalendarOutlined },
    '/cleaning-production/blow-cleaning': { title: '吹清', path: '/cleaning-production/blow-cleaning', icon: CalendarOutlined },
    '/cleaning-production/powder-coating': { title: '喷粉', path: '/cleaning-production/powder-coating', icon: CalendarOutlined },
    '/cleaning-production/barcode': { title: '明码识别', path: '/cleaning-production/barcode', icon: CalendarOutlined },
    '/cleaning-production/coding': { title: '打码', path: '/cleaning-production/coding', icon: CalendarOutlined },
    '/cleaning-production/robot-loading': { title: '机器人上下料', path: '/cleaning-production/robot-loading', icon: CalendarOutlined },
    // 安灯异常管理路径
    '/andon': { title: '安灯异常管理', path: '/andon/config', icon: CalendarOutlined },
    '/andon/config': { title: '安灯异常配置', path: '/andon/config', icon: CalendarOutlined },
    '/andon/record': { title: '安灯异常记录', path: '/andon/record', icon: CalendarOutlined },
    // 生产报表路径
    '/molding': { title: '生产报表', path: '/molding/monthly-storage', icon: CalendarOutlined },
    '/molding/monthly-storage': { title: '月度生产入库', path: '/molding/monthly-storage', icon: CalendarOutlined },
    '/molding/daily-stats': { title: '产品日生产数据', path: '/molding/daily-stats', icon: CalendarOutlined },
    // PDA操作路径
    '/pda': { title: 'PDA操作', path: '/pda/sand-core-inbound', icon: CalendarOutlined },
    '/pda/sand-core-inbound': { title: '砂芯入库', path: '/pda/sand-core-inbound', icon: CalendarOutlined },
    '/pda/sand-core-outbound': { title: '砂芯出库', path: '/pda/sand-core-outbound', icon: CalendarOutlined },
    '/pda/exception-handle': { title: '异常处理', path: '/pda/exception-handle', icon: CalendarOutlined },
    '/pda/core-lowering': { title: '大机组芯下芯', path: '/pda/core-lowering', icon: CalendarOutlined },
    '/pda/core-marking': { title: '机体线组芯', path: '/pda/core-marking', icon: CalendarOutlined },
    '/pda/core-making-task': { title: '制芯任务', path: '/pda/core-making-task', icon: CalendarOutlined },
    '/pda/manual-core-marking': { title: '人工刻号', path: '/pda/manual-core-marking', icon: CalendarOutlined },
    '/pda/core-transfer': { title: '组芯流转', path: '/pda/core-transfer', icon: CalendarOutlined },
    '/pda/manual-transfer': { title: '人工流转', path: '/pda/manual-transfer', icon: CalendarOutlined },
    '/pda/exception-handling': { title: '异常上下料', path: '/pda/exception-handling', icon: CalendarOutlined },
    '/pda/assembly-marking': { title: '组芯刻号', path: '/pda/assembly-marking', icon: CalendarOutlined },
    '/pda/tooling-machine-inspection': { title: '工装上机点检', path: '/pda/tooling-machine-inspection', icon: CalendarOutlined },
    // 制芯生产管理路径
    '/core-production': { title: '制芯生产管理', path: '/core-production/body-line-storage', icon: InboxOutlined },
    '/core-production/body-line-storage': { title: '机体线砂芯库', path: '/core-production/body-line-storage', icon: InboxOutlined },
    '/core-production/inbound-record': { title: '砂芯立库入库记录', path: '/core-production/inbound-record', icon: InboxOutlined },
    '/core-production/outbound-record': { title: '砂芯立库出库记录', path: '/core-production/outbound-record', icon: InboxOutlined },
    '/core-production/marking-record': { title: '机体线组芯刻号', path: '/core-production/marking-record', icon: InboxOutlined },
    '/core-production/material-mapping': { title: '物料映射', path: '/core-production/material-mapping', icon: InboxOutlined },
    '/core-production/port-device-mapping': { title: '上料口设备映射', path: '/core-production/port-device-mapping', icon: InboxOutlined },
    // 可视化路径
    '/dashboard': { title: '寒亭可视化', path: '/dashboard/plant', icon: InboxOutlined },
    '/dashboard/production': { title: '生产', path: '/dashboard/production', icon: InboxOutlined },
    '/dashboard/equipment': { title: '设备', path: '/dashboard/equipment', icon: InboxOutlined },
    '/dashboard/quality': { title: '质量', path: '/dashboard/quality', icon: InboxOutlined },
    '/dashboard/personnel': { title: '人力', path: '/dashboard/personnel', icon: InboxOutlined },
    '/dashboard/safety': { title: '安环', path: '/dashboard/safety', icon: InboxOutlined },
    '/dashboard/plant': { title: '首页', path: '/dashboard/plant', icon: InboxOutlined },
    '/dashboard/virtual-line': { title: '设备弹框可视化', path: '/dashboard/virtual-line', icon: InboxOutlined },
    '/dashboard/plant-virtual-line': { title: '厂区虚拟产线可视化大屏', path: '/dashboard/plant-virtual-line', icon: InboxOutlined },
    // 现场管理路径
    '/site': { title: '现场管理', path: '/site/safety-inspection', icon: CalendarOutlined },
    '/site/safety-inspection': { title: '安全巡检', path: '/site/safety-inspection', icon: CalendarOutlined },
    // 大屏组态管理路径
    '/screen-config': { title: '大屏管理', path: '/screen-config', icon: InboxOutlined },
    '/screen-config/device-binding': { title: '设备工位配置', path: '/screen-config/device-binding', icon: InboxOutlined },
    '/screen-config/icon-manage': { title: '节点图标管理', path: '/screen-config/icon-manage', icon: InboxOutlined },
    '/screen-config/node-status': { title: '节点状态管理', path: '/screen-config/node-status', icon: InboxOutlined },
    // 大屏指标数据管理路径
    '/screen-data': { title: '大屏指标数据管理', path: '/screen-data/repair-cost', icon: InboxOutlined },
    '/screen-data/equipment': { title: '设备数据导入', path: '/screen-data/equipment', icon: InboxOutlined },
    '/screen-data/repair-cost': { title: '吨均设备维修费用', path: '/screen-data/repair-cost', icon: InboxOutlined },
    '/screen-data/spare-part': { title: '备件库存金额', path: '/screen-data/spare-part', icon: InboxOutlined },
    '/screen-data/cost': { title: '吨均制造成本', path: '/screen-data/cost', icon: InboxOutlined },
    '/screen-data/external-scrap-report': { title: '外部废品率报表', path: '/screen-data/external-scrap-report', icon: InboxOutlined },
    '/screen-data/casting-plating-rate': { title: '铸件刷镀率', path: '/screen-data/casting-plating-rate', icon: InboxOutlined },
    '/screen-data/test-fault-rate': { title: '试车故障率', path: '/screen-data/test-fault-rate', icon: InboxOutlined },
    '/screen-data/scrap-loss': { title: '吨均废品损失', path: '/cost-indicators/scrap-loss', icon: InboxOutlined },
    // 成本指标路径
    '/cost-indicators': { title: '成本指标', path: '/cost-indicators/line-cost', icon: InboxOutlined },
    '/cost-indicators/indicator-data': { title: '成本指标管理', path: '/cost-indicators/indicator-data', icon: InboxOutlined },
    '/cost-indicators/line-cost': { title: '产线成本管理', path: '/cost-indicators/line-cost', icon: InboxOutlined },
    '/cost-indicators/subject-cost': { title: '产线成本管理', path: '/cost-indicators/line-cost', icon: InboxOutlined },
    '/cost-indicators/manufacturing-cost': { title: '制造成本管理', path: '/cost-indicators/manufacturing-cost', icon: InboxOutlined },
    '/cost-indicators/scrap-loss': { title: '吨均废品损失', path: '/cost-indicators/scrap-loss', icon: InboxOutlined },
    // 生产指标路径
    '/production-indicators': { title: '生产指标', path: '/production-indicators/output-inbound', icon: InboxOutlined },
    '/production-indicators/output-inbound': { title: '出产入库统计', path: '/production-indicators/output-inbound', icon: InboxOutlined },
    // 质量指标路径
    '/quality-indicators': { title: '质量指标', path: '/quality-indicators/indicator-data', icon: InboxOutlined },
    '/quality-indicators/indicator-data': { title: '年度废品率', path: '/quality-indicators/indicator-data', icon: InboxOutlined },
    '/quality-indicators/zero-ppm': { title: '生产零公里PPM', path: '/quality-indicators/zero-ppm', icon: InboxOutlined },
    '/quality-indicators/scrap-loss-total': { title: '废品损失总额', path: '/quality-indicators/scrap-loss-total', icon: InboxOutlined },
    '/quality-indicators/process-quality': { title: '工艺质量分析', path: '/quality-indicators/process-quality', icon: InboxOutlined },
    '/quality-indicators/series-scrap': { title: '系列废品率', path: '/quality-indicators/series-scrap/daji', icon: InboxOutlined },
    '/quality-indicators/series-scrap/daji': { title: '大机废品率', path: '/quality-indicators/series-scrap/daji', icon: InboxOutlined },
    '/quality-indicators/series-scrap/zhongsuji': { title: '中速机废品率', path: '/quality-indicators/series-scrap/zhongsuji', icon: InboxOutlined },
    '/quality-indicators/series-scrap/boduian': { title: '博杜安废品率', path: '/quality-indicators/series-scrap/boduian', icon: InboxOutlined },
    '/quality-indicators/series-scrap/zhongweichai': { title: '重潍柴废品率', path: '/quality-indicators/series-scrap/zhongweichai', icon: InboxOutlined },
    // 人员指标路径
    '/personnel-indicators': { title: '人员指标', path: '/personnel-indicators/position-stats', icon: InboxOutlined },
    '/personnel-indicators/position-stats': { title: '人员岗位统计', path: '/personnel-indicators/position-stats', icon: InboxOutlined },
    '/personnel-indicators/training-stats': { title: '人员培训统计', path: '/personnel-indicators/training-stats', icon: InboxOutlined },
    '/personnel-indicators/multi-skill': { title: '多技能水平', path: '/personnel-indicators/multi-skill', icon: InboxOutlined },
    // 工艺管理路径
    '/craft': { title: '工艺管理', path: '/craft/common-sand-core', icon: ToolOutlined },
    '/craft/common-sand-core': { title: '通用砂芯配置', path: '/craft/common-sand-core', icon: ToolOutlined },
    // 毛坯排产路径
    '/blank-scheduling': { title: '毛坯排产', path: '/blank-scheduling/plan', icon: CalendarOutlined },
    '/blank-scheduling/plan': { title: '毛坯排产计划', path: '/blank-scheduling/plan', icon: CalendarOutlined },
    '/blank-scheduling/rule': { title: '排产规则', path: '/blank-scheduling/rule', icon: CalendarOutlined },
    '/blank-scheduling/area': { title: '排产区域管理', path: '/blank-scheduling/area', icon: CalendarOutlined },
    // 工装管理路径
    '/tooling': { title: '工装管理', path: '/tooling/inspection-template', icon: ToolOutlined },
    '/tooling/inspection-template': { title: '工装点检模板', path: '/tooling/inspection-template', icon: ToolOutlined },
    '/tooling/inspection-record': { title: '工装点检记录', path: '/tooling/inspection-record', icon: ToolOutlined },
  }

  const matched = route.matched.filter(item => item.path !== '/')
  const items: BreadcrumbItem[] = []

  // 添加首页
  items.push(pathMap['/'])

  // 添加清理计划父级菜单
  if (route.path.startsWith('/cleaning')) {
    items.push(pathMap['/cleaning'])
  }

  // 添加在制品管理父级菜单
  if (route.path.startsWith('/wip')) {
    items.push(pathMap['/wip'])
  }
  // 添加清理生产记录父级菜单
  if (route.path.startsWith('/cleaning-production')) {
    items.push(pathMap['/cleaning-production'])
  }

  // 添加安灯异常管理父级菜单
  if (route.path.startsWith('/andon')) {
    items.push(pathMap['/andon'])
  }

  // 添加生产报表父级菜单
  if (route.path.startsWith('/molding')) {
    items.push(pathMap['/molding'])
  }

  // 添加PDA操作父级菜单
  if (route.path.startsWith('/pda')) {
    items.push(pathMap['/pda'])
  }

  // 添加制芯生产管理父级菜单
  if (route.path.startsWith('/core-production')) {
    items.push(pathMap['/core-production'])
  }

  // 添加现场管理父级菜单
  if (route.path.startsWith('/site')) {
    items.push(pathMap['/site'])
  }

  // 添加大屏组态管理父级菜单（仅子页面，避免与自身条目重复）
  if (route.path.startsWith('/screen-config/')) {
    items.push({ title: '大屏组态管理', path: '/screen-config', icon: InboxOutlined })
  }

  // 添加大屏指标数据管理父级菜单
  if (route.path.startsWith('/screen-data')) {
    items.push(pathMap['/screen-data'])
  }

  // 添加生产指标父级菜单
  if (route.path.startsWith('/production-indicators')) {
    items.push(pathMap['/production-indicators'])
  }

  // 添加成本指标父级菜单
  if (route.path.startsWith('/cost-indicators')) {
    items.push(pathMap['/cost-indicators'])
  }

  // 添加质量指标父级菜单
  if (route.path.startsWith('/quality-indicators')) {
    items.push(pathMap['/quality-indicators'])
  }

  // 添加人员指标父级菜单
  if (route.path.startsWith('/personnel-indicators')) {
    items.push(pathMap['/personnel-indicators'])
  }

  // 添加工艺管理父级菜单
  if (route.path.startsWith('/craft')) {
    items.push(pathMap['/craft'])
  }

  // 添加毛坯排产父级菜单
  if (route.path.startsWith('/blank-scheduling')) {
    items.push(pathMap['/blank-scheduling'])
  }

  // 添加工装管理父级菜单
  if (route.path.startsWith('/tooling')) {
    items.push(pathMap['/tooling'])
  }

  // 添加匹配的路由
  matched.forEach(match => {
    const item = pathMap[match.path]
    if (item) {
      items.push(item)
    } else if (match.path.includes('series-scrap')) {
      // 参数路由：用实际 path 匹配大机/中速机等
      const leaf = pathMap[route.path]
      if (leaf) items.push(leaf)
    }
  })

  return items
})
</script>

<style scoped>
.breadcrumb {
  margin-bottom: 16px;
}

.breadcrumb-icon {
  margin-right: 4px;
}
</style>

