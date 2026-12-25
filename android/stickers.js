/**
 * Lumina Studio Pro · 14 款纯矢量人像妆容贴纸库
 * 分为「眼妆星钻」(7款) 与「脸颊氛围」(7款)
 */
(function (global) {
  'use strict';

  function svgToDataUrl(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim());
  }

  const STICKER_DEFS = [
    // === 眼妆星钻 (7款) ===
    {
      id: 'tear_diamond',
      name: '泪滴碎钻',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs><radialGradient id="g1" cx="40%" cy="35%"><stop offset="0%" stop-color="#fff"/><stop offset="55%" stop-color="#e0f2fe"/><stop offset="100%" stop-color="#7dd3fc"/></radialGradient></defs>
        <path d="M60 12 C74 36 86 52 86 72 A26 26 0 1 1 34 72 C34 52 46 36 60 12Z" fill="url(#g1)" stroke="#fff" stroke-width="2.5"/>
        <path d="M60 22 L72 68 L60 88 L48 68Z" fill="#fff" opacity="0.55"/>
        <circle cx="30" cy="40" r="5" fill="#fff"/><circle cx="92" cy="46" r="4" fill="#bae6fd"/>
        <path d="M88 22 L91 30 L99 33 L91 36 L88 44 L85 36 L77 33 L85 30Z" fill="#fff"/>
      </svg>`
    },
    {
      id: 'star_spark',
      name: '星芒眼角',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M60 8 L70 46 L108 56 L70 66 L60 104 L50 66 L12 56 L50 46Z" fill="#fff" stroke="#f9a8d4" stroke-width="2"/>
        <path d="M26 16 L30 28 L42 32 L30 36 L26 48 L22 36 L10 32 L22 28Z" fill="#fde68a"/>
        <circle cx="92" cy="88" r="6" fill="#fbcfe8"/><circle cx="84" cy="24" r="4" fill="#fff"/>
      </svg>`
    },
    {
      id: 'pearl_liner',
      name: '珍珠眼线',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs><radialGradient id="p1" cx="35%" cy="30%"><stop offset="0%" stop-color="#fff"/><stop offset="70%" stop-color="#f5e9f7"/><stop offset="100%" stop-color="#cbd5e1"/></radialGradient></defs>
        <path d="M12 72 Q60 32 108 58" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.5" stroke-dasharray="4 4"/>
        <circle cx="18" cy="68" r="6" fill="url(#p1)"/><circle cx="36" cy="54" r="8" fill="url(#p1)"/>
        <circle cx="58" cy="46" r="9.5" fill="url(#p1)"/><circle cx="80" cy="48" r="8" fill="url(#p1)"/>
        <circle cx="100" cy="56" r="6.5" fill="url(#p1)"/>
      </svg>`
    },
    {
      id: 'butterfly_eye',
      name: '蝴蝶眼贴',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs><linearGradient id="bf" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="100%" stop-color="#818cf8"/></linearGradient></defs>
        <path d="M60 58 C42 22 10 24 14 54 C17 70 40 72 56 64 C38 76 24 96 42 102 C54 106 58 84 60 68Z" fill="url(#bf)" opacity="0.92" stroke="#fff" stroke-width="2"/>
        <path d="M60 58 C78 22 110 24 106 54 C103 70 80 72 64 64 C82 76 96 96 78 102 C66 106 62 84 60 68Z" fill="url(#bf)" opacity="0.92" stroke="#fff" stroke-width="2"/>
        <ellipse cx="60" cy="64" rx="4" ry="18" fill="#fff"/>
      </svg>`
    },
    {
      id: 'gold_crescent',
      name: '月牙金箔',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs><linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs>
        <path d="M74 18 A42 42 0 1 0 98 86 A32 32 0 1 1 74 18Z" fill="url(#gd)" stroke="#fff7ed" stroke-width="2"/>
        <path d="M84 32 L88 42 L98 46 L88 50 L84 60 L80 50 L70 46 L80 42Z" fill="#fef08a"/>
      </svg>`
    },
    {
      id: 'neon_heart_gem',
      name: '霓虹爱心钻',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff6bcb"/><stop offset="100%" stop-color="#ff2e63"/></linearGradient></defs>
        <path d="M60 100 C20 74 12 46 26 30 C38 16 54 22 60 34 C66 22 82 16 94 30 C108 46 100 74 60 100Z" fill="url(#hg)" stroke="#fff" stroke-width="3"/>
        <path d="M60 40 L82 44 L60 88 L38 44Z" fill="#fff" opacity="0.35"/>
      </svg>`
    },
    {
      id: 'galaxy_freckles',
      name: '银河雀斑',
      category: 'eye',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80">
        <circle cx="22" cy="42" r="4" fill="#fde68a"/><circle cx="38" cy="30" r="2.5" fill="#fff"/>
        <circle cx="54" cy="48" r="3.5" fill="#f9a8d4"/><circle cx="78" cy="36" r="5" fill="#fff"/>
        <circle cx="96" cy="46" r="3" fill="#bae6fd"/><circle cx="118" cy="32" r="4" fill="#fde68a"/>
        <circle cx="138" cy="44" r="3" fill="#f472b6"/>
        <path d="M78 24 L80 33 L89 35 L80 37 L78 46 L76 37 L67 35 L76 33Z" fill="#fff"/>
      </svg>`
    },

    // === 脸颊氛围 (7款) ===
    {
      id: 'tipsy_hearts',
      name: '微醺桃心',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M46 72 C24 58 20 42 29 33 C36 26 44 30 46 37 C48 30 56 26 63 33 C72 42 68 58 46 72Z" fill="#fb7185" opacity="0.9"/>
        <path d="M84 94 C68 84 65 73 71 67 C76 62 82 65 84 70 C86 65 92 62 97 67 C103 73 100 84 84 94Z" fill="#fda4af" opacity="0.88"/>
        <circle cx="88" cy="38" r="5" fill="#fecdd3"/>
      </svg>`
    },
    {
      id: 'sakura_petal',
      name: '樱花花瓣',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <defs><linearGradient id="sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffe4e6"/><stop offset="100%" stop-color="#f472b6"/></linearGradient></defs>
        <g transform="translate(60,60)">
          <path d="M0 -44 C14 -36 18 -14 0 0 C-18 -14 -14 -36 0 -44Z" fill="url(#sk)"/>
          <path d="M0 -44 C14 -36 18 -14 0 0 C-18 -14 -14 -36 0 -44Z" fill="url(#sk)" transform="rotate(72)"/>
          <path d="M0 -44 C14 -36 18 -14 0 0 C-18 -14 -14 -36 0 -44Z" fill="url(#sk)" transform="rotate(144)"/>
          <path d="M0 -44 C14 -36 18 -14 0 0 C-18 -14 -14 -36 0 -44Z" fill="url(#sk)" transform="rotate(216)"/>
          <path d="M0 -44 C14 -36 18 -14 0 0 C-18 -14 -14 -36 0 -44Z" fill="url(#sk)" transform="rotate(288)"/>
          <circle cx="0" cy="0" r="8" fill="#fef08a"/>
        </g>
      </svg>`
    },
    {
      id: 'strawberry_cream',
      name: '草莓奶霜',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M60 102 C30 88 22 54 36 38 C46 28 74 28 84 38 C98 54 90 88 60 102Z" fill="#fb7185" stroke="#fff" stroke-width="2.5"/>
        <path d="M40 36 L52 24 L60 34 L68 24 L80 36 L68 42 L60 36 L52 42Z" fill="#4ade80"/>
        <circle cx="46" cy="56" r="2.6" fill="#fef08a"/><circle cx="62" cy="52" r="2.6" fill="#fef08a"/>
        <circle cx="74" cy="60" r="2.6" fill="#fef08a"/><circle cx="52" cy="74" r="2.6" fill="#fef08a"/>
        <circle cx="66" cy="78" r="2.6" fill="#fef08a"/>
      </svg>`
    },
    {
      id: 'cloud_blush',
      name: '云朵腮红贴',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90">
        <defs><linearGradient id="cl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#fbcfe8"/></linearGradient></defs>
        <path d="M34 68 H108 A18 18 0 0 0 108 32 A24 24 0 0 0 62 24 A20 20 0 0 0 34 68Z" fill="url(#cl)" stroke="#f9a8d4" stroke-width="2"/>
        <circle cx="56" cy="50" r="3" fill="#ec4899"/><circle cx="82" cy="50" r="3" fill="#ec4899"/>
        <path d="M64 54 Q69 60 74 54" fill="none" stroke="#ec4899" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`
    },
    {
      id: 'cute_bandaid',
      name: '甜酷创可贴',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 80">
        <g transform="rotate(-12 70 40)">
          <rect x="14" y="20" width="112" height="40" rx="20" fill="#fda4af" stroke="#fff" stroke-width="2.5"/>
          <rect x="48" y="23" width="44" height="34" rx="6" fill="#ffe4e6"/>
          <path d="M70 49 C62 43 60 36 64 33 C67 31 69 33 70 35 C71 33 73 31 76 33 C80 36 78 43 70 49Z" fill="#fb7185"/>
          <circle cx="30" cy="34" r="2.2" fill="#fff"/><circle cx="30" cy="46" r="2.2" fill="#fff"/>
          <circle cx="110" cy="34" r="2.2" fill="#fff"/><circle cx="110" cy="46" r="2.2" fill="#fff"/>
        </g>
      </svg>`
    },
    {
      id: 'star_moon_duo',
      name: '星月贴纸',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M54 24 A32 32 0 1 0 76 80 A24 24 0 1 1 54 24Z" fill="#fde047" stroke="#fff" stroke-width="2"/>
        <polygon points="88,24 93,38 108,38 96,47 100,62 88,53 76,62 80,47 68,38 83,38" fill="#c084fc" stroke="#fff" stroke-width="2"/>
      </svg>`
    },
    {
      id: 'french_stamp',
      name: '法式复古邮戳',
      category: 'cheek',
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r="56" fill="none" stroke="#f472b6" stroke-width="3" stroke-dasharray="6 4"/>
        <circle cx="70" cy="70" r="46" fill="none" stroke="#f472b6" stroke-width="1.5"/>
        <text x="70" y="64" text-anchor="middle" fill="#f9a8d4" font-size="14" font-family="Georgia, serif" font-weight="bold">LUMINA</text>
        <text x="70" y="84" text-anchor="middle" fill="#fda4af" font-size="11" font-family="monospace">PARIS · 2026</text>
      </svg>`
    }
  ];

  // 预加载全部矢量贴纸为 Image 对象
  const LOADED_STICKERS = STICKER_DEFS.map((item) => {
    const url = svgToDataUrl(item.svg);
    const img = new Image();
    img.src = url;
    return Object.assign({}, item, { url, img });
  });

  global.LuminaStickers = {
    LIST: LOADED_STICKERS
  };
})(window);
