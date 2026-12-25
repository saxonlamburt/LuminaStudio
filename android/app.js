/**
 * 棱光影室 · Lumina Studio Pro
 * 纯原生 HTML5 Canvas 分层渲染引擎：
 * 1. 内置高分辨率艺术人像示例画布 / 本地照片 / 实时美颜自拍
 * 2. 9 款轻颜风格滤镜 + 标准 .cube 3D/1D LUT 调色
 * 3. 肤色感知磨皮 / 冷白提亮 / 红润气色 / 清晰锐化
 * 4. 交互式液化（瘦脸推拉 / 大眼膨胀 / 收紧缩小）
 * 5. 独立分层美妆笔刷（腮红 / 星河碎钻高光 / 修容 / 唇釉 / 美妆橡皮擦）
 * 6. 14 款纯矢量人像妆容贴纸（拖拽 / 缩放旋转 / 翻转 / 置顶 / 混合模式 / 不透明度）
 * 7. 精细光影调色 + 美学画框 + 胶片日期水印 + 前后对比 + 撤销重做 + 高清导出
 */
(function () {
  'use strict';

  const mainCanvas = document.getElementById('mainCanvas');
  const ctx = mainCanvas.getContext('2d', { willReadFrequently: true });
  const brushCursor = document.getElementById('brushCursor');
  const stageBadge = document.getElementById('stageBadge');
  const dropOverlay = document.getElementById('dropOverlay');
  const toastEl = document.getElementById('toast');

  // 离屏工作画布
  const sourceCanvas = document.createElement('canvas');   // 原始未液化底图
  const baseCanvas = document.createElement('canvas');     // 液化后的基础人像层
  const makeupCanvas = document.createElement('canvas');   // 独立美妆笔刷层
  const compositeCanvas = document.createElement('canvas');// 像素处理后的合成缓冲

  const sourceCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  const makeupCtx = makeupCanvas.getContext('2d', { willReadFrequently: true });
  const compCtx = compositeCanvas.getContext('2d', { willReadFrequently: true });

  // 9 款轻颜风格滤镜参数定义
  const FILTERS = [
    { id: 'none', name: '原图', swatch: 'linear-gradient(135deg,#334155,#64748b)', cfg: {} },
    { id: 'cream', name: '清透奶油', swatch: 'linear-gradient(135deg,#fde2e4,#fff1e6)', cfg: { exp: 12, con: -6, sat: -8, temp: 8, lift: 10, tint: [6, 3, 2] } },
    { id: 'jp_love', name: '日系初恋', swatch: 'linear-gradient(135deg,#bae6fd,#fce7f3)', cfg: { exp: 10, con: -8, sat: -6, temp: -12, lift: 12, tint: [-4, 4, 10] } },
    { id: 'french', name: '法式复古', swatch: 'linear-gradient(135deg,#d6ccc2,#b08968)', cfg: { exp: -4, con: 14, sat: -16, temp: 16, lift: 6, tint: [10, 4, -8] } },
    { id: 'hk_film', name: '港风胶片', swatch: 'linear-gradient(135deg,#134e4a,#f59e0b)', cfg: { exp: -6, con: 18, sat: 10, temp: 12, lift: 4, tint: [-6, 8, -4] } },
    { id: 'cool_white', name: '冷白极简', swatch: 'linear-gradient(135deg,#e2e8f0,#93c5fd)', cfg: { exp: 14, con: 4, sat: -14, temp: -18, lift: 6, tint: [-4, 2, 12] } },
    { id: 'peach', name: '蜜桃汽水', swatch: 'linear-gradient(135deg,#fda4af,#fdba74)', cfg: { exp: 10, con: 2, sat: 14, temp: 14, lift: 8, tint: [14, 2, 4] } },
    { id: 'bw_art', name: '质感黑白', swatch: 'linear-gradient(135deg,#111827,#e5e7eb)', cfg: { bw: true, con: 22, exp: 4, lift: 4 } },
    { id: 'sunset', name: '落日余晖', swatch: 'linear-gradient(135deg,#fb7185,#f59e0b)', cfg: { exp: 4, con: 10, sat: 18, temp: 28, lift: 5, tint: [16, 4, -12] } }
  ];

  // 美妆腮红预设色板
  const BLUSH_COLORS = [
    { name: '微醺蜜桃', hex: '#F472B6' },
    { name: '纯欲奶杏', hex: '#FB923C' },
    { name: '莓果微醺', hex: '#E11D48' },
    { name: '樱花初雪', hex: '#F9A8D4' },
    { name: '日晒红棕', hex: '#C2410C' },
    { name: '紫调氛围', hex: '#C084FC' }
  ];

  // 全局状态
  const state = {
    activeTab: 'filter',
    comparing: false,
    filterId: 'none',
    filterStrength: 80,
    lutKey: 'none',
    customLut: null,
    lutStrength: 75,
    beauty: { smooth: 25, whiten: 18, rosy: 12, sharpen: 10 },
    adjust: { exposure: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, temp: 0, vignette: 0, grain: 0 },
    liquify: { mode: 'push', size: 68, strength: 42 },
    makeup: { tool: 'blush', color: '#F472B6', size: 46, opacity: 42, glitter: true },
    frame: { style: 'none', dateStamp: false, subtitle: 'LUMINA STUDIO · PORTRAIT' },
    stickers: [], // { id, defId, x, y, scale, rotation, opacity, flipX, blendMode }
    selectedStickerId: null
  };

  // 历史记录栈（撤销/重做）
  const historyStack = [];
  let historyIndex = -1;
  const MAX_HISTORY = 25;

  // 交互状态
  let isPointerDown = false;
  let lastPt = null;
  let stickerDragMode = null; // 'move' | 'transform'
  let stickerStart = null;
  let renderPending = false;
  let cameraStream = null;

  // ---------------------------------------------------------
  // Toast 与状态提示
  // ---------------------------------------------------------
  let toastTimer = null;
  let saving=false;
  window.exported=code=>{saving=false;showToast(code===1?'已保存到所选位置':code===0?'已取消保存':'保存失败，请重试')};
  function saveBlob(blob,name){
    if(saving)return;
    saving=true;
    const r=new FileReader();
    r.onerror=()=>window.exported(-1);
    r.onload=()=>{
      const data=r.result.split(',')[1];
      const send=(k,v)=>window.prompt('studio:'+k,v)==='ok';
      if(!send('begin','start'))return window.exported(-1);
      for(let i=0;i<data.length;i+=65536)if(!send('chunk',data.slice(i,i+65536)))return window.exported(-1);
      if(!send('save',name))window.exported(-1);
    };
    r.readAsDataURL(blob);
  }
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  function updateStageBadge() {
    const map = {
      filter: '滤镜 & 3D LUT 调色模式',
      beauty: '肤色感知美颜模式',
      liquify: `液化微调 · ${state.liquify.mode === 'push' ? '瘦脸推拉' : state.liquify.mode === 'bloat' ? '大眼膨胀' : '局部收紧'}（在画布上拖动）`,
      makeup: `美妆笔刷 · ${{ blush: '腮红', highlight: '星河高光', contour: '修容阴影', lip: '柔雾唇釉', eraser: '美妆橡皮擦' }[state.makeup.tool]}（涂抹画布）`,
      sticker: '妆容贴纸 · 点击添加后可在画布拖拽/缩放旋转',
      adjust: '专业光影调色模式',
      frame: '美学画框与胶片日期水印'
    };
    stageBadge.textContent = state.comparing ? '长按对比中：原图' : (map[state.activeTab] || 'Lumina Studio Pro');
  }

  // ---------------------------------------------------------
  // 1. 生成内置高分辨率艺术人像示例画布（零外部图片依赖）
  // ---------------------------------------------------------
  function generateDemoPortrait() {
    const W = 900, H = 1120;
    sourceCanvas.width = baseCanvas.width = makeupCanvas.width = W;
    sourceCanvas.height = baseCanvas.height = makeupCanvas.height = H;

    const g = sourceCtx;
    // 柔焦梦幻摄影棚背景
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2a2238');
    bg.addColorStop(0.45, '#46334c');
    bg.addColorStop(1, '#1d2233');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // 柔光光斑散景
    const bokeh = [
      [160, 180, 140, 'rgba(255,190,220,0.18)'],
      [740, 220, 170, 'rgba(180,210,255,0.16)'],
      [780, 820, 150, 'rgba(255,170,200,0.14)'],
      [140, 860, 160, 'rgba(167,139,250,0.15)']
    ];
    bokeh.forEach(([x, y, r, col]) => {
      const rg = g.createRadialGradient(x, y, 10, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    });

    // 后层长发
    const hairGrad = g.createLinearGradient(250, 140, 650, 920);
    hairGrad.addColorStop(0, '#251c22');
    hairGrad.addColorStop(0.5, '#3b2b34');
    hairGrad.addColorStop(1, '#191318');
    g.fillStyle = hairGrad;
    g.beginPath();
    g.moveTo(450, 130);
    g.bezierCurveTo(680, 135, 740, 420, 710, 940);
    g.lineTo(190, 940);
    g.bezierCurveTo(160, 420, 220, 135, 450, 130);
    g.fill();

    // 颈部与香肩
    const neckGrad = g.createLinearGradient(450, 650, 450, 1040);
    neckGrad.addColorStop(0, '#e3b19c');
    neckGrad.addColorStop(0.3, '#f3cab8');
    neckGrad.addColorStop(1, '#e7b8a4');
    g.fillStyle = neckGrad;
    g.beginPath();
    g.moveTo(385, 670);
    g.lineTo(515, 670);
    g.lineTo(535, 810);
    g.bezierCurveTo(670, 855, 760, 920, 800, 1120);
    g.lineTo(100, 1120);
    g.bezierCurveTo(140, 920, 230, 855, 365, 810);
    g.closePath();
    g.fill();

    // 锁骨微光与阴影
    g.strokeStyle = 'rgba(176, 118, 96, 0.35)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(295, 892);
    g.quadraticCurveTo(375, 916, 430, 902);
    g.moveTo(605, 892);
    g.quadraticCurveTo(525, 916, 470, 902);
    g.stroke();

    // 浅奶白色吊带丝绸礼服
    const dressGrad = g.createLinearGradient(450, 950, 450, 1120);
    dressGrad.addColorStop(0, '#f8f4f9');
    dressGrad.addColorStop(1, '#d8d0e0');
    g.fillStyle = dressGrad;
    g.beginPath();
    g.moveTo(220, 1005);
    g.quadraticCurveTo(450, 950, 680, 1005);
    g.lineTo(740, 1120);
    g.lineTo(160, 1120);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ece6f2';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(310, 855); g.lineTo(290, 998);
    g.moveTo(590, 855); g.lineTo(610, 998);
    g.stroke();

    // 精致鹅蛋脸轮廓与立体光影
    const faceGrad = g.createRadialGradient(420, 415, 40, 450, 470, 270);
    faceGrad.addColorStop(0, '#fae0d2');
    faceGrad.addColorStop(0.55, '#f2c8b6');
    faceGrad.addColorStop(0.88, '#e3ae98');
    faceGrad.addColorStop(1, '#d29780');
    g.fillStyle = faceGrad;
    g.beginPath();
    g.moveTo(450, 215);
    g.bezierCurveTo(610, 215, 640, 390, 616, 520);
    g.bezierCurveTo(595, 635, 515, 725, 450, 728);
    g.bezierCurveTo(385, 725, 305, 635, 284, 520);
    g.bezierCurveTo(260, 390, 290, 215, 450, 215);
    g.fill();

    // 柔和自然肤质纹理（方便直观体验磨皮效果）
    g.save();
    g.globalAlpha = 0.08;
    for (let i = 0; i < 420; i++) {
      const rx = 310 + Math.random() * 280;
      const ry = 300 + Math.random() * 380;
      g.fillStyle = i % 2 === 0 ? '#a86752' : '#ffffff';
      g.beginPath();
      g.arc(rx, ry, 1 + Math.random() * 1.8, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // 脸颊自然底色微晕
    [350, 550].forEach((cx) => {
      const bgc = g.createRadialGradient(cx, 535, 8, cx, 535, 68);
      bgc.addColorStop(0, 'rgba(235, 130, 140, 0.24)');
      bgc.addColorStop(1, 'rgba(235, 130, 140, 0)');
      g.fillStyle = bgc;
      g.beginPath();
      g.arc(cx, 535, 68, 0, Math.PI * 2);
      g.fill();
    });

    // 眉毛
    g.strokeStyle = '#3c2a2c';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(318, 412); g.quadraticCurveTo(366, 392, 412, 408);
    g.moveTo(582, 412); g.quadraticCurveTo(534, 392, 488, 408);
    g.stroke();

    // 双眼（含虹膜高光与眼睫毛）
    function drawEye(cx, cy, dir) {
      // 眼影柔晕
      const es = g.createRadialGradient(cx, cy - 4, 8, cx, cy, 48);
      es.addColorStop(0, 'rgba(195, 125, 135, 0.34)');
      es.addColorStop(1, 'rgba(195, 125, 135, 0)');
      g.fillStyle = es;
      g.beginPath(); g.arc(cx, cy - 4, 48, 0, Math.PI * 2); g.fill();

      // 眼白
      g.fillStyle = '#fcf8f8';
      g.beginPath();
      g.moveTo(cx - 42, cy + 2);
      g.quadraticCurveTo(cx, cy - 26, cx + 42, cy + 2);
      g.quadraticCurveTo(cx, cy + 20, cx - 42, cy + 2);
      g.fill();

      // 虹膜
      g.save();
      g.clip();
      const iris = g.createRadialGradient(cx, cy, 3, cx, cy, 20);
      iris.addColorStop(0, '#1e161a');
      iris.addColorStop(0.55, '#523438');
      iris.addColorStop(1, '#26181c');
      g.fillStyle = iris;
      g.beginPath(); g.arc(cx, cy + 1, 19, 0, Math.PI * 2); g.fill();

      // 瞳孔与星点高光
      g.fillStyle = '#0e0a0c';
      g.beginPath(); g.arc(cx, cy + 1, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.92)';
      g.beginPath(); g.arc(cx - 6, cy - 6, 4.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + 6, cy + 6, 2.2, 0, Math.PI * 2); g.fill();
      g.restore();

      // 上眼线与眼尾微挑
      g.strokeStyle = '#24181c';
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(cx - 42, cy + 2);
      g.quadraticCurveTo(cx, cy - 26, dir > 0 ? cx + 46 : cx + 42, cy - 1);
      g.stroke();

      // 双眼皮褶皱
      g.strokeStyle = 'rgba(150, 95, 85, 0.45)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - 34, cy - 12);
      g.quadraticCurveTo(cx, cy - 34, cx + 36, cy - 12);
      g.stroke();
    }
    drawEye(368, 462, -1);
    drawEye(532, 462, 1);

    // 立体鼻梁高光与鼻翼柔影
    const noseHl = g.createLinearGradient(450, 465, 450, 565);
    noseHl.addColorStop(0, 'rgba(255,250,245,0.35)');
    noseHl.addColorStop(1, 'rgba(255,250,245,0.58)');
    g.strokeStyle = noseHl;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(450, 468); g.lineTo(450, 558);
    g.stroke();

    g.strokeStyle = 'rgba(176, 114, 96, 0.42)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(430, 566); g.quadraticCurveTo(450, 578, 470, 566);
    g.stroke();

    // 柔雾花瓣唇
    const lipGrad = g.createLinearGradient(450, 608, 450, 666);
    lipGrad.addColorStop(0, '#e07a8a');
    lipGrad.addColorStop(0.5, '#d45d72');
    lipGrad.addColorStop(1, '#e88b9a');
    g.fillStyle = lipGrad;
    g.beginPath();
    g.moveTo(396, 628);
    g.quadraticCurveTo(426, 606, 450, 619);
    g.quadraticCurveTo(474, 606, 504, 628);
    g.quadraticCurveTo(450, 642, 396, 628);
    g.fill();

    g.beginPath();
    g.moveTo(398, 629);
    g.quadraticCurveTo(450, 676, 502, 629);
    g.quadraticCurveTo(450, 640, 398, 629);
    g.fill();

    // 唇峰水光点
    g.fillStyle = 'rgba(255,255,255,0.42)';
    g.beginPath();
    g.ellipse(440, 644, 14, 4, 0, 0, Math.PI * 2);
    g.fill();

    // 前额八字碎发刘海
    g.fillStyle = '#241a20';
    g.beginPath();
    g.moveTo(450, 175);
    g.bezierCurveTo(340, 185, 255, 290, 240, 465);
    g.bezierCurveTo(275, 380, 315, 285, 438, 246);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(450, 175);
    g.bezierCurveTo(560, 185, 645, 290, 660, 465);
    g.bezierCurveTo(625, 380, 585, 285, 462, 246);
    g.closePath();
    g.fill();

    // 发丝高光
    g.strokeStyle = 'rgba(255, 235, 245, 0.14)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(450, 355, 195, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();

    // 同步到基础液化层并清空美妆层
    baseSnapshot = null; baseCtx.clearRect(0, 0, W, H);
    baseCtx.drawImage(sourceCanvas, 0, 0);
    makeupSnapshot = null; makeupCtx.clearRect(0, 0, W, H);
  }

  // 从外部图片载入画布（限制最大边长 1400px 保持实时交互流畅）
  function loadImageToCanvas(img) {
    newDocument();
    const MAX_DIM = +document.getElementById('resolution').value;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (w > MAX_DIM || h > MAX_DIM) {
      const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }
    sourceCanvas.width = baseCanvas.width = makeupCanvas.width = w;
    sourceCanvas.height = baseCanvas.height = makeupCanvas.height = h;
    sourceCtx.clearRect(0, 0, w, h);
    sourceCtx.drawImage(img, 0, 0, w, h);
    baseSnapshot = null; baseCtx.clearRect(0, 0, w, h);
    baseCtx.drawImage(sourceCanvas, 0, 0);
    makeupSnapshot = null; makeupCtx.clearRect(0, 0, w, h);
    state.stickers = [];
    state.selectedStickerId = null;
    updateStickerInspector();
    pushHistory('载入新照片');
    scheduleRender();
  }

  // ---------------------------------------------------------
  // 2. 撤销 / 重做历史管理
  // ---------------------------------------------------------
  let baseSnapshot, makeupSnapshot, imageTicket = 0;
  function newDocument() {
    imageTicket++;
    historyStack.length = 0;
    historyIndex = -1;
    baseSnapshot = makeupSnapshot = null;
    state.comparing = isPointerDown = false;
    stickerDragMode = null;
    updateStageBadge();
  }

  function snapshotState() {
    return {
      customLut: state.customLut,
      filterId: state.filterId,
      filterStrength: state.filterStrength,
      lutKey: state.lutKey,
      lutStrength: state.lutStrength,
      beauty: Object.assign({}, state.beauty),
      adjust: Object.assign({}, state.adjust),
      frame: Object.assign({}, state.frame),
      stickers: state.stickers.map((s) => Object.assign({}, s)),
      baseImage: baseSnapshot || (baseSnapshot = baseCtx.getImageData(0, 0, baseCanvas.width, baseCanvas.height)),
      makeupImage: makeupSnapshot || (makeupSnapshot = makeupCtx.getImageData(0, 0, makeupCanvas.width, makeupCanvas.height))
    };
  }

  function pushHistory() {
    if (historyIndex < historyStack.length - 1) {
      historyStack.splice(historyIndex + 1);
    }
    historyStack.push(snapshotState());
    function bytes() {
      const buffers = new Set();
      for (const h of historyStack) {
        buffers.add(h.baseImage.data);
        buffers.add(h.makeupImage.data);
        if (h.customLut) buffers.add(h.customLut.data);
      }
      return [...buffers].reduce((sum, b) => sum + b.byteLength, 0);
    }
    while (historyStack.length > 1 && (historyStack.length > MAX_HISTORY || bytes() > 80 * 1024 * 1024)) {
      historyStack.shift();
    }
    historyIndex = historyStack.length - 1;
    updateHistoryButtons();
  }

  function restoreHistory(idx) {
    const snap = historyStack[idx];
    if (!snap) return;
    baseSnapshot = snap.baseImage;
    makeupSnapshot = snap.makeupImage;
    state.customLut = snap.customLut;
    state.filterId = snap.filterId;
    state.filterStrength = snap.filterStrength;
    state.lutKey = snap.lutKey;
    state.lutStrength = snap.lutStrength;
    state.beauty = Object.assign({}, snap.beauty);
    state.adjust = Object.assign({}, snap.adjust);
    state.frame = Object.assign({}, snap.frame);
    state.stickers = snap.stickers.map((s) => Object.assign({}, s));
    state.selectedStickerId = null;
    baseCtx.putImageData(snap.baseImage, 0, 0);
    makeupCtx.putImageData(snap.makeupImage, 0, 0);
    syncControlsFromState();
    updateHistoryButtons();
    scheduleRender();
  }

  function updateHistoryButtons() {
    document.getElementById('btnUndo').disabled = historyIndex <= 0;
    document.getElementById('btnRedo').disabled = historyIndex >= historyStack.length - 1;
  }

  // ---------------------------------------------------------
  // 3. 图像处理管线（美颜 + 调色 + 风格滤镜 + 3D LUT + 画框 + 贴纸）
  // ---------------------------------------------------------
  function isSkinPixel(r, g, b) {
    return (
      r > 95 && g > 40 && b > 20 &&
      (Math.max(r, g, b) - Math.min(r, g, b)) > 15 &&
      Math.abs(r - g) > 12 && r > g && r > b
    );
  }

  function applySkinSmoothing(srcData, w, h, amount) {
    if (amount <= 0) return;
    const strength = amount / 100;
    const radius = strength > 0.55 ? 2 : 1;
    const copy = new Uint8ClampedArray(srcData);
    const threshold = 24 + strength * 26;

    for (let y = radius; y < h - radius; y++) {
      for (let x = radius; x < w - radius; x++) {
        const idx = (y * w + x) * 4;
        const r0 = copy[idx], g0 = copy[idx + 1], b0 = copy[idx + 2];
        if (!isSkinPixel(r0, g0, b0)) continue;

        let sr = r0, sg = g0, sb = b0, count = 1;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nIdx = ((y + dy) * w + (x + dx)) * 4;
            const nr = copy[nIdx], ng = copy[nIdx + 1], nb = copy[nIdx + 2];
            if (Math.abs(nr - r0) + Math.abs(ng - g0) + Math.abs(nb - b0) < threshold * 2.2) {
              sr += nr; sg += ng; sb += nb; count++;
            }
          }
        }
        const mix = strength * 0.78;
        srcData[idx] = r0 * (1 - mix) + (sr / count) * mix;
        srcData[idx + 1] = g0 * (1 - mix) + (sg / count) * mix;
        srcData[idx + 2] = b0 * (1 - mix) + (sb / count) * mix;
      }
    }
  }

  function applySharpen(data, w, h, amount) {
    if (amount <= 0) return;
    const k = (amount / 100) * 0.65;
    const copy = new Uint8ClampedArray(data);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const avg = (
            copy[i - 4 + c] + copy[i + 4 + c] +
            copy[i - w * 4 + c] + copy[i + w * 4 + c]
          ) * 0.25;
          const v = copy[i + c] + (copy[i + c] - avg) * k;
          data[i + c] = v < 0 ? 0 : (v > 255 ? 255 : v);
        }
      }
    }
  }

  function getActiveLUT() {
    if (state.lutKey === 'none') return null;
    if (state.lutKey === 'custom') return state.customLut;
    return window.LuminaLUT.BUILTIN_LUTS[state.lutKey] || null;
  }

  function renderComposite(forExport) {
    const w = baseCanvas.width;
    const h = baseCanvas.height;
    compositeCanvas.width = w;
    compositeCanvas.height = h;

    // 对比原图模式
    if (state.comparing && !forExport) {
      mainCanvas.width = w;
      mainCanvas.height = h;
      ctx.drawImage(sourceCanvas, 0, 0);
      return;
    }

    // Step 1: 合并液化底图 + 独立美妆笔刷层
    compCtx.clearRect(0, 0, w, h);
    compCtx.drawImage(baseCanvas, 0, 0);
    compCtx.drawImage(makeupCanvas, 0, 0);

    // Step 2: 像素级美颜 + 风格滤镜 + 光影调色 + 3D LUT
    const imgData = compCtx.getImageData(0, 0, w, h);
    const data = imgData.data;

    if (state.beauty.smooth > 0) {
      applySkinSmoothing(data, w, h, state.beauty.smooth);
    }

    const filterDef = FILTERS.find((f) => f.id === state.filterId) || FILTERS[0];
    const fStr = state.filterId === 'none' ? 0 : state.filterStrength / 100;
    const fc = filterDef.cfg || {};

    const exp = state.adjust.exposure + (fc.exp || 0) * fStr;
    const con = state.adjust.contrast + (fc.con || 0) * fStr;
    const sat = state.adjust.saturation + (fc.sat || 0) * fStr;
    const temp = state.adjust.temp + (fc.temp || 0) * fStr;
    const hl = state.adjust.highlights;
    const sh = state.adjust.shadows;
    const lift = (fc.lift || 0) * fStr;
    const tint = fc.tint || [0, 0, 0];
    const bwMix = fc.bw ? fStr : 0;

    const whiten = state.beauty.whiten / 100;
    const rosy = state.beauty.rosy / 100;
    const grain = state.adjust.grain;
    let seed = 413271;

    const expMul = Math.pow(2, exp / 55);
    const conFactor = (259 * (con * 2.2 + 255)) / (255 * (259 - con * 2.2));
    const satMul = 1 + sat / 100;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // 肤色感知冷白与红润
      if (whiten > 0 || rosy > 0) {
        if (isSkinPixel(r, g, b)) {
          if (whiten > 0) {
            r += whiten * 20;
            g += whiten * 21;
            b += whiten * 25;
          }
          if (rosy > 0) {
            r += rosy * 18;
            g -= rosy * 4;
            b += rosy * 5;
          }
        }
      }

      // 曝光与黑位提升
      r = r * expMul + lift;
      g = g * expMul + lift;
      b = b * expMul + lift;

      // 高光 / 阴影
      const luma0 = 0.299 * r + 0.587 * g + 0.114 * b;
      if (hl !== 0 && luma0 > 128) {
        const wH = (luma0 - 128) / 127;
        const delta = hl * 0.7 * wH;
        r += delta; g += delta; b += delta;
      }
      if (sh !== 0 && luma0 < 128) {
        const wS = (128 - luma0) / 128;
        const delta = sh * 0.75 * wS;
        r += delta; g += delta; b += delta;
      }

      // 对比度
      r = conFactor * (r - 128) + 128;
      g = conFactor * (g - 128) + 128;
      b = conFactor * (b - 128) + 128;

      // 色温 + 滤镜色调微调
      r += temp * 0.75 + tint[0] * fStr;
      g += tint[1] * fStr;
      b -= temp * 0.75 - tint[2] * fStr;

      // 饱和度 & 黑白混合
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satMul;
      g = gray + (g - gray) * satMul;
      b = gray + (b - gray) * satMul;

      if (bwMix > 0) {
        const bw = 0.3 * r + 0.59 * g + 0.11 * b;
        r = r * (1 - bwMix) + bw * bwMix;
        g = g * (1 - bwMix) + bw * bwMix;
        b = b * (1 - bwMix) + bw * bwMix;
      }

      // 胶片颗粒
      if (grain > 0) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const n = (seed / 4294967296 - 0.5) * grain * 0.9;
        r += n; g += n; b += n;
      }

      data[i] = r < 0 ? 0 : (r > 255 ? 255 : r);
      data[i + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
      data[i + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
    }

    // 清晰锐化
    if (state.beauty.sharpen > 0) {
      applySharpen(data, w, h, state.beauty.sharpen);
    }

    // 自定义 / 内置 3D LUT 三线性插值
    const activeLut = getActiveLUT();
    if (activeLut && state.lutStrength > 0) {
      window.LuminaLUT.applyLUTToImageData(imgData, activeLut, state.lutStrength / 100);
    }

    compCtx.putImageData(imgData, 0, 0);

    // 暗角效果
    if (state.adjust.vignette > 0) {
      const vg = compCtx.createRadialGradient(
        w / 2, h / 2, Math.min(w, h) * 0.25,
        w / 2, h / 2, Math.max(w, h) * 0.72
      );
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${(state.adjust.vignette / 100) * 0.78})`);
      compCtx.fillStyle = vg;
      compCtx.fillRect(0, 0, w, h);
    }

    // Step 3: 绘制人像妆容贴纸层
    drawStickersLayer(compCtx, !forExport);

    // Step 4: 绘制美学画框与日期水印到主画布
    renderWithFrame(mainCanvas, ctx, compositeCanvas, forExport);
  }

  function drawStickersLayer(targetCtx, showControls) {
    state.stickers.forEach((st) => {
      const def = window.LuminaStickers.LIST.find((d) => d.id === st.defId);
      if (!def || !def.img.complete) return;

      const baseSize = 130;
      const drawW = baseSize * st.scale;
      const drawH = baseSize * st.scale;

      targetCtx.save();
      targetCtx.translate(st.x, st.y);
      targetCtx.rotate(st.rotation);
      targetCtx.globalAlpha = st.opacity;
      targetCtx.globalCompositeOperation = st.blendMode || 'source-over';
      targetCtx.scale(st.flipX ? -1 : 1, 1);
      targetCtx.drawImage(def.img, -drawW / 2, -drawH / 2, drawW, drawH);
      targetCtx.restore();

      if (showControls && st.id === state.selectedStickerId && state.activeTab === 'sticker') {
        targetCtx.save();
        targetCtx.translate(st.x, st.y);
        targetCtx.rotate(st.rotation);
        targetCtx.strokeStyle = '#F472B6';
        targetCtx.lineWidth = 2.5;
        targetCtx.setLineDash([6, 4]);
        targetCtx.strokeRect(-drawW / 2, -drawH / 2, drawW, drawH);
        targetCtx.setLineDash([]);

        // 右上角删除按钮
        targetCtx.fillStyle = '#F85149';
        targetCtx.beginPath();
        targetCtx.arc(drawW / 2, -drawH / 2, 15, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.strokeStyle = '#fff';
        targetCtx.lineWidth = 2.5;
        targetCtx.beginPath();
        targetCtx.moveTo(drawW / 2 - 5, -drawH / 2 - 5);
        targetCtx.lineTo(drawW / 2 + 5, -drawH / 2 + 5);
        targetCtx.moveTo(drawW / 2 + 5, -drawH / 2 - 5);
        targetCtx.lineTo(drawW / 2 - 5, -drawH / 2 + 5);
        targetCtx.stroke();

        // 右下角缩放旋转手柄
        targetCtx.fillStyle = '#F472B6';
        targetCtx.beginPath();
        targetCtx.arc(drawW / 2, drawH / 2, 15, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.strokeStyle = '#fff';
        targetCtx.lineWidth = 2.2;
        targetCtx.beginPath();
        targetCtx.arc(drawW / 2, drawH / 2, 6, 0.2, Math.PI * 1.6);
        targetCtx.stroke();
        targetCtx.restore();
      }
    });
  }

  function renderWithFrame(outCanvas, outCtx, imgCanvas) {
    const w = imgCanvas.width;
    const h = imgCanvas.height;
    const style = state.frame.style;

    let padTop = 0, padSide = 0, padBottom = 0;
    let bgColor = '#0D1117';

    if (style === 'polaroid') {
      padSide = Math.round(w * 0.055);
      padTop = Math.round(w * 0.055);
      padBottom = Math.round(h * 0.16);
      bgColor = '#F7F5F0';
    } else if (style === 'minimal') {
      padSide = padTop = padBottom = Math.round(w * 0.06);
      bgColor = '#FFFFFF';
    } else if (style === 'cinema') {
      padTop = padBottom = Math.round(h * 0.11);
      bgColor = '#090B0E';
    } else if (style === 'magazine') {
      padSide = Math.round(w * 0.04);
      padTop = Math.round(h * 0.04);
      padBottom = Math.round(h * 0.08);
      bgColor = '#12151C';
    }

    outCanvas.width = w + padSide * 2;
    outCanvas.height = h + padTop + padBottom;
    document.getElementById('dimensions').textContent = outCanvas.width + ' × ' + outCanvas.height + ' px';
    outCtx.fillStyle = bgColor;
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    outCtx.drawImage(imgCanvas, padSide, padTop);

    // 画框排版文字
    if (style === 'polaroid') {
      outCtx.fillStyle = '#334155';
      outCtx.font = `italic 600 ${Math.round(w * 0.036)}px Georgia, serif`;
      outCtx.textAlign = 'center';
      outCtx.fillText(state.frame.subtitle || 'LUMINA STUDIO', outCanvas.width / 2, padTop + h + padBottom * 0.56);
    } else if (style === 'cinema') {
      outCtx.fillStyle = 'rgba(248,250,252,0.82)';
      outCtx.font = `500 ${Math.round(w * 0.025)}px "PingFang SC", sans-serif`;
      outCtx.textAlign = 'center';
      outCtx.fillText(state.frame.subtitle || 'THE ART OF PORTRAIT · 35MM FILM', outCanvas.width / 2, padTop + h + padBottom * 0.58);
    } else if (style === 'magazine') {
      outCtx.fillStyle = 'rgba(255,255,255,0.92)';
      outCtx.font = `700 ${Math.round(w * 0.11)}px Georgia, serif`;
      outCtx.textAlign = 'center';
      outCtx.fillText('LUMINA', outCanvas.width / 2, padTop + Math.round(w * 0.12));
      outCtx.fillStyle = '#F9A8D4';
      outCtx.font = `600 ${Math.round(w * 0.024)}px monospace`;
      outCtx.fillText('ISSUE NO. 26 · WINTER EDITION', outCanvas.width / 2, padTop + h + padBottom * 0.62);
    }

    // 胶片复古日期水印
    if (state.frame.dateStamp) {
      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const stamp = `'${yy}  ${mm}  ${dd}`;
      outCtx.save();
      outCtx.font = `bold ${Math.round(w * 0.038)}px "Courier New", monospace`;
      outCtx.textAlign = 'right';
      outCtx.shadowColor = 'rgba(255, 90, 20, 0.9)';
      outCtx.shadowBlur = 10;
      outCtx.fillStyle = '#FF9A3C';
      outCtx.fillText(stamp, padSide + w - Math.round(w * 0.045), padTop + h - Math.round(h * 0.04));
      outCtx.restore();
    }
  }

  function scheduleRender() {
    if (renderPending) return;
    renderPending = true;
    requestAnimationFrame(() => {
      renderPending = false;
      renderComposite(false);
    });
  }

  // ---------------------------------------------------------
  // 4. 交互坐标映射（兼容画框边距）
  // ---------------------------------------------------------
  function getFrameOffsets() {
    const w = baseCanvas.width, h = baseCanvas.height;
    const s = state.frame.style;
    if (s === 'polaroid') return { x: Math.round(w * 0.055), y: Math.round(w * 0.055) };
    if (s === 'minimal') return { x: Math.round(w * 0.06), y: Math.round(w * 0.06) };
    if (s === 'cinema') return { x: 0, y: Math.round(h * 0.11) };
    if (s === 'magazine') return { x: Math.round(w * 0.04), y: Math.round(h * 0.04) };
    return { x: 0, y: 0 };
  }

  function clientToImagePoint(clientX, clientY) {
    const rect = mainCanvas.getBoundingClientRect();
    const scaleX = mainCanvas.width / rect.width;
    const scaleY = mainCanvas.height / rect.height;
    const off = getFrameOffsets();
    return {
      x: (clientX - rect.left) * scaleX - off.x,
      y: (clientY - rect.top) * scaleY - off.y,
      displayScale: rect.width / mainCanvas.width
    };
  }

  // ---------------------------------------------------------
  // 5. 交互式液化算法（瘦脸推拉 / 大眼膨胀 / 局部收紧）
  // ---------------------------------------------------------
  function applyLiquifyBrush(x0, y0, x1, y1) {
    const w = baseCanvas.width, h = baseCanvas.height;
    const radius = state.liquify.size;
    const strength = state.liquify.strength / 100;
    const mode = state.liquify.mode;

    const cx = Math.round(x1), cy = Math.round(y1);
    const minX = Math.max(0, cx - radius);
    const minY = Math.max(0, cy - radius);
    const maxX = Math.min(w - 1, cx + radius);
    const maxY = Math.min(h - 1, cy + radius);
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw <= 2 || bh <= 2) return;

    const srcImg = baseCtx.getImageData(minX, minY, bw, bh);
    const dstImg = baseCtx.createImageData(bw, bh);
    const src = srcImg.data;
    const dst = dstImg.data;
    const r2 = radius * radius;
    const dxMove = x1 - x0;
    const dyMove = y1 - y0;

    for (let y = 0; y < bh; y++) {
      const py = minY + y;
      for (let x = 0; x < bw; x++) {
        const px = minX + x;
        const dx = px - x1;
        const dy = py - y1;
        const d2 = dx * dx + dy * dy;
        const outIdx = (y * bw + x) * 4;

        if (d2 >= r2) {
          dst[outIdx] = src[outIdx];
          dst[outIdx + 1] = src[outIdx + 1];
          dst[outIdx + 2] = src[outIdx + 2];
          dst[outIdx + 3] = src[outIdx + 3];
          continue;
        }

        const falloff = Math.pow(1 - Math.sqrt(d2) / radius, 2);
        let sx = px, sy = py;

        if (mode === 'push') {
          sx = px - dxMove * falloff * (0.45 + strength * 0.55);
          sy = py - dyMove * falloff * (0.45 + strength * 0.55);
        } else if (mode === 'bloat') {
          const factor = 1 - falloff * strength * 0.24;
          sx = x1 + dx * factor;
          sy = y1 + dy * factor;
        } else if (mode === 'pinch') {
          const factor = 1 + falloff * strength * 0.24;
          sx = x1 + dx * factor;
          sy = y1 + dy * factor;
        }

        const lx = Math.max(0, Math.min(bw - 1.001, sx - minX));
        const ly = Math.max(0, Math.min(bh - 1.001, sy - minY));
        const ix = Math.floor(lx), iy = Math.floor(ly);
        const fx = lx - ix, fy = ly - iy;

        const i00 = (iy * bw + ix) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + bw * 4;
        const i11 = i01 + 4;

        for (let c = 0; c < 4; c++) {
          const v0 = src[i00 + c] * (1 - fx) + src[i10 + c] * fx;
          const v1 = src[i01 + c] * (1 - fx) + src[i11 + c] * fx;
          dst[outIdx + c] = v0 * (1 - fy) + v1 * fy;
        }
      }
    }

    baseSnapshot = null; baseCtx.putImageData(dstImg, minX, minY);
    scheduleRender();
  }

  // ---------------------------------------------------------
  // 6. 交互式美妆笔刷系统（独立分层）
  // ---------------------------------------------------------
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function applyMakeupStroke(x, y) {
    makeupSnapshot = null;
    const tool = state.makeup.tool;
    const radius = state.makeup.size;
    const alpha = (state.makeup.opacity / 100) * 0.24;

    makeupCtx.save();

    if (tool === 'eraser') {
      makeupCtx.globalCompositeOperation = 'destination-out';
      const g = makeupCtx.createRadialGradient(x, y, 2, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${Math.min(1, alpha * 3.5)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      makeupCtx.fillStyle = g;
      makeupCtx.beginPath();
      makeupCtx.arc(x, y, radius, 0, Math.PI * 2);
      makeupCtx.fill();
      makeupCtx.restore();
      scheduleRender();
      return;
    }

    let rgb = hexToRgb(state.makeup.color);
    let mode = 'source-over';
    if (tool === 'highlight') {
      rgb = { r: 255, g: 248, b: 240 };
      mode = 'lighter';
    } else if (tool === 'contour') {
      rgb = { r: 108, g: 72, b: 56 };
      mode = 'multiply';
    } else if (tool === 'lip') {
      mode = 'source-over';
    }

    makeupCtx.globalCompositeOperation = mode;
    const grad = makeupCtx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
    grad.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${tool === 'lip' ? alpha * 1.6 : alpha})`);
    grad.addColorStop(0.55, `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha * 0.45})`);
    grad.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
    makeupCtx.fillStyle = grad;
    makeupCtx.beginPath();
    makeupCtx.arc(x, y, radius, 0, Math.PI * 2);
    makeupCtx.fill();

    // 高光星河碎钻闪粉粒子
    if (tool === 'highlight' && state.makeup.glitter) {
      makeupCtx.globalCompositeOperation = 'source-over';
      const count = Math.max(2, Math.round(radius / 18));
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * radius * 0.78;
        const sx = x + Math.cos(ang) * dist;
        const sy = y + Math.sin(ang) * dist;
        const sz = 1.2 + Math.random() * 2.4;
        makeupCtx.fillStyle = Math.random() > 0.35
          ? `rgba(255,255,255,${0.55 + Math.random() * 0.45})`
          : `rgba(249,168,212,${0.55 + Math.random() * 0.4})`;
        makeupCtx.beginPath();
        makeupCtx.arc(sx, sy, sz, 0, Math.PI * 2);
        makeupCtx.fill();
      }
    }

    makeupCtx.restore();
    scheduleRender();
  }

  // ---------------------------------------------------------
  // 7. 画布指针事件（液化 / 美妆笔刷 / 贴纸拖拽缩放旋转）
  // ---------------------------------------------------------
  function hitTestSticker(pt) {
    // 优先检测当前选中贴纸的控制手柄
    if (state.selectedStickerId) {
      const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
      if (sel) {
        const half = (130 * sel.scale) / 2;
        const cos = Math.cos(-sel.rotation), sin = Math.sin(-sel.rotation);
        const dx = pt.x - sel.x, dy = pt.y - sel.y;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;

        if (Math.hypot(lx - half, ly + half) < 22) return { sticker: sel, hit: 'delete' };
        if (Math.hypot(lx - half, ly - half) < 22) return { sticker: sel, hit: 'transform' };
      }
    }

    for (let i = state.stickers.length - 1; i >= 0; i--) {
      const st = state.stickers[i];
      const half = (130 * st.scale) / 2;
      const cos = Math.cos(-st.rotation), sin = Math.sin(-st.rotation);
      const dx = pt.x - st.x, dy = pt.y - st.y;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= half && Math.abs(ly) <= half) {
        return { sticker: st, hit: 'move' };
      }
    }
    return null;
  }

  function updateBrushCursor(e) {
    if (state.activeTab !== 'liquify' && state.activeTab !== 'makeup') {
      brushCursor.style.display = 'none';
      return;
    }
    const rect = mainCanvas.getBoundingClientRect();
    const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    if (!inside) {
      brushCursor.style.display = 'none';
      return;
    }
    const scale = rect.width / mainCanvas.width;
    const r = (state.activeTab === 'liquify' ? state.liquify.size : state.makeup.size) * scale;
    brushCursor.style.display = 'block';
    brushCursor.style.width = `${r * 2}px`;
    brushCursor.style.height = `${r * 2}px`;
    brushCursor.style.left = `${e.clientX}px`;
    brushCursor.style.top = `${e.clientY}px`;
  }

  mainCanvas.addEventListener('pointerdown', (e) => {
    if (state.comparing) return;
    mainCanvas.setPointerCapture(e.pointerId);
    const pt = clientToImagePoint(e.clientX, e.clientY);
    isPointerDown = true;
    lastPt = pt;

    if (state.activeTab === 'sticker') {
      const hit = hitTestSticker(pt);
      if (hit) {
        if (hit.hit === 'delete') {
          state.stickers = state.stickers.filter((s) => s.id !== hit.sticker.id);
          state.selectedStickerId = null;
          isPointerDown = false;
          updateStickerInspector();
          pushHistory();
          scheduleRender();
          return;
        }
        state.selectedStickerId = hit.sticker.id;
        stickerDragMode = hit.hit;
        stickerStart = {
          x: hit.sticker.x,
          y: hit.sticker.y,
          scale: hit.sticker.scale,
          rotation: hit.sticker.rotation,
          ptX: pt.x,
          ptY: pt.y,
          startDist: Math.hypot(pt.x - hit.sticker.x, pt.y - hit.sticker.y) || 1,
          startAngle: Math.atan2(pt.y - hit.sticker.y, pt.x - hit.sticker.x)
        };
        updateStickerInspector();
        scheduleRender();
      } else {
        state.selectedStickerId = null;
        stickerDragMode = null;
        updateStickerInspector();
        scheduleRender();
      }
      return;
    }

    if (state.activeTab === 'liquify' && state.liquify.mode !== 'push') {
      applyLiquifyBrush(pt.x, pt.y, pt.x, pt.y);
    } else if (state.activeTab === 'makeup') {
      applyMakeupStroke(pt.x, pt.y);
    }
  });

  mainCanvas.addEventListener('pointermove', (e) => {
    updateBrushCursor(e);
    if (!isPointerDown) return;
    const pt = clientToImagePoint(e.clientX, e.clientY);

    if (state.activeTab === 'sticker' && stickerDragMode && state.selectedStickerId) {
      const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
      if (!sel) return;
      if (stickerDragMode === 'move') {
        sel.x = stickerStart.x + (pt.x - stickerStart.ptX);
        sel.y = stickerStart.y + (pt.y - stickerStart.ptY);
      } else if (stickerDragMode === 'transform') {
        const dist = Math.hypot(pt.x - sel.x, pt.y - sel.y) || 1;
        const ang = Math.atan2(pt.y - sel.y, pt.x - sel.x);
        sel.scale = Math.max(0.25, Math.min(3.5, stickerStart.scale * (dist / stickerStart.startDist)));
        sel.rotation = stickerStart.rotation + (ang - stickerStart.startAngle);
      }
      scheduleRender();
      return;
    }

    if (state.activeTab === 'liquify') {
      applyLiquifyBrush(lastPt.x, lastPt.y, pt.x, pt.y);
      lastPt = pt;
    } else if (state.activeTab === 'makeup') {
      const steps = Math.max(1, Math.ceil(Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) / 6));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        applyMakeupStroke(lastPt.x + (pt.x - lastPt.x) * t, lastPt.y + (pt.y - lastPt.y) * t);
      }
      lastPt = pt;
    }
  });

  function endPointer() {
    if (!isPointerDown) return;
    isPointerDown = false;
    stickerDragMode = null;
    if (state.activeTab === 'liquify' || state.activeTab === 'makeup' || state.activeTab === 'sticker') {
      pushHistory();
    }
  }
  mainCanvas.addEventListener('pointerup', endPointer);
  mainCanvas.addEventListener('pointercancel', endPointer);
  mainCanvas.addEventListener('pointerleave', () => { brushCursor.style.display = 'none'; });

  // ---------------------------------------------------------
  // 8. UI 控件初始化与绑定
  // ---------------------------------------------------------
  function initUI() {
    // 左侧导航切换
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.panel-section').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        state.activeTab = btn.dataset.tab;
        document.getElementById(`panel-${state.activeTab}`).classList.add('active');
        brushCursor.style.display = 'none';
        updateStageBadge();
        scheduleRender();
      });
    });

    // 渲染 9 款滤镜网格
    const filterGrid = document.getElementById('filterGrid');
    FILTERS.forEach((f) => {
      const el = document.createElement('button');
      el.className = 'preset-chip' + (f.id === state.filterId ? ' active' : '');
      el.dataset.filter = f.id;
      el.innerHTML = `<div class="preset-swatch" style="background:${f.swatch}"></div><span class="preset-name">${f.name}</span>`;
      el.addEventListener('click', () => {
        state.filterId = f.id;
        filterGrid.querySelectorAll('.preset-chip').forEach((c) => c.classList.toggle('active', c.dataset.filter === f.id));
        pushHistory();
        scheduleRender();
      });
      filterGrid.appendChild(el);
    });

    // 渲染内置 3D LUT 网格
    const lutPresets = [
      { key: 'none', name: '不使用 LUT', swatch: 'linear-gradient(135deg,#1f2937,#374151)' },
      { key: 'fuji_nc', name: '富士 NC 负片', swatch: 'linear-gradient(135deg,#1e3a3a,#d6a87c)' },
      { key: 'kodak_portra', name: '柯达 Portra 400', swatch: 'linear-gradient(135deg,#f5d0a9,#e89f83)' },
      { key: 'teal_orange', name: '冷调青橙电影', swatch: 'linear-gradient(135deg,#0f766e,#f97316)' },
      { key: 'morandi_cream', name: '莫兰迪奶油灰', swatch: 'linear-gradient(135deg,#d6ccc2,#e5d4ce)' }
    ];
    const lutGrid = document.getElementById('lutGrid');
    lutPresets.forEach((lp) => {
      const el = document.createElement('button');
      el.className = 'preset-chip' + (lp.key === state.lutKey ? ' active' : '');
      el.dataset.lut = lp.key;
      el.innerHTML = `<div class="preset-swatch" style="background:${lp.swatch}"></div><span class="preset-name">${lp.name}</span>`;
      el.addEventListener('click', () => {
        state.lutKey = lp.key;
        syncLutActiveChips();
        pushHistory();
        scheduleRender();
      });
      lutGrid.appendChild(el);
    });

    // 导入 .cube LUT 文件
    const lutFileInput = document.getElementById('lutFileInput');
    document.getElementById('lutDropzone').addEventListener('click', () => lutFileInput.click());
    lutFileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) handleCubeFile(file);
      lutFileInput.value = '';
    });

    // 一键下载示例 .cube 文件
    document.getElementById('btnDownloadSampleLut').addEventListener('click', () => {
      const txt = window.LuminaLUT.exportLUTToCubeText(window.LuminaLUT.BUILTIN_LUTS.fuji_nc);
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      saveBlob(blob,'Lumina_Fuji_NC_Sample.cube');
    });

    // 美妆色板
    const colorDots = document.getElementById('makeupColorDots');
    BLUSH_COLORS.forEach((c) => {
      const dot = document.createElement('button');
      dot.className = 'color-dot' + (c.hex === state.makeup.color ? ' active' : '');
      dot.style.background = c.hex;
      dot.title = c.name;
      dot.dataset.hex = c.hex;
      dot.addEventListener('click', () => {
        state.makeup.color = c.hex;
        document.getElementById('makeupCustomColor').value = c.hex;
        colorDots.querySelectorAll('.color-dot').forEach((d) => d.classList.toggle('active', d.dataset.hex === c.hex));
      });
      colorDots.appendChild(dot);
    });
    document.getElementById('makeupCustomColor').addEventListener('input', (e) => {
      state.makeup.color = e.target.value;
      colorDots.querySelectorAll('.color-dot').forEach((d) => d.classList.remove('active'));
    });

    // 美妆工具按钮
    document.querySelectorAll('[data-makeup-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.makeup.tool = btn.dataset.makeupTool;
        document.querySelectorAll('[data-makeup-tool]').forEach((b) => b.classList.toggle('active', b === btn));
        updateStageBadge();
      });
    });
    document.getElementById('chkGlitter').addEventListener('change', (e) => {
      state.makeup.glitter = e.target.checked;
    });
    document.getElementById('btnClearMakeup').addEventListener('click', () => {
      makeupSnapshot = null; makeupCtx.clearRect(0, 0, makeupCanvas.width, makeupCanvas.height);
      pushHistory();
      scheduleRender();
      showToast('已清除全部美妆笔刷层');
    });

    // 液化模式切换与重置
    document.querySelectorAll('[data-liquify-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.liquify.mode = btn.dataset.liquifyMode;
        document.querySelectorAll('[data-liquify-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        updateStageBadge();
      });
    });
    document.getElementById('btnResetLiquify').addEventListener('click', () => {
      baseSnapshot = null; baseCtx.clearRect(0, 0, baseCanvas.width, baseCanvas.height);
      baseCtx.drawImage(sourceCanvas, 0, 0);
      pushHistory();
      scheduleRender();
      showToast('已重置全部液化变形');
    });

    // 14 款人像妆容贴纸渲染
    const eyeGrid = document.getElementById('stickerEyeGrid');
    const cheekGrid = document.getElementById('stickerCheekGrid');
    window.LuminaStickers.LIST.forEach((st) => {
      const btn = document.createElement('button');
      btn.className = 'sticker-btn';
      btn.innerHTML = `<img src="${st.url}" alt="${st.name}"/><span>${st.name}</span>`;
      btn.addEventListener('click', () => {
        const newItem = {
          id: 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          defId: st.id,
          x: baseCanvas.width * (0.42 + Math.random() * 0.16),
          y: baseCanvas.height * (st.category === 'eye' ? 0.42 : 0.52),
          scale: 0.9,
          rotation: 0,
          opacity: 0.95,
          flipX: false,
          blendMode: 'source-over'
        };
        state.stickers.push(newItem);
        state.selectedStickerId = newItem.id;
        updateStickerInspector();
        pushHistory();
        scheduleRender();
      });
      (st.category === 'eye' ? eyeGrid : cheekGrid).appendChild(btn);
    });

    // 贴纸选中态属性控制
    document.getElementById('stickerOpacity').addEventListener('input', (e) => {
      const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
      if (!sel) return;
      sel.opacity = Number(e.target.value) / 100;
      document.getElementById('valStickerOpacity').textContent = `${e.target.value}%`;
      scheduleRender();
    });
    document.getElementById('stickerOpacity').addEventListener('change', () => pushHistory());
    document.getElementById('stickerBlend').addEventListener('change', (e) => {
      const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
      if (!sel) return;
      sel.blendMode = e.target.value;
      pushHistory();
      scheduleRender();
    });
    document.getElementById('btnStickerFlip').addEventListener('click', () => {
      const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
      if (!sel) return;
      sel.flipX = !sel.flipX;
      pushHistory();
      scheduleRender();
    });
    document.getElementById('btnStickerTop').addEventListener('click', () => {
      const idx = state.stickers.findIndex((s) => s.id === state.selectedStickerId);
      if (idx < 0) return;
      const [item] = state.stickers.splice(idx, 1);
      state.stickers.push(item);
      pushHistory();
      scheduleRender();
    });
    document.getElementById('btnStickerDelete').addEventListener('click', () => {
      if (!state.selectedStickerId) return;
      state.stickers = state.stickers.filter((s) => s.id !== state.selectedStickerId);
      state.selectedStickerId = null;
      updateStickerInspector();
      pushHistory();
      scheduleRender();
    });

    // 画框与日期水印
    document.querySelectorAll('[data-frame-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.frame.style = btn.dataset.frameStyle;
        document.querySelectorAll('[data-frame-style]').forEach((b) => b.classList.toggle('active', b === btn));
        pushHistory();
        scheduleRender();
      });
    });
    document.getElementById('chkDateStamp').addEventListener('change', (e) => {
      state.frame.dateStamp = e.target.checked;
      pushHistory();
      scheduleRender();
    });

    // 绑定所有滑块
    bindSlider('filterStrength', (v) => { state.filterStrength = v; }, '%');
    bindSlider('lutStrength', (v) => { state.lutStrength = v; }, '%');

    bindSlider('beautySmooth', (v) => { state.beauty.smooth = v; });
    bindSlider('beautyWhiten', (v) => { state.beauty.whiten = v; });
    bindSlider('beautyRosy', (v) => { state.beauty.rosy = v; });
    bindSlider('beautySharpen', (v) => { state.beauty.sharpen = v; });

    bindSlider('liquifySize', (v) => { state.liquify.size = v; }, 'px', false);
    bindSlider('liquifyStrength', (v) => { state.liquify.strength = v; }, '%', false);

    bindSlider('makeupSize', (v) => { state.makeup.size = v; }, 'px', false);
    bindSlider('makeupOpacity', (v) => { state.makeup.opacity = v; }, '%', false);

    bindSlider('adjExposure', (v) => { state.adjust.exposure = v; });
    bindSlider('adjContrast', (v) => { state.adjust.contrast = v; });
    bindSlider('adjHighlights', (v) => { state.adjust.highlights = v; });
    bindSlider('adjShadows', (v) => { state.adjust.shadows = v; });
    bindSlider('adjSaturation', (v) => { state.adjust.saturation = v; });
    bindSlider('adjTemp', (v) => { state.adjust.temp = v; });
    bindSlider('adjVignette', (v) => { state.adjust.vignette = v; });
    bindSlider('adjGrain', (v) => { state.adjust.grain = v; });

    // 顶栏按钮：上传照片 / 示例人像 / 自拍 / 撤销重做 / 对比 / 重置 / 导出
    const photoInput = document.getElementById('photoFileInput');
    document.getElementById('btnUpload').addEventListener('click', () => photoInput.click());
    photoInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) handleImageFile(file);
      photoInput.value = '';
    });

    document.getElementById('btnDemo').addEventListener('click', () => {
      newDocument();
      generateDemoPortrait();
      state.stickers = [];
      state.selectedStickerId = null;
      updateStickerInspector();
      pushHistory();
      scheduleRender();
      showToast('已恢复内置艺术人像画布');
    });

    document.getElementById('btnUndo').addEventListener('click', () => {
      if (historyIndex > 0) restoreHistory(--historyIndex);
    });
    document.getElementById('btnRedo').addEventListener('click', () => {
      if (historyIndex < historyStack.length - 1) restoreHistory(++historyIndex);
    });

    const btnCompare = document.getElementById('btnCompare');
    const startCompare = () => { state.comparing = true; updateStageBadge(); scheduleRender(); };
    const stopCompare = () => { if (!state.comparing) return; state.comparing = false; updateStageBadge(); scheduleRender(); };
    btnCompare.addEventListener('pointerdown', startCompare);
    window.addEventListener('pointerup', stopCompare);
    window.addEventListener('pointercancel', stopCompare);
    window.addEventListener('blur', stopCompare);
    window.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.matches('input:not([type=range]), textarea, select, [contenteditable]')) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      e.preventDefault();
      document.getElementById(key === 'y' || e.shiftKey ? 'btnRedo' : 'btnUndo').click();
    });
    btnCompare.addEventListener('pointerleave', stopCompare);

    document.getElementById('btnResetAll').addEventListener('click', () => {
      state.filterId = 'none';
      state.filterStrength = 80;
      state.lutKey = 'none';
      state.lutStrength = 75;
      state.beauty = { smooth: 0, whiten: 0, rosy: 0, sharpen: 0 };
      state.adjust = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, temp: 0, vignette: 0, grain: 0 };
      state.frame = { style: 'none', dateStamp: false, subtitle: 'LUMINA STUDIO · PORTRAIT' };
      state.stickers = [];
      state.selectedStickerId = null;
      baseSnapshot = null; baseCtx.clearRect(0, 0, baseCanvas.width, baseCanvas.height);
      baseCtx.drawImage(sourceCanvas, 0, 0);
      makeupSnapshot = null; makeupCtx.clearRect(0, 0, makeupCanvas.width, makeupCanvas.height);
      syncControlsFromState();
      pushHistory();
      scheduleRender();
      showToast('已重置全部修图参数');
    });

    document.getElementById('btnExport').addEventListener('click', () => {
      renderComposite(true);
      const format = document.getElementById('exportFormat').value;
      const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const size = mainCanvas.width + ' × ' + mainCanvas.height;
      mainCanvas.toBlob(blob => {
        if (!blob) return showToast('导出失败，请重试');
        saveBlob(blob,'Lumina_' + Date.now() + (format === 'jpeg' ? '.jpg' : '.png'));
      }, mime, 0.94);
      scheduleRender();
    });

    // 全局拖拽上传（同时支持图片与 .cube LUT 文件）
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropOverlay.classList.add('show');
    });
    window.addEventListener('dragleave', (e) => {
      if (e.relatedTarget === null) dropOverlay.classList.remove('show');
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dropOverlay.classList.remove('show');
      const file = e.dataTransfer.files[0];
      if (!file) return;
      if (file.name.toLowerCase().endsWith('.cube')) {
        handleCubeFile(file);
      } else if (file.type.startsWith('image/')) {
        handleImageFile(file);
      } else {
        showToast('请拖入图片文件或标准 .cube LUT 文件');
      }
    });

    // 美颜自拍弹窗
    initCameraModal();
  }

  function bindSlider(id, setter, suffix = '', shouldRender = true) {
    const input = document.getElementById(id);
    const valEl = document.getElementById('val_' + id);
    if (!input) return;
    input.addEventListener('input', () => {
      const v = Number(input.value);
      setter(v);
      if (valEl) valEl.textContent = v + suffix;
      if (shouldRender) scheduleRender();
    });
    input.addEventListener('change', () => {
      if (shouldRender) pushHistory();
    });
  }

  function handleImageFile(file) {
    const ticket = ++imageTicket;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (ticket !== imageTicket) return;
      const large = Math.max(img.width, img.height) > +document.getElementById('resolution').value;
      loadImageToCanvas(img);
      showToast(large ? '已按所选长边缩放，导出采用工作尺寸' : '照片已载入');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (ticket === imageTicket) showToast('无法解码照片，请尝试 JPG、PNG 或 WebP');
    };
    img.src = url;
  }

  function syncCustomLut() {
    const lut = state.customLut;
    const box = document.getElementById('customLutStatus');
    box.textContent = '';
    if (!lut) return;
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = (state.lutKey === 'custom' ? '使用中 · ' : '重新应用 · ') +
      lut.type + ' LUT (' + lut.size + (lut.type === '3D' ? '³' : '') + ') · ' + lut.title;
    btn.onclick = () => {
      if (state.lutKey === 'custom') return;
      state.lutKey = 'custom'; syncLutActiveChips(); pushHistory(); scheduleRender();
    };
    box.appendChild(btn);
  }

  function handleCubeFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = window.LuminaLUT.parseCubeLUT(String(reader.result), file.name.replace(/\.cube$/i, ''));
        state.customLut = parsed;
        state.lutKey = 'custom';
        syncLutActiveChips();
        pushHistory();
        scheduleRender();
        showToast(`${parsed.type} LUT 导入成功：${parsed.title}`);
      } catch (err) {
        showToast(`LUT 解析失败：${err.message}`);
      }
    };
    reader.readAsText(file);
  }

  function syncLutActiveChips() {
    syncCustomLut();
    document.querySelectorAll('#lutGrid .preset-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.lut === state.lutKey);
    });
  }

  function updateStickerInspector() {
    const box = document.getElementById('selectedStickerBox');
    const sel = state.stickers.find((s) => s.id === state.selectedStickerId);
    if (!sel) {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'flex';
    document.getElementById('stickerOpacity').value = Math.round(sel.opacity * 100);
    document.getElementById('valStickerOpacity').textContent = `${Math.round(sel.opacity * 100)}%`;
    document.getElementById('stickerBlend').value = sel.blendMode || 'source-over';
  }

  function syncControlsFromState() {
    const setVal = (id, v, suffix = '') => {
      const el = document.getElementById(id);
      const vl = document.getElementById('val_' + id);
      if (el) el.value = v;
      if (vl) vl.textContent = v + suffix;
    };
    setVal('filterStrength', state.filterStrength, '%');
    setVal('lutStrength', state.lutStrength, '%');
    setVal('beautySmooth', state.beauty.smooth);
    setVal('beautyWhiten', state.beauty.whiten);
    setVal('beautyRosy', state.beauty.rosy);
    setVal('beautySharpen', state.beauty.sharpen);
    setVal('adjExposure', state.adjust.exposure);
    setVal('adjContrast', state.adjust.contrast);
    setVal('adjHighlights', state.adjust.highlights);
    setVal('adjShadows', state.adjust.shadows);
    setVal('adjSaturation', state.adjust.saturation);
    setVal('adjTemp', state.adjust.temp);
    setVal('adjVignette', state.adjust.vignette);
    setVal('adjGrain', state.adjust.grain);

    document.querySelectorAll('#filterGrid .preset-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.filter === state.filterId);
    });
    syncLutActiveChips();
    document.querySelectorAll('[data-frame-style]').forEach((b) => {
      b.classList.toggle('active', b.dataset.frameStyle === state.frame.style);
    });
    document.getElementById('chkDateStamp').checked = state.frame.dateStamp;
    updateStickerInspector();
  }

  // ---------------------------------------------------------
  // 9. 美颜自拍摄像头模块
  // ---------------------------------------------------------
  function initCameraModal() {
    const modal = document.getElementById('cameraModal');
    const video = document.getElementById('cameraVideo');
    const filterSel = document.getElementById('cameraFilterSelect');

    filterSel.addEventListener('change', () => {
      video.style.filter = filterSel.value;
    });

    let cameraRequest = 0;
    window.addEventListener('pagehide',closeCamera);
    document.addEventListener('visibilitychange', () => { if (document.hidden) closeCamera(); });
    function closeCamera() {
      cameraRequest++;
      video.srcObject = null;
      modal.classList.remove('open');
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
        cameraStream = null;
      }
    }

    document.getElementById('btnSelfie').addEventListener('click', async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('当前环境不支持摄像头 API（请使用 HTTPS 或 localhost 访问）');
        return;
      }
      try {
        if (cameraStream) return;
        const request = ++cameraRequest;
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 1280, height: 960 } });
        if (request !== cameraRequest || document.hidden) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        cameraStream = stream;
        video.srcObject = cameraStream;
        video.style.filter = filterSel.value;
        modal.classList.add('open');
      } catch (err) {
        showToast('无法开启摄像头：请检查浏览器相机权限');
      }
    });

    document.getElementById('btnCloseCamera').addEventListener('click', closeCamera);
    document.getElementById('btnSnapPhoto').addEventListener('click', () => {
      if (!video.videoWidth) return;
      const snap = document.createElement('canvas');
      snap.width = video.videoWidth;
      snap.height = video.videoHeight;
      const sctx = snap.getContext('2d');
      sctx.translate(snap.width, 0);
      sctx.scale(-1, 1);
      sctx.filter = filterSel.value || 'none';
      sctx.drawImage(video, 0, 0, snap.width, snap.height);

      const img = new Image();
      img.onload = () => {
        loadImageToCanvas(img);
        closeCamera();
        showToast('自拍已导入工作台，可继续精修！');
      };
      img.src = snap.toDataURL('image/png');
    });
  }

  // 启动应用
  initUI();
  generateDemoPortrait();
  syncControlsFromState();
  updateStageBadge();
  pushHistory();
  scheduleRender();
})();
