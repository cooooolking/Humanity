import type { AmbientSpark, CreationMedium, EraCategory, HumanCreation } from '../types/archive';
import { GENESIS_PREVIOUS_HASH, sealCreationBlock } from '../utils/blockchain';

interface RawSeedArtifact {
  id: string;
  accessionNumber: string;
  title: string;
  authorName: string;
  era: EraCategory;
  eraLabel: string;
  year: number;
  lat: number;
  lng: number;
  tags: string[];
  medium: CreationMedium;
  paperStyle: HumanCreation['paperStyle'];
  content: string;
  excerpt: string;
  location: string;
  imageUrl?: string;
  imageCaption?: string;
  svgSketch?: string;
  voiceRhythm?: number[];
  resonanceCount: number;
  createdAt: string;
  marginNotes: { id: string; authorName: string; body: string; createdAt: string }[];
  authorId?: string;
  poolStatus?: HumanCreation['poolStatus'];
  upvotes?: number;
  downvotes?: number;
  revisionCount?: number;
  takedownDeadlineOffsetHours?: number;
  queuedAt?: string;
  publishedAt?: string;
}

const RAW_SEEDS: RawSeedArtifact[] = [
  {
    id: 'seed-cave-handprints',
    accessionNumber: 'HUM-0001',
    title: '洞壁上的红赭石手印',
    authorName: '无名先祖',
    era: 'ancient',
    eraLabel: '约公元前 30,000 年',
    year: -30000,
    lat: -4.97,
    lng: 119.65,
    tags: ['原始涂鸦', '手稿器物'],
    medium: 'artifact',
    paperStyle: 'kraft',
    location: '印尼苏拉威西 · 马罗斯岩洞',
    imageUrl: '/src/assets/images/hero_cave_handprint_1796555886523.jpg',
    imageCaption: '图 1 · 矿物质红赭石吹绘手印与炭笔野牛，火光下的第一声自我宣告。',
    content:
      '在文字尚未诞生的潮湿岩洞里，有人把碾碎的红赭石含在口中，将左手紧贴在冰凉起伏的砂岩上，用力吹出一团粗糙的赤色雾气。\n\n掌心挪开的一瞬，黑暗里留下了一个并不规整的空白轮廓。它没有实用价值，不能用来狩猎，也不能抵御寒冬，却向三万年后的我们发出了人类历史上第一句清晰的呐喊：\n\n「我曾站在这里。我见过火、风和奔跑的野牛，我活着。」',
    excerpt: '在文字尚未诞生的潮湿岩洞里，有人将左手紧贴砂岩吹出红赭石——那是人类向三万年后发出的第一句「我曾在此」。',
    resonanceCount: 418,
    createdAt: '2026-01-01T00:00:00.000Z',
    marginNotes: [
      {
        id: 'mn-1',
        authorName: '周行',
        body: '每次看到史前手印都会鼻酸，隔着几万年，我们的掌纹和孤独竟然一模一样。',
        createdAt: '2026-02-11T14:22:00.000Z',
      },
      {
        id: 'mn-2',
        authorName: '素年',
        body: '所有精致艺术的起点，都不过是想在消失之前留下一道歪斜的印记。',
        createdAt: '2026-03-04T09:15:00.000Z',
      },
    ],
  },
  {
    id: 'seed-clay-spiral',
    accessionNumber: 'HUM-0002',
    title: '带有拇指指纹的泥陶碗',
    authorName: '河谷制陶人',
    era: 'ancient',
    eraLabel: '约公元前 4,200 年',
    year: -4200,
    lat: 34.26,
    lng: 108.94,
    tags: ['手稿器物', '原始涂鸦'],
    medium: 'artifact',
    paperStyle: 'stone',
    location: '中国渭水流域 · 半坡遗址',
    imageUrl: '/src/assets/images/artifact_clay_vessel_1796555888447.jpg',
    imageCaption: '图 2 · 未施釉手捏粗陶，外壁残留制陶人按压与树枝划刻的螺旋纹。',
    content:
      '这只陶碗口沿歪斜，胎壁厚薄不均，甚至没有经过快轮修整。但在尚未干透的湿泥上，制作者用小木棍缓慢地划出了一圈又一圈向内收束的螺旋。\n\n在碗腹左侧，至今清晰地保留着三枚深陷的拇指指纹。烧窑的火把那一秒的体温和手掌的力道永远固定在了陶土里。粗糙从来不是缺陷，而是手与泥土彼此妥协的证据。',
    excerpt: '这只口沿歪斜的手捏粗陶上，保留着三枚深陷的拇指指纹——窑火把六千年前那一秒的体温永远留在了泥土里。',
    resonanceCount: 237,
    createdAt: '2026-01-12T08:30:00.000Z',
    marginNotes: [
      {
        id: 'mn-3',
        authorName: '陶然',
        body: '工业流水线可以造出误差零点零一毫米的杯子，但只有歪掉的碗里住着一个真实的人。',
        createdAt: '2026-03-19T18:40:00.000Z',
      },
    ],
  },
  {
    id: 'seed-xuan-ink-wu',
    accessionNumber: 'HUM-0003',
    title: '废宣纸上的半截墨痕',
    authorName: '江南抄书人',
    era: 'manuscript',
    eraLabel: '1894 年冬',
    year: 1894,
    lat: 30.0,
    lng: 120.58,
    tags: ['手稿器物', '诗与歌谣'],
    medium: 'artifact',
    paperStyle: 'xuan',
    location: '中国绍兴 · 旧宅阁楼',
    imageUrl: '/src/assets/images/artifact_ink_scroll_1796555888201.jpg',
    imageCaption: '图 3 · 生宣纸上的枯笔涨墨与角落朱砂「無」印，纤维毛边自然撕裂。',
    content:
      '在一摞残破账簿的夹层里发现这张试笔废纸。水墨在未经矾制的生宣上失控地晕开，飞白与浓墨撞成一片近乎蛮荒的山形。\n\n写字的人显然无意留名，只在纸角随手按下一方早已磨损的朱砂小印。比起端正的馆阁体，这几笔带着犹豫、停顿与失手的墨迹，反而藏着那个冬夜里最真实的心跳和叹息。',
    excerpt: '失控晕开的试笔废纸与磨损的朱砂小印——比起端正字帖，这几笔停顿与失手藏着冬夜里最真实的心跳。',
    resonanceCount: 312,
    createdAt: '2026-01-25T11:10:00.000Z',
    marginNotes: [
      {
        id: 'mn-4',
        authorName: '墨池',
        body: '“失手”才是生命力的缝隙，水墨渗进纸纤维的速度，像极了情绪本身。',
        createdAt: '2026-04-02T21:05:00.000Z',
      },
    ],
  },
  {
    id: 'seed-charcoal-stargazer',
    accessionNumber: 'HUM-0004',
    title: '停电夜里仰望星空的炭笔涂鸦',
    authorName: '陈屿',
    era: 'contemporary',
    eraLabel: '2025 年秋',
    year: 2025,
    lat: 29.56,
    lng: 106.55,
    tags: ['原始涂鸦', '灵魂独白'],
    medium: 'sketch',
    paperStyle: 'xuan',
    location: '中国重庆 · 顶楼天台',
    imageUrl: '/src/assets/images/artifact_charcoal_sketch_1796555887418.jpg',
    imageCaption: '图 4 · 手工棉纸上的柳炭速写，纸边可见指腹涂抹留下的灰黑炭印。',
    content:
      '昨晚整条街停电两个小时，手机只剩百分之四的电量。没有推送、没有短视频，连空调外机的嗡鸣都停了。\n\n我摸黑翻出一截中学时剩下的炭条和一张毛边纸，凭记忆胡乱涂了一个站在山坡上看月亮的小人。比例全画歪了，手指也蹭得乌黑，可画完那一刻，我突然觉得自己重新拥有了这具身体。',
    excerpt: '停电两小时后，用旧炭条在毛边纸上画了一个比例歪斜的看星人——画完那一刻，我重新拥有了自己的身体。',
    resonanceCount: 289,
    createdAt: '2026-02-09T22:45:00.000Z',
    marginNotes: [
      {
        id: 'mn-5',
        authorName: '阿苔',
        body: '纸边蹭脏的炭灰太动人了，那是手掌曾经压在纸面上的证明。',
        createdAt: '2026-05-01T16:12:00.000Z',
      },
    ],
  },
  {
    id: 'seed-monologue-tremor',
    accessionNumber: 'HUM-0005',
    title: '写给完美时代的一封笨拙情书',
    authorName: '林晚',
    era: 'contemporary',
    eraLabel: '2026 年 11 月',
    year: 2026,
    lat: 32.06,
    lng: 118.79,
    tags: ['灵魂独白'],
    medium: 'monologue',
    paperStyle: 'xuan',
    location: '中国南京 · 凌晨两点的旧书桌',
    content:
      '今天我读了十篇由模型生成的文章，它们逻辑严密、辞藻妥帖，连标点都像用尺子量过一样体面。但我一个字也没记住。\n\n后来我翻开外婆生前记菜价的旧本子，里面把“番茄”写成“番加”，把“姜”多画了一横，页脚还沾着半圈酱油印。盯着那个写错的字，我竟然哭了十分钟。\n\n我想留在这里的，不是更聪明的答案，而是我词不达意时的停顿、写错后涂掉的一团墨、以及明知终将遗忘却依然想对陌生人说一声“你还好吗”的执拗。',
    excerpt: '外婆把“番茄”写成“番加”的旧账本，比世上所有逻辑严密的生成文本都更令我落泪。',
    resonanceCount: 541,
    createdAt: '2026-03-02T02:14:00.000Z',
    marginNotes: [
      {
        id: 'mn-6',
        authorName: '陆白',
        body: '“写错后涂掉的一团墨”——人类之所以为人，就是因为我们从不完美，却依然笨拙地爱着。',
        createdAt: '2026-05-14T23:51:00.000Z',
      },
    ],
  },
  {
    id: 'seed-voice-rain-platform',
    accessionNumber: 'HUM-0006',
    title: '末班绿皮火车站台的雨声与哼唱',
    authorName: '远行者 K',
    era: 'contemporary',
    eraLabel: '2026 年梅雨季',
    year: 2026,
    lat: 27.56,
    lng: 109.99,
    tags: ['声音留痕', '诗与歌谣'],
    medium: 'voice',
    paperStyle: 'stone',
    location: '中国怀化 · 旧月台',
    voiceRhythm: [18, 34, 26, 62, 78, 45, 31, 88, 94, 52, 40, 68, 72, 35, 22, 55, 81, 49, 28, 36, 64, 42, 19, 24],
    content:
      '【声音文本转录 · 时长 00:48】\n\n铁皮雨棚被大雨敲得噼啪作响，远处广播滋滋啦啦报着晚点通知。我对着口袋里的录音笔小声哼了一段外公哄我睡觉时的山歌，跑调了两次，最后自己忍不住笑出声。\n\n如果一百年后这里不再有绿皮火车，也不再有人用方言唱这段跑调的曲子，至少这一段杂音和笑声已经刻进了链上的时间里。',
    excerpt: '铁皮雨棚的大雨声里，一段跑调两次却忍不住笑出声的方言山歌录音转录。',
    resonanceCount: 164,
    createdAt: '2026-04-18T19:20:00.000Z',
    marginNotes: [],
  },
  {
    id: 'seed-rough-svg-tree',
    accessionNumber: 'HUM-0007',
    title: '一笔不停画完的窗外老槐树',
    authorName: '七岁的小禾',
    era: 'contemporary',
    eraLabel: '2026 年初夏',
    year: 2026,
    lat: 36.65,
    lng: 117.12,
    tags: ['原始涂鸦'],
    medium: 'sketch',
    paperStyle: 'kraft',
    location: '中国济南 · 老院子窗台',
    svgSketch: `<svg viewBox="0 0 360 220" xmlns="http://www.w3.org/2000/svg" fill="none">
      <path d="M175 198 C173 162, 178 138, 172 104 C168 84, 152 72, 134 56 M174 114 C192 92, 214 78, 232 62 M173 132 C152 122, 130 116, 112 104 M176 92 C178 70, 185 52, 194 36" stroke="#231F1B" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M104 96 C92 70, 118 42, 150 40 C166 22, 206 20, 226 42 C258 44, 272 78, 250 102 C264 124, 234 148, 202 138 C182 148, 146 146, 126 132 C98 134, 88 112, 104 96 Z" stroke="#231F1B" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="6 4 14 3"/>
      <circle cx="288" cy="48" r="14" stroke="#9A3412" stroke-width="2.4"/>
      <path d="M74 198 Q178 190 292 200" stroke="#575049" stroke-width="2" stroke-linecap="round"/>
      <path d="M242 184 L247 170 L252 185 M120 192 C118 182, 126 180, 127 192" stroke="#575049" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,
    content:
      '小禾说树干歪歪扭扭是因为风太大了，右上角那个红色的圆圈不是太阳，是一只落单的红气球。\n\n孩子下笔从不犹豫，也不担心画得像不像。等我们长大以后，反而花了一辈子去重新学习这种毫无防备的诚实。',
    excerpt: '孩子用歪扭线条画下的窗外老槐树与一只红气球——下笔从不犹豫，毫无防备的诚实。',
    resonanceCount: 205,
    createdAt: '2026-05-20T15:05:00.000Z',
    marginNotes: [
      {
        id: 'mn-7',
        authorName: '迟迟',
        body: '把红气球挂在树梢的想象力，值得永久存证。',
        createdAt: '2026-06-01T10:00:00.000Z',
      },
    ],
  },
  {
    id: 'seed-future-fern-letter',
    accessionNumber: 'HUM-0008',
    title: '夹着蕨叶的星图笔记本 · 致 2150 年的你',
    authorName: '守夜人阿莫',
    era: 'future',
    eraLabel: '封存于 2026 · 致 2150 年',
    year: 2150,
    lat: 59.33,
    lng: 18.07,
    tags: ['致未来书', '灵魂独白'],
    medium: 'monologue',
    paperStyle: 'kraft',
    location: '斯德哥尔摩 · 冬季书房',
    imageUrl: '/src/assets/images/artifact_future_notebook_1796555891692.jpg',
    imageCaption: '图 5 · 线装牛皮纸笔记、压干的野生蕨叶与手绘仙后座星图。',
    content:
      '一百二十四年后的陌生人：\n\n如果你在某个早已更换过无数代介质的存储节点里打开了这份文档，请相信，2026 年的秋天依然有清冽的桂花味，山坡上依然长着锯齿边缘的野生蕨类。\n\n我们身处一个技术飞速狂奔的年代，常常害怕自己的记忆会被海量信息稀释、覆盖、改写。所以我把一片风干的蕨叶夹进线装本，用蘸水笔笨拙地描下今晚窗外的猎户座与仙后座，并把它计算成一串不可篡改的哈希值留在这里。\n\n无论那时的你们生活在深海、轨道站还是依旧守在某片土地上，请记得：我们也曾仰望同一片星空，也曾因渺小而战栗，因彼此看见而获得勇气。',
    excerpt: '把一片风干蕨叶与手绘猎户座封存给 2150 年的陌生人：我们也曾仰望同一片星空，因彼此看见而获得勇气。',
    resonanceCount: 376,
    createdAt: '2026-11-28T23:55:00.000Z',
    marginNotes: [
      {
        id: 'mn-8',
        authorName: '明昼',
        body: '希望 2150 年还有人能闻到秋天的桂花，也能读懂这行手写体的温度。',
        createdAt: '2026-12-01T08:12:00.000Z',
      },
    ],
  },
  // --- Live Appraisal Pool & Public Queue Community Entries (NOT yet on World Earth) ---
  {
    id: 'pool-appraisal-darkroom',
    accessionNumber: 'HUM-0009',
    title: '暗房红灯下未显影完的半张家书',
    authorName: '许砚',
    era: 'manuscript',
    eraLabel: '1993 年冬',
    year: 1993,
    lat: 39.9,
    lng: 116.4,
    tags: ['手稿器物', '灵魂独白'],
    medium: 'monologue',
    paperStyle: 'kraft',
    location: '北京 · 胡同照相馆暗房',
    content:
      '定影液快耗尽的时候，我在相纸边缘用铅笔草草抄下了父亲来信的最后两行：“北风大，棉鞋记得烘透再穿。”\n\n照片本身洗坏了，人影糊成一片灰雾，反而是相纸背面这十二个歪斜的铅笔字留到了今天。',
    excerpt: '照片洗坏成一片灰雾，反而是相纸背面用铅笔抄下的“棉鞋记得烘透再穿”留到了今天。',
    resonanceCount: 9,
    createdAt: '2026-12-05T19:10:00.000Z',
    poolStatus: 'appraisal',
    upvotes: 3,
    downvotes: 2,
    revisionCount: 0,
    marginNotes: [
      {
        id: 'pm-1',
        authorName: '阿槐',
        body: '文字很真挚，如果能补充一下相纸尺寸或具体胡同旧址，史料价值会更完整。',
        createdAt: '2026-12-05T20:15:00.000Z',
      },
      {
        id: 'pm-2',
        authorName: '旧胶卷',
        body: '1993 年确实还在用手工显影盘，细节经得起推敲，我投赞。',
        createdAt: '2026-12-05T21:40:00.000Z',
      },
      {
        id: 'pm-3',
        authorName: '路人丙',
        body: '叙事有点简短，希望能再多写几句当时的气味或声音。',
        createdAt: '2026-12-06T00:10:00.000Z',
      },
    ],
  },
  {
    id: 'pool-appraisal-lunar-soil',
    accessionNumber: 'HUM-0010',
    title: '2099 年月球水培舱里的第一把仿生泥土',
    authorName: '观测员 07',
    era: 'future',
    eraLabel: '致 2099 年',
    year: 2099,
    lat: 48.85,
    lng: 2.35,
    tags: ['致未来书', '原始涂鸦'],
    medium: 'monologue',
    paperStyle: 'stone',
    location: '巴黎 · 天文台旧楼',
    content:
      '也许到了 2099 年，人类在月球穹顶下种菜根本不需要真正的泥土，但我猜一定还会有人偷偷把地球泥巴装在玻璃瓶里，晚上拿出来闻一闻雨后的土腥味。',
    excerpt: '也许 2099 年月球穹顶不再需要泥土，但一定仍有人偷偷把地球泥巴装在玻璃瓶里闻雨后的土腥味。',
    resonanceCount: 4,
    createdAt: '2026-12-05T22:00:00.000Z',
    poolStatus: 'appraisal',
    upvotes: 1,
    downvotes: 4,
    revisionCount: 0,
    marginNotes: [
      {
        id: 'pm-4',
        authorName: '理查德',
        body: '想法浪漫，但更像随口一句话，缺乏真实个人经历的肌理，暂点踩。',
        createdAt: '2026-12-05T23:05:00.000Z',
      },
      {
        id: 'pm-5',
        authorName: '青石',
        body: '建议补充你为什么对“土腥味”有执念，让情感更落地一些。',
        createdAt: '2026-12-06T01:12:00.000Z',
      },
    ],
  },
  {
    id: 'pool-countdown-qinling',
    accessionNumber: 'HUM-0011',
    title: '秦岭古道石壁上疑似先秦刻符抄录（待核校）',
    authorName: '山野行人',
    authorId: 'local-archivist',
    era: 'ancient',
    eraLabel: '约公元前 800 年（待核实）',
    year: -800,
    lat: 33.85,
    lng: 107.75,
    tags: ['原始涂鸦', '手稿器物'],
    medium: 'artifact',
    paperStyle: 'kraft',
    location: '中国陕西 · 秦岭褒斜道旁',
    content:
      '徒步经过一处塌方山壁时随手抄下三道类似云雷纹的刻痕。当时天快黑了，记不清具体山谷地名，年代也是凭直觉估算为先秦，先记录在此供大家考证。',
    excerpt: '徒步抄下三道疑似先秦云雷刻痕，因年代与坐标尚未核实，社区评议触发下架倒计时，等待创作者更正重提。',
    resonanceCount: 3,
    createdAt: '2026-12-05T14:30:00.000Z',
    poolStatus: 'takedown_countdown',
    upvotes: 1,
    downvotes: 7,
    revisionCount: 0,
    takedownDeadlineOffsetHours: 19,
    marginNotes: [
      {
        id: 'pm-6',
        authorName: '古文字学徒',
        body: '年代标注“约公元前 800 年”缺少依据，褒斜道摩崖石刻多为汉魏时期，建议改为“年代待考（民间徒步记录）”并更正年份。',
        createdAt: '2026-12-05T16:00:00.000Z',
      },
      {
        id: 'pm-7',
        authorName: '林深',
        body: '同意楼上，信息准确度需要修正，不是不欢迎粗糙记录，而是不要把猜测写成确定史实。',
        createdAt: '2026-12-05T17:22:00.000Z',
      },
      {
        id: 'pm-8',
        authorName: '川谷',
        body: '补上更真实的现场感受和诚实的“待考”标注，我立刻改赞。',
        createdAt: '2026-12-05T18:45:00.000Z',
      },
    ],
  },
  {
    id: 'pool-queued-abacus',
    accessionNumber: 'HUM-0012',
    title: '凌晨四点菜市场木算盘的清脆声响',
    authorName: '陈阿婆的孙女',
    era: 'contemporary',
    eraLabel: '2026 年秋',
    year: 2026,
    lat: 23.13,
    lng: 113.26,
    tags: ['声音留痕', '灵魂独白'],
    medium: 'voice',
    paperStyle: 'xuan',
    location: '中国广州 · 西关老菜市',
    voiceRhythm: [28, 54, 42, 76, 65, 38, 84, 71, 46, 58, 90, 44, 33, 62, 78, 51],
    content:
      '外婆摆了四十二年菜摊，一直拒绝换电子语音播报器。她说木算盘珠子撞在一起的脆响，才是天亮的声音。\n\n今早四点帮她出摊时录下了这一分十二秒的算盘声和街坊互相问早的粤语，互动已破百条，正在公共池排队准备点亮地球。',
    excerpt: '外婆摆摊四十二年的木算盘脆响与街坊早安声——已突破百条社区互动，正在公共池排队等候入世。',
    resonanceCount: 64,
    createdAt: '2026-12-05T08:00:00.000Z',
    poolStatus: 'queued_public',
    upvotes: 64,
    downvotes: 18,
    revisionCount: 0,
    queuedAt: '2026-12-06T01:20:00.000Z',
    marginNotes: [
      {
        id: 'pm-9',
        authorName: '穗城旧梦',
        body: '木算盘和清晨塑料袋的摩擦声太真实了，听见就想起小时候跟着奶奶买菜。',
        createdAt: '2026-12-05T10:15:00.000Z',
      },
    ],
  },
  {
    id: 'pool-queued-papermaker',
    accessionNumber: 'HUM-0013',
    title: '写给三百年后最后一位手工抄纸匠',
    authorName: '泾县小徒',
    era: 'future',
    eraLabel: '2026 · 致 2326 年',
    year: 2140,
    lat: 30.69,
    lng: 118.41,
    tags: ['手稿器物', '致未来书'],
    medium: 'monologue',
    paperStyle: 'xuan',
    location: '中国安徽 · 泾县纸坊',
    content:
      '今天跟着师父捞了三百二十张檀皮宣纸，手腕肿得抬不起来。水温只有七度，竹帘提起时青檀纤维顺着水纹交织在一起，像一张有呼吸的网。\n\n希望三百年后，仍有人愿意把双手浸进冷水里，为一首还没有被写出来的诗造一张纸。',
    excerpt: '七度冷水里捞出的三百二十张檀皮宣纸——以 82% 社区赞同率通过鉴定，正在每日千条公共队列中候场。',
    resonanceCount: 28,
    createdAt: '2026-12-05T11:20:00.000Z',
    poolStatus: 'queued_public',
    upvotes: 18,
    downvotes: 4,
    revisionCount: 0,
    queuedAt: '2026-12-06T02:45:00.000Z',
    marginNotes: [
      {
        id: 'pm-10',
        authorName: '纸鸢',
        body: '这正是 Humanity 最应该永久保存的手艺与心境，支持入世！',
        createdAt: '2026-12-05T15:30:00.000Z',
      },
    ],
  },
];

export function buildCuratedSeedCreations(): HumanCreation[] {
  const result: HumanCreation[] = [];
  let prevHash = GENESIS_PREVIOUS_HASH;
  const nowMs = Date.now();

  RAW_SEEDS.forEach((seed, idx) => {
    const blockIndex = idx + 1;
    const proof = sealCreationBlock(
      {
        title: seed.title,
        authorName: seed.authorName,
        era: seed.era,
        eraLabel: seed.eraLabel,
        medium: seed.medium,
        content: seed.content,
      },
      blockIndex,
      prevHash,
      seed.createdAt
    );
    prevHash = proof.blockHash;

    const poolStatus = seed.poolStatus ?? 'world_live';
    const takedownDeadlineAt =
      seed.takedownDeadlineOffsetHours !== undefined
        ? new Date(nowMs + seed.takedownDeadlineOffsetHours * 3600 * 1000).toISOString()
        : undefined;

    result.push({
      id: seed.id,
      accessionNumber: seed.accessionNumber,
      title: seed.title,
      authorId: seed.authorId ?? 'curated-archive',
      authorName: seed.authorName,
      era: seed.era,
      eraLabel: seed.eraLabel,
      year: seed.year,
      lat: seed.lat,
      lng: seed.lng,
      tags: seed.tags,
      medium: seed.medium,
      paperStyle: seed.paperStyle,
      content: seed.content,
      excerpt: seed.excerpt,
      location: seed.location,
      imageUrl: seed.imageUrl,
      imageCaption: seed.imageCaption,
      svgSketch: seed.svgSketch,
      voiceRhythm: seed.voiceRhythm,
      visibility: 'public',
      resonanceCount: seed.resonanceCount,
      proof,
      createdAt: seed.createdAt,
      source: 'curated',
      marginNotes: seed.marginNotes.map((mn) => ({
        ...mn,
        creationId: seed.id,
        authorId: 'curated-reader',
      })),
      poolStatus,
      upvotes: seed.upvotes ?? Math.max(12, Math.round(seed.resonanceCount * 0.6)),
      downvotes: seed.downvotes ?? Math.max(1, Math.round(seed.resonanceCount * 0.04)),
      revisionCount: seed.revisionCount ?? 0,
      takedownDeadlineAt,
      queuedAt: seed.queuedAt,
      publishedAt: poolStatus === 'world_live' ? seed.publishedAt ?? seed.createdAt : undefined,
    });
  });

  return result;
}

/**
 * Deterministic global human civilization spark field across all continents and historical epochs.
 * Gives the 3D Earth authentic global density while keeping each spark meaningful and inspectable.
 */
interface CivilizationHub {
  region: string;
  lat: number;
  lng: number;
  spreadLat: number;
  spreadLng: number;
  count: number;
  minYear: number;
  maxYear: number;
  titles: string[];
  tags: string[];
  mediums: CreationMedium[];
}

const CIVILIZATION_HUBS: CivilizationHub[] = [
  {
    region: '法国 · 肖维与拉斯科岩廊',
    lat: 44.8,
    lng: 2.9,
    spreadLat: 5.5,
    spreadLng: 8.5,
    count: 26,
    minYear: -30000,
    maxYear: 2026,
    titles: ['火把光里的奔马炭迹', '旧街角咖啡馆餐巾纸草图', '塞纳河畔的匿名十四行诗', '石拱门下的手风琴录音'],
    tags: ['原始涂鸦', '诗与歌谣', '手稿器物', '灵魂独白'],
    mediums: ['artifact', 'sketch', 'monologue', 'voice'],
  },
  {
    region: '北欧 · 斯德哥尔摩与峡湾',
    lat: 59.8,
    lng: 16.5,
    spreadLat: 6.2,
    spreadLng: 9.0,
    count: 22,
    minYear: -4000,
    maxYear: 2026,
    titles: ['极夜窗前的木炭风景', '峡湾石刻上的海船符号', '冬日壁炉旁的录音独白', '渡轮甲板手写明信片'],
    tags: ['灵魂独白', '声音留痕', '原始涂鸦', '诗与歌谣'],
    mediums: ['monologue', 'voice', 'sketch', 'artifact'],
  },
  {
    region: '地中海 · 雅典、罗马与伊斯坦布尔',
    lat: 39.2,
    lng: 21.8,
    spreadLat: 5.5,
    spreadLng: 11.5,
    count: 24,
    minYear: -2600,
    maxYear: 2026,
    titles: ['陶片上的无名思念', '橄榄树下的残缺赞美诗', '港口钟声与海风留痕', '石阶上的粉笔几何画'],
    tags: ['诗与歌谣', '手稿器物', '声音留痕', '原始涂鸦'],
    mediums: ['artifact', 'monologue', 'voice', 'sketch'],
  },
  {
    region: '两河流域与尼罗河谷',
    lat: 31.0,
    lng: 37.5,
    spreadLat: 5.2,
    spreadLng: 9.0,
    count: 18,
    minYear: -5200,
    maxYear: 2024,
    titles: ['湿泥板上的楔形收粮记', '莎草纸边缘的星象批注', '沙漠夜风中的古老民谣', '市集里的手绘香料地图'],
    tags: ['手稿器物', '诗与歌谣', '声音留痕'],
    mediums: ['artifact', 'monologue', 'voice'],
  },
  {
    region: '东亚 · 黄河、长江与京都',
    lat: 33.4,
    lng: 116.5,
    spreadLat: 8.5,
    spreadLng: 14.5,
    count: 34,
    minYear: -7000,
    maxYear: 2026,
    titles: ['甲骨残片上的问雨辞', '旧书页眉的朱笔批语', '梅雨夜阳台的口琴录音', '公交车窗哈气画下的山峰', '写给十年后自己的便签'],
    tags: ['手稿器物', '灵魂独白', '诗与歌谣', '声音留痕', '原始涂鸦'],
    mediums: ['artifact', 'monologue', 'voice', 'sketch'],
  },
  {
    region: '南亚 · 恒河与德干高原',
    lat: 21.5,
    lng: 78.5,
    spreadLat: 7.5,
    spreadLng: 7.5,
    count: 16,
    minYear: -3500,
    maxYear: 2026,
    titles: ['贝叶经角落的莲花素描', '季风雨前的手鼓节拍', '旧车站手写的告别信'],
    tags: ['诗与歌谣', '声音留痕', '手稿器物'],
    mediums: ['artifact', 'voice', 'monologue'],
  },
  {
    region: '非洲 · 撒哈拉岩画与东非裂谷',
    lat: 5.5,
    lng: 24.0,
    spreadLat: 16.0,
    spreadLng: 14.0,
    count: 16,
    minYear: -25000,
    maxYear: 2026,
    titles: ['红砂岩上的长颈鹿刻痕', '赤道草原晚风中的鼓点', '手织布上的记忆纹样'],
    tags: ['原始涂鸦', '声音留痕', '手稿器物'],
    mediums: ['artifact', 'voice', 'sketch'],
  },
  {
    region: '北美 · 纽约、芝加哥与西海岸',
    lat: 39.5,
    lng: -94.0,
    spreadLat: 8.0,
    spreadLng: 22.0,
    count: 26,
    minYear: -8000,
    maxYear: 2026,
    titles: ['峡谷岩壁上的星辰螺旋', '凌晨地铁车厢里的圆珠笔速写', '磁带机里失真的木吉他独奏', '写给未知星系的纸质信笺'],
    tags: ['灵魂独白', '原始涂鸦', '声音留痕', '致未来书'],
    mediums: ['sketch', 'voice', 'monologue', 'artifact'],
  },
  {
    region: '拉美 · 玛雅雨林与安第斯山脉',
    lat: -12.0,
    lng: -68.5,
    spreadLat: 14.0,
    spreadLng: 11.0,
    count: 18,
    minYear: -9000,
    maxYear: 2026,
    titles: ['圣克鲁斯手印洞壁残影', '安第斯结绳记事的余韵', '雨林夜色里的手写诗歌'],
    tags: ['原始涂鸦', '诗与歌谣', '手稿器物'],
    mediums: ['artifact', 'monologue', 'sketch'],
  },
  {
    region: '大洋洲 · 澳洲内陆与群岛',
    lat: -25.0,
    lng: 136.0,
    spreadLat: 9.0,
    spreadLng: 12.0,
    count: 12,
    minYear: -24000,
    maxYear: 2026,
    titles: ['红土岩棚的梦创时代点画', '南太平洋潮汐与贝壳笛声', '荒原星空下的手绘日记'],
    tags: ['原始涂鸦', '声音留痕', '灵魂独白'],
    mediums: ['artifact', 'voice', 'monologue'],
  },
];

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function buildAmbientHistoricalSparks(): AmbientSpark[] {
  const rand = seededRandom(20261206);
  const sparks: AmbientSpark[] = [];
  let seq = 1;

  for (const hub of CIVILIZATION_HUBS) {
    for (let i = 0; i < hub.count; i++) {
      // Gaussian-like central clustering for authentic organic city/civilization density
      const gLat = (rand() + rand() - 1) * hub.spreadLat;
      const gLng = (rand() + rand() - 1) * hub.spreadLng;
      const lat = Math.max(-72, Math.min(74, Number((hub.lat + gLat).toFixed(2))));
      const lng = Math.max(-175, Math.min(175, Number((hub.lng + gLng).toFixed(2))));

      // Distribute eras realistically: earlier sparse, recent denser
      const u = Math.pow(rand(), 0.62);
      const year = Math.round(hub.minYear + (hub.maxYear - hub.minYear) * u);
      const era: EraCategory =
        year < 500 ? 'ancient' : year < 2000 ? 'manuscript' : year <= 2026 ? 'contemporary' : 'future';
      const eraLabel =
        year < 0 ? `约公元前 ${Math.abs(year).toLocaleString('en-US')} 年` : `公元 ${year} 年`;

      const title = hub.titles[i % hub.titles.length];
      const tag = hub.tags[i % hub.tags.length];
      const medium = hub.mediums[i % hub.mediums.length];

      sparks.push({
        id: `ambient-${seq++}`,
        title,
        authorName: year < 1500 ? '无名记录者' : `地球行者 #${100 + seq}`,
        year,
        era,
        eraLabel,
        lat,
        lng,
        location: hub.region,
        tags: [tag],
        medium,
        excerpt: `记录于 ${hub.region}（${eraLabel}）的一束真实人类精神火花，属于「${tag}」脉络。`,
        isAmbient: true,
      });
    }
  }

  return sparks;
}
