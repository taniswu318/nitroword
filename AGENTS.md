# Project Rules (AGENTS.md)

## 必做事项：每次改动必须更新版本号

1. **更新页面版本号**：每次完成代码或样式修改后，**必须**同步更新 `index.html` 中 `#app-version` 元素的版本号文本。
   - 位置：`index.html` 中的 `<div class="app-version" id="app-version" aria-label="版本号">...</div>`
   - 格式：`vYYYY.MM.DD-HH:MM:SS`（使用当前本地时间，例如 `v2026.11.29-21:18:45`）
2. **同步资源缓存参数**：若修改了 `style.css`、`js/main.js` 或其他静态模块，按需递增 `index.html` 及导入语句中的 `?v=` 查询参数，避免浏览器读取旧缓存。
3. **同步 `version.json`**：其 `version` 字段必须与 `#app-version` 完全一致。页面每分钟及切回前台时以 `cache: no-store` 拉取它，发现更新后在非比赛画面显示「有新版本，点击刷新」横幅；漏更新此文件会让已打开的旧页面永远收不到更新提示。

## 新增 3D GLB 车模与 2D SVG 规范

向展厅或车库新增/替换赛车模型时，按以下流程处理，确保比例、朝向、轮转、光影与缓存行为一致：

### 1. 接入前检查 GLB 二进制结构
- 用 `node` 读取 `assets/models/<file>.glb` 的 JSON chunk，核对：
  - **实际磁盘文件名**（路径统一用 `./assets/models/<file>.glb`）。
  - **材质列表**：检查 `alphaMode`、`baseColorFactor`、`emissiveFactor` 及 `KHR_materials_clearcoat` / `KHR_materials_specular` 等扩展，提前识别透明玻璃、贴纸以及未设 `baseColorFactor` 的纯白 `[1, 1, 1]` 车漆（易在影棚灯下过曝）。
  - **节点树、世界包围盒与车头朝向**：确认原始尺寸量级（避免过小/过大），并对照前杠/小轮与尾翼/大轮位置判断车头方向：
    - 车头朝 `+Z` → `rotationY: Math.PI * 0.5`（对齐展厅统一车头 `+X`）。
    - 车头朝 `-Z` → `rotationY: -Math.PI * 0.5`。
  - **车轮与尾翼节点分布**：判断是否存在独立命名车轮节点（如 `wheelFL`/`wheelFL_tire`）及独立尾翼节点，以及卡钳是否独立于车轮节点。

### 2. 复用通用 GLB 加载器（`js/car-3d-glb-loader.js`）
- 新增模型统一调用 `loadShowroomGlbModel(materials, config)` 封装工厂函数，并保持以下约定：
  - **归一化与贴地**：缩放到统一展厅车长 `4.72m`，居中 X/Z 并将 `box.min.y` 精确贴合展台表面 `y = 0`；加载后在控制台输出 `[<Tag> GLB]` 节点树、原始 `Box3`、归一化 `Box3` 与四轮枢轴参数。
  - **四轮旋转枢轴（二选一）**：
    - **独立轮节点模型**：配置 `wheelNodeGroups`（如 `FL/FR/RL/RR` 各自绑定轮毂 + 轮胎节点），通过包围盒中心创建枢轴并使用 `pivot.attach()` 挂载至 `carRoot`（旋转中心校正至 `(0,0,0)`，零几何重建，卡钳留在底盘保持静止）。
    - **按材质合并模型**（如 Sketchfab `materialmerger`）：配置 `rimMaterialName`、`pureWheelMaterials`（100% 属车轮的材质）和可选 `tireSubsetMaterials`（车身与轮胎混排材质，按三顶点同在圆柱包络内拆分），仅拆旋转件，保持卡钳静止。
  - **独立尾翼开关**：仅当标志性尾翼本体为独立节点（如 `detach_wing_10`）时配置 `spoilerNodeName` 并设 `supportsSpoilerToggle: true`；若主尾翼/立鳍烘焙在车身（如 `chassis1`）内，应设 `supportsSpoilerToggle: false` 并填写 `spoilerLockReason`。
  - **原厂材质保护、阴影与防过曝**：
    - 绝不覆盖 GLB 原厂贴图与颜色；对玻璃、灯罩、贴纸等半透明/发光材质加入 `noCastShadowMaterials` 跳过 `castShadow`，避免遮挡内饰与灯组。
    - 通过 `envMapRules` 按材质类型微调 `envMapIntensity` 融合 `RoomEnvironment`（轮胎偏低约 `0.62~0.65`，暗色碳纤/深色漆约 `1.05~1.25`）。
    - 遇到未设 `baseColorFactor` 的纯白高反照率车漆，用 `colorScaleRules` 温和回调（如 `0.84`）并下调 `envMapIntensity`（如 `0.78`），保留 `clearcoat` 镜面高光同时避免高光裁平。
  - **尾焰喷口**：按归一化 `finalBox` 配置 `flames.nozzleOffsets(box)` 与配色，挂在 `chassisGroup` 下兼容「氮气尾焰」开关。

