// ==UserScript==
// @name         hzlt!Emochi
// @namespace    https://github.com/ProjectHazelita
// @author       Project Hazelita
// @version      0.4.0
// @description  在 ChatGPT 输入框选择并渲染 QQ 表情，实时显示回复中的行内表情和超级表情
// @homepageURL  https://github.com/ProjectHazelita/hzlt-emochi
// @supportURL   https://github.com/ProjectHazelita/hzlt-emochi/issues
// @updateURL    https://raw.githubusercontent.com/ProjectHazelita/hzlt-emochi/main/hzlt!Emochi.user.js
// @downloadURL  https://raw.githubusercontent.com/ProjectHazelita/hzlt-emochi/main/hzlt!Emochi.user.js
// @match        https://chatgpt.com/*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  // Numeric entries from https://statics.aflare.top/qface/index.json (2026-12-26).
  const names = {
    0: '惊讶',
    1: '撇嘴',
    2: '色',
    3: '发呆',
    4: '得意',
    5: '流泪',
    6: '害羞',
    7: '闭嘴',
    8: '睡',
    9: '大哭',
    10: '尴尬',
    11: '发怒',
    12: '调皮',
    13: '呲牙',
    14: '微笑',
    15: '难过',
    16: '酷',
    18: '抓狂',
    19: '吐',
    20: '偷笑',
    21: '可爱',
    22: '白眼',
    23: '傲慢',
    24: '饥饿',
    25: '困',
    26: '惊恐',
    27: '流汗',
    28: '憨笑',
    29: '悠闲',
    30: '奋斗',
    31: '咒骂',
    32: '疑问',
    33: '嘘',
    34: '晕',
    35: '折磨',
    36: '衰',
    37: '骷髅',
    38: '敲打',
    39: '再见',
    41: '发抖',
    42: '爱情',
    43: '跳跳',
    46: '猪头',
    49: '拥抱',
    50: '人民币',
    53: '蛋糕',
    54: '闪电',
    55: '炸弹',
    56: '刀',
    57: '足球',
    59: '便便',
    60: '咖啡',
    61: '饭',
    63: '玫瑰',
    64: '凋谢',
    66: '爱心',
    67: '心碎',
    69: '礼物',
    74: '太阳',
    75: '月亮',
    76: '赞',
    77: '踩',
    78: '握手',
    79: '胜利',
    81: '红衣女孩',
    85: '飞吻',
    86: '怄火',
    89: '西瓜',
    96: '冷汗',
    97: '擦汗',
    98: '抠鼻',
    99: '鼓掌',
    100: '糗大了',
    101: '坏笑',
    102: '左哼哼',
    103: '右哼哼',
    104: '哈欠',
    105: '鄙视',
    106: '委屈',
    107: '快哭了',
    108: '阴险',
    109: '左亲亲',
    110: '吓',
    111: '可怜',
    112: '菜刀',
    113: '啤酒',
    114: '篮球',
    115: '乒乓',
    116: '示爱',
    117: '瓢虫',
    118: '抱拳',
    119: '勾引',
    120: '拳头',
    121: '差劲',
    122: '爱你',
    123: 'NO',
    124: 'OK',
    125: '转圈',
    126: '磕头',
    127: '回头',
    128: '跳绳',
    129: '挥手',
    130: '激动',
    131: '街舞',
    132: '献吻',
    133: '左太极',
    134: '右太极',
    135: '招财猫',
    136: '双喜',
    137: '鞭炮',
    138: '灯笼',
    139: '发财',
    140: 'K歌',
    141: '购物袋',
    142: '信封',
    143: '帅',
    144: '喝彩',
    145: '祈祷',
    146: '爆筋',
    147: '棒棒糖',
    148: '喝奶',
    149: '面条',
    150: '香蕉',
    151: '飞机',
    152: '汽车',
    153: '高铁',
    154: '列车',
    155: '动车',
    156: '云',
    157: '下雨',
    158: '钞票',
    159: '熊猫',
    160: '灯泡',
    161: '风车',
    162: '闹钟',
    163: '雨伞',
    164: '气球',
    165: '戒指',
    166: '沙发',
    167: '卷纸',
    168: '药',
    169: '手枪',
    170: '青蛙',
    171: '茶',
    172: '眨眼睛',
    173: '泪奔',
    174: '无奈',
    175: '卖萌',
    176: '小纠结',
    177: '喷血',
    178: '斜眼笑',
    179: 'doge',
    180: '惊喜',
    181: '戳一戳',
    182: '笑哭',
    183: '我最美',
    184: '河蟹',
    185: '羊驼',
    186: '栗子',
    187: '幽灵',
    188: '蛋',
    189: '棋盘',
    190: '菊花',
    191: '肥皂',
    192: '红包',
    193: '大笑',
    194: '不开心',
    195: '围巾企鹅',
    196: '侧身企鹅',
    197: '冷漠',
    198: '呃',
    199: '好棒',
    200: '求求',
    201: '点赞',
    202: '无聊',
    203: '托脸',
    204: '吃',
    205: '送花',
    206: '害怕',
    207: '花痴',
    208: '小样儿',
    209: '企鹅服',
    210: '飙泪',
    211: '我不看',
    212: '托腮',
    213: '眼花企鹅',
    214: '啵啵',
    215: '糊脸',
    216: '拍头',
    217: '扯一扯',
    218: '舔一舔',
    219: '蹭一蹭',
    220: '拽炸天',
    221: '顶呱呱',
    222: '抱抱',
    223: '暴击',
    224: '开枪',
    225: '撩一撩',
    226: '拍桌',
    227: '拍手',
    228: '恭喜',
    229: '干杯',
    230: '嘲讽',
    231: '哼',
    232: '佛系',
    233: '掐一掐',
    234: '惊呆',
    235: '颤抖',
    236: '啃头',
    237: '偷看',
    238: '扇脸',
    239: '原谅',
    240: '喷脸',
    241: '生日快乐',
    242: '头撞击',
    243: '甩头',
    244: '扔狗',
    245: '加油必胜',
    246: '加油抱抱',
    247: '口罩护体',
    260: '搬砖中',
    261: '忙到飞起',
    262: '脑阔疼',
    263: '沧桑',
    264: '捂脸',
    265: '辣眼睛',
    266: '哦哟',
    267: '头秃',
    268: '问号脸',
    269: '暗中观察',
    270: 'emm',
    271: '吃瓜',
    272: '呵呵哒',
    273: '我酸了',
    274: '太南了',
    276: '辣椒酱',
    277: '汪汪',
    278: '汗',
    279: '打脸',
    280: '击掌',
    281: '无眼笑',
    282: '敬礼',
    283: '狂笑',
    284: '面无表情',
    285: '摸鱼',
    286: '魔鬼笑',
    287: '哦',
    288: '请',
    289: '睁眼',
    290: '敲开心',
    291: '震惊',
    292: '让我康康',
    293: '摸锦鲤',
    294: '期待',
    295: '拿到红包',
    296: '真好',
    297: '拜谢',
    298: '元宝',
    299: '牛啊',
    300: '胖三斤',
    301: '好闪',
    302: '左拜年',
    303: '右拜年',
    304: '红包包',
    305: '右亲亲',
    306: '牛气冲天',
    307: '喵喵',
    308: '求红包',
    309: '谢红包',
    310: '新年烟花',
    311: '打call',
    312: '变形',
    313: '嗑到了',
    314: '仔细分析',
    315: '加油',
    316: '我没事',
    317: '菜汪',
    318: '崇拜',
    319: '比心',
    320: '庆祝',
    321: '老色痞',
    322: '拒绝',
    323: '嫌弃',
    324: '吃糖',
    325: '惊吓',
    326: '生气',
    327: '加一',
    328: '错号',
    329: '对号',
    330: '完成',
    331: '明白',
    332: '举牌牌',
    333: '烟花',
    334: '虎虎生威',
    335: '绿色小马',
    336: '豹富',
    337: '花朵脸',
    338: '我想开了',
    339: '舔屏',
    340: '热化了',
    341: '打招呼',
    342: '酸Q',
    343: '我方了',
    344: '大怨种',
    345: '红包多多',
    346: '你真棒棒',
    347: '大展宏兔',
    348: '福萝卜',
    349: '坚强',
    350: '贴贴',
    351: '敲敲',
    352: '咦',
    353: '拜托',
    354: '尊嘟假嘟',
    355: '耶',
    356: '666',
    357: '裂开',
    358: '骰子',
    359: '包剪锤',
    360: '亲亲',
    361: '狗狗笑哭',
    362: '好兄弟',
    363: '狗狗可怜',
    364: '超级赞',
    365: '狗狗生气',
    366: '芒狗',
    367: '狗狗疑问',
    368: '奥特笑哭',
    369: '彩虹',
    370: '祝贺',
    371: '冒泡',
    372: '气呼呼',
    373: '忙',
    374: '波波流泪',
    375: '超级鼓掌',
    376: '跺脚',
    377: '嗨',
    378: '企鹅笑哭',
    379: '企鹅流泪',
    380: '真棒',
    381: '路过',
    382: 'emo',
    383: '企鹅爱心',
    384: '晚安',
    385: '太气了',
    386: '呜呜呜',
    387: '太好笑',
    388: '太头疼',
    389: '太赞了',
    390: '太头秃',
    391: '太沧桑',
    392: '龙年快乐',
    393: '新年中龙',
    394: '新年大龙',
    395: '略略略',
    396: '狼狗',
    397: '抛媚眼',
    398: '超级ok',
    399: 'tui',
    400: '快乐',
    401: '超级转圈',
    402: '别说话',
    403: '出去玩',
    404: '闪亮登场',
    405: '好运来',
    406: '姐是女王',
    407: '我听听',
    408: '臭美',
    409: '送你花花',
    410: '么么哒',
    411: '一起嗨',
    412: '开心',
    413: '摇起来',
    415: '划龙舟',
    416: '中龙舟',
    417: '大龙舟',
    418: '填罐罐',
    419: '火车',
    420: '中火车',
    421: '大火车',
    422: '粽于等到你',
    423: '复兴号',
    424: '续标识',
    425: '求放过',
    426: '玩火',
    427: '偷感',
    428: '收到',
    429: '蛇年快乐',
    430: '蛇身',
    431: '蛇尾',
    432: '灵蛇献瑞',
    433: '大鸽',
    434: '鸽来了',
    435: '关我鸟事',
    436: '跟鸽走',
    437: '鸽鸽生气',
    438: '可靠',
    439: '鸽瞅瞅',
    440: '鸽喜欢',
    441: '相信鸽',
    442: '鸽王',
    443: '戳一下',
    444: '超级6',
    445: '比个心',
    446: '超级心碎',
    447: '太赞了',
    448: '放大招',
    449: '+1',
    450: '撇嘴',
    451: '色',
    452: '微笑',
    453: '发呆',
    454: '得意',
    455: '害羞',
    456: '闭嘴',
    457: '睡',
    458: '我吗',
    459: '优雅',
    460: '硬撑',
    461: '宕机',
    462: '无语',
    463: '新年快乐',
    464: '马上到',
    465: '拆红包',
    466: '羞羞哒',
    467: '摇花手',
    468: '失眠',
    469: '坚毅',
    470: '马到成功',
    471: '深情',
    472: '心动',
    473: '爱意',
    474: '给你一拳',
    475: '干饭',
    476: '不是吧',
    477: '你懂的',
    478: '对的对的',
    479: '不对不对',
    480: '散味儿',
    481: '学习',
    482: '热化了',
    483: '略',
    484: '比爱心',
    485: '开学啦',
    486: '开学啦2',
    487: '开学啦3',
    488: '开学大吉',
    489: '知识增加',
    490: '能送我吗',
    491: '自信学霸',
    492: '让我细品',
    493: '又是早八',
    494: '举杯邀月',
    495: '兔来',
    496: '阴晴圆缺',
    497: '休假了',
    498: '中!',
    499: '观月C位',
    500: '秋秋赏月',
    501: '秋秋之约',
    502: '秋秋泛舟',
    503: '秋愿达成',
    504: '同你玩',
    505: '送花花',
    506: '捡到宝了',
    507: '被发现了',
    508: '马可波罗',
    509: '李白',
    510: '妲己',
    511: '朵莉亚',
    512: '王者召唤',
    513: '王者开大',
    514: '王者连招',
    515: '王者再战',
    524: '朵莉亚',
    525: '收到收到',
    526: '欢迎',
    527: '加一加一',
    528: '雷神',
    529: '史蒂夫',
    530: '隐形女',
    531: '镭射眼',
    532: '英雄集结',
    533: '一触即发',
    534: '英雄大招',
    535: '决战时刻',
    536: '秋秋跨年',
    538: '转圈圈',
    539: '起来嗨',
    540: '看烟花',
    541: '期待跨年',
    542: '发发发',
    543: '元旦快乐',
    544: '好运加持',
  };
  const alternatePreview = new Set([394, 417, 421, 431, 487, 502, 514, 534]);
  // Numeric object keys iterate in ascending order. Prefer the larger ID except 太赞了.
  const byName = new Map(Object.entries(names).map(([id, name]) => [name, id]));
  byName.set('太赞了', '389');

  const root = [
    '[data-user-message-bubble]', '[data-response-body]',
    '[data-message-author-role="assistant"]', '[data-message-author-role="user"]'
  ].join(',');
  const code = 'pre,code,[data-markdown-copy="inline-code"],[data-markdown-copy="code-block"],[data-code-block="true"]';
  const streaming = '[data-talvt-turn-state="in_progress"] [data-markdown-text-style="assistant-message"]';
  const preview = '[data-emochi-preview]';
  const skip = `${code},kbd,samp,a,button,textarea,input,svg,math,.katex,[contenteditable]:not([contenteditable="false"]),[data-emochi]`;
  const pattern = /(!?):qq(?:\[([^\[\]\r\n]+)\]|:([0-9]+):)/g;
  function gifUrl(id) {
    const suffix = alternatePreview.has(Number(id)) ? '_1' : '';
    return `https://statics.aflare.top/qface/${id}/gif/${id}${suffix}.gif`;
  }
  const css = document.createElement('style');
  css.textContent = `
    #emochi-toggle, #emochi-picker button {
      display: grid; place-items: center; cursor: pointer; border: none;
      color: inherit; background: transparent; padding: 0; border-radius: 9px;
    }
    #emochi-toggle { width: 36px; height: 36px; flex: none; border-radius: 50%; }
    #emochi-toggle:hover, #emochi-toggle[aria-expanded=true], #emochi-picker button:hover {
      background: color-mix(in srgb, currentColor 8%, transparent);
    }
    #emochi-picker {
      --cols: 10; --cell: 46px; --line: color-mix(in srgb, currentColor 11%, transparent);
      position: fixed; inset: auto; margin: 0; padding: 0; overflow: hidden;
      width: min(496px, 100vw - 20px); border: 1px solid var(--line); border-radius: 18px;
      color: var(--text-primary, CanvasText); background: var(--bg-primary, Canvas);
      box-shadow: 0 8px 36px #0002; font: 14px/1.4 system-ui, sans-serif;
    }
    #emochi-picker:popover-open { display: flex; flex-direction: column; }
    #emochi-picker section { padding: 0 14px; }
    #emochi-picker h3 { margin: 12px 6px 5px; font: 500 13px/20px system-ui; opacity: .68; }
    #emochi-picker .faces { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); grid-auto-rows: var(--cell); }
    #emochi-picker .recent { height: calc(2 * var(--cell)); overflow: hidden; }
    #emochi-picker .recent:empty::before { content: '选过的表情会出现在这里'; grid-column: 1/-1; grid-row: span 2; place-self: center; opacity: .52; font-size: 13px; }
    #emochi-picker .catalog { height: calc(5 * var(--cell) + 44px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
    #emochi-picker img { width: min(32px, 88%); height: 32px; object-fit: contain; }
    #emochi-picker footer { display: flex; gap: 6px; padding: 7px 10px; border-top: 1px solid var(--line); }
    #emochi-picker footer button { flex: 1; height: 36px; font-weight: 500; }
    #emochi-picker button[aria-pressed=true] { background: color-mix(in srgb, currentColor 10%, transparent); }
    @media(max-width: 470px) { #emochi-picker { --cols: 7; --cell: 40px; } }
    @media(max-height: 650px) { #emochi-picker { --cell: 36px; } }
    [data-emochi-preview] + [data-emochi-source] { display: none !important; }
    [data-emochi-preview] span { animation: none !important; }
    [data-emochi] > img { display: none; }
    [data-emochi].emochi-ready {
      display: inline-block; vertical-align: -.38em; position: relative;
      max-width: 100%; line-height: 0;
    }
    [data-emochi].emochi-ready > img {
      display: block; height: 1.65em; width: auto; max-width: 100%;
      object-fit: contain; margin: 0; user-select: none;
    }
    [data-emochi].emochi-ready > span {
      position: absolute; inset: 0; overflow: hidden; white-space: nowrap;
      color: transparent; line-height: 1; user-select: text;
    }
    [data-emochi].emochi-ready > span::selection {
      color: transparent !important; background-color: transparent !important;
      text-shadow: none !important;
    }
    [data-emochi].emochi-ready.emochi-selected {
      isolation: isolate;
    }
    /* The native selection can extend beyond both edges of the image. */
    [data-emochi].emochi-ready.emochi-selected::before {
      content: ''; position: absolute; inset-inline: 0; z-index: -1; pointer-events: none;
      top: var(--emochi-selection-top, 0); height: var(--emochi-selection-height, 100%);
      background-color: var(--emochi-selection, Highlight);
    }
    .emochi-line > [data-emochi].emochi-ready.emochi-selected::before {
      border-radius: 18%;
    }
    .emochi-line:has(> .emochi-ready)::before,
    .emochi-line:has(> .emochi-ready)::after {
      content: ''; display: block; height: .35em;
    }
    .emochi-line > [data-emochi].emochi-ready { vertical-align: middle; }
    .emochi-line > [data-emochi].emochi-ready > img { height: 6em; }
    .emochi-input-token {
      display: inline-block !important; width: 1.65em; height: 1.65em;
      line-height: 1.65em !important; vertical-align: -.38em;
      overflow: clip; contain: layout; white-space: nowrap; margin: 0 1px; border-radius: 4px;
      color: transparent !important; background: center / contain no-repeat var(--emochi-input-url);
    }
    .emochi-input-super { position: relative; }
    .emochi-input-super::before {
      content: ''; position: absolute; bottom: 0; right: 1px; pointer-events: none;
      width: .7em; height: .7em; border-radius: 50%;
      box-shadow: 0 0 0 1px var(--bg-primary, Canvas);
      background: var(--color-background-accent-solid, #8839ef) center / contain no-repeat
        url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='white' d='M9.8 1.5 3.5 9h4l-1.3 5.5L12.5 7h-4z'/%3E%3C/svg%3E");
    }
    .ProseMirror:focus:has(.emochi-caret-before, .emochi-caret-after) { caret-color: transparent; }
    .ProseMirror:focus :is(.emochi-caret-before, .emochi-caret-after) {
      position: relative; color: inherit !important; -webkit-text-fill-color: transparent;
    }
    .ProseMirror:focus :is(.emochi-caret-before, .emochi-caret-after)::after {
      content: ''; position: absolute; top: 50%; transform: translateY(-50%);
      height: 1.2em; width: 1px; background: currentColor; pointer-events: none;
      animation: emochi-blink 1.06s steps(1) infinite;
    }
    .emochi-caret-before::after { inset-inline-start: 0; }
    .emochi-caret-after::after { inset-inline-end: 0; }
    @keyframes emochi-blink { 50% { opacity: 0; } }
    .emochi-input-token::selection {
      color: transparent !important; background-color: transparent !important;
      text-shadow: none !important;
    }
    .emochi-input-token.emochi-input-selected {
      background-color: var(--emochi-input-selection, Highlight);
    }
  `;
  document.head.append(css);

  function makeFace(id, token, large) {
    const face = document.createElement('span');
    face.dataset.emochi = id;
    face.title = names[id];
    const source = document.createElement('span');
    source.textContent = token;
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.referrerPolicy = 'no-referrer';
    img.onload = () => face.classList.add('emochi-ready');
    img.onerror = () => img.remove(); // Leave the original token visible.
    img.src = gifUrl(id);
    face.append(source, img);
    if (!large) return face;
    // Generated line breaks keep copied text free of layout-only newlines.
    const line = document.createElement('span');
    line.className = 'emochi-line';
    line.append(face);
    return line;
  }

  function renderText(box, createFace = makeFace) {
    if (box.closest(skip)) return;
    const parts = [];
    let text = '';

    function flush() {
      if (text.includes(':qq')) {
        // Replace from right to left so earlier offsets stay valid after a split.
        // Until Markdown closes a code span, ChatGPT may expose it as plain text.
        const tick = box.matches(preview) ? text.indexOf('`') : -1;
        const matches = Array.from((tick < 0 ? text : text.slice(0, tick)).matchAll(pattern));
        let index = parts.length - 1;
        for (const match of matches.reverse()) {
          // ChatGPT sometimes leaves the Markdown emphasis inside brackets literal.
          const id = match[3] ?? byName.get(match[2].replace(/^\*\*(.+)\*\*$/, '$1'));
          if (!Object.hasOwn(names, id)) continue;
          const end = match.index + match[0].length;
          while (parts[index].start >= end) index--;
          const last = parts[index];
          while (parts[index].start > match.index) index--;
          const first = parts[index];
          const range = document.createRange();
          range.setStart(first.node, match.index - first.start);
          range.setEnd(last.node, end - last.start);
          range.deleteContents();
          range.insertNode(createFace(id, match[0], match[1]));
        }
      }
      parts.length = 0;
      text = '';
    }

    // ChatGPT can wrap the leading ! or other token fragments in separate spans.
    // Only join text across inline formatting, never across blocks or skipped nodes.
    function visit(parent) {
      for (let node = parent.firstChild; node; node = node.nextSibling) {
        if (node.nodeType === Node.TEXT_NODE && node.length) {
          parts.push({ node, start: text.length });
          text += node.data;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          if (node.matches(skip)) {
            flush();
          } else if (node.matches('span,strong,b,em,i,s,del,u,mark,small,sub,sup')) {
            visit(node);
          } else {
            flush();
            visit(node);
            flush();
          }
        }
      }
    }
    visit(box);
    flush();
  }

  // Keep ChatGPT's live text nodes intact. A sibling participates in normal flow,
  // so wrapping, zoom, scrolling and selection work without measuring the viewport.
  const mirrors = new Map();
  const dirty = new Set();
  const selected = new Set();
  let frame = 0;

  function recycleFaces(copy) {
    const pool = new Map();
    // renderText replaces tokens from the right within each inline run.
    for (const face of copy.querySelectorAll('[data-emochi]')) {
      const token = face.textContent;
      if (!pool.has(token)) pool.set(token, []);
      pool.get(token).push(face.closest('.emochi-line') || face);
    }
    return (id, token, large) => pool.get(token)?.pop() ?? makeFace(id, token, large);
  }

  function removePreview(p) {
    const copy = mirrors.get(p);
    if (!copy) return;
    p.removeAttribute('data-emochi-source');
    copy.remove();
    mirrors.delete(p);
  }

  function updatePreview(p) {
    const old = mirrors.get(p);
    const selection = getSelection();
    if (p.isConnected && (old || p.closest(streaming)) && !selection.isCollapsed && selection.containsNode(old || p, true)) {
      selected.add(p);
      return;
    }
    selected.delete(p);
    const turn = p.closest('[data-talvt-turn-state]');
    if (!p.isConnected || !p.closest(streaming)) {
      if (old && p.isConnected && turn?.dataset.talvtTurnState === 'complete' && !p.closest('.result-streaming')) {
        renderText(p, recycleFaces(old));
      }
      removePreview(p);
      return;
    }
    if (!p.textContent.includes(':qq') || p.closest(`${skip},table`) ||
        p.querySelector('button,input,textarea,video,canvas,iframe,svg,math,.katex,img,[contenteditable]')) {
      removePreview(p);
      return;
    }
    const copy = p.cloneNode(true);
    copy.removeAttribute('data-emochi-source');
    copy.removeAttribute('id');
    for (const el of copy.querySelectorAll('[id]')) el.removeAttribute('id');
    copy.dataset.emochiPreview = '';
    renderText(copy, old ? recycleFaces(old) : makeFace);
    if (!copy.querySelector('[data-emochi]')) {
      removePreview(p);
      return;
    }
    p.dataset.emochiSource = '';
    old?.remove();
    p.before(copy);
    mirrors.set(p, copy);
  }

  function flushPreviews() {
    frame = 0;
    for (const p of dirty) updatePreview(p);
    dirty.clear();
  }

  function queuePreview(el) {
    if (!el || el.closest(preview)) return;
    const p = el.closest('p');
    if (p) {
      if (mirrors.has(p) || selected.has(p) || p.closest(streaming)) dirty.add(p);
    } else {
      for (const child of el.querySelectorAll(`${streaming} p:not(${preview})`)) dirty.add(child);
    }
    if (dirty.size && !frame) frame = requestAnimationFrame(flushPreviews);
  }

  const readyFace = '[data-emochi].emochi-ready';
  function selectionFace(node) {
    const element = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    return element?.closest?.(readyFace);
  }

  // Snap only the two endpoints. Keep native text selection and clipboard handling.
  let dragStart;
  document.addEventListener('pointerdown', event => {
    const face = event.button === 0 && !event.shiftKey && selectionFace(event.target);
    dragStart = face ? { face, x: event.clientX, y: event.clientY } : null;
  }, true);
  document.addEventListener('pointercancel', () => { dragStart = null; }, true);
  document.addEventListener('pointerup', event => {
    const start = dragStart;
    dragStart = null;
    if (event.button !== 0) return;
    const selection = getSelection();
    const end = selectionFace(event.target);
    if (start && start.face === end && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 4) {
      selection.selectAllChildren(end.firstChild);
      return;
    }
    if (!selection.rangeCount || selection.isCollapsed) return;
    const anchor = start?.face || selectionFace(selection.anchorNode);
    const focus = end || selectionFace(selection.focusNode);
    if (!anchor && !focus) return;
    const range = selection.getRangeAt(0);
    const forward = range.startContainer === selection.anchorNode && range.startOffset === selection.anchorOffset;
    const a = anchor?.firstChild || selection.anchorNode;
    const b = focus?.firstChild || selection.focusNode;
    selection.setBaseAndExtent(a, anchor ? (forward ? 0 : a.childNodes.length) : selection.anchorOffset,
      b, focus ? (forward ? b.childNodes.length : 0) : selection.focusOffset);
  }, true);

  const highlighted = new Set();
  const lineMetrics = new Map();
  function selectionMetrics(face) {
    const block = face.closest('p,li,h1,h2,h3,h4,h5,h6,blockquote') || face.parentElement;
    if (!block) return null;
    const text = getComputedStyle(block);
    const box = getComputedStyle(face);
    const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch',
      'fontVariationSettings', 'lineHeight', 'letterSpacing', 'wordSpacing',
      'textRendering', 'direction', 'fontFeatureSettings', 'fontKerning'];
    const key = [...props.map(prop => text[prop]), box.height, box.verticalAlign, box.lineHeight].join('|');
    if (lineMetrics.has(key)) return lineMetrics.get(key);
    // Native text selection paints the full line box, not the glyph bounds.
    // A single-line probe with the same face measures that box in real layout.
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;white-space:nowrap;margin:0;padding:0;border:0';
    for (const prop of props) probe.style[prop] = text[prop];
    const sample = document.createElement('span');
    sample.textContent = '字';
    const clone = face.cloneNode(true);
    clone.classList.remove('emochi-selected');
    clone.removeAttribute('id');
    for (const node of clone.querySelectorAll('[id]')) node.removeAttribute('id');
    probe.append(sample, clone);
    document.documentElement.append(probe);
    const line = probe.getBoundingClientRect();
    const copy = clone.getBoundingClientRect();
    probe.remove();
    const metrics = line.height > 0 ? { height: line.height, top: line.top - copy.top } : null;
    lineMetrics.set(key, metrics);
    return metrics;
  }
  function clearSelectionFace(face) {
    face.classList.remove('emochi-selected');
    face.style.removeProperty('--emochi-selection');
    face.style.removeProperty('--emochi-selection-height');
    face.style.removeProperty('--emochi-selection-top');
    highlighted.delete(face);
  }
  function highlightSelection() {
    const selection = getSelection();
    const range = selection.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
    for (const face of highlighted) {
      if (range && face.isConnected && range.intersectsNode(face.firstChild)) continue;
      clearSelectionFace(face);
    }
    if (!range) return;
    const common = range.commonAncestorContainer;
    const scope = common.nodeType === Node.TEXT_NODE ? common.parentElement : common;
    const single = selectionFace(scope);
    const faces = single ? [single] : scope.querySelectorAll(readyFace);
    let color;
    for (const face of faces) {
      if (highlighted.has(face) || !face.textContent || !range.intersectsNode(face.firstChild)) continue;
      color ??= getComputedStyle(face, '::selection').backgroundColor;
      if (color && color !== 'rgba(0, 0, 0, 0)') face.style.setProperty('--emochi-selection', color);
      if (!face.closest('.emochi-line')) {
        const metrics = selectionMetrics(face);
        if (metrics) {
          face.style.setProperty('--emochi-selection-height', metrics.height + 'px');
          face.style.setProperty('--emochi-selection-top', metrics.top + 'px');
        }
      }
      face.classList.add('emochi-selected');
      highlighted.add(face);
    }
  }

  document.addEventListener('selectionchange', () => {
    highlightSelection();
    for (const p of selected) queuePreview(p);
  });

  function scan(box) {
    if (!box.isConnected || box.closest('.result-streaming') || box.querySelector('.result-streaming')) return;
    // Wait for ChatGPT to finish updating the assistant's text nodes.
    const turn = box.closest('[data-talvt-turn-state]');
    if (turn && turn.dataset.talvtTurnState !== 'complete' && !box.matches('[data-user-message-bubble],[data-message-author-role="user"]')) return;
    renderText(box);
    // Keep old attachment links clickable.
    for (const a of box.querySelectorAll('a')) {
      const m = /^QQ-(352|387|425|476)\.gif$/i.exec(a.textContent.trim());
      if (m && !a.querySelector('[data-emochi]') && !a.closest(`${code},[contenteditable=true]`)) {
        a.prepend(makeFace(m[1], '', false));
      }
    }
  }
  const pending = new Set();
  let timer;
  function queue(el) {
    if (!el) return;
    const box = el.closest(root);
    if (box) pending.add(box);
    else el.querySelectorAll(root).forEach(b=>pending.add(b));
    if (!timer && pending.size) timer=setTimeout(()=>{
      timer=0;
      pending.forEach(scan);
      pending.clear();
    },160);
  }
  // QFace snowluma.is_super determines ordering only. Both modes accept every ID.
  const nativeSuper = new Set([
    5, 53, 74, 75, 114, 137, 181, 311, 312, 314, 317, 318, 319, 320, 324, 325,
    326, 333, 337, 338, 339, 341, 342, 343, 344, 345, 346, 349, 350, 351, 358, 359,
    360, 361, 362, 363, 364, 365, 366, 367, 368, 369, 370, 371, 372, 373, 374, 375,
    376, 377, 378, 379, 380, 381, 382, 383, 384, 385, 386, 387, 388, 389, 390, 391,
    392, 393, 394, 395, 396, 397, 398, 399, 400, 401, 402, 403, 404, 405, 406, 407,
    408, 409, 410, 411, 412, 413, 415, 416, 417, 418, 419, 420, 421, 422, 423, 424,
    425, 426, 427, 429, 430, 431, 432, 433, 434, 435, 436, 437, 438, 439, 440, 441,
    442, 450, 451, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 463, 464,
    465, 466, 467, 468, 469, 471, 472, 473, 474, 475, 476, 477, 478, 479, 480, 481,
    482, 483, 484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494, 495, 496, 497,
    498, 499, 500, 501, 502, 503, 504, 505, 506, 507, 508, 509, 510, 511, 512, 513,
    514, 515, 524, 528, 529, 530, 531, 532, 533, 534, 535, 536,
  ]);
  const ids = Object.keys(names);
  const nativeIds = ids.filter(id => nativeSuper.has(+id));
  const otherIds = ids.filter(id => !nativeSuper.has(+id));
  const toggle = document.createElement('button');
  toggle.id = 'emochi-toggle';
  toggle.type = 'button';
  toggle.title = 'QQ 表情';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'emochi-picker');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('width', '22');
  icon.setAttribute('height', '22');
  icon.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS(icon.namespaceURI, 'path');
  path.setAttribute('d', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M8.5 9v1 M15.5 9v1 M8 14a4.6 4.6 0 0 0 8 0');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.8');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('fill', 'none');
  icon.append(path);
  toggle.append(icon);

  const picker = document.createElement('div');
  picker.id = 'emochi-picker';
  picker.popover = 'manual';
  picker.setAttribute('role', 'dialog');
  picker.setAttribute('aria-label', 'QQ 表情');
  const historySection = document.createElement('section');
  const recent = document.createElement('div');
  recent.className = 'faces recent';
  const catalog = document.createElement('section');
  catalog.className = 'catalog';
  const footer = document.createElement('footer');
  picker.append(historySection, catalog, footer);
  document.body.append(picker);
  let large = false;
  let editor;
  let savedRange;
  const historyKey = () => 'hzlt.emochi.recent.' + (large ? 'super' : 'normal');
  const pngUrl = id => 'https://statics.aflare.top/qface/' + id + '/png/' + id + '.png';
  const previews = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const img = entry.target;
      if (!img.hasAttribute('src')) img.src = pngUrl(img.parentNode.dataset.id);
      previews.unobserve(img);
    }
  }, { root: catalog, rootMargin: '80px' });

  function heading(label) {
    const h = document.createElement('h3');
    h.textContent = label;
    return h;
  }
  historySection.append(heading('最近表情'), recent);

  function tile(id, lazy) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.id = id;
    button.title = names[id] + ' · ' + id;
    button.setAttribute('aria-label', button.title);
    const img = new Image();
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    button.append(img);
    if (lazy) previews.observe(img);
    else img.src = pngUrl(id);
    return button;
  }

  let historyIds = [];
  function showRecent() {
    const limit = 2 * Number(getComputedStyle(picker).getPropertyValue('--cols'));
    recent.replaceChildren(...historyIds.slice(0, limit).map(id => tile(id, false)));
  }

  function showMode(superMode) {
    large = superMode;
    try {
      const stored = JSON.parse(localStorage.getItem(historyKey()) || '[]');
      historyIds = stored.filter(id => Object.hasOwn(names, id));
    } catch { historyIds = []; }
    showRecent();
    for (const button of footer.children) {
      button.setAttribute('aria-pressed', String(button === footer.children[Number(large)]));
    }
    previews.disconnect();
    catalog.replaceChildren();
    function group(label, list) {
      const grid = document.createElement('div');
      grid.className = 'faces';
      grid.append(...list.map(id => tile(id, true)));
      catalog.append(heading(label), grid);
    }
    if (large) {
      group('原生超级表情', nativeIds);
      group('其他表情', otherIds);
    } else group('全部表情', ids);
    catalog.scrollTop = 0;
  }

  for (const label of ['普通表情', '超级表情']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => showMode(button === footer.lastChild);
    footer.append(button);
  }
  for (const event of ['mouseover', 'mouseout']) {
    picker.addEventListener(event, e => {
      const button = e.target.closest('button[data-id]');
      if (!button || button.contains(e.relatedTarget)) return;
      const id = button.dataset.id;
      button.firstChild.src = event === 'mouseover' ? gifUrl(id) : pngUrl(id);
    });
  }

  function rememberCaret() {
    const selection = getSelection();
    if (selection.rangeCount && editor?.contains(selection.anchorNode) && editor.contains(selection.focusNode)) {
      savedRange = selection.getRangeAt(0).cloneRange();
    }
  }
  toggle.onmousedown = picker.onmousedown = event => {
    if (event.target.closest('button')) event.preventDefault();
  };
  picker.addEventListener('click', event => {
    const id = event.target.closest('button[data-id]')?.dataset.id;
    if (!id || !editor?.isConnected) return;
    // selectionchange may still be queued after an arrow key or a drag.
    rememberCaret();
    const token = (large ? '!' : '') + (byName.get(names[id]) === id ? ':qq[' + names[id] + ']' : ':qq:' + id + ':');
    editor.focus();
    if (savedRange && editor.contains(savedRange.commonAncestorContainer)) {
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    // Use the browser's editing transaction so ProseMirror handles input and undo.
    if (!document.execCommand('insertText', false, token)) return;
    rememberCaret();
    historyIds = [id, ...historyIds.filter(prev => prev !== id)].slice(0, 20);
    try { localStorage.setItem(historyKey(), JSON.stringify(historyIds)); } catch { /* Session only. */ }
    showRecent();
  });

  function positionPicker() {
    const form = toggle.closest('form');
    if (!form) return closePicker();
    const rect = form.getBoundingClientRect();
    const above = rect.top - 18;
    const below = innerHeight - rect.bottom - 18;
    const flip = above < 300 && below > above;
    picker.style.maxHeight = Math.max(0, flip ? below : above) + 'px';
    picker.style.left = Math.max(10, Math.min(rect.left, innerWidth - picker.offsetWidth - 10)) + 'px';
    picker.style.top = (flip ? rect.bottom + 8 : rect.top - picker.offsetHeight - 8) + 'px';
  }
  const resize = new ResizeObserver(positionPicker);
  function closePicker() {
    resize.disconnect();
    previews.disconnect();
    picker.hidePopover();
    toggle.setAttribute('aria-expanded', 'false');
    catalog.replaceChildren();
    recent.replaceChildren();
  }
  toggle.onclick = () => {
    if (picker.matches(':popover-open')) return closePicker();
    rememberCaret();
    picker.showPopover();
    toggle.setAttribute('aria-expanded', 'true');
    showMode(large);
    positionPicker();
    resize.observe(toggle.closest('form'));
  };
  window.addEventListener('resize', () => {
    if (!picker.matches(':popover-open')) return;
    showRecent();
    positionPicker();
  });
  document.addEventListener('pointerdown', e => {
    if (picker.matches(':popover-open') && !picker.contains(e.target) && !toggle.contains(e.target)) closePicker();
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && picker.matches(':popover-open')) {
      e.stopPropagation();
      closePicker();
      editor.focus();
    }
  }, true);
  const inputPluginKey = 'hzltEmochiInput$';
  const editorViews = new WeakMap();
  const boundEditors = new WeakSet();
  const inputTokenCache = new WeakMap();
  let inputTools;

  function collectInputTokens(doc) {
    if (inputTokenCache.has(doc)) return inputTokenCache.get(doc);
    const tokens = [];
    doc.descendants((node, pos) => {
      if (!node.isText || node.marks.some(mark => mark.type.name === 'code')) return;
      const parent = doc.resolve(pos).parent;
      if (parent.type.spec.code || parent.type.name === 'code_block') return;
      for (const match of node.text.matchAll(pattern)) {
        const id = match[3] ?? byName.get(match[2].replace(/^\*\*(.+)\*\*$/, '$1'));
        if (!Object.hasOwn(names, id)) continue;
        tokens.push({
          from: pos + match.index, to: pos + match.index + match[0].length,
          id, large: !!match[1], token: match[0]
        });
      }
    });
    inputTokenCache.set(doc, tokens);
    return tokens;
  }

  function findDecoration(set) {
    let found = null;
    function scan(value, depth) {
      if (!value || depth > 8 || found) return;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item === 'object' && 'from' in item && 'to' in item && 'type' in item &&
              typeof item.constructor?.inline === 'function') {
            found = item;
            return;
          }
          scan(item, depth + 1);
          if (found) return;
        }
        return;
      }
      if (typeof value === 'object') {
        for (const key of Object.keys(value)) {
          if (key !== 'parent') scan(value[key], depth + 1);
          if (found) return;
        }
      }
    }
    scan(set, 0);
    return found;
  }

  function findInputTools(view) {
    if (inputTools) return inputTools;
    const state = view.state;
    const emptyDoc = state.schema.topNodeType.createAndFill();
    const SelectionCtor = state.selection.constructor;
    let selection;
    try {
      selection = SelectionCtor.atStart ? SelectionCtor.atStart(emptyDoc) : SelectionCtor.create(emptyDoc, 0);
    } catch { /* No empty probe available. */ }
    const emptyState = selection
      ? Object.assign(Object.create(Object.getPrototypeOf(state)), state, { doc: emptyDoc, selection })
      : null;
    function find(st) {
      if (!st) return null;
      for (const plugin of st.plugins) {
        if (typeof plugin.props?.decorations !== 'function') continue;
        try {
          const set = plugin.props.decorations.call(plugin, st);
          const decoration = findDecoration(set);
          if (decoration) return { set, decoration };
        } catch { /* Plugin may expect extra state fields. */ }
      }
      return null;
    }
    const result = find(state) || find(emptyState);
    const Plugin = state.plugins[0]?.constructor;
    if (!result || !Plugin || typeof result.set?.constructor?.create !== 'function' ||
        typeof result.decoration.constructor.inline !== 'function') return null;
    inputTools = {
      Plugin,
      Decoration: result.decoration.constructor,
      DecorationSet: result.set.constructor,
      TextSelection: emptyState?.selection?.constructor || SelectionCtor
    };
    return inputTools;
  }

  function findComposerView(editor) {
    for (let node = editor; node; node = node.parentElement) {
      const key = Object.keys(node).find(name =>
        name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'));
      if (!key) continue;
      let fiber = node[key];
      for (let depth = 0; fiber && depth < 60; fiber = fiber.return, depth++) {
        const props = fiber.memoizedProps || fiber.pendingProps;
        const view = props?.composerController?.view || props?.view;
        if (view && (view.dom === editor || view.dom?.contains?.(editor))) return view;
      }
    }
    return null;
  }

  function ensureInputPlugin(editor) {
    let view = editorViews.get(editor);
    if (!view || view.isDestroyed?.() || view.dom !== editor) {
      view = findComposerView(editor);
      if (!view) return false;
      editorViews.set(editor, view);
    }
    const state = view.state;
    if (state.plugins.some(plugin => String(plugin.key?.key ?? plugin.key) === inputPluginKey)) return true;
    const tools = findInputTools(view);
    if (!tools) return false;
    const selectionColor = getComputedStyle(editor, '::selection').backgroundColor;
    if (selectionColor && selectionColor !== 'rgba(0, 0, 0, 0)') {
      editor.style.setProperty('--emochi-input-selection', selectionColor);
    }
    const { Plugin, Decoration, DecorationSet, TextSelection } = tools;
    const plugin = new Plugin({
      key: { key: inputPluginKey },
      view() {
        return { update: () => normalizeInputCaret(editor) };
      },
      props: {
        decorations(state) {
          const selection = state.selection;
          const tokens = collectInputTokens(state.doc);
          const decorations = tokens.map((token, i) => {
            let caret = '';
            if (selection.empty && !view.composing) {
              if (selection.head === token.from) caret = ' emochi-caret-before';
              else if (selection.head === token.to && tokens[i + 1]?.from !== token.to) caret = ' emochi-caret-after';
            }
            const selected = !selection.empty && selection.from < token.to && selection.to > token.from;
            return Decoration.inline(token.from, token.to, {
              nodeName: 'span',
              class: 'emochi-input-token' + (token.large ? ' emochi-input-super' : '') +
                (selected ? ' emochi-input-selected' : caret),
              'data-emochi-input': token.id,
              title: (token.large ? '超级表情 · ' : '') + names[token.id] + ' · ' + token.id,
              style: `--emochi-input-url:url("${gifUrl(token.id)}")`
            });
          });
          return DecorationSet.create(state.doc, decorations);
        },
        handleKeyDown(view, event) {
          if (view.composing || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return false;
          const state = view.state;
          const tokens = collectInputTokens(state.doc);
          if (!tokens.length) return false;
          const selection = state.selection;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            const pos = selection.head;
            const token = event.key === 'ArrowLeft'
              ? tokens.find(t => pos > t.from && pos <= t.to)
              : tokens.find(t => pos >= t.from && pos < t.to);
            if (!token) return false;
            const next = event.key === 'ArrowLeft' ? token.from : token.to;
            const nextSelection = event.shiftKey
              ? TextSelection.create(state.doc, selection.anchor, next)
              : TextSelection.create(state.doc, next);
            view.dispatch(state.tr.setSelection(nextSelection));
            return true;
          }
          if (!selection.empty) return false;
          if (event.key === 'Backspace' || event.key === 'Delete') {
            const pos = selection.head;
            const token = event.key === 'Backspace'
              ? tokens.find(t => pos > t.from && pos <= t.to)
              : tokens.find(t => pos >= t.from && pos < t.to);
            if (!token) return false;
            view.dispatch(state.tr.delete(token.from, token.to));
            return true;
          }
          return false;
        },
        handleDOMEvents: {
          click(view, event) {
            if (event.button !== 0 || event.shiftKey || view.composing) return false;
            const span = event.target.closest?.('.emochi-input-token');
            if (!span || !view.dom.contains(span)) return false;
            const state = view.state;
            if (!state.selection.empty) return false;
            let from;
            try { from = view.posAtDOM(span.firstChild, 0); } catch { return false; }
            const token = collectInputTokens(state.doc).find(t => t.from === from);
            if (!token) return false;
            const rect = span.getBoundingClientRect();
            const pos = event.clientX > rect.left + rect.width / 2 ? token.to : token.from;
            view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)));
            return true;
          }
        }
      }
    });
    view.updateState(state.reconfigure({ plugins: [...state.plugins, plugin] }));
    return true;
  }

  // Keep subsequent input outside the decorated source text.
  function normalizeInputCaret(editor) {
    if (document.activeElement !== editor || editorViews.get(editor)?.composing) return;
    const selection = getSelection();
    const node = selection.anchorNode;
    if (!selection.isCollapsed || node?.nodeType !== Node.TEXT_NODE) return;
    const token = node.parentElement;
    if (!token?.classList.contains('emochi-input-token') || !editor.contains(token)) return;
    const offset = selection.anchorOffset;
    if (offset !== 0 && offset !== node.length) return;
    const index = Array.prototype.indexOf.call(token.parentNode.childNodes, token);
    selection.collapse(token.parentNode, index + (offset ? 1 : 0));
  }

  function bindInputEditor(editor) {
    if (boundEditors.has(editor)) {
      ensureInputPlugin(editor);
      return;
    }
    boundEditors.add(editor);
    const sync = () => ensureInputPlugin(editor);
    editor.addEventListener('focus', sync);
    editor.addEventListener('input', sync);
    editor.addEventListener('compositionend', sync);
    if (!sync()) requestAnimationFrame(sync);
  }

  function mountPicker() {
    const add = document.querySelector('[data-composer-navigation-target="add-context"], #composer-plus-btn');
    const input = add?.closest('form')?.querySelector('[contenteditable=true].ProseMirror');
    if (!input) return;
    if (editor !== input) {
      savedRange = null;
      editor = input;
    }
    if (toggle.previousElementSibling !== add) add.after(toggle);
    bindInputEditor(input);
  }
  mountPicker();
  document.addEventListener('selectionchange', () => {
    if (editor) normalizeInputCaret(editor);
    rememberCaret();
  });

  new MutationObserver(records=>{
    if (!toggle.isConnected || !editor?.isConnected) {
      if (picker.matches(':popover-open')) closePicker();
      mountPicker();
    }
    for(const r of records) {
      if (picker.contains(r.target)) continue;
      const el = r.type === 'characterData' ? r.target.parentElement : r.target;
      if (!el || el.closest(preview)) continue;
      if (r.type === 'characterData' || r.attributeName === 'data-talvt-turn-state') {
        queuePreview(el);
      } else if (r.type === 'childList') {
        if (el.closest('p')) queuePreview(el);
        else for (const node of r.addedNodes) if (node.nodeType === 1) queuePreview(node);
      }
      if(r.type==='characterData') queue(r.target.parentElement);
      else if(r.type==='attributes') {
        if (r.attributeName === 'data-talvt-turn-state' || (r.oldValue || '').includes('result-streaming')) {
          queue(r.target);
        }
      } else {
        if(r.target.closest(root)) queue(r.target);
        else for(const n of r.addedNodes) if(n.nodeType===1) queue(n);
      }
    }
    for (const [p, copy] of mirrors) {
      if (!p.isConnected || !p.closest(streaming) || copy.nextSibling !== p) queuePreview(p);
    }
  }).observe(document.body,{
    subtree:true, childList:true, characterData:true, attributes:true,
    attributeFilter:['class','data-talvt-turn-state'], attributeOldValue:true
  });
  queuePreview(document.body);
  queue(document.body);
})();
