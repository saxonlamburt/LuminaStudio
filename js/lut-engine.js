/**
 * Lumina Studio Pro · 标准 .cube 3D/1D LUT 调色引擎
 * 支持 TITLE / LUT_3D_SIZE / LUT_1D_SIZE / DOMAIN_MIN / DOMAIN_MAX 解析与三线性插值
 */
(function (global) {
  'use strict';

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function parseCubeLUT(text, fallbackTitle) {
    const lines = text.split(/\r?\n/);
    let title = fallbackTitle || 'Custom LUT';
    let size3D = 0;
    let size1D = 0;
    let domainMin = [0, 0, 0];
    let domainMax = [1, 1, 1];
    const values = [];

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (!raw || raw.startsWith('#')) continue;
      if (raw.startsWith('TITLE')) {
        const m = raw.match(/TITLE\s+"?([^"]+)"?/i);
        if (m && m[1]) title = m[1].trim();
        continue;
      }
      if (raw.startsWith('LUT_3D_SIZE')) {
        size3D = parseInt(raw.split(/\s+/)[1], 10);
        continue;
      }
      if (raw.startsWith('LUT_1D_SIZE')) {
        size1D = parseInt(raw.split(/\s+/)[1], 10);
        continue;
      }
      if (raw.startsWith('DOMAIN_MIN')) {
        const p = raw.split(/\s+/).slice(1).map(Number);
        if (p.length >= 3 && p.every(Number.isFinite)) domainMin = [p[0], p[1], p[2]];
        continue;
      }
      if (raw.startsWith('DOMAIN_MAX')) {
        const p = raw.split(/\s+/).slice(1).map(Number);
        if (p.length >= 3 && p.every(Number.isFinite)) domainMax = [p[0], p[1], p[2]];
        continue;
      }
      const parts = raw.split(/\s+/);
      if (parts.length >= 3) {
        const r = parseFloat(parts[0]);
        const g = parseFloat(parts[1]);
        const b = parseFloat(parts[2]);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          values.push(r, g, b);
        }
      }
    }

    if (size3D && size1D) throw new Error('暂不支持组合 1D 与 3D LUT');
    if (domainMin.some((v, j) => v >= domainMax[j])) throw new Error('颜色域上下限无效');
    if (size3D > 1) {
      const expected = size3D * size3D * size3D * 3;
      if (values.length !== expected) {
        throw new Error(`3D LUT 数据量不匹配：期望 ${expected / 3} 行，实际 ${Math.floor(values.length / 3)} 行`);
      }
      return {
        type: '3D',
        title,
        size: size3D,
        domainMin,
        domainMax,
        data: new Float32Array(values.slice(0, expected))
      };
    }

    if (size1D > 1) {
      const expected = size1D * 3;
      if (values.length !== expected) {
        throw new Error(`1D LUT 数据量不匹配：期望 ${size1D} 行，实际 ${Math.floor(values.length / 3)} 行`);
      }
      return {
        type: '1D',
        title,
        size: size1D,
        domainMin,
        domainMax,
        data: new Float32Array(values.slice(0, expected))
      };
    }

    throw new Error('未识别到有效的 LUT_3D_SIZE 或 LUT_1D_SIZE 头部声明');
  }

  function build3DLUT(title, fn, size) {
    const N = size || 17;
    const data = new Float32Array(N * N * N * 3);
    let idx = 0;
    for (let bi = 0; bi < N; bi++) {
      const b = bi / (N - 1);
      for (let gi = 0; gi < N; gi++) {
        const g = gi / (N - 1);
        for (let ri = 0; ri < N; ri++) {
          const r = ri / (N - 1);
          const out = fn(r, g, b);
          data[idx++] = clamp01(out[0]);
          data[idx++] = clamp01(out[1]);
          data[idx++] = clamp01(out[2]);
        }
      }
    }
    return {
      type: '3D',
      title,
      size: N,
      domainMin: [0, 0, 0],
      domainMax: [1, 1, 1],
      data
    };
  }

  function exportLUTToCubeText(lut) {
    const lines = [
      `TITLE "${lut.title}"`,
      `LUT_3D_SIZE ${lut.size}`,
      `DOMAIN_MIN ${lut.domainMin.join(' ')}`,
      `DOMAIN_MAX ${lut.domainMax.join(' ')}`,
      ''
    ];
    for (let i = 0; i < lut.data.length; i += 3) {
      lines.push(
        `${lut.data[i].toFixed(6)} ${lut.data[i + 1].toFixed(6)} ${lut.data[i + 2].toFixed(6)}`
      );
    }
    return lines.join('\n') + '\n';
  }

  // 三线性插值应用 3D/1D LUT 到 ImageData
  function applyLUTToImageData(imageData, lut, intensity) {
    if (!lut || intensity <= 0.001) return;
    const pixels = imageData.data;
    const alpha = clamp01(intensity);
    const invAlpha = 1 - alpha;
    const dMin = lut.domainMin;
    const dRange = [
      (lut.domainMax[0] - dMin[0]) || 1,
      (lut.domainMax[1] - dMin[1]) || 1,
      (lut.domainMax[2] - dMin[2]) || 1
    ];
    const data = lut.data;
    const N = lut.size;
    const maxIdx = N - 1;

    if (lut.type === '1D') {
      for (let i = 0; i < pixels.length; i += 4) {
        const r = clamp01((pixels[i] / 255 - dMin[0]) / dRange[0]) * maxIdx;
        const g = clamp01((pixels[i + 1] / 255 - dMin[1]) / dRange[1]) * maxIdx;
        const b = clamp01((pixels[i + 2] / 255 - dMin[2]) / dRange[2]) * maxIdx;

        const r0 = Math.floor(r), r1 = Math.min(r0 + 1, maxIdx), rf = r - r0;
        const g0 = Math.floor(g), g1 = Math.min(g0 + 1, maxIdx), gf = g - g0;
        const b0 = Math.floor(b), b1 = Math.min(b0 + 1, maxIdx), bf = b - b0;

        const nr = data[r0 * 3] * (1 - rf) + data[r1 * 3] * rf;
        const ng = data[g0 * 3 + 1] * (1 - gf) + data[g1 * 3 + 1] * gf;
        const nb = data[b0 * 3 + 2] * (1 - bf) + data[b1 * 3 + 2] * bf;

        pixels[i] = Math.round(pixels[i] * invAlpha + clamp01(nr) * 255 * alpha);
        pixels[i + 1] = Math.round(pixels[i + 1] * invAlpha + clamp01(ng) * 255 * alpha);
        pixels[i + 2] = Math.round(pixels[i + 2] * invAlpha + clamp01(nb) * 255 * alpha);
      }
      return;
    }

    const strideG = N;
    const strideB = N * N;

    for (let i = 0; i < pixels.length; i += 4) {
      const r = clamp01((pixels[i] / 255 - dMin[0]) / dRange[0]) * maxIdx;
      const g = clamp01((pixels[i + 1] / 255 - dMin[1]) / dRange[1]) * maxIdx;
      const b = clamp01((pixels[i + 2] / 255 - dMin[2]) / dRange[2]) * maxIdx;

      const r0 = Math.floor(r), r1 = r0 < maxIdx ? r0 + 1 : maxIdx, fr = r - r0;
      const g0 = Math.floor(g), g1 = g0 < maxIdx ? g0 + 1 : maxIdx, fg = g - g0;
      const b0 = Math.floor(b), b1 = b0 < maxIdx ? b0 + 1 : maxIdx, fb = b - b0;

      const idx000 = (b0 * strideB + g0 * strideG + r0) * 3;
      const idx100 = (b0 * strideB + g0 * strideG + r1) * 3;
      const idx010 = (b0 * strideB + g1 * strideG + r0) * 3;
      const idx110 = (b0 * strideB + g1 * strideG + r1) * 3;
      const idx001 = (b1 * strideB + g0 * strideG + r0) * 3;
      const idx101 = (b1 * strideB + g0 * strideG + r1) * 3;
      const idx011 = (b1 * strideB + g1 * strideG + r0) * 3;
      const idx111 = (b1 * strideB + g1 * strideG + r1) * 3;

      for (let c = 0; c < 3; c++) {
        const c00 = data[idx000 + c] + (data[idx100 + c] - data[idx000 + c]) * fr;
        const c10 = data[idx010 + c] + (data[idx110 + c] - data[idx010 + c]) * fr;
        const c01 = data[idx001 + c] + (data[idx101 + c] - data[idx001 + c]) * fr;
        const c11 = data[idx011 + c] + (data[idx111 + c] - data[idx011 + c]) * fr;
        const c0 = c00 + (c10 - c00) * fg;
        const c1 = c01 + (c11 - c01) * fg;
        const val = c0 + (c1 - c0) * fb;
        pixels[i + c] = Math.round(pixels[i + c] * invAlpha + clamp01(val) * 255 * alpha);
      }
    }
  }

  // 4 款内置 3D LUT 预设
  const BUILTIN_LUTS = {
    fuji_nc: build3DLUT('富士 NC 负片', (r, g, b) => {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sc = (x) => clamp01(x + 0.08 * Math.sin(Math.PI * (x - 0.5) * 2) * (1 - Math.abs(2 * x - 1)));
      const rr = sc(r) * 1.03 - 0.02 * (1 - luma);
      const gg = sc(g) * 0.99 + 0.025 * (1 - luma);
      const bb = sc(b) * 0.94 + 0.04 * (1 - luma) - 0.02 * luma;
      const nl = 0.299 * rr + 0.587 * gg + 0.114 * bb;
      return [nl + (rr - nl) * 1.0, nl + (gg - nl) * 0.92, nl + (bb - nl) * 0.88];
    }),
    kodak_portra: build3DLUT('柯达 Portra 400', (r, g, b) => {
      const lift = 0.035;
      const rr = 1 - Math.pow(1 - clamp01(lift + r * (1 - lift) * 1.05), 1.08);
      const gg = 1 - Math.pow(1 - clamp01(lift + g * (1 - lift) * 1.01), 1.04);
      const bb = Math.pow(clamp01(lift * 0.9 + b * (1 - lift) * 0.93), 1.02);
      return [rr, gg, bb];
    }),
    teal_orange: build3DLUT('冷调青橙电影', (r, g, b) => {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sw = clamp01(1 - luma * 1.4);
      const hw = clamp01((luma - 0.35) * 1.5);
      const ct = (x) => clamp01((x - 0.5) * 1.15 + 0.5);
      return [
        ct(r) - 0.09 * sw + 0.10 * hw,
        ct(g) + 0.03 * sw + 0.02 * hw,
        ct(b) + 0.11 * sw - 0.09 * hw
      ];
    }),
    morandi_cream: build3DLUT('莫兰迪奶油灰', (r, g, b) => {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const rr = luma + (r - luma) * 0.72;
      const gg = luma + (g - luma) * 0.72;
      const bb = luma + (b - luma) * 0.72;
      return [0.085 + rr * 0.92, 0.07 + gg * 0.91, 0.055 + bb * 0.90];
    })
  };

  global.LuminaLUT = {
    parseCubeLUT,
    applyLUTToImageData,
    exportLUTToCubeText,
    BUILTIN_LUTS
  };
})(window);
