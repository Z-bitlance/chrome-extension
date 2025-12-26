// ==UserScript==
// @name         Boss直聘批量投递助手
// @namespace    http://tampermonkey.net/
// @version      2.0.0
// @description  自动批量投递Boss直聘简历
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

    console.log('[Boss直聘批量投递] 脚本开始执行');

    // 状态管理
    let isRunning = false;
    let currentIndex = 0;
    let jobList = [];
    let scrollInterval = null;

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

    // 保存状态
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
    function createPanel() {
        const existing = document.getElementById('boss-auto-apply-panel');
        if (existing) {
            return; // 已存在，不重复创建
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

        if (jobList.length > 0) {
            progressEl.textContent = `${currentIndex + 1}/${jobList.length}`;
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

        // 限制日志条数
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

    // 开始批量投递
    async function startBatchApply() {
        if (isRunning) return;

        isRunning = true;
        currentIndex = 0;
        jobList = [];
        saveState();
        updateUI();
        updateMessage('开始批量投递...', 'info');

        const currentUrl = window.location.href;

        if (currentUrl.includes('/job_detail/')) {
            updateMessage('在详情页，开始投递当前岗位...', 'info');
            await applyCurrentJob();
        } else {
            updateMessage('在列表页，开始批量投递流程...', 'info');
            await batchApplyFromList();
        }
    }

    // 从列表页开始批量投递
    async function batchApplyFromList() {
        try {
            updateMessage('正在加载岗位列表...', 'info');

            // 滚动加载更多岗位
            await loadMoreJobs();

            // 获取所有岗位链接
            jobList = getJobLinks();

            if (jobList.length === 0) {
                updateMessage('未找到岗位列表', 'error');
                stopBatchApply();
                return;
            }

            updateMessage(`找到 ${jobList.length} 个岗位，开始投递...`, 'info');
            saveState();
            updateUI();

            // 逐个处理岗位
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
            let scrollCount = 0;
            let maxScrollCount =5;

            updateMessage('正在滚动加载更多岗位...', 'info');

            scrollInterval = setInterval(() => {
                if (!isRunning) {
                    clearInterval(scrollInterval);
                    resolve();
                    return;
                }

                window.scrollTo(0, document.body.scrollHeight);
                scrollCount++;
                if (scrollCount >= maxScrollCount) {
                    clearInterval(scrollInterval);
                    scrollInterval = null;
                    updateMessage(`岗位列表加载到达上限，停止加载，最多${maxScrollCount}次，请手动刷新页面`, 'error');
                    setTimeout(resolve, 1000);
                    return;
                }
                const currentHeight = document.body.scrollHeight;

                if (currentHeight === lastHeight) {
                    stableCount++;
                    if (stableCount >= maxStableCount) {
                        clearInterval(scrollInterval);
                        scrollInterval = null;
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
            return; // 页面跳转后脚本会重新加载
        }

        if (isRunning) {
            updateMessage('所有岗位已处理完成！', 'success');
        }
        stopBatchApply();
    }

    // 继续处理（在详情页投递后调用）
    async function continueProcessing() {
        await sleep(2000);

        if (currentIndex < jobList.length - 1 && isRunning) {
            currentIndex++;
            saveState();
            updateUI();

            const nextJobUrl = jobList[currentIndex];
            updateMessage(`跳转到下一个岗位 (${currentIndex + 1}/${jobList.length})`, 'info');
            window.location.href = nextJobUrl;
        } else {
            if (isRunning) {
                updateMessage('所有岗位已处理完成！', 'success');
            }
            stopBatchApply();
        }
    }

    // 投递当前岗位
    async function applyCurrentJob() {
        try {
            await waitForPageLoad();
            await sleep(1000);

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

            // 检查按钮是否可点击
            const buttonText = applyButton.textContent.trim();
            if (buttonText.includes('已投递') || buttonText.includes('已沟通') || buttonText.includes('已申请')) {
                updateMessage('该岗位已投递，跳过', 'info');
                await continueProcessing();
                return;
            }

            // 点击投递按钮
            applyButton.click();
            updateMessage('已点击投递按钮', 'info');
            await sleep(1500);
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
            await sleep(500);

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

    // 工具函数：延迟
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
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
        setTimeout(() => {
            applyCurrentJob();
        }, 2000);
    }

    console.log('[Boss直聘批量投递] 脚本加载完成');

})();

