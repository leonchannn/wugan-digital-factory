// 湖南吴赣药业有限公司 · 全厂总平面图与车间 1F~4F 分层平面交互视图 V1.0
(function () {
  class PlantMapView {
    constructor(canvas, data, sim, onSelect) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.data = data;
      this.sim = sim;
      this.onSelect = onSelect;
      this.mode = 'plant'; // plant | tank | ws1..ws5 | wwtp
      this.floor = 1;
      this.showGDS = true;
      this.selectedId = null;
      this.hoveredId = null;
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

    getBounds() {
      if (this.mode === 'tank') return { xMin: 8,   xMax: 76,  zMin: 242, zMax: 308 };
      if (this.mode === 'wwtp') return { xMin: 84,  xMax: 222, zMin: 235, zMax: 308 };
      if (this.data.workshops[this.mode]) {
        const w = this.data.workshops[this.mode];
        return { xMin: w.x0 - 4, xMax: w.x0 + w.length + 4, zMin: w.z0 - 7, zMax: w.z0 + w.width + 7 };
      }
      return { xMin: -12, xMax: 252, zMin: -10, zMax: 332 };
    }

    getTransform() {
      const b = this.getBounds();
      const padX = 36, topSafe = 132, botSafe = 54;
      const wM = b.xMax - b.xMin, hM = b.zMax - b.zMin;
      const availH = Math.max(120, this.ch - topSafe - botSafe);
      const scale = Math.min((this.cw - padX * 2) / wM, availH / hM);
      const ox = (this.cw - wM * scale) / 2 - b.xMin * scale;
      const oy = topSafe + (availH - hM * scale) / 2 + b.zMax * scale;
      return { scale, ox, oy, b };
    }

    toScreen(x, z, tf) { return { x: tf.ox + x * tf.scale, y: tf.oy - z * tf.scale }; }

    visibleEquipment() {
      return this.data.equipment.filter(eq => {
        if (this.mode !== 'plant' && eq.area !== this.mode) return false;
        if (this.data.workshops[this.mode]) return eq.floor === this.floor;
        return true;
      });
    }

    pickAt(mx, my, pad = 0) {
      const tf = this.getTransform();
      let best = null, bestD = 9999;
      for (const eq of this.visibleEquipment()) {
        const p = this.toScreen(eq.x, eq.z, tf);
        const r = (eq.kind === 'warehouse' || eq.kind === 'aux_bldg' || eq.kind === 'pool')
          ? Math.max(18, Math.min(eq.sx, eq.sz) * tf.scale * 0.45)
          : Math.max(6, eq.sx * tf.scale + 4);
        const d = Math.hypot(mx - p.x, my - p.y);
        if (d <= r + pad && d < bestD) { bestD = d; best = eq.id; }
      }
      return best;
    }

    bindEvents() {
      this.canvas.addEventListener('mousemove', e => {
        const rect = this.canvas.getBoundingClientRect();
        this.hoveredId = this.pickAt(e.clientX - rect.left, e.clientY - rect.top);
        this.canvas.style.cursor = this.hoveredId ? 'pointer' : 'default';
      });
      this.canvas.addEventListener('click', e => {
        const rect = this.canvas.getBoundingClientRect();
        const hit = this.pickAt(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) { this.selectedId = hit; if (this.onSelect) this.onSelect(hit); }
      });
    }

    render(timeSec) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = '#09101d'; ctx.fillRect(0, 0, this.cw, this.ch);

      const tf = this.getTransform();
      const s = tf.scale;
      const ZN = this.data.zones;
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 6);

      const drawBox = (x1, x2, z1, z2, fill, stroke, label, lblCol) => {
        const tl = this.toScreen(x1, z2, tf);
        ctx.fillStyle = fill; ctx.fillRect(tl.x, tl.y, (x2-x1)*s, (z2-z1)*s);
        ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.strokeRect(tl.x, tl.y, (x2-x1)*s, (z2-z1)*s);
        if (label) {
          ctx.fillStyle = lblCol || stroke; ctx.font = '700 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(label, tl.x + 4, tl.y + 12);
        }
      };

      const title = this.mode === 'plant'
        ? '湖南吴赣药业有限公司全厂总平面与红橙黄蓝四色风险图（北临华城路 · 东临连心路 · 南临白杨路）'
        : (this.data.workshops[this.mode]
            ? `${this.data.workshops[this.mode].name} — ${this.floor}F 设备与 GDS 位点平面图`
            : (this.mode === 'tank' ? '26-罐区平面图（三级重大危险源 R=29.60 · 19大罐 + 泵廊 + 8座鹤管）' : '环保污水处理站与 39-事故应急池 / DW001 平面图'));
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 12.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(title, 20, 124);

      // Roads & Trapezoidal Fence (Exact angled 连心路 matching full-site aerial photos!)
      if (!this.data.workshops[this.mode]) {
        for (const rd of ZN.roads) {
          if (rd.name.includes('连 心 路') || rd.name.includes('东侧环道')) continue;
          const tl = this.toScreen(rd.x1, rd.z2, tf);
          const w = (rd.x2 - rd.x1) * s, h = (rd.z2 - rd.z1) * s;
          ctx.fillStyle = rd.type === 'municipal' ? 'rgba(51,65,85,0.52)' : 'rgba(30,41,59,0.68)';
          ctx.fillRect(tl.x, tl.y, w, h);
          if (rd.type === 'municipal') {
            ctx.fillStyle = '#fde047'; ctx.font = '700 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(rd.name, tl.x + w/2, tl.y + h/2 + 3);
          }
        }
        // Angled 连心路 polygon (wider South x=240..254, narrower North x=196..210!)
        const pSE = this.toScreen(242, -6, tf), pSE2 = this.toScreen(256, -6, tf);
        const pNE = this.toScreen(196, 329, tf), pNE2 = this.toScreen(210, 329, tf);
        ctx.fillStyle = 'rgba(51,65,85,0.56)';
        ctx.beginPath(); ctx.moveTo(pSE.x, pSE.y); ctx.lineTo(pSE2.x, pSE2.y); ctx.lineTo(pNE2.x, pNE2.y); ctx.lineTo(pNE.x, pNE.y); ctx.closePath(); ctx.fill();
        ctx.save();
        const midE = this.toScreen(226, 160, tf);
        ctx.translate(midE.x, midE.y); ctx.rotate(Math.atan2(pSE.y - pNE.y, pSE.x - pNE.x));
        ctx.fillStyle = '#fde047'; ctx.font = '700 9.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('连 心 路 (东侧斜向市政主干道)', 0, 3);
        ctx.restore();

        // Trapezoidal Campus Boundary Fence
        const f = ZN.fence;
        const fSW = this.toScreen(f.x1, f.z1, tf), fNW = this.toScreen(f.x1, f.z2, tf);
        const fNE = this.toScreen(196, f.z2, tf), fSE = this.toScreen(240, f.z1, tf);
        ctx.strokeStyle = '#ef4444aa'; ctx.lineWidth = 1.6; ctx.setLineDash([8, 4]);
        ctx.beginPath(); ctx.moveTo(fSW.x, fSW.y); ctx.lineTo(fNW.x, fNW.y); ctx.lineTo(fNE.x, fNE.y); ctx.lineTo(fSE.x, fSE.y); ctx.closePath(); ctx.stroke();
        ctx.setLineDash([]);
        for (const gt of ZN.gates) {
          const p = this.toScreen(gt.x, gt.z, tf);
          ctx.fillStyle = '#0284c7'; ctx.fillRect(p.x - 18, p.y - 7, 36, 14);
          ctx.fillStyle = '#fff'; ctx.font = '700 8.5px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(gt.name.slice(0, 3), p.x, p.y + 3);
        }
      }

      // Zones
      if (this.mode === 'plant') {
        for (const cb of ZN.contextBuildings) drawBox(cb.x1, cb.x2, cb.z1, cb.z2, 'rgba(71,55,45,0.28)', '#64748b', cb.name, '#94a3b8');
        for (const wh of ZN.warehouses) {
          const col = wh.cls.includes('重大') ? '#ef4444' : (wh.cls.includes('甲') ? '#f59e0b' : '#38bdf8');
          const bg = wh.cls.includes('重大') ? 'rgba(185,28,28,0.34)' : 'rgba(30,58,95,0.42)';
          drawBox(wh.x1, wh.x2, wh.z1, wh.z2, bg, col, wh.name, col);
        }
        const lb = ZN.labBuilding;
        drawBox(lb.x1, lb.x2, lb.z1, lb.z2, 'rgba(202,138,4,0.26)', '#facc15', '41-检测办公楼 (5F)', '#fde047');
        for (const u of ZN.utilityBlocks) drawBox(u.x1, u.x2, u.z1, u.z2, 'rgba(14,116,144,0.34)', '#22d3ee', u.name, '#67e8f9');
      }
      if (this.mode === 'plant' || this.mode === 'tank') {
        for (const dk of ZN.tankDikes) drawBox(dk.x1, dk.x2, dk.z1, dk.z2, 'rgba(180,83,9,0.26)', dk.color, dk.name, dk.color);
        const pb = ZN.tankPumpBay;
        drawBox(pb.x1, pb.x2, pb.z1, pb.z2, 'rgba(14,116,144,0.22)', '#38bdf8', pb.name, '#7dd3fc');
      }
      if (this.mode === 'plant' || this.mode === 'wwtp') {
        for (const b of ZN.wwtpBlocks) {
          const bg = b.type === 'emerg' ? 'rgba(2,132,199,0.36)' : 'rgba(6,95,70,0.34)';
          const st = b.type === 'emerg' ? '#38bdf8' : '#10b981';
          drawBox(b.x1, b.x2, b.z1, b.z2, bg, st, b.name, st);
        }
      }
      for (const [wsId, ws] of Object.entries(this.data.workshops)) {
        if (this.mode !== 'plant' && this.mode !== wsId) continue;
        const isRed = wsId === 'ws1' || wsId === 'ws2';
        const fill = isRed ? 'rgba(153,27,27,0.35)' : 'rgba(113,63,18,0.30)';
        if (wsId === 'ws5') {
          // Exact West-Opening C-Shaped 501/502/503 footprint!
          drawBox(ws.x0, ws.x0 + 54, ws.z0, ws.z0 + 14.2, fill, ws.color, '501 南翼', ws.color);
          drawBox(ws.x0 + 38, ws.x0 + 54, ws.z0 + 14.0, ws.z0 + 27.2, fill, ws.color, '502', ws.color);
          drawBox(ws.x0 + 8, ws.x0 + 54, ws.z0 + 27.0, ws.z0 + 40.5, fill, ws.color, '15-五车间 (501/502/503 C形)', ws.color);
        } else {
          const x0 = wsId === 'ws1' ? ws.x0 - 4 : ws.x0;
          const x1 = wsId === 'ws1' ? ws.x0 + ws.length - 6 : ws.x0 + ws.length;
          drawBox(x0, x1, ws.z0, ws.z0 + ws.width, fill, ws.color, ws.name, ws.color);
        }
      }

      // Pipe Racks
      ctx.save();
      ctx.strokeStyle = '#22d3ee88'; ctx.lineWidth = Math.max(2, 1.8 * s);
      ctx.setLineDash([7, 4]); ctx.lineDashOffset = -(timeSec * 20);
      for (const r of ZN.pipeRacks) {
        const p1 = this.toScreen(r.x1, r.z1, tf), p2 = this.toScreen(r.x2, r.z2, tf);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      ctx.restore();

      // Exhaust & DW001 Markers
      for (const st of ZN.exhaustStacks) {
        if (this.mode !== 'plant' && this.mode !== st.area) continue;
        const p = this.toScreen(st.x, st.z, tf);
        ctx.fillStyle = st.id === 'DW001' ? '#10b981' : '#ef4444';
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef2f2'; ctx.font = '700 8.5px "Consolas", monospace'; ctx.textAlign = 'left';
        ctx.fillText(st.id, p.x + 6, p.y + 3);
      }

      // 95 GDS Detectors
      if (this.showGDS) {
        for (const g of this.data.gds) {
          if (this.mode !== 'plant' && g.area !== this.mode) continue;
          if (this.data.workshops[this.mode] && g.floor !== this.floor) continue;
          const gst = this.sim.gds[g.id];
          const p = this.toScreen(g.x, g.z, tf);
          if (gst.state === 'alarm') {
            ctx.beginPath(); ctx.arc(p.x, p.y, 12 + 5 * pulse, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(239,68,68,${0.25 + 0.2*pulse})`; ctx.fill();
            ctx.strokeStyle = '#f87171'; ctx.lineWidth = 1.5; ctx.stroke();
          }
          ctx.fillStyle = gst.state === 'alarm' ? '#ef4444' : (g.type === 'toxic' ? '#d946ef' : '#22c55e');
          ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
        }
      }

      // Equipment icons
      for (const eq of this.visibleEquipment()) {
        if (eq.kind === 'warehouse' || eq.kind === 'aux_bldg' || eq.kind === 'pool') continue;
        const p = this.toScreen(eq.x, eq.z, tf);
        const st = this.sim.eqState[eq.id] || { status: 'run' };
        const unitCol = this.data.units[eq.unit]?.color || '#94a3b8';
        const isSel = eq.id === this.selectedId, isHov = eq.id === this.hoveredId;
        const col = st.status === 'alarm' ? '#ef4444' : st.status === 'warn' ? '#f59e0b' : isSel ? '#22d3ee' : unitCol;
        ctx.fillStyle = col + (st.status === 'stopped' ? '44' : 'cc');
        ctx.strokeStyle = isSel || isHov ? '#fff' : col; ctx.lineWidth = isSel ? 2.2 : 1;
        const r = Math.max(2.6, Math.min(14, eq.sx * s));
        if (eq.kind === 'htank') {
          const rw = Math.max(8, eq.sz * s), rh = Math.max(4, eq.sx * 2 * s);
          ctx.beginPath(); ctx.roundRect(p.x - rw/2, p.y - rh/2, rw, rh, rh/2); ctx.fill(); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        if (isSel || isHov || st.status === 'alarm' || (this.mode !== 'plant' && (eq.kind === 'reactor' || eq.kind === 'tank' || eq.kind === 'htank'))) {
          ctx.fillStyle = isSel ? '#22d3ee' : '#e2e8f0';
          ctx.font = '600 8px "Consolas", monospace'; ctx.textAlign = 'center';
          ctx.fillText(eq.id, p.x, p.y - r - 3);
        }
      }
      ctx.restore();
    }
  }
  window.PlantMapView = PlantMapView;
})();
