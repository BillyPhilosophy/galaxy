export type ScienceAgeMode = 'family' | 'explore' | 'researcher'
export type ScienceTheme = 'observatory' | 'picturebook'

export interface ScienceAgeModeMeta {
  id: ScienceAgeMode
  label: string
  ages: string
  description: string
}

export const SCIENCE_AGE_MODES: ScienceAgeModeMeta[] = [
  {
    id: 'family',
    label: '亲子共玩',
    ages: '3–6 岁',
    description: '家长陪读陪点，字少图大，玩 5–10 分钟去生活里接着找',
  },
  {
    id: 'explore',
    label: '探索模式',
    ages: '6–9 岁',
    description: '先猜一猜，再动手调一调，配短知识卡和在家小任务',
  },
  {
    id: 'researcher',
    label: '研究员模式',
    ages: '9–12 岁',
    description: '控制变量、读数记录、用证据解释现象',
  },
]

export interface ScienceBlueprintStep {
  stepLabel: string
  title: string
  detail: string
  tech: string
}

export interface ScienceLessonMeta {
  slug: string
  order: number
  code: string
  title: string
  shortTitle: string
  subtitle: string
  coreQuestion: string
  recommendedModes: ScienceAgeMode[]
  audienceLabel: string
  durationLabel: string
  tags: string[]
  status: 'available' | 'planned'
  badgeName: string
  stampCode: string
  misconceptions: string[]
  plannedTech: string[]
  blueprint: ScienceBlueprintStep[]
}

