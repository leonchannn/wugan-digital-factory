// 湖南吴赣药业 · 小程序原生离线数据底座（核准自真实设备/特设/GDS/SIS台账与全厂航拍图）
module.exports = {
  kpis: [
    { label: '全厂设备设施', value: '1,011', unit: '项', color: '#22d3ee' },
    { label: '压力容器特设', value: '154', unit: '台', color: '#fbbf24' },
    { label: 'GDS 气体探头', value: '95', unit: '套', color: '#a78bfa' },
    { label: 'SIL1 / 重大联锁', value: '12', unit: '条', color: '#fb7185' }
  ],
  quickEntries: [
    { title: '3D 真实仿真全厂', sub: '航拍核准 · 晴空 PBR', icon: '🛰', query: 'view=3d&mode=sim3d&preset=plant', accent: '#0ea5e9' },
    { title: '3D 科技孪生风格', sub: '深海蓝通透框架', icon: '💠', query: 'view=3d&mode=classic&preset=plant', accent: '#38bdf8' },
    { title: '建筑炸开看内部', sub: '垂直/抽屉分层透视', icon: '💥', query: 'view=3d&mode=sim3d&explode=ws1', accent: '#f59e0b' },
    { title: '26-罐区实景(19罐)', sub: '4格2排 · Ω管桥/鹤管', icon: '🛢', query: 'view=3d&mode=sim3d&preset=tankDetail', accent: '#fb923c' },
    { title: '41-检测楼与南大门', sub: '幕墙/绿化门头/旗杆', icon: '🏢', query: 'view=3d&mode=sim3d&preset=labGate', accent: '#2dd4bf' },
    { title: '全厂动态 P&ID', sub: '跨装置实时工艺流', icon: '📊', query: 'view=pid', accent: '#10b981' },
    { title: '总图与1F~4F平面', sub: '95套GDS/排口分布', icon: '🗺', query: 'view=floorplan', accent: '#818cf8' },
    { title: '无人机航拍对照', sub: '7张实景原图核准', icon: '🚁', query: 'view=aerial', accent: '#f472b6' }
  ],
  areas: [
    { id: 'ws1', name: '11-车间一（硝酸胍/盐酸胍）', count: 63, dim: '整体式4F · 19.86m', risk: '红色·甲类硝化·SIL1', color: '#f43f5e', explode: 'ws1' },
    { id: 'ws2', name: '12-车间二（工业磺胺）', count: 290, dim: '整体式4F · 21.78m', risk: '红色·甲类磺化·SIL1', color: '#ef4444', explode: 'ws2' },
    { id: 'ws3', name: '13-车间三（羟胺/硫酸钠）', count: 187, dim: '整体式4F · 20.70m', risk: '黄色·甲类·SIL1', color: '#f59e0b', explode: 'ws3' },
    { id: 'ws4', name: '14-车间四（丙酸钙/II效）', count: 183, dim: '整体式4F · 20.36m', risk: '黄色·甲类', color: '#eab308', explode: 'ws4' },
    { id: 'ws5', name: '15-车间五（磺胺嘧啶/脒）', count: 171, dim: '朝西C形4F · 21.20m', risk: '黄色·甲类', color: '#38bdf8', explode: 'ws5' },
    { id: 'tank', name: '26-储罐区（19罐+8鹤管）', count: 58, dim: '西→东4格2排', risk: '橙色·三级重大危险源 R=29.60', color: '#fb923c', preset: 'tankDetail' },
    { id: 'utility', name: '31/32-公用工程与冷却塔', count: 34, dim: '白棚+2F双栋+冷却塔', risk: '蓝色·冷冻/空压/消控', color: '#22d3ee', explode: 'utl' },
    { id: 'wwtp', name: '环保车间与污水处理站', count: 19, dim: '纳滤/压滤+生化池+应急池', risk: '蓝色·DW001/39#事故池', color: '#10b981', explode: 'wwtp' },
    { id: 'warehouse', name: '21~25-一至五号仓库', count: 5, dim: '坡顶钢棚仓+4F仓库五', risk: '红色·仓库二四级重大源 R=6.60', color: '#a855f7', explode: 'WH-22' },
    { id: 'lab', name: '41-综合检测办公楼', count: 1, dim: '5F+深灰框+翠绿幕墙', risk: '黄色·中控/化验/DA011', color: '#2dd4bf', explode: 'LAB-41' }
  ],
  tanks: [
    { id: 'V260101A', name: '液氨储罐A', bay: '西1格·液氨卧罐区', pos: '北位', spec: '50m³ 压力卧罐(Φ2.8×7.2m)', color: '#facc15', hazard: '三级重大危险源(特设)' },
    { id: 'V260101B', name: '液氨储罐B', bay: '西1格·液氨卧罐区', pos: '中位', spec: '50m³ 压力卧罐(Φ2.8×7.2m)', color: '#facc15', hazard: '三级重大危险源(特设)' },
    { id: 'V260102',  name: '液氨应急倒空罐', bay: '西1格·液氨卧罐区', pos: '南位', spec: '50m³ 压力卧罐(常态空罐)', color: '#facc15', hazard: '事故倒罐备用(特设)' },
    { id: 'V260104A', name: '32%碱液立罐A', bay: '西2格·深绿环氧围堰', pos: '左列北排(白罐)', spec: '500m³ 白色保温立罐', color: '#e2e8f0', hazard: '腐蚀性碱液' },
    { id: 'V260104B', name: '32%碱液立罐B', bay: '西2格·深绿环氧围堰', pos: '左列南排(白罐)', spec: '500m³ 白色保温立罐', color: '#e2e8f0', hazard: '腐蚀性碱液' },
    { id: 'V260103A', name: '31%盐酸立罐A', bay: '西2格·深绿环氧围堰', pos: '中列北排(绿罐)', spec: '500m³ 橄榄绿玻璃钢立罐', color: '#84cc16', hazard: '强腐蚀酸雾' },
    { id: 'V260103B', name: '31%盐酸立罐B', bay: '西2格·深绿环氧围堰', pos: '中列南排(绿罐)', spec: '500m³ 橄榄绿玻璃钢立罐', color: '#84cc16', hazard: '强腐蚀酸雾' },
    { id: 'V260105',  name: '甲酸水溶液立罐', bay: '西2格·深绿环氧围堰', pos: '右列北排(绿罐)', spec: '500m³ 橄榄绿玻璃钢立罐', color: '#84cc16', hazard: '腐蚀/可燃' },
    { id: 'V260106',  name: '25%稀硫酸立罐', bay: '西2格·深绿环氧围堰', pos: '右列南排(绿罐)', spec: '500m³ 橄榄绿玻璃钢立罐', color: '#84cc16', hazard: '强腐蚀酸液' },
    { id: 'V260113A', name: '氯磺酸立罐A', bay: '中3格·氯磺酸围堰', pos: '左列北排(灰罐)', spec: '200m³ 钢灰立罐(Φ6.6×6.35m)', color: '#94a3b8', hazard: '遇水剧烈反应/毒害' },
    { id: 'V260113B', name: '氯磺酸立罐B', bay: '中3格·氯磺酸围堰', pos: '左列南排(灰罐)', spec: '200m³ 钢灰立罐(Φ6.6×6.35m)', color: '#94a3b8', hazard: '遇水剧烈反应/毒害' },
    { id: 'V260113C', name: '氯磺酸立罐C', bay: '中3格·氯磺酸围堰', pos: '右列北排(灰罐)', spec: '200m³ 钢灰立罐(Φ6.6×6.35m)', color: '#94a3b8', hazard: '遇水剧烈反应/毒害' },
    { id: 'V260112',  name: '乙酰丙酮立罐', bay: '中3格·浅黄环氧围堰', pos: '右列南排(白罐)', spec: '100m³ 白色立罐', color: '#f8fafc', hazard: '易燃溶剂' },
    { id: 'V260108',  name: '乙醇立罐', bay: '东4格·甲类溶剂围堰', pos: '左列北排(白罐)', spec: '100m³ 甲类立罐(最大79.8t)', color: '#fb923c', hazard: '甲类易燃液体' },
    { id: 'V260107',  name: '甲醇立罐', bay: '东4格·甲类溶剂围堰', pos: '左列南排(白罐)', spec: '100m³ 甲类立罐(最大60t)', color: '#fb923c', hazard: '甲类易燃有毒' },
    { id: 'V260110',  name: '硝基丙烷立罐', bay: '东4格·甲类溶剂围堰', pos: '中列北排(白罐)', spec: '100m³ 易燃立罐(最大90t)', color: '#fb923c', hazard: '乙类易燃有毒' },
    { id: 'V260109',  name: '硝基甲烷立罐', bay: '东4格·甲类溶剂围堰', pos: '中列南排(白罐)', spec: '100m³ 甲类立罐(最大70t)', color: '#fb923c', hazard: '甲类易燃易爆' },
    { id: 'V2601XX',  name: '备用甲类储罐', bay: '东4格·甲类溶剂围堰', pos: '右列北排(白罐)', spec: '100m³ 白色立罐', color: '#f8fafc', hazard: '备用甲类罐' },
    { id: 'V260111',  name: '甲醇钠甲醇溶液罐', bay: '东4格·甲类溶剂围堰', pos: '东南角(深褐罐)', spec: '100m³ 深褐立罐', color: '#a16207', hazard: '甲类易燃强碱' }
  ],
  interlocks: [
    { id: 'SIS-101A', area: '一车间(硝化)', sil: 'SIL1', cond: '缩合釜温度 ≥ 225℃（2oo3）', action: '关蒸汽阀、开冷却水、联锁开底阀紧急泄放至事故溶解槽' },
    { id: 'SIS-201A', area: '二车间(磺化)', sil: 'SIL1', cond: '磺化釜温度 ≥ 55℃ 或搅拌跳车', action: '紧急切断氯磺酸进料、全开低温盐水急冷阀' },
    { id: 'SIS-202A', area: '二车间(胺化)', sil: 'SIL1', cond: '胺化釜超压 ≥ 0.65MPa 或 NH₃ GDS 高高报', action: '切液氨进料、启事故排风机、开启碱/酸洗塔急冷' },
    { id: 'SIS-301',  area: '三车间(羟胺)', sil: 'SIL1', cond: '浓缩釜温度 ≥ 110℃ 或料重 ≤ 1525kg', action: '紧急切断加热蒸汽、开启夹套冷却水防干烧分解' },
    { id: 'SIS-TK01', area: '26-罐区(液氨)', sil: '重大源', cond: '液氨卧罐区 NH₃ GDS ≥ 100ppm 或超压', action: '关紧急切断阀、启喷淋水幕吸收、联锁开启倒罐阀至V260102' },
    { id: 'SIS-TK02', area: '26-罐区(氯磺酸)', sil: '重大源', cond: '氯磺酸 HCl GDS 报警或泵区泄漏', action: '停输送泵、关根部切断阀、联动暂停二车间磺化供料' },
    { id: 'SIS-WH22', area: '22-仓库二', sil: '四级源', cond: '硝酸铵/硝酸胍堆垛温感 ≥ 45℃', action: '联动声光报警、开启强制事故通风与消防水喷淋预备' },
    { id: 'SIS-WW01', area: '环保站DW001', sil: '环保', cond: '在线 COD ≥ 400mg/L 或 pH 异常', action: '关闭总排口电动阀、全量切流至 39-事故应急池' },
    { id: 'SIS-AIR1', area: '公用工程', sil: '公辅', cond: '全厂仪表风压 < 0.35MPa', action: '全厂故障安全位停机、自动启动 900kW 应急柴油发电机' }
  ]
};
