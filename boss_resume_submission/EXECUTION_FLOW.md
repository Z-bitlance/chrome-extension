# Boss直聘批量投递脚本执行原理详解

## 一、脚本初始化流程

### 1.1 脚本加载时机
```javascript
@run-at document-idle
```
- Tampermonkey在页面DOM加载完成后、图片等资源加载前执行脚本
- 此时`document.body`通常已存在，但页面内容可能还在动态加载

### 1.2 初始化步骤

```
脚本加载
  ↓
恢复状态 (restoreState)
  ├─ 从GM存储读取 isRunning, currentIndex, jobList
  └─ 如果之前有未完成的任务，恢复执行状态
  ↓
创建控制面板 (createPanel)
  ├─ 检查面板是否已存在（避免重复创建）
  ├─ 检查document.body是否存在
  ├─ 创建DOM元素并注入到页面
  ├─ 绑定事件监听器（开始/停止/关闭按钮）
  └─ 更新UI显示
  ↓
检查是否需要继续执行
  └─ 如果isRunning=true 且 当前在详情页
     └─ 延迟2秒后调用 applyCurrentJob()
```

## 二、状态管理机制

### 2.1 状态存储（使用GM API）

```javascript
// 保存状态
GM_setValue('isRunning', isRunning);
GM_setValue('currentIndex', currentIndex);
GM_setValue('jobList', jobList);

// 恢复状态
isRunning = GM_getValue('isRunning', false);
currentIndex = GM_getValue('currentIndex', 0);
jobList = GM_getValue('jobList', []);
```

**为什么需要状态管理？**
- Boss直聘是SPA（单页应用），页面跳转时不会完全刷新
- 脚本在每次页面变化时都会重新加载
- 需要通过GM存储保存进度，实现跨页面状态恢复

### 2.2 状态变量说明

| 变量 | 类型 | 作用 |
|------|------|------|
| `isRunning` | Boolean | 标记是否正在执行批量投递 |
| `currentIndex` | Number | 当前处理到第几个岗位（从0开始） |
| `jobList` | Array | 存储所有岗位的URL列表 |
| `scrollInterval` | Number | 滚动定时器ID，用于停止滚动 |

## 三、批量投递完整流程

### 3.1 流程图

```
用户点击"开始投递"
  ↓
startBatchApply()
  ├─ 设置 isRunning = true
  ├─ 重置 currentIndex = 0
  ├─ 清空 jobList = []
  └─ 保存状态到GM存储
  ↓
判断当前页面类型
  ├─ 如果是详情页 (/job_detail/)
  │   └─ 直接调用 applyCurrentJob()
  │
  └─ 如果是列表页
      └─ 调用 batchApplyFromList()
          ↓
          loadMoreJobs() - 滚动加载岗位
          ├─ 滚动到底部
          ├─ 等待新内容加载（检测页面高度变化）
          ├─ 连续3次高度不变 = 加载完成
          └─ 或者达到最大滚动次数（5次）停止
          ↓
          getJobLinks() - 收集岗位链接
          ├─ 使用XPath定位岗位列表容器
          ├─ 查找所有包含 /job_detail/ 的链接
          └─ 去重后返回URL数组
          ↓
          processJobs() - 处理岗位
          └─ 循环处理每个岗位
             ├─ 更新 currentIndex
             ├─ 保存状态
             ├─ 跳转到岗位详情页
             └─ return（等待页面跳转）
```

### 3.2 页面跳转后的恢复机制

**关键点：页面跳转后脚本会重新加载**

```
岗位列表页 → 点击岗位 → 岗位详情页
     ↓                        ↓
脚本执行中             脚本重新加载
     ↓                        ↓
保存状态到GM           恢复状态
     ↓                        ↓
跳转到详情页           检查 isRunning
                        ↓
                       如果 isRunning = true
                        ↓
                       调用 applyCurrentJob()
```

## 四、核心函数详解

### 4.1 loadMoreJobs() - 滚动加载岗位

