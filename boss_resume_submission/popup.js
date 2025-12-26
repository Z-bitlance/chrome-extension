// Popup脚本

let statusCheckInterval = null;

document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const statusEl = document.getElementById('status');
  const progressEl = document.getElementById('progress');
  const messageEl = document.getElementById('message');
  const logEl = document.getElementById('log');
  
  // 初始化状态
  checkStatus();
  statusCheckInterval = setInterval(checkStatus, 1000);
  
  // 开始按钮点击事件
  startBtn.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('zhipin.com')) {
        alert('请先打开Boss直聘网站（www.zhipin.com）');
        return;
      }
      
      // 发送开始消息到content script
      chrome.tabs.sendMessage(tab.id, { action: 'start' }, (response) => {
        if (chrome.runtime.lastError) {
          console.error(chrome.runtime.lastError);
          alert('请刷新页面后重试');
          return;
        }
        
        if (response && response.status === 'started') {
          startBtn.disabled = true;
          stopBtn.disabled = false;
          statusEl.textContent = '运行中';
          statusEl.className = 'value running';
          addLog('开始批量投递...');
        }
      });
    } catch (error) {
      console.error('启动失败:', error);
      alert('启动失败: ' + error.message);
    }
  });
  
  // 停止按钮点击事件
  stopBtn.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      chrome.tabs.sendMessage(tab.id, { action: 'stop' }, (response) => {
        if (response && response.status === 'stopped') {
          startBtn.disabled = false;
          stopBtn.disabled = true;
          statusEl.textContent = '已停止';
          statusEl.className = 'value stopped';
          addLog('已停止批量投递');
        }
      });
    } catch (error) {
      console.error('停止失败:', error);
    }
  });
  
  // 监听来自content script的状态更新
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'statusUpdate') {
      handleStatusUpdate(request);
    }
    return true;
  });
  
  // 处理状态更新
  function handleStatusUpdate(data) {
    if (data.type === 'info') {
      messageEl.textContent = data.message;
      addLog(data.message);
    } else if (data.type === 'progress') {
      if (data.currentIndex && data.totalJobs) {
        progressEl.textContent = `${data.currentIndex}/${data.totalJobs}`;
      }
      messageEl.textContent = data.message;
      addLog(data.message);
    } else if (data.type === 'success') {
      messageEl.textContent = data.message;
      messageEl.className = 'value success';
      addLog('✓ ' + data.message);
      setTimeout(() => {
        messageEl.className = 'value';
      }, 2000);
    } else if (data.type === 'error') {
      messageEl.textContent = data.message;
      messageEl.className = 'value error';
      addLog('✗ ' + data.message);
    } else if (data.type === 'warning') {
      messageEl.textContent = data.message;
      addLog('⚠ ' + data.message);
    }
  }
  
  // 检查状态
  async function checkStatus() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('zhipin.com')) {
        statusEl.textContent = '未在Boss直聘页面';
        statusEl.className = 'value';
        progressEl.textContent = '-';
        messageEl.textContent = '请先打开Boss直聘网站';
        return;
      }
      
      chrome.tabs.sendMessage(tab.id, { action: 'getStatus' }, (response) => {
        if (chrome.runtime.lastError) {
          // content script可能未加载
          return;
        }
        
        if (response) {
          if (response.isRunning) {
            startBtn.disabled = true;
            stopBtn.disabled = false;
            statusEl.textContent = '运行中';
            statusEl.className = 'value running';
            
            if (response.currentIndex && response.totalJobs) {
              progressEl.textContent = `${response.currentIndex}/${response.totalJobs}`;
            }
          } else {
            startBtn.disabled = false;
            stopBtn.disabled = true;
            statusEl.textContent = '就绪';
            statusEl.className = 'value';
          }
        }
      });
    } catch (error) {
      // 忽略错误
    }
  }
  
  // 添加日志
  function addLog(message) {
    const time = new Date().toLocaleTimeString();
    const logEntry = document.createElement('div');
    logEntry.className = 'log-entry';
    logEntry.textContent = `[${time}] ${message}`;
    logEl.appendChild(logEntry);
    logEl.scrollTop = logEl.scrollHeight;
    
    // 限制日志条数
    const maxLogs = 50;
    while (logEl.children.length > maxLogs) {
      logEl.removeChild(logEl.firstChild);
    }
  }
  
  // 页面卸载时清理
  window.addEventListener('beforeunload', () => {
    if (statusCheckInterval) {
      clearInterval(statusCheckInterval);
    }
  });
});

