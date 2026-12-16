'use strict';

// 阿信小吃摊捏捏：街边小吃版款式配置（基于 AhoStudio/cuipi-nienie，MIT）
// 内部 id 沿用原版（tomato/chocolate/apple/egg/seal/osmanthus），只换外观与文案。
function createToyCatalog() {
  return {
    tomato: {
      name: '爆浆小笼包', label: '爆浆小笼包', background: '#F3DFC2', resetLabel: '换一笼',
      help: '蒸笼里刚出锅的小笼包，隔着塑料袋捏，面皮米白、褶子收口。按住不放：先压袋里的空气，再整只压扁，再用力面皮就破、汤汁爆在袋里；捏碎了不回弹，碎片都留在袋里，点「再来一个」无限重来。画面只在你的浏览器里处理，不会上传。',
      bag: true, steamer: true, frameBag: true, uvAxis: 2, camTilt: 26, displayScale: 0.82,
      shape: shapeTomato,
      draw: drawTomato,
      shell: { rough: 0.62, coat: 0.22, coatRough: 0.45, edge: [0.98,0.90,0.76], edgeAmt: 0.35, speck: 0.03 },
      core: '#E8B48C', coreSheen: '#FFE9D2', chip: ['#F6E7CE','#EFD3AC'], crumb: ['#EFD9B4','#FFF3DE'],
      juice: { word: '爆汤', color: '#B96A25', core: '#C97E33', size: [0.018,0.042], drip: [0.25,0.6] },
      crush: { mul: 1.0, domeH: 0.32, domeR: 1.0 }
    },
    chocolate: {
      name: '脆皮五花肉', background: '#F6E3CE', resetLabel: '换一块',
      help: '一整块厚切脆皮五花装在塑料袋里，顶面焦脆起泡、侧面肥瘦相间。隔着袋子把拇指对准它慢慢握紧，先压空气再压脆皮，咔嚓裂开露出粉白层纹，碎片都留在袋里。摄像头画面只在你的浏览器里处理。',
      bag: true, mold: makeChocolateMold(), camTilt: 8, displayScale: 0.75, pressDepth: 0.27, flex: 0.075, hardness: 0.48, coreSpeck: 0.02,
      draw: drawChocolate,
      shell: { thickness: 0.024, rough: 0.38, coat: 0.5, coatRough: 0.24, sheen: 0.025, edge: [0.96,0.78,0.62], edgeAmt: 0.5, speck: 0.01, grain: 0.7 },
      core: '#F2B8A6', coreSheen: '#FFE3D6', pistachio: true, chip: ['#8A3B1C','#B85C2E'], crumb: ['#A64E26','#D98E5F'],
      crush: { mul: 1.1, domeH: 0.22, domeR: 1.15 }
    },
    apple: {
      name: '拉丝藕片', background: '#BCD3B2', displayScale: 0.75, resetLabel: '重新叠放', stretchable: true, bag: true,
      help: '塑料袋里叠着的藕片，米白带孔。选好片数，隔着袋子把拇指移到藕面上再握紧，两手往外拉袋子拉长绷紧、藕片拉出丝。捏碎了不回弹，碎片都留在袋里，点「再来一个」无限重来。画面只在你的浏览器里处理。',
      chip: ['#F6ECD8','#E2CFA8'], crush: { mul: 1.35, domeH: 0.16, domeR: 1.15 }
    },
    egg: {
      name: '溏心茶叶蛋', background: '#EFDFC8', resetLabel: '换一颗', bag: true,
      help: '茶色裂纹壳裹着溏心，装在塑料袋里。隔着袋子把拇指停在蛋白上可以压裂茶壳，按住中间能挤出橙黄溏心，溏心和碎片都留在袋里。捏碎了不回弹，点「再来一个」无限重来。',
      chip: ['#C98D52','#8A5A2B'], juiceColor: '#F56600', crush: { mul: 1.35, domeH: 0.34, domeR: 1.0 }
    },
    seal: {
      ...sealCandy, background: '#DCE9F2', resetLabel: '换一颗', displayScale: 0.70,
      help: '白蓝条纹糖纸包着的小圆柱奶糖，两端扭结，外面再套一层自封袋。隔着自封袋和糖纸从上往下按。糖壳裂开后接着揉里面的奶白色奶糖，捏碎了不回弹，碎片都留在袋里，点「再来一个」无限重来。',
      crush: { mul: 1.05, domeH: 0.24, domeR: 0.8 }
    },
    osmanthus: {
      name: '酒酿圆子', label: '酒酿圆子', background: '#F1E4CE', resetLabel: '换一碗',
      help: '一袋米酒酿里泡着四颗粉白圆子，点缀枸杞。按住圆子不放：先压扁，再用力脆壳裂开、酒酿汁爆出来；捏烂了点「换一碗」又能重来。画面只在你的浏览器里处理。',
      bag: true, frameBag: true, uvAxis: 2, camTilt: 24, displayScale: 0.82,
      shape: shapeOsmanthus,
      draw: drawOsmanthus,
      shell: { rough: 0.34, coat: 0.55, coatRough: 0.28, edge: [0.99,0.93,0.80], edgeAmt: 0.4, speck: 0.02 },
      core: '#FFF3DC', coreSheen: '#FFFEF8', chip: ['#FFF6E6','#F0D493'], crumb: ['#F6E3B4','#FFFBEE'],
      juice: { word: '酒酿', color: '#D9A441', core: '#E3B96A', size: [0.016,0.038], drip: [0.25,0.6] },
      crush: { mul: 1.0, domeH: 0.30, domeR: 1.0 }
    }
  };
}
