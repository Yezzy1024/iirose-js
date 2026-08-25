(function () {
    'use strict';

    /**
     * IIROSE 快捷复读
     *
     * 功能：
     * 1. 单击公屏消息正文
     * 2. 自动复制到输入框
     * 3. 不复制用户名
     * 4. 去除换行、Tab、连续空格
     * 5. 自动聚焦输入框
     *
     * Version: 1.1.0
     */

    const CONFIG = {
        debug: true,

        // IIROSE 消息节点
        messageSelector: '.msg',

        // 消息区域
        messageHolderSelector: '.fullBox.msgholderBox',

        // 用户名/用户信息节点
        userInfoSelector: '.PubChatUserInfo',

        // 输入框
        inputSelector: '#moveinput',

        // 输入框宽度计算节点
        textMeasurerSelector: '#textSizeMeasurer'
    };


    // =========================
    // 防止插件重复加载
    // =========================

    if (window.__IIROSE_QUICK_REPEAT__) {
        console.log('[IIROSE 快捷复读] 已经加载，取消重复初始化');
        return;
    }

    window.__IIROSE_QUICK_REPEAT__ = true;


    // =========================
    // 日志
    // =========================

    function log(...args) {
        if (CONFIG.debug) {
            console.log('[IIROSE 快捷复读]', ...args);
        }
    }


    // =========================
    // 等待页面初始化
    // =========================

    function intervalTry(callback, interval = 500) {

        const intervalId = setInterval(() => {

            try {

                if (callback()) {
                    clearInterval(intervalId);
                }

            } catch (error) {

                if (CONFIG.debug) {
                    console.warn(
                        '[IIROSE 快捷复读] 等待页面初始化...',
                        error
                    );
                }
            }

        }, interval);
    }


    // =========================
    // 获取消息正文
    // =========================

    function getMessageText(messageElement) {

        if (!messageElement) {
            return '';
        }

        /*
         * 克隆一份 DOM
         *
         * 避免我们删除用户名节点的时候
         * 影响真正的聊天页面。
         */
        const clone = messageElement.cloneNode(true);


        // =========================
        // 删除用户名区域
        // =========================

        clone.querySelectorAll(CONFIG.userInfoSelector)
            .forEach(element => element.remove());


        // =========================
        // 删除一些不应该复制的元素
        // =========================

        clone.querySelectorAll([
            'script',
            'style',
            'button',
            'input',
            'textarea',
            'select'
        ].join(','))
            .forEach(element => element.remove());


        // 获取纯文本
        let text = clone.innerText || clone.textContent || '';


        // =========================
        // 去掉换行
        // =========================

        /*
         * 例如：
         *
         * 今天
         * 晚上
         * 吃什么
         *
         * ↓
         *
         * 今天 晚上 吃什么
         *
         *
         * 同时处理：
         *
         * \n
         * \r
         * \t
         * 多个连续空格
         */
        text = text
            .replace(/\s+/g, ' ')
            .trim();


        return text;
    }


    // =========================
    // 更新输入框宽度
    // =========================

    function updateInputSize(text) {

        const textSizeMeasurer =
            document.querySelector(CONFIG.textMeasurerSelector);

        if (!textSizeMeasurer) {
            return;
        }

        /*
         * 使用 textContent
         *
         * 不使用 innerHTML，
         * 防止消息里的 < > 被当成 HTML。
         */
        textSizeMeasurer.textContent = text;


        const moveInputBubble =
            window['moveinputBubble'] ||
            document.querySelector('#moveinputBubble');

        if (!moveInputBubble) {
            return;
        }


        requestAnimationFrame(() => {

            const width = textSizeMeasurer.clientWidth;

            if (width > 0) {
                moveInputBubble.style.width = width + 'px';
            }

        });
    }


    // =========================
    // 写入聊天输入框
    // =========================

    function setInputText(text) {

        if (!text) {
            return;
        }


        const moveInput =
            document.querySelector(CONFIG.inputSelector);

        if (!moveInput) {
            log('没有找到输入框');
            return;
        }


        // 直接覆盖当前输入内容
        moveInput.value = text;


        // 同步输入框宽度
        updateInputSize(text);


        // 触发 input 事件
        moveInput.dispatchEvent(
            new Event('input', {
                bubbles: true
            })
        );


        // 聚焦输入框
        moveInput.focus();


        // 光标移动到最后
        requestAnimationFrame(() => {

            try {

                const position = text.length;

                moveInput.selectionStart = position;
                moveInput.selectionEnd = position;

            } catch (error) {
                // 忽略 selection API 异常
            }

        });


        log('已复制：', text);
    }


    // =========================
    // 判断点击位置是否应该忽略
    // =========================

    function shouldIgnoreTarget(target) {

        if (!target) {
            return true;
        }


        /*
         * 点击这些东西不触发复读
         *
         * 避免：
         *
         * 点头像
         * 点图片
         * 点链接
         * 点视频
         *
         * 结果却把消息塞进输入框。
         */
        const ignoreSelector = [
            CONFIG.userInfoSelector,
            'img',
            'video',
            'audio',
            'button',
            'input',
            'textarea',
            'select',
            'a'
        ].join(',');


        if (target.closest(ignoreSelector)) {
            return true;
        }


        return false;
    }


    // =========================
    // 单击消息
    // =========================

    function handleMessageClick(event) {

        const target = event.target;


        // 点击用户名、头像、图片等时忽略
        if (shouldIgnoreTarget(target)) {
            return;
        }


        // 找到当前消息
        const messageElement =
            target.closest(CONFIG.messageSelector);


        if (!messageElement) {
            return;
        }


        // 获取清洗后的正文
        const text = getMessageText(messageElement);


        if (!text) {
            return;
        }


        // 写进输入框
        setInputText(text);
    }


    // =========================
    // 初始化
    // =========================

    function init() {

        const moveInput =
            document.querySelector(CONFIG.inputSelector);

        const messageHolder =
            document.querySelector(
                CONFIG.messageHolderSelector
            );


        if (!moveInput || !messageHolder) {
            return false;
        }


        /*
         * 使用事件代理
         *
         * 新出现的消息也可以直接使用，
         * 不需要 MutationObserver 重新绑定。
         */
        messageHolder.addEventListener(
            'click',
            handleMessageClick
        );


        log('插件加载成功');
        log('单击消息正文即可复制到输入框');


        return true;
    }


    // =========================
    // main
    // =========================

    intervalTry(init, 500);

})();
