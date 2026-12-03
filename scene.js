// 儲存所有會沿路徑點移動的走路路人與騎腳踏車騎士
let walkers = [];

// 建立黃黑斜條紋 Canvas 貼圖，供三塊方形平台側面使用
function createHazardTexture() {
  // 建立離線 2D 畫布
  const canvas = document.createElement('canvas');
  // 設定貼圖寬度為 128 像素
  canvas.width = 128;
  // 設定貼圖高度為 128 像素
  canvas.height = 128;
  // 取得 2D 繪圖上下文
  const ctx = canvas.getContext('2d');

  // 填滿警示黃色底色
  ctx.fillStyle = '#f2c230';
  // 繪製完整底色矩形
  ctx.fillRect(0, 0, 128, 128);

  // 設定斜條紋顏色為深炭黑
  ctx.fillStyle = '#2c353d';
  // 迴圈繪製多條斜向黑條紋
  for (let i = -128; i < 256; i += 32) {
    // 開始新路徑
    ctx.beginPath();
    // 移至平行四邊形左上角
    ctx.moveTo(i, 0);
    // 畫至右上角
    ctx.lineTo(i + 16, 0);
    // 畫至右下角
    ctx.lineTo(i - 48, 128);
    // 畫至左下角
    ctx.lineTo(i - 64, 128);
    // 封閉路徑
    ctx.closePath();
    // 填滿黑色
    ctx.fill();
  }

  // 轉換為 Three.js 紋理物件
  const texture = new THREE.CanvasTexture(canvas);
  // 設定水平方向重複平鋪
  texture.wrapS = THREE.RepeatWrapping;
  // 設定垂直方向重複平鋪
  texture.wrapT = THREE.RepeatWrapping;
  // 設定水平重複次數
  texture.repeat.set(6, 1);
  // 回傳貼圖
  return texture;
}

// 建立標準材質的輔助函式
function makeStandardMat(color, flat = false, roughness = 0.75, metalness = 0.05) {
  // 回傳設定好顏色、粗糙度、金屬度與平面著色選項的材質
  return new THREE.MeshStandardMaterial({
    color: color,
    flatShading: flat,
    roughness: roughness,
    metalness: metalness
  });
}

// 建立方塊網格並設定柔和陰影
function createBoxMesh(w, h, d, color, x, y, z, parent, flat = false) {
  // 建立長方體幾何體
  const geo = new THREE.BoxGeometry(w, h, d);
  // 建立材質
  const mat = makeStandardMat(color, flat);
  // 建立網格
  const mesh = new THREE.Mesh(geo, mat);
  // 設定位置座標
  mesh.position.set(x, y, z);
  // 投射陰影
  mesh.castShadow = true;
  // 接收陰影
  mesh.receiveShadow = true;
  // 加入父群組或場景
  parent.add(mesh);
  // 回傳網格
  return mesh;
}

// 建立圓柱網格並設定柔和陰影
function createCylMesh(rt, rb, h, color, x, y, z, parent, seg = 12) {
  // 建立圓柱幾何體
  const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
  // 建立材質
  const mat = makeStandardMat(color, false);
  // 建立網格
  const mesh = new THREE.Mesh(geo, mat);
  // 設定位置座標
  mesh.position.set(x, y, z);
  // 投射陰影
  mesh.castShadow = true;
  // 接收陰影
  mesh.receiveShadow = true;
  // 加入父群組或場景
  parent.add(mesh);
  // 回傳網格
  return mesh;
}

// 建立球體或多面體球網格並設定柔和陰影
function createSphereMesh(r, color, x, y, z, parent, detail = 0, flat = true) {
  // 使用低多邊形二十面體營造稜角感
  const geo = new THREE.IcosahedronGeometry(r, detail);
  // 建立材質
  const mat = makeStandardMat(color, flat);
  // 建立網格
  const mesh = new THREE.Mesh(geo, mat);
  // 設定位置座標
  mesh.position.set(x, y, z);
  // 投射陰影
  mesh.castShadow = true;
  // 接收陰影
  mesh.receiveShadow = true;
  // 加入父群組或場景
  parent.add(mesh);
  // 回傳網格
  return mesh;
}

