// ============================================================
// 文本清理
// ============================================================

function cleanText(text) {

    if (!text) {
        return '';
    }

    return String(text)

        // NBSP 转普通空格
        .replace(/\u00a0/g, ' ')

        // 换行 / Tab / 连续空格统一成一个空格
        .replace(/\s+/g, ' ')

        // 去掉首尾空格
        .trim();
}


// ============================================================
// 提取消息正文
//
// 原则：
// 1. 去掉当前这条消息自己的用户名 / 签名
// 2. 引用消息内部的用户名 / 时间 / 原文全部保留
// 3. 最终取消换行
// ============================================================

function getMessageText(messageElement) {

    if (!messageElement) {
        return '';
    }


    // 克隆，避免操作真实页面
    const clone =
        messageElement.cloneNode(true);


    // ========================================================
    // 只删除第一个用户信息节点
    //
    // 第一个通常属于当前消息发送者：
    //
    // 椰
    // 「签名」
    //
    // 后面的 PubChatUserInfo 如果存在，
    // 很可能属于引用消息，所以保留。
    // ========================================================

    const userInfos =
        clone.querySelectorAll(
            CONFIG.userInfoSelector
        );


    if (userInfos.length > 0) {

        userInfos[0].remove();

    }


    // ========================================================
    // 删除真正不需要的控件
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
    // 获取完整剩余文本
    // ========================================================

    const rawText =
        clone.innerText ||
        clone.textContent ||
        '';


    const text =
        cleanText(rawText);


    log(
        '最终复读内容：',
        text
    );


    return text;
}