export const SCIENCE_LESSONS: ScienceLessonMeta[] = [
  {
    slug: 'day-and-night',
    order: 1,
    code: 'LESSON 01',
    title: '白天黑夜从哪里来',
    shortTitle: '昼夜与影子',
    subtitle: '方向、影子与地球自转 · 站在哪里看，答案有什么不同',
    coreQuestion: '太阳每天东升西落，真的是太阳在绕着我们跑吗？',
    recommendedModes: ['family', 'explore', 'researcher'],
    audienceLabel: '6–9 主力 · 3–6 亲子 · 9–12 研究员 · 12+ 进阶标签',
    durationLabel: '15–25 分钟（可分段）',
    tags: ['1–4 年级现象观察', '5–6 年级自转成因', '12+ 地方时拓展'],
    status: 'available',
    badgeName: '光影初探章',
    stampCode: 'DAYLIGHT-01',
    misconceptions: [
      '昼夜交替是太阳绕着地球转一圈造成的',
      '影子在太阳的同一边，或者白天影子一直一样长',
    ],
    plannedTech: ['Canvas 2D 天空弧与影长罗盘', '懒加载 R3F 自转地球', 'SVG 打印记录表'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '先猜一猜', detail: '太阳东升西落，是谁在动？记录初始猜想。', tech: '内联 SVG' },
      { stepLabel: 'STEP 2', title: '双视图实验', detail: '操场看天空与影子罗盘 + 太空看地球自转联动。', tech: 'Canvas 2D + R3F' },
      { stepLabel: 'STEP 3', title: '知识卡解释', detail: '自转轴、自西向东、相对运动与影长规律。', tech: 'DOM 知识卡' },
      { stepLabel: 'STEP 4', title: '影子测量', detail: '线下描影子实验 + A4 观测表打印。', tech: 'SVG / print CSS' },
      { stepLabel: 'STEP 5', title: '任务报告', detail: '情境闯关、回看初始猜想、盖光影初探章。', tech: 'localStorage 本地进度' },
    ],
  },
  {
    slug: 'moon-phases',
    order: 2,
    code: 'LESSON 02',
    title: '月亮为什么「变脸」',
    shortTitle: '月相与月球',
    subtitle: '月相、月球背面与环形山 · 月亮缺了是被谁挡住吗',
    coreQuestion: '月亮为什么会有圆有缺？它有永远漆黑的背面吗？',
    recommendedModes: ['family', 'explore', 'researcher'],
    audienceLabel: '6–9 与 9–12 主力 · 3–6 亲子 · 12+ 轨道倾角进阶',
    durationLabel: '15–25 分钟 + 30 天月相日志',
    tags: ['3–4 年级月球概况', '5–6 年级四种月相', '12+ 日月食进阶'],
    status: 'planned',
    badgeName: '月相记录章',
    stampCode: 'MOON-02',
    misconceptions: [
      '月相是地球的影子挡住了月亮（只有月食才是）',
      '月球背面是永远晒不到太阳的「暗面」',
    ],
    plannedTech: ['SVG 几何月相双视图', '30 天本地月相打卡', '月相转盘打印'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '月亮照片排一排', detail: '给四张月相图排序，先猜月亮被谁挡住。', tech: 'SVG 卡片' },
      { stepLabel: 'STEP 2', title: '几何双视图实验', detail: '俯视轨道位置与地面所见月相联动，可打开地影锥对比。', tech: 'SVG 精确明暗界线几何' },
      { stepLabel: 'STEP 3', title: '反射光与同步自转', detail: '月光来自反射，太阳总照亮一半，月球自转与公转周期相同。', tech: '知识卡 + 预设跳点' },
      { stepLabel: 'STEP 4', title: '观测日志与手工', detail: '30 天月相手绘打卡、可旋转月相转盘与环形山黏土实验。', tech: 'Canvas + localStorage + print' },
      { stepLabel: 'STEP 5', title: '月相侦探', detail: '给轨道位置判断月相，盖月相记录章并去 3D 看月球。', tech: '情境闯关 + /solar 联动' },
    ],
  },
  {
    slug: 'seasons-tilt',
    order: 3,
    code: 'LESSON 03',
    title: '夏天是因为离太阳更近吗',
    shortTitle: '四季与地轴',
    subtitle: '公转、23.5° 地轴倾斜与阳光直射 · 为什么南北半球季节相反',
    coreQuestion: '地球绕太阳转一圈是一年，为什么会有冷热四季？',
    recommendedModes: ['explore', 'researcher'],
    audienceLabel: '9–12 核心 · 6–9 季节现象 · 12+ 节气与近日点',
    durationLabel: '20–30 分钟',
    tags: ['5–6 年级四季成因', '控制变量', '12+ 二十四节气'],
    status: 'planned',
    badgeName: '四季解码章',
    stampCode: 'SEASON-03',
    misconceptions: [
      '冬天是因为地球离太阳远（1 月初地球其实在近日点附近）',
      '只写「公转导致四季」而不提地轴倾斜',
    ],
    plannedTech: ['控制变量实验台', '受光光斑几何 SVG', '节气轮盘打印'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '反常识数据钩子', detail: '1 月初离太阳最近，北半球却在过冬天。', tech: '数据卡片' },
      { stepLabel: 'STEP 2', title: '控制变量对照', detail: '只改地轴倾角与只改日地距离分开比较，北京与悉尼同步亮旗。', tech: 'SVG/Canvas + 懒加载 R3F' },
      { stepLabel: 'STEP 3', title: '光直射与斜射', detail: '地轴空间平行、入射角改变单位面积受热与白昼长短。', tech: '光斑面积几何图' },
      { stepLabel: 'STEP 4', title: '节气轮盘', detail: '打印二十四节气转盘，把节气标在公转轨道上。', tech: '参数化 SVG 打印' },
      { stepLabel: 'STEP 5', title: '南北半球推理', detail: '南半球圣诞节是什么季节、极昼出现在哪里。', tech: '情境闯关' },
    ],
  },
  {
    slug: 'solar-family-scale',
    order: 4,
    code: 'LESSON 04',
    title: '太阳系大家庭有多「空」',
    shortTitle: '太阳系与尺度',
    subtitle: '八颗行星、小天体与真实比例 · 太空其实非常空旷',
    coreQuestion: '八大行星总排成整齐的一队吗？它们之间有多挤或多空？',
    recommendedModes: ['family', 'explore', 'researcher'],
    audienceLabel: '3–6 认行星 · 6–9 排次序 · 9–12 比数据 · 12+ 小天体',
    durationLabel: '20–30 分钟',
    tags: ['3–4 年级地球是行星', '5–6 年级太阳系结构', '比例与尺度'],
    status: 'planned',
    badgeName: '尺度丈量章',
    stampCode: 'SCALE-04',
    misconceptions: [
      '太阳系示意图就是某天的真实合影（行星等大等距排一队）',
      '金星比水星热是反常的？其实金星厚大气温室效应才最烫；小行星带挤满巨石',
    ],
    plannedTech: ['DOM/SVG 排序分类', '/solar 比例三档开关', 'Pocket Solar System 折叠打印'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '合影找破绽', detail: '看看常见太阳系插图里哪些是假的。', tech: '对比插图' },
      { stepLabel: 'STEP 2', title: '排序与比例实验', detail: '拖拽+点选排序分类；切三种比例尺度并找一找缩小的地球。', tech: 'DOM/SVG + /solar 联动' },
      { stepLabel: 'STEP 3', title: '金星为什么最热', detail: '大气保温层类比、四颗巨行星都有环、小天体与流星陨石关系。', tech: '数据对比卡' },
      { stepLabel: 'STEP 4', title: '长纸条太阳系', detail: '打印按比例对折的 Pocket Solar System 距离尺。', tech: 'A4 SVG 打印尺' },
      { stepLabel: 'STEP 5', title: '查数据论证', detail: '用数据卡回答谁一年最长、谁最热，不靠背外号。', tech: '数据检索题' },
    ],
  },
  {
    slug: 'sun-and-stars',
    order: 5,
    code: 'LESSON 05',
    title: '太阳是一颗恒星',
    shortTitle: '太阳与恒星一生',
    subtitle: '核聚变灯塔、距离与亮暗 · 太阳最后会变成黑洞吗',
    coreQuestion: '太阳为什么会发光发热？夜空里的星星和太阳是亲戚吗？',
    recommendedModes: ['explore', 'researcher'],
    audienceLabel: '6–9 认识恒星 · 9–12 距离与视亮度 · 12+ 核聚变与演化',
    durationLabel: '15–25 分钟',
    tags: ['5–6 年级太阳是恒星', 'NGSS 5-ESS1-1', '12+ 恒星演化'],
    status: 'planned',
    badgeName: '恒星光谱章',
    stampCode: 'STAR-05',
    misconceptions: [
      '太阳是靠氧气燃烧的大火球（实为核聚变等离子体）',
      '太阳老了会爆炸成黑洞（太阳质量不够，结局是白矮星）',
      '黑洞是宇宙吸尘器，会把远处的行星都吸走',
    ],
    plannedTech: ['远近灯光 1/r² 实验', '恒星分支路径 SVG', '恒星寿命纸带打印'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '暗星换位猜想', detail: '把最暗的星星放到太阳的位置会怎样？', tech: '情境漫画' },
      { stepLabel: 'STEP 2', title: '距离亮暗实验', detail: '同等发光本领只改距离，再叠加恒星自身亮度变量。', tech: 'Canvas/SVG 曲线' },
      { stepLabel: 'STEP 3', title: '核聚变与恒星命运', detail: '质量决定结局，用同质量替换思想实验破除黑洞吸尘器迷思。', tech: 'SVG 分支图' },
      { stepLabel: 'STEP 4', title: '恒星寿命纸带', detail: '100 厘米纸带标出人类历史的长度，感受深时尺度。', tech: 'SVG 打印尺 + 安全提示' },
      { stepLabel: 'STEP 5', title: '恒星路线师', detail: '给不同质量的恒星选择正确一生路线。', tech: '分支闯关' },
    ],
  },
  {
    slug: 'star-maps-constellations',
    order: 6,
    code: 'LESSON 06',
    title: '星空地图与三维视差',
    shortTitle: '星座与星空',
    subtitle: '北极星辨方向、季节星空 · 星座连线为什么换个地方就散了',
    coreQuestion: '人们为什么把星星连成图案？星座里的星星真的住得很近吗？',
    recommendedModes: ['explore', 'researcher'],
    audienceLabel: '6–9 找北极星 · 9–12 星座与季节星空 · 12+ 星官与视差',
    durationLabel: '20–30 分钟',
    tags: ['5–6 年级星座划分意义', '三维透视', '中西星空文化'],
    status: 'planned',
    badgeName: '星空领航章',
    stampCode: 'SKY-06',
    misconceptions: [
      '北极星是全天最亮的星',
      '北斗七星是一个独立星座；星座里的恒星彼此距离很近',
    ],
    plannedTech: ['离线星表 SVG 星空盘', 'R3F 星座三维视差', '星洞投影打印模板'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '牛郎织女相隔多远', detail: '传说鹊桥很美，真实两颗恒星相距约 16 光年。', tech: '文化故事卡' },
      { stepLabel: 'STEP 2', title: '本地星空盘与 3D 视差', detail: '滑月份看季节星空；飞出地球看猎户座连线瓦解。', tech: 'SVG 极坐标 + R3F' },
      { stepLabel: 'STEP 3', title: '天区与星群', detail: 'IAU 88 星座是天空分区，北斗七星是星群；对比中国星官文化。', tech: '图注与对照' },
      { stepLabel: 'STEP 4', title: '纸筒星洞投影', detail: '打印打孔模板做手电筒星座投影。', tech: 'SVG 打印模板' },
      { stepLabel: 'STEP 5', title: '星空辨方向', detail: '用北极星和北斗七星帮小飞船找到北方。', tech: '情境任务' },
    ],
  },
  {
    slug: 'galactic-address',
    order: 7,
    code: 'LESSON 07',
    title: '我们的宇宙地址',
    shortTitle: '银河系与星系',
    subtitle: '从地球一路拉远到本星系群 · 夜空银河为什么是条亮带',
    coreQuestion: '太阳系在宇宙里有多大？银河是银河系的全景照片吗？',
    recommendedModes: ['researcher'],
    audienceLabel: '9–12 宇宙地址层级 · 12+ 银河系结构与尺度进阶',
    durationLabel: '20–30 分钟',
    tags: ['宇宙地址', '尺度阶梯', '12+ 银河系结构'],
    status: 'planned',
    badgeName: '银河定位章',
    stampCode: 'GALAXY-07',
    misconceptions: [
      '银河系旋涡全景图是人类飞到外面拍的（实为数据重建/艺术想象）',
      '太阳系在银河系中心；银河、银河系、宇宙是一回事',
    ],
    plannedTech: ['R3F 连续尺度缩放器', '图像来源标签系统', '套娃折页打印'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '天上的牛奶路', detail: '那条白色光带是河还是无数颗恒星？', tech: '夜空图卡' },
      { stepLabel: 'STEP 2', title: '宇宙地址缩放器', detail: '镜头连续拉远，每一级保留「家在哪里」的标记。', tech: 'R3F 粒子与镜头脚本' },
      { stepLabel: 'STEP 3', title: '盘内视角与图像来源', detail: '在扁平圆盘里看盘面；分清实拍、数据重建与艺术想象。', tech: '标签识别练习' },
      { stepLabel: 'STEP 4', title: '宇宙地址折页', detail: '打印宇宙地址套娃折页卡。', tech: 'SVG 打印' },
      { stepLabel: 'STEP 5', title: '宇宙层级归位', detail: '把地月系、太阳系、银河系等放进正确层级。', tech: '层级闯关' },
    ],
  },
  {
    slug: 'light-time-cosmic-expansion',
    order: 8,
    code: 'LESSON 08',
    title: '光年不是时间单位',
    shortTitle: '光行时与宇宙膨胀',
    subtitle: '望远镜为什么能看到过去 · 宇宙膨胀不是一颗炸弹',
    coreQuestion: '看得越远为什么就是看得越久以前？宇宙在往哪里膨胀？',
    recommendedModes: ['researcher'],
    audienceLabel: '9–12 光行时启蒙 · 12+ 光年/哈勃定律/大爆炸证据进阶',
    durationLabel: '25–35 分钟',
    tags: ['12+ 光年与天文单位', '宇宙膨胀证据', '科学未知边界'],
    status: 'planned',
    badgeName: '追光时空章',
    stampCode: 'COSMOS-08',
    misconceptions: [
      '光年是光走一年所用的时间（其实是距离）',
      '大爆炸是炸弹在空房间中央炸开（实为空间本身膨胀，无中心房间）',
    ],
    plannedTech: ['Canvas 光脉冲跑道', '膨胀网格模拟', 'Web Audio 数据声波化'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '太阳关灯多久后知道', detail: '光从太阳到地球要约 8 分多钟。', tech: '预测投票' },
      { stepLabel: 'STEP 2', title: '光脉冲与膨胀网格', detail: '光行时计时跑道 + 只拉开星系间距、太阳系局部网格不胀大。', tech: 'Canvas 2D 模拟' },
      { stepLabel: 'STEP 3', title: '证据与未解之谜', detail: '哈勃定律、宇宙微波背景；红移声波化彩蛋与「真空不传声」说明。', tech: 'Web Audio（按需）' },
      { stepLabel: 'STEP 4', title: '宇宙年历海报', detail: '把 138 亿年压成一年，文明只在年末最后几分钟。', tech: 'SVG 打印海报' },
      { stepLabel: 'STEP 5', title: '证据三栏分类', detail: '区分已有证据支持、模型预测、科学还不知道。', tech: '分类闯关' },
    ],
  },
  {
    slug: 'gravity-orbits-weightlessness',
    order: 9,
    code: 'LESSON 09',
    title: '为什么宇航员飘着，卫星却不掉下来',
    shortTitle: '引力、轨道与失重',
    subtitle: '牛顿大炮与自由下落 · 太空不是「没有重力」',
    coreQuestion: '空间站离地面约 400 公里，那里真的没有引力吗？',
    recommendedModes: ['researcher'],
    audienceLabel: '9–12 轨道直觉 · 12+ 引力积分、弹弓与参考系进阶',
    durationLabel: '25–35 分钟',
    tags: ['引力与轨道', 'NGSS MS-ESS1-2', '控制变量'],
    status: 'planned',
    badgeName: '轨道领航章',
    stampCode: 'ORBIT-09',
    misconceptions: [
      '宇航员漂浮是因为太空没有重力（实为一起自由下落）',
      '卫星只要飞得够快就永远不会受地球吸引往下掉',
    ],
    plannedTech: ['Canvas 2D 保辛积分轨道实验', '引力弹弓双参考系', '安全思想实验卡'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '高空重力投票', detail: '近地轨道引力其实仍约为地表的 90%。', tech: '数据投票卡' },
      { stepLabel: 'STEP 2', title: '牛顿大炮实验室', detail: '只改水平初速度，看落回地面、椭圆、圆轨道与逃逸分界。', tech: 'Canvas + Leapfrog 积分器' },
      { stepLabel: 'STEP 3', title: '一起下落与引力弹弓', detail: '失重是共同自由下落；切换太阳/木星视角看旅行者号借力。', tech: '矢量箭头 + 双参考系' },
      { stepLabel: 'STEP 4', title: '轨道手翻书', detail: '打印手翻书帧画连续下落，强调安全不模仿高空动作。', tech: 'SVG 打印帧' },
      { stepLabel: 'STEP 5', title: '入轨三关挑战', detail: '发射一颗既不落地也不飞走的卫星（无倒计时可重试）。', tech: '无惩罚物理闯关' },
    ],
  },
  {
    slug: 'space-missions-life',
    order: 10,
    code: 'LESSON 10',
    title: '人类怎样飞出地球、寻找生命',
    shortTitle: '航天与系外生命',
    subtitle: '火箭分级、火星延时通信与凌日法 · 外星生命证据到哪一步了',
    coreQuestion: '没人飞到别的恒星，人类怎么知道宇宙秘密？别的星球有生命吗？',
    recommendedModes: ['family', 'explore', 'researcher'],
    audienceLabel: '3–6 角色扮演 · 6–12 中国航天与探测器 · 12+ 凌日法进阶',
    durationLabel: '30–40 分钟（可分次）',
    tags: ['5–6 年级太空探索', '中国航天成就', '12+ 系外行星凌日'],
    status: 'planned',
    badgeName: '星际考察员章',
    stampCode: 'MISSION-10',
    misconceptions: [
      '找到像地球大小的行星就等于发现了外星人（目前尚无确切证据）',
      '可以用手柄实时遥控火星车（信号往返有数分钟到数十分钟延迟）',
    ],
    plannedTech: ['Phaser 4 火箭分级闯关', 'SVG/Canvas 凌日光变曲线', 'model-viewer AR', '离线系外行星数据快照'],
    blueprint: [
      { stepLabel: 'STEP 1', title: '派哪种探测器', detail: '给找冰、拍全景、月背中继选环绕器/着陆器/巡视器/中继星。', tech: '任务匹配卡' },
      { stepLabel: 'STEP 2', title: '火箭发射与凌日侦探', detail: 'Phaser 火箭分级发射关（按需加载）+ 行星挡星画亮度曲线。', tech: 'Phaser 4 + Canvas 曲线' },
      { stepLabel: 'STEP 3', title: '中国任务与外星生命证据', detail: '嫦娥、天问、北斗、鹊桥中继；找到宜居条件不等于发现生命。', tech: '任务档案卡' },
      { stepLabel: 'STEP 4', title: 'AR 摆放与延时通信', detail: '把探测器放到桌面（附屏幕 3D 兜底）；体验指令延迟执行。', tech: 'model-viewer + 队列模拟' },
      { stepLabel: 'STEP 5', title: '月球基地与结营证', detail: '氧气/水/辐射/能源/锻炼六栏评估，生成结营证书（仅本地）。', tech: '报告生成 + 本地徽章' },
    ],
  },
]

