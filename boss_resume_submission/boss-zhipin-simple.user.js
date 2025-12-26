// ==UserScript==
// @name         Boss直聘批量投递助手（极简学习版）
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  极简版本 - 用于学习和理解批量投递原理
// @author       You
// @match        https://www.zhipin.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=zhipin.com
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    console.log('[Boss直聘批量投递] 极简版脚本开始执行');

    // ==================== 状态管理 ====================
    let isRunning = false;                    // 是否正在运行
    let appliedJobs = new Set();              // 已投递的岗位URL集合（用于去重）
    let menuLogList = [];                     // 菜单日志列表

    // ==================== 存储管理 ====================
    
    /**
     * 从存储恢复状态
     * 页面跳转后脚本会重新加载，需要从GM存储恢复已投递的岗位列表
     */
    function restoreState() {
        try {
            isRunning = GM_getValue('isRunning', false);
            const appliedJobsArray = GM_getValue('appliedJobs', []);
            appliedJobs = new Set(appliedJobsArray);
            console.log(`恢复状态: 运行中=${isRunning}, 已投递=${appliedJobs.size}个`);
        } catch (error) {
            console.error('恢复状态失败:', error);
        }
    }

    /**
     * 保存状态到存储
     * 每次投递后保存，确保页面跳转后不丢失
     */
    function saveState() {
        try {
            GM_setValue('isRunning', isRunning);
            GM_setValue('appliedJobs', Array.from(appliedJobs));
        } catch (error) {
            console.error('保存状态失败:', error);
        }
    }

    /**
     * 清除状态
     * 停止时清除所有存储的状态
     */
    function clearState() {
        try {
            GM_deleteValue('isRunning');
            GM_deleteValue('appliedJobs');
            appliedJobs.clear();
        } catch (error) {
            console.error('清除状态失败:', error);
        }
    }

    // ==================== 工具函数 ====================
    
    /**
     * 随机延迟
     * @param {number} base - 基础延迟时间（毫秒）
     * @param {number} variance - 变化范围（毫秒）
     * @returns {Promise} 延迟Promise
     */
    function randomDelay(base, variance) {
        const delay = base + Math.random() * variance;
        return new Promise(resolve => setTimeout(resolve, delay));
    }

    /**
     * 检查元素是否在视口内可见
     * @param {HTMLElement} element - 要检查的元素
     * @param {number} threshold - 可见比例阈值（0-1），默认0.5表示至少50%可见
     * @returns {boolean} 是否可见
     */
    function isElementInViewport(element, threshold = 0.5) {
        if (!element) return false;
        
        // 获取元素的位置和大小
        const rect = element.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        const windowWidth = window.innerWidth;
        
        // 计算元素在视口中的可见区域
        const visibleTop = Math.max(0, rect.top);
        const visibleBottom = Math.min(windowHeight, rect.bottom);
        const visibleLeft = Math.max(0, rect.left);
        const visibleRight = Math.min(windowWidth, rect.right);
        
        const visibleHeight = Math.max(0, visibleBottom - visibleTop);
        const visibleWidth = Math.max(0, visibleRight - visibleLeft);
        const elementHeight = rect.height;
        const elementWidth = rect.width;
        
        // 计算可见比例
        const visibleRatio = (visibleHeight * visibleWidth) / (elementHeight * elementWidth);
        
        // 检查元素样式（是否隐藏）
        const style = window.getComputedStyle(element);
        if (style.display === 'none' || 
            style.visibility === 'hidden' || 
            parseFloat(style.opacity) < 0.1) {
            return false;
        }
        
        return visibleRatio >= threshold;
    }

    // ==================== 点击函数 ====================
    
    /**
     * 在元素区域内随机位置点击
     * @param {HTMLElement} element - 要点击的元素
     * @param {Object} options - 配置选项
     * @returns {Object} 点击位置 {x, y}
     */
    async function randomClick(element, options = {}) {
        const {
            randomOffset = 0.3,  // 随机偏移范围（0.3表示中心60%区域）
            checkVisibility = true // 是否检查可见性
        } = options;
        
        // 1. 检查元素是否可见
        if (checkVisibility && !isElementInViewport(element)) {
            // 如果不可见，滚动到可见位置
            element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
            await randomDelay(500, 300);
        }
        
        // 2. 获取元素位置和大小
        const rect = element.getBoundingClientRect();
        
        // 3. 计算随机点击位置（在元素中心60%区域内）
        // randomOffset=0.3 表示：中心区域 = 0.3 到 0.7（共40%宽度）
        const x = rect.left + rect.width * (randomOffset + Math.random() * (1 - randomOffset * 2));
        const y = rect.top + rect.height * (randomOffset + Math.random() * (1 - randomOffset * 2));
        
        // 4. 触发完整的事件序列（模拟真实点击）
        // mouseover - 鼠标悬停
        element.dispatchEvent(new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y
        }));
        
        await randomDelay(100, 100); // 悬停时间
        
        // mousedown - 鼠标按下
        element.dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0,
            buttons: 1
        }));
        
        await randomDelay(50, 50); // 按下时间
        
        // mouseup - 鼠标释放
        element.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0,
            buttons: 0
        }));
        
        await randomDelay(20, 30);
        
        // click - 点击事件
        element.dispatchEvent(new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0
        }));
        
        // 5. 也调用原生的click方法（确保触发）
        element.click();
        
        return { x, y };
    }

    // ==================== 岗位处理 ====================
    
    /**
     * 获取当前屏幕内可见的未投递岗位链接
     * @returns {Object} {links: Array, linkElements: Array}
     */
    function getVisibleJobLinks() {
        const links = [];
        const linkElements = [];

        // 方法1: 使用XPath查找岗位列表容器
        const xpath = '/html/body/div[1]/div[2]/div[3]/div/div/div[1]/ul';
        const result = document.evaluate(
            xpath,
            document,
            null,
            XPathResult.FIRST_ORDERED_NODE_TYPE,
            null
        );

        const container = result.singleNodeValue;
        
        // 方法2: 如果XPath失败，使用CSS选择器（备用方案）
        if (!container) {
            const altContainer = document.querySelector('.job-list-box ul, .job-list ul, ul[class*="job"]');
            if (altContainer) {
                const jobLinks = altContainer.querySelectorAll('a[href*="/job_detail/"]');
                jobLinks.forEach(link => {
                    // 检查：1) 有href 2) 未投递过 3) 可见
                    if (link.href && 
                        !appliedJobs.has(link.href) && 
                        isElementInViewport(link, 0.5)) {
                        links.push(link.href);
                        linkElements.push(link);
                    }
                });
            }
            return { links, linkElements };
        }

        // 查找所有岗位链接
        const jobLinks = container.querySelectorAll('a[href*="/job_detail/"]');
        jobLinks.forEach(link => {
            if (link.href && 
                !appliedJobs.has(link.href) && 
                isElementInViewport(link, 0.5)) { // 至少50%可见
                links.push(link.href);
                linkElements.push(link);
            }
        });

        return { links, linkElements };
    }

    /**
     * 向下滚动（模拟人类滚动）
     * 每次滚动80%屏幕高度，分15步渐进滚动
     */
    async function scrollDown() {
        const currentScrollY = window.scrollY;
        const scrollDistance = window.innerHeight * 0.8; // 滚动80%屏幕高度
        const targetScrollY = currentScrollY + scrollDistance;
        const maxScrollY = document.body.scrollHeight - window.innerHeight;
        const finalScrollY = Math.min(targetScrollY, maxScrollY);
        
        // 渐进式滚动（分15步）
        const steps = 15;
        const stepDistance = (finalScrollY - currentScrollY) / steps;
        const stepDuration = (500 + Math.random() * 500) / steps; // 总时间0.5-1秒
        
        for (let i = 1; i <= steps; i++) {
            if (!isRunning) break;
            const scrollY = currentScrollY + stepDistance * i;
            window.scrollTo(0, scrollY);
            await randomDelay(stepDuration, stepDuration * 0.2);
        }
    }

    /**
     * 从列表页开始批量投递
     * 核心逻辑：逐屏处理可见岗位
     */
    async function batchApplyFromList() {
        try {
            updateMessage('开始逐屏处理岗位...', 'info');
            
            let totalApplied = 0;
            let noNewJobsCount = 0; // 连续没有新岗位的次数
            const maxNoNewJobsCount = 3; // 连续3次没有新岗位则认为完成
            
            // 主循环：获取屏幕内岗位 -> 投递 -> 滚动 -> 重复
            while (isRunning) {
                // 步骤1: 获取当前屏幕内可见的未投递岗位
                const { links, linkElements } = getVisibleJobLinks();
                
                if (links.length === 0) {
                    // 没有新岗位
                    noNewJobsCount++;
                    updateMessage(`当前屏幕无新岗位 (${noNewJobsCount}/${maxNoNewJobsCount})`, 'info');
                    
                    if (noNewJobsCount >= maxNoNewJobsCount) {
                        // 连续3次没有新岗位，完成
                        updateMessage(`所有岗位已处理完成！共投递 ${totalApplied} 个岗位`, 'success');
                        stopBatchApply();
                        return;
                    }
                    
                    // 向下滚动，加载更多岗位
                    await scrollDown();
                    await randomDelay(1000, 500);
                    continue;
                }
                
                // 重置计数器
                noNewJobsCount = 0;
                updateMessage(`当前屏幕找到 ${links.length} 个岗位，开始投递...`, 'info');
                
                // 步骤2: 处理当前屏幕内的岗位
                for (let i = 0; i < links.length && isRunning; i++) {
                    const jobUrl = links[i];
                    const linkElement = linkElements[i];
                    
                    totalApplied++;
                    updateMessage(`正在处理第 ${totalApplied} 个岗位 (${i + 1}/${links.length})`, 'info');
                    
                    // 标记为已投递（避免重复）
                    appliedJobs.add(jobUrl);
                    saveState();
                    
                    // 步骤3: 点击链接跳转到详情页
                    const currentUrl = window.location.href;
                    
                    if (linkElement && isElementInViewport(linkElement)) {
                        // 通过点击跳转（更自然）
                        await randomClick(linkElement, {
                            checkVisibility: false,
                            randomOffset: 0.3
                        });
                        
                        // 等待页面跳转（最多1.5秒）
                        let waitCount = 0;
                        while (waitCount < 15 && window.location.href === currentUrl && isRunning) {
                            await randomDelay(100, 0);
                            waitCount++;
                        }
                        
                        // 如果页面没有跳转，使用URL跳转（备用方案）
                        if (window.location.href === currentUrl) {
                            window.location.href = jobUrl;
                        }
                    } else {
                        // 如果找不到链接元素，直接使用URL跳转
                        window.location.href = jobUrl;
                    }
                    
                    // 页面跳转后脚本会重新加载，在详情页继续处理
                    return;
                }
                
                // 步骤4: 当前屏幕的岗位处理完成后，向下滚动
                updateMessage('当前屏幕岗位处理完成，向下滚动...', 'info');
                await scrollDown();
                await randomDelay(1500, 1000); // 等待新内容加载
            }
        } catch (error) {
            console.error('批量投递出错:', error);
            updateMessage(`出错: ${error.message}`, 'error');
            stopBatchApply();
        }
    }

    /**
     * 投递当前岗位（在详情页调用）
     */
    async function applyCurrentJob() {
        try {
            await waitForPageLoad();
            await randomDelay(1000, 500); // 等待页面加载

            updateMessage('正在查找投递按钮...', 'info');

            // 等待投递按钮出现（使用XPath）
            const applyButton = await waitForElement('/html/body/div[1]/div[2]/div[1]/div/div/div[1]/div[3]/div[1]/div/a', 10000);

            if (!applyButton) {
                // 尝试备用选择器
                const selectors = [
                    'a[ka="job-detail-top-resume"]',
                    '.btn-startchat',
                    '.apply-btn',
                    'a.btn-primary'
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

                if (altButton && isElementInViewport(altButton)) {
                    updateMessage('找到投递按钮（备用选择器）', 'info');
                    await randomClick(altButton);
                    updateMessage('已投递', 'success');
                    await randomDelay(1500, 500);
                    await handleConfirmDialog();
                    await continueProcessing();
                    return;
                }

                updateMessage('未找到投递按钮，跳过', 'error');
                await continueProcessing();
                return;
            }

            // 检查按钮状态（是否已投递）
            const buttonText = applyButton.textContent.trim();
            if (buttonText.includes('已投递') || buttonText.includes('已沟通') || buttonText.includes('已申请')) {
                updateMessage('该岗位已投递，跳过', 'info');
                await continueProcessing();
                return;
            }

            // 点击投递按钮（随机位置）
            updateMessage('正在点击投递按钮...', 'info');
            await randomClick(applyButton, {
                checkVisibility: true,
                randomOffset: 0.3
            });
            
            updateMessage('已点击投递按钮', 'info');
            await randomDelay(1500, 500);
            await handleConfirmDialog();
            updateMessage('投递成功', 'success');
            await continueProcessing();

        } catch (error) {
            console.error('投递出错:', error);
            updateMessage(`投递出错: ${error.message}`, 'error');
            await continueProcessing();
        }
    }

    /**
     * 处理确认弹窗
     */
    async function handleConfirmDialog() {
        try {
            await randomDelay(500, 300);

            const confirmSelectors = [
                '.btn-confirm',
                '.btn-primary',
                'button[type="button"]',
                '.modal-footer button'
            ];

            for (const selector of confirmSelectors) {
                const buttons = document.querySelectorAll(selector);
                for (const btn of buttons) {
                    if (!isElementInViewport(btn)) continue;
                    
                    const text = btn.textContent.trim();
                    if (text.includes('确认') || text.includes('确定') || text.includes('发送') || text.includes('提交')) {
                        await randomClick(btn, {
                            checkVisibility: false,
                            randomOffset: 0.3
                        });
                        await randomDelay(1000, 500);
                        return;
                    }
                }
            }
        } catch (error) {
            // 忽略错误
        }
    }

    /**
     * 继续处理（投递完成后调用）
     * 返回列表页，继续处理下一个岗位
     */
    async function continueProcessing() {
        await randomDelay(2000, 1000); // 2-3秒随机延迟

        if (!isRunning) {
            stopBatchApply();
            return;
        }

        // 返回列表页
        if (window.history.length > 1) {
            window.history.back();
            await waitForPageLoad();
            await randomDelay(1000, 500);
            
            // 继续批量投递流程
            await batchApplyFromList();
        } else {
            // 如果没有历史记录，跳转到列表页
            const listUrl = window.location.href.split('/job_detail/')[0] || 'https://www.zhipin.com/web/geek/jobs';
            window.location.href = listUrl;
        }
    }

    /**
     * 等待元素出现
     * @param {string} xpath - XPath表达式
     * @param {number} timeout - 超时时间（毫秒）
     * @returns {Promise<HTMLElement|null>} 找到的元素或null
     */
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

    /**
     * 等待页面加载完成
     */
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
    
    /**
     * 等待页面加载完成（不跳转）
     */
    function navigateByClickNoRedirect(url) {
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
    // ==================== UI控制 ====================
    
    /**
     * 创建控制面板
     */
    function createPanel() {
        const existing = document.getElementById('boss-auto-apply-panel');
        if (existing) {
            return;
        }

        if (!document.body) {
            setTimeout(createPanel, 500);
            return;
        }

        const panel = document.createElement('div');
        panel.id = 'boss-auto-apply-panel';
        panel.innerHTML = `
            <div style="position: fixed; top: 20px; right: 20px; width: 350px; background: white; border: 2px solid #00d4aa; border-radius: 8px; padding: 0; box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 99999; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif; font-size: 14px;">
                <div style="background: #00d4aa; color: white; padding: 15px; border-radius: 6px 6px 0 0; display: flex; justify-content: space-between; align-items: center;">
                    <h3 style="margin: 0; font-size: 16px; font-weight: 600;">Boss直聘批量投递（极简版）</h3>
                    <button id="boss-close-btn" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer; padding: 0; width: 24px; height: 24px; line-height: 24px;">×</button>
                </div>
                <div style="padding: 15px;">
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px; align-items: center;">
                            <span style="font-weight: 500; color: #666;">状态:</span>
                            <span id="boss-status" style="color: #333; font-weight: 500;">就绪</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px; align-items: center;">
                            <span style="font-weight: 500; color: #666;">已投递:</span>
                            <span id="boss-progress" style="color: #333; font-weight: 500;">0</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 500; color: #666;">消息:</span>
                            <span id="boss-message" style="color: #333; font-weight: 500; font-size: 12px;">等待开始</span>
                        </div>
                    </div>
                    <div style="display: flex; gap: 10px; margin-bottom: 15px;">
                        <button id="boss-start-btn" style="flex: 1; padding: 10px 20px; background: #00d4aa; color: white; border: none; border-radius: 6px; font-size: 14px; font-weight: 500; cursor: pointer;">开始投递</button>
                        <button id="boss-start-no-redirect-btn" style="flex: 1; padding: 10px 20px; background: #808080; color: white; border: none; border-radius: 6px; font-size: 14px; font-weight: 500; cursor: pointer;">开始投递(不跳转)</button>
                        <button id="boss-stop-btn" style="flex: 1; padding: 10px 20px; background: #ff4d4f; color: white; border: none; border-radius: 6px; font-size: 14px; font-weight: 500; cursor: pointer; opacity: 0.5; cursor: not-allowed;" disabled>停止</button>
                    </div>
                    <div>
                        <h4 style="margin: 0 0 10px 0; font-size: 13px; color: #333;">操作日志:</h4>
                        <div id="boss-log" style="max-height: 120px; overflow-y: auto; font-size: 12px; color: #666; background: #f9f9f9; padding: 10px; border-radius: 4px; font-family: 'Courier New', monospace;"></div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(pcanel);

        // 绑定事件
        document.getElementById('boss-start-btn').addEventListener('click', startBatchApply);
        document.getElementById('boss-start-no-redirect-btn').addEventListener('click', startBatchApplyNoRedirect);
        document.getElementById('boss-stop-btn').addEventListener('click', stopBatchApply);
        document.getElementById('boss-close-btn').addEventListener('click', () => {
            panel.style.display = 'none';
        });

        updateUI();
    }

    /**
     * 更新UI状态
     */
    function updateUI() {
        const statusEl = document.getElementById('boss-status');
        const progressEl = document.getElementById('boss-progress');
        const startBtn = document.getElementById('boss-start-btn');
        const stopBtn = document.getElementById('boss-stop-btn');

        if (!statusEl || !progressEl || !startBtn || !stopBtn) return;

        if (isRunning) {
            statusEl.textContent = '运行中';
            statusEl.style.color = '#00d4aa';
            startBtn.disabled = true;
            startBtn.style.opacity = '0.5';
            startBtn.style.cursor = 'not-allowed';
            stopBtn.disabled = false;
            stopBtn.style.opacity = '1';
            stopBtn.style.cursor = 'pointer';
        } else {
            statusEl.textContent = '就绪';
            statusEl.style.color = '#333';
            startBtn.disabled = false;
            startBtn.style.opacity = '1';
            startBtn.style.cursor = 'pointer';
            stopBtn.disabled = true;
            stopBtn.style.opacity = '0.5';
            stopBtn.style.cursor = 'not-allowed';
        }

        progressEl.textContent = appliedJobs.size;
    }

    /**
     * 添加日志
     */
    function addLog(message) {
        const logEl = document.getElementById('boss-log');
        if (!logEl) return;

        const time = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.style.marginBottom = '5px';
        logEntry.style.lineHeight = '1.5';
        logEntry.textContent = `[${time}] ${message}`;
        menuLogList.push(logEntry);
        if (menuLogList.length > 50) {
            menuLogList.shift();
        }
        logEl.innerHTML = menuLogList.map(item => item.textContent).join('\n');
        logEl.scrollTop = logEl.scrollHeight;
    }

    /**
     * 更新消息
     */
    function updateMessage(message, type = 'info') {
        const messageEl = document.getElementById('boss-message');
        if (messageEl) {
            messageEl.textContent = message;
            if (type === 'success') {
                messageEl.style.color = '#52c41a';
            } else if (type === 'error') {
                messageEl.style.color = '#ff4d4f';
            } else {
                messageEl.style.color = '#333';
            }
        }
        addLog(message);
    }

    // ==================== 主流程 ====================
    
    /**
     * 开始批量投递
     */
    async function startBatchApply() {
        if (isRunning) return;

        isRunning = true;
        saveState();
        updateUI();
        updateMessage('开始批量投递...', 'info');

        const currentUrl = window.location.href;

        if (currentUrl.includes('/job_detail/')) {
            // 在详情页，投递当前岗位
            updateMessage('在详情页，开始投递当前岗位...', 'info');
            await randomDelay(2000, 1000); // 模拟阅读时间
            await applyCurrentJob();
        } else {
            // 在列表页，开始批量投递流程
            updateMessage('在列表页，开始逐屏批量投递流程...', 'info');
            await batchApplyFromList();
        }
    }

    /**
     * 停止批量投递
     */
    async function stopBatchApply() {
        isRunning = false;
        clearState();
        updateMessage('已停止', 'info');
        updateUI();
    }

    /**
     * 开始批量投递（不跳转）
     */

    /**
     * 调用链路
/html/body/div[1]/div[2]/div[3]/div/div/div[1]/ul/div[15]/div/li
document.querySelector("#wrap > div.page-jobs-main.is-scroll.is-fixed-filter > div.job-recommend-result > div > div > div.job-list-container > ul > div.card-area.has-flag.is-seen > div > li")
#wrap > div.page-jobs-main.is-scroll.is-fixed-filter > div.job-recommend-result > div > div > div.job-list-container > ul > div.card-area.has-flag.is-seen > div > li

/html/body/div[1]/div[2]/div[3]/div/div/div[2]/div[1]/div[1]/div[2]/a[2]
#wrap > div.page-jobs-main.is-scroll.is-fixed-filter > div.job-recommend-result > div > div > div.job-detail-container > div.job-detail-box > div.job-detail-header > div.job-detail-op.clearfix > a.op-btn.op-btn-chat

/html/body/div[11]/div[2]/div[3]/a[1]
<a data-v-45d85e5a="" href="javascript:;" class="default-btn cancel-btn">留在此页</a>
document.querySelector("body > div.greet-boss-dialog > div.greet-boss-container > div.greet-boss-footer > a.default-btn.cancel-btn")
body > div.greet-boss-dialog > div.greet-boss-container > div.greet-boss-footer > a.default-btn.cancel-btn
     */

    async function startBatchApplyNoRedirect() {
        let jobSet = new List();
        isRunning = true;
        saveState();
        updateUI();
        updateMessage('开始批量投递（不跳转）...', 'info');
        const jobList = document.querySelectorAll('li[class~="job-card-box"]');
        for (const job of jobList) {
            const jobLink = job.querySelector('a[href*="/job_detail/"]');
            if (jobLink) {
                jobSet.add({url: jobLink.href, element: job, completed: false});
            }
            await randomClick(job, {
                checkVisibility: false,
                randomOffset: 0.3
            });
            await randomDelay(1000, 500);
            console.log(job.href);
            await randomDelay(1000, 500);
            const concelBtn = document.querySelector('a[class~="cancel-btn"]');
            if (concelBtn) {
                await randomClick(concelBtn, {
                    checkVisibility: false,
                    randomOffset: 0.3
                });
                await randomDelay(1000, 500);
                jobSet.add({url: jobLink.href, element: job, completed: true});
            }
        }
    }

    // ==================== 初始化 ====================
    
    // 恢复状态
    restoreState();
    
    // 创建控制面板
    if (document.readyState === 'complete' && document.body) {
        setTimeout(createPanel, 500);
    } else if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(createPanel, 500);
        });
    } else {
        setTimeout(createPanel, 1000);
    }

    // 如果正在运行且当前在详情页，继续处理
    if (isRunning && window.location.href.includes('/job_detail/')) {
        setTimeout(async () => {
            await randomDelay(2000, 1000);
            await applyCurrentJob();
        }, 2000);
    }

    if (isRunning && window.location.href.includes('/geek/jobs')) {
        setTimeout(async () => {
            await randomDelay(2000, 1000);
            await batchApplyFromList();
        }, 2000);
    }

    console.log('[Boss直聘批量投递] 极简版脚本加载完成');

})()

// test scripts
// console.log(document.querySelectorAll('[class~="job-card-box"]'));
// const jobList = document.querySelectorAll('[class~="job-card-box"]');
// const jobLinks = [];
// for (const job of jobList) {
//     const jobLink = job.querySelector('a[href*="/job_detail/"]');
//     if (jobLink) {
//         jobLinks.push(jobLink.href);
//     }
// }
// console.log(jobLinks);

// const jobList = document.querySelectorAll('li[class~="job-card-box"]');
// const job =jobList[13];
// job.click();

const sendBtn = document.querySelector('a[class~="op-btn-chat"]');
console.log(sendBtn);
// const concelBtn = document.querySelector('a[class~="cancel-btn"]');
// concelBtn.click();