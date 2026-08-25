(function () {
    'use strict';

    /**
     * IIROSE 快捷复读
     * 单击消息正文 -> 复制到输入框
     *
     * Version: 1.2.0
     */

    console.log(
        '%c[IIROSE 快捷复读] v1.2.0 开始加载',
        'color:#00bcd4;font-weight:bold'
    );

    const CONFIG = {
        messageSelector: '.msg',
        inputSelector: '#moveinput',
        textMeasurerSelector: '#textSizeMeasurer',

        // 是否开启调试日志
        debug: true
    };


    // ==========================================
    // 日志
    // ==========================================

    function log(...args) {
        if (CONFIG.debug) {
            console.log('[IIROSE 快捷复读]', ...args);
        }
    }


    // ==========================================
    // 清理文本
    // ==========================================

    function cleanText(text) {

        if (!text) {
            return '';
        }

        return text

            // 换行 / tab / 多个空格全部变一个空格
            .replace(/\s+/g, ' ')

            // 去除首尾空格
            .trim();
    }


    // ==========================================
    // 获取消息正文
    // ==========================================

    function getMessageText(messageElement) {

        if (!messageElement) {
            return '';
        }

        /*
         * IIROSE 的 .msg 本身就是消息正文节点。
         *
         * 用户信息 PubChatUserInfo 是另外的节点，
         * 所以这里直接读取 .msg 即可。
         */
        const text =
            messageElement.innerText ||
            messageElement.textContent ||
            '';

        return cleanText(text);
    }


    // ==========================================
    // 同步 IIROSE 输入框宽度
    // ==========================================

    function updateInputSize(text) {

        const measurer =
            document.querySelector(
                CONFIG.textMeasurerSelector
            );

        if (!measurer) {
            log('没有找到 textSizeMeasurer');
            return;
        }


        // 使用 textContent，避免文本被作为 HTML 解析
        measurer.textContent = text;


        const bubble =
            window['moveinputBubble'] ||
            document.querySelector('#moveinputBubble');


        if (!bubble) {
            log('没有找到 moveinputBubble');
            return;
        }


        requestAnimationFrame(() => {

            const width = measurer.clientWidth;

            if (width > 0) {
                bubble.style.width = width + 'px';
            }

        });
    }


    // ==========================================
    // 将文字写入 IIROSE 输入框
    // ==========================================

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
                '[IIROSE 快捷复读] 找不到 #moveinput'
            );

            return;
        }


        /*
         * 设置输入框内容
         */
        input.value = text;


        /*
         * 同步 IIROSE 原本的尺寸计算
         */
        updateInputSize(text);


        /*
         * 主动触发 input
         *
         * 给 IIROSE 本身以及其他插件监听。
         */
        input.dispatchEvent(
            new Event('input', {
                bubbles: true
            })
        );


        /*
         * 聚焦输入框
         */
        input.focus();


        /*
         * 光标移到最后
         */
        requestAnimationFrame(() => {

            try {

                input.selectionStart =
                    input.value.length;

                input.selectionEnd =
                    input.value.length;

            } catch (e) {
                // ignore
            }

        });


        log('复读成功：', text);
    }


    // ==========================================
    // 判断点击元素是否需要忽略
    // ==========================================

    function shouldIgnore(target) {

        if (!target) {
            return true;
        }


        /*
         * 点这些元素的时候不要触发复读。
         *
         * 比如消息里的：
         *
         * 图片
         * 链接
         * 视频
         * 按钮
         */
        const ignoreSelector = [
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


        /*
         * 点用户名的时候也忽略
         */
        if (
            target.closest &&
            target.closest('.PubChatUserInfo')
        ) {

            return true;
        }


        return false;
    }


    // ==========================================
    // 点击处理
    // ==========================================

    function handleClick(event) {

        const target = event.target;


        if (!target) {
            return;
        }


        if (shouldIgnore(target)) {
            return;
        }


        /*
         * 找到当前点击所属的 .msg
         */
        let messageElement = null;


        if (target.closest) {

            messageElement =
                target.closest(
                    CONFIG.messageSelector
                );

        }


        /*
         * 点的不是聊天消息
         */
        if (!messageElement) {
            return;
        }


        log(
            '检测到消息点击',
            messageElement
        );


        const text =
            getMessageText(
                messageElement
            );


        if (!text) {

            log('消息正文为空');

            return;
        }


        /*
         * 写入输入框
         */
        setInputText(text);
    }


    // ==========================================
    // 防止旧版本监听器残留
    // ==========================================

    if (
        window.__IIROSE_QUICK_REPEAT_HANDLER__
    ) {

        document.removeEventListener(
            'click',
            window.__IIROSE_QUICK_REPEAT_HANDLER__,
            true
        );

        log('已卸载旧版点击监听器');
    }


    window.__IIROSE_QUICK_REPEAT_HANDLER__ =
        handleClick;


    // ==========================================
    // 核心：
    //
    // 第三个参数 true
    //
    // 使用捕获阶段监听事件
    //
    // IIROSE 即使后面调用：
    //
    // event.stopPropagation()
    //
    // 我们也已经提前收到点击事件了。
    // ==========================================

    document.addEventListener(
        'click',
        handleClick,
        true
    );


    console.log(
        '%c[IIROSE 快捷复读] v1.2.0 加载成功',
        'color:#4caf50;font-weight:bold'
    );

    console.log(
        '[IIROSE 快捷复读] 单击公屏消息正文即可复读'
    );


})();