export function findScienceLesson(id: string | undefined): ScienceLessonMeta | undefined {
  if (!id) return undefined
  return SCIENCE_LESSONS.find((lesson) => lesson.slug === id)
}

/* ---------- 第 1 课完整内容 ---------- */

export type TextByMode = Record<ScienceAgeMode, string>

export interface DayNightKnowledgeCard {
  id: string
  tag: string
  title: string
  body: TextByMode
  advancedExtra: string
  jumpHour: number
  jumpLabel: string
  misconception?: string
}

export const DAY_NIGHT_CARDS: DayNightKnowledgeCard[] = [
  {
    id: 'rotation-axis',
    tag: '核心概念 01',
    title: '地球在绕一根看不见的轴自转',
    body: {
      family: '地球像一个慢慢转的大皮球，从西边的方向转到东边。因为有太阳照着我们这一面，我们转过去就是白天，转背着太阳就是黑夜。',
      explore: '地球绕着自己的自转轴从西向东转，转一整圈大约是 24 小时，也就是一天。你的脚站在地面上一起跟着转，所以我们感觉不到地球在转，却能看到白天和黑夜轮流来。',
      researcher: '地球自转轴穿过南北两极附近，自转方向为自西向东（从北极上空往下看是逆时针），周期约 24 小时。昼夜交替是因为地球自转使各地轮流进入太阳光照半球与背光半球。',
    },
    advancedExtra:
      '精确说，地球相对恒星自转一圈（恒星日）约 23 小时 56 分 4 秒；为了回到「太阳再次位于同一方向」的位置，还需要多转约 3 分 56 秒，所以日常用的太阳日平均约 24 小时。本实验统一用 24 小时地方太阳时简化。',
    jumpHour: 9,
    jumpLabel: '拨到 09:00 看自转位置',
    misconception: '不要看动画里地球转得飞快，就以为真实地球每小时转一圈。画面上的时间是「加速播放」。',
  },
  {
    id: 'relative-motion',
    tag: '核心概念 02 · 视角切换',
    title: '太阳东升西落，是我们看到的样子',
    body: {
      family: '坐在慢慢转动的木马上看旁边的灯，灯好像也在绕着你转。地球自转时，我们看太阳也像在「东升西落」。',
      explore: '你坐在转椅上慢慢向右转，房间里的灯看起来就像在向左绕着你转。地球自西向东转，所以我们站在地面上看，太阳就像从东边升起来、从西边落下去——这叫「相对运动」。',
      researcher: '运动描述取决于参考系：站在地面（地面参考系）看，太阳周日视运动表现为东升西落；站在太空俯视北极看，真正绕轴旋转的是地球，太阳只是照亮固定朝向地球的一面。',
    },
    advancedExtra:
      '「周日视运动」指天体因地球自转而产生的每日绕天极旋转现象。历史上人类曾长期认为太阳绕地球转（地心说），后来通过行星逆行、金星相位等观测证据逐步建立日心模型。科学常要靠切换视角检验直觉。',
    jumpHour: 6,
    jumpLabel: '拨到 06:00 看东方日出',
  },
  {
    id: 'shadow-rule',
    tag: '核心概念 03 · 影子规律',
    title: '影子站在太阳的「对面」，早晚长、正午前后短',
    body: {
      family: '太阳公公在东边照你，影子就跑到你西边躲起来。太阳快下山时照得斜斜的，影子被拉得长长的。',
      explore: '光沿着直线走，被立杆挡住后，影子落在背向太阳的一侧。太阳位置低（早晨、傍晚）时影子拉得很长；太阳爬到高处（正午前后）时影子缩得很短。',
      researcher: '影子方向是太阳方位角的反方向（相差 180°），影长与立杆高度之比约为 1 / tan(太阳高度角)：高度角越小，影长越长。对我国大部分北回归线以北地区，正午前后太阳在南方高空，影子大致指向北方。',
    },
    advancedExtra:
      '太阳高度角 h 可由纬度 φ、太阳赤纬 δ 与时角 H 计算：sin h = sin φ sin δ + cos φ cos δ cos H。日出日落方位还随季节在东南—东北或正东、西南—西北之间变化（高纬度极地另有极昼极夜现象），所以「太阳永远从正东升」也不准确。',
    jumpHour: 15,
    jumpLabel: '拨到 15:00 看下午影子',
  },
  {
    id: 'observe-evidence',
    tag: '科学方法 · 怎么知道的',
    title: '不靠猜，靠连续测量找规律',
    body: {
      family: '今天天气好时，和爸爸妈妈在楼下用小石子做个记号，看看你的影子上午和下午站在哪里。',
      explore: '科学家认识天空的第一步是长期观察：每天在同一根杆子旁，固定时刻量影子的方向和长度，记在表格里，重复很多天就能找到稳定规律。',
      researcher: '可重复的定量记录比单次印象可靠。观测时要控制变量：保持立杆位置、长度与地面水平不变，记录时刻、影长与影子朝向，并注明天气（阴天或薄云会散射光线让影子变淡）。',
    },
    advancedExtra:
      '本模型采用「地方太阳时」：把太阳在当地升到最高（上中天）的时刻定义为 12:00。日常钟表用的是标准时区时间（如北京时间采用东经 120° 标准经线的地方平时），再加上经度差与「均时差」，所以影子最短时刻并不总刚好落在北京时间 12:00。',
    jumpHour: 12,
    jumpLabel: '拨到 12:00 对比正午影长',
  },
]