### 3. 3D 展厅注册与双端 UI 同步
- **`js/car-3d-prototype.js`**：
  - 在 `SHOWROOM_MODELS` 中登记车型，设置 `isGlb: true`、`supportsPaint: false`、`paintLockReason`、`supportsSpoilerToggle`、`spoilerLockReason`、`defaultLighting`（深色车通常 `1.0`，纯白车如 `0.74`，亮色车如 `0.95`）与专属展台氛围色 `atmosphere`。
  - 在 `_loadGlbModel(modelId)` 中分发到对应加载函数；在 `setCameraPreset` 中补充专属 `closeup` 轮毂微距机位。
  - 利用现有懒加载与内存缓存机制，避免重复请求 GLB，切换时仅调整展台霓虹、补光、尾焰色与默认光照，绝不覆盖 GLB 原厂材质。
- **`js/main.js`**：更新 `CAR_TO_3D_MODEL` 跳转映射、`showroom3dModel` 注释、车库 3D 展厅入口卡片文案及 `./car-3d-prototype.js?v=`。
- **`index.html` 与 `garage-3d-demo.html`**：同步在底部「车型」切换栏新增对应按钮，并保持两端 `prototype` 与静态资源 `?v=` 参数一致。

### 4. 配套 2D SVG 与车库目录
- 若该车尚无 2D SVG：
  - **`js/store.js`**：在 `CARS` 中新增条目（需要联动 3D 时设 `has3D: true`）。
  - **`js/car-extra-models.js`**：按车头朝右 `+X`（`x: 42..424`、轮心 `y ≈ 143~144`、胎底 `y ≈ 173`）绘制分层蓝图，还原标志性进气、拉花、灯组与涂装底色层。
  - **`js/car.js`**：按需配置原厂默认轮毂、卡钳色、胎壁彩条与默认 `stock` 尾翼，并递增 `./car-extra-models.js?v=`。
- 若已有 2D SVG（如替换旧程序化 3D 模型），直接保留现有 SVG，不重复绘制。

### 5. 验收清单
1. **语法与版本**：运行 `node --check` 检查所有改动 JS 模块；按本文顶部规则更新 `index.html` 的 `#app-version` 与相关 `?v=` 参数。
2. **浏览器实机验收**（临时起 `python3 -m http.server 8765`，完成后关闭）：
   - 分别打开 `garage-3d-demo.html` 与 `index.html`（含 2D 车库预览与 `💎 3D 展厅预览 →` 跳转）。
   - 四视角检查：车头朝右、缩放比例一致、四轮紧贴 `y = 0`、无缺面/透明排序异常、无过曝死白（必要时校准 `colorScaleRules` 与 `defaultLighting`）。
   - 动态开关：「车轮飞驰」四轮绕各自轴心平稳旋转无偏心且卡钳静止；「GT 尾翼」「氮气尾焰」「烤漆锁定」状态与实际表现一致；右上角「影棚光照」滑块与 `↺` 重置联动正常。
   - 缓存与报错：多车来回切换无闪烁、每个 `.glb` 单页仅请求 **1 次**，全程 **0 console errors / 0 page errors**。
