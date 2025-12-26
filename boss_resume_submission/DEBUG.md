# 调试指南

如果脚本启用后没有显示控制面板或无法执行，请按照以下步骤排查：

## 步骤1：检查脚本是否已启用

1. 点击浏览器工具栏中的Tampermonkey图标
2. 查看脚本列表，确认"Boss直聘批量投递助手"已启用（前面有绿色勾选）
3. 如果未启用，点击启用

## 步骤2：检查脚本是否匹配当前页面

1. 打开Boss直聘网站（例如：https://www.zhipin.com/web/geek/jobs?query=大模型&city=101280600）
2. 点击Tampermonkey图标
3. 查看脚本名称旁边是否显示数字（表示脚本在该页面运行）
4. 如果显示数字，说明脚本已匹配并运行

## 步骤3：检查浏览器控制台

1. 按 `F12` 打开开发者工具
2. 切换到"Console"（控制台）标签
3. 刷新页面
4. 查找以下日志信息：
   - `[Boss直聘批量投递] 脚本已加载`
   - `[Boss直聘批量投递] 脚本开始初始化...`
   - `[Boss直聘批量投递] 控制面板创建成功`

### 常见错误信息：

**错误1：`GM_getValue is not a function`**
- 原因：脚本权限未正确授予
- 解决：检查脚本头部的 `@grant` 声明是否正确

**错误2：`document.body is null`**
- 原因：页面内容还未加载完成
- 解决：等待几秒后刷新页面，或检查网络连接

**错误3：没有任何日志输出**
- 原因：脚本可能未匹配当前页面URL
- 解决：检查URL是否匹配脚本的 `@match` 规则

## 步骤4：手动测试脚本

在浏览器控制台中输入以下代码，手动创建控制面板：

```javascript
// 检查脚本是否运行
console.log('当前URL:', window.location.href);
console.log('页面状态:', document.readyState);
console.log('Body存在:', !!document.body);

// 检查控制面板是否已存在
const panel = document.getElementById('boss-auto-apply-panel');
console.log('控制面板存在:', !!panel);
```

## 步骤5：检查URL匹配规则

脚本的匹配规则是：
- `https://www.zhipin.com/web/geek/jobs*` - 岗位列表页
- `https://www.zhipin.com/job_detail/*` - 岗位详情页

如果你的URL不匹配，可以修改脚本头部的 `@match` 规则。

例如，如果需要匹配所有zhipin.com的页面：
```
@match        https://www.zhipin.com/*
```

## 步骤6：重新安装脚本

如果以上步骤都无法解决问题：

1. 点击Tampermonkey图标 → "管理面板"
2. 找到"Boss直聘批量投递助手"
3. 点击"删除"移除旧脚本
4. 重新安装脚本（复制粘贴脚本内容）

## 步骤7：检查浏览器兼容性

- **Chrome**: 推荐使用Tampermonkey
- **Firefox**: 可以使用Tampermonkey或Greasemonkey
- **Edge**: 使用Tampermonkey
- **Safari**: 使用Tampermonkey（需要从App Store安装）

## 常见问题解答

**Q: 控制面板显示但按钮点击无反应？**
A: 检查控制台是否有JavaScript错误，可能是事件绑定失败。

**Q: 脚本在列表页正常，但在详情页不工作？**
A: 检查详情页的URL是否匹配 `@match` 规则，可能需要添加更多匹配规则。

**Q: 页面刷新后控制面板消失？**
A: 这是正常的，脚本会在每次页面加载时重新创建控制面板。

**Q: 如何查看脚本的详细日志？**
A: 打开浏览器控制台（F12），所有日志都会以 `[Boss直聘批量投递]` 开头。

## 获取帮助

如果以上步骤都无法解决问题，请提供以下信息：

1. 浏览器类型和版本
2. Tampermonkey版本
3. 控制台的完整错误信息（截图）
4. 当前页面的URL
5. 脚本的版本号

