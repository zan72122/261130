/* geometry of the scene (world coords 1440x1080), shared by painter / water / actors */
(function () {
  'use strict';
  const N8 = window.N8;
  const G = (N8.GEO = {});
  G.VP = [968, 304];
  G.leftCurb = [[-20, 470], [120, 463], [248, 456], [420, 434], [570, 413], [720, 391], [862, 352], [968, 309]];
  G.rightCurb = [[968, 309], [1050, 331], [1200, 377], [1300, 404], [1460, 446]];
  G.rightWallBase = [[980, 305], [1100, 314], [1200, 323], [1300, 335], [1460, 358]];
  G.fieldWall = [[-20, 306], [250, 306], [520, 304], [800, 302], [960, 301]];
  function interp(line, x) {
    if (x <= line[0][0]) return line[0][1];
    for (let i = 1; i < line.length; i++) {
      if (x <= line[i][0]) { const a = line[i - 1], b = line[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    }
    return line[line.length - 1][1];
  }
  G.interp = interp;
  G.leftCurbY = (x) => interp(G.leftCurb, x);
  G.rightCurbY = (x) => interp(G.rightCurb, x);
  G.wallBaseY = (x) => interp(G.rightWallBase, x);
  G.roadTop = (x) => (x <= 968 ? G.leftCurbY(x) : G.rightCurbY(x));
  // umbrella lying on the kerb
  G.umb = { cx: 400, cy: 404, rx: 188, ry: 138, rot: 0.33, tip: [441, 340], handle: [250, 494], baseY: 538 };
  // foreground grass corners (no water)
  G.grassBL = (x, y) => { const dx = (x - 20) / 200, dy = (y - 960) / 290; return dx * dx + dy * dy < 1; };
  G.grassBR = (x, y) => { const dx = (x - 1440) / 300, dy = (y - 900) / 300; return dx * dx + dy * dy < 1; };
  G.isRoad = (x, y) => y > G.roadTop(x) + 2 && !G.grassBL(x, y) && !G.grassBR(x, y) && y < 1058 && x > 26 && x < 1414;
  G.isSky = (x, y) => y < 230;
  // trees that can be shaken (canopy centres)
  G.trees = [
    { x: 405, y: 196, r: 70, base: 300 },
    { x: 72, y: 230, r: 52, base: 298 },
    { x: 628, y: 238, r: 44, base: 298 },
    { x: 1214, y: 186, r: 70, base: 320 },
    { x: 1378, y: 160, r: 74, base: 345 },
    { x: 1128, y: 236, r: 40, base: 312 },
  ];
  // windows that can light up (audience)
  G.windows = [];
  G.cottages = [];
})();