```javascript
async function loadMoreJobs() {
    return new Promise((resolve) => {
        let lastHeight = 0;        // 上次页面高度
        let stableCount = 0;       // 连续稳定次数
        const maxStableCount = 3;  // 稳定3次认为加载完成
        let scrollCount = 0;       // 滚动次数计数
        let maxScrollCount = 5;    // 最大滚动次数（用户添加的限制）
        
        scrollInterval = setInterval(() => {
            // 1. 滚动到底部
            window.scrollTo(0, document.body.scrollHeight);
            
            // 2. 检查是否达到最大滚动次数
            scrollCount++;
            if (scrollCount >= maxScrollCount) {
                // 停止滚动，防止无限滚动
                clearInterval(scrollInterval);
                resolve();
                return;
            }
            
            // 3. 检测页面高度变化
            const currentHeight = document.body.scrollHeight;
            if (currentHeight === lastHeight) {
                // 高度没变化，说明可能加载完成
                stableCount++;
                if (stableCount >= maxStableCount) {
                    // 连续3次高度不变，确认加载完成
                    clearInterval(scrollInterval);
                    window.scrollTo(0, 0); // 滚动回顶部
                    resolve();
                }
            } else {
                // 高度变化了，说明有新内容加载
                stableCount = 0;
                lastHeight = currentHeight;
            }
        }, 1000); // 每秒检查一次
    });
}
```

**执行逻辑：**
1. 每秒滚动到底部一次
2. 检测页面高度是否变化
3. 如果高度连续3次不变 → 认为加载完成
4. 如果滚动次数达到5次 → 强制停止（防止无限滚动）

### 4.2 getJobLinks() - 获取岗位链接

```javascript
function getJobLinks() {
    const links = [];
    
    // 方法1: 使用XPath定位（精确但脆弱）
    const xpath = '/html/body/div[1]/div[2]/div[3]/div/div/div[1]/ul';
    const container = document.evaluate(xpath, ...);
    
    // 方法2: 使用CSS选择器（备用方案）
    if (!container) {
        const altContainer = document.querySelector('.job-list-box ul, .job-list ul');
        // ...
    }
    
    // 提取所有岗位链接
    const jobLinks = container.querySelectorAll('a[href*="/job_detail/"]');
    // 去重并返回
    return links;
}
```

**为什么需要两种方法？**
- XPath精确但依赖页面结构，结构变化会失效
- CSS选择器作为备用，提高兼容性

### 4.3 applyCurrentJob() - 投递当前岗位

```javascript
async function applyCurrentJob() {
    // 1. 等待页面加载完成
    await waitForPageLoad();
    await sleep(1000);
    
    // 2. 查找投递按钮（主方法：XPath）
    const applyButton = await waitForElement(
        '/html/body/div[1]/div[2]/div[1]/div/div/div[1]/div[3]/div[1]/div/a',
        10000
    );
    
    // 3. 如果XPath失败，尝试备用选择器
    if (!applyButton) {
        // 尝试多个CSS选择器
        // 检查按钮文本是否包含"立即沟通"等关键词
    }
    
    // 4. 检查按钮状态
    if (buttonText.includes('已投递')) {
        // 跳过已投递的岗位
        await continueProcessing();
        return;
    }
    
    // 5. 点击投递按钮
    applyButton.click();
    
    // 6. 处理确认弹窗
    await handleConfirmDialog();
    
    // 7. 继续下一个岗位
    await continueProcessing();
}
```

**等待机制：**
- `waitForPageLoad()`: 等待页面readyState变为complete
- `waitForElement()`: 轮询检查元素是否存在（每200ms检查一次，最多10秒）

### 4.4 continueProcessing() - 继续处理下一个岗位

```javascript
async function continueProcessing() {
    await sleep(2000); // 等待2秒，确保投递完成
    
    if (currentIndex < jobList.length - 1 && isRunning) {
        // 还有更多岗位
        currentIndex++;
        saveState(); // 保存进度
        updateUI();  // 更新界面显示
        
        // 跳转到下一个岗位
        window.location.href = jobList[currentIndex];
        // 注意：跳转后脚本会重新加载
    } else {
        // 所有岗位处理完成
        stopBatchApply();
    }
}
```

**关键点：**
- 每次跳转前保存状态
- 跳转后脚本重新加载，从GM存储恢复状态
- 形成"保存 → 跳转 → 恢复 → 执行 → 保存"的循环

## 五、用户添加的滚动限制功能