// 建立膠囊形狀幾何體（相容舊版或新版 Three.js）
function createCapsuleGeo(radius, length) {
  // 若支援 THREE.CapsuleGeometry 則直接使用
  if (typeof THREE.CapsuleGeometry === 'function') {
    return new THREE.CapsuleGeometry(radius, length, 6, 10);
  }
  // 否則以圓柱體作為備援幾何體
  return new THREE.CylinderGeometry(radius, radius, length + radius * 1.4, 10);
}

// 組裝整個 3D 場景、平台、橋樑、樹、長椅、路燈與移動角色
function buildScene(targetScene) {
  // 清空先前的移動角色陣列
  walkers = [];

  // 1. 建立淡藍色水面
  const waterGeo = new THREE.PlaneGeometry(320, 320);
  // 淡藍色水面材質
  const waterMat = makeStandardMat(0x8fd3e0, false, 0.35, 0.08);
  // 建立水面網格
  const water = new THREE.Mesh(waterGeo, waterMat);
  // 旋轉為水平面
  water.rotation.x = -Math.PI / 2;
  // 設定水面高度
  water.position.y = -0.65;
  // 水面接收平台與橋樑的柔和陰影
  water.receiveShadow = true;
  // 加入場景
  targetScene.add(water);

  // 2. 建立黃黑斜條紋貼圖與三塊方形平台
  const hazardTex = createHazardTexture();
  // 三塊方形平台中心位置
  const platformCoords = [
    { x: -18, z: 0 },
    { x: 0, z: 0 },
    { x: 18, z: 0 }
  ];
  // 迴圈建立每塊方形平台
  platformCoords.forEach((pt) => {
    createPlatform(targetScene, pt.x, pt.z, hazardTex);
  });

  // 3. 建立連接三塊平台的黃色欄杆橋樑
  createBridge(targetScene, -9, 0);
  createBridge(targetScene, 9, 0);

  // 4. 在三塊方形平台上建立多邊形樹（綠樹與紫樹）
  // 左平台樹群
  createPolyTree(targetScene, -21.5, -3.5, false, 1.05);
  createPolyTree(targetScene, -14.8, 3.6, true, 0.95);
  createPolyTree(targetScene, -21.2, 3.8, false, 0.9);
  // 中平台樹群
  createPolyTree(targetScene, -3.8, -3.8, true, 1.0);
  createPolyTree(targetScene, 3.8, -3.5, false, 1.05);
  // 右平台樹群
  createPolyTree(targetScene, 14.8, -3.8, false, 0.95);
  createPolyTree(targetScene, 21.5, 3.5, true, 1.08);
  createPolyTree(targetScene, 21.2, -3.4, false, 0.92);

  // 5. 建立長椅與路燈（方塊、圓柱、球體組合）
  createBench(targetScene, -18, -3.6, 0);
  createStreetLamp(targetScene, -14.2, -3.6);

  createBench(targetScene, 0, -3.6, 0);
  createStreetLamp(targetScene, 3.6, 3.6);

  createBench(targetScene, 18, 3.6, Math.PI);
  createStreetLamp(targetScene, 14.2, 3.6);

  // 6. 建立多位走路路人（走到一點就換下一點，各有不同造型與寵物）
  // 路人 A：橘衣、深棕髮、戴帽、背背包、帶小狗，在左中平台之間多點巡迴
  const walkerA = createChibiCharacter({
    shirtColor: 0xe8743b,
    hairColor: 0x3b2314,
    pantsColor: 0x2c3e50,
    hasHat: true,
    hatColor: 0xf2c230,
    hasBag: true,
    bagColor: 0x5b8def,
    hasPet: true,
    petColor: 0xd4a373
  });
  // 加入多點路徑（走到一點就換下一點）
  addWalkerRoute(targetScene, walkerA, [
    new THREE.Vector3(-21, 0, 1.5),
    new THREE.Vector3(-12, 0, 1.5),
    new THREE.Vector3(-3, 0, -1.5),
    new THREE.Vector3(-12, 0, -1.5)
  ], 2.5);

  // 路人 B：粉紫衣、黑髮、不戴帽、不背包、帶貓咪，在中右平台之間多點走動
  const walkerB = createChibiCharacter({
    shirtColor: 0x9b59b6,
    hairColor: 0x1e1e24,
    pantsColor: 0x34495e,
    hasHat: false,
    hasBag: false,
    hasPet: true,
    petColor: 0xf5f5f5
  });
  // 加入多點路徑
  addWalkerRoute(targetScene, walkerB, [
    new THREE.Vector3(3, 0, 1.2),
    new THREE.Vector3(12, 0, 1.2),
    new THREE.Vector3(21, 0, -1.2),
    new THREE.Vector3(12, 0, -1.2)
  ], 2.2);

  // 路人 C：水藍衣、金棕髮、戴帽、背背包、無寵物，在三座平台間散步
  const walkerC = createChibiCharacter({
    shirtColor: 0x2980b9,
    hairColor: 0x8d5524,
    pantsColor: 0x2c353d,
    hasHat: true,
    hatColor: 0xe74c3c,
    hasBag: true,
    bagColor: 0x27ae60,
    hasPet: false
  });
  // 加入多點路徑
  addWalkerRoute(targetScene, walkerC, [
    new THREE.Vector3(19, 0, 1.8),
    new THREE.Vector3(0, 0, 1.8),
    new THREE.Vector3(-19, 0, 1.8),
    new THREE.Vector3(0, 0, -1.8)
  ], 2.7);

  // 7. 建立騎腳踏車的路人（公仔坐在腳踏車上，雙手握把手，雙腳用 sin 踩踏板）
  createCyclist(
    targetScene,
    {
      shirtColor: 0x27ae60,
      hairColor: 0x2b1d14,
      pantsColor: 0x1f2937,
      hasHat: true,
      hatColor: 0xf2c230,
      hasBag: true,
      bagColor: 0xe8743b
    },
    [
      new THREE.Vector3(-22, 0, -0.6),
      new THREE.Vector3(0, 0, -0.6),
      new THREE.Vector3(22, 0, -0.6),
      new THREE.Vector3(0, 0, 0.6)
    ],
    5.4
  );
}

