(() => {
  const C = window.SITE_CONFIG, D = window.SITE, LOGOS = window.LOGOS || {}, ICONS = window.ICONS || {}
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
  const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const set = (id, html) => { const e = $(id); if (e) e.innerHTML = html }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const paras = (t = '') => String(t).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  const vt = (slug) => 'vt-' + String(slug).replace(/[^a-z0-9-]/gi, '')
  const isUrl = (u) => /^https?:\/\//.test(u || '')
  const SITE_URL = (C.siteUrl || '').replace(/\/+$/, '')
  const list = (t = '') => String(t).split(',').map((x) => x.trim()).filter(Boolean)
  const pills = (c) => list(c).map((x) => `<span class="pill">${esc(x)}</span>`).join('')
  const plabel = (p) => pills([p.category, p.subcategory].filter(Boolean).join(','))
  const SOC = [['behance', 'Behance', 'fa-brands fa-behance'], ['linkedin', 'LinkedIn', 'fa-brands fa-linkedin-in'], ['instagram', 'Instagram', 'fa-brands fa-instagram'], ['twitter', 'X (Twitter)', 'fa-brands fa-x-twitter'], ['whatsapp', 'WhatsApp', 'fa-brands fa-whatsapp']]
  const socUrl = (k, v) => (k === 'whatsapp' && !isUrl(v) ? 'https://wa.me/' + String(v).replace(/[^0-9]/g, '') : v)
  function socials(d) {
    const s = d.socials || {}, on = SOC.filter(([k]) => String(s[k] || '').trim())
    $$('[data-soc]').forEach((e) => {
      const lab = e.dataset.soc === 'labels'
      e.hidden = !on.length
      e.innerHTML = on.map(([k, n, ic], i) => `<a style="--i:${i}" href="${esc(socUrl(k, String(s[k]).trim()))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(n)}" title="${esc(n)}"><i class="${ic}" aria-hidden="true"></i>${lab ? `<span>${esc(n)}</span>` : ''}</a>`).join('')
    })
  }
  const PAGE = document.body.dataset.page || ''
  function seo(d) {
    const x = (d.seo || {})[PAGE] || {}
    if (x.title) { document.title = x.title; meta('meta[property="og:title"]', 'property', 'og:title', x.title) }
    if (x.description) { meta('meta[name=description]', 'name', 'description', x.description); meta('meta[property="og:description"]', 'property', 'og:description', x.description) }
  }
  function playVis(root) {
    const vs = [...root.querySelectorAll('video[data-thumb]')]
    if (!vs.length) return
    if (reduced || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((en) => en.forEach((x) => (x.isIntersecting ? x.target.play().catch(() => {}) : x.target.pause())), { threshold: 0.25 })
    vs.forEach((v) => { v.addEventListener('timeupdate', () => { if (v.currentTime >= 5) v.currentTime = 0 }); io.observe(v) })
  }
  const catTree = (d) => {
    const rows = d.cats || [], tree = [], find = (n) => tree.find((c) => c.name === n)
    rows.filter((r) => !r.parent_id).forEach((r) => tree.push({ name: r.name, subs: rows.filter((q) => q.parent_id === r.id).map((q) => q.name) }))
    ;(d.projects || []).forEach((p) => { const n = list(p.category)[0]; if (!n) return; let c = find(n); if (!c) tree.push((c = { name: n, subs: [] })); if (p.subcategory && !c.subs.includes(p.subcategory)) c.subs.push(p.subcategory) })
    return tree
  }
  let CUR = D

  const LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  const fixLinks = () => {
    if (!LOCAL) return
    $$('a[href]').forEach((a) => {
      const h = a.getAttribute('href'), n = h.replace(/^\.\/(?=$|#)/, 'index.html').replace(/^(about|project|work|services|contact)(?=$|[?#])/, '$1.html')
      if (n !== h) a.setAttribute('href', n)
    })
  }
  if (!LOCAL) {
    const clean = location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '')
    if (clean !== location.pathname) history.replaceState(null, '', clean + location.search + location.hash)
  }

  const logoFor = (t) => {
    if (t.logo === 'none') return ''
    return LOGOS[t.logo] || LOGOS[String(t.name || '').toLowerCase().replace(/[^a-z]/g, '')] || ''
  }
  const toolLi = (t) => {
    const src = logoFor(t), n = String(t.name || '')
    const ic = ICONS[t.logo]
    return `<li class="tool">${src ? `<img class="tool-logo" src="${esc(src)}" alt="" width="34" height="34">` : ic ? `<span class="tool-ic"><i class="fa-solid ${esc(ic)}" aria-hidden="true"></i></span>` : `<b>${esc(t.abbr || n.slice(0, 2))}</b>`}<span>${esc(n)}</span></li>`
  }
  const BRANDS = { html: 'fa-brands fa-html5', css: 'fa-brands fa-css3-alt', javascript: 'fa-brands fa-js', js: 'fa-brands fa-js', react: 'fa-brands fa-react', github: 'fa-brands fa-github', git: 'fa-brands fa-git-alt', node: 'fa-brands fa-node-js', sketch: 'fa-brands fa-sketch', notion: 'fa-brands fa-notion', slack: 'fa-brands fa-slack' }
  const ptool = (name) => {
    const n = String(name), k = n.toLowerCase().replace(/[^a-z]/g, ''), src = LOGOS[k], ic = ICONS[k] ? `fa-solid ${ICONS[k]}` : BRANDS[k]
    return `<span class="ptool" data-rv>${src ? `<img src="${esc(src)}" alt="" width="30" height="30">` : `<span class="ti">${ic ? `<i class="${ic}" aria-hidden="true"></i>` : esc(n.slice(0, 2))}</span>`}${esc(n)}</span>`
  }
  function renderTools(items) {
    const el = $('#tools')
    if (!el) return
    const seg = items.map(toolLi).join('')
    el.style.setProperty('--dur', `${Math.max(24, items.length * 9)}s`)
    el.innerHTML = Array.from({ length: 6 }, (_, i) => `<ul class="seg"${i ? ' aria-hidden="true"' : ''}>${seg}</ul>`).join('')
  }

  const meta = (sel, attr, key, val) => {
    let e = document.head.querySelector(sel)
    if (!e) { e = document.createElement('meta'); e.setAttribute(attr, key); document.head.append(e) }
    e.setAttribute('content', val)
  }
  function canon(path) {
    if (!SITE_URL) return
    let l = document.head.querySelector('link[rel=canonical]')
    if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.append(l) }
    l.href = `${SITE_URL}/${path}`
    meta('meta[property="og:url"]', 'property', 'og:url', l.href)
  }
  const abs = (u = '') => (isUrl(u) ? u : SITE_URL ? `${SITE_URL}/${u.replace(/^\//, '')}` : u)

  let locTimer = null
  function startLoc(items) {
    clearInterval(locTimer)
    const loc = $('#loc'), track = loc && loc.querySelector('.loc-track')
    if (!loc) return
    loc.hidden = !items.length
    if (!track) return
    track.style.transition = 'none'; track.style.transform = ''
    track.innerHTML = (items.length > 1 ? items.concat(items[0]) : items).map((x) => `<span>${esc(x)}</span>`).join('')
    if (items.length < 2 || reduced) return
    let i = 0
    locTimer = setInterval(() => {
      i++
      track.style.transition = ''; track.style.transform = `translateY(-${i * 1.5}em)`
      if (i === items.length) setTimeout(() => { track.style.transition = 'none'; track.style.transform = ''; i = 0 }, 700)
    }, 2400)
  }

  const zcard = (p, rv = true, n = 0) => `<a class="zc"${rv ? ' data-rv' : ` style="--i:${Math.min(n, 8)}"`} href="project?p=${encodeURIComponent(p.slug)}"><div class="zc-in"><div class="pills">${plabel(p)}</div><h3>${esc(p.title)}</h3>${p.summary ? `<p class="zc-sum">${esc(p.summary)}</p>` : ''}${p.thumbVideo && p.clip ? `<div class="zc-img"><video data-thumb src="${esc(p.clip)}"${p.src ? ` poster="${esc(p.src)}"` : ''} muted loop playsinline preload="metadata" aria-label="${esc(p.title)}"></video></div>` : p.src ? `<div class="zc-img"><img src="${esc(p.src)}" alt="${esc(p.title)}" width="808" height="632" loading="lazy" style="view-transition-name:${vt(p.slug)}"></div>` : ''}</div></a>`

  function workFilter(projects, d) {
    const chips = $('#chips'), schips = $('#subchips'), out = $('#work-list')
    if (!chips || !out) return
    const tree = catTree(d).filter((c) => projects.some((p) => list(p.category).includes(c.name)))
    const subsOf = (c) => ((tree.find((x) => x.name === c) || {}).subs || []).filter((n) => projects.some((p) => list(p.category).includes(c) && p.subcategory === n))
    let cat = 'All', sub = 'All'
    const chip = (label, val, on, kind) => `<button type="button" class="chip${on ? ' on' : ''}" data-${kind}="${esc(val)}" aria-pressed="${on}">${esc(label)}</button>`
    const paint = () => {
      chips.hidden = tree.length < 2
      chips.innerHTML = chip('All projects', 'All', cat === 'All', 'cat') + tree.map((c) => chip(c.name, c.name, cat === c.name, 'cat')).join('')
      const subs = cat === 'All' ? [] : subsOf(cat)
      schips.hidden = !subs.length
      schips.innerHTML = subs.length ? `<label class="bsel"><span>${esc(cat)}</span><select aria-label="Choose a sub category of ${esc(cat)}"><option value="All">All ${esc(cat)}</option>${subs.map((n) => `<option value="${esc(n)}"${sub === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''
    }
    const draw = (swap) => {
      const grouped = []
      projects.forEach((p) => { const c = list(p.category)[0] || 'More work'; let g = grouped.find((x) => x.c === c); if (!g) grouped.push((g = { c, items: [] })); g.items.push(p) })
      const all = grouped.flatMap((g) => g.items)
      let items = cat === 'All' ? all : all.filter((p) => list(p.category).includes(cat))
      if (sub !== 'All') items = items.filter((p) => p.subcategory === sub)
      out.innerHTML = items.length ? `<div class="zgrid${swap ? ' swap' : ''}">${items.map((p, n) => zcard(p, !swap, n)).join('')}</div>` : '<p class="lead">No projects here yet.</p>'
      fixLinks(); playVis(out)
      if (swap && window.ScrollTrigger) { const r = () => ScrollTrigger.refresh(); requestAnimationFrame(r); $$('#work-list img').forEach((im) => { if (!im.complete) im.addEventListener('load', r, { once: true }) }) }
    }
    chips.onclick = (e) => {
      const b = e.target.closest('.chip'); if (!b) return
      cat = b.dataset.cat; sub = 'All'
      paint(); draw(true)
      const f = chips.querySelector('.chip.on'); if (f) f.focus({ preventScroll: true })
    }
    schips.onchange = (e) => { sub = e.target.value; draw(true) }
    paint(); draw(false)
  }

  function strips(projects) {
    const a = $('#strip-a'), b = $('#strip-b')
    if (!a || !b) return
    const items = projects.filter((p) => p.src), wrap = a.closest('.strips')
    wrap.hidden = !items.length
    if (!items.length) return
    let base = items
    while (base.length < 8) base = base.concat(items)
    const one = (p) => `<a href="project?p=${encodeURIComponent(p.slug)}" tabindex="-1" aria-label="${esc(p.title)}">${p.thumbVideo && p.clip ? `<video data-thumb src="${esc(p.clip)}" poster="${esc(p.src)}" muted loop playsinline preload="metadata" aria-hidden="true"></video>` : `<img src="${esc(p.src)}" alt="" width="808" height="632" decoding="async">`}<span class="tip"><b>${esc(p.title)}</b><span class="pills">${pills(p.category)}</span></span></a>`
    const row = (arr) => { const h = arr.map(one).join(''); return h + h.replace(/<a /g, '<a aria-hidden="true" ') }
    const half = Math.floor(base.length / 2)
    a.innerHTML = row(base); b.innerHTML = row(base.slice(half).concat(base.slice(0, half)))
    a.style.setProperty('--dur', `${base.length * 8}s`); b.style.setProperty('--dur', `${base.length * 9}s`)
    playVis(wrap)
  }

  const deckHtml = (list) => list.map((t, i) => {
    const n = String(i + 1).padStart(2, '0')
    return `<div class="dk" role="button" tabindex="0" aria-expanded="false" aria-label="${esc(t.name)}, read testimonial"><div class="dk-in"><div class="dk-f">${t.photo ? `<img src="${esc(t.photo)}" alt="" loading="lazy" draggable="false">` : `<span class="dk-ph">${esc((t.name || '?').slice(0, 1))}</span>`}<span class="dk-n">${n}</span><div class="dk-cap"><b>${esc(t.name)}</b><span>${esc(t.role)}</span></div><span class="dk-plus" aria-hidden="true"><i class="fa-solid fa-plus"></i></span></div><div class="dk-b" aria-hidden="true"><i class="fa-solid fa-quote-left" aria-hidden="true"></i><blockquote>${esc(t.quote)}</blockquote><p><b>${esc(t.name)}</b><span>${esc(t.role)}</span></p><button type="button" class="dk-x" aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div></div></div>`
  }).join('') + (list.length ? '<a class="dk dk-you" href="./#contact"><span>You?</span><small>Be the next story</small></a>' : '')
  function bands(d) {
    const a = $('#band-a'), b = $('#band-b'); if (!a || !b) return
    const sv = (d.services || []).map((s) => s.title).filter(Boolean), rl = list(d.roles)
    const A = sv.length ? sv : ['Web Design', 'Development', 'Motion', 'Branding'], B = rl.length ? rl : A
    const fillT = (items) => { const seg = items.map((t) => `<span>${esc(t)}</span><i aria-hidden="true"></i>`).join(''); return Array.from({ length: Math.max(4, Math.ceil(16 / items.length)) * 2 }, (_, i) => `<div class="seg"${i ? ' aria-hidden="true"' : ''}>${seg}</div>`).join('') }
    a.innerHTML = fillT(A); b.innerHTML = fillT(B)
  }
  function render(d, ready) {
    CUR = d
    $$('[data-f]').forEach((e) => (e.textContent = d[e.dataset.f] ?? ''))
    $$('[data-img]').forEach((e) => { if (d[e.dataset.img]) e.src = d[e.dataset.img] })
    const ct = $('#contact [data-f=contactText]'); if (ct) ct.hidden = !d.contactText
    const hv = $('.hero-vid'); if (hv && ((d.heroSrc && d.heroSrc !== 'images/hero.webp') || matchMedia('(prefers-reduced-motion: reduce)').matches)) hv.remove()
    $$('[data-img="portraitSrc"]').forEach((e) => (e.alt = d.name))
    $$('[data-year]').forEach((e) => (e.textContent = new Date().getFullYear()))
    $$('[data-email]').forEach((e) => { const i = e.querySelector('i'); e.textContent = ' ' + d.email; if (i) e.prepend(i); e.href = 'mailto:' + d.email })
    $$('[data-phone]').forEach((e) => { const i = e.querySelector('i'); e.hidden = !d.phone; e.textContent = ' ' + (d.phone || ''); if (i) e.prepend(i); e.href = 'tel:' + String(d.phone || '').replace(/[^0-9+]/g, '') })
    startLoc(list(d.location))
    set('#roles', list(d.roles).map((r) => `<span>${esc(r)}</span>`).join(''))
    strips(d.projects)
    const scope = ($('#work-list') || {}).dataset?.scope, feat = d.projects.filter((p) => p.featured), shown = scope === 'featured' && feat.length ? feat : d.projects
    workFilter(shown, d)
    const wa = $('#work-all'); if (wa) wa.hidden = shown.length >= d.projects.length
    socials(d); seo(d)
    set('#cards', d.services.map((s) => `<article class="glass tilt"><div class="tilt-in"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div></article>`).join(''))
    set('#foot-services', d.services.map((s) => `<li><a href="services">${esc(s.title)}</a></li>`).join(''))
    renderTools(d.tools)
    set('#steps', d.process.map((s) => `<li data-rv><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join(''))
    set('#story', paras(d.aboutLong || d.about).map((t) => `<p class="lead story">${esc(t)}</p>`).join(''))
    const q = $('#testimonials')
    if (q) { q.hidden = !d.testimonials.length; set('#deck', deckHtml(d.testimonials)) }
    bands(d)
    if ($('#p-main')) renderProject(d, ready)
    fixLinks()
  }

  const STD = { video: '#p-video-wrap', case: '#p-case', wireframes: '#p-wire-wrap', mockups: '#p-mock-wrap', process: '#p-process-wrap', results: '#p-results-wrap', quote: '#p-quote-wrap', gallery: '#p-gallery-wrap' }
  const PAL = ['#e5372f', '#7c5cff', '#f5a623', '#3ddc97', '#3b82f6', '#ec4899']
  const ln = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean)
  const bullets = (t) => { const l = ln(t); return l.length > 1 ? `<ul class="blk-list">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : l.length ? `<p>${esc(l[0])}</p>` : '' }
  const bimgs = (b) => (b.images || []).filter(Boolean)
  function bhas(b) {
    const t = b.type || 'text'
    if (t === 'cards' || t === 'quad') return (b.items || []).some((x) => x && (x.text || x.image))
    if (t === 'images' || t === 'image' || t === 'split' || t === 'screens') return bimgs(b).length > 0 || !!b.text
    if (t === 'video') return !!b.video
    return !!String(b.text || '').trim()
  }
  function bhtml(b, p, num) {
    const t = b.type || 'text', title = b.title ? `<h2>${esc(b.title)}</h2>` : '', im = bimgs(b), alt = esc(b.title || p.title)
    const intro = b.intro ? `<p class="lead blk-intro">${esc(b.intro)}</p>` : ''
    const cols = +b.cols > 0 ? ` style="--cols:${+b.cols | 0}"` : ''
    const P = (x) => paras(x).map((y) => `<p class="lead">${esc(y)}</p>`).join('')
    let body = ''
    if (t === 'list') body = `<ul class="blk-list">${ln(b.text).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
    else if (t === 'image') body = im[0] ? `<figure class="blk-fig"><img src="${esc(im[0])}" alt="${alt}" loading="lazy">${b.text ? `<figcaption>${esc(b.text)}</figcaption>` : ''}</figure>` : ''
    else if (t === 'images') body = P(b.text) + `<div class="blk-grid"${cols}>${im.map((u) => `<img src="${esc(u)}" alt="${alt}" loading="lazy">`).join('')}</div>`
    else if (t === 'video') body = (b.video ? `<video class="blk-vid" src="${esc(b.video)}" controls muted loop playsinline preload="metadata"></video>` : '') + P(b.text)
    else if (t === 'screens') {
      const dk = (b.images || [])[0], ph = (b.images || [])[1]
      const dev = dk || ph ? `<div class="blk-dev${dk && ph ? '' : ' one'}">${dk ? `<div class="dev-lap"><div class="dev-scr"><img src="${esc(dk)}" alt="${alt} on desktop" loading="lazy"></div><i class="dev-base" aria-hidden="true"></i></div>` : ''}${ph ? `<div class="dev-ph"><div class="dev-scr"><img src="${esc(ph)}" alt="${alt} on phone" loading="lazy"></div></div>` : ''}</div>` : ''
      return `<div class="blk-split${b.side === 'left' ? ' left' : ''}"><div class="blk-split-t">${title}${P(b.text)}</div>${dev}</div>`
    }
    else if (t === 'split') return `<div class="blk-split${b.side === 'left' ? ' left' : ''}"><div class="blk-split-t">${title}${P(b.text)}</div>${im[0] ? `<figure class="blk-fig"><img src="${esc(im[0])}" alt="${alt}" loading="lazy"></figure>` : ''}</div>`
    else if (t === 'cards') body = intro + `<div class="blk-cards"${cols}>${(b.items || []).filter((x) => x && (x.text || x.image)).map((x) => `<div class="blk-card">${x.image ? `<img class="blk-ic" src="${esc(x.image)}" alt="" loading="lazy">` : ''}${x.title ? `<h3>${esc(x.title)}</h3>` : ''}${bullets(x.text)}</div>`).join('')}</div>`
    else if (t === 'quad') {
      const q = (b.items || []).slice(0, 4)
      body = intro + `<div class="blk-quad">${q.map((x) => `<div class="blk-q"><h3>${esc(x.title || '')}</h3>${bullets(x.text)}</div>`).join('')}${im[0] ? `<img class="blk-q-img" src="${esc(im[0])}" alt="" loading="lazy">` : ''}</div>`
    } else if (t === 'table') {
      const rows = ln(b.text).map((r) => r.split('|').map((c) => c.trim())), head = rows.shift() || []
      body = intro + `<div class="blk-tbl" tabindex="0" role="region" aria-label="${alt}"><table><thead><tr>${head.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, k) => (k ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`
    } else if (t === 'charts') {
      const groups = String(b.text || '').split(/\n\s*\n/).map((g) => ln(g)).filter((g) => g.length > 1)
      body = intro + `<div class="blk-charts">${groups.map((g) => {
        const rows = g.slice(1).map((r) => { const [a, v] = r.split('|'); return [(a || '').trim(), Math.max(0, parseFloat(v) || 0)] }).filter((r) => r[0]), tot = rows.reduce((n, r) => n + r[1], 0) || 1
        let acc = 0
        const stops = rows.map((r, k) => { const from = acc; acc += (r[1] / tot) * 100; return `${PAL[k % PAL.length]} ${from.toFixed(2)}% ${acc.toFixed(2)}%` }).join(',')
        return `<figure class="blk-chart"><figcaption>${esc(g[0])}</figcaption><div class="blk-chart-in"><div class="donut" role="img" aria-label="${esc(g[0] + ': ' + rows.map((r) => r[0] + ' ' + r[1]).join(', '))}" style="background:conic-gradient(${stops})"></div><ul>${rows.map((r, k) => `<li><i style="background:${PAL[k % PAL.length]}"></i>${esc(r[0])}<b>${esc(String(r[1]))}%</b></li>`).join('')}</ul></div></figure>`
      }).join('')}</div>`
    } else body = P(b.text)
    return `${title}${body}`
  }
  function flow(p) {
    const host = $('#p-flow'); if (!host) return
    const raw = Array.isArray(p.blocks) ? p.blocks.filter(Boolean) : []
    let seq = raw
    if (!raw.some((b) => b.type === 'std')) seq = [{ type: 'std', key: 'video' }, { type: 'std', key: 'case' }, ...raw, ...['wireframes', 'mockups', 'process', 'results', 'quote', 'gallery'].map((key) => ({ type: 'std', key }))]
    const used = new Set(), nodes = []
    let n = 0
    seq.forEach((b) => {
      if (b.type === 'std') { const el = $(STD[b.key]); if (!el) return; used.add(b.key); el.dataset.off = b.off ? '1' : ''; nodes.push(el); return }
      if (b.off || !bhas(b)) return
      const el = document.createElement('article'), panel = b.style === 'panel', num = b.numbered ? String(++n).padStart(2, '0') : ''
      el.className = `wrap block blk blkt-${b.type || 'text'}`; el.setAttribute('data-rv', '')
      el.innerHTML = `<div class="blk-in${panel ? ' panel' : ''}">${num ? `<span class="blk-num" aria-hidden="true">${num}</span>` : ''}${bhtml(b, p, num)}</div>`
      nodes.push(el)
    })
    Object.entries(STD).forEach(([k, sel]) => { if (!used.has(k)) { const el = $(sel); if (el) nodes.push(el) } })
    host.replaceChildren(...nodes)
  }
  function applyOff() { $$('#p-flow [data-off="1"]').forEach((e) => (e.hidden = true)) }
  function renderProject(d, ready) {
    const slug = new URLSearchParams(location.search).get('p')
    const i = d.projects.findIndex((x) => x.slug === slug), p = d.projects[i]
    const main = $('#p-main'), miss = $('#p-missing')
    if (!p) { main.hidden = true; miss.hidden = !ready; return }
    miss.hidden = true; main.hidden = false
    set('#p-cat', plabel(p))
    $('#p-title').textContent = p.title
    $('#p-summary').textContent = p.summary; $('#p-summary').hidden = !p.summary
    const facts = [['Client', p.client], ['Role', p.role], ['Year', p.year]].filter((f) => f[1])
    set('#p-facts', facts.map(([k, v, hl]) => `<div class="fact${hl ? ' hl' : ''}"><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join(''))
    $('#p-facts').hidden = !facts.length
    const cover = $('#p-cover'), cv = $('#p-cover-vid'), wi = $('#p-wrap-img'), vw = $('#p-video-wrap'), vd = $('#p-video')
    const img = p.preview || p.src, hasVid = !!p.video && p.showVid, vidTop = hasVid && p.vidFirst
    if (vidTop) {
      cover.hidden = true; cv.hidden = false; cv.src = p.video; cv.poster = img || ''; cv.controls = true; cv.play().catch(() => {}); cover.parentElement.hidden = false
      vd.hidden = true; wi.hidden = !img; if (img) { wi.src = img; wi.alt = p.title }
      vw.hidden = !img
    } else {
      cv.hidden = true; cv.removeAttribute('src')
      if (img) { cover.src = img; cover.alt = p.title; cover.hidden = false; if (!p.preview) cover.style.viewTransitionName = vt(p.slug) }
      cover.parentElement.hidden = !img
      wi.hidden = true; vd.hidden = !hasVid; vw.hidden = !hasVid
      if (hasVid) { vd.poster = p.src || ''; vd.src = p.video; if ('IntersectionObserver' in window) new IntersectionObserver((en) => en.forEach((x) => (x.isIntersecting ? vd.play().catch(() => {}) : vd.pause())), { threshold: 0.35 }).observe(vd) }
    }
    const ctas = ['Hire me', 'Work with me', 'Get in touch', "Let's work together", "Let's make things"]
    $('#p-cta').textContent = ctas[[...p.slug].reduce((n, c) => n + c.charCodeAt(0), 0) % ctas.length]
    const back = $('#p-back'); back.hidden = false
    if (!back.dataset.on) { back.dataset.on = 1; back.addEventListener('click', (e) => { if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back() } }) }
    const a = $('#p-link'); a.hidden = !isUrl(p.link); if (isUrl(p.link)) a.href = p.link
    const ps = paras(p.description)
    set('#p-desc', ps.length ? '<h2>About this project</h2>' + ps.map((t) => `<p class="lead">${esc(t)}</p>`).join('') : '')
    set('#p-tools', (p.tools || []).length ? '<h3 data-rv>Tools used</h3><div class="ptools">' + p.tools.map(ptool).join('') + '</div>' : '')
    const gal = (p.gallery || []).filter(Boolean)
    $('#p-gallery-wrap').hidden = !gal.length
    set('#p-gallery', gal.map((s) => `<img data-depth src="${esc(s)}" alt="${esc(p.title)} detail" loading="lazy">`).join(''))
    const cs = [['The problem', p.problem], ['The approach', p.approach]].filter((x) => x[1])
    $('#p-case').hidden = !cs.length
    set('#p-case', cs.map(([k, t], n) => `<article class="case-c" data-rv><small>${String(n + 1).padStart(2, '0')}</small><h3>${k}</h3>${paras(t).map((x) => `<p>${esc(x)}</p>`).join('')}</article>`).join(''))
    flow(p)
    const wf = (p.wireframes || []).filter(Boolean)
    $('#p-wire-wrap').hidden = !wf.length
    set('#p-wire', wf.map((s) => `<img class="wf" src="${esc(s)}" alt="${esc(p.title)} wireframe" loading="lazy">`).join(''))
    const mk = (p.mockups || []).filter(Boolean)
    $('#p-mock-wrap').hidden = !mk.length
    set('#p-mock', mk.map((s) => `<img data-rv data-par src="${esc(s)}" alt="${esc(p.title)} mockup" loading="lazy">`).join(''))
    const pr = p.process || []
    $('#p-process-wrap').hidden = !pr.length
    set('#p-process', pr.map((s) => `<li data-rv><h3>${esc(s.title)}</h3>${s.text ? `<p>${esc(s.text)}</p>` : ''}</li>`).join(''))
    $('#p-results-wrap').hidden = !p.results
    set('#p-results', paras(p.results).map((x) => `<p>${esc(x)}</p>`).join(''))
    $('#p-quote-wrap').hidden = !p.quote
    set('#p-quote', p.quote ? `<figure class="quote" data-rv><i class="fa-solid fa-quote-left" aria-hidden="true"></i><blockquote>${esc(p.quote)}</blockquote><figcaption><b>${esc(p.quoteName)}</b><span>${esc(p.quoteRole)}</span></figcaption></figure>` : '')
    applyOff()
    const n = d.projects[(i + 1) % d.projects.length], nx = $('#p-next')
    nx.hidden = d.projects.length < 2
    if (d.projects.length > 1) nx.innerHTML = `<a class="next" href="project?p=${encodeURIComponent(n.slug)}"><div><small>Next project</small><h3>${esc(n.title)}</h3><span class="go">View project <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span></div>${n.src ? `<img src="${esc(n.src)}" alt="" loading="lazy">` : '<span></span>'}</a>`
    const title = p.seoTitle || `${p.title} | ${d.brand}`
    document.title = title
    const desc = p.seoDesc || p.summary || `${p.title}, a ${p.category || 'design'} project by ${d.name}.`
    meta('meta[name=description]', 'name', 'description', desc)
    meta('meta[property="og:title"]', 'property', 'og:title', title)
    meta('meta[property="og:description"]', 'property', 'og:description', desc)
    meta('meta[property="og:type"]', 'property', 'og:type', 'article')
    meta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
    if (p.src) meta('meta[property="og:image"]', 'property', 'og:image', abs(p.src))
    canon(`project?p=${encodeURIComponent(p.slug)}`)
  }

  const REST = (path) => fetch(`${C.supabaseUrl.replace(/\/+$/, '')}/rest/v1/${path}`, { headers: { apikey: C.supabaseAnonKey } }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
  async function remote() {
    if (!C.supabaseUrl || !C.supabaseAnonKey) return null
    const [s, pr, cats] = await Promise.all([REST('site_settings?id=eq.1&select=data'), REST('projects?select=*&published=eq.true&order=sort_order.asc'), REST('categories?select=*&order=sort_order.asc').catch(() => [])])
    return { site: s[0]?.data, projects: pr, cats }
  }
  const stepsOf = (t = '') => String(t).split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [a, ...b] = l.split('|'); return { title: a.trim(), text: b.join('|').trim() } })
  const norm = (x) => ({ slug: x.slug, title: x.title, category: x.category || '', summary: x.summary || '', description: x.description || '', client: x.client || '', role: x.role || '', year: x.year || '', tools: x.tools || [], link: x.link || '', src: x.cover_url || '', gallery: x.gallery || [], video: x.video_url || '', clip: x.thumb_clip_url || '', showVid: x.show_video !== false, vidFirst: x.video_first === true, preview: x.preview_image || '', mockups: x.mockups || [], wireframes: x.wireframes || [], problem: x.problem || '', approach: x.approach || '', results: x.results || '', process: stepsOf(x.process), quote: x.quote || '', quoteName: x.quote_name || '', quoteRole: x.quote_role || '', subcategory: x.subcategory || '', featured: !!x.featured, thumbVideo: !!x.thumb_video, blocks: Array.isArray(x.blocks) ? x.blocks : [], seoTitle: x.seo_title || '', seoDesc: x.seo_description || '' })
  const TEXT = ['name', 'brand', 'role', 'roles', 'location', 'phone', 'heroTitle', 'heroText', 'email', 'about', 'aboutLong', 'heroSrc', 'servicesSrc', 'contactSrc', 'portraitSrc', 'contactTitle', 'contactText', 'contactName', 'contactEmail', 'contactMessage', 'contactButton', 'contactSuccess']
  const LISTS = ['process', 'testimonials', 'services', 'tools']
  const PV = window.SITE_PREVIEW
  const fill = (d) => {
    if (!PV || PV.enabled === false) return d
    const o = { ...d }
    if (!(o.testimonials || []).length) o.testimonials = PV.testimonials || []
    o.projects = (o.projects || []).map((p) => {
      const x = PV.projects && PV.projects[p.slug]; if (!x) return p
      const q = { ...p }
      Object.keys(x).forEach((k) => { const v = q[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) q[k] = x[k] })
      return q
    })
    return o
  }
  function merge(res) {
    const d = { ...D }, s = res.site || {}
    TEXT.forEach((k) => { if (typeof s[k] === 'string' && s[k].trim()) d[k] = s[k] })
    LISTS.forEach((k) => { if (Array.isArray(s[k])) d[k] = s[k] })
    if (res.projects.length) d.projects = res.projects.map(norm)
    d.cats = res.cats || []
    if (s.socials && typeof s.socials === 'object') d.socials = { ...D.socials, ...s.socials }
    if (s.seo && typeof s.seo === 'object') d.seo = s.seo
    return d
  }

  let kill = () => {}, heroDone = false, L = null, wfObs = []
  function splitName() {
    const nm = $('.who h1 [data-f=name]')
    if (!nm || nm.querySelector('.ch')) return
    const t = nm.textContent
    nm.setAttribute('aria-label', t)
    nm.innerHTML = [...t].map((c) => `<span class="ch" aria-hidden="true">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')
  }
  function intro(g) {
    splitName()
    const tl = g.timeline({ defaults: { ease: 'power3.out' }, delay: 0.25 })
    tl.from('.hero-card', { scale: 0.88, y: 50, opacity: 0, borderRadius: 80, duration: 1.5, ease: 'expo.out' }, 0)
      .from('.hero-card img, .hero-card video', { scale: 1.4, filter: 'blur(16px) brightness(.4)', duration: 2.2, ease: 'expo.out' }, 0)
      .from('.avatar', { scale: 0.4, opacity: 0, rotate: -10, duration: 1, ease: 'back.out(1.6)' }, 0.5)
      .from('.who h1 .ch, .who h1 .dot', { yPercent: 115, rotate: 5, duration: 1, stagger: 0.03 }, 0.6)
      .from('.loc', { opacity: 0, y: 8, duration: 0.6 }, 1.1)
      .from('.roles span, .tagline, .contacts a:not(.callbtn)', { y: 22, opacity: 0, duration: 0.8, stagger: 0.07 }, 0.95)
      .from('.callbtn', { x: -140, scale: 0.8, opacity: 0, filter: 'blur(10px)', duration: 1.3, ease: 'back.out(1.7)', clearProps: 'filter' }, 1.45)
      .from('.strip', { opacity: 0, y: 40, duration: 1, stagger: 0.15 }, 1.2)
      .from('.dock', { y: 110, opacity: 0, duration: 1, ease: 'back.out(1.4)' }, 1.3)
  }

  let deckApi = null
  ;(function () {
    const root = $('#deck'); if (!root) return
    const toggle = (card, on) => {
      if (!card || card.classList.contains('dk-you')) return
      if (on) root.querySelectorAll('.dk.open').forEach((c) => c !== card && toggle(c, false))
      card.classList.toggle('open', on); card.setAttribute('aria-expanded', on); card.querySelector('.dk-b').setAttribute('aria-hidden', !on)
      if (deckApi) deckApi.lift(card, on)
    }
    root.addEventListener('click', (e) => { const c = e.target.closest('.dk'); if (!c || c.classList.contains('dk-you')) return; toggle(c, e.target.closest('.dk-x') ? false : !c.classList.contains('open')) })
    root.addEventListener('keydown', (e) => { const c = e.target.closest('.dk'); if (!c) return; if (e.key === 'Enter' || e.key === ' ') { if (e.target.closest('.dk-x')) return; e.preventDefault(); toggle(c, !c.classList.contains('open')) } else if (e.key === 'Escape') toggle(c, false) })
    let hold = 0, hover = false, k = -1
    const touch = () => { hold = Date.now() + 9000 }
    root.addEventListener('click', touch); root.addEventListener('touchstart', touch, { passive: true }); root.addEventListener('keydown', touch)
    root.addEventListener('mouseenter', () => { hover = true }); root.addEventListener('mouseleave', () => { hover = false })
    if (!reduced) setInterval(() => {
      if (!deckApi || !deckApi.dealt() || hover || document.hidden || Date.now() < hold || root.contains(document.activeElement) && document.activeElement !== document.body) return
      const cs = [...root.querySelectorAll('.dk:not(.dk-you)')]; if (!cs.length) return
      const open = root.querySelector('.dk.open'); k = open ? cs.indexOf(open) + 1 : k + 1; if (k >= cs.length) { k = -1; if (open) toggle(open, false); return }
      toggle(cs[k], true)
    }, 4500)
    document.addEventListener('deck-close', () => root.querySelectorAll('.dk.open').forEach((c) => toggle(c, false)))
  })()

  function motion() {
    kill()
    const g = window.gsap
    if (!g || !window.ScrollTrigger || !window.Lenis || reduced) return
    g.registerPlugin(ScrollTrigger); g.config({ nullTargetWarn: false })
    if (!heroDone && $('[data-hero]')) { intro(g); heroDone = true }
    const lenis = new Lenis(), tick = (t) => lenis.raf(t * 1000)
    L = lenis
    lenis.on('scroll', ScrollTrigger.update); g.ticker.add(tick); g.ticker.lagSmoothing(0)
    const small = innerWidth < 700
    const ctx = g.context(() => {
      if ($('#home')) {
        g.fromTo('.hero-card img, .hero-card video', { yPercent: -4 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: true } })
        g.to('#home', { scale: 0.96, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.cover', start: 'top 95%', end: 'top 5%', scrub: true } })
        g.to('.hero-card', { opacity: 0.45, ease: 'none', scrollTrigger: { trigger: '.cover', start: 'top 95%', end: 'top 5%', scrub: true } })
      }

      const rv = g.utils.toArray('[data-rv]')
      if (rv.length) {
        g.set(rv, { opacity: 0, y: small ? 40 : 80, scale: 0.9, transformOrigin: '50% 100%' })
        g.set('.zc-img', { clipPath: 'inset(45% 0% 0% 45% round 26px 0 0 0)' })
        ScrollTrigger.batch(rv, {
          start: small ? 'top 94%' : 'top 90%', once: true,
          onEnter: (b) => {
            g.to(b, { opacity: 1, y: 0, scale: 1, duration: 1.3, ease: 'expo.out', stagger: 0.18, overwrite: true })
            g.to(b.map((e) => e.querySelector?.('.zc-img')).filter(Boolean), { clipPath: 'inset(0% 0% 0% 0% round 26px 0 0 0)', duration: 1.5, ease: 'expo.inOut', delay: 0.35, stagger: 0.18 })
          },
        })
      }

      const dk = g.utils.toArray('#deck .dk'), dsec = $('#testimonials')
      if (dk.length && dsec && !dsec.hidden && small) {
        const tip = $('#deck-tip'); if (tip) tip.textContent = 'Swipe, then tap a card to read'
        g.from(dk, { y: 50, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '#deck', start: 'top 88%', once: true } })
        deckApi = { dealt: () => { const r = dsec.getBoundingClientRect(); return r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45 }, lift(c, on) { if (on) c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) } }
      } else if (dk.length && dsec && !dsec.hidden) {
        const tip = $('#deck-tip'); if (tip) tip.textContent = 'Tap a card to read'
        const n = dk.length, step = small ? Math.min(6.5, 34 / n) : Math.min(12, 70 / n), R = small ? '200%' : '300%'
        dsec.classList.add('live'); dsec.style.height = (innerHeight * (small ? 2.2 : 2.5)) + 'px'
        const pose = (i, e) => { const c = (n - 1) / 2, fan = (i - c) * step, st = ((i % 3) - 1) * 2.2; return { rotation: st + (fan - st) * e, x: ((i % 2) * 2 - 1) * 3 * (1 - e), y: (1 - e) * (i % 3) * 2 } }
        const ease = (t) => 1 - Math.pow(1 - t, 3)
        let cur = 0
        const update = (p) => {
          cur = p
          const pp = Math.min(1, p / 0.78)
          dk.forEach((c, i) => { if (c.classList.contains('open')) return; const e = ease(Math.max(0, Math.min(1, (pp * (n + 3) - i) / 4))); g.set(c, { ...pose(i, e), transformOrigin: `50% ${R}` }) })
          g.set('#deck-tip', { opacity: Math.max(0, Math.min(1, (p - 0.55) * 5)) })
        }
        g.set(dk, { transformOrigin: `50% ${R}` })
        update(0)
        ScrollTrigger.create({ trigger: dsec, start: 'top top', end: 'bottom bottom', onUpdate: (s) => { if (Math.abs(s.progress - cur) > 0.004) document.dispatchEvent(new Event('deck-close')); update(s.progress) } })
        deckApi = { dealt: () => { const r = dsec.getBoundingClientRect(); return cur > 0.8 && r.top <= 0 && r.bottom >= innerHeight * 0.6 }, lift(c, on) { const i = dk.indexOf(c); if (on) g.to(c, { rotation: 0, x: 0, y: small ? -10 : -26, duration: 0.7, ease: 'expo.out', overwrite: 'auto' }); else g.to(c, { ...pose(i, ease(Math.max(0, Math.min(1, (Math.min(1, cur / 0.78) * (n + 3) - i) / 4)))), duration: 0.6, ease: 'expo.out', overwrite: 'auto' }) } }
        if (matchMedia('(hover: hover)').matches) {
          const cur2 = document.createElement('div'); cur2.className = 'flipcur'; cur2.setAttribute('aria-hidden', 'true'); cur2.textContent = 'FLIP'; document.body.appendChild(cur2)
          const mx = g.quickTo(cur2, 'x', { duration: 0.35, ease: 'power3.out' }), my = g.quickTo(cur2, 'y', { duration: 0.35, ease: 'power3.out' })
          const stage = $('#deck')
          stage.addEventListener('pointermove', (e) => { mx(e.clientX); my(e.clientY); const c = e.target.closest('.dk'); cur2.classList.toggle('on', !!c && !c.classList.contains('dk-you')); cur2.textContent = c && c.classList.contains('open') ? 'BACK' : 'FLIP' })
          stage.addEventListener('pointerleave', () => cur2.classList.remove('on'))
        }
      }

      if ($('.bands')) { g.fromTo('.band-a', { rotate: -5 }, { rotate: -3, ease: 'none', scrollTrigger: { trigger: '.bands', start: 'top bottom', end: 'bottom top', scrub: true } }); g.fromTo('.band-b', { rotate: 4 }, { rotate: 2, ease: 'none', scrollTrigger: { trigger: '.bands', start: 'top bottom', end: 'bottom top', scrub: true } }) }

      g.utils.toArray('#p-wire .wf').forEach((el, i) => {
        const dir = i % 2 ? 1 : -1, home = { x: 0, rotate: 0, scale: 1, opacity: 1 }
        g.set(el, { x: dir * (small ? 90 : 260), rotate: dir * 7, scale: 0.9, opacity: 0 })
        const io = new IntersectionObserver((es) => es.forEach((e) => {
          if (e.isIntersecting) { g.to(el, { ...home, duration: 1.2, ease: 'back.out(1.25)', overwrite: true }); io.disconnect() }
          else if (e.boundingClientRect.bottom < 0) { g.set(el, home); io.disconnect() }
        }), { rootMargin: '0px 0px -10% 0px' })
        io.observe(el); wfObs.push(io)
      })

      let rt = 0
      const later = () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 200) }
      $$('img').forEach((im) => { if (!im.complete) im.addEventListener('load', later, { once: true }) })
      addEventListener('load', later, { once: true })

      const rise = g.utils.toArray('.block > h2, .block > .lead, .trust, .contact h2, .form, .proj-top > *, .proj-text > *, .case > *, .about-top > div > *, .steps li:not([data-rv]), .mock > *, .gallery > *, .foot-top > *, .foot-bottom')
        .filter((el) => !el.hasAttribute('data-rv') && !el.hasAttribute('data-depth') && !el.hasAttribute('data-par') && !el.closest('[data-rv]') && !el.closest('#home') && !el.closest('#testimonials'))
      if (rise.length) {
        g.set(rise, { opacity: 0, y: small ? 28 : 46 })
        ScrollTrigger.batch(rise, { start: small ? 'top 96%' : 'top 92%', once: true, onEnter: (b) => g.to(b, { opacity: 1, y: 0, duration: 1.05, ease: 'power3.out', stagger: 0.09, overwrite: true }) })
      }

      if (!small) g.utils.toArray('[data-par]').forEach((el) => g.fromTo(el, { yPercent: 4 }, { yPercent: -4, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } }))

      if ($('#cards .glass')) g.from('#cards .glass', { rotateX: -28, y: 70, opacity: 0, transformPerspective: 900, transformOrigin: '50% 100%', stagger: 0.12, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '#cards', start: 'top 88%', once: true } })

      g.utils.toArray('[data-depth]').forEach((el) => g.fromTo(el, { rotateX: small ? 4 : 8, y: 40, opacity: 0.4, transformPerspective: 2000, transformOrigin: '50% 100%' }, { rotateX: 0, y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 50%', scrub: true } }))
    })
    kill = () => { wfObs.forEach((o) => o.disconnect()); wfObs = []; ctx.revert(); g.ticker.remove(tick); lenis.destroy(); L = null; deckApi = null; $$('.flipcur').forEach((x) => x.remove()); const ds = $('#testimonials'); if (ds) { ds.classList.remove('live'); ds.style.height = '' } }
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-top]')) return
    e.preventDefault()
    L ? L.scrollTo(0) : scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  })

  if (matchMedia('(hover:hover)').matches && !reduced) {
    document.addEventListener('pointermove', (e) => {
      const c = e.target.closest?.('.tilt'); if (!c) return
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5, t = c.firstElementChild
      t.style.setProperty('--ry', `${x * 10}deg`); t.style.setProperty('--rx', `${-y * 10}deg`)
    })
    document.addEventListener('pointerout', (e) => {
      const c = e.target.closest?.('.tilt')
      if (c && !c.contains(e.relatedTarget)) { c.firstElementChild.style.setProperty('--rx', '0deg'); c.firstElementChild.style.setProperty('--ry', '0deg') }
    })
  }

  const form = $('#form')
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const st = $('#status'), b = form.querySelector('button')
    if (!C.web3formsKey) { st.textContent = `The form is unavailable right now. Please email ${CUR.email}.`; return }
    b.disabled = true; st.textContent = 'Sending...'
    try {
      const body = { ...Object.fromEntries(new FormData(form)), access_key: C.web3formsKey, subject: 'New portfolio enquiry' }
      const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json()
      st.textContent = j.success ? (CUR.contactSuccess || 'Message sent. Expect a reply by email.') : 'Message not sent. Check the fields and try again.'
      if (j.success) form.reset()
    } catch { st.textContent = 'Message not sent. Check your connection and try again.' }
    b.disabled = false
  })

  const hasRemote = !!(C.supabaseUrl && C.supabaseAnonKey)
  const show = () => document.documentElement.classList.remove('wait')
  const pinHero = () => { const h = $('#home'); if (h) h.style.top = Math.min(0, innerHeight - h.offsetHeight) + 'px' }
  addEventListener('resize', pinHero); addEventListener('load', pinHero)
  const paint = (d) => { render(fill(d), true); pinHero(); motion(); show(); setTimeout(pinHero, 600) }
  if (!$('#p-main')) canon((pg => (['about', 'work', 'services', 'contact'].includes(pg) ? pg : ''))(location.pathname.split('/').pop().replace(/\.html$/, '')))
  if (!hasRemote) paint(D)
  else {
    const t = setTimeout(() => paint(D), 3000)
    remote().then((res) => { clearTimeout(t); paint(res ? merge(res) : D) }).catch(() => { clearTimeout(t); paint(D) })
  }
})()
