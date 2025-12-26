# Boss直聘批量投递脚本（极简学习版）使用指南

## 一、脚本特点

### 1.1 简化内容

✅ **保留的核心功能**：
- 逐屏处理可见岗位
- 随机点击位置（在元素中心60%区域内）
- 可见性检测（只处理屏幕内可见的元素）
- 状态持久化（使用GM存储）
- 完整的事件序列（mouseover → mousedown → mouseup → click）

❌ **移除的复杂功能**：
- 鼠标移动轨迹模拟（贝塞尔曲线）
- 鼠标位置同步机制
- 复杂的鼠标移动检测

### 1.2 代码结构

```
脚本结构：
├── 状态管理（isRunning, appliedJobs）
├── 存储管理（restoreState, saveState, clearState）
├── 工具函数（randomDelay, isElementInViewport）
├── 点击函数（randomClick - 随机位置点击）
├── 岗位处理（getVisibleJobLinks, batchApplyFromList）
├── 投递逻辑（applyCurrentJob, handleConfirmDialog）
└── UI控制（createPanel, updateUI, updateMessage）
```

## 二、核心原理详解

### 2.1 状态持久化机制

**问题**：页面跳转后，JavaScript变量会丢失

**解决方案**：使用GM存储API

```javascript
// 保存状态
GM_setValue('isRunning', true);
GM_setValue('appliedJobs', ['url1', 'url2']);

// 恢复状态（页面跳转后）
isRunning = GM_getValue('isRunning', false);
appliedJobs = new Set(GM_getValue('appliedJobs', []));
```

**工作流程**：
```
列表页 → 点击岗位 → 详情页（脚本重新加载）
  ↓                        ↓
保存状态到GM           恢复状态
  ↓                        ↓
跳转到详情页           检查 isRunning
                        ↓
                       如果 isRunning = true
                        ↓
                       调用 applyCurrentJob()
```

### 2.2 逐屏处理逻辑

**核心思想**：不一次性获取所有岗位，而是逐屏处理

```javascript
while (isRunning) {
    // 1. 获取当前屏幕内可见的未投递岗位
    const { links } = getVisibleJobLinks();
    
    if (links.length === 0) {
        // 没有新岗位，向下滚动
        await scrollDown();
        continue;
    }
    
    // 2. 处理当前屏幕内的岗位
    for (const link of links) {
        // 点击链接跳转到详情页
        link.click();
        return; // 页面跳转，脚本重新加载
    }
    
    // 3. 当前屏幕处理完成，向下滚动
    await scrollDown();
}
```

**优势**：
- ✅ 更符合人类浏览习惯
- ✅ 不需要一次性加载所有岗位
- ✅ 内存占用更小
- ✅ 更不容易被检测

### 2.3 随机点击位置

**实现原理**：

```javascript
// 获取元素位置和大小
const rect = element.getBoundingClientRect();

// 计算随机点击位置（中心60%区域）
const x = rect.left + rect.width * (0.3 + Math.random() * 0.4);
const y = rect.top + rect.height * (0.3 + Math.random() * 0.4);

// 触发点击事件
element.dispatchEvent(new MouseEvent('click', {
    clientX: x,
    clientY: y
}));
```

**为什么随机位置**：
- 人类点击不会精确在元素中心
- 随机位置更自然，降低检测风险

### 2.4 可见性检测

**实现原理**：

```javascript
function isElementInViewport(element, threshold = 0.5) {
    const rect = element.getBoundingClientRect();
    
    // 计算可见区域
    const visibleArea = (可见高度 * 可见宽度);
    const elementArea = (元素高度 * 元素宽度);
    
    // 计算可见比例
    const visibleRatio = visibleArea / elementArea;
    
    return visibleRatio >= threshold; // 至少50%可见
}
```

**作用**：
- 只处理屏幕内可见的元素
- 避免操作不可见元素导致的错误
- 提高脚本稳定性

### 2.5 完整事件序列

**为什么需要完整序列**：

