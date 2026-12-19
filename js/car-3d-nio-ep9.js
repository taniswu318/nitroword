/**
 * car-3d-nio-ep9.js — Three.js 程序化高精度 3D NIO EP9（蔚来 EP9）超跑模块（精雕重塑版）
 *
 * 严格还原参考图（NIO EP9）五大核心特征：
 *   1. 低扁锋利车头与硬朗翼子板折线：压低削平鼻锥，通过 steep smoothstep 折线谷将高耸轮拱与低沉机盖
 *      做出清晰落差与硬折线（Crease），配备两侧车身同色下护翼与碳纤维前铲竖向小端板（Endplates）。
 *   2. 丝滑圆弧轮拱与饱满贴地宽胎：轮胎放大 +7%（前 R=0.375 / 后 R=0.392），收紧轮拱间隙至 ~1.6cm，
 *      使用 curveSegments: 96 / bevelSegments: 12 / 平顶超高斯轮拱曲线 + 贴体轮眉饰环彻底消除阴影锯齿。
 *   3. 深邃全黑高反光水滴座舱：采用不透明/极低透光纯黑镜面烤漆玻璃（color: 0x05070a, metalness: 0.9,
 *      roughness: 0.05, clearcoat: 1.0），并将座舱整体压低后拉呈现修长水滴流线感（无内部空壳透出）。
 *   4. 立体内嵌车灯与真实凹陷风道：
 *      - 前灯为内嵌式熏黑灯腔 + 双透镜灯杯 + 锐利折角 L 型高亮度白光 LED 灯带。
 *      - 车身侧面物理内凹 carved trough（-0.068m）+ 内部哑光碳纤风道壁 + 立体悬空导流翼片。
 *   5. 标志性悬浮式四连杆可调大尾翼 + 五组双 Y 银黑两色切削花瓣轮毂 + 静止钻孔刹车盘与卡钳。
 */

import * as THREE from 'three';

const EP9_AXLE = {
  frontX: 1.38,
  frontY: 0.375,
  frontR: 0.375,
  frontZ: 0.895,
  rearX: -1.36,
  rearY: 0.392,
  rearR: 0.392,
  rearZ: 0.880,
};

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * 宽体平顶超高斯 Z 缩放曲线：确保前后轮拱正上方曲率接近零，彻底消除斜向三角形阴影折痕
 */
function getEp9ZScale(x) {
  const fBulge = Math.exp(-Math.pow((x - 1.38) / 0.62, 4)) * 0.078;
  const rBulge = Math.exp(-Math.pow((x + 1.36) / 0.66, 4)) * 0.088;
  const waistPinch = -Math.exp(-Math.pow((x - 0.02) / 0.72, 2)) * 0.068;
  const noseTaper = x > 1.62 ? -Math.pow((x - 1.62) / 0.82, 1.55) * 0.135 : 0;
  const tailTaper = x < -1.86 ? -Math.pow((-1.86 - x) / 0.56, 1.4) * 0.065 : 0;
  return 1.0 + fBulge + rBulge + waistPinch + noseTaper + tailTaper;
}

/**
 * 车身下中段真实物理内凹侧风道深度（0 .. 0.068m，安全避开前后轮拱切口 x ∈ [-0.88, +0.86]）
 */
function getSideDuctIndent(x, y) {
  if (x < -0.90 || x > 0.88 || y < 0.14 || y > 0.47) return 0;
  const xIn = smoothstep(0.88, 0.62, x) * smoothstep(-0.90, -0.68, x);
  // 门板下沿在 y ≈ 0.42..0.46 形成锐利水平挑檐折线，向下凹入并向后逐渐加深
  const yMask = smoothstep(0.14, 0.21, y) * smoothstep(0.47, 0.405, y);
  const rearDeepen = 0.62 + 0.38 * smoothstep(0.65, -0.72, x);
  return 0.068 * xIn * yMask * rearDeepen;
}

