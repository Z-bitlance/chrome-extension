// ==UserScript==
// @name         Boss直聘批量投递助手
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  自动批量投递Boss直聘简历
// @author       You
// @match        https://www.zhipin.com/web/geek/jobs*
// @match        https://www.zhipin.com/job_detail/*
// @match        https://www.zhipin.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=zhipin.com
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    // 状态管理
    let isRunning = false;
    let currentIndex = 0;
    let jobList = [];
    let scrollInterval = null;
    let controlPanel = null;

    // 初始化
    function init() {
        console.log('[Boss直聘批量投递] 脚本开始初始化...');
        console.log('[Boss直聘批量投递] 当前URL:', window.location.href);
        console.log('[Boss直聘批量投递] 页面状态:', document.readyState);
        
        // 等待页面内容加载
        waitForPageReady().then(() => {
            console.log('[Boss直聘批量投递] 页面内容已加载');
            
            // 恢复状态
            restoreState();
            
            // 创建控制面板
            createControlPanel();
            
            // 如果正在运行且当前在详情页，继续处理
            if (isRunning && window.location.href.includes('/job_detail/')) {
                setTimeout(() => {
                    applyCurrentJob();
                }, 2000);
            }
        }).catch(error => {
            console.error('[Boss直聘批量投递] 初始化失败:', error);
            // 即使失败也尝试创建控制面板
            setTimeout(() => {
                createControlPanel();
            }, 2000);
        });
    }
    
    // 等待页面准备就绪（针对SPA应用）
    function waitForPageReady() {
        return new Promise((resolve) => {
            // 如果页面已经加载完成
            if (document.readyState === 'complete' && document.body) {
                // 再等待一下，确保内容渲染完成
                setTimeout(resolve, 500);
                return;
            }
            
            // 等待DOMContentLoaded
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => {
                    setTimeout(resolve, 500);
                });
            } else {
                // 等待body存在
                const checkBody = setInterval(() => {
                    if (document.body) {
                        clearInterval(checkBody);
                        setTimeout(resolve, 500);
                    }
                }, 100);
                
                // 超时保护
                setTimeout(() => {
                    clearInterval(checkBody);
                    resolve();
                }, 5000);
            }
        });
    }

    // 从存储恢复状态
    function restoreState() {
        try {
            isRunning = GM_getValue('isRunning', false);
            currentIndex = GM_getValue('currentIndex', 0);
            jobList = GM_getValue('jobList', []);
        } catch (error) {
            console.error('恢复状态失败:', error);
        }
    }

    // 保存状态到存储
    function saveState() {
        try {
            GM_setValue('isRunning', isRunning);
            GM_setValue('currentIndex', currentIndex);
            GM_setValue('jobList', jobList);
        } catch (error) {
            console.error('保存状态失败:', error);
        }
    }

    // 清除状态
    function clearState() {
        try {
            GM_deleteValue('isRunning');
            GM_deleteValue('currentIndex');
            GM_deleteValue('jobList');
        } catch (error) {
            console.error('清除状态失败:', error);
        }
    }

    // 创建控制面板
    function createControlPanel() {
        // 如果已存在，先移除
        const existing = document.getElementById('boss-auto-apply-panel');
        if (existing) {
            existing.remove();
        }

        // 创建面板容器
        controlPanel = document.createElement('div');
        controlPanel.id = 'boss-auto-apply-panel';
        controlPanel.innerHTML = `
            <div class="boss-panel-header">
                <h3>Boss直聘批量投递</h3>
                <button class="boss-panel-close" id="boss-panel-close-btn">×</button>
            </div>
            <div class="boss-panel-body">
                <div class="boss-status-section">
                    <div class="boss-status-item">
                        <span class="boss-label">状态:</span>
                        <span id="boss-status" class="boss-value">就绪</span>
                    </div>
                    <div class="boss-status-item">
                        <span class="boss-label">进度:</span>
                        <span id="boss-progress" class="boss-value">-</span>
                    </div>
                    <div class="boss-status-item">
                        <span class="boss-label">消息:</span>
                        <span id="boss-message" class="boss-value">等待开始</span>
                    </div>
                </div>
                <div class="boss-controls">
                    <button id="boss-start-btn" class="boss-btn boss-btn-primary">开始投递</button>
                    <button id="boss-stop-btn" class="boss-btn boss-btn-secondary" disabled>停止</button>
                </div>
                <div class="boss-log-section">
                    <h4>操作日志:</h4>
                    <div id="boss-log" class="boss-log-content"></div>
                </div>
            </div>
        `;

        // 添加样式
        if (!document.getElementById('boss-auto-apply-styles')) {
            const style = document.createElement('style');
            style.id = 'boss-auto-apply-styles';
            style.textContent = `
                #boss-auto-apply-panel {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    width: 350px;
                    background: white;
                    border-radius: 8px;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                    z-index: 10000;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
                    font-size: 14px;
                }
                .boss-panel-header {
                    background: #00d4aa;
                    color: white;
                    padding: 15px;
                    border-radius: 8px 8px 0 0;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .boss-panel-header h3 {
                    margin: 0;
                    font-size: 16px;
                    font-weight: 600;
                }
                .boss-panel-close {
                    background: none;
                    border: none;
                    color: white;
                    font-size: 24px;
                    cursor: pointer;
                    padding: 0;
                    width: 24px;
                    height: 24px;
                    line-height: 24px;
                }
                .boss-panel-close:hover {
                    opacity: 0.8;
                }
                .boss-panel-body {
                    padding: 15px;
                }
                .boss-status-section {
                    margin-bottom: 15px;
                }
                .boss-status-item {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 8px;
                    align-items: center;
                }
                .boss-status-item:last-child {
                    margin-bottom: 0;
                }
                .boss-label {
                    font-weight: 500;
                    color: #666;
                }
                .boss-value {
                    color: #333;
                    font-weight: 500;
                }
                .boss-value.running {
                    color: #00d4aa;
                }
                .boss-value.stopped {
                    color: #999;
                }
                .boss-value.success {
                    color: #52c41a;
                }
                .boss-value.error {
                    color: #ff4d4f;
                }
                .boss-controls {
                    display: flex;
                    gap: 10px;
                    margin-bottom: 15px;
                }
                .boss-btn {
                    flex: 1;
                    padding: 10px 20px;
                    border: none;
                    border-radius: 6px;
                    font-size: 14px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.3s;
                }
                .boss-btn-primary {
                    background: #00d4aa;
                    color: white;
                }
                .boss-btn-primary:hover:not(:disabled) {
                    background: #00b894;
                }
                .boss-btn-primary:disabled {
                    background: #ccc;
                    cursor: not-allowed;
                }
                .boss-btn-secondary {
                    background: #ff4d4f;
                    color: white;
                }
                .boss-btn-secondary:hover:not(:disabled) {
                    background: #ff7875;
                }
                .boss-btn-secondary:disabled {
                    background: #ccc;
                    cursor: not-allowed;
                }
                .boss-log-section h4 {
                    margin: 0 0 10px 0;
                    font-size: 13px;
                    color: #333;
                }
                .boss-log-content {
                    max-height: 120px;
                    overflow-y: auto;
                    font-size: 12px;
                    color: #666;
                    background: #f9f9f9;
                    padding: 10px;
                    border-radius: 4px;
                    font-family: 'Courier New', monospace;
                }
                .boss-log-entry {
                    margin-bottom: 5px;
                    line-height: 1.5;
                }
                .boss-log-entry:last-child {
                    margin-bottom: 0;
                }
            `;
            document.head.appendChild(style);
        }

        // 添加到页面
        try {
            if (!document.body) {
                console.error('[Boss直聘批量投递] document.body不存在，等待...');
                setTimeout(() => {
                    if (document.body) {
                        document.body.appendChild(controlPanel);
                        bindEvents();
                        updateUI();
                        console.log('[Boss直聘批量投递] 控制面板创建成功');
                    } else {
                        console.error('[Boss直聘批量投递] 无法创建控制面板：document.body仍然不存在');
                    }
                }, 1000);
            } else {
                document.body.appendChild(controlPanel);
                bindEvents();
                updateUI();
                console.log('[Boss直聘批量投递] 控制面板创建成功');
            }
        } catch (error) {
            console.error('[Boss直聘批量投递] 创建控制面板失败:', error);
        }
    }
    
    // 绑定事件
    function bindEvents() {
        try {
            const startBtn = document.getElementById('boss-start-btn');
            const stopBtn = document.getElementById('boss-stop-btn');
            const closeBtn = document.getElementById('boss-panel-close-btn');
            
            if (startBtn) {
                startBtn.addEventListener('click', startBatchApply);
            } else {
                console.error('[Boss直聘批量投递] 找不到开始按钮');
            }
            
            if (stopBtn) {
                stopBtn.addEventListener('click', stopBatchApply);
            } else {
                console.error('[Boss直聘批量投递] 找不到停止按钮');
            }
            
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    const panel = document.getElementById('boss-auto-apply-panel');
                    if (panel) {
                        panel.style.display = 'none';
                    }
                });
            }
        } catch (error) {
            console.error('[Boss直聘批量投递] 绑定事件失败:', error);
        }
    }

    // 更新UI状态
    function updateUI() {
        const statusEl = document.getElementById('boss-status');
        const progressEl = document.getElementById('boss-progress');
        const startBtn = document.getElementById('boss-start-btn');
        const stopBtn = document.getElementById('boss-stop-btn');

        if (statusEl) {
            if (isRunning) {
                statusEl.textContent = '运行中';
                statusEl.className = 'boss-value running';
                startBtn.disabled = true;
                stopBtn.disabled = false;
            } else {
                statusEl.textContent = '就绪';
                statusEl.className = 'boss-value';
                startBtn.disabled = false;
                stopBtn.disabled = true;
            }
        }

        if (progressEl && jobList.length > 0) {
            progressEl.textContent = `${currentIndex + 1}/${jobList.length}`;
        }
    }

    // 添加日志
    function addLog(message) {
        const logEl = document.getElementById('boss-log');
        if (!logEl) return;

        const time = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.className = 'boss-log-entry';
        logEntry.textContent = `[${time}] ${message}`;
        logEl.appendChild(logEntry);
        logEl.scrollTop = logEl.scrollHeight;

        // 限制日志条数
        const maxLogs = 50;
        while (logEl.children.length > maxLogs) {
            logEl.removeChild(logEl.firstChild);
        }
    }

    // 更新消息
    function updateMessage(message, type = 'info') {
        const messageEl = document.getElementById('boss-message');
        if (messageEl) {
            messageEl.textContent = message;
            messageEl.className = `boss-value ${type}`;
            setTimeout(() => {
                messageEl.className = 'boss-value';
            }, type === 'error' || type === 'success' ? 3000 : 1000);
        }
        addLog(message);
    }

    // 开始批量投递
    async function startBatchApply() {
        if (isRunning) return;

        isRunning = true;
        currentIndex = 0;
        jobList = [];
        saveState();
        updateUI();

        const currentUrl = window.location.href;

        // 判断当前是在岗位列表页还是详情页
        if (currentUrl.includes('/job_detail/')) {
            // 在详情页，先投递当前岗位
            updateMessage('在详情页，开始投递当前岗位...', 'info');
            await applyCurrentJob();
        } else {
            // 在列表页，开始批量投递流程
            updateMessage('开始批量投递流程...', 'info');
            await batchApplyFromList();
        }
    }

    // 从列表页开始批量投递
    async function batchApplyFromList() {
        try {
            updateMessage('正在加载岗位列表...', 'info');
            
            // 1. 滚动加载更多岗位
            await loadMoreJobs();
            
            // 2. 获取所有岗位链接
            jobList = getJobLinks();
            
            if (jobList.length === 0) {
                updateMessage('未找到岗位列表', 'error');
                stopBatchApply();
                return;
            }
            
            updateMessage(`找到 ${jobList.length} 个岗位，开始投递...`, 'info');
            saveState();
            
            // 3. 逐个处理岗位
            await processJobs();
        } catch (error) {
            console.error('批量投递出错:', error);
            updateMessage(`出错: ${error.message}`, 'error');
            stopBatchApply();
        }
    }

    // 滚动加载更多岗位
    async function loadMoreJobs() {
        return new Promise((resolve) => {
            let lastHeight = 0;
            let stableCount = 0;
            const maxStableCount = 3;
            
            updateMessage('正在滚动加载更多岗位...', 'info');
            
            scrollInterval = setInterval(() => {
                if (!isRunning) {
                    clearInterval(scrollInterval);
                    resolve();
                    return;
                }

                window.scrollTo(0, document.body.scrollHeight);
                
                const currentHeight = document.body.scrollHeight;
                
                if (currentHeight === lastHeight) {
                    stableCount++;
                    if (stableCount >= maxStableCount) {
                        clearInterval(scrollInterval);
                        scrollInterval = null;
                        // 滚动回顶部
                        window.scrollTo(0, 0);
                        updateMessage('岗位列表加载完成', 'success');
                        setTimeout(resolve, 1000);
                    }
                } else {
                    stableCount = 0;
                    lastHeight = currentHeight;
                }
            }, 1000);
        });
    }

    // 获取所有岗位链接
    function getJobLinks() {
        const links = [];
        
        // 使用XPath查找岗位列表容器
        const xpath = '/html/body/div[1]/div[2]/div[3]/div/div/div[1]/ul';
        const result = document.evaluate(
            xpath,
            document,
            null,
            XPathResult.FIRST_ORDERED_NODE_TYPE,
            null
        );
        
        const container = result.singleNodeValue;
        if (!container) {
            // 尝试备用选择器
            const altContainer = document.querySelector('.job-list-box ul, .job-list ul, ul[class*="job"]');
            if (altContainer) {
                const jobLinks = altContainer.querySelectorAll('a[href*="/job_detail/"]');
                jobLinks.forEach(link => {
                    if (link.href && !links.includes(link.href)) {
                        links.push(link.href);
                    }
                });
            }
            return links;
        }
        
        // 查找所有岗位链接
        const jobLinks = container.querySelectorAll('a[href*="/job_detail/"]');
        jobLinks.forEach(link => {
            if (link.href && !links.includes(link.href)) {
                links.push(link.href);
            }
        });
        
        return links;
    }

    // 处理所有岗位
    async function processJobs() {
        for (let i = currentIndex; i < jobList.length && isRunning; i++) {
            currentIndex = i;
            saveState();
            updateUI();
            
            const jobUrl = jobList[i];
            
            updateMessage(`正在处理第 ${i + 1}/${jobList.length} 个岗位`, 'info');
            
            // 打开岗位详情页
            window.location.href = jobUrl;
            
            // 注意：页面跳转后，脚本会重新加载，状态会从storage恢复
            // 在详情页的init函数中会继续处理
            return; // 退出，等待页面跳转后重新加载脚本
        }
        
        if (isRunning) {
            updateMessage('所有岗位已处理完成！', 'success');
        }
        stopBatchApply();
    }

    // 继续处理（在详情页投递后调用）
    async function continueProcessing() {
        await sleep(2000); // 等待投递完成
        
        // 检查是否还有更多岗位
        if (currentIndex < jobList.length - 1 && isRunning) {
            currentIndex++;
            saveState();
            updateUI();
            
            // 跳转到下一个岗位
            const nextJobUrl = jobList[currentIndex];
            updateMessage(`跳转到下一个岗位 (${currentIndex + 1}/${jobList.length})`, 'info');
            window.location.href = nextJobUrl;
        } else {
            // 所有岗位处理完成
            if (isRunning) {
                updateMessage('所有岗位已处理完成！', 'success');
            }
            stopBatchApply();
        }
    }

    // 投递当前岗位
    async function applyCurrentJob() {
        try {
            // 等待页面完全加载
            await waitForPageLoad();
            await sleep(1000);
            
            updateMessage('正在查找投递按钮...', 'info');
            
            // 等待投递按钮出现
            const applyButton = await waitForElement('/html/body/div[1]/div[2]/div[1]/div/div/div[1]/div[3]/div[1]/div/a', 10000);
            
            if (!applyButton) {
                // 尝试多个备用选择器
                const selectors = [
                    'a[ka="job-detail-top-resume"]',
                    '.btn-startchat',
                    '.apply-btn',
                    'a.btn-primary',
                    '.job-op a',
                    'a[href*="resume"]'
                ];
                
                let altButton = null;
                for (const selector of selectors) {
                    altButton = document.querySelector(selector);
                    if (altButton && altButton.textContent && 
                        (altButton.textContent.includes('立即沟通') || 
                         altButton.textContent.includes('投递简历') ||
                         altButton.textContent.includes('立即投递'))) {
                        break;
                    }
                    altButton = null;
                }
                
                if (altButton) {
                    updateMessage('找到投递按钮（备用选择器）', 'info');
                    altButton.click();
                    updateMessage('已投递', 'success');
                    await sleep(1500);
                    await handleConfirmDialog();
                    await continueProcessing();
                    return;
                }
                
                updateMessage('未找到投递按钮，跳过', 'error');
                await continueProcessing();
                return;
            }
            
            // 检查按钮是否可点击（不是"已投递"状态）
            const buttonText = applyButton.textContent.trim();
            if (buttonText.includes('已投递') || buttonText.includes('已沟通') || buttonText.includes('已申请')) {
                updateMessage('该岗位已投递，跳过', 'info');
                await continueProcessing();
                return;
            }
            
            // 点击投递按钮
            applyButton.click();
            updateMessage('已点击投递按钮', 'info');
            
            // 等待可能的弹窗或确认
            await sleep(1500);
            await handleConfirmDialog();
            
            updateMessage('投递成功', 'success');
            
            // 继续处理下一个岗位
            await continueProcessing();
            
        } catch (error) {
            console.error('投递出错:', error);
            updateMessage(`投递出错: ${error.message}`, 'error');
            await continueProcessing();
        }
    }

    // 处理确认弹窗
    async function handleConfirmDialog() {
        try {
            // 等待弹窗出现
            await sleep(500);
            
            // 查找确认按钮
            const confirmSelectors = [
                '.btn-confirm',
                '.btn-primary',
                'button[type="button"]',
                '.modal-footer button',
                '.dialog-footer button'
            ];
            
            for (const selector of confirmSelectors) {
                const buttons = document.querySelectorAll(selector);
                for (const btn of buttons) {
                    const text = btn.textContent.trim();
                    if (text.includes('确认') || text.includes('确定') || text.includes('发送') || text.includes('提交')) {
                        btn.click();
                        await sleep(1000);
                        return;
                    }
                }
            }
        } catch (error) {
            // 忽略弹窗处理错误
        }
    }

    // 等待元素出现
    function waitForElement(xpath, timeout = 5000) {
        return new Promise((resolve) => {
            const startTime = Date.now();
            
            const checkElement = () => {
                if (!isRunning) {
                    resolve(null);
                    return;
                }
                
                const result = document.evaluate(
                    xpath,
                    document,
                    null,
                    XPathResult.FIRST_ORDERED_NODE_TYPE,
                    null
                );
                
                const element = result.singleNodeValue;
                
                if (element) {
                    resolve(element);
                } else if (Date.now() - startTime < timeout) {
                    setTimeout(checkElement, 200);
                } else {
                    resolve(null);
                }
            };
            
            checkElement();
        });
    }

    // 等待页面加载完成
    function waitForPageLoad() {
        return new Promise((resolve) => {
            if (document.readyState === 'complete') {
                setTimeout(resolve, 500);
            } else {
                window.addEventListener('load', () => {
                    setTimeout(resolve, 500);
                });
            }
        });
    }

    // 停止批量投递
    async function stopBatchApply() {
        isRunning = false;
        if (scrollInterval) {
            clearInterval(scrollInterval);
            scrollInterval = null;
        }
        clearState();
        updateMessage('已停止', 'info');
        updateUI();
    }

    // 工具函数：延迟
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // 页面加载完成后初始化
    console.log('[Boss直聘批量投递] 脚本已加载');
    
    // 立即尝试初始化
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            console.log('[Boss直聘批量投递] DOMContentLoaded触发');
            init();
        });
    } else {
        console.log('[Boss直聘批量投递] 立即初始化');
        init();
    }
    
    // 监听页面变化（针对SPA应用）
    let lastUrl = window.location.href;
    const urlCheckInterval = setInterval(() => {
        if (window.location.href !== lastUrl) {
            lastUrl = window.location.href;
            console.log('[Boss直聘批量投递] URL变化，重新初始化:', lastUrl);
            setTimeout(() => {
                init();
            }, 1000);
        }
    }, 1000);
    
    // 页面卸载时清理
    window.addEventListener('beforeunload', () => {
        clearInterval(urlCheckInterval);
    });

})();


