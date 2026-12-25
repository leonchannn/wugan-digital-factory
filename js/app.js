// 湖南吴赣药业有限公司 · 全厂双风格数字孪生与建筑炸开平台主控制器 V4.0
(function () {
  const DATA = window.PLANT_DATA;
  const sim = new window.PlantSimEngine(DATA);

  let currentView = '3d';
  let selectedId = 'R110101A';
  let dcsAreaFilter = 'all';

  function syncExplodeUI(target, goal, mode) {
    const sel = document.getElementById('explodeBldgSel');
    const slider = document.getElementById('explodeSlider');
    const pctEl = document.getElementById('explodePct');
    const chk = document.getElementById('chkExplode');
    const pct = Math.round((goal || 0) * 100);
    if (sel) sel.value = target || '';
    if (slider) slider.value = pct;
    if (pctEl) pctEl.textContent = pct + '%';
    if (chk) chk.checked = (target === 'all' && pct > 5);
    document.querySelectorAll('[data-expmode]').forEach(b => {
      b.classList.toggle('active', b.dataset.expmode === (mode || 'vertical'));
    });
  }

  const engine3d = new window.PlantEngine3D(
    document.getElementById('canvas3d'),
    document.getElementById('canvasHud'),
    DATA, sim, (id) => selectEquipment(id, false), syncExplodeUI
  );
  const pidView = new window.PlantPIDView(
    document.getElementById('canvasPid'),
    DATA, sim, (id) => selectEquipment(id, true)
  );
  const mapView = new window.PlantMapView(
    document.getElementById('canvasFloor'),
    DATA, sim, (id) => selectEquipment(id, true)
  );

  window.openLightbox = function (src) {
    document.getElementById('imgLightboxSrc').src = src;
    document.getElementById('imgLightbox').classList.add('open');
  };

  // Mobile drawer toggles
  const sidebarPanel = document.getElementById('sidebarPanel');
  const inspectorPanel = document.getElementById('inspectorPanel');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const btnDrawerLeft = document.getElementById('btnDrawerLeft');
  const btnDrawerRight = document.getElementById('btnDrawerRight');

  function closeDrawers() {
    sidebarPanel.classList.remove('drawer-open');
    inspectorPanel.classList.remove('drawer-open');
    btnDrawerLeft.classList.remove('active');
    btnDrawerRight.classList.remove('active');
    drawerBackdrop.classList.remove('open');
  }
  btnDrawerLeft.onclick = () => {
    const o = !sidebarPanel.classList.contains('drawer-open');
    sidebarPanel.classList.toggle('drawer-open', o);
    btnDrawerLeft.classList.toggle('active', o);
    if (window.innerWidth <= 1180) {
      inspectorPanel.classList.remove('drawer-open'); btnDrawerRight.classList.remove('active');
      drawerBackdrop.classList.toggle('open', o);
    }
  };
  btnDrawerRight.onclick = () => {
    const o = !inspectorPanel.classList.contains('drawer-open');
    inspectorPanel.classList.toggle('drawer-open', o);
    btnDrawerRight.classList.toggle('active', o);
    if (window.innerWidth <= 1180) {
      sidebarPanel.classList.remove('drawer-open'); btnDrawerLeft.classList.remove('active');
      drawerBackdrop.classList.toggle('open', o);
    }
  };
  drawerBackdrop.onclick = closeDrawers;
  document.querySelectorAll('[data-close-drawer]').forEach(b => { b.onclick = closeDrawers; });

  const btnToggleTb = document.getElementById('btnToggleToolbar');
  const toolbar3d = document.getElementById('toolbar3d');
  if (btnToggleTb && toolbar3d) {
    btnToggleTb.onclick = () => {
      const hidden = toolbar3d.classList.toggle('collapsed');
      btnToggleTb.textContent = hidden ? '⚙ 工具' : '👁 栏';
    };
  }

  const AREA_SHORT = { ws1:'一', ws2:'二', ws3:'三', ws4:'四', ws5:'五', tank:'罐', utility:'公', wwtp:'环', warehouse:'仓', lab:'检' };

  const unitSel = document.getElementById('unitFilter');
  for (const [k, m] of Object.entries(DATA.units)) {
    const cnt = DATA.equipment.filter(e => e.unit === k).length;
    const opt = document.createElement('option');
    opt.value = k; opt.textContent = `${m.name} (${cnt})`;
    unitSel.appendChild(opt);
  }

  function selectEquipment(eqId, fly3d = false) {
    selectedId = eqId;
    engine3d.selectedId = eqId;
    pidView.selectedId = eqId;
    mapView.selectedId = eqId;
    if (fly3d) engine3d.focusEquipment(eqId);
    renderEquipmentDetail();
    renderEquipmentList();
  }

  const eqSearch = document.getElementById('eqSearch');
  const eqAreaSel = document.getElementById('eqAreaFilter');
  const specialOnlyChk = document.getElementById('specialOnly');

  function renderEquipmentList() {
    const q = (eqSearch.value || '').trim().toLowerCase();
    const af = eqAreaSel.value;
    const u = unitSel.value;
    const spOnly = specialOnlyChk.checked;
    const listEl = document.getElementById('eqList');

    const filtered = DATA.equipment.filter(e => {
      if (af !== 'all' && e.area !== af) return false;
      if (u !== 'all' && e.unit !== u) return false;
      if (spOnly && !e.special) return false;
      if (q && !(e.id.toLowerCase().includes(q) || e.name.toLowerCase().includes(q) || e.remark.toLowerCase().includes(q) || e.location.toLowerCase().includes(q))) return false;
      return true;
    });

    document.getElementById('eqCountBadge').textContent = `${filtered.length}/${DATA.equipment.length}`;
    const frag = document.createDocumentFragment();
    // Show up to 260 items in DOM for instant search scrolling
    const slice = filtered.slice(0, 260);
    for (const eq of slice) {
      const st = sim.eqState[eq.id] || { status: 'run' };
      const div = document.createElement('div');
      div.className = 'eq-item' + (eq.id === selectedId ? ' selected' : '');
      const spTag = eq.special ? `<span style="color:#fbbf24;font-size:8.5px;margin-left:3px">[特设]</span>` : '';
      div.innerHTML = `
        <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          <span class="area-chip ${eq.area}">${AREA_SHORT[eq.area] || '设'}</span>
          <span class="tag">${eq.id}</span>
          <span class="nm">${eq.shortName}</span>${spTag}
        </div>
        <span class="dot ${st.status}"></span>`;
      div.onclick = () => selectEquipment(eq.id, true);
      frag.appendChild(div);
    }
    if (filtered.length > 260) {
      const more = document.createElement('div');
      more.style.cssText = 'text-align:center;color:#64748b;font-size:10px;padding:4px;';
      more.textContent = `已显示前 260 / ${filtered.length} 项，请按区域或关键词精确筛选`;
      frag.appendChild(more);
    }
    listEl.innerHTML = '';
    listEl.appendChild(frag);
  }

  function renderEquipmentDetail() {
    const eq = DATA.equipment.find(e => e.id === selectedId);
    const box = document.getElementById('eqDetail');
    if (!eq) return;
    const st = sim.eqState[eq.id] || { status: 'run', liveT: eq.baseT || 25 };
    const statusMap = { run: '运行中', standby: '备用', stopped: '已停机', warn: '联动预警', alarm: '报警/联锁' };
    const statusColor = { run: '#10b981', standby: '#94a3b8', stopped: '#64748b', warn: '#f59e0b', alarm: '#ef4444' }[st.status];

    const specialHtml = eq.special
      ? `<div class="special-banner"><strong>特种设备（${eq.special.category}）</strong> ｜ 出厂号：${eq.special.mfgNo} ｜ 检定周期：${eq.special.nextInspect}</div>`
      : '';

    const eqBldg = engine3d.getEqBldgId(eq);
    const explodeBtnHtml = eqBldg
      ? `<button class="btn btn-sm btn-amber" id="btnExplodeEqBldg">💥 炸开所在建筑</button>`
      : '';

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:5px;">
        <div>
          <span class="area-chip ${eq.area}" style="font-size:10px;padding:1px 5px;">${eq.areaName}</span>
          <span style="font-size:13.5px;font-weight:800;font-family:Consolas,monospace;color:var(--accent)">${eq.id}</span>
          <span style="font-size:11.5px;font-weight:700;margin-left:4px;color:var(--text)">${eq.name}</span>
        </div>
        <span style="font-size:9.5px;padding:2px 6px;border-radius:5px;font-weight:700;background:${statusColor}22;color:${statusColor};border:1px solid ${statusColor}">${statusMap[st.status]}</span>
      </div>
      <div style="font-size:10px;color:var(--muted);margin-top:3px;">${eq.unitName} · ${eq.location}（${eq.posSource}）</div>
      <div class="btn-row" style="margin-top:6px;">
        <button class="btn btn-sm" id="btnFocusEq">🎯 3D聚焦定位</button>
        ${explodeBtnHtml}
        <button class="btn btn-sm ${st.status === 'stopped' ? 'btn-ok' : 'btn-danger'}" id="btnToggleEq">${st.status === 'stopped' || st.status === 'standby' ? '▶ 启动' : '⏹ 停机'}</button>
        <button class="btn btn-sm" id="btnShowMap">🗺 平面定位</button>
      </div>
      ${specialHtml}
      <div class="spec-grid">
        <div class="spec-cell"><div class="sl">规格型号</div><div class="sv">${eq.spec}</div></div>
        <div class="spec-cell"><div class="sl">材质 / 厂家</div><div class="sv">${eq.material} / ${eq.vendor}</div></div>
        <div class="spec-cell"><div class="sl">工作温度 / 压力</div><div class="sv">${eq.workT} ℃ ｜ ${eq.workP}</div></div>
        <div class="spec-cell"><div class="sl">模拟实时状态</div><div class="sv" style="color:var(--accent)">${st.liveT.toFixed(1)} ℃${st.level !== null ? ` ｜ 液位 ${st.level.toFixed(0)}%` : ''}</div></div>
        <div class="spec-cell full"><div class="sl">台账与安全备注</div><div class="sv" style="font-weight:400;color:var(--muted)">${eq.remark}</div></div>
      </div>`;

    document.getElementById('btnFocusEq').onclick = () => { if (currentView !== '3d' && currentView !== 'split') switchView('3d'); engine3d.focusEquipment(eq.id); };
    const btnExpBldg = document.getElementById('btnExplodeEqBldg');
    if (btnExpBldg && eqBldg) {
      btnExpBldg.onclick = () => {
        if (currentView !== '3d' && currentView !== 'split') switchView('3d');
        engine3d.setExplodeBuilding(eqBldg, 1.0, null, true);
      };
    }
    document.getElementById('btnToggleEq').onclick = () => { sim.toggleEquipment(eq.id); renderEquipmentDetail(); renderEquipmentList(); };
    document.getElementById('btnShowMap').onclick = () => {
      mapView.mode = ['tank','ws1','ws2','ws3','ws4','ws5','wwtp'].includes(eq.area) ? eq.area : 'plant';
      mapView.floor = eq.floor || 1;
      syncMapButtons(); switchView('floorplan');
    };
  }

  function switchView(v) {
    currentView = v;
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    const p3d = document.getElementById('pane3d'), ppid = document.getElementById('panePid'), pfl = document.getElementById('paneFloor'), paer = document.getElementById('paneAerial');
    [p3d, ppid, pfl, paer].forEach(el => el.classList.add('hidden'));
    p3d.classList.remove('split-left');
    if (v === '3d') p3d.classList.remove('hidden');
    else if (v === 'split') { p3d.classList.remove('hidden'); p3d.classList.add('split-left'); ppid.classList.remove('hidden'); }
    else if (v === 'pid') ppid.classList.remove('hidden');
    else if (v === 'floorplan') pfl.classList.remove('hidden');
    else if (v === 'aerial') paer.classList.remove('hidden');
    requestAnimationFrame(() => { engine3d.resize(); pidView.resize(); mapView.resize(); });
  }
  document.querySelectorAll('.nav-tab').forEach(b => { b.onclick = () => switchView(b.dataset.view); });

  const btnPlay = document.getElementById('btnPlayPause');
  btnPlay.onclick = () => { sim.running = !sim.running; btnPlay.textContent = sim.running ? '⏸ 暂停' : '▶ 继续'; btnPlay.classList.toggle('active', sim.running); };
  document.querySelectorAll('[data-speed]').forEach(b => { b.onclick = () => { sim.speed = Number(b.dataset.speed); document.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('active', x === b)); }; });
  document.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => { sim.setMode(b.dataset.mode); document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('active', x === b)); }; });
  const loadSlider = document.getElementById('loadSlider');
  loadSlider.oninput = () => { sim.loadPct = Number(loadSlider.value); document.getElementById('loadVal').textContent = sim.loadPct + '%'; };

  // 10 WuGan Emergency Drills
  document.querySelectorAll('[data-fault]').forEach(b => {
    b.onclick = () => {
      const f = b.dataset.fault;
      sim.injectFault(f);
      document.querySelectorAll('[data-fault]').forEach(x => x.classList.toggle('active', x === b));
      const camMap = {
        nh3_leak:         ['tank', 'V260101A'],
        clso_leak:        ['tank', 'V260113A'],
        wh22_alarm:       ['warehouse', 'WH-22'],
        wwtp_cod:         ['wwtp', 'POOL-39'],
        air_power_loss:   ['utility', 'V310103'],
        ws1_nitration_hi: ['ws1', 'R110101A'],
        ws2_sulf_hi:      ['ws2', 'R120101A'],
        ws2_nh3_gds:      ['ws2', 'R120105A'],
        ws3_conc_hi:      ['ws3', 'R13010301'],
        esd_trip:         ['plant', 'FCR-44'],
      };
      if (camMap[f]) {
        engine3d.setPreset(camMap[f][0]);
        selectEquipment(camMap[f][1], false);
      }
    };
  });
  document.getElementById('btnResetFault').onclick = () => {
    sim.resetFaults();
    document.querySelectorAll('[data-fault]').forEach(x => x.classList.remove('active'));
    renderEquipmentDetail();
  };

  function applyRenderMode(mode) {
    engine3d.renderMode = mode;
    document.body.classList.toggle('theme-light', mode === 'sim3d');
    document.querySelectorAll('[data-rmode]').forEach(x => x.classList.toggle('active', x.dataset.rmode === mode));
  }
  document.querySelectorAll('[data-rmode]').forEach(b => {
    b.onclick = () => applyRenderMode(b.dataset.rmode);
  });
  document.querySelectorAll('[data-preset]').forEach(b => { b.onclick = () => engine3d.setPreset(b.dataset.preset); });
  document.querySelectorAll('[data-floor3d]').forEach(b => {
    b.onclick = () => { engine3d.floorFilter = b.dataset.floor3d; document.querySelectorAll('[data-floor3d]').forEach(x => x.classList.toggle('active', x === b)); };
  });
  document.querySelectorAll('[data-area3d]').forEach(b => {
    b.onclick = () => {
      engine3d.areaFilter = b.dataset.area3d;
      document.querySelectorAll('[data-area3d]').forEach(x => x.classList.toggle('active', x === b));
      engine3d.setPreset(b.dataset.area3d === 'all' ? 'plant' : b.dataset.area3d);
    };
  });
  document.querySelectorAll('[data-line]').forEach(b => {
    b.onclick = () => { engine3d.lineFilter = b.dataset.line; document.querySelectorAll('[data-line]').forEach(x => x.classList.toggle('active', x === b)); };
  });

  function syncMapButtons() {
    document.querySelectorAll('[data-fpmode]').forEach(x => x.classList.toggle('active', x.dataset.fpmode === mapView.mode));
    document.querySelectorAll('[data-fpfloor]').forEach(x => x.classList.toggle('active', Number(x.dataset.fpfloor) === mapView.floor));
  }
  document.querySelectorAll('[data-fpmode]').forEach(b => { b.onclick = () => { mapView.mode = b.dataset.fpmode; syncMapButtons(); }; });
  document.querySelectorAll('[data-fpfloor]').forEach(b => { b.onclick = () => { mapView.floor = Number(b.dataset.fpfloor); syncMapButtons(); }; });

  document.getElementById('dcsAreaSel').onchange = e => { dcsAreaFilter = e.target.value; updateUI(); };

  // V3.0 Building Explode HUD & Sidebar Controls
  const explodeBldgSel = document.getElementById('explodeBldgSel');
  const explodeSlider = document.getElementById('explodeSlider');
  explodeBldgSel.onchange = () => {
    const val = explodeBldgSel.value;
    if (!val) {
      engine3d.setExplodeBuilding(null, 0, null, false);
    } else {
      const amt = Math.max(0.85, Number(explodeSlider.value) / 100);
      engine3d.setExplodeBuilding(val, amt, null, val !== 'all');
    }
  };
  explodeSlider.oninput = () => {
    const v = Number(explodeSlider.value) / 100;
    if (v <= 0) {
      engine3d.setExplodeBuilding(null, 0, null, false);
    } else {
      const t = engine3d.explodedTarget || explodeBldgSel.value || 'ws1';
      engine3d.setExplodeBuilding(t, v, null, false);
    }
  };
  document.querySelectorAll('[data-expmode]').forEach(b => {
    b.onclick = () => {
      const m = b.dataset.expmode;
      const t = engine3d.explodedTarget || explodeBldgSel.value || 'ws1';
      const amt = engine3d.explodeGoal > 0.1 ? engine3d.explodeGoal : 1.0;
      engine3d.setExplodeBuilding(t, amt, m, t !== 'all');
    };
  });
  document.getElementById('btnCollapseBldg').onclick = () => {
    engine3d.setExplodeBuilding(null, 0, null, false);
  };
  document.getElementById('chkExplode').onchange = e => {
    engine3d.setExplodeBuilding(e.target.checked ? 'all' : null, e.target.checked ? 1.0 : 0, null, false);
  };
  document.getElementById('chkWalls').onchange = e => { engine3d.showClosedWalls = e.target.checked; };
  document.getElementById('chkPipes').onchange = e => { engine3d.showPipes = e.target.checked; };
  document.getElementById('chkRacks').onchange = e => { engine3d.showRacks = e.target.checked; };
  document.getElementById('chkGDS').onchange = e => { engine3d.showGDS = e.target.checked; mapView.showGDS = e.target.checked; };
  document.getElementById('chkLabels').onchange = e => { engine3d.showLabels = e.target.checked; };
  document.getElementById('chkStacks').onchange = e => { engine3d.showStacks = e.target.checked; };
  document.getElementById('chkContext').onchange = e => { engine3d.showContext = e.target.checked; };

  eqSearch.oninput = renderEquipmentList;
  eqAreaSel.onchange = renderEquipmentList;
  unitSel.onchange = () => { engine3d.unitFilter = unitSel.value; renderEquipmentList(); };
  specialOnlyChk.onchange = renderEquipmentList;

  const trendCanvas = document.getElementById('trendCanvas');
  const tctx = trendCanvas.getContext('2d');
  function renderTrend() {
    const w = trendCanvas.clientWidth || 300, h = trendCanvas.clientHeight || 112;
    if (trendCanvas.width !== w) { trendCanvas.width = w; trendCanvas.height = h; }
    tctx.fillStyle = '#09101f'; tctx.fillRect(0, 0, w, h);
    tctx.strokeStyle = 'rgba(51,65,85,0.38)'; tctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const y = (h/4)*i; tctx.beginPath(); tctx.moveTo(0,y); tctx.lineTo(w,y); tctx.stroke(); }

    const draw = (arr, mn, mx, col) => {
      if (!arr || arr.length < 2) return;
      tctx.strokeStyle = col; tctx.lineWidth = 1.6; tctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const x = (i / (arr.length - 1)) * (w - 8) + 4;
        const y = h - 17 - Math.max(0, Math.min(1, (arr[i]-mn)/(mx-mn))) * (h - 24);
        if (i === 0) tctx.moveTo(x, y); else tctx.lineTo(x, y);
      }
      tctx.stroke();
    };
    draw(sim.history.ws1T, 120, 240, '#f43f5e');
    draw(sim.history.ws2T, 20, 65, '#f59e0b');
    draw(sim.history.instAirP, 0.2, 0.9, '#38bdf8');
    draw(sim.history.cod, 50, 550, '#10b981');

    tctx.font = '9.5px "Microsoft YaHei", sans-serif';
    [['一缩合温', '#f43f5e', 5], ['二磺化温', '#f59e0b', 68], ['仪表风MPa', '#38bdf8', 132], ['DW001 COD', '#10b981', 200]]
      .forEach(([lb, c, x]) => { tctx.fillStyle = c; tctx.fillText('━ ' + lb, x, h - 4); });
  }

  function updateUI() {
    const k = sim.getSummaryKPIs();
    document.getElementById('kpiWs1').textContent = `${k.ws1T} ℃`;
    document.getElementById('kpiWs2').textContent = `${k.ws2T} ℃`;
    document.getElementById('kpiAir').textContent = `${k.instAirP} MPa`;
    document.getElementById('kpiCod').textContent = `${k.cod} mg/L`;
    document.getElementById('kpiRun').textContent = `${k.runningCount}/${k.totalCount}`;
    const stChip = document.getElementById('kpiStatusChip');
    document.getElementById('kpiStatus').textContent = k.statusText;
    stChip.className = 'kpi-chip ' + (k.alarmCount > 0 || sim.esdTripped || sim.triggeredInterlocks.size > 0 ? 'status-alarm' : 'status-ok');

    const setPill = (id, ok, tOk, tBad) => {
      const el = document.getElementById(id);
      el.className = 'artery-pill' + (ok ? '' : ' down');
      el.textContent = ok ? tOk : tBad;
    };
    setPill('artTank', k.tankOk, '罐区供料', '罐区切断');
    setPill('artWs1',  k.ws1Ok,  '硝化正常', '一联锁停');
    setPill('artWs2',  k.ws2Ok,  '磺化正常', '二联锁停');
    setPill('artAir',  k.airOk,  '公辅/风OK','失风柴发');
    setPill('artWw',   k.wwOk,   '环保达标', '切应急池');

    const tags = DATA.dcsTags.filter(t => dcsAreaFilter === 'all' || t.area === dcsAreaFilter);
    const dcsBox = document.getElementById('dcsGrid');
    dcsBox.innerHTML = tags.map(t => {
      const d = sim.dcs[t.tag];
      const dec = t.unit === 'MPa' ? 2 : (t.unit === 'kg' || t.unit === 'mg/L' || t.unit === 'm³/d' ? 0 : 1);
      return `<div class="dcs-cell ${d.state}" data-eq="${t.eq}" title="正常区间: ${t.min}~${t.max} ${t.unit}">
        <div class="dn"><span class="area-chip ${t.area}" style="padding:0 3px;margin-right:3px">${AREA_SHORT[t.area]||''}</span>${t.name}</div>
        <div class="dv">${d.val.toFixed(dec)} <span style="font-size:9px;font-weight:400">${t.unit}</span></div>
        <div class="dt">${t.tag} · ${t.eq}</div>
      </div>`;
    }).join('');
    dcsBox.querySelectorAll('.dcs-cell').forEach(el => { el.onclick = () => selectEquipment(el.dataset.eq, true); });

    const ilSorted = [...DATA.interlocks].sort((a, b) => (sim.triggeredInterlocks.has(b.id) ? 1 : 0) - (sim.triggeredInterlocks.has(a.id) ? 1 : 0));
    document.getElementById('interlockList').innerHTML = ilSorted.map(il => {
      const trip = sim.triggeredInterlocks.has(il.id);
      return `<div class="il-row ${trip ? 'tripped' : ''}">
        <span class="il-id">${il.id} [${il.sil}] ${trip ? '触发' : '正常'}</span>
        <span style="color:var(--text)">${il.cond}</span>
        <div style="color:var(--muted);margin-top:1px">→ ${il.action}</div>
      </div>`;
    }).join('');

    document.getElementById('logList').innerHTML = sim.logs.slice(0, 24).map(l =>
      `<div class="log-row ${l.level}"><span class="ts">${l.ts}</span>${l.msg}</div>`
    ).join('');

    renderTrend();
    renderEquipmentDetail();
  }

  let lastTs = performance.now(), lastUi = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;
    const tSec = now / 1000;
    sim.step(dt);
    if (currentView === '3d' || currentView === 'split') engine3d.render(tSec);
    if (currentView === 'pid' || currentView === 'split') pidView.render(tSec);
    if (currentView === 'floorplan') mapView.render(tSec);
    if (now - lastUi > 380) { lastUi = now; updateUI(); }
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', () => { engine3d.resize(); pidView.resize(); mapView.resize(); });
  selectEquipment('R110101A', false);

  // Support deep-link query params from WeChat Mini Program <web-view> (?view=3d&mode=sim3d&preset=tankDetail&explode=ws1)
  try {
    const qs = new URLSearchParams(window.location.search);
    const qMode = qs.get('mode');
    if (qMode === 'sim3d' || qMode === 'classic') applyRenderMode(qMode);
    const qView = qs.get('view');
    if (qView && ['3d','split','pid','floorplan','aerial'].includes(qView)) switchView(qView);
    const qPreset = qs.get('preset');
    if (qPreset) engine3d.setPreset(qPreset);
    const qExp = qs.get('explode');
    if (qExp) engine3d.setExplodeBuilding(qExp, 1.0, qs.get('expmode') || 'vertical', qExp !== 'all');
  } catch (_) {}

  updateUI();
  requestAnimationFrame(loop);
})();