export function buildNioEp9Model(materials, helpers) {
  const {
    centerExtrudeZ,
    smoothAutomotiveGeometry,
    weldAndSmoothGeometry,
    mergeVertices,
    tessellateLongEdges,
    sculptBodyPlanform,
  } = helpers;

  const carRoot = new THREE.Group();
  carRoot.name = 'NioEp9Hypercar';

  const chassisGroup = new THREE.Group();
  carRoot.add(chassisGroup);

  // NIO EP9 专属材质（外挂件统一开启 polygonOffset 彻底杜绝深度冲突拉丝/闪烁）
  const matteCarbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e222b,
    map: materials.carbon.map || null,
    roughness: 0.46,
    metalness: 0.22,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const glossBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e14,
    metalness: 0.45,
    roughness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const ep9RecessMat = materials.matteUnderbody.clone();
  ep9RecessMat.polygonOffset = true;
  ep9RecessMat.polygonOffsetFactor = -1;
  ep9RecessMat.polygonOffsetUnits = -1;

  // 深邃纯黑高反光汽车烤漆玻璃罩（dielectric 低金属度防止前挡风反射成浅灰，保持深黑镜面高光）
  const ep9GlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x020306,
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.95,
    transparent: false,
    opacity: 0.96,
    envMapIntensity: 1.05,
  });

  const ep9LedWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 4.5,
    roughness: 0.06,
    metalness: 0.1,
  });

  const darkMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1f2a,
    metalness: 0.8,
    roughness: 0.32,
    clearcoat: 0.35,
    envMapIntensity: 1.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const machinedSilverMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef3f9,
    metalness: 0.94,
    roughness: 0.12,
    clearcoat: 0.78,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.85,
  });

  const strutMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d9e6,
    metalness: 0.95,
    roughness: 0.16,
    clearcoat: 0.45,
    envMapIntensity: 1.65,
  });

  /* ================================================================
     1. 一体化 LMP 勒芒原型宽体主车身（锋利压平鼻锥 + 硬折线机盖凹槽 + 物理内凹风道）
     ================================================================ */
  const sillY = 0.136;    // bevelSize=0.018 外扩后底边离地 0.118m
  const fArchR = 0.409;   // bevelSize=0.018 内缩后净空半径 0.391 > 前胎 0.375 (1.6cm 饱满贴地间隙)
  const rArchR = 0.427;   // bevelSize=0.018 内缩后净空半径 0.409 > 后胎 0.392 (1.7cm 饱满贴地间隙)

  const fDy = sillY - EP9_AXLE.frontY;
  const fDx = Math.sqrt(fArchR * fArchR - fDy * fDy);
  const fAlpha = Math.asin((EP9_AXLE.frontY - sillY) / fArchR);

  const rDy = sillY - EP9_AXLE.rearY;
  const rDx = Math.sqrt(rArchR * rArchR - rDy * rDy);
  const rAlpha = Math.asin((EP9_AXLE.rearY - sillY) / rArchR);

  const mainBodyShape = new THREE.Shape();
  mainBodyShape.moveTo(EP9_AXLE.frontX + fDx, sillY);
  // 压低且削平的锋利前唇鼻锥（消除圆鼓包玩具感）
  mainBodyShape.bezierCurveTo(2.02, 0.132, 2.24, 0.148, 2.34, 0.235);
  mainBodyShape.bezierCurveTo(2.38, 0.295, 2.32, 0.388, 2.16, 0.482);
  // 前翼子板锋利斜升至轮拱峰（峰值 y=0.848，留足实体壁厚于切口顶 0.784）
  mainBodyShape.bezierCurveTo(1.94, 0.618, 1.66, 0.848, 1.40, 0.848);
  // 轮拱后方流畅跌落至极低车门腰线
  mainBodyShape.bezierCurveTo(1.08, 0.844, 0.88, 0.728, 0.60, 0.695);
  mainBodyShape.bezierCurveTo(0.20, 0.668, -0.26, 0.708, -0.68, 0.798);
  // 宽体肌肉后轮拱（峰值 y=0.908，留足壁厚于切口顶 0.819）与平滑低伏车尾
  mainBodyShape.bezierCurveTo(-1.00, 0.888, -1.32, 0.910, -1.70, 0.876);
  mainBodyShape.bezierCurveTo(-1.96, 0.854, -2.16, 0.852, -2.28, 0.836);
  // 车尾内收尾槽
  mainBodyShape.lineTo(-2.29, 0.738);
  mainBodyShape.bezierCurveTo(-2.20, 0.658, -2.18, 0.540, -2.23, 0.435);
  mainBodyShape.bezierCurveTo(-2.22, 0.292, -2.04, 0.180, EP9_AXLE.rearX - rDx, sillY);
  // 圆弧后轮拱切口
  mainBodyShape.absarc(EP9_AXLE.rearX, EP9_AXLE.rearY, rArchR, Math.PI + rAlpha, -rAlpha, true);
  // 侧裙底沿均匀细分 28 段（与上方车门轮廓间距均衡，消除狭长斜向扇形三角面）
  const sillStartX = EP9_AXLE.rearX + rDx;
  const sillEndX = EP9_AXLE.frontX - fDx;
  const sillSegs = 28;
  for (let s = 1; s <= sillSegs; s++) {
    mainBodyShape.lineTo(sillStartX + ((sillEndX - sillStartX) * s) / sillSegs, sillY);
  }
  // 圆弧前轮拱切口
  mainBodyShape.absarc(EP9_AXLE.frontX, EP9_AXLE.frontY, fArchR, Math.PI + fAlpha, -fAlpha, true);

  const mainDepth = 1.84;
  const mainBevelThick = 0.072;
  const bodyBaseHalfZ = mainDepth * 0.5 + mainBevelThick; // 0.992m

  let mainBodyGeo = new THREE.ExtrudeGeometry(mainBodyShape, {
    depth: mainDepth,
    steps: 20,
    curveSegments: 36,
    bevelEnabled: true,
    bevelThickness: mainBevelThick,
    bevelSize: 0.018,
    bevelSegments: 10,
  });
  centerExtrudeZ(mainBodyGeo, mainDepth);
  mainBodyGeo = tessellateLongEdges(mainBodyGeo, 0.075, 4);

  // 施加宽体平顶超高斯收腰与锋利机盖凹槽（保持蓝色侧面 C∞ 平滑，不再在非结构三角网上硬切 46° Y 悬崖）
  const posAttr = mainBodyGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);

    const nextZ = z * getEp9ZScale(x);

    let nextY = y;
    const absZ = Math.abs(nextZ);

    // 前机盖硬折线深凹槽：在 |z| ∈ [0.40, 0.62] 处以利落但不生硬的 smoothstep 制造翼子板落差
    if (y > 0.34 && x > 0.64) {
      const valleyMask = 1.0 - smoothstep(0.40, 0.62, absZ);
      const longRise = smoothstep(0.64, 1.04, x);
      const frontDrop = 1.0 - 0.28 * smoothstep(2.02, 2.38, x);
      const topMask = smoothstep(0.36, 0.52, y);
      nextY -= 0.220 * valleyMask * longRise * frontDrop * topMask;

      // 沿 |z| ≈ 0.52 的锋利折线凹沟（避开最前鼻转角以消除竖向折痕）
      const creaseGroove = Math.exp(-Math.pow((absZ - 0.525) / 0.044, 2));
      nextY -= 0.022 * creaseGroove * longRise * (1.0 - smoothstep(1.85, 2.26, x)) * topMask;

      // 轻微削平前鼻外侧翼子板前缘（消除臃肿圆球感，过渡至内嵌灯腔）
      if (x > 1.62 && y > 0.30) {
        const noseFlatten = smoothstep(1.62, 2.32, x) * smoothstep(0.30, 0.64, y);
        const outerBias = smoothstep(0.46, 0.88, absZ);
        nextY -= 0.052 * noseFlatten * outerBias;
      }
    }

    // 后引擎盖中央微下沉导流槽（衬托两侧硬朗后肩峰线）
    if (absZ < 0.56 && y > 0.58 && x < -1.08) {
      const rearValley = 1.0 - smoothstep(0.36, 0.54, absZ);
      const longMask = smoothstep(-1.08, -1.64, x);
      const topMask = smoothstep(0.58, 0.78, y);
      nextY -= 0.062 * rearValley * longMask * topMask;
    }

    // 防止极端凹槽与底部护板穿插
    if (y > 0.24 && nextY < 0.20) nextY = 0.20;

    posAttr.setXYZ(i, x, nextY, nextZ);
  }
  posAttr.needsUpdate = true;

  // 纯焊接面积加权平滑法线（creaseAngle = null，彻底消除 toCreasedNormals 孤立折叠窄面产生的 1px 亮白拉丝）
  mainBodyGeo = weldAndSmoothGeometry(mainBodyGeo, null, true);

  // Class-A 位置门控解析曲面法线：按顶点到理论侧盖面的距离判定（无条件捕获所有侧盖顶点，含法线翻折窄面！）
  {
    const p = mainBodyGeo.attributes.position;
    const n = mainBodyGeo.attributes.normal;
    const eps = 0.015;
    const halfWidthAt = (px) => bodyBaseHalfZ * getEp9ZScale(px);
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      const pz = p.getZ(i);
      const expectedZ = halfWidthAt(px);
      const distFromCap = expectedZ - Math.abs(pz);
      if (distFromCap < 0.008) {
        const signZ = pz >= 0 ? 1 : -1;
        const dWdx = (halfWidthAt(px + eps) - halfWidthAt(px - eps)) / (2 * eps);
        let ax = -dWdx;
        let az = signZ;
        const aLen = Math.hypot(ax, az) || 1;
        ax /= aLen; az /= aLen;
        // 平面侧盖 100% 强制解析法线，0.002..0.008m 区间内平滑融合至倒角法线
        const blend = 1.0 - smoothstep(0.002, 0.008, Math.max(0, distFromCap));
        const nx = n.getX(i);
        const ny = n.getY(i);
        const nz = n.getZ(i);
        let bx = nx + (ax - nx) * blend;
        let by = ny * (1.0 - blend);
        let bz = nz + (az - nz) * blend;
        const bLen = Math.hypot(bx, by, bz) || 1;
        n.setXYZ(i, bx / bLen, by / bLen, bz / bLen);
      }
    }
    n.needsUpdate = true;
  }

  const mainBodyMesh = new THREE.Mesh(mainBodyGeo, materials.bodyPaint);
  mainBodyMesh.castShadow = true;
  mainBodyMesh.receiveShadow = false; // 避免清漆侧面在掠射光下出现自阴影条纹
  mainBodyMesh.updateMatrixWorld(true);
  chassisGroup.add(mainBodyMesh);

  // 射线采样器：精确定位车身三维表面高度
  const surfaceRaycaster = new THREE.Raycaster();
  const downDir = new THREE.Vector3(0, -1, 0);
  const rayOrigin = new THREE.Vector3();
  const sampleBodyTopY = (x, z, fallbackY = 0.60) => {
    rayOrigin.set(x, 2.4, z);
    surfaceRaycaster.set(rayOrigin, downDir);
    const hits = surfaceRaycaster.intersectObject(mainBodyMesh, false);
    return hits.length > 0 ? hits[0].point.y : fallbackY;
  };

  // 曲面贴合侧件变形工具（支持可选随侧风道凹槽同步内移）
  const conformSideAccessoryZ = (geo, side, baseOffset, halfThick, followIndent = false) => {
    const subGeo = tessellateLongEdges(geo, 0.11, 2);
    const pos = subGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const localZ = pos.getZ(i);
      const indent = followIndent ? getSideDuctIndent(x, y) : 0;
      const bodyOuterZ = bodyBaseHalfZ * getEp9ZScale(x) - indent;
      const normT = (localZ + halfThick) / (2 * halfThick);
      if (side > 0) {
        const zIn = bodyOuterZ - 0.024;
        const zOut = bodyOuterZ + baseOffset;
        pos.setZ(i, zIn + normT * (zOut - zIn));
      } else {
        const zOut = -(bodyOuterZ + baseOffset);
        const zIn = -(bodyOuterZ - 0.024);
        pos.setZ(i, zOut + normT * (zIn - zOut));
      }
    }
    pos.needsUpdate = true;
    return weldAndSmoothGeometry(subGeo, Math.PI * 0.28, false);
  };

  // 四轮高精度圆形轮眉外环饰条（消除轮拱边缘锯齿并增强低趴肌肉轮眉立体感）
  const buildArchLipAndLiner = (cx, cy, archR, zCenter, linerR, isFront) => {
    for (const side of [-1, 1]) {
      // 深黑防穿帮轮腔内衬
      const linerGeo = new THREE.CylinderGeometry(linerR, linerR, 0.38, 48, 1, false, -0.25, Math.PI + 0.5);
      linerGeo.rotateX(Math.PI * 0.5);
      const liner = new THREE.Mesh(linerGeo, materials.matteUnderbody);
      liner.position.set(cx, cy - 0.006, side * zCenter);
      chassisGroup.add(liner);

      // 车身同色平滑圆弧轮眉唇边
      const startAng = Math.asin((sillY - cy) / archR) - 0.02;
      const arcSpan = Math.PI - 2 * startAng;
      const lipGeo = new THREE.TorusGeometry(archR - 0.015, 0.022, 16, 64, arcSpan);
      lipGeo.rotateZ(startAng);
      const lipMesh = new THREE.Mesh(lipGeo, materials.bodyPaint);
      const zLip = side * (bodyBaseHalfZ * getEp9ZScale(cx) - (isFront ? 0.008 : 0.006));
      lipMesh.position.set(cx, cy, zLip);
      lipMesh.castShadow = true;
      lipMesh.receiveShadow = true;
      chassisGroup.add(lipMesh);
    }
  };
  buildArchLipAndLiner(EP9_AXLE.frontX, EP9_AXLE.frontY, fArchR, 0.745, 0.388, true);
  buildArchLipAndLiner(EP9_AXLE.rearX, EP9_AXLE.rearY, rArchR, 0.740, 0.406, false);

  // 前鼻翼小号银色 NIO 徽标（贴合压低后的中央低鼻面）
  const badgeY = sampleBodyTopY(2.02, 0, 0.34);
  const badgeGroup = new THREE.Group();
  badgeGroup.position.set(2.02, badgeY + 0.007, 0);
  badgeGroup.rotation.z = -0.38;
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
     2. 深邃全黑高反光修长水滴座舱（去灰蒙感、后拉流线、无面包车陡坡感）
     ================================================================ */
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(1.26, 0.535);
  // 修长低趴前风挡倾角（比旧版更前伸、更低平流畅）
  canopyShape.bezierCurveTo(0.84, 0.790, 0.32, 1.028, -0.14, 1.078);
  // 舒展后溜水滴背线直达长尾尖端
  canopyShape.bezierCurveTo(-0.58, 1.088, -1.08, 0.995, -1.54, 0.855);
  canopyShape.lineTo(-1.32, 0.715);
  canopyShape.bezierCurveTo(-0.62, 0.665, 0.30, 0.555, 1.26, 0.535);
  canopyShape.closePath();

  const canopyDepth = 1.20;
  let canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: canopyDepth,
    steps: 24,
    curveSegments: 64,
    bevelEnabled: true,
    bevelThickness: 0.115,
    bevelSize: 0.026,
    bevelSegments: 8,
  });
  centerExtrudeZ(canopyGeo, canopyDepth);
  // 曲面变形前先均匀细分侧窗三角面，消除后尖端拉伸折痕
  canopyGeo = tessellateLongEdges(canopyGeo, 0.09, 3);

  sculptBodyPlanform(canopyGeo, (x, y) => {
    const roofT = THREE.MathUtils.clamp((y - 0.60) / 0.48, 0, 1);
    const tumblehome = 1.0 - roofT * roofT * 0.30;
    const rearTaper = x < -0.22 ? 1.0 - Math.pow((-0.22 - x) / 1.38, 1.26) * 0.36 : 1.0;
    const frontTaper = x > 0.38 ? 1.0 - Math.pow((x - 0.38) / 0.96, 1.28) * 0.22 : 1.0;
    return tumblehome * rearTaper * frontTaper;
  });
  canopyGeo = weldAndSmoothGeometry(canopyGeo, null, true);

  const canopyMesh = new THREE.Mesh(canopyGeo, ep9GlassMat);
  canopyMesh.castShadow = true;
  chassisGroup.add(canopyMesh);

  // 凹槽前风挡黑色 U 型导流基盘（精准嵌入下沉机盖谷底，衔接纯黑挡风玻璃）
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(0.84, -0.51);
  cowlShape.bezierCurveTo(1.22, -0.45, 1.44, -0.24, 1.46, 0);
  cowlShape.bezierCurveTo(1.44, 0.24, 1.22, 0.45, 0.84, 0.51);
  cowlShape.bezierCurveTo(0.96, 0.24, 0.96, -0.24, 0.84, -0.51);
  cowlShape.closePath();
  let cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.036,
    curveSegments: 32,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  cowlGeo.rotateX(Math.PI * 0.5);
  cowlGeo = smoothAutomotiveGeometry(cowlGeo);
  const cowlMesh = new THREE.Mesh(cowlGeo, glossBlackMat);
  cowlMesh.position.y = 0.565;
  cowlMesh.rotation.z = -0.20;
  chassisGroup.add(cowlMesh);

  // 车身同色车顶中脊盖板（与低矮修长座舱曲线严丝合缝匹配，无 Z-fighting）
  const roofCapShape = new THREE.Shape();
  roofCapShape.moveTo(0.10, 1.076);
  roofCapShape.bezierCurveTo(-0.34, 1.114, -0.88, 1.028, -1.52, 0.864);
  roofCapShape.lineTo(-1.46, 0.816);
  roofCapShape.bezierCurveTo(-0.86, 0.972, -0.34, 1.062, 0.08, 1.042);
  roofCapShape.closePath();
  let roofCapGeo = new THREE.ExtrudeGeometry(roofCapShape, {
    depth: 0.60,
    steps: 14,
    curveSegments: 44,
    bevelEnabled: true,
    bevelThickness: 0.068,
    bevelSize: 0.016,
    bevelSegments: 6,
  });
  centerExtrudeZ(roofCapGeo, 0.60);
  sculptBodyPlanform(roofCapGeo, (x) => {
    const rear = x < -0.30 ? 1.0 - Math.pow((-0.30 - x) / 1.32, 1.25) * 0.36 : 1.0;
    const front = x > -0.02 ? 1.0 - Math.pow((x + 0.02) / 0.22, 1.5) * 0.20 : 1.0;
    return rear * front;
  });
  roofCapGeo = weldAndSmoothGeometry(roofCapGeo, null, true);
  const roofCapMesh = new THREE.Mesh(roofCapGeo, materials.bodyPaint);
  roofCapMesh.castShadow = true;
  chassisGroup.add(roofCapMesh);

  // 车顶后部黑色传感器底座 + 细长垂直测速天线（贴合新低矮车顶高度）
  const antPod = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.034, 0.040, 16), matteCarbonMat);
  antPod.position.set(-0.56, 1.080, 0);
  antPod.scale.set(1.9, 1, 0.85);
  chassisGroup.add(antPod);

  const antPodFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.044), matteCarbonMat);
  antPodFront.position.set(-0.32, 1.100, 0);
  antPodFront.rotation.z = -0.05;
  chassisGroup.add(antPodFront);

  const antennaMast = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0050, 0.23, 12), strutMetalMat);
  antennaMast.position.set(-0.56, 1.205, 0);
  chassisGroup.add(antennaMast);

  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 10, 10), machinedSilverMat);
  antennaTip.position.set(-0.56, 1.320, 0);
  chassisGroup.add(antennaTip);

  /* ================================================================
     3. 结构化参数化四边网格（Zero-Earcut）立体侧风道 + 后肩三角进气口 + 前铲端板
     ================================================================ */
  const buildConformedRibbonPanel = ({
    xStart,
    xEnd,
    segsX = 36,
    segsY = 6,
    yBotFn,
    yTopFn,
    side,
    zInOffset = -0.018,
    zOutOffset = 0.012,
    taperEnds = false,
  }) => {
    const x0 = Math.min(xStart, xEnd);
    const x1 = Math.max(xStart, xEnd);
    const eps = 0.015;
    const wAt = (px) => bodyBaseHalfZ * getEp9ZScale(px);
    const outNormX = (px) => {
      const dWdx = (wAt(px + eps) - wAt(px - eps)) / (2 * eps);
      const len = Math.hypot(-dWdx, side) || 1;
      return [-dWdx / len, side / len];
    };

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const addV = (x, y, z, nx, ny, nz, u, v) => {
      const idx = positions.length / 3;
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      return idx;
    };
    const pushQuad = (a, b, c, d, flip = false) => {
      if (flip) indices.push(a, c, b, a, d, c);
      else indices.push(a, b, c, a, c, d);
    };
    const zOutAt = (x, t) => {
      const endScale = taperEnds ? (0.35 + 0.65 * Math.sin(t * Math.PI)) : 1.0;
      return side * (wAt(x) + zOutOffset * endScale);
    };
    const zInAt = (x) => side * (wAt(x) + zInOffset);

    // 1. 外侧结构化四边网格面（解析法线，零斜向 Earcut 三角面、零斑驳）
    const grid = [];
    for (let ix = 0; ix <= segsX; ix++) {
      const tx = ix / segsX;
      const x = x0 + (x1 - x0) * tx;
      const yb = yBotFn(tx, x);
      const yt = Math.max(yb + 0.004, yTopFn(tx, x));
      const zo = zOutAt(x, tx);
      const [onx, onz] = outNormX(x);
      const col = [];
      for (let iy = 0; iy <= segsY; iy++) {
        const ty = iy / segsY;
        const y = yb + (yt - yb) * ty;
        col.push(addV(x, y, zo, onx, 0, onz, x * 1.4, y * 1.4));
      }
      grid.push(col);
    }
    const flipOuter = side < 0;
    for (let ix = 0; ix < segsX; ix++) {
      for (let iy = 0; iy < segsY; iy++) {
        pushQuad(grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1], flipOuter);
      }
    }

    // 2. 顶部与底部封边面（法线朝 ±Y）
    let topInPrev = null, topOutPrev = null, botInPrev = null, botOutPrev = null;
    for (let ix = 0; ix <= segsX; ix++) {
      const tx = ix / segsX;
      const x = x0 + (x1 - x0) * tx;
      const yb = yBotFn(tx, x);
      const yt = Math.max(yb + 0.004, yTopFn(tx, x));
      const zi = zInAt(x);
      const zo = zOutAt(x, tx);
      const ti = addV(x, yt, zi, 0, 1, 0, x * 1.4, 0);
      const to = addV(x, yt, zo, 0, 1, 0, x * 1.4, 0.2);
      const bi = addV(x, yb, zi, 0, -1, 0, x * 1.4, 0);
      const bo = addV(x, yb, zo, 0, -1, 0, x * 1.4, 0.2);
      if (ix > 0) {
        pushQuad(topOutPrev, to, ti, topInPrev, side < 0);
        pushQuad(botInPrev, bi, bo, botOutPrev, side < 0);
      }
      topInPrev = ti; topOutPrev = to; botInPrev = bi; botOutPrev = bo;
    }

    // 3. 前后端面封口（法线朝 ±X）
    const addEndCap = (tx, x, nx) => {
      const yb = yBotFn(tx, x);
      const yt = Math.max(yb + 0.004, yTopFn(tx, x));
      const zi = zInAt(x);
      const zo = zOutAt(x, tx);
      const a = addV(x, yb, zi, nx, 0, 0, 0, 0);
      const b = addV(x, yb, zo, nx, 0, 0, 0.2, 0);
      const c = addV(x, yt, zo, nx, 0, 0, 0.2, 0.2);
      const d = addV(x, yt, zi, nx, 0, 0, 0, 0.2);
      pushQuad(a, b, c, d, (nx > 0) === (side > 0));
    };
    addEndCap(0, x0, -1);
    addEndCap(1, x1, 1);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  for (const side of [-1, 1]) {
    // 3A. 侧风道哑光碳纤下凹层（参数化结构四边网格，零斜向折痕）
    const ductLinerGeo = buildConformedRibbonPanel({
      xStart: -0.84,
      xEnd: 0.80,
      segsX: 40,
      segsY: 6,
      yBotFn: (t, x) => {
        // 前段保持在 y≈0.28，后段顺滑弧线跌落至 y≈0.145（形成后轮前方宽体碳纤进气兜）
        const rearDrop = smoothstep(-0.34, -0.58, x);
        const frontRise = smoothstep(-0.34, 0.80, x) * 0.02;
        return 0.275 + frontRise - rearDrop * 0.132;
      },
      yTopFn: (t, x) => 0.422 - ((x + 0.84) / 1.64) * 0.036,
      side,
      zInOffset: -0.020,
      zOutOffset: 0.008,
    });
    chassisGroup.add(new THREE.Mesh(ductLinerGeo, matteCarbonMat));

    // 3A2. 车身同色立体上沿挑檐折翼（结构四边网格，零斑驳）
    const overhangGeo = buildConformedRibbonPanel({
      xStart: -0.82,
      xEnd: 0.84,
      segsX: 40,
      segsY: 3,
      yBotFn: (t, x) => 0.456 - ((x + 0.82) / 1.66) * 0.050,
      yTopFn: (t, x) => 0.486 - ((x + 0.82) / 1.66) * 0.050,
      side,
      zInOffset: -0.016,
      zOutOffset: 0.026,
      taperEnds: true,
    });
    const overhangMesh = new THREE.Mesh(overhangGeo, materials.bodyPaint);
    overhangMesh.castShadow = true;
    chassisGroup.add(overhangMesh);

    // 3B. 风道内立体悬空斜向亮黑导流翼片（结构四边网格）
    const vaneGeo = buildConformedRibbonPanel({
      xStart: -0.62,
      xEnd: 0.82,
      segsX: 32,
      segsY: 2,
      yBotFn: (t, x) => 0.390 - ((x + 0.62) / 1.44) * 0.042,
      yTopFn: (t, x) => 0.418 - ((x + 0.62) / 1.44) * 0.042,
      side,
      zInOffset: -0.010,
      zOutOffset: 0.030,
      taperEnds: true,
    });
    const vaneMesh = new THREE.Mesh(vaneGeo, glossBlackMat);
    vaneMesh.castShadow = true;
    chassisGroup.add(vaneMesh);

    // 3D. 车门后肩部立体三角进气口（深黑内腔 + 内部碳纤分流翼片）
    const triOuterShape = new THREE.Shape();
    triOuterShape.moveTo(-0.68, 0.848);
    triOuterShape.lineTo(-1.06, 0.878);
    triOuterShape.lineTo(-0.88, 0.720);
    triOuterShape.closePath();
    let triGeo = new THREE.ExtrudeGeometry(triOuterShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.006,
      bevelSegments: 3,
    });
    centerExtrudeZ(triGeo, 0.044);
    triGeo = conformSideAccessoryZ(triGeo, side, 0.010, 0.029);
    chassisGroup.add(new THREE.Mesh(triGeo, ep9RecessMat));

    // 三角进气口内部小导流横刃
    const triVaneShape = new THREE.Shape();
    triVaneShape.moveTo(-0.74, 0.818);
    triVaneShape.lineTo(-1.00, 0.838);
    triVaneShape.lineTo(-0.98, 0.815);
    triVaneShape.lineTo(-0.78, 0.795);
    triVaneShape.closePath();
    let triVaneGeo = new THREE.ExtrudeGeometry(triVaneShape, { depth: 0.032, bevelEnabled: false });
    centerExtrudeZ(triVaneGeo, 0.032);
    triVaneGeo = conformSideAccessoryZ(triVaneGeo, side, 0.022, 0.016);
    chassisGroup.add(new THREE.Mesh(triVaneGeo, darkMetalMat));

    // 3E. 前翼子板顶部内侧黑色泄压导流孔（沿机盖曲面斜度贴合嵌入）
    const vPts = [
      [1.46, side * 0.56],
      [1.14, side * 0.61],
    ].map(([vx, vz]) => new THREE.Vector3(vx, sampleBodyTopY(vx, vz, 0.72), vz));
    const vCenter = new THREE.Vector3().add(vPts[0]).add(vPts[1]).multiplyScalar(0.5);
    const vPitch = Math.atan2(vPts[0].y - vPts[1].y, vPts[0].x - vPts[1].x);
    const fVent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.014, 0.12), ep9RecessMat);
    fVent.position.set(vCenter.x, vCenter.y - 0.008, vCenter.z);
    fVent.rotation.z = vPitch;
    fVent.rotation.x = side * 0.22;
    fVent.rotation.y = side * -0.14;
    chassisGroup.add(fVent);

    // 3F. 哑光碳纤维全段立体侧裙（结构化四边网格，前后平滑斜切收口，零折痕）
    const skirtGeo = buildConformedRibbonPanel({
      xStart: -0.92,
      xEnd: 0.94,
      segsX: 36,
      segsY: 2,
      yBotFn: () => 0.090,
      yTopFn: (t) => 0.148 - (t < 0.04 ? (0.04 - t) * 1.1 : t > 0.96 ? (t - 0.96) * 1.1 : 0),
      side,
      zInOffset: -0.022,
      zOutOffset: 0.018,
    });
    const skirt = new THREE.Mesh(skirtGeo, matteCarbonMat);
    skirt.castShadow = true;
    chassisGroup.add(skirt);

    const lipGeo = buildConformedRibbonPanel({
      xStart: -0.90,
      xEnd: 0.93,
      segsX: 36,
      segsY: 1,
      yBotFn: () => 0.082,
      yTopFn: () => 0.104,
      side,
      zInOffset: -0.018,
      zOutOffset: 0.038,
      taperEnds: true,
    });
    chassisGroup.add(new THREE.Mesh(lipGeo, matteCarbonMat));

    // 3G. 车头两侧车身同色下包围护翼（Cheek Wings，夹住前下进气通道形成参考图凶悍开口）
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(1.88, 0.10);
    cheekShape.lineTo(2.30, 0.11);
    cheekShape.bezierCurveTo(2.26, 0.22, 2.18, 0.30, 2.02, 0.34);
    cheekShape.lineTo(1.84, 0.26);
    cheekShape.closePath();
    let cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.24,
      curveSegments: 20,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.010,
      bevelSegments: 4,
    });
    centerExtrudeZ(cheekGeo, 0.24);
    cheekGeo = weldAndSmoothGeometry(cheekGeo, Math.PI * 0.28, true);
    const cheek = new THREE.Mesh(cheekGeo, materials.bodyPaint);
    cheek.position.z = side * 0.77;
    cheek.castShadow = true;
    chassisGroup.add(cheek);
  }

  // 极低宽体弧形碳纤维前铲 (Front Splitter)
  const splitterShape = new THREE.Shape();
  splitterShape.moveTo(1.74, -0.96);
  splitterShape.lineTo(2.26, -0.90);
  splitterShape.bezierCurveTo(2.51, -0.54, 2.51, 0.54, 2.26, 0.90);
  splitterShape.lineTo(1.74, 0.96);
  splitterShape.closePath();

  let splitterGeo = new THREE.ExtrudeGeometry(splitterShape, {
    depth: 0.024,
    curveSegments: 44,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  splitterGeo.rotateX(Math.PI * 0.5);
  splitterGeo = weldAndSmoothGeometry(splitterGeo, Math.PI * 0.25, false);
  const splitterMesh = new THREE.Mesh(splitterGeo, matteCarbonMat);
  splitterMesh.position.y = 0.086;
  splitterMesh.castShadow = true;
  chassisGroup.add(splitterMesh);

  // 前鼻下方深黑贯穿进气通道与 4 片碳纤立式导流隔板
  const frontMouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 1.18), materials.matteUnderbody);
  frontMouth.position.set(2.12, 0.178, 0);
  chassisGroup.add(frontMouth);
  for (const vz of [-0.42, -0.14, 0.14, 0.42]) {
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.018), matteCarbonMat);
    vane.position.set(2.22, 0.158, vz);
    vane.rotation.z = -0.28;
    chassisGroup.add(vane);
  }

  // 贴合前翼子板下沿的碳纤维竖向前铲端板 (Splitter Endplates)
  for (const side of [-1, 1]) {
    const endplateShape = new THREE.Shape();
    endplateShape.moveTo(1.78, 0.082);
    endplateShape.lineTo(2.23, 0.082);
    endplateShape.bezierCurveTo(2.20, 0.135, 2.08, 0.178, 1.84, 0.186);
    endplateShape.lineTo(1.78, 0.150);
    endplateShape.closePath();
    let endplateGeo = new THREE.ExtrudeGeometry(endplateShape, {
      depth: 0.018,
      curveSegments: 20,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    centerExtrudeZ(endplateGeo, 0.018);
    endplateGeo = weldAndSmoothGeometry(endplateGeo, Math.PI * 0.3, false);
    const endplate = new THREE.Mesh(endplateGeo, matteCarbonMat);
    endplate.position.z = side * 0.955;
    endplate.castShadow = true;
    chassisGroup.add(endplate);
  }

  // 平整底盘护板
  const undertray = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.05, 1.70), materials.matteUnderbody);
  undertray.position.set(0.02, 0.120, 0);
  chassisGroup.add(undertray);

  // 尾部碳纤维文丘里五鳍扩散器
  const diffuserGroup = new THREE.Group();
  const diffShellShape = new THREE.Shape();
  diffShellShape.moveTo(-1.76, 0.108);
  diffShellShape.lineTo(-2.28, 0.235);
  diffShellShape.lineTo(-2.30, 0.44);
  diffShellShape.lineTo(-1.80, 0.40);
  diffShellShape.closePath();
  let diffShellGeo = new THREE.ExtrudeGeometry(diffShellShape, {
    depth: 1.68,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  centerExtrudeZ(diffShellGeo, 1.68);
  diffShellGeo = weldAndSmoothGeometry(diffShellGeo, Math.PI * 0.25, false);
  const diffShell = new THREE.Mesh(diffShellGeo, matteCarbonMat);
  diffShell.castShadow = true;
  diffuserGroup.add(diffShell);

  for (const sz of [-0.66, -0.32, 0.0, 0.32, 0.66]) {
    const finShape = new THREE.Shape();
    finShape.moveTo(-1.80, 0.102);
    finShape.lineTo(-2.30, 0.160);
    finShape.lineTo(-2.33, 0.36);
    finShape.lineTo(-1.88, 0.30);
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
  rainLight.position.set(-2.31, 0.252, 0);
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
    portRing.position.set(-2.295, 0.352, ez);
    chassisGroup.add(portRing);

    const glowCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.036, 20),
      materials.exhaustGlow
    );
    glowCore.rotation.y = -Math.PI * 0.5;
    glowCore.position.set(-2.30, 0.352, ez);
    chassisGroup.add(glowCore);

    exhaustNozzles.push(new THREE.Vector3(-2.32, 0.352, ez));
  }

  /* ================================================================
     4. 内嵌式熏黑 3D 灯腔 + 锐利折角 L 型白光 LED 日行灯带 & 纤细尾灯
     ================================================================ */
  for (const side of [-1, 1]) {
    const hlGroup = new THREE.Group();
    const anchorX = 2.15;
    const anchorZ = side * 0.72;
    const anchorY = sampleBodyTopY(anchorX, anchorZ, 0.38);

    hlGroup.position.set(anchorX, anchorY - 0.020, anchorZ);
    // 顺应前鼻俯仰角与外侧后掠角贴合嵌进前翼子板转角
    hlGroup.rotation.order = 'YXZ';
    hlGroup.rotation.y = side * 0.36;
    hlGroup.rotation.z = -0.34;
    hlGroup.rotation.x = side * 0.14;

    // 4A. 熏黑内凹灯腔外壳（深嵌入车身表面，形成立体黑洞腔体感）
    const housingGeo = new THREE.BoxGeometry(0.32, 0.068, 0.13);
    const housing = new THREE.Mesh(housingGeo, ep9RecessMat);
    housing.position.set(0.0, -0.014, 0.0);
    hlGroup.add(housing);

    // 4B. 内部暗铬反光碗与双颗矩阵透镜灯珠
    for (const px of [-0.06, 0.05]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.038, 16), darkMetalMat);
      barrel.rotation.z = Math.PI * 0.5;
      barrel.position.set(px, 0.008, side * -0.010);
      hlGroup.add(barrel);

      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 12), ep9LedWhiteMat);
      lens.position.set(px + 0.014, 0.009, side * -0.010);
      hlGroup.add(lens);
    }

    // 4C. 锐利折角 L 型高亮度白光 LED 日行灯带（严格沿参考图下沿平直+外角上扬勾角）
    const lShape = new THREE.Shape();
    lShape.moveTo(0.155, -0.008);
    lShape.lineTo(-0.105, -0.012);
    lShape.lineTo(-0.165, 0.036);
    lShape.lineTo(-0.142, 0.044);
    lShape.lineTo(-0.095, 0.004);
    lShape.lineTo(0.155, 0.008);
    lShape.closePath();

    const lGeo = new THREE.ExtrudeGeometry(lShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    centerExtrudeZ(lGeo, 0.022);
    const lBar = new THREE.Mesh(lGeo, ep9LedWhiteMat);
    lBar.position.set(0.0, 0.016, side * 0.032);
    hlGroup.add(lBar);

    chassisGroup.add(hlGroup);

    // 纤细后尾灯刃（左右外角包绕）
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.044, 0.56), materials.matteUnderbody);
    tailHousing.position.set(-2.255, 0.722, side * 0.62);
    tailHousing.rotation.y = side * -0.10;
    chassisGroup.add(tailHousing);

    const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.52), materials.tailLightEmissive);
    tailBlade.position.set(-2.28, 0.725, side * 0.62);
    tailBlade.rotation.y = side * -0.10;
    chassisGroup.add(tailBlade);
  }

  /* ================================================================
     5. 标志性悬浮式可调大尾翼（4 根纤细金属斜向支架 + 平滑弧形同色微上翘翼片）
     ================================================================ */
  const spoilerGroup = new THREE.Group();
  spoilerGroup.name = 'Ep9FloatingWing';

  const wingSpan = 1.76;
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
  wingGeo.rotateZ(-0.09);

  const wPos = wingGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const y = wPos.getY(i);
    const z = wPos.getZ(i);
    const nz = Math.abs(z) / (wingSpan * 0.5);
    const archY = -nz * nz * 0.048;
    const sweepX = -nz * nz * 0.085;
    const chordScale = 1.0 - Math.pow(nz, 2.2) * 0.24;
    wPos.setX(i, x * chordScale + sweepX);
    wPos.setY(i, y + archY);
  }
  wPos.needsUpdate = true;
  wingGeo = weldAndSmoothGeometry(wingGeo, Math.PI * 0.38, true);

  const wingCenterX = -1.96;
  const wingCenterY = 1.086;
  const mainWingMesh = new THREE.Mesh(wingGeo, materials.bodyPaint);
  mainWingMesh.position.set(wingCenterX, wingCenterY, 0);
  mainWingMesh.castShadow = true;
  mainWingMesh.receiveShadow = true;
  spoilerGroup.add(mainWingMesh);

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

    const baseFrontY = sampleBodyTopY(-1.66, sz, 0.855);
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.036, 12), matteCarbonMat);
    socket.position.set(-1.66, baseFrontY - 0.004, sz);
    spoilerGroup.add(socket);

    addStrut(
      new THREE.Vector3(-1.66, baseFrontY - 0.025, sz),
      new THREE.Vector3(wingLocalX + 0.03, wingLocalY, sz),
      0.0115
    );

    const baseRearY = sampleBodyTopY(-1.82, sz, 0.845);
    addStrut(
      new THREE.Vector3(-1.82, baseRearY - 0.025, sz),
      new THREE.Vector3(wingLocalX - 0.05, wingLocalY + 0.006, sz),
      0.0085
    );
  }

  chassisGroup.add(spoilerGroup);

  /* ================================================================
     6. 放大饱满版五组双 Y 银黑两色亮面花瓣轮毂 + 钻孔刹车盘 + 静止卡钳
     ================================================================ */
  const wheelSpinGroups = [];

  const createEp9WheelAssembly = ({ x, y, z, radius, width, isRear }) => {
    const side = Math.sign(z);
    const wheelRoot = new THREE.Group();
    wheelRoot.position.set(x, y, z);

    const spinGroup = new THREE.Group();
    wheelRoot.add(spinGroup);
    wheelSpinGroups.push(spinGroup);

    const rimRadius = radius * 0.72;
    const halfW = width * 0.5;
    const sh = 0.024;

    const tireProfile = [
      new THREE.Vector2(rimRadius - 0.006, -halfW + 0.016),
      new THREE.Vector2(rimRadius + 0.028, -halfW),
      new THREE.Vector2(radius - sh, -halfW + 0.005),
      new THREE.Vector2(radius, -halfW + sh + 0.008),
      new THREE.Vector2(radius, halfW - sh - 0.008),
      new THREE.Vector2(radius - sh, halfW - 0.005),
      new THREE.Vector2(rimRadius + 0.028, halfW),
      new THREE.Vector2(rimRadius - 0.006, halfW - 0.016),
    ];
    const tireGeo = new THREE.LatheGeometry(tireProfile, 64);
    tireGeo.rotateX(Math.PI * 0.5);
    const tireMesh = new THREE.Mesh(tireGeo, materials.rubberTire);
    tireMesh.castShadow = true;
    tireMesh.receiveShadow = true;
    spinGroup.add(tireMesh);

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

    const lipRingGeo = new THREE.RingGeometry(rimRadius - 0.020, rimRadius + 0.003, 56);
    const lipRing = new THREE.Mesh(lipRingGeo, machinedSilverMat);
    lipRing.position.z = side * (halfW - 0.011);
    if (side < 0) lipRing.rotation.y = Math.PI;
    spinGroup.add(lipRing);

    const faceZ = side * (halfW - 0.030);
    const hubZ = side * (halfW - 0.048);
    const hubRadius = rimRadius * 0.255;

    const hubBaseGeo = new THREE.CylinderGeometry(hubRadius, hubRadius * 1.08, 0.048, 32);
    hubBaseGeo.rotateX(Math.PI * 0.5);
    const hubBase = new THREE.Mesh(hubBaseGeo, darkMetalMat);
    hubBase.position.z = hubZ;
    spinGroup.add(hubBase);

    const buildYSpokeGeo = (innerR, outerR, widthScale, depth) => {
      const s = new THREE.Shape();
      const stemW = 0.017 * widthScale;
      const forkY = innerR + (outerR - innerR) * 0.34;
      const outerSpread = 0.094 * widthScale;
      const innerSpread = 0.045 * widthScale;
      const innerV = innerR + (outerR - innerR) * 0.52;

      s.moveTo(-stemW, innerR);
      s.lineTo(-stemW * 1.15, forkY);
      s.bezierCurveTo(-outerSpread * 0.72, forkY + 0.03, -outerSpread * 0.96, outerR - 0.04, -outerSpread, outerR);
      s.lineTo(-innerSpread, outerR);
      s.bezierCurveTo(-innerSpread * 0.52, outerR - 0.03, -0.015 * widthScale, innerV, 0, innerV);
      s.bezierCurveTo(0.015 * widthScale, innerV, innerSpread * 0.52, outerR - 0.03, innerSpread, outerR);
      s.lineTo(outerSpread, outerR);
      s.bezierCurveTo(outerSpread * 0.96, outerR - 0.04, outerSpread * 0.72, forkY + 0.03, stemW * 1.15, forkY);
      s.lineTo(stemW, innerR);
      s.closePath();

      const g = new THREE.ExtrudeGeometry(s, {
        depth,
        curveSegments: 18,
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

    const capRingGeo = new THREE.TorusGeometry(hubRadius * 0.62, 0.006, 8, 24);
    const capRing = new THREE.Mesh(capRingGeo, machinedSilverMat);
    capRing.position.z = hubZ + side * 0.026;
    spinGroup.add(capRing);

    const capCoreGeo = new THREE.CylinderGeometry(hubRadius * 0.56, hubRadius * 0.56, 0.02, 24);
    capCoreGeo.rotateX(Math.PI * 0.5);
    const capCore = new THREE.Mesh(capCoreGeo, materials.matteUnderbody);
    capCore.position.z = hubZ + side * 0.020;
    spinGroup.add(capCore);

    // 静止制动层（钻孔刹车盘 + 卡钳完全静止）
    const fixedBrakeGroup = new THREE.Group();
    wheelRoot.add(fixedBrakeGroup);

    const brakeZ = side * (halfW - 0.090);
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
    calGeo = weldAndSmoothGeometry(calGeo, Math.PI * 0.25, true);
    const caliperMesh = new THREE.Mesh(calGeo, materials.caliperPaint);
    caliperMesh.position.z = brakeZ + side * 0.006;
    fixedBrakeGroup.add(caliperMesh);

    carRoot.add(wheelRoot);
  };

  createEp9WheelAssembly({ x: EP9_AXLE.frontX, y: EP9_AXLE.frontY, z: EP9_AXLE.frontZ, radius: EP9_AXLE.frontR, width: 0.305, isRear: false });
  createEp9WheelAssembly({ x: EP9_AXLE.frontX, y: EP9_AXLE.frontY, z: -EP9_AXLE.frontZ, radius: EP9_AXLE.frontR, width: 0.305, isRear: false });
  createEp9WheelAssembly({ x: EP9_AXLE.rearX, y: EP9_AXLE.rearY, z: EP9_AXLE.rearZ, radius: EP9_AXLE.rearR, width: 0.355, isRear: true });
  createEp9WheelAssembly({ x: EP9_AXLE.rearX, y: EP9_AXLE.rearY, z: -EP9_AXLE.rearZ, radius: EP9_AXLE.rearR, width: 0.355, isRear: true });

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