```javascript
// 1. mouseover（鼠标悬停）
element.dispatchEvent(new MouseEvent('mouseover'));

// 2. mousedown（鼠标按下）
element.dispatchEvent(new MouseEvent('mousedown'));

// 3. mouseup（鼠标释放）
element.dispatchEvent(new MouseEvent('mouseup'));

// 4. click（点击）
element.dispatchEvent(new MouseEvent('click'));
```

**原因**：
- 某些网站可能监听这些事件
- 完整序列更接近真实用户操作
- 提高兼容性

## 三、执行流程

### 3.1 完整流程图

```
用户点击"开始投递"
  ↓
startBatchApply()
  ├─ 设置 isRunning = true
  ├─ 保存状态到GM
  └─ 判断页面类型
      ↓
  列表页 → batchApplyFromList()
      ↓
  主循环开始
      ↓
  获取屏幕内可见岗位
      ├─ 有岗位 → 逐个处理
      │   ├─ 点击链接 → 跳转详情页
      │   └─ 脚本重新加载
      │       ↓
      │   详情页（脚本重新加载）
      │       ├─ restoreState() 恢复状态
      │       ├─ 检查 isRunning = true
      │       └─ applyCurrentJob()
      │           ├─ 查找投递按钮
      │           ├─ 随机位置点击
      │           ├─ 处理确认弹窗
      │           └─ continueProcessing()
      │               ├─ 返回列表页
      │               └─ 继续 batchApplyFromList()
      │
      └─ 无岗位 → 向下滚动
          ├─ 连续3次无岗位 → 完成
          └─ 继续循环
```

### 3.2 关键代码片段解析

#### 片段1：获取可见岗位

```javascript
function getVisibleJobLinks() {
    const links = [];
    const linkElements = [];
    
    // 查找岗位列表容器
    const container = document.querySelector('ul');
    
    // 遍历所有岗位链接
    container.querySelectorAll('a[href*="/job_detail/"]').forEach(link => {
        // 检查：1) 有href 2) 未投递过 3) 可见
        if (link.href && 
            !appliedJobs.has(link.href) && 
            isElementInViewport(link, 0.5)) {
            links.push(link.href);
            linkElements.push(link);
        }
    });
    
    return { links, linkElements };
}
```

**要点**：
- 使用 `appliedJobs` Set 去重
- 只收集可见的元素（至少50%可见）
- 返回链接和元素对象（元素对象用于点击）

#### 片段2：随机点击

```javascript
async function randomClick(element, options = {}) {
    const randomOffset = 0.3; // 中心60%区域
    
    // 获取元素位置
    const rect = element.getBoundingClientRect();
    
    // 计算随机位置
    const x = rect.left + rect.width * (0.3 + Math.random() * 0.4);
    const y = rect.top + rect.height * (0.3 + Math.random() * 0.4);
    
    // 完整事件序列
    element.dispatchEvent(new MouseEvent('mouseover', { clientX: x, clientY: y }));
    await randomDelay(100, 100);
    element.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y }));
    await randomDelay(50, 50);
    element.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: y }));
    element.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y }));
    
    // 也调用原生click（确保触发）
    element.click();
}
```

**要点**：
- 随机位置在元素中心60%区域
- 完整的事件序列
- 最后调用原生click确保触发

#### 片段3：逐屏处理循环

```javascript
while (isRunning) {
    // 获取当前屏幕内岗位
    const { links, linkElements } = getVisibleJobLinks();
    
    if (links.length === 0) {
        // 无新岗位，向下滚动
        await scrollDown();
        continue;
    }
    
    // 处理当前屏幕的岗位
    for (let i = 0; i < links.length; i++) {
        const linkElement = linkElements[i];
        
        // 标记为已投递
        appliedJobs.add(links[i]);
        saveState();
        
        // 点击跳转
        await randomClick(linkElement);
        
        // 页面跳转，脚本重新加载
        return;
    }
    
    // 当前屏幕处理完成，向下滚动
    await scrollDown();
}
```

