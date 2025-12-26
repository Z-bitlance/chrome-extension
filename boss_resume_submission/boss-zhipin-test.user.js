// ==UserScript==
// @name         Boss直聘测试脚本
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  测试脚本 - 显示控制面板
// @author       You
// @match        https://www.zhipin.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=zhipin.com
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    let panelCreated = false; // 标记面板是否已创建

    console.log('========== Boss直聘测试脚本开始执行 ==========');
    console.log('当前URL:', window.location.href);
    console.log('页面状态:', document.readyState);
    console.log('Body存在:', !!document.body);

    // 创建控制面板
    function createPanel() {
        // 如果已创建，直接返回
        if (panelCreated) {
            return;
        }
        
        console.log('开始创建控制面板...');
        
        // 检查是否已存在
        const existing = document.getElementById('boss-test-panel');
        if (existing) {
            console.log('控制面板已存在，跳过创建');
            panelCreated = true;
            return;
        }

        // 检查body是否存在
        if (!document.body) {
            console.error('document.body不存在，等待...');
            setTimeout(createPanel, 500);
            return;
        }

        // 创建面板
        const panel = document.createElement('div');
        panel.id = 'boss-test-panel';
        panel.innerHTML = `
            <div style="position: fixed; top: 20px; right: 20px; width: 300px; background: white; border: 2px solid #00d4aa; border-radius: 8px; padding: 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 99999; font-family: Arial, sans-serif;">
                <div style="background: #00d4aa; color: white; padding: 10px; margin: -20px -20px 15px -20px; border-radius: 6px 6px 0 0;">
                    <h3 style="margin: 0; font-size: 16px;">Boss直聘测试面板</h3>
                </div>
                <div style="margin-bottom: 15px;">
                    <p style="margin: 5px 0; font-size: 14px;"><strong>状态:</strong> <span id="test-status">就绪</span></p>
                    <p style="margin: 5px 0; font-size: 14px;"><strong>URL:</strong> <span style="font-size: 12px; color: #666;">${window.location.href.substring(0, 50)}...</span></p>
                </div>
                <div>
                    <button id="test-btn" style="width: 100%; padding: 10px; background: #00d4aa; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px; font-weight: bold;">
                        测试按钮
                    </button>
                </div>
                <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #eee;">
                    <button id="test-close" style="width: 100%; padding: 8px; background: #ff4d4f; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">
                        关闭面板
                    </button>
                </div>
            </div>
        `;

        // 添加到页面
        try {
            document.body.appendChild(panel);
            panelCreated = true;
            console.log('✅ 控制面板创建成功！');
            
            // 绑定事件
            const testBtn = document.getElementById('test-btn');
            const closeBtn = document.getElementById('test-close');
            const statusEl = document.getElementById('test-status');
            
            if (testBtn) {
                testBtn.addEventListener('click', function() {
                    statusEl.textContent = '按钮已点击！';
                    statusEl.style.color = '#00d4aa';
                    alert('测试按钮点击成功！\n\n脚本运行正常！');
                });
            }
            
            if (closeBtn) {
                closeBtn.addEventListener('click', function() {
                    panel.style.display = 'none';
                    console.log('面板已关闭');
                });
            }
            
            return true;
        } catch (error) {
            console.error('❌ 创建控制面板失败:', error);
            return false;
        }
    }

    // 初始化函数
    function init() {
        console.log('初始化函数被调用');
        
        if (document.body) {
            console.log('Body已存在，立即创建面板');
            createPanel();
        } else {
            console.log('Body不存在，等待DOMContentLoaded');
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', function() {
                    console.log('DOMContentLoaded触发');
                    setTimeout(createPanel, 500);
                });
            } else {
                // 如果readyState不是loading，但body还不存在，等待一下
                setTimeout(function() {
                    if (document.body) {
                        createPanel();
                    } else {
                        console.error('等待后body仍然不存在');
                    }
                }, 1000);
            }
        }
    }

    // 立即尝试初始化
    console.log('准备初始化...');
    
    // 方法1: 立即尝试
    if (document.readyState === 'complete' && document.body) {
        console.log('页面已完全加载，立即创建');
        setTimeout(createPanel, 500);
    } else if (document.readyState === 'loading') {
        console.log('页面加载中，等待DOMContentLoaded');
        document.addEventListener('DOMContentLoaded', function() {
            console.log('DOMContentLoaded事件触发');
            setTimeout(createPanel, 500);
        });
    } else {
        console.log('页面状态:', document.readyState, '，延迟创建');
        setTimeout(createPanel, 1000);
    }

    // 方法2: 延迟尝试（防止SPA应用问题，但只尝试一次）
    setTimeout(function() {
        if (!panelCreated && !document.getElementById('boss-test-panel')) {
            createPanel();
        }
    }, 2000);

    // 暴露全局测试函数
    window.bossTest = function() {
        console.log('手动测试函数被调用');
        createPanel();
    };

    console.log('脚本加载完成！');
    console.log('如果看不到面板，请在控制台输入: bossTest()');
    console.log('========== Boss直聘测试脚本加载完成 ==========');

})();

