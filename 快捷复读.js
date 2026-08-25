(function () {
    'use strict';

    /**
     * IIROSE 快捷复读
     *
     * 功能：
     * 1. 单击消息直接发送
     * 2. 自动去用户名 / 签名
     * 3. 自动去换行
     * 4. 优化引用消息，只复读当前正文
     * 5. 悬浮开关
     * 6. 开关状态持久化
     * 7. 防止双击重复发送
     *
     * Version: 1.3.0
     */

    const VERSION = '1.3.0';

    const CONFIG = {

        // IIROSE 消息节点
        messageSelector: '.msg',

        // 用户信息节点
        userInfoSelector: '.PubChatUserInfo',

        // 输入框
        inputSelector: '#moveinput',

        // 开关状态保存 KEY
        storageKey: 'IIROSE_QUICK_REPEAT_ENABLED',

        // 同一条消息多少毫秒内禁止重复发送
        repeatCooldown: 700,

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
    // 卸载旧版本
    // ============================================================

    if (window.__IIROSE_QUICK_REPEAT_HANDLER__) {

        document.removeEventListener(
            'click',
            window.__IIROSE_QUICK_REPEAT_HANDLER__,
            true
        );

        log('已卸载旧版消息监听器');
    }


    // 删除旧悬浮按钮

    const oldSwitch =
        document.getElementById(
            'iiroseQuickRepeatSwitch'
        );

    if (oldSwitch) {
        oldSwitch.remove();
    }


    // ============================================================
    // 当前启用状态
    // ============================================================

    function getEnabled() {

        const value =
            localStorage.getItem(
                CONFIG.storageKey
            );

        /*
         * 第一次安装默认开启。
         */
        if (value === null) {
            return true;
        }

        return value === '1';
    }


    let enabled = getEnabled();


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

        return text

            // NBSP 转普通空格
            .replace(/\u00a0/g, ' ')

            // 换行 / Tab / 连续空格
            .replace(/\s+/g, ' ')

            // 去首尾空格
            .trim();
    }


    function cleanLine(text) {

        return String(text || '')
            .replace(/\u00a0/g, ' ')
            .replace(/[ \t]+/g, ' ')
            .trim();
    }


    // ============================================================
    // 判断某一行是不是引用信息头
    //
    // 例如：
    //
    // 椰 下午 1:15
    // 椰 13:15
    // 下午 1:15
    // 13:15
    //
    // ============================================================

    function isQuoteTimeHeader(line) {

        line = cleanLine(line);

        if (!line) {
            return false;
        }


        /*
         * 时间：
         *
         * 1:15
         * 13:15
         * 下午 1:15
         * 上午 09:30
         */
        const timePattern =
            /(?:上午|下午)?\s*\d{1,2}\s*:\s*\d{2}/;


        if (!timePattern.test(line)) {
            return false;
        }


        /*
         * 引用标题通常不会特别长。
         *
         * 防止：
         *
         * "我们下午 1:15 在门口集合然后..."
         *
         * 被误认为引用头。
         */
        if (line.length > 30) {
            return false;
        }


        return true;
    }


    // ============================================================
    // 获取引用后的正文
    // ============================================================

    function extractQuotedMessage(rawText, userInfoCount) {

        if (!rawText) {
            return '';
        }


        /*
         * innerText 会保留 DOM 块级换行。
         *
         * 例如：
         *
         * 因为带版本号
         * 椰 下午 1:15
         * 因为带版本号引用格式
         */
        const lines =
            rawText
                .split(/\r?\n/)
                .map(cleanLine)
                .filter(Boolean);


        log(
            '消息原始行：',
            lines
        );


        // ========================================================
        // 第一种引用结构：
        //
        // 引用内容
        // 用户 时间
        // 当前正文
        //
        // ========================================================

        let lastTimeIndex = -1;


        for (
            let i = 0;
            i < lines.length;
            i++
        ) {

            if (
                isQuoteTimeHeader(
                    lines[i]
                )
            ) {

                lastTimeIndex = i;
            }
        }


        /*
         * 时间行后还有内容，
         * 那么后面的内容大概率就是当前消息正文。
         */
        if (
            lastTimeIndex !== -1 &&
            lastTimeIndex < lines.length - 1
        ) {

            const currentText =
                cleanText(
                    lines
                        .slice(
                            lastTimeIndex + 1
                        )
                        .join(' ')
                );


            if (currentText) {

                log(
                    '识别到引用消息，正文：',
                    currentText
                );

                return currentText;
            }
        }


        // ========================================================
        // 第二种情况：
        //
        // IIROSE 某些版本把引用内容全写在同一行。
        //
        // 例如：
        //
        // 因为带版本号 椰 下午 1:15 因为带版本号引用格式
        //
        // 如果内部存在多个用户信息节点，
        // 可以更确定这是引用消息。
        // ========================================================

        if (userInfoCount >= 2) {

            const flat =
                cleanText(rawText);


            /*
             * 找最后一个时间位置。
             */
            const timeRegex =
                /(?:上午|下午)?\s*\d{1,2}\s*:\s*\d{2}/g;


            let match;
            let lastMatch = null;


            while (
                (
                    match =
                        timeRegex.exec(flat)
                ) !== null
            ) {

                lastMatch = match;
            }


            if (lastMatch) {

                const start =
                    lastMatch.index +
                    lastMatch[0].length;


                const result =
                    cleanText(
                        flat.slice(start)
                    );


                if (result) {

                    log(
                        '识别到单行引用，正文：',
                        result
                    );

                    return result;
                }
            }
        }


        // ========================================================
        // 普通消息
        // ========================================================

        return cleanText(
            lines.join(' ')
        );
    }


    // ============================================================
    // 提取消息正文
    // ============================================================

    function getMessageText(messageElement) {

        if (!messageElement) {
            return '';
        }


        /*
         * 克隆 DOM，
         * 不直接修改 IIROSE 页面。
         */
        const clone =
            messageElement.cloneNode(true);


        // ========================================================
        // 记录用户信息节点数量
        //
        // 引用消息往往会出现额外的用户信息。
        // ========================================================

        const userInfoCount =
            clone.querySelectorAll(
                CONFIG.userInfoSelector
            ).length;


        log(
            '用户信息节点数量：',
            userInfoCount
        );


        // ========================================================
        // 删除用户名 / 签名
        // ========================================================

        clone
            .querySelectorAll(
                CONFIG.userInfoSelector
            )
            .forEach(element => {
                element.remove();
            });


        // ========================================================
        // 删除非正文 DOM
        // ========================================================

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


        // ========================================================
        // 获取剩余文本
        // ========================================================

        const rawText =
            clone.innerText ||
            clone.textContent ||
            '';


        const result =
            extractQuotedMessage(
                rawText,
                userInfoCount
            );


        log(
            '最终正文：',
            result
        );


        return result;
    }


    // ============================================================
    // 直接发送消息
    // ============================================================

    function sendMessage(text) {

        text = cleanText(text);


        if (!text) {
            return false;
        }


        // ========================================================
        // 优先调用 IIROSE 自带发送逻辑
        // ========================================================

        try {

            if (
                window.Utils &&
                window.Utils.service &&
                typeof window.Utils.service
                    .moveinputDo ===
                    'function'
            ) {

                window.Utils.service
                    .moveinputDo(text);


                log(
                    '发送成功：',
                    text
                );


                flashSwitch();


                return true;
            }

        } catch (error) {

            console.error(
                '[IIROSE 快捷复读] 直接发送失败',
                error
            );
        }


        // ========================================================
        // fallback
        //
        // 如果内部 API 不存在，
        // 不冒险模拟发送。
        //
        // 改成放到输入框，
        // 防止消息丢失。
        // ========================================================

        console.warn(
            '[IIROSE 快捷复读] 找不到 Utils.service.moveinputDo，已降级为复制到输入框'
        );


        const input =
            document.querySelector(
                CONFIG.inputSelector
            );


        if (!input) {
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


        return false;
    }


    // ============================================================
    // 判断点击内容是否忽略
    // ============================================================

    function shouldIgnore(target) {

        if (
            !target ||
            !target.closest
        ) {
            return true;
        }


        const ignoreSelector = [
            CONFIG.userInfoSelector,

            // 媒体
            'img',
            'video',
            'audio',

            // 控件
            'button',
            'input',
            'textarea',
            'select',

            // 链接
            'a',

            // 我们自己的悬浮按钮
            '#iiroseQuickRepeatSwitch'
        ].join(',');


        return !!target.closest(
            ignoreSelector
        );
    }


    // ============================================================
    // 防止双击连续发送
    // ============================================================

    let lastMessageElement = null;
    let lastSendTime = 0;


    function isRepeatClick(
        messageElement
    ) {

        const now = Date.now();


        if (
            messageElement ===
                lastMessageElement &&
            now - lastSendTime <
                CONFIG.repeatCooldown
        ) {

            log(
                '忽略短时间重复点击'
            );

            return true;
        }


        lastMessageElement =
            messageElement;

        lastSendTime =
            now;


        return false;
    }


    // ============================================================
    // 单击消息
    // ============================================================

    function handleMessageClick(event) {

        // 开关关闭
        if (!enabled) {
            return;
        }


        const target =
            event.target;


        if (shouldIgnore(target)) {
            return;
        }


        const messageElement =
            target.closest(
                CONFIG.messageSelector
            );


        if (!messageElement) {
            return;
        }


        // 防止双击发两次
        if (
            isRepeatClick(
                messageElement
            )
        ) {
            return;
        }


        const text =
            getMessageText(
                messageElement
            );


        if (!text) {
            return;
        }


        sendMessage(text);
    }


    // ============================================================
    // 创建悬浮开关
    // ============================================================

    let switchElement = null;
    let switchDot = null;
    let switchText = null;


    function createSwitch() {

        const holder =
            document.createElement(
                'div'
            );


        holder.id =
            'iiroseQuickRepeatSwitch';


        /*
         * 尽量保持小巧，
         * 不挡聊天区域。
         */
        holder.style.cssText = `
            position: fixed;
            right: 16px;
            bottom: 110px;
            height: 34px;
            padding: 0 11px;
            display: flex;
            align-items: center;
            gap: 7px;
            border-radius: 18px;
            background: rgba(25,25,25,.78);
            color: #fff;
            font-size: 12px;
            font-family: sans-serif;
            cursor: pointer;
            user-select: none;
            z-index: 2147483646;
            backdrop-filter: blur(6px);
            box-shadow: 0 2px 10px rgba(0,0,0,.22);
            transition: transform .15s ease,
                        opacity .15s ease;
        `;


        // ========================================================
        // 状态点
        // ========================================================

        const dot =
            document.createElement(
                'span'
            );


        dot.style.cssText = `
            display: inline-block;
            width: 9px;
            height: 9px;
            border-radius: 50%;
            transition:
                background .2s ease,
                box-shadow .2s ease;
        `;


        // ========================================================
        // 文字
        // ========================================================

        const text =
            document.createElement(
                'span'
            );


        holder.appendChild(dot);
        holder.appendChild(text);


        holder.title =
            '点击开启 / 关闭快捷复读';


        // ========================================================
        // hover
        // ========================================================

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


        // ========================================================
        // 点击开关
        // ========================================================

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
    // 更新开关状态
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
                '#55d98a';

            switchDot.style.boxShadow =
                '0 0 7px rgba(85,217,138,.9)';

            switchText.textContent =
                '复读 ON';


            switchElement.style.opacity =
                '1';

        } else {

            switchDot.style.background =
                '#999';

            switchDot.style.boxShadow =
                'none';

            switchText.textContent =
                '复读 OFF';


            switchElement.style.opacity =
                '.65';
        }
    }


    // ============================================================
    // 发送时让开关闪一下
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
            'scale(1.13)';


        flashTimer =
            setTimeout(
                () => {

                    if (
                        switchElement
                    ) {

                        switchElement.style
                            .transform =
                            'scale(1)';
                    }

                },
                130
            );
    }


    // ============================================================
    // 注册监听器
    // ============================================================

    window.__IIROSE_QUICK_REPEAT_HANDLER__ =
        handleMessageClick;


    /*
     * 捕获阶段监听。
     *
     * 防止 IIROSE 自身 stopPropagation。
     */
    document.addEventListener(
        'click',
        handleMessageClick,
        true
    );


    // ============================================================
    // 创建 UI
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


    console.log(
        `%c[IIROSE 快捷复读] v${VERSION} 加载成功`,
        'color:#4caf50;font-weight:bold'
    );


    log(
        enabled
            ? '当前状态：开启'
            : '当前状态：关闭'
    );

})();
