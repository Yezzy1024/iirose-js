(function () {
    'use strict';

    /**
     * IIROSE 快捷复读
     *
     * 功能：
     * 1. 单击公屏消息，直接复读发送
     * 2. 普通消息去除当前发送者昵称 / 签名
     * 3. 引用消息完整保留
     * 4. 去除换行、Tab、连续空格
     * 5. 右下角悬浮开关
     * 6. 自动记忆开关状态
     * 7. 防止双击导致重复发送
     * 8. 用户正在选中文字时不会误触发送
     *
     * Version: 1.4.0
     */

    const VERSION = '1.4.0';

    const CONFIG = {
        // IIROSE 消息正文节点
        messageSelector: '.msg',

        // IIROSE 用户信息节点
        userInfoSelector: '.PubChatUserInfo',

        // 开关状态
        storageKey: 'IIROSE_QUICK_REPEAT_ENABLED',

        // 同一条消息短时间重复点击保护
        repeatCooldown: 650,

        // 调试日志
        debug: true
    };


    // ============================================================
    // 日志
    // ============================================================

    function log(...args) {
        if (CONFIG.debug) {
            console.log(
                `[IIROSE 快捷复读 v${VERSION}]`,
                ...args
            );
        }
    }


    console.log(
        `%c[IIROSE 快捷复读] v${VERSION} 开始加载`,
        'color:#00bcd4;font-weight:bold'
    );


    // ============================================================
    // 卸载旧版本监听
    // ============================================================

    if (window.__IIROSE_QUICK_REPEAT_HANDLER__) {
        document.removeEventListener(
            'click',
            window.__IIROSE_QUICK_REPEAT_HANDLER__,
            true
        );

        log('已卸载旧版事件监听');
    }


    // 删除旧开关
    const oldSwitch =
        document.getElementById('iiroseQuickRepeatSwitch');

    if (oldSwitch) {
        oldSwitch.remove();
    }


    // ============================================================
    // 开关状态
    // ============================================================

    function loadEnabled() {
        const value =
            localStorage.getItem(CONFIG.storageKey);

        // 第一次运行默认开启
        if (value === null) {
            return true;
        }

        return value === '1';
    }


    let enabled = loadEnabled();


    function saveEnabled() {
        localStorage.setItem(
            CONFIG.storageKey,
            enabled ? '1' : '0'
        );
    }


    // ============================================================
    // 文本清理
    // ============================================================

    function cleanText(text) {
        if (!text) {
            return '';
        }

        return String(text)
            // NBSP
            .replace(/\u00a0/g, ' ')

            // 零宽字符
            .replace(/[\u200B-\u200D\uFEFF]/g, '')

            // 换行 / Tab / 多个空格
            .replace(/\s+/g, ' ')

            // 首尾空格
            .trim();
    }


    // ============================================================
    // 删除当前消息发送者信息
    //
    // 重点：
    //
    // 普通消息：
    //
    //   测试一下
    //   椰
    //   「签名」
    //
    // userInfo 只有一个
    // -> 删除它
    //
    //
    // 引用消息可能类似：
    //
    //   被引用的原文
    //   千 下午 1:20
    //   当前正文
    //   椰
    //   「签名」
    //
    // 此时可能存在多个 PubChatUserInfo。
    //
    // 我们只删除最后一个，
    // 因为最后一个通常属于当前消息发送者。
    //
    // 前面的引用用户信息全部保留。
    // ============================================================

    function removeCurrentUserInfo(clone) {
        const userInfos =
            clone.querySelectorAll(
                CONFIG.userInfoSelector
            );

        if (userInfos.length === 0) {
            return;
        }

        const currentUserInfo =
            userInfos[userInfos.length - 1];

        currentUserInfo.remove();

        log(
            '用户信息节点数量：',
            userInfos.length,
            '，已删除最后一个当前用户信息节点'
        );
    }


    // ============================================================
    // 获取消息正文
    // ============================================================

    function getMessageText(messageElement) {
        if (!messageElement) {
            return '';
        }


        // 克隆 DOM，绝不修改真实聊天页面
        const clone =
            messageElement.cloneNode(true);


        // --------------------------------------------------------
        // 删除当前发送者用户名 / 签名
        // 引用内部的用户信息保留
        // --------------------------------------------------------

        removeCurrentUserInfo(clone);


        // --------------------------------------------------------
        // 删除明显不属于消息文本的 UI
        // --------------------------------------------------------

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


        // --------------------------------------------------------
        // 提取完整剩余文字
        //
        // 不做任何引用识别！
        //
        // 引用里的：
        //
        // 原文
        // 用户名
        // 时间
        // 回复正文
        //
        // 全部保留。
        // --------------------------------------------------------

        const rawText =
            clone.innerText ||
            clone.textContent ||
            '';


        const text =
            cleanText(rawText);


        log(
            '最终复读文本：',
            text
        );


        return text;
    }


    // ============================================================
    // 发送消息
    // ============================================================

    function sendMessage(text) {
        text = cleanText(text);

        if (!text) {
            return false;
        }


        try {
            if (
                window.Utils &&
                window.Utils.service &&
                typeof window.Utils.service.moveinputDo ===
                    'function'
            ) {
                window.Utils.service.moveinputDo(text);

                log(
                    '发送成功：',
                    text
                );

                flashSwitch();

                return true;
            }

        } catch (error) {
            console.error(
                '[IIROSE 快捷复读] moveinputDo 调用失败：',
                error
            );
        }


        // --------------------------------------------------------
        // 如果 IIROSE 内部 API 没找到：
        // 不直接丢掉消息，而是降级放进输入框
        // --------------------------------------------------------

        const input =
            document.querySelector('#moveinput');

        if (!input) {
            console.warn(
                '[IIROSE 快捷复读] 找不到发送 API，也找不到输入框'
            );

            return false;
        }


        input.value = text;

        input.dispatchEvent(
            new Event(
                'input',
                {
                    bubbles: true
                }
            )
        );

        input.focus();


        try {
            input.selectionStart =
                text.length;

            input.selectionEnd =
                text.length;

        } catch (e) {
            // ignore
        }


        console.warn(
            '[IIROSE 快捷复读] 已降级为复制到输入框'
        );

        return false;
    }


    // ============================================================
    // 判断是否应该忽略本次点击
    // ============================================================

    function shouldIgnoreTarget(target) {
        if (
            !target ||
            !target.closest
        ) {
            return true;
        }


        // --------------------------------------------------------
        // 用户正在选中文字
        //
        // 避免拖动选择消息时误发送
        // --------------------------------------------------------

        try {
            const selection =
                window.getSelection();

            if (
                selection &&
                selection.toString().trim()
            ) {
                return true;
            }

        } catch (e) {
            // ignore
        }


        // --------------------------------------------------------
        // 点击这些元素不触发复读
        // --------------------------------------------------------

        const ignoreSelector = [
            CONFIG.userInfoSelector,

            // 媒体
            'img',
            'video',
            'audio',

            // 链接
            'a',

            // 控件
            'button',
            'input',
            'textarea',
            'select',

            // 自己的开关
            '#iiroseQuickRepeatSwitch'
        ].join(',');


        if (target.closest(ignoreSelector)) {
            return true;
        }


        return false;
    }


    // ============================================================
    // 防止双击发两遍
    // ============================================================

    let lastMessageElement = null;
    let lastSendTime = 0;


    function isTooFast(messageElement) {
        const now =
            Date.now();


        if (
            messageElement === lastMessageElement &&
            now - lastSendTime <
                CONFIG.repeatCooldown
        ) {
            log('忽略短时间重复点击');

            return true;
        }


        lastMessageElement =
            messageElement;

        lastSendTime =
            now;


        return false;
    }


    // ============================================================
    // 消息点击
    // ============================================================

    function handleMessageClick(event) {
        // 插件关闭
        if (!enabled) {
            return;
        }


        const target =
            event.target;


        if (shouldIgnoreTarget(target)) {
            return;
        }


        // --------------------------------------------------------
        // 找点击位置所属的消息
        // --------------------------------------------------------

        const messageElement =
            target.closest(
                CONFIG.messageSelector
            );


        if (!messageElement) {
            return;
        }


        // 防止双击发两条
        if (
            isTooFast(
                messageElement
            )
        ) {
            return;
        }


        // --------------------------------------------------------
        // 提取正文
        // --------------------------------------------------------

        const text =
            getMessageText(
                messageElement
            );


        if (!text) {
            log('消息正文为空');

            return;
        }


        // --------------------------------------------------------
        // 发送
        // --------------------------------------------------------

        sendMessage(text);
    }


    // ============================================================
    // 悬浮开关
    // ============================================================

    let switchElement = null;
    let switchDot = null;
    let switchText = null;


    function createSwitch() {
        // 再保险删除
        const exists =
            document.getElementById(
                'iiroseQuickRepeatSwitch'
            );

        if (exists) {
            exists.remove();
        }


        // --------------------------------------------------------
        // 外层
        // --------------------------------------------------------

        const holder =
            document.createElement('div');


        holder.id =
            'iiroseQuickRepeatSwitch';


        holder.style.cssText = `
            position: fixed;
            right: 16px;
            bottom: 108px;

            height: 34px;
            padding: 0 12px;

            display: flex;
            align-items: center;
            justify-content: center;
            gap: 7px;

            border-radius: 18px;

            background: rgba(25, 25, 25, 0.78);
            color: white;

            font-size: 12px;
            font-family:
                -apple-system,
                BlinkMacSystemFont,
                "Segoe UI",
                sans-serif;

            cursor: pointer;
            user-select: none;

            z-index: 2147483646;

            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);

            box-shadow:
                0 3px 14px rgba(0, 0, 0, 0.24);

            transition:
                transform 0.15s ease,
                opacity 0.15s ease,
                background 0.15s ease;

            white-space: nowrap;
        `;


        // --------------------------------------------------------
        // 状态灯
        // --------------------------------------------------------

        const dot =
            document.createElement('span');


        dot.style.cssText = `
            display: block;

            width: 8px;
            height: 8px;

            border-radius: 50%;

            flex-shrink: 0;

            transition:
                background 0.2s ease,
                box-shadow 0.2s ease;
        `;


        // --------------------------------------------------------
        // 状态文字
        // --------------------------------------------------------

        const text =
            document.createElement('span');


        holder.appendChild(dot);
        holder.appendChild(text);


        holder.title =
            '点击开启 / 关闭快捷复读';


        // --------------------------------------------------------
        // Hover
        // --------------------------------------------------------

        holder.addEventListener(
            'mouseenter',
            () => {
                holder.style.transform =
                    'scale(1.05)';
            }
        );


        holder.addEventListener(
            'mouseleave',
            () => {
                holder.style.transform =
                    'scale(1)';
            }
        );


        // --------------------------------------------------------
        // 切换
        // --------------------------------------------------------

        holder.addEventListener(
            'click',
            event => {
                event.preventDefault();
                event.stopPropagation();


                enabled =
                    !enabled;


                saveEnabled();

                updateSwitch();


                log(
                    enabled
                        ? '快捷复读已开启'
                        : '快捷复读已关闭'
                );
            }
        );


        document.body.appendChild(
            holder
        );


        switchElement =
            holder;

        switchDot =
            dot;

        switchText =
            text;


        updateSwitch();
    }


    // ============================================================
    // 更新开关 UI
    // ============================================================

    function updateSwitch() {
        if (
            !switchElement ||
            !switchDot ||
            !switchText
        ) {
            return;
        }


        if (enabled) {
            switchDot.style.background =
                '#52da8a';

            switchDot.style.boxShadow =
                '0 0 7px rgba(82, 218, 138, 0.95)';


            switchText.textContent =
                '复读 ON';


            switchElement.style.opacity =
                '1';


            switchElement.style.background =
                'rgba(25, 25, 25, 0.82)';

        } else {
            switchDot.style.background =
                '#999';


            switchDot.style.boxShadow =
                'none';


            switchText.textContent =
                '复读 OFF';


            switchElement.style.opacity =
                '0.62';


            switchElement.style.background =
                'rgba(25, 25, 25, 0.66)';
        }
    }


    // ============================================================
    // 成功发送时给开关一个视觉反馈
    // ============================================================

    let flashTimer = null;


    function flashSwitch() {
        if (!switchElement) {
            return;
        }


        clearTimeout(
            flashTimer
        );


        switchElement.style.transform =
            'scale(1.14)';


        flashTimer =
            setTimeout(
                () => {
                    if (
                        switchElement
                    ) {
                        switchElement.style.transform =
                            'scale(1)';
                    }
                },
                130
            );
    }


    // ============================================================
    // 注册全局监听
    //
    // 使用捕获阶段 true：
    // 即使 IIROSE 自己阻止冒泡，我们也能先拿到 click。
    // ============================================================

    window.__IIROSE_QUICK_REPEAT_HANDLER__ =
        handleMessageClick;


    document.addEventListener(
        'click',
        handleMessageClick,
        true
    );


    // ============================================================
    // 初始化 UI
    // ============================================================

    function initUI() {
        if (!document.body) {
            setTimeout(
                initUI,
                200
            );

            return;
        }


        createSwitch();
    }


    initUI();


    // ============================================================
    // 完成
    // ============================================================

    console.log(
        `%c[IIROSE 快捷复读] v${VERSION} 加载成功`,
        'color:#4caf50;font-weight:bold'
    );


    log(
        enabled
            ? '当前状态：复读开启'
            : '当前状态：复读关闭'
    );

})();
