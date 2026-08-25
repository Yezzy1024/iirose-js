(function () {
    'use strict';

    /**
     * IIROSE 双击消息复制到输入框
     *
     * 功能：
     * 1. 双击公屏文字消息
     * 2. 自动将消息正文复制到 #moveinput
     * 3. 自动聚焦输入框
     * 4. 光标移动到文本末尾
     * 5. 自动同步输入框宽度
     *
     * Author: Doro & 椰子
     * Version: 1.0.0
     */

    // =========================
    // 配置
    // =========================

    const CONFIG = {

        // 是否输出调试日志
        debug: true,

        // 消息节点
        messageSelector: '.msg',

        // 消息区域
        messageHolderSelector: '.fullBox.msgholderBox',

        // 输入框
        inputSelector: '#moveinput',

        // 输入框文字尺寸计算节点
        textMeasurerSelector: '#textSizeMeasurer',

        // 双击 Ctrl 时是否改成“追加文本”
        // true：
        // 普通双击 = 覆盖
        // Ctrl + 双击 = 追加
        enableCtrlAppend: true,

        // 追加消息时使用的分隔符
        appendSeparator: ' '
    };


    // =========================
    // 防止重复加载
    // =========================

    if (window.__IIROSE_DBLCLICK_COPY__) {
        console.log('[IIROSE 双击复制] 插件已经加载，取消重复初始化');
        return;
    }

    window.__IIROSE_DBLCLICK_COPY__ = true;


    // =========================
    // 日志
    // =========================

    function log(...args) {
        if (CONFIG.debug) {
            console.log('[IIROSE 双击复制]', ...args);
        }
    }


    // =========================
    // 等待 IIROSE 页面加载完成
    // =========================

    function intervalTry(callback, interval = 500) {

        const intervalId = setInterval(() => {

            try {

                const success = callback();

                if (success) {
                    clearInterval(intervalId);
                }

            } catch (error) {

                if (CONFIG.debug) {
                    console.warn(
                        '[IIROSE 双击复制] 等待页面初始化...',
                        error
                    );
                }

            }

        }, interval);
    }


    // =========================
    // 获取输入框
    // =========================

    function getMoveInput() {
        return document.querySelector(CONFIG.inputSelector);
    }


    // =========================
    // 获取消息正文
    // =========================

    function getMessageText(messageElement) {

        if (!messageElement) {
            return '';
        }

        /*
         * innerText 比 textContent 更适合这里：
         *
         * innerText：
         * - 不容易把隐藏元素一起复制进去
         * - 换行表现更符合肉眼看到的内容
         *
         * trim：
         * - 去掉消息前后的空格和换行
         */
        let text = messageElement.innerText || '';

        text = text.trim();

        return text;
    }


    // =========================
    // 更新输入框尺寸
    // =========================

    function updateInputSize(text) {

        const textSizeMeasurer =
            document.querySelector(CONFIG.textMeasurerSelector);

        if (!textSizeMeasurer) {
            return;
        }

        /*
         * 不使用 innerHTML
         *
         * 避免消息里出现：
         *
         * <div>
         * <img>
         * &xxx;
         *
         * 被浏览器当成 HTML。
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
    // 写入输入框
    // =========================

    function setInputText(text, append = false) {

        const moveInput = getMoveInput();

        if (!moveInput) {
            log('没有找到 #moveinput');
            return;
        }

        if (!text) {
            return;
        }

        let newValue;

        /*
         * Ctrl + 双击时：
         *
         * 已有：
         * 今天晚上
         *
         * 双击：
         * 吃什么
         *
         * 结果：
         * 今天晚上 吃什么
         */
        if (
            append &&
            CONFIG.enableCtrlAppend &&
            moveInput.value
        ) {

            const oldValue = moveInput.value;

            const needSeparator =
                !oldValue.endsWith(' ') &&
                !oldValue.endsWith('\n');

            newValue =
                oldValue +
                (needSeparator ? CONFIG.appendSeparator : '') +
                text;

        } else {

            // 普通双击：直接覆盖
            newValue = text;
        }


        // 修改输入框内容
        moveInput.value = newValue;


        // 同步 IIROSE 输入框尺寸
        updateInputSize(newValue);


        /*
         * 主动触发 input 事件
         *
         * 某些 IIROSE 版本或其他插件可能监听 input，
         * 这样兼容性更好。
         */
        moveInput.dispatchEvent(
            new Event('input', {
                bubbles: true
            })
        );


        // 聚焦
        moveInput.focus();


        // 光标移动到最后
        requestAnimationFrame(() => {

            const position = newValue.length;

            try {
                moveInput.selectionStart = position;
                moveInput.selectionEnd = position;
            } catch (error) {
                // 某些特殊情况下 selection API 不可用，忽略即可
            }

        });


        log(
            append ? '追加消息：' : '复制消息：',
            text
        );
    }


    // =========================
    // 判断是不是应该忽略的元素
    // =========================

    function shouldIgnoreTarget(target) {

        if (!target) {
            return true;
        }

        /*
         * 双击这些元素时不触发复制：
         *
         * 图片
         * 视频
         * 音频
         * 链接
         * 输入控件
         * 按钮
         */
        const ignoreSelector = [
            'img',
            'video',
            'audio',
            'button',
            'input',
            'textarea',
            'select'
        ].join(',');

        if (target.closest(ignoreSelector)) {
            return true;
        }

        /*
         * IIROSE 用户信息区域。
         *
         * 避免双击昵称/头像时把用户名相关内容
         * 错当成消息正文。
         */
        if (target.closest('.PubChatUserInfo')) {
            return true;
        }

        return false;
    }


    // =========================
    // 双击事件
    // =========================

    function handleDoubleClick(event) {

        const target = event.target;

        if (shouldIgnoreTarget(target)) {
            return;
        }


        /*
         * 找到当前双击位置所属的 .msg
         *
         * 即使双击的是：
         *
         * <div class="msg">
         *     <span>hello</span>
         * </div>
         *
         * 双击 span
         *
         * closest('.msg')
         *
         * 仍然可以正确找到整条消息。
         */
        const messageElement =
            target.closest(CONFIG.messageSelector);

        if (!messageElement) {
            return;
        }


        const text = getMessageText(messageElement);

        if (!text) {
            log('这条消息没有可复制的文字');
            return;
        }


        /*
         * Ctrl + 双击
         *
         * 不覆盖当前正在输入的文字，
         * 而是追加到末尾。
         */
        const append =
            CONFIG.enableCtrlAppend &&
            event.ctrlKey;


        setInputText(text, append);
    }


    // =========================
    // 初始化
    // =========================

    function init() {

        const moveInput = getMoveInput();

        const messageHolder =
            document.querySelector(
                CONFIG.messageHolderSelector
            );


        // IIROSE 可能还没加载完
        if (!moveInput || !messageHolder) {
            return false;
        }


        /*
         * 使用事件代理。
         *
         * 不给每个 .msg 单独 addEventListener。
         *
         * 这样以后新出现的聊天消息：
         *
         * msg
         * msg
         * msg
         * ↓
         * 新 msg
         *
         * 也天然支持双击。
         */
        messageHolder.addEventListener(
            'dblclick',
            handleDoubleClick
        );


        log('加载成功');
        log('普通双击：复制消息到输入框');

        if (CONFIG.enableCtrlAppend) {
            log('Ctrl + 双击：追加消息到输入框');
        }


        return true;
    }


    // =========================
    // main
    // =========================

    intervalTry(init, 500);

})();