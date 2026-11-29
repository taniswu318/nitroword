# Project Rules (AGENTS.md)

## 必做事项：每次改动必须更新版本号

1. **更新页面版本号**：每次完成代码或样式修改后，**必须**同步更新 `index.html` 中 `#app-version` 元素的版本号文本。
   - 位置：`index.html` 中的 `<div class="app-version" id="app-version" aria-label="版本号">...</div>`
   - 格式：`vYYYY.MM.DD-HH:MM:SS`（使用当前本地时间，例如 `v2026.11.29-21:18:45`）
2. **同步资源缓存参数**：若修改了 `style.css`、`js/main.js` 或其他静态模块，按需递增 `index.html` 及导入语句中的 `?v=` 查询参数，避免浏览器读取旧缓存。
