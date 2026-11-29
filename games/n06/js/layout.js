'use strict';
/* 画面配置と雲のお客さんの種類（デザイン座標 1440x1080） */
(function () {
  const L = (window.L = {
    W: 1440, H: 1080,
    horizon: 688,
    chair: { x: 652, y: 472 },      // 客の体の基準点
    headDY: -190,                    // 体→頭の中心
    barber: { x: 1064, y: 312 },     // 床屋さんの頭の中心
    lumps: [{ x: 560, y: 690 }, { x: 830, y: 694 }],
    tools: {
      mirror: { x: 300, y: 454 }, comb: { x: 340, y: 452 }, bowl: { x: 372, y: 452 },
      brush: { x: 428, y: 454 }, spray: { x: 494, y: 454 },
    },
    spools: [{ x: 322, y: 572, c: 0 }, { x: 368, y: 572, c: 1 }, { x: 414, y: 572, c: 2 }],
    towel: { x: 488, y: 574 },
    mobileY: 160,
    wait: [{ x: 1302, y: 300 }, { x: 1392, y: 206 }, { x: 1212, y: 196 }],
  });

  // 雲のお客さん（頭の円の組み合わせ、髪の色、声の高さ、降らせるもの）
  const base = [[0, 6, 78], [-72, 22, 50], [73, 20, 51], [-42, -34, 52], [31, -42, 58], [-34, 50, 45], [36, 50, 45]];
  window.TYPES = {
    fuwa: { key: 'fuwa', head: [251, 250, 246], hair: [253, 252, 248], cheek: [240, 150, 160], pitch: 520, drop: null, mood: 'content', curl: 0.9, r: 19, len: [2.8, 4.6], circles: base, scale: 1 },
    ame: { key: 'ame', head: [220, 228, 238], hair: [168, 182, 200], cheek: [214, 160, 176], pitch: 430, drop: 'rain', mood: 'sad', curl: 0.35, r: 20, len: [4.5, 6.2], circles: [[0, 10, 78], [-76, 28, 50], [78, 26, 50], [-40, -30, 54], [34, -38, 56], [-48, 54, 44], [48, 54, 44]], scale: 1 },
    wata: { key: 'wata', head: [255, 247, 250], hair: [248, 198, 216], cheek: [245, 140, 170], pitch: 610, drop: 'petal', mood: 'happy', curl: 1.25, r: 19, len: [3.5, 5.5], circles: [[0, 6, 76], [-70, 20, 50], [70, 18, 52], [-36, -38, 54], [36, -40, 54], [-32, 50, 44], [34, 50, 44]], scale: 0.96 },
    kaminari: { key: 'kaminari', head: [246, 243, 230], hair: [238, 226, 168], cheek: [240, 160, 140], pitch: 380, drop: 'spark', mood: 'grumpy', curl: 0.15, r: 17, len: [3.5, 5.5], circles: [[0, 8, 76], [-74, 18, 48], [74, 18, 48], [-38, -38, 54], [30, -44, 56], [-36, 52, 44], [38, 52, 44]], scale: 0.96 },
    baby: { key: 'baby', head: [236, 245, 252], hair: [208, 229, 247], cheek: [245, 165, 175], pitch: 760, drop: 'bubble', mood: 'curious', curl: 1.1, r: 16, len: [2.5, 4.2], circles: [[0, 6, 66], [-56, 18, 42], [58, 16, 44], [-24, -34, 46], [26, -32, 46], [-28, 44, 38], [30, 44, 38]], scale: 0.86 },
    yuki: { key: 'yuki', head: [244, 249, 255], hair: [226, 239, 253], cheek: [232, 160, 186], pitch: 560, drop: 'snow', mood: 'shy', curl: 0.6, r: 19, len: [3.5, 5.6], circles: base, scale: 0.98 },
  };
  window.TYPE_ORDER = ['fuwa', 'ame', 'wata', 'kaminari', 'baby', 'yuki'];
  // ケープの色（糸巻きで変わる）
  window.CAPES = [[170, 201, 220], [240, 196, 207], [242, 220, 160], [190, 224, 207]];
  // 染め色（虹のスプレー）
  window.DYE_HUES = [350, 22, 48, 95, 160, 200, 240, 280, 320];
})();
// 世界の共有状態
window.W = {
  t: 0, day: 0.1, dayLen: 190, wind: 0, windTarget: 0, gust: 0,
  rainbow: 0.38, served: 0, warm: 0, rainRecent: 0, snowRecent: 0,
  night: 0, light: 1, idle: 0, lastInput: 0, coldBoost: 0,
};
