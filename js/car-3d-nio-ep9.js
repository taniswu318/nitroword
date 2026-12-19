/**
 * car-3d-nio-ep9.js — Three.js 程序化高精度 3D NIO EP9（蔚来 EP9）超跑模块
 *
 * 严格还原参考图核心特征：
 *   1. LMP 勒芒原型车极低趴宽体车身：THREE.Shape + bezierCurveTo + absarc 精确勾勒侧面流线，
 *      经 ExtrudeGeometry（bevelSegments: 6）拉伸、tessellateLongEdges 对称细分、
 *      sculptBodyPlanform 塑造前机盖深邃导流谷 / 宽体前后轮拱 / 勒芒收腰轮廓与平滑法线。
 *   2. 全黑“水滴形/气泡式”高反射封闭玻璃座舱 + 黑色前风挡导流槽 + 车身同色顶脊 + 车顶细小测速天线。
 *   3. 极低碳纤维前铲（带底部进气口隔板与外侧小风刀）、全段哑光碳纤侧裙、前轮后方凹陷导流风道、
 *      车门后肩部三角进气口、后轮五鳍文丘里扩散器。
 *   4. 标志性悬浮式可调大尾翼：四根纤细金属斜向支撑连杆牢固锚固后机盖至平滑弧形微上翘翼片底部。
 *   5. 锐利上扬细长白色 LED DRL 前灯带、纤细后尾灯刃与微弱鼻翼 NIO 银色徽标。
 *   6. 标志性五组双 Y 字形银黑双色亮面花瓣轮毂（仅外胎与双 Y 轮辐旋转，钻孔刹车盘与卡钳静止不动）。
 */

import * as THREE from 'three';

const EP9_AXLE = {
  frontX: 1.38,
  frontY: 0.350,
  frontR: 0.350,
  frontZ: 0.885,
  rearX: -1.36,
  rearY: 0.365,
  rearR: 0.365,
  rearZ: 0.875,
};

function getEp9ZScale(x) {
  const fBulge = Math.exp(-Math.pow((x - 1.38) / 0.64, 2)) * 0.082;
  const rBulge = Math.exp(-Math.pow((x + 1.36) / 0.68, 2)) * 0.095;
  const waistPinch = -Math.exp(-Math.pow((x - 0.04) / 0.72, 2)) * 0.075;
  const noseTaper = x > 1.56 ? -Math.pow((x - 1.56) / 0.86, 1.45) * 0.145 : 0;
  const tailTaper = x < -1.86 ? -Math.pow((-1.86 - x) / 0.56, 1.35) * 0.068 : 0;
  return 1.0 + fBulge + rBulge + waistPinch + noseTaper + tailTaper;
}