// 建立單一方形平台（頂面草地、側面黃黑斜條紋、底面深灰）
function createPlatform(targetScene, x, z, hazardTex) {
  // 平台幾何體（寬 12、高 1.2、深 12）
  const geo = new THREE.BoxGeometry(12, 1.2, 12);
  // 側面黃黑斜條紋材質
  const sideMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65 });
  // 頂面淺草綠材質
  const topMat = makeStandardMat(0xa8d5ba, false, 0.85);
  // 底面深灰材質
  const botMat = makeStandardMat(0x555d66, false, 0.8);
  // 依 [右, 左, 上, 下, 前, 後] 順序配置六面材質
  const mats = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
  // 建立平台網格
  const mesh = new THREE.Mesh(geo, mats);
  // 將平台頂面對齊 y = 0
  mesh.position.set(x, -0.6, z);
  // 開啟陰影投射與接收
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // 加入場景
  targetScene.add(mesh);
}

// 建立連接平台的黃色欄杆橋樑
function createBridge(targetScene, x, z) {
  // 建立橋樑群組
  const group = new THREE.Group();
  // 設定橋樑位置
  group.position.set(x, 0, z);

  // 橋面木板方塊
  createBoxMesh(6, 0.28, 3.8, 0xd4a373, 0, -0.14, 0, group);

  // 前後兩側黃色欄杆
  [-1.75, 1.75].forEach((zOff) => {
    // 上方橫向扶手方塊
    createBoxMesh(6, 0.1, 0.1, 0xf2c230, 0, 0.92, zOff, group);
    // 左、中、右三根圓柱欄杆柱
    [-2.7, 0, 2.7].forEach((xOff) => {
      createCylMesh(0.09, 0.1, 0.95, 0xf2c230, xOff, 0.45, zOff, group, 10);
    });
  });

  // 加入場景
  targetScene.add(group);
}

