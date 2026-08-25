(function () {
    'use strict';

    /**
     * IIROSE 快捷复读
     *
     * 单击消息正文 -> 复制纯消息内容到输入框
     * 不包含用户名
     * 不包含个性签名
     * 不包含换行
     *
     * Version: 1.2.1
     */

    console.log(
        '%c[IIROSE 快捷复读] v1.2.1 开始加载',
        'color:#00bcd4;font-weight:bold'
    );

    const CONFIG = {
        messageSelector: '.msg',
        inputSelector: '#moveinput',
        textMeasurerSelector: '#textSizeMeasurer',
        debug: true
    };


    // =========================
    // 日志
    // =========================

    function log(...args) {
        if (CONFIG.debug) {
            console.log('[IIROSE 快捷复读]', ...args);
        }
    }


    // =========================
    // 清理文本
    // =========================

    function cleanText(text) {

        if (!text) {
            return '';
        }

        return text

            // 换行、Tab、连续空白全部变成一个空格
            .replace(/\s+/g, ' ')

            // 去掉首尾空格
            .trim();
    }


    // =========================
    // 获取纯消息正文
    // =========================

    function getMessageText(messageElement) {

        if (!messageElement) {
            return '';
        }


        /*
         * 不直接读取原 DOM。
         *
         * 克隆一份，然后把用户名、
         * 个性签名等用户信息删掉。
         */
        const clone =
            messageElement.cloneNode(true);


        // =========================
        // 删除用户信息
        // =========================

        /*
         * IIROSE 的用户名、签名信息
         * 位于 PubChatUserInfo 内。
         */
        clone
            .querySelectorAll('.PubChatUserInfo')
            .forEach(element => {
                element.remove();
            });


        // =========================
        // 删除不属于正文的元素
        // =========================

        clone
            .querySelectorAll([
                'script',
                'style',
                'button',
                'input',
                'textarea',
                'select'
            ].join(','))
            .forEach(element => {
                element.remove();
            });


        // =========================
        // 获取剩余正文
        // =========================

        let text =
            clone.innerText ||
            clone.textContent ||
            '';


        text = cleanText(text);


        log('提取后的正文：', text);


        return text;
    }


    // =========================
    // 同步输入框宽度
    // =========================

    function updateInputSize(text) {

        const measurer =
            document.querySelector(
                CONFIG.textMeasurerSelector
            );


        if (!measurer) {
            return;
        }


        measurer.textContent = text;


        const bubble =
            window['moveinputBubble'] ||
            document.querySelector(
                '#moveinputBubble'
            );


        if (!bubble) {
            return;
        }


        requestAnimationFrame(() => {

            const width =
                measurer.clientWidth;

            if (width > 0) {
                bubble.style.width =
                    width + 'px';
            }

        });
    }


    // =========================
    // 写入输入框
    // =========================

    function setInputText(text) {

        text = cleanText(text);


        if (!text) {
            return;
        }


        const input =
            document.querySelector(
                CONFIG.inputSelector
            );


        if (!input) {

            console.warn(
                '[IIROSE 快捷复读] 找不到输入框'
            );

            return;
        }


        // 写入正文
        input.value = text;


        // 更新宽度
        updateInputSize(text);


        // 通知 IIROSE 输入发生变化
        input.dispatchEvent(
            new Event('input', {
                bubbles: true
            })
        );


        // 聚焦
        input.focus();


        // 光标放到末尾
        requestAnimationFrame(() => {

            try {

                const position =
                    input.value.length;

                input.selectionStart =
                    position;

                input.selectionEnd =
                    position;

            } catch (e) {
                // ignore
            }

        });


        log('复读成功：', text);
    }


    // =========================
    // 判断是否忽略点击
    // =========================

    function shouldIgnore(target) {

        if (!target) {
            return true;
        }


        const ignoreSelector = [
            '.PubChatUserInfo',
            'img',
            'video',
            'audio',
            'button',
            'input',
            'textarea',
            'select',
            'a'
        ].join(',');


        if (
            target.closest &&
            target.closest(ignoreSelector)
        ) {
            return true;
        }


        return false;
    }


    // =========================
    // 单击消息处理
    // =========================

    function handleClick(event) {

        const target =
            event.target;


        if (!target) {
            return;
        }


        // 点击用户名、头像、图片等不复读
        if (shouldIgnore(target)) {
            return;
        }


        const messageElement =
            target.closest
                ? target.closest(
                    CONFIG.messageSelector
                )
                : null;


        if (!messageElement) {
            return;
        }


        log(
            '检测到消息点击：',
            messageElement
        );


        const text =
            getMessageText(
                messageElement
            );


        if (!text) {
            return;
        }


        setInputText(text);
    }


    // =========================
    // 卸载旧版本监听
    // =========================

    if (
        window.__IIROSE_QUICK_REPEAT_HANDLER__
    ) {

        document.removeEventListener(
            'click',
            window.__IIROSE_QUICK_REPEAT_HANDLER__,
            true
        );

        log('已卸载旧版监听器');
    }


    // =========================
    // 注册新版监听
    // =========================

    window.__IIROSE_QUICK_REPEAT_HANDLER__ =
        handleClick;


    /*
     * 捕获阶段监听。
     *
     * 防止 IIROSE 自己 stopPropagation
     * 导致插件收不到 click。
     */
    document.addEventListener(
        'click',
        handleClick,
        true
    );


    console.log(
        '%c[IIROSE 快捷复读] v1.2.1 加载成功',
        'color:#4caf50;font-weight:bold'
    );

})();
