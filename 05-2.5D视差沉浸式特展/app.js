(() => {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const isScreenshot = params.get('screenshot') === '1';
  const forceReducedMotion =
    params.get('reducedMotion') === '1' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  if (isScreenshot) {
    document.body.classList.add('screenshot-mode');
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
  const smooth = (t) => t * t * (3 - 2 * t);

  const header = document.getElementById('corner-header');
  const loader = document.getElementById('stage-loader');
  const btnTop = document.getElementById('btn-top');

  const scenes = [
    {
      el: document.getElementById('scene-1'),
      zScene: document.getElementById('s1-scene'),
      zTitle: document.getElementById('s1-title'),
      zMid: document.getElementById('s1-mid'),
      zNear: document.getElementById('s1-near'),
      beat: document.getElementById('beat-1'),
    },
    {
      el: document.getElementById('scene-2'),
      zScene: document.getElementById('s2-scene'),
      zMid: document.getElementById('s2-mid'),
      zNear: document.getElementById('s2-near'),
      beat: document.getElementById('beat-2'),
    },
    {
      el: document.getElementById('scene-3'),
      zScene: document.getElementById('s3-scene'),
      zMid: document.getElementById('s3-mid'),
      zNear: document.getElementById('s3-near'),
      beat: document.getElementById('beat-3'),
    },
    {
      el: document.getElementById('scene-4'),
      zScene: document.getElementById('s4-scene'),
      zMid: document.getElementById('s4-mid'),
      zNear: document.getElementById('s4-near'),
      beat: document.getElementById('beat-4'),
    },
    {
      el: document.getElementById('scene-5'),
      zScene: document.getElementById('s5-scene'),
      zMid: document.getElementById('s5-mid'),
      zNear: document.getElementById('s5-near'),
      beat: document.getElementById('beat-5'),
    },
  ];

  // Transition boundaries: [start, end]
  // Scene 1: 0.00 - 0.22 (wipe 1->2 at 0.16..0.22)
  // Scene 2: 0.16 - 0.42 (wipe 2->3 at 0.36..0.42)
  // Scene 3: 0.36 - 0.62 (wipe 3->4 at 0.56..0.62)
  // Scene 4: 0.56 - 0.82 (wipe 4->5 at 0.76..0.82)
  // Scene 5: 0.76 - 1.00
  const T = [
    [0.16, 0.22],
    [0.36, 0.42],
    [0.56, 0.62],
    [0.76, 0.82],
  ];

  let targetP = 0;
  let currentP = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;

  function setLayerTransform(el, tx, ty, scale = 1) {
    if (!el) return;
    el.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
  }

  function setBeatVisibility(beatEl, alpha, interactive = false) {
    if (!beatEl) return;
    const a = clamp(alpha, 0, 1);
    beatEl.style.opacity = a.toFixed(3);
    beatEl.style.visibility = a > 0.01 ? 'visible' : 'hidden';
    if (interactive && a > 0.5) {
      beatEl.classList.add('is-interactive');
    } else {
      beatEl.classList.remove('is-interactive');
    }
  }

  function applySceneState(p, px, py) {
    const motionScale = forceReducedMotion ? 0 : 1;
    const mx = px * motionScale;
    const my = py * motionScale;

    // Minimal corner header: strictly hidden and inert at p = 0
    const showHeader = p > 0.025;
    if (showHeader) {
      header.classList.add('is-visible');
      header.removeAttribute('inert');
    } else {
      header.classList.remove('is-visible');
      header.setAttribute('inert', '');
    }

    // Helper to compute visibility & one-way wipe clip-path
    const w01 = smooth(invLerp(T[0][0], T[0][1], p));
    const w12 = smooth(invLerp(T[1][0], T[1][1], p));
    const w23 = smooth(invLerp(T[2][0], T[2][1], p));
    const w34 = smooth(invLerp(T[3][0], T[3][1], p));

    // --- SCENE 1 (Cover) ---
    const s1Active = p < T[0][1];
    scenes[0].el.classList.toggle('is-active', s1Active);
    if (s1Active) {
      scenes[0].el.style.zIndex = '11';
      scenes[0].el.style.clipPath = 'none';
      const u = invLerp(0.0, T[0][1], p);
      // z-scene subtle push-in
      setLayerTransform(scenes[0].zScene, mx * -0.45, lerp(0, -1.2, u) * motionScale + my * -0.35, lerp(1.0, 1.04, u * motionScale));
      // Monumental Z-sandwiched title drifts upward & fades cleanly before beat-1
      const titleFade = 1 - smooth(invLerp(0.015, 0.055, p));
      scenes[0].zTitle.style.opacity = titleFade.toFixed(3);
      scenes[0].zTitle.style.visibility = titleFade > 0.01 ? 'visible' : 'hidden';
      setLayerTransform(scenes[0].zTitle, mx * -0.9, lerp(0, -6.0, invLerp(0, 0.06, p)) * motionScale + my * -0.6, 1);
      // z-mid three underwater roofs push gently downward-forward (outward +ty allowed freely!)
      setLayerTransform(scenes[0].zMid, mx * 0.9, lerp(0, 4.5, u) * motionScale + my * 0.55, lerp(1.0, 1.08, u * motionScale));
      // z-near ginkgo & reeds push faster past camera
      setLayerTransform(scenes[0].zNear, mx * 1.8, lerp(0, 8.0, u) * motionScale + my * 0.9, lerp(1.0, 1.18, u * motionScale));
      // Beat 1 copy pocket appears cleanly after giant cover title clears
      const b1In = smooth(invLerp(0.052, 0.075, p));
      const b1Out = 1 - smooth(invLerp(0.135, 0.158, p));
      setBeatVisibility(scenes[0].beat, Math.min(b1In, b1Out));
    } else {
      setBeatVisibility(scenes[0].beat, 0);
    }

    // --- SCENE 2 (Gangshen Coastline & Nine Peaks) ---
    const s2Active = p >= T[0][0] && p < T[1][1];
    scenes[1].el.classList.toggle('is-active', s2Active);
    if (s2Active) {
      scenes[1].el.style.zIndex = '12';
      // One-way wipe from right to left strictly inside [T[0][0], T[0][1]]
      scenes[1].el.style.clipPath = w01 < 1 ? `inset(0 0 0 ${((1 - w01) * 100).toFixed(3)}%)` : 'none';
      const u = invLerp(T[0][0], T[1][1], p);
      setLayerTransform(scenes[1].zScene, lerp(2.2, -2.2, u) * motionScale + mx * -0.45, my * -0.35, 1.04);
      // Lower-left Milu deer anchored left+bottom: tuck outward (-tx, +ty) freely
      setLayerTransform(scenes[1].zMid, lerp(-1.5, -5.8, u) * motionScale + mx * 0.9, lerp(0.5, 3.2, u) * motionScale + my * 0.55, 1.03);
      // Far-right coastal reeds anchored right+bottom: drift faster left-to-right outward
      setLayerTransform(scenes[1].zNear, lerp(1.0, 7.5, u) * motionScale + mx * 1.85, lerp(0.5, 4.5, u) * motionScale + my * 0.9, 1.05);
      const b2In = smooth(invLerp(0.218, 0.242, p));
      const b2Out = 1 - smooth(invLerp(0.335, 0.358, p));
      setBeatVisibility(scenes[1].beat, Math.min(b2In, b2Out));
    } else {
      setBeatVisibility(scenes[1].beat, 0);
    }

    // --- SCENE 3 (4000-Year Migration & Guangfulin Pottery) ---
    const s3Active = p >= T[1][0] && p < T[2][1];
    scenes[2].el.classList.toggle('is-active', s3Active);
    if (s3Active) {
      scenes[2].el.style.zIndex = '13';
      // One-way wipe from bottom to top (descending into strata / history)
      scenes[2].el.style.clipPath = w12 < 1 ? `inset(${((1 - w12) * 100).toFixed(3)}% 0 0 0)` : 'none';
      const u = invLerp(T[1][0], T[2][1], p);
      setLayerTransform(scenes[2].zScene, lerp(-1.8, 1.8, u) * motionScale + mx * -0.45, my * -0.35, 1.04);
      // Lower-right Guangfulin tripod & jade cong anchored right+bottom
      setLayerTransform(scenes[2].zMid, lerp(1.2, 5.2, u) * motionScale + mx * 0.95, lerp(0.6, 3.0, u) * motionScale + my * 0.55, 1.03);
      // Far-left tall wetland reeds anchored left+top+bottom
      setLayerTransform(scenes[2].zNear, lerp(-1.0, -7.2, u) * motionScale + mx * 1.85, lerp(0, 3.5, u) * motionScale + my * 0.9, 1.05);
      const b3In = smooth(invLerp(0.418, 0.442, p));
      const b3Out = 1 - smooth(invLerp(0.535, 0.558, p));
      setBeatVisibility(scenes[2].beat, Math.min(b3In, b3Out));
    } else {
      setBeatVisibility(scenes[2].beat, 0);
    }

    // --- SCENE 4 (Southern Song Fulin Town & Yunjian Crane) ---
    const s4Active = p >= T[2][0] && p < T[3][1];
    scenes[3].el.classList.toggle('is-active', s4Active);
    if (s4Active) {
      scenes[3].el.style.zIndex = '14';
      // One-way wipe from right to left (gliding down the canal)
      scenes[3].el.style.clipPath = w23 < 1 ? `inset(0 0 0 ${((1 - w23) * 100).toFixed(3)}%)` : 'none';
      const u = invLerp(T[2][0], T[3][1], p);
      setLayerTransform(scenes[3].zScene, lerp(2.0, -2.0, u) * motionScale + mx * -0.45, my * -0.35, 1.04);
      // Lower-right scholar stone table anchored right+bottom
      setLayerTransform(scenes[3].zMid, lerp(1.0, 5.4, u) * motionScale + mx * 0.95, lerp(0.4, 3.2, u) * motionScale + my * 0.55, 1.03);
      // Top-left weeping willow & gliding Huating crane anchored left+top
      setLayerTransform(scenes[3].zNear, lerp(-1.0, -6.5, u) * motionScale + mx * 1.85, lerp(-0.5, -3.8, u) * motionScale + my * 0.9, 1.04);
      const b4In = smooth(invLerp(0.618, 0.642, p));
      const b4Out = 1 - smooth(invLerp(0.735, 0.758, p));
      setBeatVisibility(scenes[3].beat, Math.min(b4In, b4Out));
    } else {
      setBeatVisibility(scenes[3].beat, 0);
    }

    // --- SCENE 5 (Finale: Archaeological Museum, Duoyun Academy & Underwater Roofs) ---
    const s5Active = p >= T[3][0];
    scenes[4].el.classList.toggle('is-active', s5Active);
    if (s5Active) {
      scenes[4].el.style.zIndex = '15';
      // One-way wipe from bottom to top (rising back up to daylight Fulin Lake)
      scenes[4].el.style.clipPath = w34 < 1 ? `inset(${((1 - w34) * 100).toFixed(3)}% 0 0 0)` : 'none';
      const u = invLerp(T[3][0], 1.0, p);
      setLayerTransform(scenes[4].zScene, mx * -0.4, lerp(1.2, -1.0, u) * motionScale + my * -0.3, lerp(1.04, 1.0, u * motionScale));
      // Subtle poetic echo of floating roofs in the center lake (tucked low so center sky stays clear)
      scenes[4].zMid.style.opacity = '0.32';
      setLayerTransform(scenes[4].zMid, mx * 0.75, lerp(12.0, 9.5, u) * motionScale + my * 0.45, 0.62);
      // Bottom foreground blooming lotus leaves & flowers
      setLayerTransform(scenes[4].zNear, mx * 1.6, lerp(4.0, 0.5, u) * motionScale + my * 0.85, 1.04);
      const b5In = smooth(invLerp(0.818, 0.85, p));
      setBeatVisibility(scenes[4].beat, b5In, true);
    } else {
      setBeatVisibility(scenes[4].beat, 0, false);
    }
  }

  function getScrollProgress() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return 0;
    return clamp(window.scrollY / maxScroll, 0, 1);
  }

  // Pointer parallax (desktop fine pointer only)
  if (!isCoarsePointer && !forceReducedMotion && !isScreenshot) {
    window.addEventListener('pointermove', (e) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  // Top brand button smoothly scrolls back to cover
  btnTop.addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: forceReducedMotion ? 'auto' : 'smooth' });
  });

  // --- Interactive Modals Data & Wiring ---
  const STRATA_DATA = [
    {
      name: '唐宋元明清文化层',
      era: '公元 618 - 1912 年',
      tags: ['考古实证', '文献记载'],
      relics: [
        '越窑、龙泉窑青瓷碗盘、莲花纹瓦当与大量宋代生活陶瓷',
        '青砖古井、石砌河埠头与江南水乡街巷房址基槽',
        '实证南宋《绍熙云间志》虽未载富林镇，但地下早已市井繁华',
      ],
      note: '广富林自唐天宝十年（751 年）属华亭县，元末杨维桢《干山志》首见皇甫林之名，明《正德松江府志》正式载入广富林市。',
    },
    {
      name: '两汉时期文化层',
      era: '公元前 202 - 公元 220 年',
      tags: ['考古实证'],
      relics: [
        '大型汉代制陶窑群、灰陶仓楼与成排层叠陶圈水井',
        '铁犁铧等铁制农具、五铢钱与汉代几何印纹硬陶坛罐',
        '反映两汉江南基层手工业与水利农耕的成熟面貌',
      ],
      note: '广富林汉代水井与陶窑数量惊人，是研究汉代太湖流域乡村聚落与抗咸潮取水技术的珍贵样本。',
    },
    {
      name: '东周吴越文化层',
      era: '公元前 770 - 公元前 221 年',
      tags: ['考古实证', '文献记载'],
      relics: [
        '吴越风格青铜剑、青铜戈、原始青瓷器与米字纹印纹硬陶',
        '木构方井、水滨居住遗迹与环壕聚落迹象',
        '展现春秋战国时期吴越交锋与江南早期城邑雏形',
      ],
      note: '东周至宋代累计出土三百余口古井，串联起广富林三千年不断裂的淡水取水史。',
    },
    {
      name: '马桥文化层',
      era: '距今约 3900 - 3200 年',
      tags: ['考古实证'],
      relics: [
        '云雷纹与叶脉纹几何印纹硬陶鸭形壶、原始青瓷豆',
        '早期小件青铜器、石戈与带槽石刀',
        '承接广富林文化并与中原夏商文明遥相呼应',
      ],
      note: '印纹硬陶与原始瓷的成熟，标志着江南先民在高温窑炉技术上的重要跃升。',
    },
    {
      name: '广富林文化层（核心命名层）',
      era: '距今约 4100 - 3900 年',
      tags: ['考古实证', '学界定名'],
      relics: [
        '标志性定名器物：侧装三角足陶鼎、袋足鬶、王油坊类型陶器',
        '第 12 号地面木骨泥墙房址（F12）与水滨干栏式建筑并存',
        '稻田遗迹中同时浮选出江南炭化粳稻与北方旱作小米（粟、黍）',
      ],
      note: '2006 年正式命名，填补了良渚文化与马桥文化之间的历史空白，实证四千年前黄河流域先民南迁融合的第一次大规模移民潮。',
    },
    {
      name: '4.2ka 蓝色淤泥洪水层',
      era: '距今约 4300 - 4000 年',
      tags: ['地质实证'],
      relics: [
        '夹在良渚文化层与广富林文化层之间的青灰色自然淤泥隔层',
        '显微镜下检出 0.1 毫米海相有孔虫与半咸水硅藻化石',
        '直接实证气候突冷叠加风暴潮海侵导致良渚衰落与大禹治水传说的生态背景',
      ],
      note: '这层看似安静的青灰淤泥，是改写太湖流域文明格局的自然界惊雷。',
    },
    {
      name: '良渚文化层（最底层）',
      era: '距今约 5300 - 4300 年',
      tags: ['考古实证', '地质实证'],
      relics: [
        '人工分层堆筑的高等级黄土祭台（土台）与长方形竖穴土坑墓群',
        '良渚玉琮、玉璧、玉钺、鹿钺纹陶尊与崧泽过渡期玉镯',
        '距今约五千年的水稻扇形植硅体、石犁、破土器与耘田器',
      ],
      note: '证明早在五千年前，松江九峰南麓的广富林已是良渚稻作与玉礼制网络的重要聚落。',
    },
  ];

  const TRUTH_CARDS = [
    {
      title: '核心考古遗址保护区（地下文化层）',
      badge: '地下真迹',
      isTerra: true,
      desc: '探明总面积约 20 万平方米，科学发掘约 2.5 万平方米，近 10 万平方米核心区永久保留为原生态稻田绿地，2013 年核定为全国重点文物保护单位。',
    },
    {
      title: '广富林第 12 号史前房址（F12）与 159 组文物',
      badge: '考古真迹',
      isTerra: true,
      desc: '陈列于广富林考古遗址展示馆内，包含完整原址提取的 F12 木骨泥墙房址、侧装三角足陶鼎、鹿钺纹陶尊与良渚玉琮。',
    },
    {
      title: '陈子龙墓园（广富林陈氏祖茔）',
      badge: '原址历史',
      isTerra: true,
      desc: '1647 年明末抗清英雄陈子龙殉国后归葬此地，乾隆四十一年（1776 年）追赐忠裕谥号并建沅江亭，现为上海市文物保护单位。',
    },
    {
      title: '广富林文化展示馆（水下博物馆）',
      badge: '当代营造',
      isTerra: false,
      desc: '由建筑师邢同和领衔设计，三座中式双坡大屋顶漂浮于富林湖面，主展厅沉入水下，象征沉睡水下的四千年上海之根。',
    },
    {
      title: '朵云书院（明代高房）',
      badge: '异地迁建',
      isTerra: false,
      desc: '整栋明代徽派老宅自安徽黄山歙县原样拆解迁建而来，经建筑师俞挺室内改造，成为兼具松石庭院与江南书香的文化地标。',
    },
    {
      title: '知也禅寺、三元宫与城隍庙',
      badge: '当代复建',
      isTerra: false,
      desc: '依托松江地方传说与三教共生文脉于遗址公园内复建。知也禅寺采用唐风红墙黛瓦，呼应唐代大致高僧十年化缘建寺救灾的慈悲传说。',
    },
  ];

  const FACT_CARDS = [
    {
      title: '四千年前，陆家嘴还在东海海底',
      desc: '松江九峰诞生于 1.5 亿年前燕山火山喷发，东侧百里贝壳砂堤冈身形成于 6500 至 4000 年前。广富林先民种稻时，今天的外滩与陆家嘴尚未成陆。',
    },
    {
      title: '江南水田里挖出北方小米',
      desc: '植物考古团队在广富林四千年前的稻田泥土中，除数以万计的炭化粳稻外，还浮选出了黄河流域的旱作作物粟（小米）与黍（黄米），成为北方移民携种南下的铁证。',
    },
    {
      title: '四千年前的广富林鹿肉盛宴',
      desc: '动物考古发现广富林灰坑中成组出土大量麋鹿、梅花鹿、獐的下颌骨，搭配家猪、淡水鱼、龟鳖，以及青桃、梅子、菱角、芡实与甜瓜，餐桌极其丰盛。',
    },
    {
      title: '长着肌肉棱脊的侧装三角足陶鼎',
      desc: '区别于良渚文化扁平宽足鼎，广富林文化最具辨识度的侧装三角足陶鼎带有强烈黄河龙山文化王油坊类型基因，是学界定名广富林文化的关键钥匙。',
    },
    {
      title: '广富林曾叫皇甫林',
      desc: '元末杨维桢《干山志》最早记为皇甫林；在松江吴语读音中皇与广趋同、甫与富同音，加之民间趋吉雅化，至明正德《松江府志》定型为广富林市。',
    },
    {
      title: '一铁锹挖出五千年上海之根',
      desc: '1958 年冬，广富林村农民疏浚施家浜至辰山塘河道时，一铁锹翻出大量带几何纹饰的古陶残片，由此拉开半个多世纪科学考古的序幕。',
    },
  ];

  function renderModals() {
    const strataList = document.getElementById('strata-list');
    const strataDetail = document.getElementById('strata-detail');

    function selectStratum(idx) {
      const item = STRATA_DATA[idx];
      strataList.querySelectorAll('.stratum-btn').forEach((btn, i) => {
        btn.classList.toggle('is-selected', i === idx);
      });
      strataDetail.innerHTML = `
        <h4>${item.name}</h4>
        <div class="strata-era">${item.era}</div>
        <div class="strata-badge-row">
          ${item.tags.map((t) => `<span class="fact-badge ${t === '考古实证' ? 'is-terracotta' : ''}">${t}</span>`).join('')}
        </div>
        <ul>${item.relics.map((r) => `<li>${r}</li>`).join('')}</ul>
        <div class="strata-note">${item.note}</div>
      `;
    }

    strataList.innerHTML = STRATA_DATA.map((item, i) => `
      <button type="button" class="stratum-btn ${i === 4 ? 'is-selected' : ''}" data-idx="${i}">
        <strong>${item.name}</strong>
        <span>${item.era}</span>
      </button>
    `).join('');

    strataList.addEventListener('click', (e) => {
      const btn = e.target.closest('.stratum-btn');
      if (!btn) return;
      selectStratum(Number(btn.dataset.idx));
    });
    selectStratum(4); // Default focus on Guangfulin Cultural Layer

    document.getElementById('panel-truth').innerHTML = TRUTH_CARDS.map((c) => `
      <article class="archive-card">
        <div class="strata-badge-row"><span class="fact-badge ${c.isTerra ? 'is-terracotta' : ''}">${c.badge}</span></div>
        <h4>${c.title}</h4>
        <p>${c.desc}</p>
      </article>
    `).join('');

    document.getElementById('panel-facts').innerHTML = FACT_CARDS.map((c) => `
      <article class="archive-card">
        <h4>${c.title}</h4>
        <p>${c.desc}</p>
      </article>
    `).join('');
  }

  renderModals();

  // Dialog open/close + tabs
  document.querySelectorAll('[data-open-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.openDialog);
      if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
    });
  });

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = btn.closest('dialog');
      if (dlg) dlg.close();
    });
  });

  document.querySelectorAll('.exhibit-dialog').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      const shell = btn.closest('.dialog-shell');
      shell.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      shell.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === targetId));
    });
  });

  // Boot loader gated strictly on Beat-0 layers complete && naturalWidth > 0
  function waitForBeat0Images() {
    const beat0Imgs = [scenes[0].zScene, scenes[0].zMid, scenes[0].zNear];
    return Promise.all(
      beat0Imgs.map((img) => {
        if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
        return new Promise((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 4500);
        });
      })
    );
  }

  function warmDecodeOffscreenLayers() {
    const rest = document.querySelectorAll('#scene-2 img, #scene-3 img, #scene-4 img, #scene-5 img');
    rest.forEach((img) => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }

  // Deterministic QA mode (?p=... & ?screenshot=1)
  function collectQATextBoxes() {
    const boxes = [];
    const candidates = [
      { el: document.querySelector('.cover-title'), label: 'cover-title' },
      { el: document.querySelector('.brand-wordmark'), label: 'brand-wordmark' },
      ...Array.from(document.querySelectorAll('.corner-actions .action-btn')).map((el, i) => ({ el, label: `header-btn-${i}` })),
      ...Array.from(document.querySelectorAll('.copy-pocket h2')).map((el, i) => ({ el, label: `beat-h2-${i + 1}` })),
      ...Array.from(document.querySelectorAll('.copy-pocket p')).map((el, i) => ({ el, label: `beat-p-${i + 1}` })),
      ...Array.from(document.querySelectorAll('.finale-actions .action-btn')).map((el, i) => ({ el, label: `finale-btn-${i}` })),
    ];

    for (const { el, label } of candidates) {
      if (!el) continue;
      const cs = window.getComputedStyle(el);
      if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.2) continue;
      const parentPocket = el.closest('.copy-pocket, .cover-title-plane, #corner-header');
      if (parentPocket) {
        const pcs = window.getComputedStyle(parentPocket);
        if (pcs.visibility === 'hidden' || parseFloat(pcs.opacity) < 0.2) continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      boxes.push({
        label,
        color: cs.color,
        fontSize: parseFloat(cs.fontSize),
        fontWeight: cs.fontWeight,
        x0: Math.round(rect.left),
        y0: Math.round(rect.top),
        x1: Math.round(rect.right),
        y1: Math.round(rect.bottom),
      });
    }
    window.__QA_TEXT_BOXES__ = boxes;
  }

  const pParam = params.get('p');
  if (pParam !== null) {
    const fixedP = clamp(parseFloat(pParam) || 0, 0, 1);
    targetP = fixedP;
    currentP = fixedP;
    applySceneState(fixedP, 0, 0);

    // Wait for visible scene images + fonts + 2 rAF ticks
    const allVisibleImgs = Array.from(document.querySelectorAll('.scene.is-active img'));
    const imgReady = Promise.all(
      allVisibleImgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
          setTimeout(resolve, 6000);
        });
      })
    );

    Promise.all([imgReady, document.fonts ? document.fonts.ready : Promise.resolve()]).then(() => {
      loader.classList.add('is-ready');
      applySceneState(fixedP, 0, 0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          collectQATextBoxes();
          if (isScreenshot) {
            document.body.id = 'screenshot-ready';
          }
        });
      });
    });
    return;
  }

  // Interactive Scroll Loop
  function tick() {
    targetP = getScrollProgress();
    if (forceReducedMotion) {
      currentP = targetP;
      smoothPX = 0;
      smoothPY = 0;
    } else {
      currentP += (targetP - currentP) * 0.14;
      if (Math.abs(targetP - currentP) < 0.0001) currentP = targetP;
      smoothPX += (pointerX - smoothPX) * 0.08;
      smoothPY += (pointerY - smoothPY) * 0.08;
    }
    applySceneState(currentP, smoothPX, smoothPY);
    requestAnimationFrame(tick);
  }

  applySceneState(0, 0, 0);
  waitForBeat0Images().then(() => {
    loader.classList.add('is-ready');
    warmDecodeOffscreenLayers();
    requestAnimationFrame(tick);
  });
})();