// 建立多邊形樹：圓柱樹幹 ＋ 三顆大小不同的多面體球（綠樹或紫樹）
function createPolyTree(targetScene, x, z, isPurple, scale = 1) {
  // 建立樹群組
  const group = new THREE.Group();
  // 設定位置與縮放
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);

  // 圓柱樹幹
  createCylMesh(0.2, 0.3, 1.7, 0x7a5238, 0, 0.85, 0, group, 8);

  // 依 isPurple 選擇三種深淺不同的紫色或綠色
  const palette = isPurple
    ? [0x8e44ad, 0x9b59b6, 0xbb8fce]
    : [0x27ae60, 0x2ecc71, 0x7dcea0];

  // 第一顆：較大的多面體球
  createSphereMesh(1.05, palette[0], -0.2, 2.1, 0.1, group, 0, true);
  // 第二顆：中等大小的多面體球
  createSphereMesh(0.8, palette[1], 0.42, 2.55, -0.18, group, 0, true);
  // 第三顆：較小的多面體球
  createSphereMesh(0.6, palette[2], -0.08, 3.05, -0.05, group, 0, true);

  // 加入場景
  targetScene.add(group);
}

// 建立公園長椅（使用方塊組合）
function createBench(targetScene, x, z, rotY = 0) {
  // 建立長椅群組
  const group = new THREE.Group();
  // 設定位置與旋轉
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  // 座面方塊
  createBoxMesh(2.0, 0.12, 0.65, 0xb07d52, 0, 0.45, 0, group);
  // 椅背方塊
  const back = createBoxMesh(2.0, 0.48, 0.1, 0xb07d52, 0, 0.76, -0.28, group);
  // 椅背微微後傾
  back.rotation.x = -0.15;

  // 左右椅腳方塊
  [-0.78, 0.78].forEach((xPos) => {
    createBoxMesh(0.12, 0.45, 0.58, 0x2c353d, xPos, 0.225, 0, group);
  });

  // 加入場景
  targetScene.add(group);
}

// 建立路燈（圓柱燈柱 ＋ 球體燈泡）
function createStreetLamp(targetScene, x, z) {
  // 建立路燈群組
  const group = new THREE.Group();
  // 設定路燈位置
  group.position.set(x, 0, z);

  // 燈座圓柱
  createCylMesh(0.24, 0.34, 0.28, 0x2c353d, 0, 0.14, 0, group, 12);
  // 燈柱圓柱
  createCylMesh(0.08, 0.11, 3.4, 0x2c353d, 0, 1.84, 0, group, 12);

  // 球體燈泡（帶柔和暖黃發光）
  const bulbGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffd166,
    emissiveIntensity: 0.65,
    roughness: 0.3
  });
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  // 設定燈泡高度
  bulb.position.set(0, 3.65, 0);
  // 燈泡投射陰影
  bulb.castShadow = true;
  // 加入群組
  group.add(bulb);

  // 加入場景
  targetScene.add(group);
}

// 建立膠囊四肢關節（pivot 放在肩膀或髖部，轉動 pivot 即可整隻前後擺動）
function createJointLimb(radius, length, color, pivotX, pivotY, pivotZ, parentGroup) {
  // 建立關節群組
  const pivot = new THREE.Group();
  // 將關節放在肩膀或髖部位置
  pivot.position.set(pivotX, pivotY, pivotZ);

  // 建立膠囊四肢網格
  const limbGeo = createCapsuleGeo(radius, length);
  const limbMat = makeStandardMat(color, false);
  const limbMesh = new THREE.Mesh(limbGeo, limbMat);
  // 將四肢往下掛在關節下方
  limbMesh.position.set(0, -(length * 0.5 + radius), 0);
  // 開啟陰影
  limbMesh.castShadow = true;
  limbMesh.receiveShadow = true;
  // 加入關節群組
  pivot.add(limbMesh);

  // 加入身體群組
  parentGroup.add(pivot);
  // 回傳關節群組
  return pivot;
}

