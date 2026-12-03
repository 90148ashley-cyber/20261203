// 宣告 Three.js 場景、透視攝影機、渲染器與太陽光源
let threeScene, perspectiveCam, webglRenderer, sunLight;

// 攝影機縮放距離控制變數（滑鼠滾輪改變 viewSize）
let viewSize = 38;

// 攝影機水平方位角（預設右上方 45 度，即 PI / 4）
let camAzimuth = Math.PI / 4;

// 攝影機垂直仰角（預設 45 度往下看，即 PI / 4）
let camElevation = Math.PI / 4;

// 記錄上一幀滑鼠位置，用於計算左鍵拖曳旋轉角度
let lastMouseX = 0;
let lastMouseY = 0;

// p5.js 初始化函式
function setup() {
  // 取得目前視窗寬高（避免為 0）
  const w = window.innerWidth || 800;
  const h = window.innerHeight || 600;

  // 建立 WebGL 渲染器並開啟抗鋸齒
  webglRenderer = new THREE.WebGLRenderer({ antialias: true });
  // 設定渲染器尺寸
  webglRenderer.setSize(w, h);
  // 設定像素比提升高解析度顯示品質
  webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  // 開啟陰影貼圖
  webglRenderer.shadowMap.enabled = true;
  // 設定柔和陰影類型
  webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 固定於背景層
  webglRenderer.domElement.style.position = 'fixed';
  webglRenderer.domElement.style.top = '0px';
  webglRenderer.domElement.style.left = '0px';
  webglRenderer.domElement.style.zIndex = '0';
  webglRenderer.domElement.style.display = 'block';
  // 將 3D 畫布加入網頁 body
  document.body.appendChild(webglRenderer.domElement);

  // 建立透明的 p5.js 畫布疊在上方接收滑鼠與滾輪事件
  const p5Cnv = createCanvas(w, h);
  p5Cnv.style('position', 'fixed');
  p5Cnv.style('top', '0px');
  p5Cnv.style('left', '0px');
  p5Cnv.style('z-index', '1');
  p5Cnv.style('background', 'transparent');

  // 建立 Three.js 場景
  threeScene = new THREE.Scene();
  // 設定淡藍天色背景與遠景霧氣
  threeScene.background = new THREE.Color(0xdbeeff);
  threeScene.fog = new THREE.Fog(0xdbeeff, 65, 175);

  // 建立透視攝影機（初始視角 50 度）
  perspectiveCam = new THREE.PerspectiveCamera(50, w / h, 0.1, 500);

  // 設定場景燈光與柔和陰影
  setupLighting();

  // 呼叫 scene.js 建構三塊方形平台、橋樑、樹、長椅、路燈與移動角色
  buildScene(threeScene);

  // 初始更新攝影機視角與位置
  updatePerspectiveCamera();
}

// 設定環境光與投射柔和陰影的平行光
function setupLighting() {
  // 半球光提供柔和天空與水面補光
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8fd3e0, 0.85);
  hemi.position.set(0, 45, 0);
  threeScene.add(hemi);

  // 平行光模擬太陽光並投射柔和陰影
  sunLight = new THREE.DirectionalLight(0xfff6e5, 1.15);
  // 光源放在右上方斜射
  sunLight.position.set(28, 42, 24);
  // 啟用陰影投射
  sunLight.castShadow = true;

  // 提高陰影貼圖解析度使邊緣更柔和
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;

  // 設定陰影相機涵蓋範圍以包覆三座平台與橋樑
  const bound = 34;
  sunLight.shadow.camera.left = -bound;
  sunLight.shadow.camera.right = bound;
  sunLight.shadow.camera.top = bound;
  sunLight.shadow.camera.bottom = -bound;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 120;
  // 微調陰影偏移減少條紋雜訊
  sunLight.shadow.bias = -0.0005;

  // 加入平行光至場景
  threeScene.add(sunLight);
}

// p5.js 每幀繪圖迴圈
function draw() {
  // 清除 p5 透明畫布
  clear();

  // 計算經過秒數（上限 0.05 秒避免切分頁跳動）
  const dt = Math.min(deltaTime / 1000, 0.05);

  // 更新 scene.js 中的走路路人與騎腳踏車騎士
  updateScene(dt);

  // 更新透視攝影機視角（50° 到 20°）、viewSize 縮放與旋轉角度
  updatePerspectiveCamera();

  // 渲染 3D 場景
  webglRenderer.render(threeScene, perspectiveCam);
}

// 依據滑鼠上下移動調整 FOV（50°～20°），並依 viewSize 與角度更新攝影機座標
function updatePerspectiveCamera() {
  // 限制滑鼠 Y 座標在畫布高度範圍內
  const clampedY = constrain(mouseY, 0, height);
  // 滑鼠游標由上往下移動（0 -> height），視角由 50 度平滑變化到 20 度
  const targetFov = map(clampedY, 0, height, 50, 20);
  // 設定透視攝影機視角
  perspectiveCam.fov = targetFov;
  // 更新投影矩陣
  perspectiveCam.updateProjectionMatrix();

  // 依據 viewSize 與球面座標公式計算攝影機距離與位置
  const camX = viewSize * Math.cos(camElevation) * Math.sin(camAzimuth);
  const camY = viewSize * Math.sin(camElevation);
  const camZ = viewSize * Math.cos(camElevation) * Math.cos(camAzimuth);

  // 設定攝影機位置（預設在右上方 45 度往下看）
  perspectiveCam.position.set(camX, camY, camZ);
  // 攝影機注視場景中心點
  perspectiveCam.lookAt(0, 0.5, 0);
}

// 滑鼠左鍵按下時記錄起始位置
function mousePressed() {
  // 判斷是否按下滑鼠左鍵
  if (mouseButton === LEFT) {
    lastMouseX = mouseX;
    lastMouseY = mouseY;
  }
}

// 滑鼠按住左鍵拖曳時旋轉攝影機角度
function mouseDragged() {
  // 僅在按住滑鼠左鍵時旋轉
  if (mouseButton === LEFT) {
    // 計算水平與垂直移動量
    const dx = mouseX - lastMouseX;
    const dy = mouseY - lastMouseY;

    // 水平旋轉方位角
    camAzimuth -= dx * 0.008;
    // 垂直俯視仰角限制在約 10 度到 85 度之間
    camElevation = constrain(camElevation + dy * 0.008, 0.18, Math.PI / 2 - 0.08);

    // 更新上一幀滑鼠座標
    lastMouseX = mouseX;
    lastMouseY = mouseY;
  }
}

// 滑鼠滾輪改變 viewSize 進行縮放
function mouseWheel(event) {
  // 依滾輪方向調整 viewSize
  viewSize += event.delta * 0.02;
  // 限制縮放範圍
  viewSize = constrain(viewSize, 14, 85);
  // 阻止瀏覽器預設捲動
  return false;
}

// 視窗大小改變時同步更新畫布與攝影機長寬比
function windowResized() {
  // 取得最新視窗寬高
  const w = window.innerWidth || 800;
  const h = window.innerHeight || 600;
  // 調整 p5 畫布尺寸
  resizeCanvas(w, h);
  // 若攝影機已建立則更新長寬比與投影矩陣
  if (perspectiveCam) {
    perspectiveCam.aspect = w / h;
    perspectiveCam.updateProjectionMatrix();
  }
  // 若渲染器已建立則更新輸出尺寸
  if (webglRenderer) {
    webglRenderer.setSize(w, h);
  }
}
