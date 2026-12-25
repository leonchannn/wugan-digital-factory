// 湖南吴赣药业有限公司 · 全厂耦合仿真与安环联锁引擎 V1.0
(function () {
  class PlantSimEngine {
    constructor(data) {
      this.data = data;
      this.running = true;
      this.speed = 1;
      this.mode = 'normal';
      this.loadPct = 100;
      this.simTime = 0;
      this.startupProgress = 1.0;
      this.activeFault = null;
      this.esdTripped = false;
      this.emergPoolActive = false;

      this.dcs = {};
      this.gds = {};
      this.eqState = {};
      this.pipeState = {};
      this.triggeredInterlocks = new Set();
      this.history = { time: [], ws1T: [], ws2T: [], instAirP: [], cod: [] };
      this.logs = [];
      this.activeAlarms = [];
      this.initBaseline();
    }

    initBaseline() {
      this.activeFault = null;
      this.esdTripped = false;
      this.emergPoolActive = false;
      this.triggeredInterlocks.clear();
      this.activeAlarms = [];

      for (const t of this.data.dcsTags) {
        this.dcs[t.tag] = { ...t, val: t.nom, state: 'normal' };
      }
      for (const g of this.data.gds) {
        this.gds[g.id] = { ...g, val: g.type === 'toxic' ? 0.6 : 1.1, state: 'normal' };
      }
      for (const eq of this.data.equipment) {
        const isStandby = /B$/.test(eq.id) && eq.kind === 'pump';
        const isEmerg = eq.id === 'V260102' || eq.id === 'K310104';
        this.eqState[eq.id] = {
          status: (isStandby || isEmerg) ? 'standby' : 'run',
          manualStop: false,
          liveT: eq.baseT || 25,
          liveP: eq.baseP || 0.1,
          level: (eq.kind === 'tank' || eq.kind === 'htank') ? (eq.id === 'V260102' ? 0 : 54 + (eq.id.charCodeAt(eq.id.length - 1) % 24)) : null
        };
      }
      for (const p of this.data.pipes) {
        this.pipeState[p.id] = { active: true, speed: 1.0 };
      }
      for (const k of Object.keys(this.history)) this.history[k] = [];
      for (let i = 0; i < 40; i++) {
        this.history.time.push(i);
        this.history.ws1T.push(198 + Math.sin(i * 0.2) * 1.1);
        this.history.ws2T.push(44.5 + Math.cos(i * 0.18) * 0.6);
        this.history.instAirP.push(0.72 + Math.sin(i * 0.15) * 0.01);
        this.history.cod.push(142 + Math.cos(i * 0.12) * 5.0);
      }
      this.addLog('INFO', `湖南吴赣药业数字工厂启动完成：10大功能区（${this.data.equipment.length}项台账 / ${this.data.meta.specialCount}特设 / ${this.data.gds.length}套GDS）联机稳态运行`);
    }

    addLog(level, msg) {
      const ts = new Date().toTimeString().slice(0, 8);
      this.logs.unshift({ ts, level, msg });
      if (this.logs.length > 100) this.logs.pop();
    }

    setMode(mode) {
      this.mode = mode;
      if (mode === 'startup') {
        this.startupProgress = 0.08;
        this.addLog('INFO', '【全厂联锁开车】公用工程建立仪表风(0.72MPa)与冷冻盐水(-12.5℃) → 罐区启泵供料 → 一~五车间投料升温');
      } else {
        this.startupProgress = 1.0;
        this.addLog('INFO', '【全厂正常连续生产模式】五大车间、罐区、公辅及环保站稳态协同运行');
      }
    }

    toggleEquipment(eqId) {
      const st = this.eqState[eqId];
      if (!st) return;
      if (st.status === 'stopped' || st.status === 'standby') {
        st.manualStop = false; st.status = 'run';
        this.addLog('INFO', `手动启动设备 ${eqId}`);
      } else {
        st.manualStop = true; st.status = 'stopped';
        this.addLog('WARN', `手动停机设备 ${eqId}`);
      }
    }

    injectFault(faultId) {
      this.resetFaults(true);
      this.activeFault = faultId;
      const msgs = {
        nh3_leak:         '【三级重大源演练】罐区液氨储罐 V260101A 出口法兰微量泄漏 → 罐区有毒GDS突破50ppm → 关闭根部紧急切断阀、启动水幕喷淋并向 V260102 应急倒罐！',
        clso_leak:        '【罐区氯磺酸演练】V260113A 氯磺酸输送泵口酸雾泄漏 → 急停磁力泵、启动酸雾喷淋捕集并联动停止二车间磺化釜进料！',
        wh22_alarm:       '【四级重大源演练】22-仓库二（硝酸胍90t/硝酸铵75t）温感超限≥38℃且可燃GDS告警 → 联锁启动自动喷淋系统并联动44#消控室！',
        wwtp_cod:         '【环保应急演练】高浓废水冲击致 DW001 在线 COD 突破 450mg/L → 自动关闭总排口电动阀，全量切入 39-事故应急池拦截！',
        air_power_loss:   '【公辅失风/晃电】31-公用工程空压机跳车致全厂仪表风跌破 0.35MPa → 自启动 900kW 柴发 K310104，全厂气动切断阀失效安全关闭！',
        ws1_nitration_hi: '【一车间硝化 SIL1】1TZT-R101A 缩合釜 R110101A 超温 ≥225℃ → 触发 SIS-101A：开底阀泄放(Oh)、关氨水进料与蒸汽(Ch)、全开夹套冷却水(Oh)！',
        ws2_sulf_hi:      '【二车间磺化 SIL1】2TZT-R101A 磺化釜 R120101A 超温 ≥55℃ → 触发 SIS-201A：关氯磺酸进料与吹扫阀(Ch)、全开紧急冷却阀(Oh)！',
        ws2_nh3_gds:      '【二车间氨气泄漏】二车间 2F/4F 胺化区多台有毒GDS突破 50ppm 二级报警 → 触发 SIS-205 切断液氨总阀并启动事故排风与三级酸洗塔！',
        ws3_conc_hi:      '【三车间羟胺 SIL1】3TZT-R301 浓缩釜 R13010301 超温≥110℃伴料重跌破 1525kg → 触发 SIS-301 关闭夹套蒸汽阀防羟胺干烧分解！',
        esd_trip:         '【全厂一键 ESD】消控室/中控室触发全厂紧急停车：罐区切泵、一~五车间进料与蒸汽全切断、冷却水全开、事故应急池待命！',
      };
      if (faultId === 'esd_trip') {
        this.esdTripped = true;
        this.triggeredInterlocks.add('PLANT-ESD');
      }
      this.addLog('ALARM', msgs[faultId] || `故障演练注入：${faultId}`);
    }

    resetFaults(silent = false) {
      this.activeFault = null;
      this.esdTripped = false;
      this.emergPoolActive = false;
      this.triggeredInterlocks.clear();
      this.activeAlarms = [];
      for (const t of this.data.dcsTags) {
        if (this.dcs[t.tag]) { this.dcs[t.tag].val = t.nom; this.dcs[t.tag].state = 'normal'; }
      }
      for (const g of this.data.gds) {
        if (this.gds[g.id]) { this.gds[g.id].val = g.type === 'toxic' ? 0.6 : 1.1; this.gds[g.id].state = 'normal'; }
      }
      for (const eq of this.data.equipment) {
        const st = this.eqState[eq.id];
        if (!st.manualStop) {
          const isStandby = (/B$/.test(eq.id) && eq.kind === 'pump') || eq.id === 'V260102' || eq.id === 'K310104';
          st.status = isStandby ? 'standby' : 'run';
        }
      }
      if (!silent) this.addLog('INFO', '全厂故障演练与 SIS/GDS 联锁已复位，系统恢复稳态运行');
    }

    step(dtSec) {
      if (!this.running) return;
      const dt = dtSec * this.speed;
      this.simTime += dt;
      if (this.mode === 'startup' && !this.esdTripped) {
        this.startupProgress = Math.min(1.0, this.startupProgress + dt * 0.035);
      } else if (!this.esdTripped) {
        this.startupProgress = 1.0;
      }

      const loadFactor = this.esdTripped ? 0.0 : (this.loadPct / 100.0) * this.startupProgress;
      const t = this.simTime;

      const airTrip  = this.esdTripped || this.triggeredInterlocks.has('UTL-AIR');
      const nh3Trip  = this.esdTripped || this.triggeredInterlocks.has('TK-NH3');
      const clsoTrip = this.esdTripped || this.triggeredInterlocks.has('TK-CLSO');
      const ws1Trip  = this.esdTripped || airTrip || this.triggeredInterlocks.has('SIS-101A');
      const ws2Trip  = this.esdTripped || airTrip || clsoTrip || this.triggeredInterlocks.has('SIS-201A') || this.triggeredInterlocks.has('SIS-205');
      const ws3Trip  = this.esdTripped || airTrip || this.triggeredInterlocks.has('SIS-301');

      const newAlarms = [];
      for (const item of this.data.dcsTags) {
        const d = this.dcs[item.tag];
        let target = item.nom;

        if (item.tag === 'PI-310103') {
          target = this.activeFault === 'air_power_loss' ? 0.24 : (this.esdTripped ? 0.56 : item.nom);
        } else if (item.unit === '℃' && item.area !== 'utility' && item.area !== 'warehouse') {
          target = 25 + (item.nom - 25) * (0.35 + 0.65 * this.startupProgress);
          if (item.area === 'ws1' && ws1Trip && this.activeFault !== 'ws1_nitration_hi') target = 95;
          if (item.area === 'ws2' && ws2Trip && this.activeFault !== 'ws2_sulf_hi') target = 30;
          if (item.area === 'ws3' && ws3Trip && this.activeFault !== 'ws3_conc_hi') target = 55;
        } else if (item.tag === 'FI-NF240') {
          target = item.nom * loadFactor;
        }

        // Fault targets
        if (this.activeFault === 'nh3_leak' && item.tag === 'PI-260101A') target = 1.92;
        if (this.activeFault === 'clso_leak' && item.tag === 'LI-260113A') target = 89.5;
        if (this.activeFault === 'wh22_alarm' && item.tag === 'TI-WH22') target = 41.2;
        if (this.activeFault === 'wwtp_cod') {
          if (item.tag === 'AI-DW001-COD') target = 515.0;
          if (item.tag === 'AI-DW001-NH3') target = 42.0;
        }
        if (this.activeFault === 'ws1_nitration_hi') {
          if (item.tag === '1TZT-R101A') target = 232.0;
          if (item.tag === '1PI-R101A') target = 0.48;
        }
        if (this.activeFault === 'ws2_sulf_hi') {
          if (item.tag === '2TZT-R101A') target = 59.5;
          if (item.tag === '2AI-DA003') target = 31.0;
        }
        if (this.activeFault === 'ws3_conc_hi') {
          if (item.tag === '3TZT-R301') target = 116.5;
          if (item.tag === '3WZT-R301') target = 1410.0;
        }

        const span = Math.max(0.2, item.max - item.min);
        const noise = (Math.sin(t * 1.6 + item.tag.length) * 0.25 + (Math.random() - 0.5) * 0.4) * span * 0.008;
        d.val = d.val + (target - d.val) * Math.min(1, dt * 1.1) + noise;

        d.state = 'normal';
        if (!this.esdTripped) {
          if (item.hihi !== undefined && d.val >= item.hihi) {
            d.state = 'alarm';
            newAlarms.push({ tag: item.tag, area: item.area, name: item.name, val: `${d.val.toFixed(1)} ${item.unit}`, eq: item.eq });
          } else if (item.hi !== undefined && d.val >= item.hi) {
            d.state = 'warn';
            newAlarms.push({ tag: item.tag, area: item.area, name: item.name, val: `${d.val.toFixed(1)} ${item.unit}`, eq: item.eq });
          } else if (item.lo !== undefined && d.val <= item.lo) {
            d.state = 'alarm';
            newAlarms.push({ tag: item.tag, area: item.area, name: item.name, val: `${d.val.toFixed(2)} ${item.unit}`, eq: item.eq });
          }
        }
      }

      // Evaluate ALL 95 Real GDS Detectors
      let tankNh3Alarm = false, ws2Nh3Alarm = false, wh22Alarm = false;
      for (const g of this.data.gds) {
        const st = this.gds[g.id];
        let target = (g.type === 'toxic' ? 0.6 : 1.1) + Math.sin(t * 0.4 + g.seq) * 0.25;
        if (this.activeFault === 'nh3_leak' && g.area === 'tank' && g.type === 'toxic') target = 76.0;
        if (this.activeFault === 'ws2_nh3_gds' && g.area === 'ws2' && g.type === 'toxic' && g.floor >= 2) target = 68.0;
        if (this.activeFault === 'wh22_alarm' && g.loc === '仓库二') target = 58.0;

        st.val = st.val + (target - st.val) * Math.min(1, dt * 0.9) + (Math.random() - 0.5) * 0.08;
        st.state = 'normal';
        if (st.val >= g.a2) {
          st.state = 'alarm';
          if (g.area === 'tank' && g.type === 'toxic') tankNh3Alarm = true;
          if (g.area === 'ws2' && g.type === 'toxic') ws2Nh3Alarm = true;
          if (g.loc === '仓库二') wh22Alarm = true;
        } else if (st.val >= g.a1) {
          st.state = 'warn';
        }
      }

      // Trigger Interlocks
      if ((tankNh3Alarm || this.dcs['PI-260101A'].val >= 1.8) && !this.triggeredInterlocks.has('TK-NH3')) {
        this.triggeredInterlocks.add('TK-NH3');
        this.addLog('INTERLOCK', '【TK-NH3 三级重大源联锁】液氨罐区压力/有毒报警 → 关液氨紧急切断阀、开喷淋水幕、启用应急罐 V260102！');
      }
      if (this.activeFault === 'clso_leak' && !this.triggeredInterlocks.has('TK-CLSO')) {
        this.triggeredInterlocks.add('TK-CLSO');
        this.addLog('INTERLOCK', '【TK-CLSO 罐区联锁】氯磺酸泄漏 → 停泵切料，联动停止二车间磺化反应！');
      }
      if ((wh22Alarm || this.dcs['TI-WH22'].val >= 38.0) && !this.triggeredInterlocks.has('WH22-HAZ')) {
        this.triggeredInterlocks.add('WH22-HAZ');
        this.addLog('INTERLOCK', '【WH22-HAZ 四级重大源联锁】仓库二硝酸铵/硝酸胍温感/GDS报警 → 联锁启动自动喷淋与44#消控室声光告警！');
      }
      if (this.dcs['AI-DW001-COD'].val >= 450 && !this.triggeredInterlocks.has('WW-EMERG')) {
        this.triggeredInterlocks.add('WW-EMERG');
        this.emergPoolActive = true;
        this.addLog('INTERLOCK', '【WW-EMERG 环保联锁】DW001 COD 超标 → 自动关闭外排总阀，切入 39-事故应急池！');
      }
      if (this.dcs['PI-310103'].val < 0.35 && !this.triggeredInterlocks.has('UTL-AIR')) {
        this.triggeredInterlocks.add('UTL-AIR');
        this.addLog('INTERLOCK', '【UTL-AIR 全厂失风联锁】仪表风 <0.35MPa → 自启动 900kW 柴发 K310104，气动阀失效安全关闭！');
      }
      if (this.dcs['1TZT-R101A'].val >= 225 && !this.triggeredInterlocks.has('SIS-101A')) {
        this.triggeredInterlocks.add('SIS-101A');
        this.addLog('INTERLOCK', '【一车间 SIL1 SIS-101A】R110101A ≥225℃ → 开底阀1XZV-1(Oh) · 关氨水/蒸汽(Ch) · 开循环冷却水(Oh)！');
      }
      if (this.dcs['2TZT-R101A'].val >= 55 && !this.triggeredInterlocks.has('SIS-201A')) {
        this.triggeredInterlocks.add('SIS-201A');
        this.addLog('INTERLOCK', '【二车间 SIL1 SIS-201A】R120101A ≥55℃ → 关氯磺酸进料2XZV-V101(Ch) · 开紧急冷却阀(Oh)！');
      }
      if (ws2Nh3Alarm && !this.triggeredInterlocks.has('SIS-205')) {
        this.triggeredInterlocks.add('SIS-205');
        this.addLog('INTERLOCK', '【二车间 SIS-205】胺化区氨气有毒GDS二级报警 → 切断液氨总阀并启动事故排风与酸洗塔！');
      }
      if ((this.dcs['3TZT-R301'].val >= 110 || this.dcs['3WZT-R301'].val <= 1525) && !this.triggeredInterlocks.has('SIS-301')) {
        this.triggeredInterlocks.add('SIS-301');
        this.addLog('INTERLOCK', '【三车间 SIL1 SIS-301】浓缩釜 R13010301 超温/低料重 → 关夹套蒸汽阀 3XZV-R301-1(Ch)防干烧！');
      }

      // Sync visual status of all 1011 items
      for (const eq of this.data.equipment) {
        const st = this.eqState[eq.id];
        if (this.esdTripped || airTrip || st.manualStop) {
          st.status = eq.id === 'K310104' && airTrip ? 'run' : 'stopped';
        } else {
          const isStandby = (/B$/.test(eq.id) && eq.kind === 'pump') || (eq.id === 'V260102' && !nh3Trip) || (eq.id === 'K310104' && !airTrip);
          st.status = isStandby ? 'standby' : 'run';
        }

        if (this.activeFault === 'nh3_leak' && (eq.id === 'V260101A' || eq.id === 'V260101B')) st.status = 'alarm';
        if (this.activeFault === 'nh3_leak' && (eq.id === 'V260102' || eq.id === 'R120105A')) st.status = 'warn';
        if (this.activeFault === 'clso_leak' && /^V260113/.test(eq.id)) st.status = 'alarm';
        if (this.activeFault === 'clso_leak' && /^R120101/.test(eq.id)) st.status = 'warn';
        if (this.activeFault === 'wh22_alarm' && eq.id === 'WH-22') st.status = 'alarm';
        if (this.activeFault === 'wwtp_cod' && (eq.id === 'POOL-39' || eq.id === 'F410101A')) st.status = 'alarm';
        if (this.activeFault === 'air_power_loss' && (eq.id === 'V310103' || /^K310101/.test(eq.id))) st.status = 'alarm';
        if (this.activeFault === 'ws1_nitration_hi' && /^R110101/.test(eq.id)) st.status = 'alarm';
        if (this.activeFault === 'ws2_sulf_hi' && /^R120101/.test(eq.id)) st.status = 'alarm';
        if (this.activeFault === 'ws2_nh3_gds' && /^R120105/.test(eq.id)) st.status = 'alarm';
        if (this.activeFault === 'ws3_conc_hi' && /^R1301030[1-4]$/.test(eq.id)) st.status = 'alarm';

        st.liveT = (eq.baseT || 25) * (0.4 + 0.6 * this.startupProgress) + Math.sin(t + eq.x * 0.1) * 0.4;
      }

      // Sync trunk pipelines
      for (const p of this.data.pipes) {
        let active = !this.esdTripped && !airTrip;
        if (nh3Trip && p.id.startsWith('L-NH3')) active = false;
        if (clsoTrip && p.id === 'L-CLSO-W2') active = false;
        if (ws1Trip && p.id === 'L-W1-W5') active = false;
        if (ws2Trip && (p.id === 'L-W2-W3' || p.id === 'L-W2-W5')) active = false;
        if (ws3Trip && p.id === 'L-W3-W4') active = false;
        this.pipeState[p.id] = { active, speed: active ? (0.45 + 0.85 * loadFactor) : 0 };
      }

      this.activeAlarms = newAlarms;

      if (Math.floor(this.simTime) > Math.floor(this.simTime - dt)) {
        this.history.time.push(Math.floor(this.simTime));
        this.history.ws1T.push(this.dcs['1TZT-R101A'].val);
        this.history.ws2T.push(this.dcs['2TZT-R101A'].val);
        this.history.instAirP.push(this.dcs['PI-310103'].val);
        this.history.cod.push(this.dcs['AI-DW001-COD'].val);
        for (const k of Object.keys(this.history)) if (this.history[k].length > 60) this.history[k].shift();
      }
    }

    getSummaryKPIs() {
      const airOk  = !this.esdTripped && !this.triggeredInterlocks.has('UTL-AIR');
      const tankOk = !this.esdTripped && !this.triggeredInterlocks.has('TK-NH3') && !this.triggeredInterlocks.has('TK-CLSO');
      const ws1Ok  = airOk && !this.triggeredInterlocks.has('SIS-101A');
      const ws2Ok  = airOk && !this.triggeredInterlocks.has('SIS-201A') && !this.triggeredInterlocks.has('SIS-205');
      const wwOk   = !this.triggeredInterlocks.has('WW-EMERG');
      const runningCount = Object.values(this.eqState).filter(s => s.status === 'run').length;
      return {
        ws1T: this.dcs['1TZT-R101A'].val.toFixed(1),
        ws2T: this.dcs['2TZT-R101A'].val.toFixed(1),
        instAirP: this.dcs['PI-310103'].val.toFixed(2),
        cod: this.dcs['AI-DW001-COD'].val.toFixed(0),
        runningCount,
        totalCount: this.data.equipment.length,
        alarmCount: this.activeAlarms.length,
        tankOk, ws1Ok, ws2Ok, airOk, wwOk,
        statusText: this.esdTripped || !airOk ? '全厂紧急停车 (ESD)'
                  : (this.activeAlarms.length > 0 || this.triggeredInterlocks.size > 0 ? `联锁/告警 (${Math.max(this.activeAlarms.length, this.triggeredInterlocks.size)})`
                  : '全厂十区稳态运行')
      };
    }
  }

  window.PlantSimEngine = PlantSimEngine;
})();
