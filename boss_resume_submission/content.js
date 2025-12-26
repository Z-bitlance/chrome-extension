// Boss直聘批量投递内容脚本

let isRunning = false;
let currentIndex = 0;
let jobList = [];
let scrollInterval = null;
let actionTimeout = null;

// 初始化：从storage恢复状态
async function initState() {
  try {
    const result = await chrome.storage.local.get(['isRunning', 'currentIndex', 'jobList']);
    if (result.isRunning !== undefined) {
      isRunning = result.isRunning;
      currentIndex = result.currentIndex || 0;
      jobList = result.jobList || [];
      
      // 如果正在运行且当前在详情页，继续处理
      if (isRunning && window.location.href.includes('/job_detail/')) {
        await applyCurrentJob();
        // 继续处理下一个岗位
        await continueProcessing();
      }
    }
  } catch (error) {
    console.error('初始化状态失败:', error);
  }
}

// 保存状态到storage
async function saveState() {
  try {
    await chrome.storage.local.set({
      isRunning,
      currentIndex,
      jobList
    });
  } catch (error) {
    console.error('保存状态失败:', error);
  }
}

// 清除状态
async function clearState() {
  try {
    await chrome.storage.local.remove(['isRunning', 'currentIndex', 'jobList']);
  } catch (error) {
    console.error('清除状态失败:', error);
  }
}

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'start') {
    startBatchApply();
    sendResponse({ status: 'started' });
  } else if (request.action === 'stop') {
    stopBatchApply();
    sendResponse({ status: 'stopped' });
  } else if (request.action === 'getStatus') {
    sendResponse({ 
      isRunning, 
      currentIndex, 
      totalJobs: jobList.length,
      currentUrl: window.location.href
    });
  }
  return true;
});

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initState);
} else {
  initState();
}

// 开始批量投递
async function startBatchApply() {
  if (isRunning) return;
  
  isRunning = true;
  currentIndex = 0;
  jobList = [];
  await saveState();
  
  const currentUrl = window.location.href;
  
  // 判断当前是在岗位列表页还是详情页
  if (currentUrl.includes('/job_detail/')) {
    // 在详情页，先投递当前岗位
    await applyCurrentJob();
  } else {
    // 在列表页，开始批量投递流程
    await batchApplyFromList();
  }
}

// 从列表页开始批量投递
async function batchApplyFromList() {
  try {
    // 1. 滚动加载更多岗位
    await loadMoreJobs();
    
    // 2. 获取所有岗位链接
    jobList = getJobLinks();
    
    if (jobList.length === 0) {
      console.log('未找到岗位列表');
      stopBatchApply();
      notifyPopup({ type: 'error', message: '未找到岗位列表' });
      return;
    }
    
    console.log(`找到 ${jobList.length} 个岗位`);
    notifyPopup({ type: 'info', message: `找到 ${jobList.length} 个岗位，开始投递...` });
    
    // 3. 逐个处理岗位
    await processJobs();
  } catch (error) {
    console.error('批量投递出错:', error);
    stopBatchApply();
    notifyPopup({ type: 'error', message: `出错: ${error.message}` });
  }
}

// 滚动加载更多岗位
async function loadMoreJobs() {
  return new Promise((resolve) => {
    let lastHeight = 0;
    let stableCount = 0;
    const maxStableCount = 3; // 连续3次高度不变则认为加载完成
    
    scrollInterval = setInterval(() => {
      window.scrollTo(0, document.body.scrollHeight);
      
      const currentHeight = document.body.scrollHeight;
      
      if (currentHeight === lastHeight) {
        stableCount++;
        if (stableCount >= maxStableCount) {
          clearInterval(scrollInterval);
          scrollInterval = null;
          // 滚动回顶部
          window.scrollTo(0, 0);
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
    const altContainer = document.querySelector('.job-list-box ul, .job-list ul');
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
    await saveState();
    
    const jobUrl = jobList[i];
    
    notifyPopup({ 
      type: 'progress', 
      message: `正在处理第 ${i + 1}/${jobList.length} 个岗位`,
      currentIndex: i + 1,
      totalJobs: jobList.length
    });
    
    // 打开岗位详情页
    window.location.href = jobUrl;
    
    // 注意：页面跳转后，脚本会重新加载，状态会从storage恢复
    // 在详情页的initState中会继续处理
    return; // 退出，等待页面跳转后重新加载脚本
  }
  
  if (isRunning) {
    notifyPopup({ type: 'success', message: '所有岗位已处理完成！' });
  }
  stopBatchApply();
}

// 继续处理（在详情页投递后调用）
async function continueProcessing() {
  await sleep(2000); // 等待投递完成
  
  // 检查是否还有更多岗位
  if (currentIndex < jobList.length - 1 && isRunning) {
    currentIndex++;
    await saveState();
    
    // 返回列表页，然后跳转到下一个岗位
    const nextJobUrl = jobList[currentIndex];
    window.location.href = nextJobUrl;
  } else {
    // 所有岗位处理完成
    if (isRunning) {
      notifyPopup({ type: 'success', message: '所有岗位已处理完成！' });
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
        console.log('找到投递按钮（备用选择器）');
        altButton.click();
        notifyPopup({ type: 'success', message: '已投递' });
        await sleep(1500);
        await handleConfirmDialog();
        await continueProcessing();
        return;
      }
      
      console.log('未找到投递按钮');
      notifyPopup({ type: 'warning', message: '未找到投递按钮，跳过' });
      await continueProcessing();
      return;
    }
    
    // 检查按钮是否可点击（不是"已投递"状态）
    const buttonText = applyButton.textContent.trim();
    if (buttonText.includes('已投递') || buttonText.includes('已沟通') || buttonText.includes('已申请')) {
      console.log('该岗位已投递，跳过');
      notifyPopup({ type: 'info', message: '该岗位已投递，跳过' });
      await continueProcessing();
      return;
    }
    
    // 点击投递按钮
    applyButton.click();
    console.log('已点击投递按钮');
    notifyPopup({ type: 'success', message: '投递成功' });
    
    // 等待可能的弹窗或确认
    await sleep(1500);
    await handleConfirmDialog();
    
    // 继续处理下一个岗位
    await continueProcessing();
    
  } catch (error) {
    console.error('投递出错:', error);
    notifyPopup({ type: 'error', message: `投递出错: ${error.message}` });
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
  if (actionTimeout) {
    clearTimeout(actionTimeout);
    actionTimeout = null;
  }
  await clearState();
  notifyPopup({ type: 'info', message: '已停止' });
}

// 通知popup更新状态
function notifyPopup(data) {
  chrome.runtime.sendMessage({
    action: 'statusUpdate',
    ...data
  }).catch(() => {
    // popup可能未打开，忽略错误
  });
}

// 工具函数：延迟
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

