// 湖南吴赣药业有限公司 · 全厂耦合动态 2D P&ID 工艺与安环流程图 V1.0
(function () {
  class PlantPIDView {
    constructor(canvas, data, sim, onSelect) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.data = data;
      this.sim = sim;
      this.onSelect = onSelect;
      this.selectedId = null;
      this.hoveredId = null;
      this.W = 1520;
      this.H = 820;

      this.nodes = [
        // TOP: 26-TANK FARM (Major Hazard Level 3)
        { id: 'V260101A',  x: 140,  y: 82,  w: 150, h: 52, type: 'tank',    label: 'V260101A/B + V260102\n液氨储罐 3×50m³ (三级重大源)', dcs: 'PI-260101A' },
        { id: 'V260113A',  x: 340,  y: 82,  w: 140, h: 52, type: 'tank',    label: 'V260113A~C\n氯磺酸 3×200m³立罐', dcs: 'LI-260113A' },
        { id: 'V260104A',  x: 530,  y: 82,  w: 146, h: 52, type: 'tank',    label: 'V260103~106\n碱液/盐酸/甲酸/硫酸 6×500m³', dcs: 'LI-260104A' },
        { id: 'V260108',   x: 730,  y: 82,  w: 146, h: 52, type: 'tank',    label: 'V260107~112\n乙醇/甲醇/硝基烷烃 7×100m³', dcs: 'LI-260108' },
        { id: 'WH-22',     x: 930,  y: 82,  w: 140, h: 52, type: 'hazard',  label: '22-仓库二 (四级重大源)\n硝酸胍90t / 硝酸铵75t', dcs: 'TI-WH22' },

        // ROW 2: WS1 (NITRATION) & WS2 (SULFONATION / AMINATION) — RED HIGH-RISK ZONE
        { id: 'R110101A',  x: 135,  y: 238, w: 148, h: 66, type: 'reactor', label: 'R110101A~E (4F)\n硝酸胍缩合釜 5×2.4m³\n[SIL1 ≥225℃开底阀]', dcs: '1TZT-R101A', dcs2: '1PI-R101A' },
        { id: 'R110102A',  x: 315,  y: 238, w: 122, h: 62, type: 'reactor', label: 'R110102A~C / 103A~H\n溶解釜×3 · 结晶釜×8', dcs: '1TI-R102A' },
        { id: 'D110101',   x: 472,  y: 238, w: 120, h: 60, type: 'skid',    label: 'C110101/D110101\n离心·沸腾干燥·包装', dcs: '1TI-D101' },

        { id: 'R120101A',  x: 680,  y: 238, w: 148, h: 66, type: 'reactor', label: 'R120101A~M (3F)\n磺化釜 12×3m³\n[SIL1 ≥55℃急冷]', dcs: '2TZT-R101A', dcs2: '2AI-DA003' },
        { id: 'R120105A',  x: 860,  y: 238, w: 136, h: 62, type: 'reactor', label: 'R120105A~F (2F)\n液氨胺化釜 6×6.3m³', dcs: '2TI-R105A', dcs2: '2PI-R105A' },
        { id: 'R120107A',  x: 1025, y: 238, w: 128, h: 62, type: 'reactor', label: 'R120107A~R (2F)\n中和结晶釜×16 (工业磺胺)', dcs: '2TI-R107A' },

        // ROW 3: WS3 (HYDROXYLAMINE / NA2SO4), WS4 (PROPIONATE), WS5 (SG / SD-Na)
        { id: 'R13010101', x: 135,  y: 428, w: 144, h: 64, type: 'reactor', label: 'R13010101~32 (4F)\n羟胺水解釜 32×5m³', dcs: '3TI-R10101' },
        { id: 'R13010301', x: 315,  y: 428, w: 148, h: 66, type: 'reactor', label: 'R13010301~18 (3F)\n浓缩釜 18×5m³\n[SIL1 ≥110℃/≤1525kg]', dcs: '3TZT-R301', dcs2: '3WZT-R301' },
        { id: 'R13010401', x: 485,  y: 428, w: 124, h: 58, type: 'skid',    label: 'R13010401~06\n稀硫酸/硫酸钠成盐线', dcs: '3TI-R10401' },

        { id: 'R14010101', x: 670,  y: 428, w: 138, h: 62, type: 'reactor', label: 'R140101~102\n丙酸浓缩×9 / 中和×9', dcs: '4TI-R10101' },
        { id: 'C140201A',  x: 825,  y: 428, w: 122, h: 60, type: 'skid',    label: '四车间II效蒸发\n结晶与离心系统', dcs: '4PI-EVAP2' },

        { id: 'R150101A',  x: 135,  y: 590, w: 146, h: 62, type: 'reactor', label: 'R150101A~K (4F)\n五·SG缩合釜 10×3.78m³', dcs: '5TI-R101A' },
        { id: 'R150105A',  x: 315,  y: 590, w: 140, h: 62, type: 'reactor', label: 'R150102/105 (3F)\nSG溶解×10 / 水解×8', dcs: '5TI-R105A' },
        { id: 'R150406',   x: 495,  y: 590, w: 144, h: 62, type: 'reactor', label: 'R150406~411 (SD-Na)\n碱溶/结晶/SN蒸馏釜', dcs: '5TI-R406', dcs2: '5TI-R411' },

        // BOTTOM-CENTER: 31/32 UTILITY BUILDING & FIRE CONTROL
        { id: 'V310101',   x: 705,  y: 645, w: 148, h: 58, type: 'utility', label: 'V310101/02 + K310102~3\n冷冻盐水(-12℃)/低温冷水', dcs: 'TI-310101' },
        { id: 'V310103',   x: 890,  y: 645, w: 148, h: 58, type: 'utility', label: 'K310101A/B + V310103\n全厂仪表风 & 空压站', dcs: 'PI-310103' },
        { id: 'K310104',   x: 705,  y: 740, w: 148, h: 50, type: 'utility', label: 'K310104 + T310101\n900kW柴发 / 冷却塔', dcs: 'TI-310100' },
        { id: 'FCR-44',    x: 890,  y: 740, w: 148, h: 50, type: 'cabinet', label: '44-消防控制室\nSIS辅操台 / 95套GDS监控' },

        // RIGHT COLUMN: WWTP, ENVIRONMENTAL TREATMENT & LAB (X = 1170..1480)
        { id: 'F410101A',  x: 1295, y: 185, w: 175, h: 64, type: 'wwtp',    label: '18-纳滤车间 + F410101A\n240t/d纳滤 + 制氧臭氧系统', dcs: 'FI-NF240' },
        { id: 'R410101A/B',x: 1295, y: 315, w: 175, h: 64, type: 'wwtp',    label: 'R410101A~D + 35/37生化池\n埃格催化氧化 + MBR超滤', dcs: 'AI-DA012' },
        { id: 'H410101A',  x: 1295, y: 445, w: 175, h: 58, type: 'wwtp',    label: '19-压滤间 + H410101A\n压滤机 + 低温闭式污泥干化' },
        { id: 'POOL-39',   x: 1295, y: 580, w: 182, h: 68, type: 'emerg',   label: '39-事故应急池 / DW001\n在线COD/氨氮监控与应急切流', dcs: 'AI-DW001-COD', dcs2: 'AI-DW001-NH3' },
        { id: 'LAB-41',    x: 1295, y: 725, w: 182, h: 58, type: 'utility', label: '41-检测办公楼 (5F)\n化验研发中心 / DA011排口' },
      ];

      this.nodeMap = {};
      for (const n of this.nodes) this.nodeMap[n.id] = n;

      this.edges = [
        // Tank Farm -> Workshops
        { from: 'V260101A', to: 'R110101A', color: '#facc15', pipeId: 'L-NH3-W1',  label: '氨水/液氨' },
        { from: 'V260101A', to: 'R120105A', color: '#fde047', pipeId: 'L-NH3-W2',  label: '液氨→胺化' },
        { from: 'V260113A', to: 'R120101A', color: '#38bdf8', pipeId: 'L-CLSO-W2', label: '氯磺酸' },
        { from: 'V260104A', to: 'R120107A', color: '#0ea5e9', pipeId: 'L-ALK-W2',  label: '32%碱液' },
        { from: 'V260104A', to: 'R13010101',color: '#60a5fa', pipeId: 'L-HCL-W3',  label: '盐酸/酸液' },
        { from: 'V260108',  to: 'R13010101',color: '#fb923c', pipeId: 'L-NM-W3',   label: '硝基烷烃/乙醇' },
        { from: 'V260108',  to: 'R150101A', color: '#fb7185', pipeId: 'L-MEOH-W5', label: '甲醇/乙醇' },
        { from: 'WH-22',    to: 'R110101A', color: '#f87171', pipeId: 'L-ETH-W1',  label: '硝酸铵原料' },
        // Workshop internal flows
        { from: 'R110101A', to: 'R110102A', color: '#f43f5e', pipeId: 'L-ETH-W1' },
        { from: 'R110102A', to: 'D110101',  color: '#fb7185', pipeId: 'L-ETH-W1' },
        { from: 'R120101A', to: 'R120105A', color: '#ef4444', pipeId: 'L-CLSO-W2' },
        { from: 'R120105A', to: 'R120107A', color: '#f97316', pipeId: 'L-ALK-W2' },
        { from: 'R13010101',to: 'R13010301',color: '#f59e0b', pipeId: 'L-HCL-W3' },
        { from: 'R14010101',to: 'C140201A', color: '#eab308', pipeId: 'L-W3-W4' },
        { from: 'R150101A', to: 'R150105A', color: '#38bdf8', pipeId: 'L-MEOH-W5' },
        { from: 'R150105A', to: 'R150406',  color: '#0ea5e9', pipeId: 'L-W2-W5' },
        // Inter-workshop linkages
        { from: 'D110101',  to: 'R150101A', color: '#f43f5e', pipeId: 'L-W1-W5',   label: '硝酸胍→五车间' },
        { from: 'R120107A', to: 'R13010401',color: '#f59e0b', pipeId: 'L-W2-W3',   label: '副产稀硫酸→三车间' },
        { from: 'R13010301',to: 'R14010101',color: '#eab308', pipeId: 'L-W3-W4',   label: '副产丙酸→四车间' },
        { from: 'R120107A', to: 'R150406',  color: '#38bdf8', pipeId: 'L-W2-W5',   label: '工业磺胺→五车间' },
        // Utilities -> Workshops
        { from: 'V310101',  to: 'R120101A', color: '#22d3ee', pipeId: 'L-UTL-W2',  label: '冷冻盐水' },
        { from: 'V310103',  to: 'R13010301',color: '#67e8f9', pipeId: 'L-UTL-W3',  label: '仪表风0.72MPa' },
        // Workshops -> WWTP -> Emergency Pool / DW001
        { from: 'R120107A', to: 'F410101A', color: '#10b981', pipeId: 'L-WW-W1',   label: '高浓工艺废水' },
        { from: 'C140201A', to: 'R410101A/B',color:'#14b8a6', pipeId: 'L-WW-W3',   label: '综合生化进水' },
        { from: 'F410101A', to: 'R410101A/B',color:'#10b981', pipeId: 'L-WW-W1' },
        { from: 'R410101A/B',to:'H410101A', color: '#14b8a6', pipeId: 'L-WW-W3' },
        { from: 'R410101A/B',to:'POOL-39',  color: '#2dd4bf', pipeId: 'L-WW-EMG',  label: 'DW001/应急切流' },
      ];

      this.bindEvents();
      this.resize();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cw = Math.max(100, Math.floor(rect.width));
      this.ch = Math.max(100, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.cw * dpr);
      this.canvas.height = Math.floor(this.ch * dpr);
      this.dpr = dpr;
    }

    screenToLogical(sx, sy) {
      const topSafe = 74, botSafe = 44;
      const availH = Math.max(120, this.ch - topSafe - botSafe);
      const scale = Math.min(this.cw / this.W, availH / this.H) * 0.96;
      const ox = (this.cw - this.W * scale) / 2, oy = topSafe + (availH - this.H * scale) / 2;
      return { x: (sx - ox) / scale, y: (sy - oy) / scale };
    }

    pickNode(lx, ly) {
      for (const n of this.nodes) {
        if (Math.abs(lx - n.x) <= n.w/2 + 5 && Math.abs(ly - n.y) <= n.h/2 + 5) return n.id;
      }
      return null;
    }

    bindEvents() {
      this.canvas.addEventListener('mousemove', e => {
        const rect = this.canvas.getBoundingClientRect();
        const pt = this.screenToLogical(e.clientX - rect.left, e.clientY - rect.top);
        this.hoveredId = this.pickNode(pt.x, pt.y);
        this.canvas.style.cursor = this.hoveredId ? 'pointer' : 'default';
      });
      this.canvas.addEventListener('click', e => {
        const rect = this.canvas.getBoundingClientRect();
        const pt = this.screenToLogical(e.clientX - rect.left, e.clientY - rect.top);
        const hit = this.pickNode(pt.x, pt.y);
        if (hit) { this.selectedId = hit; if (this.onSelect) this.onSelect(hit); }
      });
    }

    render(timeSec) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = '#09101d'; ctx.fillRect(0, 0, this.cw, this.ch);

      const topSafe = 74, botSafe = 44;
      const availH = Math.max(120, this.ch - topSafe - botSafe);
      const scale = Math.min(this.cw / this.W, availH / this.H) * 0.96;
      const ox = (this.cw - this.W * scale) / 2, oy = topSafe + (availH - this.H * scale) / 2;
      ctx.translate(ox, oy); ctx.scale(scale, scale);

      // Zone containers
      const zones = [
        { x: 18,   y: 16,  w: 1090, h: 112, t: '① 26-储罐区 (三级重大危险源 R=29.60 · 19大罐) & 22-仓库二 (四级重大源 R=6.60)', c: '#0ea5e9' },
        { x: 18,   y: 146, w: 540,  h: 170, t: '② 11-车间一 · 硝酸胍/盐酸胍 (红色硝化高危 · SIL1联锁)', c: '#f43f5e' },
        { x: 572,  y: 146, w: 536,  h: 170, t: '③ 12-车间二 · 工业磺胺 (红色氯磺酸磺化/液氨胺化 · SIL1)', c: '#ef4444' },
        { x: 18,   y: 336, w: 546,  h: 165, t: '④ 13-车间三 · 盐酸羟胺/硫酸钠 (32水解+18浓缩 · SIL1)', c: '#f59e0b' },
        { x: 576,  y: 336, w: 344,  h: 165, t: '⑤ 14-车间四 · 丙酸钙/II效蒸发', c: '#eab308' },
        { x: 18,   y: 518, w: 565,  h: 280, t: '⑥ 15-车间五 · 磺胺脒(SG) / 磺胺嘧啶钠(SD-Na) 精制产线', c: '#38bdf8' },
        { x: 598,  y: 574, w: 510,  h: 224, t: '⑦ 31/32-公用工程 (冷冻/空压/柴发/冷却塔) & 44-消防控制室', c: '#22d3ee' },
        { x: 1152, y: 16,  w: 350,  h: 782, t: '⑧ 环保污水处理站 · 事故应急池 / DW001 & 41-检测楼', c: '#10b981' },
      ];
      for (const z of zones) {
        ctx.fillStyle = 'rgba(15,23,42,0.58)'; ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.strokeStyle = z.c + '66'; ctx.lineWidth = 1.5; ctx.strokeRect(z.x, z.y, z.w, z.h);
        ctx.fillStyle = z.c; ctx.font = '700 11.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(z.t, z.x + 10, z.y + 18);
      }

      // Vertical Pipe Rack Banner
      ctx.fillStyle = 'rgba(14,116,144,0.22)'; ctx.fillRect(1114, 16, 32, 782);
      ctx.strokeStyle = '#22d3ee66'; ctx.setLineDash([6,4]); ctx.strokeRect(1114, 16, 32, 782); ctx.setLineDash([]);
      ctx.save(); ctx.translate(1130, 405); ctx.rotate(-Math.PI/2);
      ctx.fillStyle = '#22d3ee'; ctx.font = '700 11px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('全 厂 架 空 主 干 管 廊（PR-1 ~ PR-5 · 液氨 · 氯磺酸 · 酸碱溶剂 · 冷冻盐水 · 仪表风 · 废水）', 0, 4);
      ctx.restore();

      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 6);

      // Edges
      for (const e of this.edges) {
        const a = this.nodeMap[e.from], b = this.nodeMap[e.to];
        if (!a || !b) continue;
        const pst = this.sim.pipeState[e.pipeId] || { active: true, speed: 1 };
        const active = pst.active && !this.sim.esdTripped;
        ctx.save();
        ctx.beginPath(); ctx.moveTo(a.x, a.y);
        const mx = (a.x + b.x) / 2;
        ctx.lineTo(mx, a.y); ctx.lineTo(mx, b.y); ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = active ? e.color + '44' : 'rgba(100,116,139,0.25)'; ctx.lineWidth = 4.5; ctx.stroke();
        ctx.strokeStyle = active ? e.color : '#475569'; ctx.lineWidth = 2.2;
        if (active) { ctx.setLineDash([9, 6]); ctx.lineDashOffset = -(timeSec * 34 * pst.speed); }
        ctx.stroke(); ctx.restore();
        if (e.label) {
          ctx.fillStyle = active ? '#e2e8f0' : '#64748b';
          ctx.font = '600 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(e.label, mx, (a.y + b.y) / 2 - 4);
        }
      }

      // Nodes
      for (const n of this.nodes) {
        const st = this.sim.eqState[n.id] || { status: 'run' };
        const isSel = n.id === this.selectedId, isHov = n.id === this.hoveredId;
        const isAl = st.status === 'alarm', isWn = st.status === 'warn', isSt = st.status === 'stopped';
        const fill = isAl ? `rgba(220,38,38,${0.48 + 0.35*pulse})` : isWn ? 'rgba(217,119,6,0.45)' : isSt ? 'rgba(51,65,85,0.85)'
                   : n.type === 'hazard' ? 'rgba(127,29,29,0.52)' : n.type === 'wwtp' ? 'rgba(6,78,59,0.52)' : 'rgba(18,28,46,0.94)';
        const stroke = isSel ? '#22d3ee' : isAl ? '#f87171' : isWn ? '#fbbf24' : isHov ? '#fff'
                     : (n.type === 'reactor' ? '#fb7185' : n.type === 'wwtp' ? '#10b981' : n.type === 'cabinet' ? '#c084fc' : '#38bdf8');
        ctx.save();
        ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = isSel ? 2.8 : 1.5;
        const rx = n.x - n.w/2, ry = n.y - n.h/2;
        ctx.beginPath(); ctx.roundRect(rx, ry, n.w, n.h, 8); ctx.fill(); ctx.stroke();

        const lines = n.label.split('\n');
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        lines.forEach((ln, i) => {
          ctx.font = i === 0 ? '700 10px "Segoe UI", sans-serif' : '9px "Microsoft YaHei", sans-serif';
          ctx.fillStyle = i === 0 ? '#f8fafc' : '#cbd5e1';
          ctx.fillText(ln, n.x, n.y - (lines.length-1)*6.5 + i*13);
        });

        const drawPill = (key, yp, dc) => {
          const d = this.sim.dcs[key]; if (!d) return;
          const dec = d.unit === 'MPa' ? 2 : (d.unit === 'kg' || d.unit === 'mg/L' || d.unit === 'm³/d' ? 0 : 1);
          const col = d.state === 'alarm' ? '#ef4444' : d.state === 'warn' ? '#f59e0b' : dc;
          ctx.fillStyle = '#09101d'; ctx.fillRect(n.x - 42, yp, 84, 14);
          ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(n.x - 42, yp, 84, 14);
          ctx.fillStyle = col; ctx.font = '700 9px "Consolas", monospace';
          ctx.fillText(`${d.val.toFixed(dec)}${d.unit}`, n.x, yp + 7.5);
        };
        if (n.dcs) drawPill(n.dcs, ry - 16, '#10b981');
        if (n.dcs2) drawPill(n.dcs2, ry + n.h + 2, '#38bdf8');
        ctx.restore();
      }
      ctx.restore();
    }
  }
  window.PlantPIDView = PlantPIDView;
})();