export function buildNioEp9Model(materials, helpers) {
  const {
    centerExtrudeZ,
    smoothAutomotiveGeometry,
    tessellateLongEdges,
    sculptBodyPlanform,
  } = helpers;

  const carRoot = new THREE.Group();
  carRoot.name = 'NioEp9Hypercar';

  const chassisGroup = new THREE.Group();
  carRoot.add(chassisGroup);

  // NIO EP9 专属哑光深灰碳纤维与切削银轮毂材质（仅轻量克隆/创建，不干扰暴龙车型）
  const matteCarbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x222630,
    map: materials.carbon.map || null,
    roughness: 0.42,
    metalness: 0.24,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.9,
  });

  const darkMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b202b,
    metalness: 0.78,
    roughness: 0.34,
    clearcoat: 0.35,
    envMapIntensity: 1.0,
  });

  const machinedSilverMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf0f7,
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.7,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.85,
  });

  const strutMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.45,
    envMapIntensity: 1.6,
  });

  /* ================================================================
     1. 一体化 LMP 勒芒原型宽体主车身（高隆圆弧轮拱 + 优雅收腰 + 低垂前鼻）
     ================================================================ */
  const sillY = 0.148;    // bevelSize=0.024 外扩后底边离地 0.124m
  const fArchR = 0.400;   // bevelSize=0.024 内缩后净空半径 0.376 > 前胎 0.350 (2.6cm 均匀间隙)
  const rArchR = 0.416;   // bevelSize=0.024 内缩后净空半径 0.392 > 后胎 0.365 (2.7cm 均匀间隙)

  const fDy = sillY - EP9_AXLE.frontY;
  const fDx = Math.sqrt(fArchR * fArchR - fDy * fDy);
  const fAlpha = Math.asin((EP9_AXLE.frontY - sillY) / fArchR);

  const rDy = sillY - EP9_AXLE.rearY;
  const rDx = Math.sqrt(rArchR * rArchR - rDy * rDy);
  const rAlpha = Math.asin((EP9_AXLE.rearY - sillY) / rArchR);

  const mainBodyShape = new THREE.Shape();
  mainBodyShape.moveTo(EP9_AXLE.frontX + fDx, sillY);
  // 极低锐利前保险杠下沿与破风鼻锥
  mainBodyShape.bezierCurveTo(2.00, 0.145, 2.24, 0.165, 2.34, 0.235);
  mainBodyShape.bezierCurveTo(2.38, 0.305, 2.31, 0.415, 2.15, 0.515);
  // 显著隆起的圆弧前轮拱（LMP 原型车特征，峰值 y=0.828 > 切口顶 y=0.750）
  mainBodyShape.bezierCurveTo(1.94, 0.655, 1.66, 0.828, 1.38, 0.828);
  // 轮拱后方舒缓跌落至车门低腰线
  mainBodyShape.bezierCurveTo(1.09, 0.828, 0.92, 0.745, 0.68, 0.720);
  mainBodyShape.bezierCurveTo(0.24, 0.692, -0.22, 0.722, -0.66, 0.805);
  // 隆起的宽体后轮拱（峰值 y=0.896 > 切口顶 y=0.781）与平滑上翘车尾
  mainBodyShape.bezierCurveTo(-0.98, 0.880, -1.30, 0.898, -1.68, 0.868);
  mainBodyShape.bezierCurveTo(-1.94, 0.850, -2.14, 0.852, -2.26, 0.838);
  // 车尾垂直微内凹收口
  mainBodyShape.lineTo(-2.27, 0.745);
  mainBodyShape.bezierCurveTo(-2.19, 0.665, -2.17, 0.545, -2.22, 0.440);
  mainBodyShape.bezierCurveTo(-2.21, 0.305, -2.02, 0.195, EP9_AXLE.rearX - rDx, sillY);
  // 圆弧后轮拱切口
  mainBodyShape.absarc(EP9_AXLE.rearX, EP9_AXLE.rearY, rArchR, Math.PI + rAlpha, -rAlpha, true);
  // 侧裙底沿
  mainBodyShape.lineTo(EP9_AXLE.frontX - fDx, sillY);
  // 圆弧前轮拱切口
  mainBodyShape.absarc(EP9_AXLE.frontX, EP9_AXLE.frontY, fArchR, Math.PI + fAlpha, -fAlpha, true);

  const mainDepth = 1.80;
  const mainBevelThick = 0.090;
  const bodyBaseHalfZ = mainDepth * 0.5 + mainBevelThick; // 0.990m

  let mainBodyGeo = new THREE.ExtrudeGeometry(mainBodyShape, {
    depth: mainDepth,
    steps: 28,
    curveSegments: 64,
    bevelEnabled: true,
    bevelThickness: mainBevelThick,
    bevelSize: 0.024,
    bevelSegments: 6,
  });
  centerExtrudeZ(mainBodyGeo, mainDepth);
  mainBodyGeo = tessellateLongEdges(mainBodyGeo, 0.11, 4);

  sculptBodyPlanform(
    mainBodyGeo,
    (x) => getEp9ZScale(x),
    (x, y, z) => {
      const absZ = Math.abs(z);
      let dy = 0;
      // 前机盖深邃 U 型空气动力学下沉导流谷（严格限定在 |z|<0.64 内，保留两侧高耸前轮拱）
      if (absZ < 0.64 && y > 0.38 && x > 0.62) {
        const latBell = Math.pow(0.5 * (1 + Math.cos((Math.PI * absZ) / 0.64)), 1.35);
        const longBell = Math.sin(THREE.MathUtils.clamp((x - 0.62) / 1.78, 0, 1) * Math.PI);
        const topMask = THREE.MathUtils.clamp((y - 0.40) / 0.24, 0, 1);
        dy -= 0.195 * latBell * longBell * topMask;
      }
      // 后引擎盖中央微下沉导流槽（衬托两侧隆起后肩部）
      if (absZ < 0.54 && y > 0.60 && x < -1.10) {
        const latBell = Math.pow(0.5 * (1 + Math.cos((Math.PI * absZ) / 0.54)), 1.3);
        const longMask = THREE.MathUtils.clamp((-1.10 - x) / 0.72, 0, 1);
        const topMask = THREE.MathUtils.clamp((y - 0.60) / 0.18, 0, 1);
        dy -= 0.055 * latBell * longMask * topMask;
      }
      return dy;
    }
  );
  mainBodyGeo = smoothAutomotiveGeometry(mainBodyGeo, Math.PI * 0.34);

  const mainBodyMesh = new THREE.Mesh(mainBodyGeo, materials.bodyPaint);
  mainBodyMesh.castShadow = true;
  mainBodyMesh.receiveShadow = true;
  mainBodyMesh.updateMatrixWorld(true);
  chassisGroup.add(mainBodyMesh);

  // 射线采样器：用于 LED 灯带、NIO 徽标与尾翼支脚 0.0mm 精确贴合三维曲面
  const surfaceRaycaster = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const rayOrigin = new THREE.Vector3();
  const sampleBodyTopY = (x, z, fallbackY = 0.60) => {
    rayOrigin.set(x, 2.4, z);
    surfaceRaycaster.set(rayOrigin, downDir);
    const hits = surfaceRaycaster.intersectObject(mainBodyMesh, false);
    return hits.length > 0 ? hits[0].point.y : fallbackY;
  };

  // 曲面贴合侧件变形工具
  const conformSideAccessoryZ = (geo, side, baseOffset, halfThick) => {
    const subGeo = tessellateLongEdges(geo, 0.12, 3);
    const pos = subGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const localZ = pos.getZ(i);
      const bodyOuterZ = bodyBaseHalfZ * getEp9ZScale(x);
      const normT = (localZ + halfThick) / (2 * halfThick);
      if (side > 0) {
        const zIn = bodyOuterZ - 0.025;
        const zOut = bodyOuterZ + baseOffset;
        pos.setZ(i, zIn + normT * (zOut - zIn));
      } else {
        const zOut = -(bodyOuterZ + baseOffset);
        const zIn = -(bodyOuterZ - 0.025);
        pos.setZ(i, zOut + normT * (zIn - zOut));
      }
    }
    pos.needsUpdate = true;
    return smoothAutomotiveGeometry(subGeo, Math.PI * 0.26);
  };

  // 轮拱深黑防穿帮内衬（收于内侧轮腔，防止任意角度透空）
  const buildArchLiner = (cx, cy, radius, zCenter) => {
    for (const side of [-1, 1]) {
      const linerGeo = new THREE.CylinderGeometry(radius, radius, 0.36, 36, 1, false, -0.25, Math.PI + 0.5);
      linerGeo.rotateX(Math.PI * 0.5);
      const liner = new THREE.Mesh(linerGeo, materials.matteUnderbody);
      liner.position.set(cx, cy - 0.006, side * zCenter);
      chassisGroup.add(liner);
    }
  };
  buildArchLiner(EP9_AXLE.frontX, EP9_AXLE.frontY, 0.370, 0.74);
  buildArchLiner(EP9_AXLE.rearX, EP9_AXLE.rearY, 0.386, 0.74);

  // 前鼻翼小号银色 NIO 徽标
  const badgeY = sampleBodyTopY(2.04, 0, 0.42);
  const badgeGroup = new THREE.Group();
  badgeGroup.position.set(2.04, badgeY + 0.006, 0);
  badgeGroup.rotation.z = -0.34;
  const badgeArcGeo = new THREE.TorusGeometry(0.036, 0.0055, 8, 24, Math.PI * 0.92);
  badgeArcGeo.rotateX(Math.PI * 0.5);
  badgeArcGeo.rotateY(Math.PI * 0.04);
  badgeGroup.add(new THREE.Mesh(badgeArcGeo, machinedSilverMat));
  const badgeVGeo = new THREE.TorusGeometry(0.022, 0.0045, 8, 12, Math.PI * 0.68);
  badgeVGeo.rotateX(Math.PI * 0.5);
  badgeVGeo.rotateY(Math.PI * 1.16);
  const badgeV = new THREE.Mesh(badgeVGeo, machinedSilverMat);
  badgeV.position.x = 0.014;
  badgeGroup.add(badgeV);
  chassisGroup.add(badgeGroup);

  /* ================================================================
     2. 全黑水滴形/气泡式高反射玻璃座舱 + 黑色前风挡导流槽 + 顶脊 + 测速天线
     ================================================================ */
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(1.06, 0.635);
  canopyShape.bezierCurveTo(0.84, 0.845, 0.46, 1.075, 0.06, 1.132);
  canopyShape.bezierCurveTo(-0.34, 1.148, -0.84, 1.035, -1.34, 0.845);
  canopyShape.lineTo(-1.18, 0.725);
  canopyShape.bezierCurveTo(-0.56, 0.675, 0.24, 0.625, 1.06, 0.635);
  canopyShape.closePath();

  const canopyDepth = 1.24;
  let canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: canopyDepth,
    steps: 18,
    curveSegments: 48,
    bevelEnabled: true,
    bevelThickness: 0.115,
    bevelSize: 0.032,
    bevelSegments: 5,
  });
  centerExtrudeZ(canopyGeo, canopyDepth);

  sculptBodyPlanform(canopyGeo, (x, y) => {
    const roofT = THREE.MathUtils.clamp((y - 0.68) / 0.46, 0, 1);
    const tumblehome = 1.0 - roofT * roofT * 0.28;
    const rearTaper = x < -0.18 ? 1.0 - Math.pow((-0.18 - x) / 1.24, 1.28) * 0.34 : 1.0;
    const frontTaper = x > 0.36 ? 1.0 - Math.pow((x - 0.36) / 0.88, 1.28) * 0.19 : 1.0;
    return tumblehome * rearTaper * frontTaper;
  });
  canopyGeo = smoothAutomotiveGeometry(canopyGeo, Math.PI * 0.42);

  const canopyMesh = new THREE.Mesh(canopyGeo, materials.windshield);
  canopyMesh.castShadow = true;
  chassisGroup.add(canopyMesh);

  // 前风挡底座黑色哑光导流面板（衔接机盖导流谷与全黑挡风玻璃）
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(0.84, -0.56);
  cowlShape.bezierCurveTo(1.18, -0.44, 1.36, -0.22, 1.38, 0);
  cowlShape.bezierCurveTo(1.36, 0.22, 1.18, 0.44, 0.84, 0.56);
  cowlShape.lineTo(0.76, 0.0);
  cowlShape.closePath();
  let cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.032,
    curveSegments: 24,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  cowlGeo.rotateX(Math.PI * 0.5);
  cowlGeo = smoothAutomotiveGeometry(cowlGeo);
  const cowlMesh = new THREE.Mesh(cowlGeo, matteCarbonMat);
  cowlMesh.position.y = 0.652;
  cowlMesh.rotation.z = -0.17;
  chassisGroup.add(cowlMesh);

  // 车身同色顶脊/溜背盖板（略微抬升 0.012m 彻底消除与深黑座舱玻璃的 Z-fighting 锯齿）
  const roofCapShape = new THREE.Shape();
  roofCapShape.moveTo(0.16, 1.132);
  roofCapShape.bezierCurveTo(-0.24, 1.168, -0.78, 1.058, -1.44, 0.870);
  roofCapShape.lineTo(-1.38, 0.818);
  roofCapShape.bezierCurveTo(-0.76, 1.000, -0.24, 1.108, 0.14, 1.096);
  roofCapShape.closePath();
  let roofCapGeo = new THREE.ExtrudeGeometry(roofCapShape, {
    depth: 0.64,
    steps: 12,
    curveSegments: 36,
    bevelEnabled: true,
    bevelThickness: 0.072,
    bevelSize: 0.018,
    bevelSegments: 5,
  });
  centerExtrudeZ(roofCapGeo, 0.64);
  sculptBodyPlanform(roofCapGeo, (x) => {
    const rear = x < -0.26 ? 1.0 - Math.pow((-0.26 - x) / 1.32, 1.25) * 0.36 : 1.0;
    const front = x > 0.02 ? 1.0 - Math.pow((x - 0.02) / 0.24, 1.5) * 0.18 : 1.0;
    return rear * front;
  });
  roofCapGeo = smoothAutomotiveGeometry(roofCapGeo, Math.PI * 0.42);
  const roofCapMesh = new THREE.Mesh(roofCapGeo, materials.bodyPaint);
  roofCapMesh.castShadow = true;
  chassisGroup.add(roofCapMesh);

  // 暗色低轮廓内舱座椅剪影（透过高反深黑玻璃若隐若现）
  for (const side of [-1, 1]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.26), materials.matteUnderbody);
    seatBack.position.set(-0.18, 0.84, side * 0.23);
    seatBack.rotation.z = 0.36;
    chassisGroup.add(seatBack);
  }

  // 车顶后部黑色传感器底座 + 细长垂直测速天线
  const antPod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.044, 16), matteCarbonMat);
  antPod.position.set(-0.44, 1.132, 0);
  antPod.scale.set(1.9, 1, 0.85);
  chassisGroup.add(antPod);

  const antPodFront = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.048), matteCarbonMat);
  antPodFront.position.set(-0.22, 1.150, 0);
  antPodFront.rotation.z = -0.06;
  chassisGroup.add(antPodFront);

  const antennaMast = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0052, 0.24, 12), strutMetalMat);
  antennaMast.position.set(-0.44, 1.265, 0);
  chassisGroup.add(antennaMast);

  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 10), machinedSilverMat);
  antennaTip.position.set(-0.44, 1.385, 0);
  chassisGroup.add(antennaTip);

  /* ================================================================
     3. 前轮后凹陷导流风道、后肩三角进气口、前翼子板导流槽与碳纤空气动力底盘
     ================================================================ */
  for (const side of [-1, 1]) {
    // 前轮后方大面积黑色凹陷导流风道（连接前轮拱后缘与后轮前方宽体口袋）
    const sideDuctShape = new THREE.Shape();
    sideDuctShape.moveTo(0.84, 0.37);
    sideDuctShape.bezierCurveTo(0.32, 0.39, -0.34, 0.42, -0.78, 0.46);
    sideDuctShape.lineTo(-0.84, 0.14);
    sideDuctShape.lineTo(-0.56, 0.14);
    sideDuctShape.bezierCurveTo(-0.52, 0.28, -0.44, 0.34, 0.80, 0.31);
    sideDuctShape.closePath();

    let sideDuctGeo = new THREE.ExtrudeGeometry(sideDuctShape, {
      depth: 0.045,
      steps: 1,
      curveSegments: 24,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    centerExtrudeZ(sideDuctGeo, 0.045);
    sideDuctGeo = conformSideAccessoryZ(sideDuctGeo, side, 0.012, 0.030);
    chassisGroup.add(new THREE.Mesh(sideDuctGeo, matteCarbonMat));

    // 侧门导流槽上沿黑色纤细槽刃
    const slotShape = new THREE.Shape();
    slotShape.moveTo(0.86, 0.365);
    slotShape.lineTo(-0.62, 0.415);
    slotShape.lineTo(-0.62, 0.375);
    slotShape.lineTo(0.86, 0.330);
    slotShape.closePath();
    let slotGeo = new THREE.ExtrudeGeometry(slotShape, {
      depth: 0.03,
      bevelEnabled: false,
    });
    centerExtrudeZ(slotGeo, 0.03);
    slotGeo = conformSideAccessoryZ(slotGeo, side, 0.018, 0.015);
    chassisGroup.add(new THREE.Mesh(slotGeo, materials.matteUnderbody));

    // 车门后肩部标志性黑色三角进气口（贴合座舱后尖端与后翼子板肩部）
    const triShape = new THREE.Shape();
    triShape.moveTo(-0.62, 0.845);
    triShape.lineTo(-0.98, 0.875);
    triShape.lineTo(-0.82, 0.725);
    triShape.closePath();
    let triGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    centerExtrudeZ(triGeo, 0.04);
    triGeo = conformSideAccessoryZ(triGeo, side, 0.015, 0.028);
    chassisGroup.add(new THREE.Mesh(triGeo, materials.matteUnderbody));

    // 前翼子板顶部内侧黑色泄压导流孔（沿机盖曲面斜度贴合嵌入，消除块状凸起）
    const ventPath = [
      [1.46, side * 0.56],
      [1.30, side * 0.58],
      [1.14, side * 0.61],
    ];
    const ventPts = ventPath.map(([vx, vz]) => new THREE.Vector3(vx, sampleBodyTopY(vx, vz, 0.72), vz));
    const ventCenter = new THREE.Vector3().add(ventPts[0]).add(ventPts[2]).multiplyScalar(0.5);
    const ventPitch = Math.atan2(ventPts[0].y - ventPts[2].y, ventPts[0].x - ventPts[2].x);
    const fVent = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.014, 0.11), materials.matteUnderbody);
    fVent.position.set(ventCenter.x, ventCenter.y - 0.008, ventCenter.z);
    fVent.rotation.z = ventPitch;
    fVent.rotation.x = side * 0.22;
    fVent.rotation.y = side * -0.14;
    chassisGroup.add(fVent);

    // 哑光深灰碳纤维全段侧裙（随车身收腰曲线贴合变形，彻底消除侧面悬浮缝隙）
    const skirtShape = new THREE.Shape();
    skirtShape.moveTo(0.95, 0.165);
    skirtShape.lineTo(-0.92, 0.165);
    skirtShape.lineTo(-0.92, 0.095);
    skirtShape.lineTo(0.95, 0.095);
    skirtShape.closePath();
    let skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
      depth: 0.075,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    centerExtrudeZ(skirtGeo, 0.075);
    skirtGeo = conformSideAccessoryZ(skirtGeo, side, 0.018, 0.045);
    const skirt = new THREE.Mesh(skirtGeo, matteCarbonMat);
    skirt.castShadow = true;
    chassisGroup.add(skirt);

    // 侧裙底部外抛导流唇（同样严格跟随车身收腰曲面）
    const lipShape = new THREE.Shape();
    lipShape.moveTo(0.93, 0.112);
    lipShape.lineTo(-0.90, 0.112);
    lipShape.lineTo(-0.90, 0.088);
    lipShape.lineTo(0.93, 0.088);
    lipShape.closePath();
    let lipGeo = new THREE.ExtrudeGeometry(lipShape, {
      depth: 0.095,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    centerExtrudeZ(lipGeo, 0.095);
    lipGeo = conformSideAccessoryZ(lipGeo, side, 0.048, 0.052);
    chassisGroup.add(new THREE.Mesh(lipGeo, matteCarbonMat));
  }

  // 极低宽体弧形碳纤维前铲 (Front Splitter)
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(1.76, -0.92);
  splitterShape.lineTo(2.26, -0.86);
  splitterShape.bezierCurveTo(2.49, -0.52, 2.49, 0.52, 2.26, 0.86);
  splitterShape.lineTo(1.76, 0.92);
  splitterShape.closePath();

  let splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.024,
    curveSegments: 36,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  splitterGeo.rotateX(Math.PI * 0.5);
  splitterGeo = smoothAutomotiveGeometry(splitterGeo);
  const splitterMesh = new THREE.Mesh(splitterGeo, matteCarbonMat);
  splitterMesh.position.y = 0.096;
  splitterMesh.castShadow = true;
  chassisGroup.add(splitterMesh);

  // 前鼻下方深黑贯穿进气口与立式风道隔板
  const frontMouth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 1.18), materials.matteUnderbody);
  frontMouth.position.set(2.14, 0.19, 0);
  chassisGroup.add(frontMouth);
  for (const vz of [-0.34, 0, 0.34]) {
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.018), matteCarbonMat);
    vane.position.set(2.22, 0.175, vz);
    vane.rotation.z = -0.25;
    chassisGroup.add(vane);
  }

  // 前铲左右外侧小风刀翼片
  for (const side of [-1, 1]) {
    const flickShape = new THREE.Shape();
    flickShape.moveTo(1.94, 0.09);
    flickShape.lineTo(2.22, 0.09);
    flickShape.lineTo(2.14, 0.165);
    flickShape.lineTo(1.90, 0.145);
    flickShape.closePath();
    let flickGeo = new THREE.ExtrudeGeometry(flickShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    centerExtrudeZ(flickGeo, 0.016);
    flickGeo = smoothAutomotiveGeometry(flickGeo);
    const flick = new THREE.Mesh(flickGeo, matteCarbonMat);
    flick.position.z = side * 0.90;
    chassisGroup.add(flick);
  }

  // 平整底盘护板
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.05, 1.66), materials.matteUnderbody);
  undertray.position.set(0.02, 0.132, 0);
  chassisGroup.add(undertray);

  // 尾部碳纤维文丘里五鳍扩散器
  const diffuserGroup = new THREE.Group();
  const diffShellShape = new THREE.Shape();
  diffShellShape.moveTo(-1.74, 0.115);
  diffShellShape.lineTo(-2.26, 0.24);
  diffShellShape.lineTo(-2.28, 0.44);
  diffShellShape.lineTo(-1.78, 0.40);
  diffShellShape.closePath();
  let diffShellGeo = new THREE.ExtrudeGeometry(diffShellShape, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  centerExtrudeZ(diffShellGeo, 1.66);
  diffShellGeo = smoothAutomotiveGeometry(diffShellGeo);
  const diffShell = new THREE.Mesh(diffShellGeo, matteCarbonMat);
  diffShell.castShadow = true;
  diffuserGroup.add(diffShell);

  for (const sz of [-0.66, -0.32, 0.0, 0.32, 0.66]) {
    const finShape = new THREE.Shape();
    finShape.moveTo(-1.78, 0.11);
    finShape.lineTo(-2.28, 0.165);
    finShape.lineTo(-2.31, 0.36);
    finShape.lineTo(-1.86, 0.30);
    finShape.closePath();
    let finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    centerExtrudeZ(finGeo, 0.018);
    finGeo = smoothAutomotiveGeometry(finGeo);
    const fin = new THREE.Mesh(finGeo, darkMetalMat);
    fin.position.z = sz;
    diffuserGroup.add(fin);
  }

  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.072, 0.048), materials.tailLightEmissive);
  rainLight.position.set(-2.29, 0.255, 0);
  diffuserGroup.add(rainLight);
  chassisGroup.add(diffuserGroup);

  // 双侧纯电脉冲增压喷口（适配展厅“氮气尾焰”开关）
  const exhaustNozzles = [];
  for (const ez of [-0.42, 0.42]) {
    const portRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.008, 10, 24),
      darkMetalMat
    );
    portRing.rotation.y = Math.PI * 0.5;
    portRing.position.set(-2.275, 0.355, ez);
    chassisGroup.add(portRing);

    const glowCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.036, 20),
      materials.exhaustGlow
    );
    glowCore.rotation.y = -Math.PI * 0.5;
    glowCore.position.set(-2.28, 0.355, ez);
    chassisGroup.add(glowCore);

    exhaustNozzles.push(new THREE.Vector3(-2.30, 0.355, ez));
  }

  /* ================================================================
     4. 锐利上扬细长白色 LED 日间行车灯带 & 纤细尾灯
     ================================================================ */
  const createConformingRibbonGeo = (xzPoints, halfWidth, yBottomOffset, yTopOffset, taperEnds = true) => {
    const curvePts = xzPoints.map(([px, pz]) => new THREE.Vector3(px, 0, pz));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const segs = 22;
    const positions = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const nx = -tan.z;
      const nz = tan.x;
      const nLen = Math.hypot(nx, nz) || 1;
      const ux = nx / nLen;
      const uz = nz / nLen;

      const taper = taperEnds
        ? Math.max(0.22, Math.sin(Math.pow(t, 0.72) * Math.PI * 0.9 + 0.14))
        : 1.0;
      const w = halfWidth * taper;

      const xl = pt.x - ux * w;
      const zl = pt.z - uz * w;
      const xr = pt.x + ux * w;
      const zr = pt.z + uz * w;

      const yl = sampleBodyTopY(xl, zl, 0.45);
      const yr = sampleBodyTopY(xr, zr, 0.45);

      positions.push(
        xl, yl + yTopOffset, zl,
        xr, yr + yTopOffset, zr,
        xl, yl + yBottomOffset, zl,
        xr, yr + yBottomOffset, zr
      );
    }

    const pushQuad = (a, b, c, d) => {
      indices.push(a, b, c, a, c, d);
    };
    for (let i = 0; i < segs; i++) {
      const b0 = i * 4;
      const b1 = (i + 1) * 4;
      pushQuad(b0 + 0, b0 + 1, b1 + 1, b1 + 0);
      pushQuad(b0 + 2, b0 + 0, b1 + 0, b1 + 2);
      pushQuad(b0 + 1, b0 + 3, b1 + 3, b1 + 1);
    }
    pushQuad(2, 3, 1, 0);
    const last = segs * 4;
    pushQuad(last + 0, last + 1, last + 3, last + 2);

    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    ribbonGeo.setIndex(indices);
    ribbonGeo.computeVertexNormals();
    return ribbonGeo;
  };

  for (const side of [-1, 1]) {
    // 前灯锐利上扬细长 L/折线 LED DRL（严格还原参考图前脸神态）
    const drlPath = [
      [2.29, side * 0.46],
      [2.21, side * 0.64],
      [2.05, side * 0.83],
    ];
    const bezel = new THREE.Mesh(
      createConformingRibbonGeo(drlPath, 0.032, -0.008, 0.004, true),
      materials.matteUnderbody
    );
    const core = new THREE.Mesh(
      createConformingRibbonGeo(drlPath, 0.015, 0.001, 0.0085, true),
      materials.headlightEmissive
    );
    const drlLip = new THREE.Mesh(
      createConformingRibbonGeo(
        [[2.27, side * 0.48], [2.19, side * 0.65], [2.04, side * 0.82]],
        0.009, 0.001, 0.0095, true
      ),
      materials.drlEmissive
    );
    chassisGroup.add(bezel, core, drlLip);

    // 纤细后尾灯刃（左右外角包绕）
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.044, 0.56), materials.matteUnderbody);
    tailHousing.position.set(-2.235, 0.725, side * 0.62);
    tailHousing.rotation.y = side * -0.10;
    chassisGroup.add(tailHousing);

    const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.52), materials.tailLightEmissive);
    tailBlade.position.set(-2.26, 0.728, side * 0.62);
    tailBlade.rotation.y = side * -0.10;
    chassisGroup.add(tailBlade);
  }

  /* ================================================================
     5. 标志性悬浮式可调大尾翼（4 根纤细金属斜向支架 + 平滑弧形同色微上翘翼片）
     ================================================================ */
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'Ep9FloatingWing';

  // 平滑弧形翼片：无方正端板，两端略微向下柔和弧收，后缘微上翘
  const wingSpan = 1.74;
  const foil = new THREE.Shape();
  foil.moveTo(0.16, 0.0);
  foil.bezierCurveTo(0.08, -0.024, -0.06, -0.018, -0.17, 0.012);
  foil.bezierCurveTo(-0.06, 0.022, 0.08, 0.026, 0.16, 0.0);

  let wingGeo = new THREE.ExtrudeGeometry(foil, {
    depth: wingSpan,
    steps: 32,
    curveSegments: 24,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.005,
    bevelSegments: 4,
  });
  centerExtrudeZ(wingGeo, wingSpan);
  wingGeo.rotateZ(-0.09); // 后缘优雅微上翘

  const wPos = wingGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const y = wPos.getY(i);
    const z = wPos.getZ(i);
    const nz = Math.abs(z) / (wingSpan * 0.5); // 0..1
    const archY = -nz * nz * 0.048;             // 两端优雅弧形下垂
    const sweepX = -nz * nz * 0.085;            // 新月形后掠
    const chordScale = 1.0 - Math.pow(nz, 2.2) * 0.24; // 翼尖平滑收窄
    wPos.setX(i, x * chordScale + sweepX);
    wPos.setY(i, y + archY);
  }
  wPos.needsUpdate = true;
  wingGeo = smoothAutomotiveGeometry(wingGeo, Math.PI * 0.38);

  const wingCenterX = -1.96;
  const wingCenterY = 1.078;
  const mainWingMesh = new THREE.Mesh(wingGeo, materials.bodyPaint);
  mainWingMesh.position.set(wingCenterX, wingCenterY, 0);
  mainWingMesh.castShadow = true;
  mainWingMesh.receiveShadow = true;
  spoilerGroup.add(mainWingMesh);

  // 四根纤细斜向银色金属支撑连杆（精确射线采样后舱盖高度，两端均嵌入结构内，零悬空）
  const addStrut = (startVec, endVec, radius = 0.0115) => {
    const dir = new THREE.Vector3().subVectors(endVec, startVec);
    const len = dir.length();
    const strutGeo = new THREE.CylinderGeometry(radius * 0.85, radius, len, 12);
    const mesh = new THREE.Mesh(strutGeo, strutMetalMat);
    mesh.position.copy(startVec).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    mesh.castShadow = true;
    spoilerGroup.add(mesh);
  };

  for (const sz of [-0.54, -0.22, 0.22, 0.54]) {
    const nz = Math.abs(sz) / (wingSpan * 0.5);
    const wingLocalY = wingCenterY - nz * nz * 0.048 + 0.012;
    const wingLocalX = wingCenterX - nz * nz * 0.085;

    // 主前斜向支杆（从后舱盖向前下方斜向上支撑至翼片底面）
    const baseFrontY = sampleBodyTopY(-1.66, sz, 0.855);
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.036, 12), matteCarbonMat);
    socket.position.set(-1.66, baseFrontY - 0.004, sz);
    spoilerGroup.add(socket);

    addStrut(
      new THREE.Vector3(-1.66, baseFrontY - 0.025, sz),
      new THREE.Vector3(wingLocalX + 0.03, wingLocalY, sz),
      0.0115
    );

    // 副后斜向液压可调连杆（增强参考图多连杆机械感）
    const baseRearY = sampleBodyTopY(-1.82, sz, 0.845);
    addStrut(
      new THREE.Vector3(-1.82, baseRearY - 0.025, sz),
      new THREE.Vector3(wingLocalX - 0.05, wingLocalY + 0.006, sz),
      0.0085
    );
  }

  chassisGroup.add(spoilerGroup);

  /* ================================================================
     6. 标志性五组双 Y 字形银黑双色亮面花瓣轮毂 + 钻孔刹车盘 + 静止卡钳
     ================================================================ */
  const wheelSpinGroups = [];

  const createEp9WheelAssembly = ({ x, y, z, radius, width, isRear }) => {
    const side = Math.sign(z);
    const wheelRoot = new THREE.Group();
    wheelRoot.position.set(x, y, z);

    // -------- A. 旋转层（低扁平比圆角轮胎 + 暗黑内筒 + 五组双 Y 亮面花瓣轮辐） --------
    const spinGroup = new THREE.Group();
    wheelRoot.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const rimRadius = radius * 0.72;
    const halfW = width * 0.5;
    const sh = 0.024;

    const tireProfile = [
      new THREE.Vector2(rimRadius - 0.006, -halfW + 0.016),
      new THREE.Vector2(rimRadius + 0.026, -halfW),
      new THREE.Vector2(radius - sh, -halfW + 0.005),
      new THREE.Vector2(radius, -halfW + sh + 0.008),
      new THREE.Vector2(radius, halfW - sh - 0.008),
      new THREE.Vector2(radius - sh, halfW - 0.005),
      new THREE.Vector2(rimRadius + 0.026, halfW),
      new THREE.Vector2(rimRadius - 0.006, halfW - 0.016),
    ];
    const tireGeo = new THREE.LatheGeometry(tireProfile, 60);
    tireGeo.rotateX(Math.PI * 0.5);
    const tireMesh = new THREE.Mesh(tireGeo, materials.rubberTire);
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    spinGroup.add(tireMesh);

    // 轮圈深枪灰内筒
    const barrelPts = [
      new THREE.Vector2(rimRadius - 0.018, -halfW + 0.020),
      new THREE.Vector2(rimRadius + 0.004, -halfW + 0.012),
      new THREE.Vector2(rimRadius + 0.004, halfW - 0.012),
      new THREE.Vector2(rimRadius - 0.014, halfW - 0.012),
      new THREE.Vector2(rimRadius - 0.024, halfW - 0.036),
      new THREE.Vector2(rimRadius - 0.024, -halfW + 0.036),
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 56);
    barrelGeo.rotateX(Math.PI * 0.5);
    const barrelMesh = new THREE.Mesh(barrelGeo, darkMetalMat);
    barrelMesh.castShadow = true;
    spinGroup.add(barrelMesh);

    // 外圈亮面切削银轮缘环
    const lipRingGeo = new THREE.RingGeometry(rimRadius - 0.020, rimRadius + 0.003, 56);
    const lipRing = new THREE.Mesh(lipRingGeo, machinedSilverMat);
    lipRing.position.z = side * (halfW - 0.011);
    if (side < 0) lipRing.rotation.y = Math.PI;
    spinGroup.add(lipRing);

    // 中央轮毂盆（暗灰底座 + 银色环扣）
    const faceZ = side * (halfW - 0.030);
    const hubZ = side * (halfW - 0.048);
    const hubRadius = rimRadius * 0.255;

    const hubBaseGeo = new THREE.CylinderGeometry(hubRadius, hubRadius * 1.08, 0.048, 32);
    hubBaseGeo.rotateX(Math.PI * 0.5);
    const hubBase = new THREE.Mesh(hubBaseGeo, darkMetalMat);
    hubBase.position.z = hubZ;
    spinGroup.add(hubBase);

    // 构建单个精致 Y 型花瓣辐条几何体（暗黑衬底 + 亮面切削银表层）
    const buildYSpokeGeo = (innerR, outerR, widthScale, depth) => {
      const s = new THREE.Shape();
      const stemW = 0.016 * widthScale;
      const forkY = innerR + (outerR - innerR) * 0.34;
      const outerSpread = 0.088 * widthScale;
      const innerSpread = 0.042 * widthScale;
      const innerV = innerR + (outerR - innerR) * 0.52;

      s.moveTo(-stemW, innerR);
      s.lineTo(-stemW * 1.15, forkY);
      s.bezierCurveTo(-outerSpread * 0.72, forkY + 0.03, -outerSpread * 0.96, outerR - 0.04, -outerSpread, outerR);
      s.lineTo(-innerSpread, outerR);
      s.bezierCurveTo(-innerSpread * 0.52, outerR - 0.03, -0.014 * widthScale, innerV, 0, innerV);
      s.bezierCurveTo(0.014 * widthScale, innerV, innerSpread * 0.52, outerR - 0.03, innerSpread, outerR);
      s.lineTo(outerSpread, outerR);
      s.bezierCurveTo(outerSpread * 0.96, outerR - 0.04, outerSpread * 0.72, forkY + 0.03, stemW * 1.15, forkY);
      s.lineTo(stemW, innerR);
      s.closePath();

      const g = new THREE.ExtrudeGeometry(s, {
        depth,
        curveSegments: 16,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 2,
      });
      centerExtrudeZ(g, depth);
      return smoothAutomotiveGeometry(g, Math.PI * 0.3);
    };

    const yDarkGeo = buildYSpokeGeo(hubRadius * 0.78, rimRadius - 0.008, 1.18, 0.022);
    const ySilverGeo = buildYSpokeGeo(hubRadius * 0.84, rimRadius - 0.006, 0.84, 0.014);

    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spokeGrp = new THREE.Group();
      spokeGrp.rotation.z = ang;

      const darkArm = new THREE.Mesh(yDarkGeo, darkMetalMat);
      darkArm.position.z = faceZ - side * 0.008;
      darkArm.castShadow = true;
      spokeGrp.add(darkArm);

      const silverArm = new THREE.Mesh(ySilverGeo, machinedSilverMat);
      silverArm.position.z = faceZ + side * 0.003;
      silverArm.castShadow = true;
      spokeGrp.add(silverArm);

      spinGroup.add(spokeGrp);
    }

    // 中心轮毂盖（哑黑中心 + 银色外环）
    const capRingGeo = new THREE.TorusGeometry(hubRadius * 0.62, 0.006, 8, 24);
    const capRing = new THREE.Mesh(capRingGeo, machinedSilverMat);
    capRing.position.z = hubZ + side * 0.026;
    spinGroup.add(capRing);

    const capCoreGeo = new THREE.CylinderGeometry(hubRadius * 0.56, hubRadius * 0.56, 0.02, 24);
    capCoreGeo.rotateX(Math.PI * 0.5);
    const capCore = new THREE.Mesh(capCoreGeo, materials.matteUnderbody);
    capCore.position.z = hubZ + side * 0.020;
    spinGroup.add(capCore);

    // -------- B. 静止制动层（钻孔金属刹车盘 + 深灰/银色六活塞卡钳，完全静止！） --------
    const fixedBrakeGroup = new THREE.Group();
    wheelRoot.add(fixedBrakeGroup);

    const brakeZ = side * (halfW - 0.088);
    const discRadius = rimRadius * 0.82;

    const discGeo = new THREE.CylinderGeometry(discRadius, discRadius, 0.022, 48);
    discGeo.rotateX(Math.PI * 0.5);
    const discMesh = new THREE.Mesh(discGeo, materials.brakeDisc);
    discMesh.position.z = brakeZ;
    fixedBrakeGroup.add(discMesh);

    const bellGeo = new THREE.CylinderGeometry(discRadius * 0.42, discRadius * 0.42, 0.028, 28);
    bellGeo.rotateX(Math.PI * 0.5);
    const bellMesh = new THREE.Mesh(bellGeo, matteCarbonMat);
    bellMesh.position.z = brakeZ;
    fixedBrakeGroup.add(bellMesh);

    const calInner = discRadius * 0.60;
    const calOuter = discRadius * 1.06;
    const calSpan = 0.88;
    const calCenterAng = isRear ? 0.35 : Math.PI - 0.35;

    const calShape = new THREE.Shape();
    calShape.absarc(0, 0, calOuter, calCenterAng - calSpan * 0.5, calCenterAng + calSpan * 0.5, false);
    calShape.absarc(0, 0, calInner, calCenterAng + calSpan * 0.5, calCenterAng - calSpan * 0.5, true);
    calShape.closePath();

    let calGeo = new THREE.ExtrudeGeometry(calShape, {
      depth: 0.056,
      curveSegments: 24,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
    });
    centerExtrudeZ(calGeo, 0.056);
    calGeo = smoothAutomotiveGeometry(calGeo);
    const caliperMesh = new THREE.Mesh(calGeo, materials.caliperPaint);
    caliperMesh.position.z = brakeZ + side * 0.006;
    fixedBrakeGroup.add(caliperMesh);

    carRoot.add(wheelRoot);
  };

  createEp9WheelAssembly({ x: EP9_AXLE.frontX, y: EP9_AXLE.frontY, z: EP9_AXLE.frontZ, radius: EP9_AXLE.frontR, width: 0.285, isRear: false });
  createEp9WheelAssembly({ x: EP9_AXLE.frontX, y: EP9_AXLE.frontY, z: -EP9_AXLE.frontZ, radius: EP9_AXLE.frontR, width: 0.285, isRear: false });
  createEp9WheelAssembly({ x: EP9_AXLE.rearX, y: EP9_AXLE.rearY, z: EP9_AXLE.rearZ, radius: EP9_AXLE.rearR, width: 0.335, isRear: true });
  createEp9WheelAssembly({ x: EP9_AXLE.rearX, y: EP9_AXLE.rearY, z: -EP9_AXLE.rearZ, radius: EP9_AXLE.rearR, width: 0.335, isRear: true });

  /* ================================================================
     7. 可切换动态双层等离子增压尾焰（复用展厅控制器契约）
     ================================================================ */
  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'Ep9PlasmaBoost';
  const flamePlumes = [];

  const createPlumeGeometry = (baseR, length) => {
    const segsX = 24;
    const segsR = 20;
    const geo = new THREE.CylinderGeometry(baseR * 0.08, baseR, length, segsR, segsX, true);
    geo.translate(0, length * 0.5, 0);
    geo.rotateZ(Math.PI * 0.5);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const t = THREE.MathUtils.clamp(-px / length, 0, 1);
      const envelope = Math.sin(Math.pow(t, 0.58) * Math.PI) * 1.12 + (1 - t) * 0.6;
      const curR = Math.hypot(py, pz) || 1e-5;
      const targetR = baseR * envelope * (1 - t * 0.72);
      const scale = targetR / curR;
      pos.setY(i, py * scale);
      pos.setZ(i, pz * scale);
      uv.setXY(i, t, uv.getY(i));
    }
    pos.needsUpdate = true;
    uv.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };

  const outerPlumeGeo = createPlumeGeometry(0.036, 0.64);
  const innerPlumeGeo = createPlumeGeometry(0.016, 0.40);
  const shockRingGeo = new THREE.RingGeometry(0.006, 0.020, 22);
  shockRingGeo.rotateY(-Math.PI * 0.5);

  exhaustNozzles.forEach((nozzlePos, idx) => {
    const unit = new THREE.Group();
    unit.position.copy(nozzlePos);

    const outerMesh = new THREE.Mesh(outerPlumeGeo, materials.flameOuter);
    outerMesh.frustumCulled = false;
    outerMesh.renderOrder = 10;
    unit.add(outerMesh);

    const innerMesh = new THREE.Mesh(innerPlumeGeo, materials.flameInner);
    innerMesh.frustumCulled = false;
    innerMesh.renderOrder = 11;
    unit.add(innerMesh);

    const shock1 = new THREE.Mesh(shockRingGeo, materials.flameShock);
    shock1.position.x = -0.09;
    shock1.renderOrder = 12;
    unit.add(shock1);

    const shock2 = new THREE.Mesh(shockRingGeo, materials.flameShock);
    shock2.position.x = -0.20;
    shock2.scale.setScalar(0.66);
    shock2.renderOrder = 12;
    unit.add(shock2);

    flamesGroup.add(unit);
    flamePlumes.push({
      unit,
      outerMesh,
      innerMesh,
      shock1,
      shock2,
      phase: idx * 1.55,
    });
  });

  const flameLight = new THREE.PointLight(0x4d79d6, 1.2, 2.4, 2.0);
  flameLight.position.set(-2.55, 0.36, 0);
  flamesGroup.add(flameLight);
  chassisGroup.add(flamesGroup);

  return {
    carRoot,
    chassisGroup,
    spoilerGroup,
    flamesGroup,
    flamePlumes,
    flameLight,
    wheelSpinGroups,
  };
}
