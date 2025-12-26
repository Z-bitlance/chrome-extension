# Boss直聘批量投递助手（油猴脚本版）

这是一个Tampermonkey/Greasemonkey用户脚本，用于在Boss直聘网站上自动批量投递简历。

## 功能特点

- ✅ 自动滚动加载岗位列表
- ✅ 自动打开岗位详情页
- ✅ 自动点击投递按钮
- ✅ 自动跳过已投递的岗位
- ✅ 实时显示投递进度
- ✅ 支持随时停止操作
- ✅ 详细的操作日志
- ✅ 页面内嵌控制面板，无需额外扩展

## 安装步骤

### 1. 安装油猴插件

首先需要安装Tampermonkey（推荐）或Greasemonkey插件：

**Chrome浏览器：**
- 访问 [Chrome Web Store](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
- 点击"添加至Chrome"

**Firefox浏览器：**
- 访问 [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/tampermonkey/)
- 点击"添加到Firefox"

**Edge浏览器：**
- 访问 [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd)
- 点击"获取"

### 2. 安装脚本

1. 打开 `boss-zhipin-auto-apply.user.js` 文件
2. 复制全部内容
3. 点击浏览器工具栏中的Tampermonkey图标
4. 选择"创建新脚本..."
5. 删除编辑器中的默认内容
6. 粘贴复制的脚本内容
7. 按 `Ctrl+S`（Windows/Linux）或 `Cmd+S`（Mac）保存
8. 脚本安装完成！

**或者：**
- 直接访问脚本文件的GitHub/GitLab链接（如果有）
- Tampermonkey会自动识别并提示安装

## 使用方法

1. **打开Boss直聘网站**
   - 访问岗位列表页面（例如：https://www.zhipin.com/web/geek/jobs?query=大模型&city=101280600）
   - 确保已登录账号

2. **使用控制面板**
   - 页面右上角会自动出现控制面板
   - 点击"开始投递"按钮

3. **自动执行流程**
   - 脚本会自动滚动页面加载所有岗位
   - 逐个打开岗位详情页
   - 自动点击投递按钮
   - 自动处理确认弹窗
   - 继续下一个岗位

4. **停止操作**
   - 随时点击"停止"按钮中断操作
   - 可以点击控制面板右上角的"×"关闭面板

## 注意事项

⚠️ **重要提示**：

1. **使用前请确保**：
   - 你的Boss直聘账号已登录
   - 你的简历已完善并设置为默认简历
   - 你已准备好要投递的岗位列表

2. **建议设置**：
   - 投递间隔时间（代码中已设置为2秒，可根据需要调整）
   - 建议在非高峰时段使用，避免被系统限制

3. **使用限制**：
   - 请合理使用，避免过于频繁的投递操作
   - 建议每天投递数量控制在合理范围内
   - 遵守Boss直聘的使用条款

4. **技术说明**：
   - 脚本使用XPath和CSS选择器定位页面元素
   - 如果页面结构发生变化，可能需要更新选择器
   - 脚本会自动跳过已投递的岗位
   - 使用GM_setValue/GM_getValue保存状态，支持页面跳转后恢复

## 文件结构

```
chrome-extension/
├── boss-zhipin-auto-apply.user.js  # 油猴脚本主文件（推荐使用）
├── manifest.json                    # Chrome扩展配置文件（备用）
├── content.js                       # Chrome扩展内容脚本（备用）
├── popup.html                       # Chrome扩展弹出窗口（备用）
├── popup.js                         # Chrome扩展弹出脚本（备用）
├── popup.css                        # Chrome扩展样式（备用）
├── README.md                        # 说明文档
├── QUICKSTART.md                    # 快速开始指南
└── ICONS.md                         # 图标说明（Chrome扩展用）
```

## 自定义配置

如果需要调整投递间隔时间，可以编辑脚本中的以下参数：

在 `boss-zhipin-auto-apply.user.js` 文件中搜索 `sleep(` 函数调用：

- `await sleep(2000)` - 岗位之间的等待时间（毫秒）
- `await sleep(1500)` - 投递后的等待时间（毫秒）
- `await sleep(1000)` - 页面加载后的等待时间（毫秒）

## 故障排除

1. **脚本无法运行**：
   - 确保已安装Tampermonkey插件
   - 检查脚本是否已启用（Tampermonkey图标显示数字）
   - 刷新Boss直聘页面

2. **找不到控制面板**：
   - 检查浏览器控制台（F12）是否有错误
   - 确保在正确的页面上（岗位列表页或详情页）
   - 尝试刷新页面

3. **找不到投递按钮**：
   - 页面结构可能已更新，需要更新XPath选择器
   - 检查是否已登录账号
   - 查看控制台日志获取详细信息

4. **投递失败**：
   - 检查简历是否完善
   - 检查网络连接
   - 查看控制台日志（F12）获取详细错误信息

5. **状态丢失**：
   - 脚本使用Tampermonkey的存储API保存状态
   - 如果清除浏览器数据，状态会丢失
   - 可以手动停止后重新开始

## 开发说明

本项目使用Tampermonkey UserScript格式开发。

### 主要技术点：

- **UserScript格式**: 使用标准的Tampermonkey脚本头部
- **GM API**: 使用GM_setValue/GM_getValue进行状态存储
- **DOM操作**: 直接在页面中注入控制面板
- **XPath**: 使用XPath定位页面元素
- **异步操作**: 使用Promise和async/await处理异步流程

### 与Chrome扩展版本的区别：

- ✅ 无需安装扩展，只需安装Tampermonkey插件
- ✅ 控制面板直接嵌入页面，更直观
- ✅ 使用GM API而非Chrome API
- ✅ 更轻量级，易于维护和更新

## 许可证

本项目仅供学习和个人使用，请遵守相关法律法规和网站使用条款。

## 更新日志

### v1.0.0 (2024-12-24)
- 初始版本发布（油猴脚本版）
- 实现基本的批量投递功能
- 添加页面内嵌控制面板
- 添加进度显示和日志功能
- 支持状态持久化
