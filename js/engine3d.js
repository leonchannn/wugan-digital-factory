// 湖南吴赣药业有限公司 · 全厂航拍核准双风格 3D 数字工厂引擎 V5.0
// 严格对照全厂正南朝北无人机航拍原图修正全厂几何（梯形斜边连心路、整体式一~四车间、朝西开口C形五车间、
// 双跨采光带坡顶仓库一/单跨坡顶仓库二三、公用工程白顶棚+冷却塔动态白雾蒸汽、红土预留地与基础桩、
// 深灰外框翠绿幕墙斜翼绿化门头41-检测楼、实色26-罐区+Ω管桥+8鹤管+槽罐车），提供两种风格一键切换且均支持建筑炸开：
// 1. 真实仿真风格 (sim3d)：晴空穹顶 + 8类WebGL2程序化PBR表面纹理 + 午后真实光影与大气透视。
// 2. 修正第一版风格 (classic)：同步采用航拍核准几何的深海蓝科技底盘、通透钢结构框架、发光工艺设备与流光管线。
(function () {
  const M4 = {
    multiply(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
      return o;
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1 / Math.tan(fovRad / 2), nf = 1 / (near - far);
      const o = new Float32Array(16);
      o[0] = f / aspect; o[5] = f; o[10] = (far + near) * nf; o[11] = -1; o[14] = 2 * far * near * nf;
      return o;
    },
    lookAt(eye, target, up) {
      let zx = eye[0]-target[0], zy = eye[1]-target[1], zz = eye[2]-target[2];
      let zl = Math.hypot(zx, zy, zz) || 1; zx/=zl; zy/=zl; zz/=zl;
      let xx = up[1]*zz - up[2]*zy, xy = up[2]*zx - up[0]*zz, xz = up[0]*zy - up[1]*zx;
      let xl = Math.hypot(xx, xy, xz) || 1; xx/=xl; xy/=xl; xz/=xl;
      let yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
      const o = new Float32Array(16);
      o[0]=xx; o[1]=yx; o[2]=zx; o[4]=xy; o[5]=yy; o[6]=zy; o[8]=xz; o[9]=yz; o[10]=zz;
      o[12]=-(xx*eye[0]+xy*eye[1]+xz*eye[2]);
      o[13]=-(yx*eye[0]+yy*eye[1]+yz*eye[2]);
      o[14]=-(zx*eye[0]+zy*eye[1]+zz*eye[2]);
      o[15]=1;
      return o;
    },
    trs(tx, ty, tz, sx, sy, sz, rotY = 0, rotZ = 0) {
      const cy = Math.cos(rotY), syr = Math.sin(rotY);
      const cz = Math.cos(rotZ), szr = Math.sin(rotZ);
      const o = new Float32Array(16);
      o[0] = (cy * cz) * sx;   o[1] = szr * sx;  o[2] = (-syr * cz) * sx;
      o[4] = (-cy * szr) * sy; o[5] = cz * sy;   o[6] = (syr * szr) * sy;
      o[8] = syr * sz;         o[9] = 0;         o[10] = cy * sz;
      o[12] = tx;              o[13] = ty;       o[14] = tz;              o[15] = 1;
      return o;
    },
    project(vp, x, y, z, w, h) {
      const cx = vp[0]*x + vp[4]*y + vp[8]*z + vp[12];
      const cy = vp[1]*x + vp[5]*y + vp[9]*z + vp[13];
      const cz = vp[2]*x + vp[6]*y + vp[10]*z + vp[14];
      const cw = vp[3]*x + vp[7]*y + vp[11]*z + vp[15];
      if (cw <= 0.1) return null;
      const ndcX = cx / cw, ndcY = cy / cw, ndcZ = cz / cw;
      if (ndcZ < -1 || ndcZ > 1) return null;
      return { x: (ndcX * 0.5 + 0.5) * w, y: (1 - (ndcY * 0.5 + 0.5)) * h, depth: cw };
    }
  };

  function hexToRgba(hex, a = 1) {
    const n = parseInt((hex || '#94a3b8').replace('#', ''), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a];
  }

  function makeBoxGeom() {
    const p = [], n = [];
    const faces = [
      [[-0.5,0,0.5],[0.5,0,0.5],[0.5,1,0.5],[-0.5,1,0.5]], [0,0,1],
      [[0.5,0,-0.5],[-0.5,0,-0.5],[-0.5,1,-0.5],[0.5,1,-0.5]], [0,0,-1],
      [[-0.5,1,0.5],[0.5,1,0.5],[0.5,1,-0.5],[-0.5,1,-0.5]], [0,1,0],
      [[-0.5,0,-0.5],[0.5,0,-0.5],[0.5,0,0.5],[-0.5,0,0.5]], [0,-1,0],
      [[0.5,0,0.5],[0.5,0,-0.5],[0.5,1,-0.5],[0.5,1,0.5]], [1,0,0],
      [[-0.5,0,-0.5],[-0.5,0,0.5],[-0.5,1,0.5],[-0.5,1,-0.5]], [-1,0,0],
    ];
    for (let i = 0; i < faces.length; i += 2) {
      const q = faces[i], nm = faces[i+1];
      for (const idx of [0,1,2,0,2,3]) { p.push(...q[idx]); n.push(...nm); }
    }
    return { pos: new Float32Array(p), norm: new Float32Array(n), count: p.length / 3 };
  }

  // Pitched Gable Roof Prism (ridge runs along X axis, slopes along +/-Z — matches 21/22/23 warehouses!)
  function makeGableGeom() {
    const p = [], n = [];
    const addTri = (a, b, c, nm) => { p.push(...a, ...b, ...c); n.push(...nm, ...nm, ...nm); };
    const addQuad = (a, b, c, d, nm) => { addTri(a, b, c, nm); addTri(a, c, d, nm); };
    // +Z slope (normal [0, 0.894, 0.447])
    addQuad([-0.5,0,0.5], [0.5,0,0.5], [0.5,1,0], [-0.5,1,0], [0, 0.894, 0.447]);
    // -Z slope (normal [0, 0.894, -0.447])
    addQuad([0.5,0,-0.5], [-0.5,0,-0.5], [-0.5,1,0], [0.5,1,0], [0, 0.894, -0.447]);
    // +X gable triangle
    addTri([0.5,0,0.5], [0.5,0,-0.5], [0.5,1,0], [1, 0, 0]);
    // -X gable triangle
    addTri([-0.5,0,-0.5], [-0.5,0,0.5], [-0.5,1,0], [-1, 0, 0]);
    // Bottom face
    addQuad([-0.5,0,-0.5], [0.5,0,-0.5], [0.5,0,0.5], [-0.5,0,0.5], [0, -1, 0]);
    return { pos: new Float32Array(p), norm: new Float32Array(n), count: p.length / 3 };
  }

  function makeCylGeom(segs = 20, domed = false) {
    const p = [], n = [];
    const yBot = domed ? 0.03 : 0.0, yTop = domed ? 0.88 : 1.0;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      p.push(c0,yBot,s0, c1,yBot,s1, c1,yTop,s1, c0,yBot,s0, c1,yTop,s1, c0,yTop,s0);
      n.push(c0,0,s0, c1,0,s1, c1,0,s1, c0,0,s0, c1,0,s1, c0,0,s0);
      if (domed) {
        const rm = 0.54, ym = 0.96;
        p.push(c0,yTop,s0, c1,yTop,s1, c1*rm,ym,s1*rm, c0,yTop,s0, c1*rm,ym,s1*rm, c0*rm,ym,s0*rm);
        n.push(c0*0.48,0.86,s0*0.48, c1*0.48,0.86,s1*0.48, c1*0.24,0.97,s1*0.24, c0*0.48,0.86,s0*0.48, c1*0.24,0.97,s1*0.24, c0*0.24,0.97,s0*0.24);
        p.push(c0*rm,ym,s0*rm, c1*rm,ym,s1*rm, 0,1,0);
        n.push(0,1,0, 0,1,0, 0,1,0);
        p.push(c0,0,s0, c1,0,s1, c1,yBot,s1, c0,0,s0, c1,yBot,s1, c0,yBot,s0);
        n.push(c0,0,s0, c1,0,s1, c1,0,s1, c0,0,s0, c1,0,s1, c0,0,s0);
      } else {
        p.push(0,yTop,0, c0,yTop,s0, c1,yTop,s1);
        n.push(0,1,0, 0,1,0, 0,1,0);
        p.push(0,0,0, c1,0,s1, c0,0,s0);
        n.push(0,-1,0, 0,-1,0, 0,-1,0);
      }
    }
    return { pos: new Float32Array(p), norm: new Float32Array(n), count: p.length / 3 };
  }

  function makeRingGeom(segs = 28) {
    const p = [], n = [];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const r0 = 0.90, r1 = 1.0;
      p.push(c0*r0,0,s0*r0, c0*r1,0,s0*r1, c1*r1,0,s1*r1, c0*r0,0,s0*r0, c1*r1,0,s1*r1, c1*r0,0,s1*r0);
      for (let k = 0; k < 6; k++) n.push(0, 1, 0);
    }
    return { pos: new Float32Array(p), norm: new Float32Array(n), count: p.length / 3 };
  }

  function makeQuadGeom() {
    return new Float32Array([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1]);
  }

  // Clickable Explodable Buildings Catalog (photo-verified positions!)
  const EXPLODABLE_BUILDINGS = [
    { id: 'ws1',   area: 'ws1',       name: '11-一车间(101/102·硝酸胍)',  x: 184, z: 200, h: 20.5, floors: 4, camDist: 86,  preset: 'ws1' },
    { id: 'ws2',   area: 'ws2',       name: '12-二车间(201/202·磺胺)',    x: 188, z: 139, h: 22.0, floors: 4, camDist: 90,  preset: 'ws2' },
    { id: 'ws3',   area: 'ws3',       name: '13-三车间(301/302·羟胺)',    x: 115, z: 200, h: 21.0, floors: 4, camDist: 88,  preset: 'ws3' },
    { id: 'ws4',   area: 'ws4',       name: '14-四车间(401/402·丙酸钙)',  x: 115, z: 85,  h: 20.8, floors: 4, camDist: 86,  preset: 'ws4' },
    { id: 'ws5',   area: 'ws5',       name: '15-五车间(501/502/503 C形)', x: 115, z: 38,  h: 21.5, floors: 4, camDist: 96,  preset: 'ws5' },
    { id: 'utl',   area: 'utility',   name: '31/32-公用工程与冷却塔',     x: 114, z: 135, h: 12.2, floors: 2, camDist: 78,  preset: 'utility' },
    { id: 'wwtp',  area: 'wwtp',      name: '环保污水处理站/纳滤压滤',    x: 132, z: 274, h: 10.8, floors: 2, camDist: 96,  preset: 'wwtp' },
    { id: 'WH-21', area: 'warehouse', name: '21-仓库一(双跨坡顶带喷淋)',  x: 41,  z: 200, h: 11.2, floors: 1, camDist: 86,  preset: 'warehouse' },
    { id: 'WH-22', area: 'warehouse', name: '22-仓库二(甲类·四级重大源)', x: 41,  z: 142, h: 11.2, floors: 1, camDist: 82,  preset: 'warehouse' },
    { id: 'WH-23', area: 'warehouse', name: '23-仓库三(甲类坡顶仓)',      x: 41,  z: 70,  h: 11.2, floors: 1, camDist: 82,  preset: 'warehouse' },
    { id: 'WH-25', area: 'warehouse', name: '25-仓库五(丙类4F纵楼)',      x: 94.5,z: 274, h: 18.5, floors: 4, camDist: 88,  preset: 'wwtp' },
    { id: 'LAB-41',area: 'lab',       name: '41-检测楼(办公/化验/中控)',  x: 191, z: 40,  h: 22.0, floors: 5, camDist: 102, preset: 'lab' },
  ];

  // Photo-verified real tank colors from aerial close-up!
  const SIM_TANK_COLORS = {
    V260104A: [0.91, 0.93, 0.95, 1], // 32%碱液 500m³ 亮白保温立罐
    V260104B: [0.90, 0.92, 0.94, 1],
    V260103A: [0.47, 0.52, 0.34, 1], // 31%盐酸 500m³ 橄榄绿玻璃钢立罐
    V260103B: [0.50, 0.54, 0.36, 1],
    V260105:  [0.52, 0.55, 0.37, 1], // 甲酸 500m³ 橄榄绿玻璃钢立罐
    V260106:  [0.45, 0.50, 0.33, 1], // 25%稀硫酸 500m³ 橄榄绿玻璃钢立罐
    V260113A: [0.54, 0.58, 0.62, 1], // 氯磺酸 200m³ 钢灰立罐
    V260113B: [0.51, 0.55, 0.59, 1],
    V260113C: [0.56, 0.60, 0.64, 1],
    V260112:  [0.88, 0.90, 0.92, 1],
    V260108:  [0.91, 0.92, 0.94, 1],
    V260110:  [0.90, 0.92, 0.93, 1],
    V260107:  [0.91, 0.93, 0.94, 1],
    V260109:  [0.90, 0.91, 0.93, 1],
    V2601XX:  [0.89, 0.91, 0.93, 1],
    V260111:  [0.42, 0.28, 0.22, 1], // 右侧深棕褐立罐
    V260101A: [0.85, 0.88, 0.91, 1], // 液氨压力卧罐
    V260101B: [0.85, 0.88, 0.91, 1],
    V260102:  [0.83, 0.86, 0.89, 1],
  };

  // Exact angled East Fence line matching the trapezoidal campus along 连心路!
  function eastFenceX(z) {
    return 240.0 - (z - 10.0) * 0.145;
  }

  class PlantEngine3D {
    constructor(canvasGL, canvasHUD, data, sim, onSelect, onExplodeChange) {
      this.canvas = canvasGL;
      this.hud = canvasHUD;
      this.ctx2d = canvasHUD.getContext('2d');
      this.data = data;
      this.sim = sim;
      this.onSelect = onSelect;
      this.onExplodeChange = onExplodeChange;

      this.cx = 117.0;
      this.cz = 161.0;

      // Default camera: Exact Full-Site South-to-North Aerial View (matching the 2 full-site drone photos!)
      this.target = [2, 6, 8];
      this.goalTarget = [2, 6, 8];
      this.yaw = 0.02;
      this.goalYaw = this.yaw;
      this.pitch = 0.56;
      this.goalPitch = this.pitch;
      this.dist = 318;
      this.goalDist = this.dist;

      // Dual Styles: 'sim3d' (真实仿真风格) | 'classic' (修正第一版科技风格)
      this.renderMode = 'sim3d';
      this.areaFilter = 'all';
      this.floorFilter = 'all';

      // Per-building & Global Explode Engine
      this.explodedTarget = null;
      this.explodeMode = 'vertical';
      this.explodeGoal = 0.0;
      this.explodeProgress = {};
      for (const b of EXPLODABLE_BUILDINGS) this.explodeProgress[b.id] = 0.0;

      this.showClosedWalls = true;
      this.showLabels = true;
      this.showPipes = true;
      this.showRacks = true;
      this.showGDS = true;
      this.showStacks = true;
      this.showContext = true;
      this.unitFilter = 'all';
      this.lineFilter = 'all';
      this.selectedId = null;
      this.hoveredId = null;
      this.hoveredBldgBadge = null;
      this.lastHitList = [];
      this.lastBadgeList = [];

      this.eqMap = {};
      for (const e of data.equipment) this.eqMap[e.id] = e;
      this.pipePaths = this.buildPipePaths();

      this.initGL();
      this.bindEvents();
      this.resize();
    }

    getBldgExplode(bldgId) {
      return this.explodeProgress[bldgId] || 0.0;
    }

    setExplodeBuilding(bldgId, amount = 1.0, mode = null, flyCamera = true) {
      if (mode) this.explodeMode = mode;
      this.explodedTarget = bldgId;
      this.explodeGoal = bldgId ? amount : 0.0;
      if (bldgId && bldgId !== 'all' && flyCamera) {
        const b = EXPLODABLE_BUILDINGS.find(x => x.id === bldgId);
        if (b) {
          const w = this.toWorld(b.x, b.h * 0.55 + amount * 10, b.z, 1, true);
          this.goalTarget = [w[0], w[1], w[2]];
          this.goalDist = b.camDist + (this.explodeMode === 'drawer' ? 28 : 14);
          this.goalPitch = this.explodeMode === 'drawer' ? 0.56 : 0.34;
          this.goalYaw = (b.x > 150) ? 0.38 : -0.35;
        }
      }
      if (this.onExplodeChange) this.onExplodeChange(this.explodedTarget, this.explodeGoal, this.explodeMode);
    }

    getEqBldgId(eq) {
      if (this.data.workshops[eq.area]) return eq.area;
      if (eq.area === 'utility') return 'utl';
      if (eq.area === 'wwtp') return 'wwtp';
      if (eq.id && eq.id.startsWith('WH-')) return eq.id;
      if (eq.id === 'LAB-41') return 'LAB-41';
      return null;
    }

    getExplodeOffset(bldgId, floor = 1, isRoof = false) {
      const k = this.getBldgExplode(bldgId);
      if (k <= 0.001) return [0, 0, 0];
      if (this.explodeMode === 'drawer') {
        const slideDir = (bldgId === 'ws1' || bldgId === 'ws2' || bldgId === 'LAB-41') ? 1 : -1;
        const stepX = isRoof ? 0 : (floor - 1) * 18.0 * k * slideDir;
        const stepY = isRoof ? 18.0 * k : (floor - 1) * 2.4 * k;
        return [stepX, stepY, 0];
      }
      const stepY = isRoof ? (floor * 8.0 + 10.0) * k : (floor - 1) * 8.2 * k;
      return [0, stepY, 0];
    }

    toWorld(x, y, z, floor = 1, fixedY = false, bldgId = null) {
      let ox = 0, oy = 0, oz = 0;
      if (!fixedY && bldgId) {
        [ox, oy, oz] = this.getExplodeOffset(bldgId, floor, false);
      }
      return [x - this.cx + ox, y + oy, this.cz - z + oz];
    }

    // Photo-verified workshop wing bounds (used by BOTH sim3d & classic styles!)
    getWorkshopWings(wsId, ws) {
      if (wsId === 'ws5') {
        // Exact West-Opening C-Shaped Five-Workshop (501 South + 502 East Spine + 503 North — Photo 1 & 2!)
        return [
          { x1: ws.x0,      x2: ws.x0 + 54, z1: ws.z0,        z2: ws.z0 + 14.2, tag: '501' }, // South full wing (big scrubbers!)
          { x1: ws.x0 + 38, x2: ws.x0 + 54, z1: ws.z0 + 14.0, z2: ws.z0 + 27.2, tag: '502' }, // East connecting spine
          { x1: ws.x0 + 8,  x2: ws.x0 + 54, z1: ws.z0 + 27.0, z2: ws.z0 + 40.5, tag: '503' }, // North wing (leaves west courtyard!)
        ];
      }
      if (wsId === 'ws1') {
        // Slight shift west so 101/102 sits snugly inside angled 连心路!
        return [{ x1: ws.x0 - 4, x2: ws.x0 + ws.length - 6, z1: ws.z0, z2: ws.z0 + ws.width, tag: '101/102' }];
      }
      // Continuous cohesive rectangular 4F buildings (exact match to full aerial photos!)
      return [{ x1: ws.x0, x2: ws.x0 + ws.length, z1: ws.z0, z2: ws.z0 + ws.width, tag: wsId }];
    }

    initGL() {
      const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false });
      if (!gl) throw new Error('WebGL2 不可用，请使用新版 Chrome / Edge 浏览器');
      this.gl = gl;

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };

      // 1. Photorealistic Daylight Sky Dome Shader
      const skyVS = `#version 300 es
        layout(location=0) in vec2 aPos;
        out vec2 vNdc;
        void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;
      const skyFS = `#version 300 es
        precision highp float;
        in vec2 vNdc;
        uniform vec3 uCamFwd;
        uniform vec3 uCamRight;
        uniform vec3 uCamUp;
        uniform float uTanHalfFov;
        uniform float uAspect;
        out vec4 outColor;
        void main() {
          vec3 rd = normalize(uCamFwd + vNdc.x * uAspect * uTanHalfFov * uCamRight + vNdc.y * uTanHalfFov * uCamUp);
          vec3 sunDir = normalize(vec3(0.58, 0.62, 0.52));
          float y = rd.y;
          vec3 skyZenith  = vec3(0.32, 0.56, 0.84);
          vec3 skyMid     = vec3(0.58, 0.76, 0.91);
          vec3 skyHorizon = vec3(0.84, 0.86, 0.86);
          vec3 gndHorizon = vec3(0.66, 0.62, 0.54);
          vec3 gndDeep    = vec3(0.46, 0.44, 0.38);
          vec3 col;
          if (y >= 0.0) {
            float t1 = smoothstep(0.0, 0.22, y);
            float t2 = smoothstep(0.18, 0.75, y);
            col = mix(skyHorizon, skyMid, t1);
            col = mix(col, skyZenith, t2);
            float sunAmt = max(dot(rd, sunDir), 0.0);
            col += vec3(1.0, 0.92, 0.76) * pow(sunAmt, 18.0) * 0.28;
            col += vec3(1.0, 0.96, 0.88) * pow(sunAmt, 160.0) * 0.55;
          } else {
            float ny = -y;
            col = mix(skyHorizon, gndHorizon, smoothstep(0.0, 0.06, ny));
            col = mix(col, gndDeep, smoothstep(0.06, 0.35, ny));
          }
          outColor = vec4(col, 1.0);
        }`;
      const skyProg = gl.createProgram();
      gl.attachShader(skyProg, compile(gl.VERTEX_SHADER, skyVS));
      gl.attachShader(skyProg, compile(gl.FRAGMENT_SHADER, skyFS));
      gl.linkProgram(skyProg);
      this.skyProg = skyProg;
      this.skyU = {
        fwd: gl.getUniformLocation(skyProg, 'uCamFwd'),
        right: gl.getUniformLocation(skyProg, 'uCamRight'),
        up: gl.getUniformLocation(skyProg, 'uCamUp'),
        thf: gl.getUniformLocation(skyProg, 'uTanHalfFov'),
        asp: gl.getUniformLocation(skyProg, 'uAspect'),
      };
      this.skyVao = gl.createVertexArray();
      gl.bindVertexArray(this.skyVao);
      const qv = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, qv);
      gl.bufferData(gl.ARRAY_BUFFER, makeQuadGeom(), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // 2. Main PBR + 8 Procedural Surface Textures Shader (Dual Style: sim3d vs classic)
      const vsSrc = `#version 300 es
        layout(location=0) in vec3 aPos;
        layout(location=1) in vec3 aNorm;
        uniform mat4 uVP;
        uniform mat4 uModel;
        out vec3 vNorm;
        out vec3 vWorldPos;
        void main() {
          vec4 wp = uModel * vec4(aPos, 1.0);
          vWorldPos = wp.xyz;
          vNorm = normalize(mat3(uModel) * aNorm);
          gl_Position = uVP * wp;
        }`;

      const fsSrc = `#version 300 es
        precision highp float;
        in vec3 vNorm;
        in vec3 vWorldPos;
        uniform vec4 uColor;
        uniform vec3 uEye;
        uniform float uMetal;
        uniform float uEmissive;
        uniform float uSimMode;   // 1.0 = sim3d photorealistic, 0.0 = classic corrected dark SCADA
        uniform float uTexType;   // 0=plain, 1=asphalt, 2=grass, 3=concrete facade, 4=glass curtain, 5=epoxy/concrete slab, 6=red Hunan earth, 7=tank ribs, 8=corrugated steel roof
        out vec4 outColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 N = normalize(vNorm);
          vec3 V = normalize(uEye - vWorldPos);
          vec3 base = uColor.rgb;
          float metal = uMetal;

          if (uSimMode > 0.5) {
            int tt = int(uTexType + 0.5);
            if (tt == 1) {
              // Realistic asphalt aggregate grain + subtle tire wear
              float n1 = vnoise(vWorldPos.xz * 0.85);
              float n2 = hash21(floor(vWorldPos.xz * 4.5));
              base *= (0.90 + 0.14 * n1 + 0.06 * n2);
            } else if (tt == 2) {
              // Organic Hunan meadow grass mottling
              float g1 = vnoise(vWorldPos.xz * 0.11);
              float g2 = vnoise(vWorldPos.xz * 0.42);
              float g3 = vnoise(vWorldPos.xz * 1.8);
              vec3 lush = base * vec3(0.84, 1.05, 0.78);
              vec3 dry  = base * vec3(1.18, 0.96, 0.68);
              base = mix(lush, dry, smoothstep(0.30, 0.76, g1 * 0.65 + g2 * 0.35));
              base *= (0.92 + 0.14 * g3);
            } else if (tt == 3) {
              // Industrial architectural concrete facade panels + floor seams + ground AO
              vec2 uv = (abs(N.x) > 0.5) ? vWorldPos.zy : vWorldPos.xy;
              float floorLine = smoothstep(0.05, 0.14, abs(fract(vWorldPos.y / 5.1) - 0.5) * 2.0);
              float panelSeam = smoothstep(0.03, 0.09, abs(fract(uv.x / 6.0) - 0.5) * 2.0);
              float weather = vnoise(uv * 0.25) * 0.09 - 0.045;
              float gndAO = mix(0.84, 1.0, smoothstep(0.0, 2.8, vWorldPos.y));
              base = (base + weather) * mix(0.90, 1.0, floorLine * 0.55 + 0.45) * mix(0.95, 1.0, panelSeam) * gndAO;
            } else if (tt == 4) {
              // Emerald-teal architectural glass curtain wall (41-检测楼!)
              vec2 uv = (abs(N.x) > 0.5) ? vWorldPos.zy : vWorldPos.xy;
              float mullX = smoothstep(0.05, 0.14, abs(fract(uv.x / 1.85) - 0.5) * 2.0);
              float mullY = smoothstep(0.08, 0.22, abs(fract(uv.y / 4.2) - 0.5) * 2.0);
              float paneTint = vnoise(floor(vec2(uv.x / 1.85, uv.y / 4.2))) * 0.16;
              float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 2.5);
              vec3 skyRefl = vec3(0.46, 0.68, 0.80);
              vec3 glassCol = mix(base * (0.85 + paneTint), skyRefl, 0.25 + 0.55 * fresnel);
              vec3 frameCol = vec3(0.18, 0.21, 0.24);
              base = mix(frameCol, glassCol, mullX * mullY);
              metal = mix(0.25, 0.88, mullX * mullY);
            } else if (tt == 5) {
              // Weathered concrete slab / roof deck / epoxy bund
              float n1 = vnoise(vWorldPos.xz * 0.14);
              float n2 = vnoise(vWorldPos.xz * 0.65);
              float gx = smoothstep(0.02, 0.07, abs(fract(vWorldPos.x / 5.5) - 0.5) * 2.0);
              float gz = smoothstep(0.02, 0.07, abs(fract(vWorldPos.z / 5.5) - 0.5) * 2.0);
              base *= (0.86 + 0.18 * n1 + 0.06 * n2) * mix(0.90, 1.0, gx * gz);
            } else if (tt == 6) {
              // Hunan red-brown bare earth + patchy wild grass/scrub (exact match to full aerial photos!)
              float e1 = vnoise(vWorldPos.xz * 0.045);
              float e2 = vnoise(vWorldPos.xz * 0.18);
              float e3 = vnoise(vWorldPos.xz * 0.72);
              vec3 redSoil = vec3(0.62, 0.37, 0.24);
              vec3 warmClay = vec3(0.73, 0.54, 0.36);
              vec3 weedPatch = vec3(0.34, 0.41, 0.21);
              base = mix(redSoil, warmClay, smoothstep(0.28, 0.76, e1));
              base = mix(base, weedPatch, smoothstep(0.58, 0.82, e2) * 0.72);
              base *= (0.90 + 0.16 * e3);
            } else if (tt == 7) {
              // Corrugated vertical tank cladding + conical roof seams + realistic weathering
              float ang = (abs(N.x) + abs(N.z) > 0.001) ? atan(N.z, N.x) : 0.0;
              float rib = (N.y < 0.65) ? (0.95 + 0.05 * sin(ang * 36.0)) : (0.94 + 0.06 * sin(ang * 12.0));
              float grime = vnoise(vec2(ang * 2.2, vWorldPos.y * 0.35)) * 0.12 - 0.06;
              float roofPatina = (N.y > 0.65) ? (vnoise(vWorldPos.xz * 0.45) * 0.16 - 0.09) : 0.0;
              base = clamp((base + grime + roofPatina) * rib, 0.0, 1.0);
            } else if (tt == 8) {
              // Corrugated steel warehouse gable roof seams
              float seam = 0.94 + 0.06 * sin(vWorldPos.x * 5.2);
              float panel = smoothstep(0.02, 0.08, abs(fract(vWorldPos.x / 6.0) - 0.5) * 2.0);
              float dirt = vnoise(vWorldPos.xz * 0.25) * 0.10 - 0.05;
              base = clamp((base + dirt) * seam * mix(0.92, 1.0, panel), 0.0, 1.0);
            }

            // Crisp sunny golden-afternoon daylight + realistic shadows + subtle aerial perspective
            vec3 Lsun  = normalize(vec3(0.58, 0.62, 0.52));
            vec3 Lfill = normalize(vec3(-0.58, 0.42, -0.52));
            float ndl  = max(dot(N, Lsun), 0.0);
            float fill = max(dot(N, Lfill), 0.0) * 0.24;
            vec3 skyAmb = vec3(0.60, 0.70, 0.82);
            vec3 gndAmb = vec3(0.39, 0.37, 0.32);
            vec3 amb = mix(gndAmb, skyAmb, N.y * 0.5 + 0.5);
            vec3 sunCol = vec3(1.08, 0.98, 0.86);
            vec3 H = normalize(Lsun + V);
            float spec = pow(max(dot(N, H), 0.0001), mix(18.0, 64.0, metal)) * mix(0.05, 0.50, metal);
            float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 3.0) * metal * 0.22;
            vec3 col = base * (amb * 0.65 + sunCol * ndl * 0.78 + vec3(0.72, 0.82, 0.94) * fill)
                     + vec3(1.0, 0.96, 0.88) * spec + vec3(0.62, 0.78, 0.92) * fres
                     + base * uEmissive;

            float d = length(uEye - vWorldPos);
            float fog = clamp((d - 350.0) / 700.0, 0.0, 0.38);
            vec3 fogCol = vec3(0.78, 0.81, 0.82);
            col = mix(col, fogCol, fog);
            outColor = vec4(col, uColor.a);
          } else {
            // Corrected V1.0 Dark Tech Blueprint SCADA Shader!
            vec3 L1 = normalize(vec3(0.55, 0.85, 0.42));
            vec3 L2 = normalize(vec3(-0.6, 0.35, -0.5));
            float diff1 = max(dot(N, L1), 0.0);
            float diff2 = max(dot(N, L2), 0.0) * 0.36;
            float hemi = mix(0.28, 0.56, N.y * 0.5 + 0.5);
            vec3 H = normalize(L1 + V);
            float spec = pow(max(dot(N, H), 0.0001), mix(18.0, 48.0, metal)) * mix(0.16, 0.60, metal);
            float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 3.0) * 0.14;
            vec3 col = base * (hemi + diff1 * 0.68 + diff2) + vec3(spec) + vec3(0.22, 0.55, 0.85) * rim;
            col += base * uEmissive;
            float d = length(uEye - vWorldPos);
            float fog = clamp((d - 380.0) / 420.0, 0.0, 0.38);
            col = mix(col, vec3(0.048, 0.074, 0.118), fog);
            outColor = vec4(col, uColor.a);
          }
        }`;

      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      this.prog = prog;
      this.uVP = gl.getUniformLocation(prog, 'uVP');
      this.uModel = gl.getUniformLocation(prog, 'uModel');
      this.uColor = gl.getUniformLocation(prog, 'uColor');
      this.uEye = gl.getUniformLocation(prog, 'uEye');
      this.uMetal = gl.getUniformLocation(prog, 'uMetal');
      this.uEmissive = gl.getUniformLocation(prog, 'uEmissive');
      this.uSimMode = gl.getUniformLocation(prog, 'uSimMode');
      this.uTexType = gl.getUniformLocation(prog, 'uTexType');

      this.meshBox = this.uploadMesh(makeBoxGeom());
      this.meshGable = this.uploadMesh(makeGableGeom());
      this.meshCyl = this.uploadMesh(makeCylGeom(20, false));
      this.meshVessel = this.uploadMesh(makeCylGeom(22, true));
      this.meshRing = this.uploadMesh(makeRingGeom(28));
    }

    uploadMesh(g) {
      const gl = this.gl;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, g.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const nb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, nb);
      gl.bufferData(gl.ARRAY_BUFFER, g.norm, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      return { vao, count: g.count };
    }

    drawMesh(mesh, modelMat, rgba, metal = 0.12, emissive = 0.0, texType = 0) {
      const gl = this.gl;
      gl.bindVertexArray(mesh.vao);
      gl.uniformMatrix4fv(this.uModel, false, modelMat);
      gl.uniform4fv(this.uColor, rgba);
      gl.uniform1f(this.uMetal, metal);
      gl.uniform1f(this.uEmissive, emissive);
      gl.uniform1f(this.uTexType, texType);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    drawShadow(wx, wz, sx, sz, h = 10, isCyl = false) {
      if (this.renderMode !== 'sim3d') return;
      const ox = -Math.min(h * 0.44, 8.2);
      const oz = -Math.min(h * 0.38, 7.0);
      const shCol = [0.06, 0.08, 0.11, 0.28];
      if (isCyl) this.drawMesh(this.meshCyl, M4.trs(wx + ox * 0.60, 0.17, wz + oz * 0.60, sx * 1.08, 0.03, sz * 1.08), shCol, 0, 0, 0);
      else this.drawMesh(this.meshBox, M4.trs(wx + ox * 0.50, 0.17, wz + oz * 0.50, sx + Math.abs(ox) * 0.42, 0.03, sz + Math.abs(oz) * 0.42), shCol, 0, 0, 0);
    }

    drawTree(x, z, sc = 1.0, kind = 'broad') {
      const w = this.toWorld(x, 0, z, 1, true);
      this.drawMesh(this.meshCyl, M4.trs(w[0], 0.06, w[2], 0.22 * sc, 1.9 * sc, 0.22 * sc), [0.36, 0.27, 0.19, 1], 0.04);
      if (kind === 'cypress') {
        this.drawMesh(this.meshVessel, M4.trs(w[0], 0.7 * sc, w[2], 0.85 * sc, 3.6 * sc, 0.85 * sc), [0.22, 0.40, 0.16, 1], 0.05, 0, 2);
      } else if (kind === 'shrub') {
        this.drawMesh(this.meshVessel, M4.trs(w[0], 0.15, w[2], 1.15 * sc, 1.15 * sc, 1.15 * sc), [0.30, 0.46, 0.17, 1], 0.04, 0, 2);
      } else {
        this.drawMesh(this.meshVessel, M4.trs(w[0], 1.5 * sc, w[2], 1.65 * sc, 3.0 * sc, 1.65 * sc), [0.29, 0.45, 0.18, 1], 0.05, 0, 2);
        this.drawMesh(this.meshVessel, M4.trs(w[0] + 0.5*sc, 2.2 * sc, w[2] - 0.4*sc, 1.15 * sc, 2.1 * sc, 1.15 * sc), [0.37, 0.51, 0.21, 1], 0.05, 0, 2);
      }
    }

    drawCar(x, z, rotY, col) {
      const w = this.toWorld(x, 0.18, z, 1, true);
      this.drawShadow(w[0], w[2], 4.4, 1.9, 1.6);
      this.drawMesh(this.meshBox, M4.trs(w[0], w[1] + 0.25, w[2], 4.2, 0.72, 1.75, rotY), col, 0.55);
      this.drawMesh(this.meshBox, M4.trs(w[0], w[1] + 0.92, w[2], 2.2, 0.56, 1.55, rotY), [0.16, 0.22, 0.28, 1], 0.80);
    }

    // Parked Chemical Tanker Truck at Tank Farm Loading Yard (visible in Photo 1 & 2!)
    drawTankerTruck(x, z, cabCol) {
      const w = this.toWorld(x, 0.20, z, 1, true);
      this.drawShadow(w[0], w[2], 2.6, 10.5, 3.2);
      // Tractor cab (facing South)
      this.drawMesh(this.meshBox, M4.trs(w[0], 0.35, w[2] + 3.4, 2.3, 2.4, 2.4), cabCol, 0.50);
      this.drawMesh(this.meshBox, M4.trs(w[0], 1.55, w[2] + 4.55, 2.0, 0.85, 0.15), [0.15, 0.22, 0.28, 1], 0.85);
      // Stainless cylindrical tanker trailer (extends -Z from +2.2 to -5.4 flush behind cab!)
      this.drawMesh(this.meshVessel, M4.trs(w[0], 1.65, w[2] + 2.2, 1.12, 7.6, 1.12, Math.PI/2, -Math.PI/2), [0.86, 0.89, 0.92, 1], 0.78, 0, 7);
    }

    // Draw Animated Rising White Steam Plume (Cooling Towers & 501 Scrubber — prominent in BOTH full aerial photos!)
    drawSteamPlume(x, yBase, z, timeSec, scale = 1.0, classicMode = false) {
      const w = this.toWorld(x, yBase, z, 1, true);
      for (let i = 0; i < 6; i++) {
        const phase = (timeSec * 0.22 + i / 6.0) % 1.0;
        const px = w[0] + Math.sin(timeSec * 0.8 + i * 1.4) * 1.4 * phase + phase * 4.5 * scale;
        const py = w[1] + phase * 11.5 * scale;
        const pz = w[2] - phase * 3.8 * scale;
        const rad = (1.6 + phase * 4.2) * scale;
        const alpha = Math.sin(phase * Math.PI) * (classicMode ? 0.32 : 0.62);
        const col = classicMode ? [0.55, 0.88, 0.98, alpha] : [0.95, 0.97, 0.99, alpha];
        this.drawMesh(this.meshVessel, M4.trs(px, py, pz, rad, rad * 0.85, rad), col, 0.0, classicMode ? 0.35 : 0.12);
      }
    }

    drawPipeSegment(p1, p2, radius, rgba, emissive = 0.08) {
      const dx = p2[0]-p1[0], dy = p2[1]-p1[1], dz = p2[2]-p1[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.05) return;
      const ux = dx/len, uy = dy/len, uz = dz/len;
      let ax = 0, ay = 1, az = 0;
      if (Math.abs(uy) > 0.95) { ax = 1; ay = 0; az = 0; }
      let xx = ay*uz - az*uy, xy = az*ux - ax*uz, xz = ax*uy - ay*ux;
      const xl = Math.hypot(xx, xy, xz) || 1; xx/=xl; xy/=xl; xz/=xl;
      const zx = uy*xz - uz*xy, zy = uz*xx - ux*xz, zz = ux*xy - uy*xx;
      const m = new Float32Array([
        xx*radius, xy*radius, xz*radius, 0,
        ux*len,    uy*len,    uz*len,    0,
        zx*radius, zy*radius, zz*radius, 0,
        p1[0],     p1[1],     p1[2],     1
      ]);
      this.drawMesh(this.meshCyl, m, rgba, 0.55, emissive, 0);
    }

    drawParapetRoof(wx, wyTop, wz, sx, sz, wallC, deckC, paraH = 0.85, paraT = 0.45, alpha = 1.0) {
      const wc = [wallC[0], wallC[1], wallC[2], alpha];
      const dc = [deckC[0], deckC[1], deckC[2], alpha];
      this.drawMesh(this.meshBox, M4.trs(wx, wyTop - 0.14, wz, sx - paraT, 0.18, sz - paraT), dc, 0.06, 0, 5);
      this.drawMesh(this.meshBox, M4.trs(wx, wyTop, wz + sz/2 - paraT/2, sx, paraH, paraT), wc, 0.10, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(wx, wyTop, wz - sz/2 + paraT/2, sx, paraH, paraT), wc, 0.10, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(wx - sx/2 + paraT/2, wyTop, wz, paraT, paraH, sz), wc, 0.10, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(wx + sx/2 - paraT/2, wyTop, wz, paraT, paraH, sz), wc, 0.10, 0, 3);
    }

    drawStoryFacade(wx, wyBase, wz, sx, sz, h, wallC, winC, colsX, colsZ, explodeAmt, showWalls, floorId = 1) {
      const wallA = showWalls ? Math.max(0.0, 1.0 - explodeAmt * 1.45) : 0.0;
      if (wallA <= 0.03) return;
      const peel = explodeAmt * 3.5;
      const wc = [wallC[0], wallC[1], wallC[2], wallA];
      const gc = [winC[0], winC[1], winC[2], wallA];
      const wt = 0.36;
      this.drawMesh(this.meshBox, M4.trs(wx, wyBase, wz + sz/2 + peel, sx, h, wt), wc, 0.08, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(wx, wyBase, wz - sz/2 - peel, sx, h, wt), wc, 0.08, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(wx - sx/2 - peel, wyBase, wz, wt, h, sz), wc, 0.08, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(wx + sx/2 + peel, wyBase, wz, wt, h, sz), wc, 0.08, 0, 3);

      if (wallA > 0.22) {
        const winH = h * 0.36, winY = wyBase + h * 0.38;
        const stepX = (sx - 2.6) / Math.max(1, colsX);
        for (let i = 0; i < colsX; i++) {
          const px = wx - sx/2 + 1.3 + (i + 0.5) * stepX;
          const ww = Math.min(2.6, stepX * 0.56);
          if (floorId === 1 && (i === Math.floor(colsX / 2) || i === colsX - 2)) {
            this.drawMesh(this.meshBox, M4.trs(px, wyBase + 0.05, wz + sz/2 + peel + 0.16, Math.min(3.5, stepX*0.80), h * 0.72, 0.14), [0.16, 0.20, 0.25, wallA], 0.35);
            this.drawMesh(this.meshBox, M4.trs(px, wyBase + 0.05, wz - sz/2 - peel - 0.16, Math.min(3.5, stepX*0.80), h * 0.72, 0.14), [0.16, 0.20, 0.25, wallA], 0.35);
          } else {
            this.drawMesh(this.meshBox, M4.trs(px, winY, wz + sz/2 + peel + 0.14, ww, winH, 0.12), gc, 0.78);
            this.drawMesh(this.meshBox, M4.trs(px, winY, wz - sz/2 - peel - 0.14, ww, winH, 0.12), gc, 0.78);
          }
        }
        const stepZ = (sz - 2.6) / Math.max(1, colsZ);
        for (let j = 0; j < colsZ; j++) {
          const pz = wz - sz/2 + 1.3 + (j + 0.5) * stepZ;
          const ww = Math.min(2.6, stepZ * 0.56);
          this.drawMesh(this.meshBox, M4.trs(wx - sx/2 - peel - 0.14, winY, pz, 0.12, winH, ww), gc, 0.78);
          this.drawMesh(this.meshBox, M4.trs(wx + sx/2 + peel + 0.14, winY, pz, 0.12, winH, ww), gc, 0.78);
        }
      }
    }

    // Photorealistic Workshop (Continuous 4F for 101~402 + West-Opening C-Shaped 501/502/503!)
    drawSimWorkshop(wsId, ws, C, timeSec) {
      const k = this.getBldgExplode(wsId);
      const isSliced = (this.floorFilter !== 'all');
      const floorH = ws.height / 4.0;
      const wings = this.getWorkshopWings(wsId, ws);

      // Courtyard outdoor skid area inside West-opening C-shape of 501/502/503!
      if (wsId === 'ws5') {
        const cw = this.toWorld(ws.x0 + 18, 0.18, ws.z0 + 20.5, 1, true);
        this.drawMesh(this.meshBox, M4.trs(cw[0], 0.18, cw[2], 34, 0.16, 13), C.concretePad, 0.08, 0, 5);
        for (let i = 0; i < 4; i++) {
          this.drawMesh(this.meshVessel, M4.trs(cw[0] - 11 + i * 6.8, 0.35, cw[2], 1.4, 4.6, 1.4), [0.82, 0.85, 0.88, 1], 0.60, 0, 7);
        }
      }

      for (let wi = 0; wi < wings.length; wi++) {
        const wg = wings[wi];
        const wSx = wg.x2 - wg.x1, wSz = wg.z2 - wg.z1;
        const wCx = (wg.x1 + wg.x2) / 2, wCz = (wg.z1 + wg.z2) / 2;
        const baseW = this.toWorld(wCx, 0.17, wCz, 1, true);
        this.drawShadow(baseW[0], baseW[2], wSx, wSz, ws.height);

        for (const fl of ws.floors) {
          if (isSliced && Number(this.floorFilter) !== fl.id) continue;
          const [ex, ey, ez] = this.getExplodeOffset(wsId, fl.id, false);
          const fx = baseW[0] + ex, fy = fl.elev + 0.17 + ey, fz = baseW[2] + ez;

          this.drawMesh(this.meshBox, M4.trs(fx, fy, fz, wSx, 0.24, wSz), (k > 0.08 || isSliced) ? C.slabExp : C.slab, 0.10, 0, 5);

          if (k > 0.08 || isSliced) {
            const ac = hexToRgba(ws.color, 0.92);
            this.drawMesh(this.meshBox, M4.trs(fx, fy + 0.04, fz + wSz/2 + 0.1, wSx, 0.20, 0.24), ac, 0.2, 0.20);
            this.drawMesh(this.meshBox, M4.trs(fx, fy + 0.04, fz - wSz/2 - 0.1, wSx, 0.20, 0.24), ac, 0.2, 0.20);
            for (const cx of [-wSx/2 + 0.6, 0, wSx/2 - 0.6]) {
              for (const cz of [-wSz/2 + 0.6, wSz/2 - 0.6]) {
                this.drawMesh(this.meshBox, M4.trs(fx + cx, fy, fz + cz, 0.42, floorH, 0.42), C.steel, 0.35);
              }
            }
          }

          const cX = Math.max(3, Math.floor(wSx / 4.2));
          const cZ = Math.max(3, Math.floor(wSz / 4.4));
          this.drawStoryFacade(fx, fy, fz, wSx, wSz, floorH - 0.04, C.wallConcrete, C.windowDark, cX, cZ, Math.max(k, isSliced ? 1.0 : 0.0), this.showClosedWalls, fl.id);
        }

        // Roof Parapet + Weathering Concrete Deck + Photorealistic Rooftop FRP Scrubber Towers & Stair Pent Houses!
        if (!isSliced) {
          const [rx, ry, rz] = this.getExplodeOffset(wsId, 4, true);
          const roofAlpha = Math.max(0.16, 1.0 - k * 0.80);
          // Warm weathered concrete roof deck (matching the real beige-gray roofs in the 2 full aerial photos!)
          const roofWeath = [0.68, 0.66, 0.61, roofAlpha];
          this.drawParapetRoof(baseW[0] + rx, ws.height + 0.17 + ry, baseW[2] + rz, wSx + 0.2, wSz + 0.2, C.wallConcrete, roofWeath, 1.25, 0.48, roofAlpha);
          if (k < 0.6) {
            const ryBase = ws.height + 0.22 + ry;
            // Corner stairwell penthouse box (visible on every WuGan workshop in both aerial photos!)
            this.drawMesh(this.meshBox, M4.trs(baseW[0]+rx - wSx*0.36, ryBase, baseW[2]+rz - wSz*0.26, 7.2, 3.2, 5.4), C.wallConcrete, 0.10, 0, 3);
            // Rooftop FRP white scrubber towers & stainless exhaust manifolds
            const isBigScrub = (wsId === 'ws5' && wg.tag === '501') || wsId === 'ws2' || wsId === 'ws3';
            const numScrub = isBigScrub ? 6 : 4;
            for (let si = 0; si < numScrub; si++) {
              const frac = (si + 0.5) / numScrub;
              const sxPos = baseW[0] + rx - wSx*0.24 + frac * wSx * 0.54;
              const szOff = ((si % 2) === 0 ? -1 : 1) * Math.min(3.2, wSz * 0.22);
              const sh = (isBigScrub ? 4.4 : 3.4) + (si % 3) * 0.85;
              const sr = isBigScrub ? 1.05 : 0.78;
              this.drawMesh(this.meshVessel, M4.trs(sxPos, ryBase, baseW[2] + rz + szOff, sr, sh, sr), [0.90, 0.92, 0.94, 1], 0.45, 0, 7);
              this.drawMesh(this.meshCyl, M4.trs(sxPos + 0.5, ryBase + sh - 0.5, baseW[2] + rz + szOff, 0.28, 2.4, 0.28), [0.86, 0.88, 0.91, 1], 0.55);
            }
            this.drawMesh(this.meshBox, M4.trs(baseW[0] + rx + 2, ryBase + 0.45, baseW[2] + rz, wSx * 0.54, 0.75, 0.95), [0.76, 0.80, 0.84, 1], 0.50);
          }
        }
      }
      // Subtle exhaust vapor on 501 roof scrubbers (visible in Photo 2!)
      if (wsId === 'ws5' && k < 0.35) {
        this.drawSteamPlume(ws.x0 + 18, ws.height + 5.5, ws.z0 + 8, timeSec, 0.52, false);
      }
      // Exterior stainless process skid on south side of ws2 & ws5
      if ((wsId === 'ws2' || wsId === 'ws5') && k < 0.35) {
        const ew = this.toWorld(ws.x0 + 26, 0.2, ws.z0 - 2.4, 1, true);
        for (let i = 0; i < 4; i++) {
          this.drawMesh(this.meshVessel, M4.trs(ew[0] + i * 3.8, 0.25, ew[2], 1.05, 4.0, 1.05), [0.80, 0.84, 0.88, 1], 0.65, 0, 7);
        }
      }
    }

    // Corrected V1.0 Open Steel-Frame Workshop (Style 2: classic — 100% photo-verified geometry + rooftop scrubbers!)
    drawClassicWorkshop(wsId, ws) {
      const k = this.getBldgExplode(wsId);
      const isSliced = (this.floorFilter !== 'all');
      const ac = hexToRgba(ws.color, 0.92);
      const slabC = hexToRgba(ws.color, 0.16);
      const colC = [0.42, 0.56, 0.74, 0.74];
      const wings = this.getWorkshopWings(wsId, ws);

      if (wsId === 'ws5') {
        const cw = this.toWorld(ws.x0 + 18, 0.12, ws.z0 + 20.5, 1, true);
        this.drawMesh(this.meshBox, M4.trs(cw[0], 0.12, cw[2], 34, 0.12, 13), [0.16, 0.42, 0.62, 0.28], 0.15, 0.12);
        for (let i = 0; i < 4; i++) {
          this.drawMesh(this.meshVessel, M4.trs(cw[0] - 11 + i * 6.8, 0.28, cw[2], 1.4, 4.6, 1.4), [0.22, 0.72, 0.94, 0.85], 0.55, 0.20);
        }
      }

      for (const wg of wings) {
        const wSx = wg.x2 - wg.x1, wSz = wg.z2 - wg.z1;
        const baseW = this.toWorld((wg.x1 + wg.x2)/2, 0.08, (wg.z1 + wg.z2)/2, 1, true);
        for (const fl of ws.floors) {
          if (isSliced && Number(this.floorFilter) !== fl.id) continue;
          const [ex, ey, ez] = this.getExplodeOffset(wsId, fl.id, false);
          const fx = baseW[0] + ex, fy = fl.elev + 0.08 + ey, fz = baseW[2] + ez;
          this.drawMesh(this.meshBox, M4.trs(fx, fy, fz, wSx, 0.16, wSz), slabC, 0.15, 0.12);
          this.drawMesh(this.meshBox, M4.trs(fx, fy + 0.04, fz + wSz/2, wSx, 0.22, 0.24), ac, 0.2, 0.42);
          this.drawMesh(this.meshBox, M4.trs(fx, fy + 0.04, fz - wSz/2, wSx, 0.22, 0.24), ac, 0.2, 0.42);
          this.drawMesh(this.meshBox, M4.trs(fx - wSx/2, fy + 0.04, fz, 0.24, 0.22, wSz), ac, 0.2, 0.42);
          this.drawMesh(this.meshBox, M4.trs(fx + wSx/2, fy + 0.04, fz, 0.24, 0.22, wSz), ac, 0.2, 0.42);

          const fh = ws.height / 4.0;
          const cols = Math.max(2, Math.round(wSx / 12));
          for (let ix = 0; ix <= cols; ix++) {
            const cx = fx - wSx/2 + (ix / cols) * wSx;
            for (const cz of [fz - wSz/2, fz + wSz/2]) {
              this.drawMesh(this.meshBox, M4.trs(cx, fy, cz, 0.34, fh, 0.34), colC, 0.4, 0.08);
            }
          }
        }
        if (!isSliced) {
          const [rx, ry, rz] = this.getExplodeOffset(wsId, 4, true);
          const ryTop = ws.height + 0.08 + ry;
          const rc = hexToRgba(ws.color, 0.72);
          this.drawMesh(this.meshBox, M4.trs(baseW[0]+rx, ryTop, baseW[2]+rz + wSz/2, wSx, 0.26, 0.26), rc, 0.3, 0.35);
          this.drawMesh(this.meshBox, M4.trs(baseW[0]+rx, ryTop, baseW[2]+rz - wSz/2, wSx, 0.26, 0.26), rc, 0.3, 0.35);
          this.drawMesh(this.meshBox, M4.trs(baseW[0]+rx - wSx/2, ryTop, baseW[2]+rz, 0.26, 0.26, wSz), rc, 0.3, 0.35);
          this.drawMesh(this.meshBox, M4.trs(baseW[0]+rx + wSx/2, ryTop, baseW[2]+rz, 0.26, 0.26, wSz), rc, 0.3, 0.35);
          // Matching holographic rooftop FRP scrubbers so silhouette matches 100% with real aerial photos!
          if (k < 0.6) {
            const isBigScrub = (wsId === 'ws5' && wg.tag === '501') || wsId === 'ws2' || wsId === 'ws3';
            const numScrub = isBigScrub ? 6 : 4;
            for (let si = 0; si < numScrub; si++) {
              const sxPos = baseW[0] + rx - wSx*0.24 + ((si + 0.5) / numScrub) * wSx * 0.54;
              const szOff = ((si % 2) === 0 ? -1 : 1) * Math.min(3.2, wSz * 0.22);
              const sh = (isBigScrub ? 4.4 : 3.4) + (si % 3) * 0.85;
              this.drawMesh(this.meshVessel, M4.trs(sxPos, ryTop + 0.1, baseW[2] + rz + szOff, isBigScrub ? 1.0 : 0.75, sh, isBigScrub ? 1.0 : 0.75), [0.35, 0.78, 0.94, 0.78], 0.5, 0.22);
            }
          }
        }
      }
    }

    // Photorealistic 41-检测楼 + Entrance Portico + West Canopy + 3 Flags + South Gatehouse!
    drawSimLabBuilding(lab, C) {
      const k = this.getBldgExplode('LAB-41');
      const sx = lab.x2 - lab.x1, sz = lab.z2 - lab.z1;
      const w = this.toWorld((lab.x1 + lab.x2)/2, 0.17, (lab.z1 + lab.z2)/2, 1, true);
      const charcoal = [0.22, 0.25, 0.29, 1.0];
      const glassEmerald = [0.14, 0.32, 0.29, 1.0];
      this.drawShadow(w[0], w[2], sx + 2, sz + 2, lab.h);

      for (let fl = 1; fl <= 5; fl++) {
        const [ex, ey, ez] = this.getExplodeOffset('LAB-41', fl, false);
        const fx = w[0] + ex, fy = 0.17 + (fl - 1) * 4.2 + ey, fz = w[2] + ez;
        this.drawMesh(this.meshBox, M4.trs(fx, fy, fz, sx - 1.2, 0.26, sz - 1.2), k > 0.08 ? C.slabExp : [0.76, 0.79, 0.82, 1], 0.1, 0, 5);

        if (k > 0.06 || !this.showClosedWalls) {
          for (let r = -1; r <= 1; r++) {
            for (let c = -2; c <= 2; c++) {
              const bx = fx + c * 9.2, bz = fz + r * 11.5;
              const col = (fl === 5) ? [0.16, 0.56, 0.72, 1] : [0.28, 0.44, 0.56, 1];
              this.drawMesh(this.meshBox, M4.trs(bx, fy + 0.26, bz, 6.2, 1.2, 2.8), col, 0.35);
            }
          }
        }

        const wallA = this.showClosedWalls ? Math.max(0.0, 1.0 - k * 1.45) : 0.0;
        if (wallA > 0.03) {
          const peel = k * 3.8;
          const gc = [glassEmerald[0], glassEmerald[1], glassEmerald[2], wallA];
          const fc = [charcoal[0], charcoal[1], charcoal[2], wallA];
          this.drawMesh(this.meshBox, M4.trs(fx, fy, fz + sz/2 - 0.5 + peel, sx - 2.2, 4.1, 0.35), gc, 0.85, 0, 4);
          this.drawMesh(this.meshBox, M4.trs(fx, fy, fz - sz/2 + 0.5 - peel, sx - 2.2, 4.1, 0.35), gc, 0.85, 0, 4);
          this.drawMesh(this.meshBox, M4.trs(fx - sx/2 + 0.5 - peel, fy, fz, 0.35, 4.1, sz - 2.2), gc, 0.85, 0, 4);
          this.drawMesh(this.meshBox, M4.trs(fx + sx/2 - 0.5 + peel, fy, fz, 0.35, 4.1, sz - 2.2), gc, 0.85, 0, 4);
          for (const px of [-sx/2 + 0.65, -sx/4, 0, sx/4, sx/2 - 0.65]) {
            this.drawMesh(this.meshBox, M4.trs(fx + px, fy, fz + sz/2 + peel, 1.25, 4.2, 1.25), fc, 0.14, 0, 3);
            this.drawMesh(this.meshBox, M4.trs(fx + px, fy, fz - sz/2 - peel, 1.25, 4.2, 1.25), fc, 0.14, 0, 3);
          }
          for (const pz of [-sz/4, 0, sz/4]) {
            this.drawMesh(this.meshBox, M4.trs(fx - sx/2 - peel, fy, fz + pz, 1.25, 4.2, 1.25), fc, 0.14, 0, 3);
            this.drawMesh(this.meshBox, M4.trs(fx + sx/2 + peel, fy, fz + pz, 1.25, 4.2, 1.25), fc, 0.14, 0, 3);
          }
        }
      }

      // Roof: Open Charcoal Pergola Crown + 5-Bay Dark Slate Ribbed Skylight Atrium + East Pergola Grid + HVAC!
      const [rx, ry, rz] = this.getExplodeOffset('LAB-41', 5, true);
      const rA = Math.max(0.18, 1.0 - k * 0.78);
      const topY = 0.17 + 21.0 + ry;
      const fcR = [charcoal[0], charcoal[1], charcoal[2], rA];
      this.drawMesh(this.meshBox, M4.trs(w[0]+rx, topY - 0.3, w[2]+rz, sx - 1.0, 0.32, sz - 1.0), [0.32, 0.35, 0.39, rA], 0.10, 0, 5);
      const crownH = 2.8;
      this.drawMesh(this.meshBox, M4.trs(w[0]+rx, topY + crownH - 0.8, w[2]+rz + sz/2, sx + 0.6, 0.95, 1.1), fcR, 0.14, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(w[0]+rx, topY + crownH - 0.8, w[2]+rz - sz/2, sx + 0.6, 0.95, 1.1), fcR, 0.14, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(w[0]+rx - sx/2, topY + crownH - 0.8, w[2]+rz, 1.1, 0.95, sz + 0.6), fcR, 0.14, 0, 3);
      this.drawMesh(this.meshBox, M4.trs(w[0]+rx + sx/2, topY + crownH - 0.8, w[2]+rz, 1.1, 0.95, sz + 0.6), fcR, 0.14, 0, 3);
      for (let bx = -sx/2 + 4.5; bx <= sx/2 - 4.5; bx += 6.0) {
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx + bx, topY, w[2]+rz + sz/2, 0.9, crownH, 0.9), fcR, 0.12);
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx + bx, topY, w[2]+rz - sz/2, 0.9, crownH, 0.9), fcR, 0.12);
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx + bx, topY + crownH - 0.6, w[2]+rz + sz/2 - 4.0, 0.55, 0.65, 8.0), fcR, 0.12);
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx + bx, topY + crownH - 0.6, w[2]+rz - sz/2 + 4.0, 0.55, 0.65, 8.0), fcR, 0.12);
      }
      for (let bz = -sz/2 + 5; bz <= sz/2 - 5; bz += 6.0) {
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx + sx/2 - 5.5, topY + crownH - 0.6, w[2]+rz + bz, 11.0, 0.65, 0.55), fcR, 0.12);
      }
      // 5-Bay Dark Slate-Blue Ribbed Skylight Atrium (clearly visible from straight above in Photo 1 & 2!)
      this.drawMesh(this.meshBox, M4.trs(w[0]+rx - 5.2, topY, w[2]+rz, sx * 0.56, 2.4, sz * 0.58), [0.24, 0.28, 0.34, rA], 0.35, 0, 3);
      for (let rib = -2; rib <= 2; rib++) {
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx - 5.2 + rib * 5.6, topY + 2.4, w[2]+rz, 4.9, 0.55, sz * 0.54), [0.30, 0.38, 0.46, rA], 0.72, 0, 4);
      }
      for (let hi = 0; hi < 5; hi++) {
        this.drawMesh(this.meshBox, M4.trs(w[0]+rx + 14.5, topY + 0.1, w[2]+rz - 10 + hi * 5.0, 2.4, 1.5, 1.8), [0.80, 0.83, 0.86, rA], 0.42);
      }

      if (k < 0.45) {
        // White Sculptural Slanted-Wing Portico + Green Roof Garden (South face)
        const portZ = w[2] + sz/2 + 3.2, portX = w[0] - 4.0;
        const whitePort = [0.93, 0.94, 0.95, 1.0];
        this.drawMesh(this.meshBox, M4.trs(portX - 7.8, 0.17, portZ, 2.0, 5.4, 5.6, 0, 0.22), whitePort, 0.12);
        this.drawMesh(this.meshBox, M4.trs(portX + 7.8, 0.17, portZ, 2.0, 5.4, 5.6, 0, -0.22), whitePort, 0.12);
        this.drawMesh(this.meshBox, M4.trs(portX, 4.9, portZ, 17.8, 1.25, 6.2), whitePort, 0.14);
        this.drawMesh(this.meshBox, M4.trs(portX, 6.12, portZ, 16.6, 0.55, 5.2), [0.46, 0.54, 0.22, 1.0], 0.04, 0, 2);
        this.drawMesh(this.meshBox, M4.trs(portX, 0.20, w[2] + sz/2 + 0.3, 8.2, 3.8, 0.5), [0.16, 0.24, 0.26, 1.0], 0.80);

        // Dark-gray West Covered Canopy Walkway along West wall of 41-检测楼 (Photo 2!)
        this.drawMesh(this.meshBox, M4.trs(w[0] - sx/2 - 2.6, 3.4, w[2] + 4.0, 4.8, 0.35, 22.0), [0.28, 0.32, 0.36, 1], 0.35);

        // Front Oval Lawn Island + Shrubs + 3 Flagpoles (South-East corner — Photo 2!)
        const islandZ = w[2] + sz/2 + 10.5;
        this.drawMesh(this.meshBox, M4.trs(portX + 2.5, 0.18, islandZ, 28.0, 0.16, 7.0), [0.34, 0.49, 0.16, 1.0], 0.04, 0, 2);
        this.drawTree(lab.x1 + 16, lab.z1 - 10.5, 0.65, 'shrub');
        this.drawTree(lab.x1 + 24, lab.z1 - 10.5, 0.72, 'cypress');
        this.drawTree(lab.x1 + 32, lab.z1 - 10.5, 0.62, 'shrub');

        const flagColors = [[0.92, 0.94, 0.96, 1], [0.86, 0.14, 0.14, 1], [0.92, 0.76, 0.12, 1]];
        for (let fi = 0; fi < 3; fi++) {
          const fxP = w[0] + 10.0 + fi * 2.2, fzP = islandZ + 5.6;
          const fh = (fi === 1) ? 12.2 : 11.0;
          this.drawMesh(this.meshCyl, M4.trs(fxP, 0.2, fzP, 0.09, fh, 0.09), [0.86, 0.89, 0.92, 1], 0.85);
          this.drawMesh(this.meshBox, M4.trs(fxP + 1.15, fh - 1.3, fzP, 2.2, 1.35, 0.08, 0.16), flagColors[fi], 0.08, 0.06);
        }

        // Dark Charcoal South Gatehouse (门卫室 — Photo 1 & 2!)
        const gw = this.toWorld(162, 0.18, 12.0, 1, true);
        this.drawShadow(gw[0], gw[2], 14.0, 4.4, 4.2);
        this.drawMesh(this.meshBox, M4.trs(gw[0], 0.18, gw[2], 14.0, 3.8, 4.2), charcoal, 0.15, 0, 3);
        this.drawMesh(this.meshBox, M4.trs(gw[0], 1.1, gw[2] + 2.14, 10.8, 1.8, 0.12), glassEmerald, 0.85, 0, 4);
      }
    }

    // Photorealistic 26-罐区 Bunds, Ω Pipe Bridge, 8 Loading Arms, Tanker Trucks & North Gate (1:1 Photo 3!)
    drawSimTankFarmInfrastructure(C) {
      const dikeStyles = {
        'DK-NH3':  [0.64, 0.66, 0.68, 1.0], // Far West concrete bund under 3 horizontal NH3 tanks
        'DK-ACID': [0.18, 0.42, 0.30, 1.0], // Emerald-green epoxy floor under 6×500m³ (3×2: 2 white + 4 olive FRP)
        'DK-CLSO': [0.76, 0.62, 0.44, 1.0], // Ochre/green epoxy under 3×200m³ gray + 1×100m³ white
        'DK-SOLV': [0.72, 0.70, 0.65, 1.0], // Light concrete/epoxy under 5 white + 1 brown 100m³ solvents
      };
      for (const dk of this.data.zones.tankDikes) {
        const sx = dk.x2 - dk.x1, sz = dk.z2 - dk.z1;
        const w = this.toWorld((dk.x1 + dk.x2)/2, 0.18, (dk.z1 + dk.z2)/2, 1, true);
        this.drawMesh(this.meshBox, M4.trs(w[0], 0.18, w[2], sx, 0.18, sz), dikeStyles[dk.id] || C.concretePad, 0.08, 0, 5);
        // Left half of DK-CLSO (under 2 gray ClSO3H tanks) has dark green epoxy like Photo 3!
        if (dk.id === 'DK-CLSO') {
          this.drawMesh(this.meshBox, M4.trs(w[0] - sx*0.25, 0.20, w[2], sx*0.48, 0.18, sz - 0.6), [0.22, 0.43, 0.32, 1.0], 0.08, 0, 5);
        }
        const dh = 1.45, dt = 0.45, wc = [0.80, 0.82, 0.84, 1.0];
        this.drawMesh(this.meshBox, M4.trs(w[0], 0.20, w[2] + sz/2, sx, dh, dt), wc, 0.08, 0, 3);
        this.drawMesh(this.meshBox, M4.trs(w[0], 0.20, w[2] - sz/2, sx, dh, dt), wc, 0.08, 0, 3);
        this.drawMesh(this.meshBox, M4.trs(w[0] - sx/2, 0.20, w[2], dt, dh, sz), wc, 0.08, 0, 3);
        this.drawMesh(this.meshBox, M4.trs(w[0] + sx/2, 0.20, w[2], dt, dh, sz), wc, 0.08, 0, 3);
      }

      // Bright yellow-beige turning yard (left) + worn concrete 8-bay loading pad (right) + parked chemical tanker trucks!
      const apW = this.toWorld(41.5, 0.17, 256.0, 1, true);
      this.drawMesh(this.meshBox, M4.trs(apW[0] - 16, 0.17, apW[2], 32, 0.14, 21.0), [0.76, 0.73, 0.56, 1.0], 0.06, 0, 5);
      this.drawMesh(this.meshBox, M4.trs(apW[0] + 16, 0.17, apW[2], 34, 0.14, 21.0), [0.56, 0.59, 0.60, 1.0], 0.06, 0, 5);
      this.drawTankerTruck(50.0, 250.5, [0.78, 0.18, 0.16, 1]);
      this.drawTankerTruck(56.5, 250.5, [0.16, 0.34, 0.62, 1]);

      // Long Double-Deck Elevated Pipe Rack across Front of ALL 4 Bunds (z = 267.5 — Photo 3!)
      const prW = this.toWorld(41.5, 0.18, 267.5, 1, true);
      for (let px = 11; px <= 73; px += 5.6) {
        const sw = this.toWorld(px, 0.18, 267.5, 1, true);
        this.drawMesh(this.meshBox, M4.trs(sw[0], 0.18, sw[2] - 1.1, 0.28, 5.2, 0.28), C.steel, 0.55);
        this.drawMesh(this.meshBox, M4.trs(sw[0], 0.18, sw[2] + 1.1, 0.28, 5.2, 0.28), C.steel, 0.55);
        this.drawMesh(this.meshBox, M4.trs(sw[0], 3.4, sw[2], 0.26, 0.24, 2.6), C.steel, 0.55);
        this.drawMesh(this.meshBox, M4.trs(sw[0], 4.9, sw[2], 0.26, 0.24, 2.6), C.steel, 0.55);
      }
      const deckPipes = [
        [3.65, -0.8, [0.82, 0.85, 0.88, 1]], [3.65, -0.2, [0.85, 0.72, 0.18, 1]],
        [3.65,  0.4, [0.76, 0.80, 0.84, 1]], [3.65,  0.9, [0.22, 0.66, 0.42, 1]],
        [5.15, -0.7, [0.84, 0.87, 0.90, 1]], [5.15,  0.0, [0.78, 0.81, 0.85, 1]], [5.15, 0.7, [0.86, 0.88, 0.91, 1]],
      ];
      for (const [py, dz, col] of deckPipes) {
        this.drawMesh(this.meshBox, M4.trs(prW[0], py, prW[2] + dz, 64, 0.22, 0.22), col, 0.72);
      }
      // Iconic Tall Ω-Shaped Thermal Expansion Pipe Bridge over Center Aisle (Photo 3!)
      const omW = this.toWorld(47.0, 5.1, 267.5, 1, true);
      for (const ox of [-2.4, 2.4]) this.drawMesh(this.meshBox, M4.trs(omW[0] + ox, 5.1, omW[2], 0.36, 4.6, 0.36), [0.84, 0.87, 0.90, 1], 0.75);
      this.drawMesh(this.meshBox, M4.trs(omW[0], 9.5, omW[2], 5.2, 0.36, 0.36), [0.84, 0.87, 0.90, 1], 0.75);

      const ngW = this.toWorld(78, 0.18, 311, 1, true);
      this.drawMesh(this.meshBox, M4.trs(ngW[0], 0.22, ngW[2], 12.0, 1.7, 0.45), [0.16, 0.19, 0.22, 1], 0.55);
      this.drawMesh(this.meshBox, M4.trs(ngW[0] + 8.0, 0.18, ngW[2] - 1.2, 4.2, 3.6, 3.6), [0.34, 0.37, 0.41, 1], 0.15, 0, 3);
    }

    buildPipePaths() {
      const paths = [];
      let idx = 0;
      for (const p of this.data.pipes) {
        const a = this.eqMap[p.from], b = this.eqMap[p.to];
        if (!a || !b) continue;
        const ay = a.y + Math.min(a.sy * 0.6, 3.0);
        const by = b.y + Math.min(b.sy * 0.6, 3.0);
        const ry = 6.6 + (idx % 4) * 0.42;
        idx++;
        let pts;
        if (p.rack === 'west') pts = [[a.x, ay, a.z], [83.2, ry, a.z], [83.2, ry, b.z], [b.x, ry, b.z], [b.x, by, b.z]];
        else if (p.rack === 'east') pts = [[a.x, ay, a.z], [a.x, ry, 228], [156.8, ry, 228], [156.8, ry, b.z], [b.x, ry, b.z], [b.x, by, b.z]];
        else if (p.rack === 'north') pts = [[a.x, ay, a.z], [a.x, ry, 228], [b.x, ry, 228], [b.x, ry, b.z], [b.x, by, b.z]];
        else if (p.rack === 'mid') pts = [[a.x, ay, a.z], [a.x, ry, 165], [b.x, ry, 165], [b.x, ry, b.z], [b.x, by, b.z]];
        else pts = [[a.x, ay, a.z], [a.x, ry, 106], [b.x, ry, 106], [b.x, ry, b.z], [b.x, by, b.z]];
        paths.push({ pipe: p, pts });
      }
      return paths;
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(100, Math.floor(rect.width));
      this.h = Math.max(100, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.hud.width = Math.floor(this.w * dpr);
      this.hud.height = Math.floor(this.h * dpr);
      this.dpr = dpr;
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    setPreset(name) {
      const presets = {
        plant:     { target: [2, 6, 8],      yaw:  0.02, pitch: 0.56, dist: 318 }, // Full-Site Aerial Photo View!
        labGate:   { target: [54, 10, 114],  yaw:  0.46, pitch: 0.34, dist: 118 }, // 41-检测楼 + 南大门
        tankDetail:{ target: [-74, 6, -108], yaw:  0.02, pitch: 0.42, dist: 84  }, // 26-罐区近景
        northCore: { target: [-10, 6, -108], yaw:  0.02, pitch: 0.54, dist: 170 },
        wsCore:    { target: [66, 10, -12],  yaw:  0.32, pitch: 0.40, dist: 112 },
        ws1:       { target: [67, 12, -39],  yaw:  0.32, pitch: 0.36, dist: 82 },
        ws2:       { target: [71, 12, 22],   yaw:  0.32, pitch: 0.36, dist: 86 },
        ws3:       { target: [-2, 12, -39],  yaw: -0.30, pitch: 0.38, dist: 86 },
        ws4:       { target: [-2, 12, 76],   yaw: -0.30, pitch: 0.38, dist: 82 },
        ws5:       { target: [-2, 12, 123],  yaw: -0.38, pitch: 0.38, dist: 94 },
        tank:      { target: [-74, 6, -108], yaw:  0.02, pitch: 0.42, dist: 84 },
        utility:   { target: [-1, 6, 23],    yaw: -0.30, pitch: 0.46, dist: 76 },
        wwtp:      { target: [26, 6, -112],  yaw: -0.22, pitch: 0.52, dist: 118 },
        warehouse: { target: [-74, 8, -10],  yaw: -0.32, pitch: 0.46, dist: 145 },
        lab:       { target: [66, 11, 118],  yaw:  0.42, pitch: 0.34, dist: 102 },
      };
      const p = presets[name];
      if (!p) return;
      this.goalTarget = [...p.target];
      this.goalYaw = p.yaw;
      this.goalPitch = p.pitch;
      this.goalDist = p.dist;
    }

    focusEquipment(eqId) {
      const eq = this.eqMap[eqId];
      if (!eq) return;
      const bId = this.getEqBldgId(eq);
      const fixedY = !bId;
      const wp = this.toWorld(eq.x, eq.y + Math.min(eq.sy * 0.5, 6), eq.z, eq.floor, fixedY, bId);
      this.goalTarget = wp;
      this.goalDist = (eq.kind === 'warehouse' || eq.kind === 'aux_bldg' || eq.kind === 'pool') ? 88 : 34;
      this.selectedId = eqId;
    }

    bindEvents() {
      let dragging = false, btn = 0, lx = 0, ly = 0, moved = 0;
      const el = this.hud;
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('mousedown', e => { dragging = true; btn = e.button; lx = e.clientX; ly = e.clientY; moved = 0; });
      window.addEventListener('mousemove', e => {
        const rect = el.getBoundingClientRect();
        const mx = e.clientX - rect.left, my = e.clientY - rect.top;
        if (!dragging) {
          this.hoveredBldgBadge = this.pickBldgBadge(mx, my);
          this.hoveredId = this.hoveredBldgBadge ? null : this.pickScreen(mx, my);
          el.style.cursor = (this.hoveredBldgBadge || this.hoveredId) ? 'pointer' : 'grab';
          return;
        }
        const dx = e.clientX - lx, dy = e.clientY - ly;
        lx = e.clientX; ly = e.clientY; moved += Math.hypot(dx, dy);
        if (btn === 0 && !e.shiftKey) {
          this.goalYaw -= dx * 0.0065;
          this.goalPitch = Math.max(0.08, Math.min(1.48, this.goalPitch + dy * 0.0055));
        } else {
          const panScale = this.dist * 0.0014;
          const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
          this.goalTarget[0] -= (dx * cy - dy * sy * Math.sin(this.pitch)) * panScale;
          this.goalTarget[2] -= (dx * sy + dy * cy * Math.sin(this.pitch)) * panScale;
          this.goalTarget[1] = Math.max(0, Math.min(75, this.goalTarget[1] + dy * panScale * 0.65));
        }
      });
      window.addEventListener('mouseup', e => {
        if (dragging && moved < 6 && btn === 0) {
          const rect = el.getBoundingClientRect();
          const mx = e.clientX - rect.left, my = e.clientY - rect.top;
          const badgeHit = this.pickBldgBadge(mx, my);
          if (badgeHit) {
            if (this.explodedTarget === badgeHit && this.explodeGoal > 0.1) this.setExplodeBuilding(null, 0, null, false);
            else this.setExplodeBuilding(badgeHit, 1.0, null, true);
          } else {
            const hit = this.pickScreen(mx, my);
            if (hit) { this.selectedId = hit; if (this.onSelect) this.onSelect(hit); }
          }
        }
        dragging = false;
      });
      el.addEventListener('dblclick', e => {
        const rect = el.getBoundingClientRect();
        const hit = this.pickScreen(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) { this.focusEquipment(hit); if (this.onSelect) this.onSelect(hit); }
      });
      el.addEventListener('wheel', e => {
        e.preventDefault();
        this.goalDist = Math.max(16, Math.min(560, this.goalDist * (e.deltaY > 0 ? 1.1 : 0.91)));
      }, { passive: false });

      let tMode = 'none', tLx = 0, tLy = 0, tMoved = 0, tPinchD = 0, tTapTime = 0;
      el.addEventListener('touchstart', e => {
        if (e.touches.length === 1) {
          tMode = 'orbit'; tLx = e.touches[0].clientX; tLy = e.touches[0].clientY; tMoved = 0;
        } else if (e.touches.length === 2) {
          tMode = 'pinch';
          tPinchD = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          tLx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          tLy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          tMoved = 99;
        }
      }, { passive: true });
      el.addEventListener('touchmove', e => {
        e.preventDefault();
        if (tMode === 'orbit' && e.touches.length === 1) {
          const dx = e.touches[0].clientX - tLx, dy = e.touches[0].clientY - tLy;
          tLx = e.touches[0].clientX; tLy = e.touches[0].clientY; tMoved += Math.hypot(dx, dy);
          this.goalYaw -= dx * 0.008;
          this.goalPitch = Math.max(0.08, Math.min(1.48, this.goalPitch + dy * 0.0065));
        } else if (tMode === 'pinch' && e.touches.length === 2) {
          const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          if (tPinchD > 10) this.goalDist = Math.max(16, Math.min(560, this.goalDist * (tPinchD / d)));
          const dx = mx - tLx, dy = my - tLy;
          const panScale = this.dist * 0.0014;
          const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
          this.goalTarget[0] -= (dx * cy - dy * sy * Math.sin(this.pitch)) * panScale;
          this.goalTarget[2] -= (dx * sy + dy * cy * Math.sin(this.pitch)) * panScale;
          tPinchD = d; tLx = mx; tLy = my;
        }
      }, { passive: false });
      el.addEventListener('touchend', e => {
        if (tMode === 'orbit' && tMoved < 10 && e.changedTouches.length === 1) {
          const rect = el.getBoundingClientRect();
          const mx = e.changedTouches[0].clientX - rect.left, my = e.changedTouches[0].clientY - rect.top;
          const badgeHit = this.pickBldgBadge(mx, my);
          if (badgeHit) {
            if (this.explodedTarget === badgeHit && this.explodeGoal > 0.1) this.setExplodeBuilding(null, 0, null, false);
            else this.setExplodeBuilding(badgeHit, 1.0, null, true);
          } else {
            const hit = this.pickScreen(mx, my);
            const now = performance.now();
            if (hit) {
              this.selectedId = hit; if (this.onSelect) this.onSelect(hit);
              if (now - tTapTime < 340) this.focusEquipment(hit);
            }
            tTapTime = now;
          }
        }
        if (e.touches.length === 0) tMode = 'none';
      }, { passive: true });
    }

    pickBldgBadge(mx, my) {
      if (!this.lastBadgeList) return null;
      for (const b of this.lastBadgeList) {
        if (Math.hypot(mx - b.x, my - b.y) <= 16) return b.id;
      }
      return null;
    }

    pickScreen(mx, my) {
      if (!this.lastHitList) return null;
      let best = null, bestD = 1e9;
      for (const h of this.lastHitList) {
        const d = Math.hypot(mx - h.x, my - h.y);
        if (d < h.r && h.depth < bestD) { best = h.id; bestD = h.depth; }
      }
      return best;
    }

    isAreaShown(area) { return this.areaFilter === 'all' || this.areaFilter === area; }

    isEqVisible(eq) {
      if (!this.isAreaShown(eq.area)) return false;
      if (this.floorFilter !== 'all' && this.data.workshops[eq.area] && Number(this.floorFilter) !== eq.floor) return false;
      if (this.renderMode === 'sim3d' && this.showClosedWalls) {
        const bId = this.getEqBldgId(eq);
        if (bId && this.data.workshops[bId] && this.getBldgExplode(bId) < 0.05 && this.floorFilter === 'all') {
          if (eq.id !== this.selectedId && (this.sim.eqState[eq.id]?.status !== 'alarm')) return false;
        }
      }
      return true;
    }

    render(timeSec) {
      const gl = this.gl;
      const sim3d = (this.renderMode === 'sim3d');

      const lerp = 0.14;
      this.yaw += (this.goalYaw - this.yaw) * lerp;
      this.pitch += (this.goalPitch - this.pitch) * lerp;
      this.dist += (this.goalDist - this.dist) * lerp;
      for (let i = 0; i < 3; i++) this.target[i] += (this.goalTarget[i] - this.target[i]) * lerp;

      for (const b of EXPLODABLE_BUILDINGS) {
        const want = (this.explodedTarget === 'all' || this.explodedTarget === b.id) ? this.explodeGoal : 0.0;
        const cur = this.explodeProgress[b.id] || 0.0;
        this.explodeProgress[b.id] = Math.abs(want - cur) < 0.002 ? want : cur + (want - cur) * 0.14;
      }

      const eye = [
        this.target[0] + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist,
        this.target[1] + Math.sin(this.pitch) * this.dist,
        this.target[2] + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist
      ];
      const fovRad = 42 * Math.PI / 180;
      const aspect = this.w / Math.max(1, this.h);
      const proj = M4.perspective(fovRad, aspect, 1.0, 2200.0);
      const view = M4.lookAt(eye, this.target, [0, 1, 0]);
      const vp = M4.multiply(proj, view);

      if (sim3d) {
        gl.clearColor(0.68, 0.78, 0.86, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        let fx = this.target[0]-eye[0], fy = this.target[1]-eye[1], fz = this.target[2]-eye[2];
        const fl = Math.hypot(fx, fy, fz) || 1; fx/=fl; fy/=fl; fz/=fl;
        let rx = -fz, ry = 0, rz = fx;
        const rl = Math.hypot(rx, rz) || 1; rx/=rl; rz/=rl;
        const ux = ry*fz - rz*fy, uy = rz*fx - rx*fz, uz = rx*fy - ry*fx;
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(this.skyProg);
        gl.uniform3fv(this.skyU.fwd, [fx, fy, fz]);
        gl.uniform3fv(this.skyU.right, [rx, ry, rz]);
        gl.uniform3fv(this.skyU.up, [ux, uy, uz]);
        gl.uniform1f(this.skyU.thf, Math.tan(fovRad * 0.5));
        gl.uniform1f(this.skyU.asp, aspect);
        gl.bindVertexArray(this.skyVao);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.depthMask(true);
      } else {
        gl.clearColor(0.048, 0.074, 0.118, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      }

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(this.prog);
      gl.uniformMatrix4fv(this.uVP, false, vp);
      gl.uniform3fv(this.uEye, eye);
      gl.uniform1f(this.uSimMode, sim3d ? 1.0 : 0.0);

      const C = {
        lawn:         [0.34, 0.46, 0.18, 1.0],
        asphalt:      [0.26, 0.28, 0.31, 1.0],
        asphaltMuni:  [0.29, 0.31, 0.34, 1.0],
        concretePad:  [0.73, 0.74, 0.74, 1.0],
        wallConcrete: [0.76, 0.79, 0.83, 1.0],
        wallGray:     [0.66, 0.70, 0.74, 1.0],
        roofDeck:     [0.64, 0.63, 0.59, 1.0],
        roofSteel:    [0.70, 0.73, 0.76, 1.0],
        windowDark:   [0.15, 0.21, 0.27, 1.0],
        steel:        [0.46, 0.52, 0.58, 1.0],
        slab:         [0.68, 0.71, 0.74, 1.0],
        slabExp:      [0.82, 0.86, 0.90, 0.94],
        waterDark:    [0.11, 0.16, 0.21, 0.92],
        waterBio:     [0.34, 0.38, 0.31, 0.90],
        waterBlue:    [0.16, 0.48, 0.58, 0.88],
      };

      const showA = a => this.isAreaShown(a);
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 6.5);
      // Angle of 连心路 (East Municipal Road — NW-to-SE trapezoid!)
      const eastRoadAng = Math.atan2(44.0, 310.0); // ~0.141 rad

      // ============================================================
      // 1. GROUND TERRAIN, TRAPEZOIDAL CAMPUS, ROADS & NEIGHBORS
      // ============================================================
      if (sim3d) {
        // Vast Hunan red-brown earth surrounding the industrial base (matches both full aerial photos!)
        this.drawMesh(this.meshBox, M4.trs(0, -0.55, 0, 760, 0.42, 760), [0.58, 0.38, 0.25, 1], 0.04, 0, 6);

        // Campus concrete/earth industrial apron + manicured green lawn in front of 41-检测楼
        this.drawMesh(this.meshBox, M4.trs(-8, -0.14, 0, 224, 0.16, 314), [0.64, 0.62, 0.56, 1], 0.06, 0, 5);
        // Manicured green lawn around 41-检测楼 (South & East courtyard!)
        const lW = this.toWorld(196, -0.05, 36, 1, true);
        this.drawMesh(this.meshBox, M4.trs(lW[0], -0.05, lW[2], 82, 0.14, 56), C.lawn, 0.04, 0, 2);
        // Green landscape strip between East Main Road and 41-检测楼 / Workshops
        const stripW = this.toWorld(154, -0.02, 130, 1, true);
        this.drawMesh(this.meshBox, M4.trs(stripW[0], -0.02, stripW[2], 14, 0.10, 210), C.lawn, 0.04, 0, 2);

        // Internal & North/South Municipal Asphalt Roads (skip straight East road — we draw angled 连心路 below!)
        for (const r of this.data.zones.roads) {
          if (r.name.includes('连 心 路') || r.name.includes('东侧环道')) continue;
          const sx = r.x2 - r.x1, sz = r.z2 - r.z1;
          const w = this.toWorld((r.x1 + r.x2)/2, 0.03, (r.z1 + r.z2)/2, 1, true);
          const isMuni = (r.type === 'municipal');
          this.drawMesh(this.meshBox, M4.trs(w[0], isMuni ? 0.01 : 0.04, w[2], sx, 0.07, sz), isMuni ? C.asphaltMuni : C.asphalt, 0.06, 0, 1);
          if (isMuni) {
            const yL = 0.095;
            this.drawMesh(this.meshBox, M4.trs(w[0], yL, w[2] - 0.25, sx, 0.02, 0.22), [0.90, 0.72, 0.16, 1], 0.05);
            this.drawMesh(this.meshBox, M4.trs(w[0], yL, w[2] + 0.25, sx, 0.02, 0.22), [0.90, 0.72, 0.16, 1], 0.05);
            for (let lx = -sx/2 + 6; lx < sx/2 - 4; lx += 11) {
              this.drawMesh(this.meshBox, M4.trs(w[0] + lx, yL, w[2] - 3.6, 4.8, 0.02, 0.18), [0.92, 0.94, 0.96, 0.9], 0.05);
              this.drawMesh(this.meshBox, M4.trs(w[0] + lx, yL, w[2] + 3.6, 4.8, 0.02, 0.18), [0.92, 0.94, 0.96, 0.9], 0.05);
            }
          }
        }

        // ANGLED 连心路 (East Municipal Boulevard — exact NW-to-SE diagonal from Photo 1 & 2!)
        const eMidZ = 161, eMidX = eastFenceX(eMidZ) + 9.0;
        const erW = this.toWorld(eMidX, 0.02, eMidZ, 1, true);
        this.drawMesh(this.meshBox, M4.trs(erW[0], 0.02, erW[2], 15.0, 0.07, 348, eastRoadAng), C.asphaltMuni, 0.06, 0, 1);
        this.drawMesh(this.meshBox, M4.trs(erW[0], 0.095, erW[2], 0.45, 0.02, 344, eastRoadAng), [0.90, 0.72, 0.16, 1], 0.05);
        // Angled East Internal Perimeter Road inside fence
        const eInW = this.toWorld(eastFenceX(eMidZ) - 4.0, 0.04, eMidZ, 1, true);
        this.drawMesh(this.meshBox, M4.trs(eInW[0], 0.04, eInW[2], 6.5, 0.06, 306, eastRoadAng), C.asphalt, 0.06, 0, 1);

        // Neighboring Blue-Roofed Construction Sheds & Warehouse East of 连心路 (distinctive in Photo 1 & 2 top-right!)
        const nb1 = this.toWorld(228, 0.05, 272, 1, true);
        this.drawMesh(this.meshBox, M4.trs(nb1[0], 0.05, nb1[2], 7.5, 5.2, 46, eastRoadAng), [0.86, 0.88, 0.90, 1], 0.12);
        this.drawMesh(this.meshGable, M4.trs(nb1[0], 5.25, nb1[2], 46.4, 1.6, 8.2, eastRoadAng + Math.PI/2), [0.22, 0.46, 0.72, 1], 0.35);
        const nb2 = this.toWorld(262, 0.05, 196, 1, true);
        this.drawMesh(this.meshBox, M4.trs(nb2[0], 0.05, nb2[2], 24, 8.5, 18, eastRoadAng), [0.85, 0.87, 0.90, 1], 0.12);
        this.drawMesh(this.meshGable, M4.trs(nb2[0], 8.55, nb2[2], 24.4, 2.2, 18.4, eastRoadAng), [0.76, 0.79, 0.82, 1], 0.35, 0, 8);

        // White/Yellow Diagonal Hatched Fire-Lane along Entrance Avenue & Outside South Gate (Photo 1 & 2!)
        const sgIn = this.toWorld(154, 0.11, 28, 1, true);
        for (let gi = -12; gi <= 12; gi += 2.8) {
          this.drawMesh(this.meshBox, M4.trs(sgIn[0], 0.125, sgIn[2] + gi, 12, 0.02, 0.16,  0.72), [0.92, 0.88, 0.62, 0.75], 0.05);
          this.drawMesh(this.meshBox, M4.trs(sgIn[0], 0.125, sgIn[2] + gi, 12, 0.02, 0.16, -0.72), [0.92, 0.88, 0.62, 0.75], 0.05);
        }
        const sgOut = this.toWorld(150, 0.11, 5.5, 1, true);
        for (let gi = -10; gi <= 10; gi += 2.8) {
          this.drawMesh(this.meshBox, M4.trs(sgOut[0] + gi, 0.125, sgOut[2], 12, 0.02, 0.16,  0.72), [0.92, 0.88, 0.62, 0.75], 0.05);
          this.drawMesh(this.meshBox, M4.trs(sgOut[0] + gi, 0.125, sgOut[2], 12, 0.02, 0.16, -0.72), [0.92, 0.88, 0.62, 0.75], 0.05);
        }
        // Crisp white zebra crosswalk stripes on East Main Road (Photo 2!)
        for (const czCross of [42, 68, 102]) {
          const cw = this.toWorld(152, 0.12, czCross, 1, true);
          for (let xi = -4.2; xi <= 4.2; xi += 1.4) {
            this.drawMesh(this.meshBox, M4.trs(cw[0] + xi, 0.12, cw[2], 0.55, 0.02, 2.8), [0.94, 0.95, 0.96, 0.9], 0.05);
          }
        }
        // Parked cars near South Gate
        this.drawCar(160, 4.0, 0.0, [0.92, 0.94, 0.96, 1]);
        this.drawCar(160, 6.4, 0.0, [0.18, 0.22, 0.26, 1]);
        this.drawCar(160, 8.8, 0.0, [0.88, 0.90, 0.92, 1]);

        // Angled East Perimeter Fence + South/North Fence Pillars + Roadside Trees
        const fenceCol = [0.76, 0.78, 0.80, 1.0];
        for (let z = 14; z <= 310; z += 14) {
          const ex = eastFenceX(z);
          const pE = this.toWorld(ex, 0.1, z, 1, true);
          this.drawMesh(this.meshBox, M4.trs(pE[0], 0.1, pE[2], 0.55, 2.2, 0.55), fenceCol, 0.08);
          if (z % 28 === 14) {
            this.drawTree(ex + 2.4, z, 1.05, 'broad');
            this.drawTree(ex + 16.5, z + 6, 1.05, 'broad');
          }
        }
        for (let x = 14; x <= 236; x += 14) {
          if (Math.abs(x - 156) > 14) {
            const pS = this.toWorld(x, 0.1, 10, 1, true);
            this.drawMesh(this.meshBox, M4.trs(pS[0], 0.1, pS[2], 0.55, 2.2, 0.55), fenceCol, 0.08);
            if (x % 28 === 14) this.drawTree(x, 8.0, 0.92, 'broad');
          }
        }
      } else {
        // Style 2 (Corrected V1.0 Classic Dark Tech SCADA Base — same trapezoidal angled 连心路!)
        this.drawMesh(this.meshBox, M4.trs(0, -0.35, 0, 270, 0.32, 355), [0.075, 0.11, 0.17, 1], 0.12);
        const gridCol = [0.13, 0.24, 0.39, 0.55];
        for (let gx = -120; gx <= 120; gx += 20) this.drawMesh(this.meshBox, M4.trs(gx, -0.02, 0, 0.18, 0.03, 330), gridCol, 0, 0.15);
        for (let gz = -160; gz <= 160; gz += 20) this.drawMesh(this.meshBox, M4.trs(0, -0.02, gz, 240, 0.03, 0.18), gridCol, 0, 0.15);

        for (const r of this.data.zones.roads) {
          if (r.name.includes('连 心 路') || r.name.includes('东侧环道')) continue;
          const sx = r.x2 - r.x1, sz = r.z2 - r.z1;
          const w = this.toWorld((r.x1 + r.x2)/2, 0.02, (r.z1 + r.z2)/2, 1, true);
          this.drawMesh(this.meshBox, M4.trs(w[0], 0.02, w[2], sx, 0.05, sz), r.type === 'municipal' ? [0.14, 0.20, 0.30, 0.92] : [0.10, 0.16, 0.25, 0.90], 0.08);
        }
        // Angled glowing 连心路 & east fence in classic mode too!
        const erW = this.toWorld(eastFenceX(161) + 9.0, 0.02, 161, 1, true);
        this.drawMesh(this.meshBox, M4.trs(erW[0], 0.02, erW[2], 14.0, 0.06, 344, eastRoadAng), [0.14, 0.20, 0.30, 0.92], 0.08);
        const efW = this.toWorld(eastFenceX(161), 0.08, 161, 1, true);
        this.drawMesh(this.meshBox, M4.trs(efW[0], 0.08, efW[2], 0.38, 0.30, 306, eastRoadAng), [0.20, 0.56, 0.84, 0.65], 0.1, 0.35);
      }

      // ============================================================
      // 2. PHOTO-ACCURATE RESERVED PLOTS (RED-BROWN EARTH + FOUNDATION PIERS + BILLBOARD!)
      // ============================================================
      if (this.showContext) {
        for (const cb of this.data.zones.contextBuildings) {
          const sx = cb.x2 - cb.x1, sz = cb.z2 - cb.z1;
          const w = this.toWorld((cb.x1 + cb.x2)/2, 0.06, (cb.z1 + cb.z2)/2, 1, true);
          if (sim3d) {
            // Bare Hunan red-brown earth (just like East-middle & West-middle/SW in BOTH full aerial photos!)
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.06, w[2], sx, 0.12, sz), [0.62, 0.38, 0.24, 1], 0.04, 0, 6);
            if (cb.x1 > 150) {
              // Iconic Red/White WuGan Campus Billboard along south edge of East-Middle bare plot (Photo 1 & 2!)
              this.drawMesh(this.meshBox, M4.trs(w[0] - 12, 0.20, w[2] + sz/2 + 2.0, 18.0, 3.6, 0.45), [0.68, 0.14, 0.12, 1], 0.15);
              this.drawMesh(this.meshBox, M4.trs(w[0] - 19, 0.20, w[2] + sz/2 + 2.05, 4.2, 3.6, 0.48), [0.92, 0.94, 0.96, 1], 0.15);
            } else {
              // Concrete foundation pier grids visible on West-Middle & Southwest reserved plots!
              for (let px = -sx/2 + 6; px <= sx/2 - 6; px += 9.5) {
                for (let pz = -sz/2 + 5; pz <= sz/2 - 5; pz += 8.0) {
                  this.drawMesh(this.meshBox, M4.trs(w[0] + px, 0.18, w[2] + pz, 1.3, 0.95, 1.3), [0.74, 0.72, 0.68, 1], 0.06);
                }
              }
            }
          } else {
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.05, w[2], sx, 0.22, sz), [0.16, 0.24, 0.36, 0.42], 0.1);
          }
        }
      }

      // ============================================================
      // 3. TANK FARM INFRASTRUCTURE (BOTH STYLES NOW HAVE FULL 4-BAY BUNDS + DOUBLE-DECK PIPE RACK + Ω BRIDGE!)
      // ============================================================
      if (showA('tank')) {
        if (sim3d) {
          this.drawSimTankFarmInfrastructure(C);
        } else {
          for (const dk of this.data.zones.tankDikes) {
            const sx = dk.x2 - dk.x1, sz = dk.z2 - dk.z1;
            const w = this.toWorld((dk.x1 + dk.x2)/2, 0.06, (dk.z1 + dk.z2)/2, 1, true);
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.06, w[2], sx, 0.10, sz), hexToRgba(dk.color, 0.22), 0.1, 0.14);
            const wc = hexToRgba(dk.color, 0.78);
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.12, w[2]+sz/2, sx, 1.35, 0.34), wc, 0.15, 0.24);
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.12, w[2]-sz/2, sx, 1.35, 0.34), wc, 0.15, 0.24);
            this.drawMesh(this.meshBox, M4.trs(w[0]-sx/2, 0.12, w[2], 0.34, 1.35, sz), wc, 0.15, 0.24);
            this.drawMesh(this.meshBox, M4.trs(w[0]+sx/2, 0.12, w[2], 0.34, 1.35, sz), wc, 0.15, 0.24);
          }
          // Glowing loading apron + double-deck front pipe rack + Ω pipe expansion bridge in classic mode too!
          const apW = this.toWorld(41.5, 0.06, 256.0, 1, true);
          this.drawMesh(this.meshBox, M4.trs(apW[0], 0.06, apW[2], 64, 0.08, 21), [0.10, 0.22, 0.36, 0.55], 0.1, 0.08);
          const prW = this.toWorld(41.5, 0.12, 267.5, 1, true);
          const rCol = [0.22, 0.72, 0.94, 0.88];
          for (let px = 11; px <= 73; px += 5.6) {
            const sw = this.toWorld(px, 0.12, 267.5, 1, true);
            this.drawMesh(this.meshBox, M4.trs(sw[0], 0.12, sw[2] - 1.1, 0.26, 5.2, 0.26), rCol, 0.4, 0.25);
            this.drawMesh(this.meshBox, M4.trs(sw[0], 0.12, sw[2] + 1.1, 0.26, 5.2, 0.26), rCol, 0.4, 0.25);
          }
          this.drawMesh(this.meshBox, M4.trs(prW[0], 3.65, prW[2], 64, 0.26, 2.2), [0.16, 0.65, 0.92, 0.78], 0.5, 0.30);
          this.drawMesh(this.meshBox, M4.trs(prW[0], 5.15, prW[2], 64, 0.26, 2.2), [0.24, 0.82, 0.98, 0.82], 0.5, 0.34);
          const omW = this.toWorld(47.0, 5.1, 267.5, 1, true);
          for (const ox of [-2.4, 2.4]) this.drawMesh(this.meshBox, M4.trs(omW[0] + ox, 5.1, omW[2], 0.36, 4.6, 0.36), [0.30, 0.88, 1.0, 0.92], 0.6, 0.45);
          this.drawMesh(this.meshBox, M4.trs(omW[0], 9.5, omW[2], 5.2, 0.36, 0.36), [0.30, 0.88, 1.0, 0.92], 0.6, 0.45);
        }
      }

      // ============================================================
      // 4. FIVE PRODUCTION WORKSHOPS (BOTH STYLES SHARE EXACT PHOTO-VERIFIED GEOMETRY!)
      // ============================================================
      for (const [wsId, ws] of Object.entries(this.data.workshops)) {
        if (!showA(wsId)) continue;
        if (sim3d) this.drawSimWorkshop(wsId, ws, C, timeSec);
        else this.drawClassicWorkshop(wsId, ws);
      }

      // ============================================================
      // 5. UTILITY AREA (WHITE CURVED SHED + 32/31公用工程 + OUTDOOR COOLING TOWERS & STEAM!)
      // ============================================================
      if (showA('utility')) {
        const kU = this.getBldgExplode('utl');
        // Bright White Metal Shed right south of 32-公用工程 (clearly visible in BOTH full aerial photos!)
        const shedW = this.toWorld(114, 0.18, 108.5, 1, true);
        if (sim3d) {
          this.drawShadow(shedW[0], shedW[2], 32, 9.5, 5.2);
          this.drawMesh(this.meshBox, M4.trs(shedW[0], 0.18, shedW[2], 31, 4.0, 9.0), [0.82, 0.84, 0.86, 1], 0.12, 0, 3);
          this.drawMesh(this.meshGable, M4.trs(shedW[0], 4.18, shedW[2], 32.0, 1.4, 9.6), [0.93, 0.95, 0.96, 1], 0.40, 0, 8);
        } else {
          this.drawMesh(this.meshBox, M4.trs(shedW[0], 0.12, shedW[2], 31, 4.2, 9.0), [0.22, 0.62, 0.78, 0.26], 0.2, 0.15);
        }

        for (const u of this.data.zones.utilityBlocks) {
          const sx = u.x2 - u.x1, sz = u.z2 - u.z1;
          const w = this.toWorld((u.x1 + u.x2)/2, 0.17, (u.z1 + u.z2)/2, 1, true);
          if (u.type === 'pool') {
            // Outdoor Cooling Tower & Vertical Process Tank Bay (between 31-公用工程一 and 301/302!)
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.17, w[2], sx, 1.2, sz), sim3d ? C.concretePad : [0.12, 0.32, 0.45, 0.65], 0.1, 0, sim3d ? 5 : 0);
            // 3 White/Gray Cooling Tower Cells on East half + 6 Outdoor Tanks on West half (Photo 1 & 2!)
            for (let ci = 0; ci < 3; ci++) {
              const cx = w[0] + 4.5 + ci * 5.8;
              this.drawMesh(this.meshBox, M4.trs(cx, 1.35, w[2], 4.8, 4.4, 5.6), sim3d ? [0.76, 0.79, 0.82, 1] : [0.12, 0.68, 0.85, 0.75], 0.35);
              this.drawMesh(this.meshCyl, M4.trs(cx, 5.75, w[2], 1.75, 1.1, 1.75), sim3d ? [0.58, 0.62, 0.66, 1] : [0.24, 0.85, 0.96, 0.85], 0.45);
            }
            for (let ti = 0; ti < 6; ti++) {
              const tx = w[0] - 17.5 + (ti % 3) * 5.2;
              const tz = w[2] - 2.0 + Math.floor(ti / 3) * 4.4;
              this.drawMesh(this.meshVessel, M4.trs(tx, 1.35, tz, 1.8, 5.2, 1.8), sim3d ? [0.80, 0.82, 0.80, 1] : [0.18, 0.75, 0.88, 0.85], 0.50, 0, sim3d ? 7 : 0);
            }
            // Live animated white cooling-tower steam plume (iconic landmark in BOTH full aerial photos!)
            this.drawSteamPlume(123, 7.2, 155, timeSec, 1.15, !sim3d);
          } else if (u.type === 'fcr') {
            if (sim3d) this.drawShadow(w[0], w[2], sx, sz, u.h);
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.17, w[2], sx, u.h, sz), sim3d ? C.wallConcrete : [0.22, 0.55, 0.82, 0.55], 0.15, 0, sim3d ? 3 : 0);
            if (sim3d) this.drawParapetRoof(w[0], u.h + 0.17, w[2], sx + 0.2, sz + 0.2, C.wallConcrete, C.roofDeck, 0.55, 0.35);
          } else {
            if (sim3d) {
              this.drawShadow(w[0], w[2], sx, sz, u.h);
              for (let fl = 1; fl <= 2; fl++) {
                const [ex, ey, ez] = this.getExplodeOffset('utl', fl, false);
                const fh = u.h / 2.0, fy = 0.17 + (fl - 1) * fh + ey;
                this.drawMesh(this.meshBox, M4.trs(w[0]+ex, fy, w[2]+ez, sx, 0.22, sz), kU > 0.08 ? C.slabExp : C.slab, 0.1, 0, 5);
                this.drawStoryFacade(w[0]+ex, fy, w[2]+ez, sx, sz, fh, C.wallConcrete, C.windowDark, 6, 3, kU, this.showClosedWalls, fl);
              }
              const [rx, ry, rz] = this.getExplodeOffset('utl', 2, true);
              this.drawParapetRoof(w[0]+rx, u.h + 0.17 + ry, w[2]+rz, sx + 0.2, sz + 0.2, C.wallConcrete, C.roofDeck, 0.75, 0.4, Math.max(0.2, 1 - kU*0.75));
              // Dark rooftop louver/solar array rows on 31-公用工程一 (distinctive in Photo 1 & 2!)
              if (u.id === 'UTL-1' && kU < 0.5) {
                for (let row = -1; row <= 1; row++) {
                  this.drawMesh(this.meshBox, M4.trs(w[0]+rx, u.h + 0.35 + ry, w[2]+rz + row * 3.6, sx * 0.76, 0.75, 2.1), [0.22, 0.26, 0.31, 1], 0.65);
                }
              }
            } else {
              for (let fl = 1; fl <= 2; fl++) {
                const [ex, ey, ez] = this.getExplodeOffset('utl', fl, false);
                const fy = 0.1 + (fl - 1) * (u.h / 2.0) + ey;
                this.drawMesh(this.meshBox, M4.trs(w[0]+ex, fy, w[2]+ez, sx, 0.16, sz), [0.06, 0.58, 0.72, 0.22], 0.15, 0.15);
              }
              if (kU < 0.25) this.drawMesh(this.meshBox, M4.trs(w[0], 0.1, w[2], sx, u.h, sz), [0.12, 0.56, 0.72, 0.22], 0.15);
            }
          }
        }
      }

      // ============================================================
      // 6. WWTP AREA (REALISTIC CONCRETE AERATION BASINS + DARK SQUARE 39-事故池!)
      // ============================================================
      if (showA('wwtp')) {
        const kW = this.getBldgExplode('wwtp');
        for (const wb of this.data.zones.wwtpBlocks) {
          // Keep NE emergency basin cleanly inside angled 连心路!
          const x1 = wb.type === 'emerg' ? 174 : wb.x1;
          const x2 = wb.type === 'emerg' ? 196 : wb.x2;
          const sx = x2 - x1, sz = wb.z2 - wb.z1;
          const w = this.toWorld((x1 + x2)/2, 0.17, (wb.z1 + wb.z2)/2, 1, true);
          if (wb.type === 'pool' || wb.type === 'emerg') {
            const wallC = sim3d ? [0.74, 0.74, 0.72, 1] : [0.14, 0.48, 0.42, 0.75];
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.17, w[2], sx, wb.h, sz), wallC, 0.08, 0, sim3d ? 5 : 0);
            const waterC = wb.type === 'emerg'
              ? (this.sim.wwtpDivert ? [0.92, 0.42, 0.16, 0.92] : (sim3d ? C.waterDark : [0.08, 0.36, 0.48, 0.75]))
              : (sim3d ? C.waterBio : [0.08, 0.65, 0.54, 0.75]);
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.17 + wb.h - 0.18, w[2], sx - 1.2, 0.24, sz - 1.2), waterC, 0.55, this.sim.wwtpDivert && wb.type === 'emerg' ? 0.35 : 0.05);
            if (wb.type === 'pool') {
              // Concrete divider baffles & catwalks across aeration basins (Photo 1!)
              for (let bx = -sx/2 + 7; bx < sx/2 - 4; bx += 8.5) {
                this.drawMesh(this.meshBox, M4.trs(w[0] + bx, 0.17 + wb.h + 0.04, w[2], 0.55, 0.35, sz - 0.4), sim3d ? [0.78, 0.77, 0.74, 1] : [0.3, 0.7, 0.8, 0.6], 0.12);
              }
              this.drawMesh(this.meshBox, M4.trs(w[0], 0.17 + wb.h + 0.06, w[2], sx, 0.22, 0.95), sim3d ? C.steel : [0.4, 0.7, 0.8, 0.7], 0.3);
            }
          } else {
            if (sim3d) {
              this.drawShadow(w[0], w[2], sx, sz, wb.h);
              const [ex, ey, ez] = this.getExplodeOffset('wwtp', 2, false);
              this.drawMesh(this.meshBox, M4.trs(w[0], 0.17, w[2], sx, 0.20, sz), C.slab, 0.1, 0, 5);
              this.drawStoryFacade(w[0], 0.17, w[2], sx, sz, wb.h, C.wallConcrete, C.windowDark, 4, 3, kW, this.showClosedWalls, 1);
              this.drawParapetRoof(w[0]+ex, wb.h + 0.17 + ey, w[2]+ez, sx + 0.2, sz + 0.2, C.wallConcrete, C.roofDeck, 0.65, 0.38, Math.max(0.2, 1 - kW*0.75));
            } else {
              this.drawMesh(this.meshBox, M4.trs(w[0], 0.1, w[2], sx, wb.h, sz), [0.08, 0.60, 0.48, Math.max(0.08, 0.26 - kW*0.2)], 0.15, 0.12);
            }
          }
        }
      }

      // ============================================================
      // 7. FIVE WAREHOUSES (PITCHED STEEL GABLE ROOFS FOR 21/22/23 + SKYLIGHT STRIPS ON 21!)
      // ============================================================
      if (showA('warehouse')) {
        for (const wh of this.data.zones.warehouses) {
          const kWh = this.getBldgExplode(wh.id);
          const sx = wh.x2 - wh.x1, sz = wh.z2 - wh.z1;
          const w = this.toWorld((wh.x1 + wh.x2)/2, 0.17, (wh.z1 + wh.z2)/2, 1, true);
          const isMaj = wh.cls.includes('重大源');
          if (sim3d) this.drawShadow(w[0], w[2], sx, sz, wh.h);

          // Interior Storage Racks revealed when exploded (or visible through classic shell!)
          if (kWh > 0.05 || !sim3d) {
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.17, w[2], sx, 0.20, sz), sim3d ? C.slabExp : [0.35, 0.24, 0.55, 0.28], 0.08, 0, sim3d ? 5 : 0);
            const rows = Math.max(2, Math.floor(sz / 7.5));
            const cols = Math.max(2, Math.floor(sx / 10));
            for (let ri = 0; ri < rows; ri++) {
              for (let ci = 0; ci < cols; ci++) {
                const rx = w[0] - sx/2 + 4.5 + ci * ((sx - 9) / Math.max(1, cols - 1));
                const rz = w[2] - sz/2 + 4.0 + ri * ((sz - 8) / Math.max(1, rows - 1));
                const rCol = isMaj ? [0.88, 0.42, 0.16, 0.94] : [0.28, 0.54, 0.78, 0.94];
                this.drawMesh(this.meshBox, M4.trs(rx, 0.37, rz, 4.8, 3.6, 2.2), rCol, 0.25, sim3d ? 0 : 0.15);
              }
            }
          }

          const isPitched = (wh.id === 'WH-21' || wh.id === 'WH-22' || wh.id === 'WH-23');
          if (sim3d) {
            if (wh.id === 'WH-25') {
              for (let fl = 1; fl <= 4; fl++) {
                const [ex, ey, ez] = this.getExplodeOffset('WH-25', fl, false);
                const fh = wh.h / 4.0, fy = 0.17 + (fl - 1) * fh + ey;
                this.drawMesh(this.meshBox, M4.trs(w[0]+ex, fy, w[2]+ez, sx, 0.20, sz), kWh > 0.08 ? C.slabExp : C.slab, 0.1, 0, 5);
                this.drawStoryFacade(w[0]+ex, fy, w[2]+ez, sx, sz, fh, C.wallConcrete, C.windowDark, 3, 7, kWh, this.showClosedWalls, fl);
              }
              const [rx, ry, rz] = this.getExplodeOffset('WH-25', 4, true);
              this.drawParapetRoof(w[0]+rx, wh.h + 0.17 + ry, w[2]+rz, sx + 0.2, sz + 0.2, C.wallConcrete, C.roofDeck, 0.85, 0.42, Math.max(0.18, 1 - kWh*0.78));
            } else if (isPitched) {
              // Photo-Verified Pitched Corrugated Steel Roof Warehouse (21 double-bay with skylight strips; 22/23 single-bay!)
              const wallH = wh.h - 1.6;
              this.drawStoryFacade(w[0], 0.17, w[2], sx, sz, wallH, [0.85, 0.87, 0.89, 1], C.windowDark, 8, 3, kWh, this.showClosedWalls, 1);
              const [rx, ry, rz] = this.getExplodeOffset(wh.id, 1, true);
              const rA = Math.max(0.16, 1.0 - kWh * 0.80);
              const roofC = [C.roofSteel[0], C.roofSteel[1], C.roofSteel[2], rA];
              if (wh.id === 'WH-21') {
                // Double-bay pitched gable roof (2 parallel ridges) + bright skylight strips (Photo 1 top-left!)
                for (const zOff of [-sz * 0.25, sz * 0.25]) {
                  this.drawMesh(this.meshGable, M4.trs(w[0]+rx, 0.17 + wallH + ry, w[2]+rz + zOff, sx + 0.8, 2.8, sz * 0.50 + 0.4), roofC, 0.35, 0, 8);
                }
                if (rA > 0.5) {
                  for (let si = -3; si <= 3; si++) {
                    this.drawMesh(this.meshBox, M4.trs(w[0]+rx + si * 7.0, 0.17 + wallH + 1.55 + ry, w[2]+rz, 1.4, 0.18, sz * 0.82), [0.92, 0.95, 0.98, rA], 0.55);
                  }
                }
              } else {
                this.drawMesh(this.meshGable, M4.trs(w[0]+rx, 0.17 + wallH + ry, w[2]+rz, sx + 0.8, 2.9, sz + 0.8), roofC, 0.35, 0, 8);
              }
            } else {
              // 24-仓库四 (compact 1F flat-roof hazchem store south of tank farm)
              this.drawStoryFacade(w[0], 0.17, w[2], sx, sz, wh.h, C.wallConcrete, C.windowDark, 5, 2, kWh, this.showClosedWalls, 1);
              this.drawParapetRoof(w[0], wh.h + 0.17, w[2], sx + 0.2, sz + 0.2, C.wallConcrete, C.roofDeck, 0.55, 0.32);
            }
          } else {
            // Corrected V1.0 Classic translucent warehouse shells (matching double-bay WH-21 & single-bay WH-22/23!)
            const shellCol = isMaj ? [0.92, 0.28, 0.36, Math.max(0.06, 0.30 - kWh*0.24)] : [0.62, 0.34, 0.88, Math.max(0.06, 0.25 - kWh*0.19)];
            const [rx, ry, rz] = this.getExplodeOffset(wh.id, 1, true);
            const wH = isPitched ? wh.h - 1.6 : wh.h;
            this.drawMesh(this.meshBox, M4.trs(w[0]+rx, 0.12 + ry*0.25, w[2]+rz, sx, wH, sz), shellCol, 0.2, isMaj ? 0.18 : 0.10);
            if (wh.id === 'WH-21') {
              for (const zOff of [-sz * 0.25, sz * 0.25]) {
                this.drawMesh(this.meshGable, M4.trs(w[0]+rx, 0.12 + wH + ry*0.65, w[2]+rz + zOff, sx + 0.4, 2.8, sz * 0.50 + 0.2), [shellCol[0], shellCol[1], shellCol[2], shellCol[3] * 1.25], 0.3, 0.18);
              }
            } else if (isPitched) {
              this.drawMesh(this.meshGable, M4.trs(w[0]+rx, 0.12 + wH + ry*0.65, w[2]+rz, sx + 0.4, 2.8, sz + 0.4), [shellCol[0], shellCol[1], shellCol[2], shellCol[3] * 1.25], 0.3, 0.18);
            }
          }
        }
      }

      // ============================================================
      // 8. 41-检测楼 (BOTH STYLES SHARE PORTICO + SKYLIGHT + PERGOLA + GATEHOUSE!)
      // ============================================================
      if (showA('lab')) {
        const lab = this.data.zones.labBuilding;
        if (sim3d) {
          this.drawSimLabBuilding(lab, C);
        } else {
          const kL = this.getBldgExplode('LAB-41');
          const sx = lab.x2 - lab.x1, sz = lab.z2 - lab.z1;
          const w = this.toWorld((lab.x1 + lab.x2)/2, 0.10, (lab.z1 + lab.z2)/2, 1, true);
          for (let fl = 1; fl <= 5; fl++) {
            const [ex, ey, ez] = this.getExplodeOffset('LAB-41', fl, false);
            const fy = 0.10 + (fl - 1) * 4.2 + ey;
            this.drawMesh(this.meshBox, M4.trs(w[0]+ex, fy, w[2]+ez, sx, 0.18, sz), [0.16, 0.78, 0.72, 0.22], 0.2, 0.18);
            this.drawMesh(this.meshBox, M4.trs(w[0]+ex, fy+0.04, w[2]+ez + sz/2, sx, 0.20, 0.22), [0.18, 0.88, 0.80, 0.85], 0.2, 0.42);
            this.drawMesh(this.meshBox, M4.trs(w[0]+ex, fy+0.04, w[2]+ez - sz/2, sx, 0.20, 0.22), [0.18, 0.88, 0.80, 0.85], 0.2, 0.42);
          }
          const [rx, ry, rz] = this.getExplodeOffset('LAB-41', 5, true);
          if (kL < 0.25) {
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.1, w[2], sx, lab.h, sz), [0.14, 0.68, 0.66, 0.20], 0.5, 0.10);
            // Holographic Portico + 5-Bay Skylight + South Gatehouse matching photo silhouette!
            this.drawMesh(this.meshBox, M4.trs(w[0] - 4.0, 0.15, w[2] + sz/2 + 3.2, 17.5, 5.8, 5.8), [0.22, 0.88, 0.82, 0.34], 0.3, 0.28);
            this.drawMesh(this.meshBox, M4.trs(w[0] - 5.2 + rx, 21.2 + ry, w[2] + rz, sx * 0.56, 2.4, sz * 0.58), [0.18, 0.74, 0.92, 0.45], 0.5, 0.32);
            const gw = this.toWorld(162, 0.12, 12.0, 1, true);
            this.drawMesh(this.meshBox, M4.trs(gw[0], 0.12, gw[2], 14.0, 3.8, 4.2), [0.18, 0.72, 0.86, 0.42], 0.3, 0.25);
          }
        }
      }

      // 9. Elevated Main Pipe Racks
      if (this.showRacks) {
        for (const pr of this.data.zones.pipeRacks) {
          const p1 = this.toWorld(pr.x1, pr.y, pr.z1, 1, true);
          const p2 = this.toWorld(pr.x2, pr.y, pr.z2, 1, true);
          const len = Math.hypot(p2[0]-p1[0], p2[2]-p1[2]);
          const horiz = Math.abs(p2[0]-p1[0]) > Math.abs(p2[2]-p1[2]);
          const mx = (p1[0]+p2[0])/2, mz = (p1[2]+p2[2])/2;
          const beamC = sim3d ? [0.48, 0.54, 0.60, 0.96] : [0.36, 0.52, 0.70, 0.88];
          this.drawMesh(this.meshBox, M4.trs(mx, pr.y, mz, horiz ? len : 2.3, 0.34, horiz ? 2.3 : len), beamC, 0.48);
          const steps = Math.max(2, Math.floor(len / 18));
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const px = p1[0] + (p2[0]-p1[0])*u, pz = p1[2] + (p2[2]-p1[2])*u;
            this.drawMesh(this.meshBox, M4.trs(px, 0.15, pz, 0.36, pr.y, 0.36), beamC, 0.45);
          }
        }
      }

      // 10. Exhaust Stacks (DA001~017 / DW001)
      if (this.showStacks) {
        for (const st of this.data.zones.exhaustStacks) {
          if (!showA(st.area)) continue;
          const bId = this.data.workshops[st.area] ? st.area : (st.area === 'lab' ? 'LAB-41' : null);
          const [rx, ry, rz] = bId ? this.getExplodeOffset(bId, st.area === 'lab' ? 5 : 4, true) : [0, 0, 0];
          const sxPos = (st.id === 'DW001') ? 196 : st.x;
          const w = this.toWorld(sxPos, st.y, st.z, 1, true);
          if (st.id === 'DW001') {
            this.drawMesh(this.meshBox, M4.trs(w[0], 0.2, w[2], 3.2, 2.2, 2.8), sim3d ? [0.85, 0.88, 0.90, 1] : [0.06, 0.78, 0.62, 0.95], 0.3, sim3d ? 0 : 0.35);
          } else {
            this.drawMesh(this.meshCyl, M4.trs(w[0]+rx, w[1]+ry, w[2]+rz, 0.50, 5.2, 0.50), sim3d ? [0.86, 0.88, 0.91, 1] : [0.76, 0.84, 0.92, 0.95], 0.45);
          }
        }
      }

      // 11. All 1,011 Real Equipment Entities
      const hitList = [];
      for (const eq of this.data.equipment) {
        if (!this.isEqVisible(eq)) continue;
        if (eq.kind === 'warehouse' || eq.kind === 'aux_bldg' || eq.kind === 'pool') {
          const ws = this.toWorld(eq.x, eq.y + eq.sy*0.5, eq.z, 1, true);
          const scr = M4.project(vp, ws[0], ws[1], ws[2], this.w, this.h);
          if (scr) hitList.push({ id: eq.id, x: scr.x, y: scr.y, r: 22, depth: scr.depth });
          continue;
        }
        const st = this.sim.eqState[eq.id] || { status: 'run' };
        const isSel = eq.id === this.selectedId, isHov = eq.id === this.hoveredId;
        const unitCol = (this.data.units[eq.unit] && this.data.units[eq.unit].color) || '#38bdf8';
        const dimmed = this.unitFilter !== 'all' && eq.unit !== this.unitFilter;

        let rgba;
        if (sim3d && eq.area === 'tank' && SIM_TANK_COLORS[eq.id]) {
          rgba = [...SIM_TANK_COLORS[eq.id]];
        } else if (sim3d && eq.kind === 'cooling_tower') {
          rgba = [0.78, 0.82, 0.86, 1.0];
        } else {
          rgba = hexToRgba(unitCol, dimmed ? 0.24 : 0.96);
        }

        let emissive = dimmed ? 0.0 : (sim3d ? 0.02 : 0.14);
        let metal = (eq.area === 'tank' || eq.kind === 'reactor') ? 0.58 : 0.35;
        if (st.status === 'stopped') { rgba = [0.36, 0.40, 0.46, dimmed ? 0.2 : 0.78]; emissive = 0; }
        else if (st.status === 'standby') { rgba = [rgba[0]*0.65, rgba[1]*0.65, rgba[2]*0.65, dimmed ? 0.2 : 0.82]; }
        else if (st.status === 'warn') { rgba = [0.96, 0.65, 0.12, 1]; emissive = 0.28 + 0.25*pulse; }
        else if (st.status === 'alarm') { rgba = [0.98, 0.18, 0.20, 1]; emissive = 0.45 + 0.45*pulse; }
        if (isSel) emissive = Math.max(emissive, 0.38);
        if (isHov) emissive = Math.max(emissive, 0.22);

        const bId = this.getEqBldgId(eq);
        const eqX = (eq.area === 'ws1') ? eq.x - 4 : eq.x;
        const [wx, wy, wz] = this.toWorld(eqX, eq.y + 0.17, eq.z, eq.floor, !bId, bId);

        if (isSel || st.status === 'alarm') {
          const rc = st.status === 'alarm' ? [1.0, 0.18, 0.18, 0.88] : [0.13, 0.84, 0.95, 0.94];
          const rad = Math.max(eq.sx, eq.sz) * (1.28 + 0.16 * pulse) + 0.55;
          this.drawMesh(this.meshRing, M4.trs(wx, wy + 0.06, wz, rad, 1, rad), rc, 0, 0.85);
        }

        if (eq.kind === 'loading_arm') {
          this.drawMesh(this.meshBox, M4.trs(wx, wy, wz, 0.65, 0.25, 1.4), sim3d ? [0.60, 0.64, 0.68, 1] : [0.22, 0.68, 0.90, 0.9], 0.4, sim3d ? 0 : 0.2);
          this.drawMesh(this.meshCyl, M4.trs(wx, wy + 0.2, wz, 0.14, 2.5, 0.14), sim3d ? [0.84, 0.87, 0.90, 1] : [0.35, 0.85, 1.0, 0.95], 0.78, sim3d ? 0 : 0.25);
          this.drawMesh(this.meshBox, M4.trs(wx, wy + 2.5, wz + 0.8, 0.16, 0.16, 1.8), sim3d ? [0.84, 0.87, 0.90, 1] : [0.35, 0.85, 1.0, 0.95], 0.78, sim3d ? 0 : 0.25);
          this.drawMesh(this.meshCyl, M4.trs(wx, wy + 1.1, wz + 1.65, 0.10, 1.45, 0.10), [0.92, 0.76, 0.16, 1], 0.60, sim3d ? 0 : 0.35);
        } else if (eq.shape === 'exchanger' || eq.kind === 'htank') {
          const r = eq.sx;
          if (eq.kind === 'htank') this.drawShadow(wx, wz, eq.sz, r * 2.2, r * 2.5);
          this.drawMesh(this.meshVessel, M4.trs(wx - eq.sz/2, wy + r + 0.35, wz, r, eq.sz, r, 0, -Math.PI/2), rgba, 0.66, emissive, sim3d ? 7 : 0);
          if (eq.kind === 'htank') {
            const sadC = sim3d ? [0.74, 0.76, 0.78, 1] : [0.42, 0.52, 0.66, 0.9];
            this.drawMesh(this.meshBox, M4.trs(wx - eq.sz*0.28, wy, wz, 0.55, r*1.05, r*1.45), sadC, 0.12);
            this.drawMesh(this.meshBox, M4.trs(wx + eq.sz*0.28, wy, wz, 0.55, r*1.05, r*1.45), sadC, 0.12);
            this.drawMesh(this.meshBox, M4.trs(wx, wy + r*2.15 + 0.35, wz, eq.sz * 0.7, 0.12, 0.65), C.steel, 0.45);
          }
        } else if (eq.shape === 'tower' || eq.shape === 'reactor' || eq.shape === 'tank' || eq.shape === 'flaker') {
          const r = Math.max(eq.sx, 0.35), h = eq.sy;
          if (eq.area === 'tank' && r >= 2.0) {
            this.drawShadow(wx, wz, r, r, h, true);
            this.drawMesh(this.meshCyl, M4.trs(wx, 0.18, wz, r * 1.07, 0.34, r * 1.07), sim3d ? [0.74, 0.76, 0.78, 1] : [0.35, 0.45, 0.58, 0.9], 0.08);
            this.drawMesh(this.meshVessel, M4.trs(wx, wy + 0.28, wz, r, h, r), rgba, sim3d ? 0.42 : 0.55, emissive, sim3d ? 7 : 0);
            this.drawMesh(this.meshRing, M4.trs(wx, wy + h * 0.90 + 0.82, wz, r * 0.92, 1, r * 0.92), C.steel, 0.45);
            this.drawMesh(this.meshBox, M4.trs(wx + r * 0.98, wy + 0.4, wz, 0.28, h * 0.88, 0.48), C.steel, 0.48);
            if (!sim3d) {
              this.drawMesh(this.meshCyl, M4.trs(wx, wy + h * 0.62, wz, r * 1.02, 0.48, r * 1.02), hexToRgba(unitCol, 1), 0.25, 0.22);
            }
          } else {
            this.drawMesh(this.meshVessel, M4.trs(wx, wy, wz, r, h, r), rgba, metal, emissive, 0);
            if (!dimmed && eq.kind === 'reactor') {
              this.drawMesh(this.meshCyl, M4.trs(wx, wy + h, wz, r*0.26, 0.52, r*0.26), [0.22, 0.28, 0.36, 1], 0.45);
            }
          }
        } else {
          this.drawMesh(this.meshBox, M4.trs(wx, wy, wz, eq.sx, eq.sy, eq.sz), rgba, 0.35, emissive, 0);
        }

        const scr = M4.project(vp, wx, wy + Math.min(eq.sy * 0.5, 8), wz, this.w, this.h);
        if (scr) {
          const hitR = Math.max(6, Math.min(34, (Math.max(eq.sx, 0.7) * 480) / scr.depth));
          hitList.push({ id: eq.id, x: scr.x, y: scr.y, r: hitR, depth: scr.depth });
        }
      }
      this.lastHitList = hitList;

      // 12. Flowing Trunk Pipelines
      if (this.showPipes) {
        for (const item of this.pipePaths) {
          const p = item.pipe;
          if (this.lineFilter !== 'all' && p.line !== this.lineFilter) continue;
          const pst = this.sim.pipeState[p.id] || { active: true, speed: 1 };
          const col = pst.active ? hexToRgba(p.color, sim3d ? 0.84 : 0.96) : [0.42, 0.46, 0.50, 0.45];
          const wPts = item.pts.map(pt => this.toWorld(pt[0], pt[1], pt[2], 1, true));
          let totalLen = 0; const segLens = [];
          for (let i = 0; i < wPts.length - 1; i++) {
            this.drawPipeSegment(wPts[i], wPts[i+1], sim3d ? 0.15 : 0.19, col, pst.active ? (sim3d ? 0.08 : 0.34) : 0);
            const l = Math.hypot(wPts[i+1][0]-wPts[i][0], wPts[i+1][1]-wPts[i][1], wPts[i+1][2]-wPts[i][2]);
            segLens.push(l); totalLen += l;
          }
          if (pst.active && totalLen > 2) {
            const count = Math.max(2, Math.min(6, Math.floor(totalLen / 22)));
            const bright = [Math.min(1, col[0]+0.38), Math.min(1, col[1]+0.38), Math.min(1, col[2]+0.38), 1.0];
            for (let k = 0; k < count; k++) {
              const frac = ((timeSec * 0.14 * pst.speed + k / count) % 1.0);
              let rem = frac * totalLen;
              for (let i = 0; i < segLens.length; i++) {
                if (rem <= segLens[i] || i === segLens.length - 1) {
                  const u = segLens[i] > 0 ? rem / segLens[i] : 0;
                  const px = wPts[i][0] + (wPts[i+1][0]-wPts[i][0])*u;
                  const py = wPts[i][1] + (wPts[i+1][1]-wPts[i][1])*u;
                  const pz = wPts[i][2] + (wPts[i+1][2]-wPts[i][2])*u;
                  this.drawMesh(this.meshBox, M4.trs(px, py - 0.22, pz, 0.44, 0.44, 0.44), bright, 0, sim3d ? 0.35 : 0.92);
                  break;
                }
                rem -= segLens[i];
              }
            }
          }
        }
      }

      // 13. GDS Gas Detector Beacons
      gl.depthMask(false);
      if (this.showGDS) {
        for (const g of this.data.gds) {
          if (!showA(g.area)) continue;
          if (this.floorFilter !== 'all' && this.data.workshops[g.area] && Number(this.floorFilter) !== g.floor) continue;
          const gst = this.sim.gds[g.id];
          const bId = this.data.workshops[g.area] ? g.area : null;
          const isExp = bId && this.getBldgExplode(bId) > 0.1;
          if (sim3d && gst.state === 'normal' && !isExp && this.dist > 140) continue;
          const gxRaw = (g.area === 'ws1') ? g.x - 4 : g.x;
          const [gx, gy, gz] = this.toWorld(gxRaw, g.y, g.z, g.floor, !bId, bId);
          let col = g.type === 'toxic' ? [0.85, 0.30, 0.96, 0.92] : [0.16, 0.78, 0.48, 0.90];
          let em = sim3d ? 0.25 : 0.55;
          if (gst.state === 'alarm') {
            col = [1.0, 0.16, 0.16, 1.0]; em = 0.95;
            this.drawMesh(this.meshRing, M4.trs(gx, gy - 0.1, gz, 4.0 + 2.2*pulse, 1, 4.0 + 2.2*pulse), [1.0, 0.18, 0.18, 0.50 + 0.4*pulse], 0, 0.9);
          }
          this.drawMesh(this.meshBox, M4.trs(gx, gy, gz, 0.48, 0.48, 0.48), col, 0, em);
        }
      }
      gl.depthMask(true);

      this.renderHUD(vp);
    }

    renderHUD(vp) {
      const ctx = this.ctx2d;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.w, this.h);

      // 1. Top-Right Compass Rose (positioned cleanly below the floating V6.0 top header!)
      const cpx = this.w - 34, cpy = 104;
      ctx.save();
      ctx.translate(cpx, cpy);
      ctx.fillStyle = 'rgba(15,23,42,0.74)'; ctx.strokeStyle = 'rgba(148,163,184,0.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(this.yaw);
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(4.2, 0); ctx.lineTo(-4.2, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(4.2, 0); ctx.lineTo(-4.2, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = this.renderMode === 'sim3d' ? '#1e293b' : '#cbd5e1';
      ctx.font = '700 9px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('N', cpx, cpy - 22);

      // 2. Clickable Layer-Explode Circular Icons (≡) + Crisp Building Labels
      const badgeList = [];
      if (this.showLabels) {
        for (const b of EXPLODABLE_BUILDINGS) {
          if (!this.isAreaShown(b.area)) continue;
          const k = this.getBldgExplode(b.id);
          const [rx, ry, rz] = this.getExplodeOffset(b.id, b.floors, true);
          const w = this.toWorld(b.x, b.h + 3.2, b.z, 1, true);
          const p = M4.project(vp, w[0] + rx, w[1] + ry, w[2] + rz, this.w, this.h);
          if (!p || p.depth > 560) continue;

          const isExp = k > 0.1;
          const isHov = this.hoveredBldgBadge === b.id;
          badgeList.push({ id: b.id, x: p.x, y: p.y - 12 });

          ctx.save();
          ctx.beginPath(); ctx.arc(p.x, p.y - 12, isHov ? 13 : 11, 0, Math.PI * 2);
          ctx.fillStyle = isExp ? '#0284c7' : (isHov ? '#0ea5e9' : 'rgba(248, 250, 252, 0.94)');
          ctx.fill();
          ctx.strokeStyle = isExp ? '#38bdf8' : '#334155'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.strokeStyle = isExp || isHov ? '#fff' : '#334155'; ctx.lineWidth = 1.3;
          for (const dy of [-3.2, 0, 3.2]) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y - 12 + dy - 2.2);
            ctx.lineTo(p.x + 5.2, p.y - 12 + dy);
            ctx.lineTo(p.x, p.y - 12 + dy + 2.2);
            ctx.lineTo(p.x - 5.2, p.y - 12 + dy);
            ctx.closePath(); ctx.stroke();
          }
          ctx.restore();

          const lbl = isExp ? `${b.name} [已炸开·点击收合]` : b.name;
          ctx.font = '700 10.5px "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(10, 18, 30, 0.88)';
          ctx.strokeText(lbl, p.x, p.y + 8);
          ctx.fillStyle = isExp ? '#38e8ff' : '#ffffff';
          ctx.fillText(lbl, p.x, p.y + 8);
        }
      }
      this.lastBadgeList = badgeList;

      // 3. Exploded Floor Elevation Badges (1F ~ 4F)
      for (const [wsId, ws] of Object.entries(this.data.workshops)) {
        const k = this.getBldgExplode(wsId);
        if (k < 0.15 || !this.isAreaShown(wsId)) continue;
        ctx.font = '700 10.5px "Consolas", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const fl of ws.floors) {
          if (this.floorFilter !== 'all' && Number(this.floorFilter) !== fl.id) continue;
          const [ex, ey, ez] = this.getExplodeOffset(wsId, fl.id, false);
          const w = this.toWorld(ws.x0 - 3.5, fl.elev + 0.8, ws.z0 + ws.width/2, 1, true);
          const p = M4.project(vp, w[0] + ex, w[1] + ey, w[2] + ez, this.w, this.h);
          if (!p) continue;
          const tw = ctx.measureText(fl.label).width + 12;
          ctx.fillStyle = 'rgba(10, 22, 36, 0.92)'; ctx.fillRect(p.x - tw/2, p.y - 9, tw, 18);
          ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.2; ctx.strokeRect(p.x - tw/2, p.y - 9, tw, 18);
          ctx.fillStyle = '#38e8ff'; ctx.fillText(fl.label, p.x, p.y + 0.5);
        }
      }

      // 4. Crisp Dark-Cyan Callout Badges for Hovered / Selected / Alarming Equipment
      const drawCallout = (wx, wy, wz, text, accentCol, bgCol) => {
        const p = M4.project(vp, wx, wy, wz, this.w, this.h);
        if (!p) return;
        ctx.font = '700 11px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(text).width + 16;
        const bx = p.x - tw/2, by = p.y - 26;
        ctx.fillStyle = bgCol || 'rgba(10, 22, 36, 0.92)';
        ctx.beginPath(); ctx.roundRect(bx, by, tw, 22, 4); ctx.fill();
        ctx.strokeStyle = accentCol || '#22d3ee'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = accentCol === '#fca5a5' ? '#fff' : '#38e8ff';
        ctx.fillText(text, p.x, by + 11.5);
      };

      for (const eq of this.data.equipment) {
        if (!this.isEqVisible(eq)) continue;
        const st = this.sim.eqState[eq.id] || { status: 'run' };
        const isSel = eq.id === this.selectedId, isHov = eq.id === this.hoveredId, isAl = st.status === 'alarm';
        if (!isSel && !isHov && !isAl) continue;
        const bId = this.getEqBldgId(eq);
        const fixedY = !bId || eq.kind === 'warehouse' || eq.kind === 'aux_bldg' || eq.kind === 'pool';
        const eqX = (eq.area === 'ws1') ? eq.x - 4 : eq.x;
        const w = this.toWorld(eqX, eq.y + eq.sy + 1.0, eq.z, eq.floor, fixedY, bId);
        drawCallout(w[0], w[1], w[2], `${eq.id} · ${eq.shortName}`, isAl ? '#fca5a5' : '#22d3ee', isAl ? 'rgba(185,28,28,0.94)' : 'rgba(10,22,36,0.92)');
      }

      if (this.showGDS) {
        let shown = 0;
        for (const g of this.data.gds) {
          const gst = this.sim.gds[g.id];
          if (gst.state === 'normal' || shown >= 6) continue;
          shown++;
          const bId = this.data.workshops[g.area] ? g.area : null;
          const gxRaw = (g.area === 'ws1') ? g.x - 4 : g.x;
          const w = this.toWorld(gxRaw, g.y + 1.8, g.z, g.floor, !bId, bId);
          drawCallout(w[0], w[1], w[2], `⚠ ${g.id} ${gst.val.toFixed(0)}${g.unit}`, '#fca5a5', 'rgba(185,28,28,0.95)');
        }
      }
      ctx.restore();
    }
  }

  window.EXPLODABLE_BUILDINGS = EXPLODABLE_BUILDINGS;
  window.PlantEngine3D = PlantEngine3D;
})();
