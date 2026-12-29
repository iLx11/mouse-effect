import {
  createIcons,
  Bookmark,
  Maximize,
  Play,
  Pause,
  Grid2x2,
  SlidersHorizontal,
  MousePointer2,
  PanelBottomClose,
  Monitor,
  Gpu,
  RotateCcw,
  ChevronDown,
  Save,
  X,
  Trash2,
  WandSparkles,
  Plus,
  Minimize,
} from 'lucide'
import { effects, names, levels, palette, shortcuts } from './settings'
import { graphicsKey, gpuLabel, type Graphics } from './Graphics'
import { PresetManager } from './PresetManager'
import { RenderEngine } from './engine/RenderEngine'
import {
  native,
  pauseAll,
  onPause,
  toggleDesktop,
  sync,
  toTray,
  startupSetting,
  onStartupChange,
  takeLoginLaunch,
  onPanelHidden,
  revealPanel,
  openGraphics,
  graphicsAdapters,
  requestMeters,
  configureNow,
  status,
  onMeter,
  type Meter,
} from './DesktopOverlay'
const icons = {
  Bookmark,
  Maximize,
  Play,
  Pause,
  Grid2x2,
  SlidersHorizontal,
  MousePointer2,
  PanelBottomClose,
  Monitor,
  Gpu,
  RotateCcw,
  ChevronDown,
  Save,
  X,
  Trash2,
  WandSparkles,
  Plus,
  Minimize,
}
const svg = (key: string) => `<i data-lucide="${key}"></i>`
const drawIcons = () => createIcons({ icons, attrs: { width: 16, height: 16, 'stroke-width': 1.7 } })
const controls = [
  ['intensity', '特效强度', 10, 220],
  ['width', '轨迹宽度', 25, 225],
  ['length', '轨迹长度', 35, 220],
  ['decay', '消散时间', 40, 240],
  ['sensitivity', '速度灵敏度', 20, 220],
  ['particles', '粒子数量', 0, 200],
  ['glow', '辉光强度', 0, 200],
  ['distortion', '背景扭曲', 0, 200],
] as const
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string, icon: string, title: string, text = '') =>
  `<button id="${id}" title="${title}" aria-label="${title}">${svg(icon)}${text}</button>`
const slider = ([id, title, min, max]: (typeof controls)[number]) =>
  `<label class="row"><span>${title}</span><input type="range" id="${id}" min="${min}" max="${max}" step="1"><output id="${id}Value"></output></label>`