export const DAY_NIGHT_HOOKS: TextByMode = {
  family: '沐星（外星小向导）：咦？地上的影子早上长长的，中午变矮了，它会躲猫猫吗？',
  explore: '沐星：为什么太阳明明从东边出来，影子却往西跑？你们站在地球上看到的天，和我在太空里看到的有什么不一样？',
  researcher: '沐星：地面的人说太阳绕天一圈，太空里的人却说地球在自转——两个画面都没有说谎，怎样用一个模型把它们统一起来？',
}

export const DAY_NIGHT_GLOSSARY = [
  {
    term: '自转轴',
    plain: '想象中穿过地球南北两极、地球绕着它转动的那根「轴」。它不是真的铁棍，而是描述转动方向的线。',
  },
  {
    term: '地平线',
    plain: '站在平地上抬头看，天空和大地（或远处的楼顶、山边）相接的那条线。太阳升到这条线以上是白天。',
  },
  {
    term: '参考系（站在哪里看）',
    plain: '你选来观察运动的「看台」。站在地面看台看，太阳像在走；飞到太空看台看，就看到是地球在转。',
  },
  {
    term: '太阳高度角',
    plain: '太阳光线和水平地面之间的夹角。太阳越贴近地平线，高度角越小，影子越长。',
  },
]

