// ==UserScript==
// @name         Boss直聘批量投递助手（反检测优化版）
// @namespace    http://tampermonkey.net/
// @version      3.0.0
// @description  自动批量投递Boss直聘简历 - 集成反检测优化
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

    console.log('[Boss直聘批量投递] 脚本开始执行（反检测优化版）');

    // 状态管理
    let isRunning = false;
    let currentIndex = 0;
    let jobList = [];
    let scrollInterval = null;
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let appliedJobs = new Set(); // 已投递的岗位URL集合
    let userMouseMoved = false; // 用户是否移动了鼠标
    let lastUserMouseX = null;
    let lastUserMouseY = null;

    // 从存储恢复状态
    function restoreState() {
        try {
            isRunning = GM_getValue('isRunning', false);
            currentIndex = GM_getValue('currentIndex', 0);
            jobList = GM_getValue('jobList', []);
            const appliedJobsArray = GM_getValue('appliedJobs', []);
            appliedJobs = new Set(appliedJobsArray);
        } catch (error) {
            console.error('恢复状态失败:', error);
        }
    }

    // 保存状态
    function saveState() {
        try {
            GM_setValue('isRunning', isRunning);
            GM_setValue('currentIndex', currentIndex);
            GM_setValue('jobList', jobList);
            GM_setValue('appliedJobs', Array.from(appliedJobs));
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
            GM_deleteValue('appliedJobs');
            appliedJobs.clear();
        } catch (error) {
            console.error('清除状态失败:', error);
        }
    }

    // 工具函数：随机延迟
    function randomDelay(base, variance) {
        const delay = base + Math.random() * variance;
        return new Promise(resolve => setTimeout(resolve, delay));
    }

    // 工具函数：延迟
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // 检查元素是否在视口内可见
    function isElementInViewport(element, threshold = 0.5) {
        if (!element) return false;
        
        const rect = element.getBoundingClientRect();
        const windowHeight = window.innerHeight || document.documentElement.clientHeight;
        const windowWidth = window.innerWidth || document.documentElement.clientWidth;
        
        // 计算可见区域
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
        
        // 检查元素样式
        const style = window.getComputedStyle(element);
        if (style.display === 'none' || 
            style.visibility === 'hidden' || 
            parseFloat(style.opacity) < 0.1) {
            return false;
        }
        
        return visibleRatio >= threshold;
    }

    // 监听真实鼠标移动（检测用户是否移动鼠标）
    document.addEventListener('mousemove', (e) => {
        if (e.isTrusted && isRunning) {
            // 检查是否是真实用户移动（不是脚本触发的）
            if (lastUserMouseX !== null && lastUserMouseY !== null) {
                const distance = Math.sqrt(
                    Math.pow(e.clientX - lastUserMouseX, 2) + 
                    Math.pow(e.clientY - lastUserMouseY, 2)
                );
                
                // 如果移动距离超过50像素，认为是用户主动移动
                if (distance > 50) {
                    userMouseMoved = true;
                    // 更新模拟鼠标位置为真实位置（同步）
                    mouseX = e.clientX;
                    mouseY = e.clientY;
                }
            }
            
            lastUserMouseX = e.clientX;
            lastUserMouseY = e.clientY;
        }
    }, { passive: true });

    // 模拟鼠标移动（使用贝塞尔曲线生成自然轨迹）
    async function simulateMouseMove(fromX, fromY, toX, toY, duration) {
        // 如果用户移动了鼠标，使用真实位置作为起点
        if (userMouseMoved && lastUserMouseX !== null && lastUserMouseY !== null) {
            fromX = lastUserMouseX;
            fromY = lastUserMouseY;
            userMouseMoved = false; // 重置标志
        }
        
        const steps = Math.max(10, Math.floor(duration / 20)); // 每20ms一步
        const stepDuration = duration / steps;
        
        // 生成控制点（使轨迹更自然）
        const controlPoint1X = fromX + (toX - fromX) * 0.25 + (Math.random() - 0.5) * 30;
        const controlPoint1Y = fromY + (toY - fromY) * 0.25 + (Math.random() - 0.5) * 30;
        const controlPoint2X = fromX + (toX - fromX) * 0.75 + (Math.random() - 0.5) * 30;
        const controlPoint2Y = fromY + (toY - fromY) * 0.75 + (Math.random() - 0.5) * 30;
        
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            
            // 三次贝塞尔曲线计算
            const x = Math.pow(1 - t, 3) * fromX +
                      3 * Math.pow(1 - t, 2) * t * controlPoint1X +
                      3 * (1 - t) * Math.pow(t, 2) * controlPoint2X +
                      Math.pow(t, 3) * toX;
            
            const y = Math.pow(1 - t, 3) * fromY +
                      3 * Math.pow(1 - t, 2) * t * controlPoint1Y +
                      3 * (1 - t) * Math.pow(t, 2) * controlPoint2Y +
                      Math.pow(t, 3) * toY;
            
            // 触发mousemove事件
            const moveEvent = new MouseEvent('mousemove', {
                bubbles: true,
                cancelable: true,
                clientX: x,
                clientY: y
            });
            document.dispatchEvent(moveEvent);
            
            await sleep(stepDuration);
        }
        
        // 更新全局鼠标位置
        mouseX = toX;
        mouseY = toY;
    }

    // 反检测的智能点击函数
    async function antiDetectionClick(element, options = {}) {
        const {
            checkVisibility = true,
            randomOffset = 0.3,
            simulateMove = true,
            hoverDelay = 100
        } = options;
        
        // 1. 检查元素是否可见
        if (checkVisibility && !isElementInViewport(element)) {
            // 滚动到可见位置
            element.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
            await randomDelay(500, 300);
        }
        
        // 2. 获取随机点击位置（在元素中心60%区域内）
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width * (randomOffset + Math.random() * (1 - randomOffset * 2));
        const y = rect.top + rect.height * (randomOffset + Math.random() * (1 - randomOffset * 2));
        
        // 3. 模拟鼠标移动（如果启用）
        if (simulateMove) {
            const moveDuration = 200 + Math.random() * 200; // 200-400ms
            await simulateMouseMove(mouseX, mouseY, x, y, moveDuration);
        }
        
        // 4. 完整的事件序列
        // mouseover
        const mouseoverEvent = new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            relatedTarget: element
        });
        element.dispatchEvent(mouseoverEvent);
        
        await randomDelay(hoverDelay, 100);
        
        // mousedown
        const mousedownEvent = new MouseEvent('mousedown', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0,
            buttons: 1
        });
        element.dispatchEvent(mousedownEvent);
        
        await randomDelay(50, 50);
        
        // mouseup
        const mouseupEvent = new MouseEvent('mouseup', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0,
            buttons: 0
        });
        element.dispatchEvent(mouseupEvent);
        
        await randomDelay(20, 30);
        
        // click
        const clickEvent = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0
        });
        element.dispatchEvent(clickEvent);
        
        return { x, y };
    }

    // 渐进式滚动到底部
    async function smoothScrollToBottom() {
        return new Promise((resolve) => {
            const start = window.scrollY;
            const end = document.body.scrollHeight - window.innerHeight;
            const distance = end - start;
            const duration = 1000 + Math.random() * 500; // 1-1.5秒
            const steps = 30;
            const stepDistance = distance / steps;
            const stepDuration = duration / steps;
            
            let currentStep = 0;
            
            const scrollStep = () => {
                if (!isRunning || currentStep >= steps) {
                    resolve();
                    return;
                }
                
                currentStep++;
                const currentY = start + stepDistance * currentStep;
                window.scrollTo(0, currentY);
                
                if (currentStep < steps) {
                    setTimeout(scrollStep, stepDuration);
                } else {
                    resolve();
                }
            };
            
            scrollStep();
        });
    }

    // 通过点击链接跳转（替代直接URL跳转）
    async function navigateByClick(url) {
        // 尝试找到目标链接
        const link = document.querySelector(`a[href="${url}"], a[href*="${url.split('/').pop()}"]`);
        
        if (link && isElementInViewport(link)) {
            // 如果链接可见，通过点击跳转
            await antiDetectionClick(link, {
                checkVisibility: false,
                simulateMove: true,
                hoverDelay: 100
            });
            return true;
        } else {
            // 如果找不到链接或不可见，使用URL跳转（备用方案）
            window.location.href = url;
            return false;
        }
    }

    // 创建控制面板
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
                    <h3 style="margin: 0; font-size: 16px; font-weight: 600;">Boss直聘批量投递</h3>
                    <button id="boss-close-btn" style="background: none; border: none; color: white; font-size: 24px; cursor: pointer; padding: 0; width: 24px; height: 24px; line-height: 24px;">×</button>
                </div>
                <div style="padding: 15px;">
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px; align-items: center;">
                            <span style="font-weight: 500; color: #666;">状态:</span>
                            <span id="boss-status" style="color: #333; font-weight: 500;">就绪</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px; align-items: center;">
                            <span style="font-weight: 500; color: #666;">进度:</span>
                            <span id="boss-progress" style="color: #333; font-weight: 500;">-</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 500; color: #666;">消息:</span>
                            <span id="boss-message" style="color: #333; font-weight: 500; font-size: 12px;">等待开始</span>
                        </div>
                    </div>
                    <div style="display: flex; gap: 10px; margin-bottom: 15px;">
                        <button id="boss-start-btn" style="flex: 1; padding: 10px 20px; background: #00d4aa; color: white; border: none; border-radius: 6px; font-size: 14px; font-weight: 500; cursor: pointer;">开始投递</button>
                        <button id="boss-stop-btn" style="flex: 1; padding: 10px 20px; background: #ff4d4f; color: white; border: none; border-radius: 6px; font-size: 14px; font-weight: 500; cursor: pointer; opacity: 0.5; cursor: not-allowed;" disabled>停止</button>
                    </div>
                    <div>
                        <h4 style="margin: 0 0 10px 0; font-size: 13px; color: #333;">操作日志:</h4>
                        <div id="boss-log" style="max-height: 120px; overflow-y: auto; font-size: 12px; color: #666; background: #f9f9f9; padding: 10px; border-radius: 4px; font-family: 'Courier New', monospace;"></div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(panel);

        // 绑定事件
        const startBtn = document.getElementById('boss-start-btn');
        const stopBtn = document.getElementById('boss-stop-btn');
        const closeBtn = document.getElementById('boss-close-btn');

        if (startBtn) {
            startBtn.addEventListener('click', startBatchApply);
        }
        if (stopBtn) {
            stopBtn.addEventListener('click', stopBatchApply);
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                panel.style.display = 'none';
            });
        }

        updateUI();
        console.log('[Boss直聘批量投递] 控制面板创建成功');
    }

    // 更新UI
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

        if (appliedJobs.size > 0) {
            progressEl.textContent = `已投递: ${appliedJobs.size}`;
        } else {
            progressEl.textContent = '-';
        }
    }

    // 添加日志
    function addLog(message) {
        const logEl = document.getElementById('boss-log');
        if (!logEl) return;

        const time = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.style.marginBottom = '5px';
        logEntry.style.lineHeight = '1.5';
        logEntry.textContent = `[${time}] ${message}`;
        logEl.appendChild(logEntry);
        logEl.scrollTop = logEl.scrollHeight;

        while (logEl.children.length > 50) {
            logEl.removeChild(logEl.firstChild);
        }
    }

    // 更新消息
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

    // 模拟阅读时间
    async function simulateReading() {
        const readingTime = 2000 + Math.random() * 3000; // 2-5秒
        await randomDelay(readingTime, 1000);
    }

    // 开始批量投递
    async function startBatchApply() {
        if (isRunning) return;

        isRunning = true;
        currentIndex = 0;
        jobList = [];
        userMouseMoved = false; // 重置鼠标移动标志
        lastUserMouseX = null;
        lastUserMouseY = null;
        // 不清空已投递记录，继续使用
        saveState();
        updateUI();
        updateMessage('开始批量投递...（建议不要移动鼠标）', 'info');

        const currentUrl = window.location.href;

        if (currentUrl.includes('/job_detail/')) {
            updateMessage('在详情页，开始投递当前岗位...', 'info');
            await simulateReading(); // 模拟阅读时间
            await applyCurrentJob();
        } else {
            updateMessage('在列表页，开始逐屏批量投递流程...', 'info');
            await batchApplyFromList();
        }
    }

    // 从列表页开始批量投递（新逻辑：逐屏处理）
    async function batchApplyFromList() {
        try {
            updateMessage('开始逐屏处理岗位...', 'info');
            
            let totalApplied = 0;
            let noNewJobsCount = 0; // 连续没有新岗位的次数
            const maxNoNewJobsCount = 3; // 连续3次没有新岗位则认为完成
            
            // 循环处理：获取屏幕内岗位 -> 投递 -> 滚动 -> 重复
            while (isRunning) {
                // 1. 获取当前屏幕内可见的未投递岗位
                const { links, linkElements } = getVisibleJobLinks();
                
                if (links.length === 0) {
                    noNewJobsCount++;
                    updateMessage(`当前屏幕无新岗位 (${noNewJobsCount}/${maxNoNewJobsCount})`, 'info');
                    
                    if (noNewJobsCount >= maxNoNewJobsCount) {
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
                
                // 2. 处理当前屏幕内的岗位
                for (let i = 0; i < links.length && isRunning; i++) {
                    const jobUrl = links[i];
                    const linkElement = linkElements[i];
                    
                    updateMessage(`正在处理第 ${totalApplied + 1} 个岗位 (${i + 1}/${links.length})`, 'info');
                    
                    // 标记为已投递（避免重复）
                    appliedJobs.add(jobUrl);
                    saveState();
                    
                    // 记录当前URL，用于检测页面是否跳转
                    const currentUrl = window.location.href;
                    
                    // 通过点击链接跳转到详情页
                    try {
                        if (linkElement && isElementInViewport(linkElement)) {
                            // 先模拟鼠标移动到链接
                            const rect = linkElement.getBoundingClientRect();
                            const x = rect.left + rect.width * 0.5;
                            const y = rect.top + rect.height * 0.5;
                            
                            await simulateMouseMove(mouseX, mouseY, x, y, 200 + Math.random() * 200);
                            await randomDelay(100, 100);
                            
                            // 直接调用click方法（更可靠）
                            linkElement.click();
                            
                            // 等待页面跳转（最多等待1.5秒）
                            let waitCount = 0;
                            while (waitCount < 15 && window.location.href === currentUrl && isRunning) {
                                await sleep(100);
                                waitCount++;
                            }
                            
                            // 如果页面没有跳转，使用URL跳转
                            if (window.location.href === currentUrl) {
                                updateMessage('点击未触发跳转，使用URL跳转', 'info');
                                window.location.href = jobUrl;
                            }
                        } else {
                            // 如果找不到链接元素，直接使用URL跳转
                            window.location.href = jobUrl;
                        }
                    } catch (error) {
                        console.error('跳转出错:', error);
                        updateMessage('跳转失败，使用URL跳转', 'info');
                        window.location.href = jobUrl;
                    }
                    
                    // 等待页面跳转（脚本会重新加载）
                    return;
                }
                
                // 3. 当前屏幕的岗位处理完成后，向下滚动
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
    
    // 向下滚动（模拟人类滚动）
    async function scrollDown() {
        const currentScrollY = window.scrollY;
        const scrollDistance = window.innerHeight * 0.8; // 滚动80%屏幕高度
        const targetScrollY = currentScrollY + scrollDistance;
        const maxScrollY = document.body.scrollHeight - window.innerHeight;
        const finalScrollY = Math.min(targetScrollY, maxScrollY);
        
        // 渐进式滚动
        const steps = 15;
        const stepDistance = (finalScrollY - currentScrollY) / steps;
        const stepDuration = (500 + Math.random() * 500) / steps; // 0.5-1秒
        
        for (let i = 1; i <= steps; i++) {
            if (!isRunning) break;
            const scrollY = currentScrollY + stepDistance * i;
            window.scrollTo(0, scrollY);
            await sleep(stepDuration);
        }
    }


    // 获取当前屏幕内可见的岗位链接（只获取未投递的）
    function getVisibleJobLinks() {
        const links = [];
        const linkElements = [];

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
                    if (link.href && 
                        !appliedJobs.has(link.href) && 
                        isElementInViewport(link, 0.5)) { // 至少50%可见
                        links.push(link.href);
                        linkElements.push(link);
                    }
                });
            }
            return { links, linkElements };
        }

        // 查找当前屏幕内可见的岗位链接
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


    // 继续处理（在详情页投递后调用）
    async function continueProcessing() {
        await randomDelay(2000, 1000); // 2-3秒随机延迟

        if (!isRunning) {
            stopBatchApply();
            return;
        }

        // 返回列表页，继续处理屏幕内的岗位
        if (window.history.length > 1) {
            window.history.back();
            // 等待页面加载
            await waitForPageLoad();
            await randomDelay(1000, 500);
            
            // 继续批量投递流程
            await batchApplyFromList();
        } else {
            // 如果没有历史记录，直接跳转到列表页
            const listUrl = window.location.href.split('/job_detail/')[0] || 'https://www.zhipin.com/web/geek/jobs';
            window.location.href = listUrl;
        }
    }

    // 投递当前岗位（优化版：使用反检测点击）
    async function applyCurrentJob() {
        try {
            await waitForPageLoad();
            await randomDelay(1000, 500); // 1-1.5秒随机延迟

            updateMessage('正在查找投递按钮...', 'info');

            // 等待投递按钮出现
            const applyButton = await waitForElement('/html/body/div[1]/div[2]/div[1]/div/div/div[1]/div[3]/div[1]/div/a', 10000);

            if (!applyButton) {
                // 尝试备用选择器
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

                if (altButton && isElementInViewport(altButton)) {
                    updateMessage('找到投递按钮（备用选择器）', 'info');
                    await antiDetectionClick(altButton, {
                        checkVisibility: true,
                        simulateMove: true,
                        hoverDelay: 150
                    });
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

            // 检查按钮是否可点击
            const buttonText = applyButton.textContent.trim();
            if (buttonText.includes('已投递') || buttonText.includes('已沟通') || buttonText.includes('已申请')) {
                updateMessage('该岗位已投递，跳过', 'info');
                await continueProcessing();
                return;
            }

            // 使用反检测点击
            updateMessage('正在点击投递按钮...', 'info');
            await antiDetectionClick(applyButton, {
                checkVisibility: true,
                simulateMove: true,
                hoverDelay: 150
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

    // 处理确认弹窗
    async function handleConfirmDialog() {
        try {
            await randomDelay(500, 300);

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
                    if (!isElementInViewport(btn)) continue;
                    
                    const text = btn.textContent.trim();
                    if (text.includes('确认') || text.includes('确定') || text.includes('发送') || text.includes('提交')) {
                        await antiDetectionClick(btn, {
                            checkVisibility: false,
                            simulateMove: true,
                            hoverDelay: 50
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

    // 初始化
    restoreState();
    
    // 创建控制面板（延迟创建，避免重复）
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
            await simulateReading(); // 模拟阅读时间
            await applyCurrentJob();
        }, 2000);
    }

    console.log('[Boss直聘批量投递] 脚本加载完成（反检测优化版）');

})();