### 5.1 代码位置
在 `loadMoreJobs()` 函数中添加：

```javascript
let scrollCount = 0;
let maxScrollCount = 5; // 最大滚动5次

scrollInterval = setInterval(() => {
    window.scrollTo(0, document.body.scrollHeight);
    scrollCount++;
    
    if (scrollCount >= maxScrollCount) {
        // 达到上限，停止滚动
        clearInterval(scrollInterval);
        updateMessage(`岗位列表加载到达上限，停止加载，最多${maxScrollCount}次`);
        resolve();
        return;
    }
    // ... 其他逻辑
}, 1000);
```

### 5.2 作用说明

**问题：**
- 某些情况下页面可能无限加载（如网络问题、页面bug）
- 导致脚本一直滚动，无法继续执行

**解决方案：**
- 限制最大滚动次数为5次
- 达到上限后强制停止，提示用户手动刷新
- 避免脚本卡死

### 5.3 执行逻辑

```
开始滚动
  ↓
每次滚动 scrollCount++
  ↓
检查 scrollCount >= 5?
  ├─ 是 → 停止滚动，提示用户
  └─ 否 → 继续检查页面高度变化
```

## 六、错误处理和容错机制

### 6.1 多层容错

1. **元素查找容错**
   - XPath失败 → 尝试CSS选择器
   - 主选择器失败 → 尝试备用选择器

2. **页面加载容错**
   - 等待页面加载完成
   - 超时保护（10秒）

3. **状态恢复容错**
   - try-catch包裹GM API调用
   - 失败时使用默认值

4. **滚动加载容错**
   - 最大滚动次数限制
   - 连续稳定检测机制

### 6.2 用户可随时停止

```javascript
async function stopBatchApply() {
    isRunning = false;           // 设置停止标志
    clearInterval(scrollInterval); // 停止滚动
    clearState();                 // 清除GM存储的状态
    updateMessage('已停止');
    updateUI();                   // 更新按钮状态
}
```

## 七、关键设计模式

### 7.1 状态机模式

```
就绪状态 (isRunning = false)
  ↓ [点击开始]
运行状态 (isRunning = true)
  ├─ 滚动加载
  ├─ 收集链接
  ├─ 处理岗位
  └─ 跳转页面
  ↓ [完成/停止]
就绪状态 (isRunning = false)
```

### 7.2 Promise异步流程

```javascript
async function batchApplyFromList() {
    await loadMoreJobs();      // 等待滚动完成
    jobList = getJobLinks();   // 同步获取链接
    await processJobs();       // 异步处理岗位
}
```

### 7.3 事件驱动

- 用户点击按钮 → 触发事件处理函数
- 页面加载完成 → 触发初始化
- 状态变化 → 触发UI更新

## 八、性能优化点

1. **延迟执行**
   - 使用`setTimeout`延迟创建面板，避免阻塞页面渲染

2. **状态持久化**
   - 使用GM存储，避免每次重新收集链接

3. **智能等待**
   - 检测页面高度变化，而不是固定等待时间

4. **去重处理**
   - 岗位链接去重，避免重复投递

## 九、潜在问题和改进建议

### 9.1 当前限制

1. **XPath依赖性强**
   - 页面结构变化会导致脚本失效
   - 建议：增加更多备用选择器

2. **单线程执行**
   - 一次只能处理一个岗位
   - 建议：可以考虑并发处理（但需注意网站限制）

3. **无重试机制**
   - 投递失败后直接跳过
   - 建议：添加重试逻辑

### 9.2 改进方向

1. **配置化**
   - 将滚动次数、等待时间等参数提取为配置项

2. **日志增强**
   - 记录更详细的操作日志，便于调试

3. **统计功能**
   - 记录投递成功率、失败原因等

## 十、总结

这个脚本的核心思想是：
1. **状态持久化**：通过GM存储实现跨页面状态恢复
2. **异步流程控制**：使用Promise和async/await管理复杂流程
3. **容错机制**：多层备用方案确保脚本稳定运行
4. **用户控制**：提供开始/停止功能，用户可随时中断

整个流程是一个"状态保存 → 页面跳转 → 状态恢复 → 继续执行"的循环，通过GM存储作为桥梁，实现了跨页面的自动化操作。