export interface DayNightQuestion {
  id: string
  modes: ScienceAgeMode[]
  requiresAdvanced?: boolean
  prompt: TextByMode
  options: string[]
  answerIndex: number
  hints: string[]
  explain: string
  evidenceHour: number
  evidenceLabel: string
}

export const DAY_NIGHT_QUESTIONS: DayNightQuestion[] = [
  {
    id: 'q-shadow-morning',
    modes: ['family', 'explore', 'researcher'],
    prompt: {
      family: '早上太阳从东边升起来，你的影子会躲在身体的哪一边？',
      explore: '早晨（地方太阳时 7 点左右），在我国大部分地区，你的影子主要朝向哪个方向？',
      researcher: '根据太阳方位与影子方向的对应关系，北半球中纬度春分日早晨 7 点的影子最可能指向哪个方向？',
    },
    options: ['偏东方向', '偏西方向', '正上方头顶'],
    answerIndex: 1,
    hints: [
      '想一想：影子是被立杆挡住光以后，落在「背向太阳」的一侧。早上太阳在东边，背向太阳是哪边？',
      '去实验里把滑块拨到 07:00，看看下半幅影子罗盘上箭头指向哪里。',
    ],
    explain: '早晨太阳偏东，立杆挡住阳光，影子落在西侧（所以选「偏西方向」）。影子永远在太阳的对面。',
    evidenceHour: 7,
    evidenceLabel: '回实验看 07:00 的影子罗盘',
  },
  {
    id: 'q-who-moves',
    modes: ['family', 'explore', 'researcher'],
    prompt: {
      family: '太阳看起来东升西落，其实主要是谁在慢慢转？',
      explore: '太阳每天看起来东升西落，造成这个现象的主要运动是哪一个？',
      researcher: '从「地面参考系」切换到「太空参考系」后，解释昼夜交替最直接的天体运动是？',
    },
    options: ['太阳绕地球转一整圈', '月亮白天把太阳推下山', '地球绕自转轴自西向东自转'],
    answerIndex: 2,
    hints: [
      '回忆你坐在转椅上转圈时，房间里的灯看起来也会动。哪一个才是真的在转动？',
      '在上方 3D 地球实验里拖动时间：红色小旗一直跟着地球一起转。',
    ],
    explain: '主要是地球绕自转轴自西向东自转（周期约 24 小时）。太阳也在运动，但每天的昼夜交替和东升西落是地球自转造成的。',
    evidenceHour: 9,
    evidenceLabel: '回实验拨到 09:00 看双视图',
  },
  {
    id: 'q-shadow-noon',
    modes: ['explore', 'researcher'],
    prompt: {
      family: '什么时候你的影子看起来最短？',
      explore: '同一天里比较影子长短，通常什么时候影子最短？',
      researcher: '忽略地形与天气因素，在晴天一天之中，立杆影子长度通常在什么时候达到最小值？',
    },
    options: ['正午前后（太阳最高时）', '太阳刚升起的早晨', '太阳快落山的傍晚'],
    answerIndex: 0,
    hints: [
      '光越接近竖直往下照，影子越缩在杆脚附近；光斜斜地照过来，影子会被拉长。',
      '在实验里依次看看 09:00、12:00、16:00 的影长比值（杆高的多少倍）。',
    ],
    explain: '正午前后太阳在一天中爬得最高，阳光最接近从头顶附近照下，所以影子最短。注意：钟表 12:00 和当地太阳最高时刻可能有一点偏差。',
    evidenceHour: 12,
    evidenceLabel: '回实验对比 12:00 与 16:00',
  },
  {
    id: 'q-advanced-timezone',
    modes: ['explore', 'researcher', 'family'],
    requiresAdvanced: true,
    prompt: {
      family: '在中国的最西边新疆，太阳升到最高常常比北京晚很多，这是为什么呀？（和爸爸妈妈一起想）',
      explore: '乌鲁木齐（约东经 87.6°）采用北京时间（东八区，东经 120° 标准时间）报时。它当地太阳升到最高（地方太阳时 12 点）时，钟表上的北京时间通常会？',
      researcher: '已知地球自西向东自转，经度每相差约 15°，地方平时相差约 1 小时。乌鲁木齐（约东经 87.6°）的地方平太阳正午，大约落在北京时间的几点前后（暂不计均时差）？',
    },
    options: [
      '刚好北京时间 12 点整',
      '大约北京时间 09 点（比 12 点早三个小时）',
      '大约北京时间 14 点以后（比 12 点晚两个多小时）',
    ],
    answerIndex: 2,
    hints: [
      '北京在东、乌鲁木齐在西，地球自西向东转，谁先晒到早上的太阳？西边的地方会比东边早还是晚看到中午的太阳？',
      '两地经度差约 120° − 87.6° = 32.4°，除以 15°/小时大约是 2.16 小时，晚一点加上均时差。去实验里注意「地方太阳时」的提示。',
    ],
    explain: '地球自西向东自转，东边先迎来太阳。乌鲁木齐比东经 120° 偏西约 32.4°，地方平太阳正午比北京时间 12:00 晚约 2 小时 10 分（约北京时间 14:10 前后，具体日期还受均时差影响）。这正是「本实验地方太阳时 ≠ 钟表北京时间」的原因。',
    evidenceHour: 12,
    evidenceLabel: '回实验看模型说明',
  },
]

export function getDayNightQuestions(mode: ScienceAgeMode, advanced: boolean): DayNightQuestion[] {
  return DAY_NIGHT_QUESTIONS.filter((q) => {
    if (q.requiresAdvanced) return advanced
    if (q.id === 'q-shadow-noon') return mode !== 'family'
    return true
  })
}