// 建立大頭公仔角色（頭身比約 1 : 1.5，球當頭，膠囊當身體與手腳）
function createChibiCharacter(opts = {}) {
  // 讀取造型設定
  const shirtColor = opts.shirtColor || 0xe8743b;
  const hairColor = opts.hairColor || 0x2b1d14;
  const pantsColor = opts.pantsColor || 0x2c353d;
  const hasHat = Boolean(opts.hasHat);
  const hatColor = opts.hatColor || 0xf2c230;
  const hasBag = Boolean(opts.hasBag);
  const bagColor = opts.bagColor || 0x5b8def;
  const hasPet = Boolean(opts.hasPet);
  const petColor = opts.petColor || 0xd4a373;

  // 角色最外層根群組
  const root = new THREE.Group();
  // 身體與頭部群組（可做上下起伏）
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 膠囊身體（高度約 0.68，搭配頭半徑 0.46 呈現約 1 : 1.5 頭身比）
  const torsoGeo = createCapsuleGeo(0.22, 0.26);
  const torsoMat = makeStandardMat(shirtColor, false);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  // 設定身體高度
  torso.position.set(0, 0.78, 0);
  // 開啟陰影
  torso.castShadow = true;
  torso.receiveShadow = true;
  // 加入身體群組
  bodyGroup.add(torso);

  // 球體頭部（大頭造型，半徑 0.46，朝 +Z 方向為正面）
  createSphereMesh(0.46, 0xffd7b5, 0, 1.48, 0, bodyGroup, 2, false);

  // 頭髮半球
  const hairGeo = new THREE.SphereGeometry(0.475, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const hairMesh = new THREE.Mesh(hairGeo, makeStandardMat(hairColor, false));
  hairMesh.position.set(0, 1.5, 0);
  hairMesh.rotation.x = -0.15;
  hairMesh.castShadow = true;
  bodyGroup.add(hairMesh);

  // 若有戴帽子，加上帽頂與帽簷
  if (hasHat) {
    const hatTopGeo = new THREE.SphereGeometry(0.49, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const hatTop = new THREE.Mesh(hatTopGeo, makeStandardMat(hatColor, false));
    hatTop.position.set(0, 1.56, 0);
    hatTop.castShadow = true;
    bodyGroup.add(hatTop);
    // 帽簷方塊（朝前方 +Z）
    createBoxMesh(0.56, 0.05, 0.25, hatColor, 0, 1.55, 0.42, bodyGroup);
  }

  // 眼睛方塊
  createBoxMesh(0.06, 0.08, 0.05, 0x2c353d, -0.14, 1.48, 0.44, bodyGroup);
  createBoxMesh(0.06, 0.08, 0.05, 0x2c353d, 0.14, 1.48, 0.44, bodyGroup);

  // 若有背包，在背後（-Z）加上背包方塊
  if (hasBag) {
    createBoxMesh(0.36, 0.4, 0.2, bagColor, 0, 0.84, -0.26, bodyGroup);
  }

  // 左右手關節（掛在肩膀高度 y = 0.98）
  const leftArmPivot = createJointLimb(0.065, 0.22, shirtColor, -0.28, 0.98, 0, bodyGroup);
  const rightArmPivot = createJointLimb(0.065, 0.22, shirtColor, 0.28, 0.98, 0, bodyGroup);

  // 左右腳關節（掛在髖部高度 y = 0.56）
  const leftLegPivot = createJointLimb(0.075, 0.24, pantsColor, -0.12, 0.56, 0, bodyGroup);
  const rightLegPivot = createJointLimb(0.075, 0.24, pantsColor, 0.12, 0.56, 0, bodyGroup);

  // 若有寵物，在角色後方建立一隻跟隨的小寵物（球體頭＋膠囊身＋四隻小腳）
  let petGroup = null;
  if (hasPet) {
    petGroup = new THREE.Group();
    // 寵物身體膠囊
    const petBody = new THREE.Mesh(createCapsuleGeo(0.11, 0.16), makeStandardMat(petColor, false));
    petBody.rotation.x = Math.PI / 2;
    petBody.position.set(0, 0.24, 0);
    petBody.castShadow = true;
    petGroup.add(petBody);
    // 寵物球體頭
    createSphereMesh(0.16, petColor, 0, 0.36, 0.16, petGroup, 1, false);
    // 寵物四隻小腳
    [-0.08, 0.08].forEach((px) => {
      [-0.1, 0.1].forEach((pz) => {
        createBoxMesh(0.05, 0.14, 0.05, petColor, px, 0.07, pz, petGroup);
      });
    });
    // 初始放在角色身後
    petGroup.position.set(0, 0, -0.9);
    root.add(petGroup);
  }

  // 回傳角色物件與關節參考
  return {
    root: root,
    bodyGroup: bodyGroup,
    leftArmPivot: leftArmPivot,
    rightArmPivot: rightArmPivot,
    leftLegPivot: leftLegPivot,
    rightLegPivot: rightLegPivot,
    petGroup: petGroup,
    phase: Math.random() * Math.PI * 2
  };
}

// 建立腳踏車模型（兩個輪子、車架、把手與踏板）
function createBikeMesh() {
  // 建立腳踏車群組（車頭朝 +Z）
  const group = new THREE.Group();

  // 前輪與後輪（使用環狀或圓柱幾何體）
  const wheelGeo = typeof THREE.TorusGeometry === 'function'
    ? new THREE.TorusGeometry(0.32, 0.055, 8, 16)
    : new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14);
  const wheelMat = makeStandardMat(0x222629, false);

  // 前輪
  const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
  if (wheelGeo.type === 'TorusGeometry') {
    frontWheel.rotation.y = Math.PI / 2;
  } else {
    frontWheel.rotation.z = Math.PI / 2;
  }
  frontWheel.position.set(0, 0.32, 0.52);
  frontWheel.castShadow = true;
  group.add(frontWheel);

  // 後輪
  const backWheel = new THREE.Mesh(wheelGeo, wheelMat);
  if (wheelGeo.type === 'TorusGeometry') {
    backWheel.rotation.y = Math.PI / 2;
  } else {
    backWheel.rotation.z = Math.PI / 2;
  }
  backWheel.position.set(0, 0.32, -0.52);
  backWheel.castShadow = true;
  group.add(backWheel);

  // 車架橫桿與立管
  createBoxMesh(0.07, 0.07, 1.05, 0xe8743b, 0, 0.52, 0, group);
  createBoxMesh(0.07, 0.45, 0.07, 0xe8743b, 0, 0.52, -0.25, group);
  createBoxMesh(0.07, 0.55, 0.07, 0xe8743b, 0, 0.56, 0.45, group);

  // 車把手（位於前方，供公仔雙手往前握住）
  createBoxMesh(0.56, 0.07, 0.07, 0xf8fafc, 0, 0.84, 0.48, group);

  // 坐墊
  createBoxMesh(0.24, 0.08, 0.3, 0x2c353d, 0, 0.74, -0.28, group);

  // 回傳腳踏車群組與前後輪參考
  return {
    group: group,
    frontWheel: frontWheel,
    backWheel: backWheel
  };
}

// 建立騎腳踏車的路人（公仔坐在腳踏車上，雙手往前握把手，雙腳用 sin 踩踏板）
function createCyclist(targetScene, charOpts, pathPoints, speed = 5.0) {
  // 騎士總群組
  const root = new THREE.Group();
  // 建立腳踏車
  const bike = createBikeMesh();
  root.add(bike.group);

  // 建立大頭公仔
  const rider = createChibiCharacter(charOpts);
  // 讓公仔坐在坐墊上並微微前傾握把手
  rider.root.position.set(0, 0.2, -0.24);
  rider.bodyGroup.rotation.x = 0.28;
  // 雙手往前伸並握住前方把手
  rider.leftArmPivot.rotation.x = -0.95;
  rider.rightArmPivot.rotation.x = -0.95;
  root.add(rider.root);

  // 設定起點
  root.position.copy(pathPoints[0]);
  // 加入場景
  targetScene.add(root);

  // 存入移動陣列
  walkers.push({
    type: 'cyclist',
    root: root,
    rider: rider,
    bike: bike,
    path: pathPoints,
    currentIndex: 1 % pathPoints.length,
    speed: speed,
    phase: 0
  });
}

// 將走路路人加入多點移動路徑
function addWalkerRoute(targetScene, character, pathPoints, speed = 2.5) {
  // 設定起點位置
  character.root.position.copy(pathPoints[0]);
  // 加入場景
  targetScene.add(character.root);

  // 存入移動陣列
  walkers.push({
    type: 'walker',
    root: character.root,
    character: character,
    path: pathPoints,
    currentIndex: 1 % pathPoints.length,
    speed: speed,
    phase: character.phase
  });
}

// 更新自然走路姿勢：左右腳正負相反，手與同側腳相反
function applyWalkSwing(char, phase) {
  // 擺動幅度
  const swing = Math.sin(phase) * 0.68;
  // 左腳與右腳正負相反
  char.leftLegPivot.rotation.x = swing;
  char.rightLegPivot.rotation.x = -swing;
  // 左手與左腳相反、右手與右腳相反
  char.leftArmPivot.rotation.x = -swing;
  char.rightArmPivot.rotation.x = swing;
  // 身體隨步伐輕微上下起伏
  char.bodyGroup.position.y = Math.abs(Math.cos(phase)) * 0.04;

  // 若有寵物，讓小狗在後方小跑步擺動
  if (char.petGroup) {
    char.petGroup.position.y = Math.abs(Math.sin(phase * 2)) * 0.04;
    char.petGroup.rotation.z = Math.sin(phase) * 0.08;
  }
}

// 每幀更新所有走路路人與騎腳踏車騎士的位置與動畫
function updateScene(dt) {
  // 逐一更新移動角色
  walkers.forEach((w) => {
    // 取得目前目標點
    const target = w.path[w.currentIndex];
    // 計算水平方向向量
    const dx = target.x - w.root.position.x;
    const dz = target.z - w.root.position.z;
    // 計算剩餘距離
    const dist = Math.hypot(dx, dz);

    // 若已走到目標點附近，切換到下一個路徑點
    if (dist < 0.25) {
      w.currentIndex = (w.currentIndex + 1) % w.path.length;
      return;
    }

    // 計算本幀移動步長
    const step = Math.min(dist, w.speed * dt);
    // 更新座標
    w.root.position.x += (dx / dist) * step;
    w.root.position.z += (dz / dist) * step;
    // 讓模型正面 (+Z) 朝向前進方向
    w.root.rotation.y = Math.atan2(dx, dz);

    // 更新步頻相位
    w.phase += dt * (w.type === 'cyclist' ? 12 : 9.5);

    if (w.type === 'walker') {
      // 走路擺動動畫
      applyWalkSwing(w.character, w.phase);
    } else if (w.type === 'cyclist') {
      // 腳踏車前後輪旋轉
      const wheelSpin = step * 2.8;
      w.bike.frontWheel.rotation.x -= wheelSpin;
      w.bike.backWheel.rotation.x -= wheelSpin;
      // 雙手持續往前握住把手
      w.rider.leftArmPivot.rotation.x = -0.95;
      w.rider.rightArmPivot.rotation.x = -0.95;
      // 雙腳使用 sin 進行踩踏板擺動
      w.rider.leftLegPivot.rotation.x = Math.sin(w.phase) * 0.55;
      w.rider.rightLegPivot.rotation.x = Math.sin(w.phase + Math.PI) * 0.55;
    }
  });
}