**要点**：
- 每次只处理屏幕内的岗位
- 投递后立即跳转（return）
- 页面跳转后脚本重新加载，继续处理

## 四、学习要点

### 4.1 关键概念

1. **状态持久化**
   - 为什么需要：页面跳转后变量丢失
   - 如何实现：GM存储API
   - 何时保存：每次状态变化后

2. **可见性检测**
   - 为什么需要：只处理可见元素
   - 如何实现：getBoundingClientRect + 计算可见比例
   - 何时使用：获取岗位链接时

3. **随机点击位置**
   - 为什么需要：模拟人类点击偏差
   - 如何实现：在元素区域内随机计算位置
   - 何时使用：点击任何可点击元素时

4. **事件序列**
   - 为什么需要：某些网站监听这些事件
   - 如何实现：按顺序触发 mouseover → mousedown → mouseup → click
   - 何时使用：需要模拟真实点击时

### 4.2 代码阅读顺序

建议按以下顺序阅读代码：

1. **状态管理部分**（第20-68行）
   - 理解变量和存储机制

2. **工具函数部分**（第70-112行）
   - 理解基础工具函数

3. **点击函数部分**（第114-180行）
   - 理解随机点击实现

4. **岗位处理部分**（第182-280行）
   - 理解逐屏处理逻辑

5. **主流程部分**（第400-450行）
   - 理解整体流程

### 4.3 调试技巧

1. **查看日志**
   ```javascript
   // 在控制台查看
   console.log('当前状态:', isRunning);
   console.log('已投递:', appliedJobs.size);
   ```

2. **检查元素**
   ```javascript
   // 检查岗位链接
   const { links } = getVisibleJobLinks();
   console.log('找到岗位:', links);
   ```

3. **手动测试**
   ```javascript
   // 手动测试点击
   const button = document.querySelector('.apply-btn');
   await randomClick(button);
   ```

## 五、与V3版本的对比

| 功能 | V3版本 | 极简版 |
|------|--------|--------|
| 鼠标移动模拟 | ✅ 贝塞尔曲线 | ❌ 无 |
| 随机点击位置 | ✅ | ✅ |
| 可见性检测 | ✅ | ✅ |
| 逐屏处理 | ✅ | ✅ |
| 状态持久化 | ✅ | ✅ |
| 代码行数 | ~890行 | ~550行 |
| 复杂度 | 高 | 低 |
| 学习难度 | 难 | 易 |

## 六、使用建议

1. **学习顺序**
   - 先理解极简版
   - 再学习V3版本的优化

2. **修改实验**
   - 尝试修改随机偏移范围
   - 尝试修改可见性阈值
   - 尝试修改延迟时间

3. **扩展功能**
   - 添加更多备用选择器
   - 添加错误重试机制
   - 添加统计功能

## 七、常见问题

### Q1: 为什么点击后页面不跳转？

**A**: 可能原因：
1. 链接元素不存在或不可见
2. 点击事件被阻止
3. 页面结构变化

**解决**：脚本会自动检测，如果点击未跳转，会使用URL跳转作为备用方案。

### Q2: 为什么有些岗位被跳过？

**A**: 可能原因：
1. 岗位已投递过（在appliedJobs中）
2. 岗位不可见（不在屏幕内）
3. 找不到投递按钮

### Q3: 如何调试脚本？

**A**: 
1. 打开浏览器控制台（F12）
2. 查看日志输出
3. 检查元素是否存在
4. 手动测试函数

## 八、总结

极简版脚本的核心思想：

1. **逐屏处理**：不一次性获取所有岗位，而是逐屏处理
2. **状态持久化**：使用GM存储实现跨页面状态恢复
3. **随机点击**：在元素区域内随机位置点击
4. **可见性检测**：只处理屏幕内可见的元素

这个版本去除了复杂的鼠标模拟，保留了核心功能，更适合学习和理解批量投递的原理。