export async function studio(root: HTMLElement) {
  const store = new PresetManager()
  root.innerHTML = `<header><h1 class="brand"><img src="/flux.png" alt="">Flux Trails</h1><span class="divider"></span><span class="hint">鼠标轨迹工作台</span><div class="space"></div>
 ${button('graphics', 'gpu', 'GPU 与性能', 'GPU 与性能')}${button('library', 'bookmark', '我的预设', '我的预设')}<label class="loginSwitch" title="登录 Windows 时在托盘启动，并恢复上次的桌面特效开关"><input id="startup" type="checkbox" role="switch" disabled>开机启动</label>${button('tray', 'panel-bottom-close', '隐藏到托盘 · 左键恢复，右键退出', '隐藏到托盘')}${button('desktop', 'monitor', '启用或关闭鼠标穿透覆盖层', '开启桌面特效')}</header>
 <main><section class="stage" id="stage"><canvas id="preview" aria-label="实时鼠标轨迹预览"></canvas>
 <div class="hud"><div class="viewname"><span id="light"></span><b id="label"></b><span id="live"></span></div><div class="meters" id="meters"><span id="fps"></span><span id="qualityLive"></span></div></div>
 <div class="transport"><div class="tools">${button('pause', 'pause', '暂停 / 恢复（空格）')}${button('demo', 'wand-sparkles', '演示一次轨迹', '演示轨迹')}</div><span class="hint" id="tip">${svg('mouse-pointer-2')}在画布中移动或点击</span><div class="tools"><label class="backdrop">${svg('grid-2x2')}<select id="background" aria-label="预览背景"><option>点阵</option><option>纯黑</option><option>等高线</option></select>${svg('chevron-down')}</label>${button('expand', 'maximize', '沉浸预览（F）')}</div></div>
 <div id="notice" role="status" hidden></div></section>
 <nav aria-label="特效库" style="--count:${effects.length}">${effects.map((fx, i) => `<button id="fx${i}" title="${names[i]} · ${shortcuts[i]}"><img alt="" src="/swatches/${fx}.webp"><span>${names[i]}</span><kbd>${shortcuts[i]}</kbd></button>`).join('')}</nav>
 <aside><div class="panelhead">${svg('sliders-horizontal')}<h2>特效参数</h2><span class="space"></span>${button('reset', 'rotate-ccw', '恢复当前特效默认参数', '重置')}</div>
 <section class="params"><h3>运动</h3>${controls.slice(0, 5).map(slider).join('')}<h3>材质与光效</h3>${controls.slice(5).map(slider).join('')}
 <div class="row colors"><span>主色调</span>${palette.map((c, i) => `<button style="--chip:${c}" id="chip${i}" title="${c}"></button>`).join('')}<label class="custom" title="自定义颜色">${svg('plus')}<input id="color" type="color" aria-label="自定义颜色"></label></div>
 <h3 class="performance">画质上限<label><input type="checkbox" id="auto">自动调节</label></h3><div class="levels">${levels.map((q, i) => `<button id="level${i}">${q}</button>`).join('')}</div></section>
 <footer>${button('save', 'save', '保存参数预设', '保存预设')}</footer></aside></main>
 <dialog id="graphicDialog" aria-labelledby="graphicTitle"><div class="panelhead"><h2 id="graphicTitle">GPU 与性能</h2><span class="space"></span>${button('closeGraphics', 'x', '关闭性能设置')}</div>
 <section id="gpuBody">
 <div class="adapter">${svg('gpu')}<div><span class="gpuCaption">当前渲染</span><strong id="adapter"></strong><small id="surface"></small></div></div>
 <div id="inventory" hidden><span class="gpuCaption">本机显卡</span><div id="adapters"></div></div>
 <label>GPU 偏好<select id="power"><option value="high-performance">高性能优先</option><option value="default">系统默认</option><option value="low-power">节能优先</option></select></label>
 <label>桌面渲染上限<select id="resolution"><option value="balanced">均衡 · 1080p</option><option value="economy">省电 · 900p</option><option value="native">跟随画质与屏幕</option></select></label>
 <label>松开左键后播放特效<input type="checkbox" id="clickFeedback"></label>
 <p id="gpuHint">更改 GPU 偏好会重新加载特效。高性能优先不保证使用独显，请以“当前渲染”为准。</p>
 <div class="gpuActions">${button('osGraphics', 'monitor', '打开 Windows 图形设置', 'Windows 图形设置')}<span class="space"></span><button id="applyGraphics" class="primary">应用</button></div></section></dialog>
 <dialog id="dialog"><div class="panelhead"><h2 id="dialogTitle"></h2><span class="space"></span>${button('close', 'x', '关闭')}</div><form id="saveForm"><input id="presetName" maxlength="30" placeholder="输入预设名称" required autocomplete="off" /><button class="primary">保存</button></form><section id="saved"></section></dialog>`
  const canvas = $<HTMLCanvasElement>('preview'),
    e = new RenderEngine(canvas, { ...store.current })
  let meter: Meter | undefined
  let active = false,
    busy = false,
    timer = 0,
    saveMode = false
  const toast = (text: string) => {
    clearTimeout(timer)
    $('notice').textContent = text
    $('notice').hidden = false
    timer = window.setTimeout(() => ($('notice').hidden = true), 3000)
  }
  function stats() {
    const remote = active && !e.demo ? meter : undefined
    const { quality, fps } = remote ?? e.stats
    $('fps').textContent = e.paused
      ? '已暂停'
      : (remote?.idle ?? e.idle)
        ? '空闲'
        : fps
          ? fps + ' FPS'
          : '测量中'
    $('qualityLive').textContent = levels[quality] + '画质'
    $('light').classList.toggle('stop', e.paused)
    $('live').textContent = e.paused
      ? '已暂停'
      : e.demo
        ? '轨迹演示'
        : active
          ? '桌面已开启'
          : '实时预览'
    $('meters').title = active ? (remote?.gpu ?? '') : e.pipe.gpu
    if (graphicDialog.open) showAdapter()
  }
  const graphicDialog = $<HTMLDialogElement>('graphicDialog')
  const power = $<HTMLSelectElement>('power'),
    resolution = $<HTMLSelectElement>('resolution'),
    feedback = $<HTMLInputElement>('clickFeedback')
  function showAdapter() {
    const remote = active ? meter : undefined
    if (active && !remote) {
      $('adapter').textContent = e.paused ? '桌面特效已暂停' : '等待鼠标移动'
      $('adapter').title = ''
      $('surface').textContent = '桌面 · 跟随鼠标所在屏幕'
      return
    }
    const gpu = remote?.gpu ?? e.pipe.gpu
    $('adapter').textContent = gpuLabel(gpu)
    $('adapter').title = gpu
    $('surface').textContent =
      `${remote ? '桌面 · 当前屏幕' : '预览'} · ${remote?.size ?? `${canvas.width} × ${canvas.height}`} · ${/SwiftShader|llvmpipe|software|Microsoft Basic Render/i.test(gpu) ? '软件渲染' : 'WebGL 2'}`
  }
  $('inventory').hidden = !native
  $('graphics').onclick = async () => {
    stopDemo()
    power.value = e.graphics.power
    resolution.value = e.graphics.resolution
    feedback.checked = e.graphics.clickFeedback
    showAdapter()
    graphicDialog.showModal()
    if (!native) return
    if (active) void requestMeters()
    const list = $('adapters')
    list.textContent = '正在读取…'
    try {
      const names = await graphicsAdapters()
      list.textContent = names.map(gpuLabel).join('\n') || '未找到硬件显卡'
    } catch {
      list.textContent = '暂时无法读取显卡列表'
    }
  }
  $('closeGraphics').onclick = () => graphicDialog.close()
  $('osGraphics').hidden = !native
  $('osGraphics').onclick = async () => {
    try {
      await openGraphics()
    } catch {
      $('gpuHint').textContent = '请从 Windows 设置 → 系统 → 显示 → 图形设置中选择应用。'
    }
  }
  $('applyGraphics').onclick = async () => {
    const next: Graphics = {
      power: power.value as Graphics['power'],
      resolution: resolution.value as Graphics['resolution'],
      clickFeedback: feedback.checked,
    }
    const reload = next.power !== e.graphics.power
    try {
      localStorage.setItem(graphicsKey, JSON.stringify(next))
      if (active) await configureNow(store.current)
      if (reload) {
        location.reload()
        return
      }
      e.graphics = next
      graphicDialog.close()
      toast('已应用性能设置')
    } catch {
      $('gpuHint').textContent = '无法应用设置，请关闭桌面特效后重试。'
    }
  }
  e.onStats = stats
  function stopDemo() {
    if (e.demo) {
      e.demo = null
      e.input.break()
      stats()
    }
  }
  function demo() {
    if (e.paused) return
    const begin = performance.now() * 0.001
    e.reset()
    e.demo = (t) => {
      const dt = t - begin,
        theta = dt * 2.86 - 1.61
      if (dt > 5.8) {
        stopDemo()
        return
      }
      e.push(
        canvas.clientWidth * (0.5 + 0.372 * Math.sin(theta)),
        canvas.clientHeight *
          (0.49 + 0.218 * Math.sin(2 * theta + 0.28) + 0.052 * Math.cos(0.8 * theta)),
        t,
      )
    }
    stats()
    e.wake()
  }
  function apply() {
    store.store()
    // While desktop mode is active the preview is just a static backdrop.
    if (active) {
      if (e.s.background !== store.current.background) e.change({ ...store.current })
      sync(store.current)
    } else e.change({ ...store.current })
  }
  function display() {
    const s = store.current
    $('label').textContent = names[s.effect]
    document.documentElement.style.setProperty('--fx', s.color)
    for (const [id] of controls) {
      const v = Math.round(s[id] * 100),
        el = $<HTMLInputElement>(id)
      el.value = String(v)
      $(id + 'Value').textContent = v + '%'
      el.style.setProperty('--fill', `${((v - +el.min) / (+el.max - +el.min)) * 100}%`)
    }
    $<HTMLInputElement>('auto').checked = s.auto
    $<HTMLInputElement>('color').value = s.color
    $<HTMLSelectElement>('background').selectedIndex = s.background
    effects.forEach((_, i) => {
      $('fx' + i).setAttribute('aria-pressed', String(i === s.effect))
      $('chip' + i).setAttribute('aria-pressed', String(palette[i] === s.color))
    })
    levels.forEach((_, i) => $('level' + i).setAttribute('aria-pressed', String(i === s.quality)))
    stats()
  }
  // Never start a second render loop behind the desktop surface. Apply control
  // changes in the input task first and start preview animation on the next frame.
  let previewRequest = 0
  function previewAfterClick() {
    cancelAnimationFrame(previewRequest)
    if (active || busy || e.paused) return
    previewRequest = requestAnimationFrame(() => {
      if (!active && !busy && !e.paused && !document.hidden) demo()
    })
  }
  function choose(i: number) {
    store.select(i)
    apply()
    display()
    previewAfterClick()
  }
  effects.forEach((_, i) => {
    $('fx' + i).onclick = () => choose(i)
    $('chip' + i).onclick = () => {
      store.current.color = palette[i]
      apply()
      display()
    }
  })
  levels.forEach(
    (_, i) =>
      ($('level' + i).onclick = () => {
        store.current.quality = i
        apply()
        display()
      }),
  )
  for (const [id] of controls) {
    const el = $<HTMLInputElement>(id)
    el.oninput = () => {
      store.current[id] = Number(el.value) / 100
      apply()
      display()
    }
    el.onchange = () => {
      if (e.idle) previewAfterClick()
    }
  }
  $('color').oninput = () => {
    store.current.color = $<HTMLInputElement>('color').value
    apply()
    display()
  }
  $('auto').onchange = () => {
    store.current.auto = $<HTMLInputElement>('auto').checked
    apply()
    display()
  }
  $('background').onchange = () => {
    store.current.background = $<HTMLSelectElement>('background').selectedIndex
    apply()
  }
  $('reset').onclick = () => {
    store.reset()
    apply()
    display()
    previewAfterClick()
  }
  const dialog = $<HTMLDialogElement>('dialog'),
    name = $<HTMLInputElement>('presetName')
  function list() {
    const box = $('saved')
    box.replaceChildren()
    for (const [key, s] of Object.entries(store.presets)) {
      const row = document.createElement('div'),
        load = document.createElement('button'),
        remove = document.createElement('button')
      load.textContent = key + ' · ' + names[s.effect]
      remove.innerHTML = svg('trash-2')
      remove.title = '删除预设'
      remove.onclick = () => {
        store.delete(key)
        list()
      }
      load.onclick = () => {
        store.load(key)
        apply()
        display()
        dialog.close()
        previewAfterClick()
      }
      row.append(load, remove)
      box.append(row)
    }
    if (!box.childElementCount && !saveMode)
      box.textContent = '尚未保存预设。调整参数后，点击「保存预设」。'
    drawIcons()
  }
  function open(save: boolean) {
    saveMode = save
    $('dialogTitle').textContent = save ? '保存预设' : '我的预设'
    $('saveForm').hidden = !save
    name.value = ''
    name.setCustomValidity('')
    list()
    dialog.showModal()
    if (save) name.focus()
  }
  $('library').onclick = () => open(false)
  $('save').onclick = () => open(true)
  $('close').onclick = () => dialog.close()
  name.oninput = () => name.setCustomValidity('')
  $('saveForm').onsubmit = (ev) => {
    ev.preventDefault()
    const k = name.value.trim()
    if (!k || k in store.presets || !store.save(k)) {
      name.setCustomValidity('请填写未使用的名称')
      name.reportValidity()
      return
    }
    dialog.close()
    toast('已保存「' + k + '」')
  }
  function paused(stop: boolean) {
    stopDemo()
    e.pause(stop)
    $('pause').innerHTML = svg(stop ? 'play' : 'pause')
    drawIcons()
    stats()
  }
  $('pause').onclick = () => (native ? pauseAll(!e.paused) : paused(!e.paused))
  $('demo').onclick = () => {
    if (!e.paused) previewAfterClick()
    else toast('请先恢复运行')
  }
  $('expand').onclick = () => {
    const big = document.body.classList.toggle('expanded')
    $('expand').innerHTML = svg(big ? 'minimize' : 'maximize')
    drawIcons()
  }
  function desktopLabel() {
    $('desktop').innerHTML = svg('monitor') + (active ? '关闭桌面特效' : '开启桌面特效')
    $('demo').hidden = active
    $('tip').innerHTML = svg('mouse-pointer-2') + (active ? '在桌面上移动鼠标' : '在画布中移动或点击')
    drawIcons()
  }
  const startup = $<HTMLInputElement>('startup')
  const hidePreview = () => {
    stopDemo()
    cancelAnimationFrame(previewRequest)
    if (!active) {
      e.reset()
      e.wake()
    }
  }
  $('tray').onclick = async () => {
    if (!native) return toast('系统托盘仅在 Windows 桌面版可用')
    try {
      await toTray()
      hidePreview()
    } catch {
      toast('无法隐藏窗口，请重试')
    }
  }
  startup.onchange = async () => {
    const wanted = startup.checked
    startup.disabled = true
    try {
      startup.checked = await startupSetting(wanted)
      toast(startup.checked ? '已开启 · 下次登录时在托盘启动' : '已关闭开机启动')
    } catch {
      startup.checked = await startupSetting().catch(() => !wanted)
      toast('无法更改开机启动，请检查 Windows 启动应用设置')
    } finally {
      startup.disabled = false
    }
  }
  $('desktop').onclick = () => switchDesktop()
  async function switchDesktop(login = false) {
    if (!native) {
      toast('请运行 Flux Trails 桌面版以开启覆盖层')
      return
    }
    if (busy) return
    busy = true
    meter = undefined
    stopDemo()
    e.reset()
    e.wake()
    $('desktop').textContent = '正在切换…'
    try {
      const state = await toggleDesktop(!active, store.current)
      active = state.enabled
      try {
        localStorage.setItem('flux.desktop', String(active))
      } catch {
        toast('未能保存桌面开关状态')
      }
      if (!active) e.change({ ...store.current })
      else void requestMeters()
      toast(active ? `已连接 ${state.monitors} 台显示器 · 轨迹跟随鼠标所在屏幕` : '桌面特效已关闭')
      stats()
    } catch (err) {
      active = false
      if (login) await revealPanel()
      toast('覆盖层启动失败：' + String(err))
    } finally {
      busy = false
      desktopLabel()
    }
  }
  root.addEventListener(
    'pointerdown',
    () => {
      cancelAnimationFrame(previewRequest)
      stopDemo()
    },
    { passive: true },
  )
  canvas.addEventListener(
    'click',
    (ev) => {
      if (active || busy || e.paused || ev.button !== 0) return
      e.release(ev.offsetX, ev.offsetY)
    },
    { passive: true },
  )
  canvas.addEventListener('pointermove', (ev) => {
    if (e.paused) return
    stopDemo()
    if (active || busy) return
    cancelAnimationFrame(previewRequest)
    const rect = canvas.getBoundingClientRect(),
      samples = ev.getCoalescedEvents?.()
    for (const p of samples?.length ? samples : [ev])
      e.push(p.clientX - rect.left, p.clientY - rect.top, p.timeStamp * 0.001)
  })
  canvas.onpointerleave = () => e.input.break()
  window.onkeydown = (ev) => {
    if (
      graphicDialog.open ||
      dialog.open ||
      ev.repeat ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.altKey ||
      ev.target instanceof HTMLInputElement ||
      ev.target instanceof HTMLSelectElement
    )
      return
    const slot = shortcuts.indexOf(ev.key.toUpperCase())
    if (slot >= 0) choose(slot)
    if (ev.code === 'Space') {
      ev.preventDefault()
      $('pause').click()
    }
    if (ev.code === 'KeyF' || (ev.key === 'Escape' && document.body.classList.contains('expanded')))
      $('expand').click()
  }
  window.addEventListener('pagehide', () => e.dispose())
  drawIcons()
  display()
  let login = false
  if (native) {
    await onPanelHidden(hidePreview)
    await onStartupChange((value) => {
      if (value === null) {
        toast('开机启动设置失败，请稍后重试')
        return
      }
      startup.checked = value
    })
    try {
      startup.checked = await startupSetting()
      startup.disabled = false
    } catch {
      toast('无法读取开机启动设置')
    }
    login = await takeLoginLaunch()
    await onMeter((m) => {
      // Late idle reports from the previous display must not overwrite the new one.
      if (m.owner) meter = m
      else if (meter?.screen === m.screen) meter = undefined
      else return
      stats()
    })
    await onPause(paused)
    const state = await status()
    active = state.enabled
    if (login && !active && localStorage.getItem('flux.desktop') === 'true') await switchDesktop(true)
    if (active) void requestMeters()
    desktopLabel()
    if (state.paused) paused(true)
    if (!state.shortcut) toast('Ctrl + Alt + F8 已被占用，可使用托盘暂停')
    else $('pause').title = '暂停 / 恢复（全局 Ctrl + Alt + F8）'
  }
  await e.pipe.warm()
  e.wake()
  if (!login && !e.input.count && !active && !graphicDialog.open && !dialog.open) previewAfterClick()
}
