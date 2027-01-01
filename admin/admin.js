(() => {
  const C = window.SITE_CONFIG, D = window.SITE, LOGOS = window.LOGOS || {}, ICONS = window.ICONS || {}
  const $ = (s) => document.querySelector(s)
  const esc = (s = '') => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const app = $('#app')
  const slugify = (s = '') => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const isUrl = (u) => /^https?:\/\//.test(u || '')
  const imgSrc = (u) => (!u ? '' : /^(https?:)?\/\//.test(u) ? u : '../' + u.replace(/^\//, ''))
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
  const msg = (e) => {
    const m = e?.message || String(e)
    if (/row-level security|permission denied/i.test(m)) return 'Not allowed. Sign in with the admin email you set in supabase/setup.sql.'
    if (/relation .* does not exist|schema cache/i.test(m)) return 'The database tables are missing. Run supabase/setup.sql first.'
    return m
  }
  let tt
  const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => (t.className = ''), bad ? 6000 : 2600) }

  if (!C.supabaseUrl || !C.supabaseAnonKey || !window.supabase) {
    app.innerHTML = `<div class="ad-login"><div class="ad-card"><h1>Almost there</h1><p class="ad-mut">${!window.supabase ? 'The Supabase library did not load. Check your internet connection and reload.' : 'Add your Supabase Project URL and anon key to <b>js/content.js</b> (supabaseUrl and supabaseAnonKey), then reload this page. The steps are in README.md.'}</p></div></div>`
    return
  }
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey)

  const S = { user: null, view: 'overview', projects: [], site: {}, edit: null, lists: null, imgs: null, loading: false, me: null, noAccess: false, team: null, teamEdit: null, recover: false, lmode: 'in', inv: null, cats: [], catsErr: '', fin: null, finErr: '', finEdit: null, finBusy: false, rev: { y: new Date().getFullYear(), m: 'all', c: '', set: false } }
  const PERMS = [['projects', 'Projects', 'Add, edit and remove projects'], ['revenue', 'Revenue', 'See and edit revenue and invoices'], ['about', 'About', 'Edit the about page and contact details'], ['content', 'Content', 'Edit tools, services and testimonials']]
  const SET = [['team', 'Team', 'fa-user-group'], ['account', 'Account', 'fa-circle-user']]
  const can = (p) => !!S.me && (S.me.role === 'owner' || S.me.perms.includes(p))
  const avatar = (m, cls = '') => (m && m.avatar_url ? `<img class="av ${cls}" src="${esc(m.avatar_url)}" alt="">` : `<span class="av ${cls}">${esc(String((m && (m.name || m.email)) || '?').trim().charAt(0).toUpperCase())}</span>`)
  const PERM_OF = { invoice: 'revenue', categories: 'projects', services: 'content', testimonials: 'content', tools: 'content', process: 'content', contact: 'about', socials: 'about', seo: 'about' }
  const WEB = [['about', 'Home and about', 'fa-house'], ['services', 'Services', 'fa-briefcase'], ['testimonials', 'Testimonials', 'fa-comments'], ['tools', 'Tools and skills', 'fa-screwdriver-wrench'], ['process', 'How I work', 'fa-list-ol'], ['contact', 'Contact card', 'fa-envelope'], ['socials', 'Social links', 'fa-share-nodes'], ['seo', 'Search (SEO)', 'fa-magnifying-glass']]
  const inWeb = () => WEB.some(([v]) => v === S.view)
  const webAvail = () => WEB.filter(([v]) => can(permOf(v)))
  const permOf = (v) => PERM_OF[v] || v
  const NAV = [['overview', 'Overview', 'fa-gauge'], ['projects', 'Projects', 'fa-layer-group'], ['categories', 'Categories', 'fa-tags'], ['revenue', 'Revenue', 'fa-chart-line'], ['invoice', 'Invoices', 'fa-file-invoice'], ['web', 'Website', 'fa-globe'], ['testimonials', 'Testimonials', 'fa-comments']]
  const LISTS = {
    tools: { title: 'Tools and skills (the moving strip)', add: 'Add tool', blank: () => ({ name: '', logo: 'none' }), fields: [['name', 'Name', 'input'], ['logo', 'Logo', 'logo']], label: (x) => x.name },
    services: { title: 'Services', add: 'Add service', blank: () => ({ title: '', text: '' }), fields: [['title', 'Title', 'input'], ['text', 'Description', 'textarea']], label: (x) => x.title },
    process: { title: 'How I work (steps)', add: 'Add step', blank: () => ({ title: '', text: '' }), fields: [['title', 'Title', 'input'], ['text', 'Description', 'textarea']], label: (x) => x.title },
    testimonials: { title: 'Testimonials', add: 'Add testimonial', photo: true, blank: () => ({ photo: '', quote: '', name: '', role: '' }), fields: [['quote', 'Quote', 'textarea'], ['name', 'Name', 'input'], ['role', 'Role and company', 'input']], label: (x) => x.name || x.quote },
  }
  const autoLogo = (name = '') => { const k = name.toLowerCase().replace(/[^a-z]/g, ''); return LOGOS[k] || ICONS[k] ? k : '' }

  async function loadProjects() {
    const r = await sb.from('projects').select('*').order('sort_order', { ascending: true })
    if (r.error) throw r.error
    S.projects = r.data || []
  }
  async function loadCats() {
    const r = await sb.from('categories').select('*').order('sort_order', { ascending: true })
    if (r.error) { S.cats = []; S.catsErr = /does not exist|schema cache|relation/i.test(r.error.message) ? 'missing' : msg(r.error) } else { S.cats = r.data || []; S.catsErr = '' }
  }
  const tops = () => S.cats.filter((c) => !c.parent_id)
  const subsOf = (id) => S.cats.filter((c) => c.parent_id === id)
  const catLine = (p) => [p.category, p.subcategory].filter(Boolean).join(' / ')
  async function boot() {
    S.loading = true; S.fin = null; S.finBusy = false; paint()
    try {
      await loadMe()
      if (S.noAccess) { S.loading = false; paint(); return }
      await loadProjects()
      await loadCats()
      const s = await sb.from('site_settings').select('data').eq('id', 1).maybeSingle()
      if (s.error) throw s.error
      S.site = s.data?.data || {}
    } catch (e) { toast(msg(e), true) }
    S.loading = false; S.lists = null; S.imgs = null; paint()
  }
  async function saveSite(patch) {
    const data = { ...S.site, ...patch }
    const r = await sb.from('site_settings').upsert({ id: 1, data, updated_at: new Date().toISOString() })
    if (r.error) throw r.error
    S.site = data
  }
  async function toWebp(file, maxW = 1800) {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Use a PNG, JPG, WebP or GIF image.')
    if (file.size > 15 * 1024 * 1024) throw new Error('That image is over 15 MB. Choose a smaller one.')
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, maxW / bmp.width)
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
      const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86))
      return b && b.type === 'image/webp' ? b : file
    } catch { return file }
  }
  async function upload(file, folder, maxW) {
    const isVideo = /^video\//.test(file.type), isSvg = file.type === 'image/svg+xml', isGif = file.type === 'image/gif'
    if (isGif && file.size > 10 * 1024 * 1024) throw new Error('That GIF is over 10 MB. Use a shorter or smaller one, or upload it as an MP4 video.')
    if (isSvg && file.size > 2 * 1024 * 1024) throw new Error('That SVG is over 2 MB. Export a simpler one.')
    const blob = isVideo || isSvg || isGif ? file : await toWebp(file, maxW), ext = isSvg ? 'svg' : isGif ? 'gif' : isVideo ? (file.type === 'video/webm' ? 'webm' : 'mp4') : blob.type === 'image/webp' ? 'webp' : (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const r = await sb.storage.from('portfolio').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
    if (r.error) throw r.error
    return sb.storage.from('portfolio').getPublicUrl(path).data.publicUrl
  }

  const field = (label, inner, hint) => `<label class="af">${label}${inner}${hint ? `<small>${hint}</small>` : ''}</label>`
  const input = (name, val = '', extra = '') => `<input name="${name}" value="${esc(val)}" ${extra}>`
  const area = (name, val = '', rows = 4, extra = '') => `<textarea name="${name}" rows="${rows}" ${extra}>${esc(val)}</textarea>`
  const prev = (u) => (u ? `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""></div>` : '<span class="ad-none">No image yet</span>')
  const uploader = (label, id, target, multiple) => `<div class="ad-up"><b>${label}</b><div class="ad-prev" id="${id}"></div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> ${multiple ? 'Add images' : 'Choose image'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-up="${target}" ${multiple ? 'multiple' : ''}></label></div>`

  const vprev = (u, act = 'rm-vid') => (u ? `<div class="pv wide"><video src="${esc(imgSrc(u))}#t=0.1" muted controls playsinline preload="metadata"></video><button type="button" data-act="${act}" aria-label="Remove video"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` : '<span class="ad-none">No video yet</span>')
  const vuploader = (label, id, target) => `<div class="ad-up"><b>${label}</b><div class="ad-prev" id="${id}"></div><label class="ad-file"><i class="fa-solid fa-film" aria-hidden="true"></i> Choose video<input type="file" accept="video/mp4,video/webm" data-up="${target}"></label></div>`

  function loginBody() {
    const m = S.lmode, up = m === 'up', rs = m === 'reset'
    const title = rs ? 'Reset your password' : up ? 'Create your account' : 'Welcome back', sub = rs ? 'Enter your email and we will send you a link.' : up ? 'Use the email the site owner added you with.' : 'Sign in to manage your website.'
    const pw = (n, ph, ac) => `<label class="lg-f"><span>${n === 'password' ? 'Password' : 'Confirm password'}</span><div class="lg-inp"><i class="fa-solid fa-lock" aria-hidden="true"></i><input name="${n}" type="password" required autocomplete="${ac}" placeholder="${ph}"><button type="button" class="lg-eye" data-act="pw" aria-label="Show password"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></label>`
    return `<h1 class="lg-title">${title}</h1><p class="lg-sub">${sub}</p>
<form id="lf" novalidate>
<label class="lg-f"><span>Email</span><div class="lg-inp"><i class="fa-regular fa-envelope" aria-hidden="true"></i><input name="email" type="email" required autocomplete="username" inputmode="email" placeholder="you@example.com"></div></label>
${rs ? '' : pw('password', up ? 'At least 8 characters' : 'Enter your password', up ? 'new-password' : 'current-password')}${up ? pw('confirm', 'Repeat the password', 'new-password') : ''}
<button class="lg-btn" type="submit"><span>${rs ? 'Send reset link' : up ? 'Create account' : 'Sign in'}</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>
<p class="ad-err" id="lerr" role="alert"></p></form>
<div class="lg-links">${m === 'in' ? '<button type="button" data-act="lmode" data-m="reset">Forgot password?</button><button type="button" data-act="lmode" data-m="up">New team member? Create account</button>' : '<button type="button" data-act="lmode" data-m="in">Back to sign in</button>'}</div>`
  }
  function recovery() {
    return `<div class="lg"><main class="lg-main"><div class="lg-card"><h1 class="lg-title">Choose a new password</h1><p class="lg-sub">Use at least 8 characters.</p>
<form id="rf" novalidate>
<label class="lg-f"><span>New password</span><div class="lg-inp"><i class="fa-solid fa-lock" aria-hidden="true"></i><input name="nw" type="password" required autocomplete="new-password" placeholder="New password"></div></label>
<label class="lg-f"><span>Confirm password</span><div class="lg-inp"><i class="fa-solid fa-lock" aria-hidden="true"></i><input name="cf" type="password" required autocomplete="new-password" placeholder="Repeat the password"></div></label>
<button class="lg-btn" type="submit"><span>Save password</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button><p class="ad-err" id="lerr" role="alert"></p></form></div></main></div>`
  }
  function noAccess() {
    return `<div class="lg"><main class="lg-main"><div class="lg-card"><h1 class="lg-title">No access yet</h1><p class="lg-sub">${esc(S.user.email)} is signed in, but it has not been added as an admin. Ask the site owner to add it under Team, then sign in again.</p><button class="lg-btn" data-act="logout"><span>Sign out</span><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i></button></div></main></div>`
  }
  function login() {
    return `<div class="lg">
<aside class="lg-side"><img class="lg-bg" src="../images/hero.webp" alt=""><div class="lg-shade"></div>
<div class="lg-in"><a class="lg-brand" href="../">${esc(D.brand)}</a>
<div><h2 class="lg-h">Manage your portfolio, your way.</h2><p class="lg-p">Add projects, update your story and keep your site fresh in minutes.</p>
<ul class="lg-list"><li><i class="fa-solid fa-layer-group" aria-hidden="true"></i>Add and edit your projects</li><li><i class="fa-solid fa-user" aria-hidden="true"></i>Update your about page</li><li><i class="fa-solid fa-bolt" aria-hidden="true"></i>Changes go live instantly</li></ul></div>
<p class="lg-foot">&copy; ${new Date().getFullYear()} ${esc(D.brand)}</p></div></aside>
<main class="lg-main"><div class="lg-card">
<a class="lg-mbrand" href="../">${esc(D.brand)}</a>
${loginBody()}
<a class="lg-back" href="../"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back to website</a>
</div></main></div>`
  }
  const navBtns = (list, c) => list.map(([v, l, i]) => v === 'web' ? webGroup() : `<button${c ? ` class="${c}"` : ''} data-act="nav" data-v="${v}"${S.view === v ? ' aria-current="page"' : ''}><i class="fa-solid ${i}" aria-hidden="true"></i>${l}</button>`).join('')
  function webGroup() {
    const av = webAvail(), open = S.webOpen === undefined ? inWeb() && S.view !== 'testimonials' : S.webOpen
    return `<button class="grp${inWeb() && S.view !== 'testimonials' ? ' on' : ''}" data-act="web" aria-expanded="${open}" aria-controls="web-sub"><i class="fa-solid fa-globe" aria-hidden="true"></i>Website<i class="fa-solid fa-chevron-down car" aria-hidden="true"></i></button><div class="ad-subnav" id="web-sub"${open ? '' : ' hidden'}>${av.filter(([v]) => v !== 'testimonials').map(([v, l, i]) => `<button data-act="nav" data-v="${v}"${S.view === v ? ' aria-current="page"' : ''}><i class="fa-solid ${i}" aria-hidden="true"></i>${l}</button>`).join('')}</div>`
  }
  const webTabs = () => `<nav class="web-tabs" aria-label="Website sections">${webAvail().map(([v, l, i]) => `<button data-act="nav" data-v="${v}"${S.view === v ? ' aria-current="page"' : ''}><i class="fa-solid ${i}" aria-hidden="true"></i>${l}</button>`).join('')}</nav>`
  function shell(inner) {
    const cur = (NAV.concat(SET, WEB).find(([v]) => v === S.view) || NAV[0])[1]
    const mark = esc(String(D.brand || 'V').trim().charAt(0).toUpperCase())
    return `<div class="ad-app"><aside class="ad-side"><a class="ad-brand" href="../"><i>${mark}</i><span>${esc(D.brand)}<small>Admin</small></span></a>
<nav class="ad-nav" aria-label="Admin"><p class="ad-nav-h">Manage</p>${navBtns(NAV.filter(([v]) => v === 'overview' || (v === 'web' ? webAvail().length : can(permOf(v)))), '')}${S.me ? `<p class="ad-nav-h set">Settings</p>${navBtns(SET.filter(([v]) => v !== 'team' || S.me.role === 'owner'), 'set')}` : ''}</nav>
<div class="ad-side-foot"><a href="../" target="_blank" rel="noreferrer"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>View site</a><button data-act="logout"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>Sign out</button></div></aside>
<div class="ad-wrap"><header class="ad-top"><a class="ad-brand m" href="../"><i>${mark}</i></a><span class="ad-crumb">Dashboard / <b>${cur}</b></span><div class="ad-acts"><button class="ad-me-t" data-act="nav" data-v="account" aria-label="Your account">${avatar(S.me, 'sm')}</button><a class="ab" href="../" target="_blank" rel="noreferrer" aria-label="View site"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i><span>View site</span></a><button class="ab" data-act="logout" aria-label="Sign out"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i><span>Sign out</span></button></div></header>
<main class="ad-main">${inner}</main></div></div>`
  }
  function overview() {
    const pub = S.projects.filter((p) => p.published).length, recent = S.projects.slice(0, 5)
    const rows = recent.length
      ? `<ul class="ad-list">${recent.map((p) => `<li class="ad-item"><img class="ad-th" src="${esc(imgSrc(p.cover_url))}" alt=""><div class="ad-meta"><b>${esc(p.title)}</b><span>${esc(catLine(p))}</span>${p.published ? '<em class="badge ok">Live</em>' : '<em class="badge">Draft</em>'}</div><div class="ad-ctl"><button class="ab sm" data-act="edit" data-id="${esc(p.id)}"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit</button></div></li>`).join('')}</ul>`
      : `<div class="ad-empty"><p class="ad-mut">No projects yet.</p><button class="ab pri" data-act="new">Add your first project</button></div>`
    return `<div class="ad-bar"><div><h1 class="ad-h">Overview</h1></div><div class="ad-actions">${can('about') ? '<button class="ab" data-act="nav" data-v="about"><i class="fa-solid fa-user" aria-hidden="true"></i> Edit about</button>' : ''}${can('projects') ? '<button class="ab pri" data-act="new"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add project</button>' : ''}</div></div>
<div class="ad-stats"><div class="ad-stat r"><i class="fa-solid fa-layer-group" aria-hidden="true"></i><div><b>${S.projects.length}</b><span>Projects</span></div></div><div class="ad-stat g"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><div><b>${pub}</b><span>Live</span></div></div><div class="ad-stat y"><i class="fa-solid fa-file-pen" aria-hidden="true"></i><div><b>${S.projects.length - pub}</b><span>Drafts</span></div></div></div>
<div class="ad-bar" style="margin-top:2rem"><h2 class="ad-h2" style="margin:0">Recent projects</h2><button class="ab sm" data-act="nav" data-v="projects">View all</button></div>${rows}
`
  }
  function projects() {
    if (S.edit) return projectForm()
    const list = S.projects.length
      ? `<ul class="ad-list">${S.projects.map((p, i) => `<li class="ad-item" draggable="true" data-pi="${i}"><img class="ad-th" draggable="false" src="${esc(imgSrc(p.cover_url))}" alt=""><div class="ad-meta"><b>${esc(p.title)}</b><span>${esc(catLine(p))}</span>${p.published ? '<em class="badge ok">Live</em>' : '<em class="badge">Draft</em>'}</div><div class="ad-ctl"><button class="ab icon sm${p.featured ? ' on' : ''}" data-act="feat" data-id="${esc(p.id)}" aria-pressed="${!!p.featured}" aria-label="${p.featured ? 'Remove from the home page' : 'Feature on the home page'}" title="${p.featured ? 'Featured on the home page' : 'Feature on the home page'}"><i class="fa-${p.featured ? 'solid' : 'regular'} fa-star" aria-hidden="true"></i></button><button class="ab icon sm" data-act="top" data-i="${i}" aria-label="Move to the top" title="Move to the top"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-angles-up" aria-hidden="true"></i></button><button class="ab icon sm" data-act="up" data-i="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button><button class="ab icon sm" data-act="down" data-i="${i}" aria-label="Move down"${i === S.projects.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button><button class="ab sm" data-act="edit" data-id="${esc(p.id)}"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit</button><button class="ab dan icon sm" data-act="del" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.title)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></li>`).join('')}</ul>`
      : `<div class="ad-empty"><p class="ad-mut">No projects in the database yet. The website is currently showing the ${D.projects.length} starter projects from js/content.js.</p><button class="ab pri" data-act="import">Import the ${D.projects.length} current projects</button><button class="ab" data-act="new">Add a new project instead</button></div>`
    return `<div class="ad-bar"><h1 class="ad-h">Projects</h1><span class="ad-bar-act"><button class="ab" data-act="shuffle"><i class="fa-solid fa-shuffle" aria-hidden="true"></i> Shuffle</button><button class="ab pri" data-act="new"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add project</button></span></div>${S.projects.length > 1 ? '<p class="ad-sub ad-hint">Drag a project up or down to reorder it, or use the arrows. The first project shows first on the website.</p>' : ''}${list}`
  }
  const subOpts = (cat, cur) => {
    const c = tops().find((x) => x.name === cat), names = c ? subsOf(c.id).map((x) => x.name) : []
    return ['', ...names, ...(cur && !names.includes(cur) ? [cur] : [])].map((n) => `<option value="${esc(n)}"${n === cur ? ' selected' : ''}>${n ? esc(n) : 'No sub category'}</option>`).join('')
  }
  function catFields(e, legacy) {
    if (S.catsErr || !tops().length) return `<div class="ad-2">${field('Category', input('category', e.category, 'list="cats" maxlength="60"') + `<datalist id="cats">${legacy.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`, 'Create categories in the Categories page to pick them from a list here.')}${field('Sub category (optional)', input('subcategory', e.subcategory || '', 'maxlength="60"'))}</div>`
    const names = tops().map((c) => c.name), cur = e.category || '', opts = ['', ...names, ...(cur && !names.includes(cur) ? [cur] : [])]
    return `<div class="ad-2">${field('Category', `<select name="category" data-catsel>${opts.map((n) => `<option value="${esc(n)}"${n === cur ? ' selected' : ''}>${n ? esc(n) : 'No category'}</option>`).join('')}</select>`, 'Add or rename categories in the Categories page.')}${field('Sub category', `<select name="subcategory">${subOpts(cur, e.subcategory || '')}</select>`)}</div>`
  }
  const BLOCK_TYPES = [['text', 'Text'], ['split', 'Text with picture'], ['screens', 'Desktop and phone screens'], ['list', 'Bullet list'], ['cards', 'Cards (features, steps, goals)'], ['quad', 'Empathy map (4 boxes)'], ['table', 'Table (journey map, competitors)'], ['charts', 'Survey charts'], ['image', 'Single image'], ['images', 'Image gallery'], ['video', 'Video']]
  const cardItems = (names) => names.map((title) => ({ title, text: '', image: '' }))
  const QUAD = ['Says', 'Think', 'Does', 'Feels']
  const mkBlock = (type, title = '', o = {}) => {
    const b = { type, title, intro: '', text: '', images: [], video: '', items: [], side: 'right', cols: 0, style: 'plain', numbered: false, off: false, _open: true, ...o }
    if (type === 'quad' && !(o.items || []).length) b.items = cardItems(QUAD)
    if (type === 'cards' && !b.items.length) b.items = cardItems([''])
    return b
  }
  const BLOCK_PRESETS = [['Research scenario', 'text', 'Research scenario'], ['Desktop and phone screens', 'screens', 'Screens'], ['Empathy map', 'quad', 'Empathy map', { style: 'panel' }], ['User persona', 'split', 'User persona'], ['User journey map', 'table', 'User journey map'], ['User flow', 'image', 'User flow'], ['Competitor analysis', 'table', 'Competitor analysis'], ['Survey results', 'charts', 'Survey results'], ['Key features', 'cards', 'Key features', { cols: 4 }], ['Design thinking process', 'cards', 'Design thinking process', { style: 'panel', cols: 5, items: cardItems(['Discover', 'Define', 'Ideate', 'Prototype', 'Test']) }], ['Visual screens', 'images', 'Visual screens', { cols: 4 }], ['Accessibility', 'text', 'Accessibility'], ['Lessons learned', 'text', 'Lessons learned', { style: 'panel' }], ['Conclusion', 'text', 'Conclusion', { style: 'panel' }], ['Text section', 'text', ''], ['Text with picture', 'split', ''], ['Cards', 'cards', ''], ['Table', 'table', ''], ['Bullet list', 'list', ''], ['Single image', 'image', ''], ['Image gallery', 'images', ''], ['Video', 'video', '']]
  const TEMPLATE = [['text', 'Overview'], ['split', 'Problem statement'], ['split', 'Solutions', { side: 'left' }], ['cards', 'Target audience', { items: cardItems(['Audience one', 'Audience two']) }], ['cards', 'Design considerations', { items: cardItems(['Simplicity', 'Consistent UI']) }], ['cards', 'Key features', { cols: 4, items: cardItems(['Feature one', 'Feature two', 'Feature three', 'Feature four']) }], ['cards', 'Design thinking process', { style: 'panel', cols: 5, items: cardItems(['Discover', 'Define', 'Ideate', 'Prototype', 'Test']) }], ['table', 'Competitor analysis'], ['text', 'User research'], ['charts', 'Survey results'], ['cards', 'Problem findings', { cols: 2, items: cardItems(['Problem', 'Solution']) }], ['split', 'User persona'], ['quad', 'Empathy map', { style: 'panel' }], ['table', 'User journey map'], ['image', 'User flow'], ['images', 'Brand logo'], ['split', 'Minimum viable product', { side: 'left' }], ['images', 'Visual screens', { cols: 4 }], ['text', 'Accessibility'], ['text', 'Lessons learned', { style: 'panel' }], ['text', 'Conclusion', { style: 'panel' }]]
  const STD_INFO = { video: ['Preview video', 'Edit it in Media above.'], case: ['The problem and the approach', 'Edit them in Case study above.'], wireframes: ['Wireframes', 'Edit them in Media above.'], mockups: ['Mockups', 'Edit them in Media above.'], process: ['Process steps', 'Edit them in Case study above.'], results: ['Results and impact', 'Edit it in Case study above.'], quote: ['Client quote', 'Edit it in Case study above.'], gallery: ['Gallery', 'Edit it in Media above.'] }
  const STD_KEYS = ['video', 'case', 'wireframes', 'mockups', 'process', 'results', 'quote', 'gallery']
  const normBlock = (b) => (b.type === 'std' ? { type: 'std', key: b.key, off: !!b.off } : { ...mkBlock(b.type || 'text', b.title || '', { _open: false }), ...b, items: (b.items || []).map((x) => ({ title: x.title || '', text: x.text || '', image: x.image || '' })), images: [...(b.images || [])], _open: false })
  function layoutOf(raw) {
    const bl = (Array.isArray(raw) ? raw : []).filter(Boolean).map(normBlock)
    if (!bl.some((b) => b.type === 'std')) return [{ type: 'std', key: 'video', off: false }, { type: 'std', key: 'case', off: false }, ...bl, ...STD_KEYS.slice(2).map((key) => ({ type: 'std', key, off: false }))]
    STD_KEYS.forEach((key) => { if (!bl.some((b) => b.type === 'std' && b.key === key)) bl.push({ type: 'std', key, off: false }) })
    return bl
  }
  const blkSel = (i, k, opts, v) => `<select data-bf="${i}" data-k="${k}">${opts.map(([a, l]) => `<option value="${a}"${String(v) === String(a) ? ' selected' : ''}>${l}</option>`).join('')}</select>`
  function itemsHtml(b, i, fixed) {
    return `<div class="blk-items">${b.items.map((x, k) => `<div class="blk-item">${field(fixed ? 'Box ' + (k + 1) + ' heading' : 'Card ' + (k + 1) + ' title', `<input data-b="${i}" data-it="${k}" data-k="title" value="${esc(x.title)}" maxlength="80">`)}${field('Text', `<textarea data-b="${i}" data-it="${k}" data-k="text" rows="3">${esc(x.text)}</textarea>`, 'One point per line.')}${fixed ? '' : `<div class="ad-up"><b>Small picture or icon (optional)</b><div class="ad-prev">${x.image ? `<div class="pv ic"><img src="${esc(imgSrc(x.image))}" alt=""><button type="button" data-act="blk-item-img-rm" data-bi="${i}" data-ii="${k}" aria-label="Remove picture"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` : '<span class="ad-none">None</span>'}</div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Choose picture<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" data-up="bitem" data-bi="${i}" data-ii="${k}"></label></div><button type="button" class="ab sm dan" data-act="blk-item-del" data-bi="${i}" data-ii="${k}"><i class="fa-solid fa-trash" aria-hidden="true"></i> Remove this card</button>`}</div>`).join('')}${fixed ? '' : `<button type="button" class="ab sm" data-act="blk-item-add" data-bi="${i}"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add a card</button>`}</div>`
  }
  function blockHtml(b, i, n) {
    const ctl = `<span class="blk-btns"><button type="button" class="ab icon sm" data-act="blk-up" data-bi="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button><button type="button" class="ab icon sm" data-act="blk-down" data-bi="${i}" aria-label="Move down"${i === n - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button><button type="button" class="ab icon sm" data-act="blk-off" data-bi="${i}" aria-label="${b.off ? 'Show on the page' : 'Hide from the page'}" title="${b.off ? 'Hidden. Tap to show' : 'Showing. Tap to hide'}"><i class="fa-solid ${b.off ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i></button>${b.type === 'std' ? '' : `<button type="button" class="ab icon sm dan" data-act="blk-del" data-bi="${i}" aria-label="Delete section"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>`}</span>`
    if (b.type === 'std') { const [l, w] = STD_INFO[b.key] || [b.key, '']; return `<div class="ad-rep blk-ed std${b.off ? ' off' : ''}"><div class="blk-sum"><span class="blk-name">${l}<small>Built in${b.off ? ', hidden' : ''}. ${w}</small></span>${ctl}</div></div>` }
    const t = b.type, ims = (b.images || []).filter(Boolean), tl = (BLOCK_TYPES.find((x) => x[0] === t) || [0, t])[1]
    const TXT = { text: ['Text', 'Leave a blank line between paragraphs.'], list: ['Items', 'One item per line.'], split: ['Text', 'Leave a blank line between paragraphs.'], screens: ['Text', 'Leave a blank line between paragraphs.'], image: ['Caption (optional)', ''], images: ['Text above the pictures (optional)', ''], video: ['Caption (optional)', ''], table: ['Table rows', 'The first line is the column headings. Put | between columns, one row per line. Example:\nStage | Doing | Feeling\nBefore | Walks to the stop | Worried'], charts: ['Chart data', 'One chart per group, with a blank line between groups. First line is the question, then one answer per line with its percent after a |. Example:\nHow often do you travel?\nEvery day | 60\nOnce a week | 25\nRarely | 15'] }[t]
    const single = t === 'image' || t === 'split' || t === 'quad'
    const pic = (label) => `<div class="ad-up"><b>${label}</b><div class="ad-prev">${ims.length ? ims.map((u, k) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="blk-img-rm" data-bi="${i}" data-i="${k}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No image yet</span>'}</div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> ${single ? 'Choose image' : 'Add images'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-up="bimg" data-bi="${i}"${single ? '' : ' multiple'}></label></div>`
    const vid = `<div class="ad-up"><b>Video</b><div class="ad-prev">${b.video ? `<div class="pv wide"><video src="${esc(imgSrc(b.video))}#t=0.1" muted controls playsinline preload="metadata"></video><button type="button" data-act="blk-vid-rm" data-bi="${i}" aria-label="Remove video"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` : '<span class="ad-none">No video yet</span>'}</div><label class="ad-file"><i class="fa-solid fa-film" aria-hidden="true"></i> Choose video<input type="file" accept="video/mp4,video/webm" data-up="bvid" data-bi="${i}"></label></div>`
    const colsSel = field('Cards or pictures per row', blkSel(i, 'cols', [[0, 'Automatic'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], b.cols))
    let extra = ''
    if (t === 'split') extra = pic('Picture') + field('Picture position', blkSel(i, 'side', [['right', 'Right of the text'], ['left', 'Left of the text']], b.side))
    else if (t === 'screens') {
      const slot = (k, label) => { const u = (b.images || [])[k]; return `<div class="ad-up"><b>${label}</b><div class="ad-prev">${u ? `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="blk-scr-rm" data-bi="${i}" data-slot="${k}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` : '<span class="ad-none">No image yet</span>'}</div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Choose image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-up="bscreen" data-bi="${i}" data-slot="${k}"></label></div>` }
      extra = slot(0, 'Desktop screen (wide, for example 1920 x 1080)') + slot(1, 'Phone screen (tall, for example 1080 x 2340)') + field('Screens position', blkSel(i, 'side', [['right', 'Right of the text'], ['left', 'Left of the text']], b.side))
    }
    else if (t === 'image') extra = pic('Image')
    else if (t === 'images') extra = pic('Images') + colsSel
    else if (t === 'video') extra = vid
    else if (t === 'cards') extra = itemsHtml(b, i, false) + colsSel
    else if (t === 'quad') extra = itemsHtml(b, i, true) + pic('Photo in the middle (optional)')
    const intro = ['cards', 'quad', 'table', 'charts'].includes(t) ? field('Intro (optional)', `<textarea data-b="${i}" data-k="intro" rows="2">${esc(b.intro || '')}</textarea>`) : ''
    const main = t === 'cards' || t === 'quad' ? '' : field(TXT[0], `<textarea data-b="${i}" data-k="text" rows="${t === 'table' || t === 'charts' ? 7 : t === 'text' || t === 'list' || t === 'split' ? 5 : 2}">${esc(b.text || '')}</textarea>`, TXT[1].replace(/\n/g, '<br>'))
    return `<details class="ad-rep blk-ed blk-d${b.off ? ' off' : ''}" data-bd="${i}"${b._open ? ' open' : ''}><summary><span class="blk-name">${esc(b.title || 'Untitled section')}<small>${tl}${b.off ? ', hidden' : ''}</small></span>${ctl}</summary><div class="blk-body">
${field('Heading', `<input data-b="${i}" data-k="title" value="${esc(b.title || '')}" maxlength="80">`)}${intro}${main}${extra}
<div class="ad-2">${field('Look', blkSel(i, 'style', [['plain', 'Plain'], ['panel', 'Boxed panel']], b.style))}<label class="ad-sw blk-numsw"><input type="checkbox" data-bf="${i}" data-k="numbered"${b.numbered ? ' checked' : ''}> Show a section number (01, 02...)</label></div></div></details>`
  }
  function syncEdit() {
    const f = $('#pf'); if (!f || !S.edit) return
    const e = S.edit, el = f.elements
    ;['title', 'slug', 'category', 'subcategory', 'summary', 'description', 'client', 'role', 'year', 'link', 'problem', 'approach', 'process', 'results', 'quote', 'quote_name', 'quote_role', 'seo_title', 'seo_description'].forEach((k) => { if (el[k]) e[k] = el[k].value })
    if (el.tools) e.tools = el.tools.value.split(',').map((x) => x.trim()).filter(Boolean)
    ;['published', 'featured', 'thumb_video', 'show_video', 'video_first'].forEach((k) => { if (el[k]) e[k] = el[k].checked })
    e.fresh = false
  }
  const repaintKeep = () => { const y = scrollY; paint(); scrollTo(0, y) }
  function projectForm() {
    const e = S.edit, cats = [...new Set(['Product Design / UI/UX', 'Graphic Design', 'Brand Identity', 'Motion Design', 'Web Design', '3D Design', ...S.projects.map((p) => p.category).filter(Boolean)])]
    return `<div class="ad-bar"><h1 class="ad-h">${e.id ? 'Edit project' : 'New project'}</h1><button class="ab" data-act="cancel">Back to projects</button></div>
<form id="pf" class="ad-form" novalidate>
<section class="ad-sec"><h3>Basic details</h3>${field('Title', input('title', e.title, 'required maxlength="80"'))}
${field('Page address', input('slug', e.slug, 'maxlength="60" autocapitalize="off"'), 'Used in the link: yoursite.com/project?p=this-part. Changing it later breaks old links.')}
${catFields(e, cats)}
${field('Short summary', area('summary', e.summary, 2, 'maxlength="220"'))}
${field('Full description', area('description', e.description, 9), 'Leave a blank line between paragraphs.')}
<div class="ad-3">${field('Client', input('client', e.client, 'maxlength="60"'))}${field('Your role', input('role', e.role, 'maxlength="60"'))}${field('Year', input('year', e.year, 'maxlength="9"'))}</div>
${field('Tools used', input('tools', (e.tools || []).join(', ')), 'Separate with commas.')}
</section>
<section class="ad-sec"><h3>Case study</h3>${field('The problem', area('problem', e.problem, 4))}
${field('The approach', area('approach', e.approach, 4))}
${field('Process steps (optional)', area('process', e.process, 5, 'placeholder="Research | Interviewed 8 riders&#10;Wireframes | Mapped the booking flow"'), 'One step per line. Write the step name, then a bar |, then a short description.')}
${field('Results and impact (optional)', area('results', e.results, 3))}
${field('Client quote (optional)', area('quote', e.quote, 2, 'maxlength="300"'))}
<div class="ad-2">${field('Quote by', input('quote_name', e.quote_name, 'maxlength="60"'))}${field('Their role', input('quote_role', e.quote_role, 'maxlength="60"'))}</div>
${field('Case study link (optional)', input('link', e.link, 'type="url" placeholder="https://"'))}
</section>
<section class="ad-sec"><h3>Page layout and extra sections</h3><p class="ad-sub">This is the order of the project page, top to bottom. Use the arrows to move any section up or down, the eye to hide it, and Add section for anything new, such as research, empathy map, personas, journey map or survey charts. Sections with nothing filled in stay hidden on the website.</p>
<div class="blk-add"><select id="blk-pre" aria-label="Section to add">${BLOCK_PRESETS.map(([l], i) => `<option value="${i}">${esc(l)}</option>`).join('')}</select><button type="button" class="ab" data-act="blk-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add section</button><button type="button" class="ab" data-act="blk-tpl"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Add the full case study layout</button></div>
${(e.blocks || []).map((b, i, a) => blockHtml(b, i, a.length)).join('')}
</section>
<section class="ad-sec"><h3>Media</h3>${uploader('Cover image (thumbnail)', 'prev-cover', 'cover')}<p class="ad-mut" style="margin:-.5rem 0 1.1rem">Landscape, 1616 x 1264. Used on the home strip and the project cards.</p>
${uploader('Project page image (optional)', 'prev-pimg', 'pimg')}<p class="ad-mut" style="margin:-.5rem 0 1.1rem">Shown first when someone opens the project page: the design of the project. It can be different from the thumbnail. The video comes after it. Landscape, 1920 x 1080.</p>
${vuploader('Project page video (optional)', 'prev-vid', 'video')}<p class="ad-mut" style="margin:-.5rem 0 1.1rem">MP4 or WebM, under 40 MB, 1920 x 1080. This is the video people see after they open the project.</p>
<label class="ad-sw" style="margin-bottom:.6rem"><input type="checkbox" name="show_video"${e.show_video !== false ? ' checked' : ''}> Show the video on the project page. Untick to hide it without deleting it.</label>
<label class="ad-sw" style="margin-bottom:1.25rem"><input type="checkbox" name="video_first"${e.video_first ? ' checked' : ''}> Show the video first. Untick to show the project page image first and the video after it.</label>
${vuploader('Thumbnail motion clip (optional)', 'prev-clip', 'clip')}<p class="ad-mut" style="margin:-.5rem 0 1.1rem">MP4 or WebM, 1616 x 1264, about 5 seconds, no sound. Plays on its own on the home strip and the project cards only.</p>
<label class="ad-sw" style="margin-bottom:1.25rem"><input type="checkbox" name="thumb_video"${e.thumb_video ? ' checked' : ''}> Use the motion clip as the thumbnail. Untick to show the cover image instead. The cover image is still needed as a backup.</label>
${uploader('Wireframes (optional)', 'prev-wire', 'wireframes', true)}
${uploader('Mockups (optional)', 'prev-mock', 'mockups', true)}
${uploader('Gallery images (optional)', 'prev-gal', 'gallery', true)}
</section>
<section class="ad-sec"><h3>Home page and search</h3><label class="ad-sw" style="margin-bottom:1.25rem"><input type="checkbox" name="featured"${e.featured ? ' checked' : ''}> Feature this project on the home page</label>
${field('Search engine title (optional)', input('seo_title', e.seo_title || '', 'maxlength="70"'), 'Leave empty to use the project title. About 60 characters works best.')}
${field('Search engine description (optional)', area('seo_description', e.seo_description || '', 2, 'maxlength="160"'), 'Leave empty to use the short summary. About 155 characters works best.')}
</section>
<div class="ad-foot"><label class="ad-sw"><input type="checkbox" name="published"${e.published ? ' checked' : ''}> Published (untick for a draft)</label><div class="btns"><button class="ab" type="button" data-act="cancel">Cancel</button><button class="ab pri" type="submit">Save project</button></div></div></form>`
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const MFULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
  const fmt = (n, c, compact) => {
    try { return new Intl.NumberFormat(c === 'NGN' ? 'en-NG' : 'en', { style: 'currency', currency: c, maximumFractionDigits: compact && Math.abs(n) >= 1000 ? 1 : 0, notation: compact ? 'compact' : 'standard' }).format(n) } catch { return c + ' ' + Math.round(n).toLocaleString() }
  }
  const dlabel = (d) => { const [y, m, day] = d.split('-'); return `${+day} ${MONTHS[+m - 1]} ${y}` }
  async function loadFin() {
    S.finBusy = true
    const r = await sb.from('finance').select('*').order('date', { ascending: false })
    S.finBusy = false
    if (r.error) { S.finErr = /does not exist|schema cache|relation/i.test(r.error.message) ? 'missing' : msg(r.error); S.fin = [] } else { S.finErr = ''; S.fin = (r.data || []).map((x) => ({ ...x, amount: +x.amount, tools: x.tools || [] })) }
    if (!S.rev.set && S.fin.length) { const yrs = S.fin.map((x) => +x.date.slice(0, 4)); if (!yrs.includes(S.rev.y)) S.rev.y = Math.max(...yrs); S.rev.set = true }
    paint()
  }
  const INVKEY = 'vk_invoice'
  const invLoad = () => { try { return JSON.parse(localStorage.getItem(INVKEY) || 'null') } catch { return null } }
  const invSave = (used) => { try { const k = invLoad() || {}; localStorage.setItem(INVKEY, JSON.stringify({ ...k, from: S.inv.from, pay: S.inv.pay, notes: S.inv.notes, cur: S.inv.cur, tax: S.inv.tax, ...(used ? { seq: used } : {}) })) } catch {} }
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
  const money = (n, c) => { try { return new Intl.NumberFormat(c === 'NGN' ? 'en-NG' : 'en', { style: 'currency', currency: c, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) } catch { return `${c} ${(+n).toFixed(2)}` } }
  function newInv() {
    const k = invLoad() || {}, seq = (k.seq || 0) + 1
    return { no: `INV-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`, date: today(), due: addDays(today(), 14), cur: k.cur || 'NGN', status: 'unpaid', from: k.from || { name: S.site?.name || D.name || '', email: S.site?.email || D.email || '', phone: S.site?.phone || D.phone || '', address: S.site?.location || D.location || '' }, to: { name: '', email: '', address: '' }, items: [{ d: '', q: 1, r: 0 }], disc: 0, tax: k.tax || 0, pay: k.pay || '', notes: k.notes ?? 'Thank you for your business.' }
  }
  const invCalc = (v) => { const sub = v.items.reduce((s, x) => s + (+x.q || 0) * (+x.r || 0), 0), disc = Math.min(sub, +v.disc || 0), tax = (sub - disc) * ((+v.tax || 0) / 100); return { sub, disc, tax, total: sub - disc + tax } }
  const lines = (s) => esc(s || '').replace(/\n/g, '<br>')
  function invoiceHTML(v) {
    const t = invCalc(v), m = (n) => money(n, v.cur), f = v.from, to = v.to
    const sp = (x) => (x ? `<span>${lines(x)}</span>` : '')
    const rows = v.items.filter((x) => x.d || +x.r).map((x) => `<tr><td>${lines(x.d)}</td><td>${+x.q || 0}</td><td>${m(+x.r || 0)}</td><td>${m((+x.q || 0) * (+x.r || 0))}</td></tr>`).join('') || '<tr><td class="iv-ph" colspan="4">Add a line item to see it here</td></tr>'
    return `<div class="iv"><header class="iv-top"><div><h2>Invoice</h2><p class="iv-no">${esc(v.no)}</p></div><div class="iv-from"><b>${esc(f.name) || 'Your name'}</b>${sp(f.address)}${sp(f.email)}${sp(f.phone)}</div></header>
<div class="iv-meta"><div class="iv-to"><small>Billed to</small><b${to.name ? '' : ' class="iv-ph"'}>${esc(to.name) || 'Client name'}</b>${sp(to.address)}${sp(to.email)}</div><div><small>Issued</small><b>${dlabel(v.date)}</b></div><div><small>Due</small><b>${dlabel(v.due)}</b></div></div>
<div class="iv-due"><span>Amount due</span><b>${m(v.status === 'paid' ? 0 : t.total)}</b></div>
<table class="iv-t"><thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
<div class="iv-sum"><div><span>Subtotal</span><b>${m(t.sub)}</b></div>${t.disc ? `<div><span>Discount</span><b>-${m(t.disc)}</b></div>` : ''}${+v.tax ? `<div><span>Tax (${+v.tax}%)</span><b>${m(t.tax)}</b></div>` : ''}<div class="iv-tot"><span>Total</span><b>${m(t.total)}</b></div></div>
<footer class="iv-foot">${v.pay ? `<div><small>Payment details</small><p>${lines(v.pay)}</p></div>` : ''}${v.notes ? `<div><small>Notes</small><p>${lines(v.notes)}</p></div>` : ''}</footer>${v.status === 'paid' ? '<div class="iv-stamp">Paid</div>' : ''}</div>`
  }
  function fitInv() {
    const w = $('#iv-fit'), d = w && w.firstElementChild
    if (!d) return
    const s = Math.min(1, w.clientWidth / 794)
    d.style.transform = `scale(${s})`; w.style.height = `${d.offsetHeight * s}px`
  }
  function invoice() {
    const v = S.inv, ip = (p, val, extra = '') => `<input data-inv="${p}" value="${esc(val ?? '')}" ${extra}>`
    const row = (x, i) => `<div class="iv-row"><div class="af"><span>Description</span><textarea data-inv="items.${i}.d" rows="2" placeholder="What you did">${esc(x.d)}</textarea></div><div class="iv-nums"><div class="af"><span>Qty</span>${ip(`items.${i}.q`, x.q, 'type="number" min="0" step="any" inputmode="decimal"')}</div><div class="af"><span>Rate</span>${ip(`items.${i}.r`, x.r, 'type="number" min="0" step="any" inputmode="decimal"')}</div><button type="button" class="ab" data-act="inv-rm" data-i="${i}" aria-label="Remove line"${v.items.length < 2 ? ' disabled' : ''}><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></div>`
    const fills = (S.fin || []).slice(0, 40)
    return `<div class="ad-bar"><div><h1 class="ad-h">Invoices</h1><p class="ad-mut">Fill in the details, then download a ready to send PDF.</p></div><div class="rv-acts"><button class="ab" data-act="inv-new"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> <span>New invoice</span></button><button class="ab pri" data-act="inv-pdf"><i class="fa-solid fa-download" aria-hidden="true"></i> <span>Download PDF</span></button></div></div>
<div class="iv-grid"><div class="iv-form">
${fills.length ? `<section class="ad-sec"><h3>Start from a revenue entry</h3><p class="ad-sub">Optional. Fills the client and the amount for you.</p><div class="af"><select data-inv-fill><option value="">Choose an entry</option>${fills.map((x) => `<option value="${x.id}">${esc(x.title)}${x.client ? ', ' + esc(x.client) : ''}, ${esc(fmt(x.amount, x.currency))}</option>`).join('')}</select></div></section>` : ''}
<section class="ad-sec"><h3>Invoice</h3><div class="ad-2"><label class="af"><span>Invoice number</span>${ip('no', v.no)}</label><label class="af"><span>Currency</span><select data-inv="cur">${[['NGN', 'Naira (NGN)'], ['USD', 'US dollar (USD)'], ['GBP', 'Pound (GBP)'], ['EUR', 'Euro (EUR)']].map(([c, l]) => `<option value="${c}"${v.cur === c ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
<div class="ad-3"><label class="af"><span>Issue date</span>${ip('date', v.date, 'type="date"')}</label><label class="af"><span>Due date</span>${ip('due', v.due, 'type="date"')}</label><label class="af"><span>Status</span><select data-inv="status"><option value="unpaid"${v.status === 'unpaid' ? ' selected' : ''}>Unpaid</option><option value="paid"${v.status === 'paid' ? ' selected' : ''}>Paid</option></select></label></div></section>
<section class="ad-sec"><h3>Billed to</h3><label class="af"><span>Client name</span>${ip('to.name', v.to.name, 'autocomplete="off"')}</label><div class="ad-2"><label class="af"><span>Email</span>${ip('to.email', v.to.email, 'type="email" autocomplete="off"')}</label><label class="af"><span>Address</span>${ip('to.address', v.to.address, 'autocomplete="off"')}</label></div></section>
<section class="ad-sec"><h3>Items</h3>${v.items.map(row).join('')}<button type="button" class="ab" data-act="inv-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add line</button>
<div class="ad-2 iv-adj"><label class="af"><span>Discount (amount)</span>${ip('disc', v.disc, 'type="number" min="0" step="any" inputmode="decimal"')}</label><label class="af"><span>Tax (%)</span>${ip('tax', v.tax, 'type="number" min="0" max="100" step="any" inputmode="decimal"')}</label></div></section>
<section class="ad-sec"><h3>Payment and notes</h3><label class="af"><span>Payment details</span><textarea data-inv="pay" rows="3" placeholder="Bank name, account name, account number">${esc(v.pay)}</textarea></label><label class="af"><span>Notes</span><textarea data-inv="notes" rows="2">${esc(v.notes)}</textarea></label></section>
<details class="ad-sec iv-from-d"><summary>Your details on the invoice</summary><div class="ad-2"><label class="af"><span>Name or business</span>${ip('from.name', v.from.name)}</label><label class="af"><span>Email</span>${ip('from.email', v.from.email, 'type="email"')}</label></div><div class="ad-2"><label class="af"><span>Phone</span>${ip('from.phone', v.from.phone)}</label><label class="af"><span>Address</span>${ip('from.address', v.from.address)}</label></div></details>
</div><div class="iv-side"><div class="iv-fit" id="iv-fit">${invoiceHTML(v)}</div></div></div>`
  }
  function revenue() {
    if (S.finEdit) return finForm()
    const head = (extra = '') => `<div class="ad-bar"><div><h1 class="ad-h">Sales and revenue</h1><p class="ad-mut">Track what you earn across projects, clients and months.</p></div>${extra}</div>`
    const add = '<button class="ab pri" data-act="fin-new"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add entry</button>'
    if (S.fin === null) return head() + '<p class="ad-mut">Loading...</p>'
    if (S.finErr === 'missing') return head() + '<div class="ad-empty"><i class="fa-solid fa-database rv-big" aria-hidden="true"></i><h2 class="ad-h2" style="margin:0">One quick setup step</h2><p class="ad-mut">The revenue table is not in your database yet. In Supabase open SQL Editor, paste everything from <b>supabase/finance.sql</b>, click Run, then check again.</p><button class="ab pri" data-act="fin-reload">I have run it, check again</button></div>'
    if (S.finErr) return head() + `<div class="ad-empty"><p class="ad-mut">${esc(S.finErr)}</p><button class="ab" data-act="fin-reload">Try again</button></div>`
    if (!S.fin.length) return head(add) + '<div class="ad-empty"><i class="fa-solid fa-chart-line rv-big" aria-hidden="true"></i><h2 class="ad-h2" style="margin:0">Track what you earn</h2><p class="ad-mut">Add the work you have done with the amount, the client and the tools you used. This page turns it into yearly and monthly revenue, top clients and more.</p><button class="ab pri" data-act="fin-new">Add your first entry</button></div>'
    const xl = '<button class="ab" data-act="rev-xlsx"><i class="fa-solid fa-file-excel" aria-hidden="true"></i> Download Excel</button>'
    const R = S.rev, curs = [...new Set(S.fin.map((x) => x.currency))]
    if (!curs.includes(R.c)) R.c = curs.map((c) => [c, S.fin.filter((x) => x.currency === c).length]).sort((a, b) => b[1] - a[1])[0][0]
    const c = R.c, rows = S.fin.filter((x) => x.currency === c)
    const years = [...new Set(rows.map((x) => +x.date.slice(0, 4)).concat(R.y))].sort((a, b) => b - a)
    const inYear = rows.filter((x) => +x.date.slice(0, 4) === R.y)
    const mOf = (x) => +x.date.slice(5, 7) - 1
    const per = (R.m === 'all' ? inYear : inYear.filter((x) => mOf(x) === R.m)).slice().sort((a, b) => (a.date < b.date ? 1 : -1))
    const sum = (l, f) => l.filter(f || (() => true)).reduce((s, x) => s + x.amount, 0)
    const total = sum(per), paid = sum(per, (x) => x.status === 'paid'), pend = total - paid, n = per.length
    let prev = 0, prevLabel = ''
    if (R.m === 'all') { prev = sum(rows.filter((x) => +x.date.slice(0, 4) === R.y - 1)); prevLabel = String(R.y - 1) } else { const pm = R.m === 0 ? 11 : R.m - 1, py = R.m === 0 ? R.y - 1 : R.y; prev = sum(rows.filter((x) => +x.date.slice(0, 4) === py && mOf(x) === pm)); prevLabel = MFULL[pm] }
    const delta = prev > 0 ? Math.round(((total - prev) / prev) * 100) : null
    const monthly = MONTHS.map((_, i) => { const l = inYear.filter((x) => mOf(x) === i); return { p: sum(l, (x) => x.status === 'paid'), w: sum(l, (x) => x.status !== 'paid') } })
    const max = Math.max(1, ...monthly.map((m) => m.p + m.w))
    const best = monthly.map((m, i) => [i, m.p + m.w]).sort((a, b) => b[1] - a[1])[0]
    const biggest = per.slice().sort((a, b) => b.amount - a.amount)[0]
    const byClient = {}
    per.forEach((x) => { const k = x.client || 'No client name'; byClient[k] = (byClient[k] || 0) + x.amount })
    const clients = Object.entries(byClient).sort((a, b) => b[1] - a[1])
    const byTool = {}
    per.forEach((x) => x.tools.forEach((t) => { byTool[t] = (byTool[t] || 0) + 1 }))
    const tools = Object.entries(byTool).sort((a, b) => b[1] - a[1]).slice(0, 12)
    const label = R.m === 'all' ? String(R.y) : `${MFULL[R.m]} ${R.y}`
    const sel = (k, opts, val) => `<select data-rev="${k}" aria-label="${k === 'y' ? 'Year' : k === 'm' ? 'Month' : 'Currency'}">${opts.map(([v, l]) => `<option value="${v}"${String(v) === String(val) ? ' selected' : ''}>${l}</option>`).join('')}</select>`
    const filters = `<div class="rv-filters">${sel('y', years.map((y) => [y, y]), R.y)}${sel('m', [['all', 'Whole year'], ...MFULL.map((m, i) => [i, m])], R.m)}${curs.length > 1 ? sel('c', curs.map((x) => [x, x]), c) : ''}</div>`
    const bars = monthly.map((m, i) => { const t = m.p + m.w; return `<button type="button" class="rv-col${R.m === i ? ' on' : ''}" data-act="rev-month" data-m="${i}" title="${MFULL[i]}: ${fmt(t, c)}"><span class="rv-val">${t ? fmt(t, c, true) : ''}</span><span class="rv-bar"><i class="w" style="height:${(m.w / max) * 100}%"></i><i class="p" style="height:${(m.p / max) * 100}%"></i></span><span class="rv-m">${MONTHS[i]}</span></button>` }).join('')
    const top = clients.slice(0, 6).map(([k, v]) => `<li><div class="rv-row"><b>${esc(k)}</b><span>${fmt(v, c)}</span></div><div class="rv-track"><i style="width:${total ? (v / total) * 100 : 0}%"></i></div><small>${total ? Math.round((v / total) * 100) : 0}% of ${label}</small></li>`).join('')
    const PAL = ['#101218', '#e5372f', '#4b5563', '#9aa1b0', '#c9ccd3', '#e6e7ea']
    const slices = clients.length > 5 ? [...clients.slice(0, 5), ['Others', clients.slice(5).reduce((s, x) => s + x[1], 0)]] : clients
    const R0 = 52, CIRC = 2 * Math.PI * R0
    let off = 0
    const arcs = slices.map(([k, v], i) => { const len = total ? (v / total) * CIRC : 0, s = `<circle cx="70" cy="70" r="${R0}" fill="none" stroke="${PAL[i]}" stroke-width="22" stroke-dasharray="${len} ${CIRC - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${esc(k)}: ${fmt(v, c)}</title></circle>`; off += len; return s }).join('')
    const donut = slices.length ? `<div class="rv-pie"><svg viewBox="0 0 140 140" role="img" aria-label="Revenue share by client"><circle cx="70" cy="70" r="${R0}" fill="none" stroke="#eef0f3" stroke-width="22"/>${arcs}<text x="70" y="67" text-anchor="middle" class="rv-pt">${clients.length}</text><text x="70" y="83" text-anchor="middle" class="rv-ps">${clients.length === 1 ? 'client' : 'clients'}</text></svg><ul class="rv-leg">${slices.map(([k, v], i) => `<li><i style="background:${PAL[i]}"></i><span>${esc(k)}</span><b>${total ? Math.round((v / total) * 100) : 0}%</b></li>`).join('')}</ul></div>` : '<p class="ad-mut">Nothing to chart yet.</p>'
    const table = per.length
      ? per.map((x) => `<div class="rv-tr"><span class="rv-d">${dlabel(x.date)}</span><span class="rv-t"><b>${esc(x.title)}</b>${x.client ? `<small>${esc(x.client)}</small>` : ''}${x.notes ? `<small class="rv-note">${esc(x.notes)}</small>` : ''}</span><span class="rv-tl">${x.tools.map((t) => `<em>${esc(t)}</em>`).join('')}</span><span class="rv-s"><em class="badge ${x.status === 'paid' ? 'ok' : ''}">${x.status === 'paid' ? 'Paid' : 'Pending'}</em></span><span class="rv-a">${fmt(x.amount, c)}</span><span class="rv-x"><button class="ab sm" data-act="fin-edit" data-id="${x.id}" aria-label="Edit ${esc(x.title)}">Edit</button><button class="ab sm dan" data-act="fin-del" data-id="${x.id}" aria-label="Delete ${esc(x.title)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></span></div>`).join('')
      : `<p class="ad-mut" style="padding:1.5rem">Nothing recorded for ${label}.</p>`
    return head(`<div class="rv-acts">${xl}<button class="ab" data-act="nav" data-v="invoice"><i class="fa-solid fa-file-invoice" aria-hidden="true"></i> <span>Create invoice</span></button>${add}</div>`) + `${filters}
<div class="rv-kpis">
<div class="rv-hero"><span>Total revenue, ${label}</span><b>${fmt(total, c)}</b>${delta === null ? `<em class="rv-delta">No ${prevLabel} to compare</em>` : `<em class="rv-delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs ${prevLabel}</em>`}<div class="rv-split" aria-hidden="true"><i style="width:${total ? (paid / total) * 100 : 0}%"></i></div><small>${fmt(paid, c)} paid${pend ? `, ${fmt(pend, c)} pending` : ''}</small></div>
<div class="rv-kpi"><i class="fa-solid fa-briefcase" aria-hidden="true"></i><b>${n}</b><span>${n === 1 ? 'Project' : 'Projects'}</span></div>
<div class="rv-kpi"><i class="fa-solid fa-scale-balanced" aria-hidden="true"></i><b>${n ? fmt(total / n, c, true) : fmt(0, c)}</b><span>Average per project</span></div>
<div class="rv-kpi"><i class="fa-solid fa-trophy" aria-hidden="true"></i><b>${biggest ? fmt(biggest.amount, c, true) : fmt(0, c)}</b><span>${biggest ? `Biggest: ${esc(biggest.title)}` : 'Biggest project'}</span></div>
<div class="rv-kpi"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i><b>${best && best[1] ? MFULL[best[0]] : 'None yet'}</b><span>Best month of ${R.y}</span></div>
</div>
<div class="rv-grid">
<section class="ad-card rv-chart"><div class="rv-head"><h2 class="ad-h2">Monthly revenue, ${R.y}</h2><div class="rv-key"><span><i class="p"></i>Paid</span><span><i class="w"></i>Pending</span></div></div><div class="rv-bars">${bars}</div><p class="ad-mut rv-hint">Tap a month to filter everything below.</p></section>
<section class="ad-card"><h2 class="ad-h2">Top clients</h2>${top ? `<ul class="rv-clients">${top}</ul>` : '<p class="ad-mut">No clients recorded.</p>'}</section>
</div>
<div class="rv-grid2"><section class="ad-card"><h2 class="ad-h2">Revenue share by client</h2>${donut}</section>
<section class="ad-card"><h2 class="ad-h2">Tools used</h2>${tools.length ? `<div class="rv-chips">${tools.map(([t, k]) => `<span class="rv-chip">${esc(t)}<b>${k}</b></span>`).join('')}</div>` : '<p class="ad-mut">Add tools to your entries to see which ones you use most.</p>'}</section></div>
<section class="ad-card rv-ledger"><div class="rv-head"><h2 class="ad-h2">Work and invoices, ${label}</h2><span class="ad-mut">${n} ${n === 1 ? 'entry' : 'entries'}</span></div>
<div class="rv-table"><div class="rv-th"><span>Date</span><span>Project</span><span>Tools</span><span>Status</span><span class="rv-a">Amount</span><span></span></div>${table}${n ? `<div class="rv-tf"><span>Total</span><span class="rv-a">${fmt(total, c)}</span></div>` : ''}</div></section>`
  }
  function finForm() {
    const e = S.finEdit, sel = (n, opts, v) => `<select name="${n}">${opts.map(([val, l]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
    const used = [...new Set([...(S.fin || []).flatMap((x) => x.tools), ...S.projects.flatMap((p) => p.tools || [])])]
    return `<div class="ad-bar"><h1 class="ad-h">${e.id ? 'Edit entry' : 'New entry'}</h1><button class="ab" data-act="fin-cancel">Back to revenue</button></div>
<form id="ff" class="ad-form" novalidate>
<section class="ad-sec"><h3>The work</h3><p class="ad-sub">Only you can see this. It never appears on the website.</p>
${field('Project', sel('project_id', [['', 'Other work'], ...S.projects.map((p) => [p.id, p.title])], e.project_id || ''), 'Pick one of your projects to fill the details, or choose Other work.')}
${field('Title', input('title', e.title, 'required maxlength="100"'))}
<div class="ad-2">${field('Client', input('client', e.client, 'maxlength="80"'))}${field('Date', input('date', e.date, 'type="date" required'), 'The date you agreed it or sent the invoice.')}</div>
${field('Tools used', input('tools', (e.tools || []).join(', '), 'list="rvtools"') + `<datalist id="rvtools">${used.map((t) => `<option value="${esc(t)}">`).join('')}</datalist>`, 'Separate with commas.')}
${field('Notes (optional)', area('notes', e.notes, 3, 'maxlength="300"'))}
</section>
<section class="ad-sec"><h3>The money</h3>
<div class="ad-3">${field('Amount', input('amount', e.amount, 'type="number" min="0" step="0.01" inputmode="decimal" required'))}${field('Currency', sel('currency', [['NGN', 'Naira (NGN)'], ['USD', 'US dollar (USD)'], ['GBP', 'Pound (GBP)'], ['EUR', 'Euro (EUR)']], e.currency))}${field('Status', sel('status', [['paid', 'Paid'], ['pending', 'Pending']], e.status))}</div>
</section>
<div class="ad-foot"><span></span><div class="btns"><button class="ab" type="button" data-act="fin-cancel">Cancel</button><button class="ab pri" type="submit"><span>Save entry</span></button></div></div>
</form>`
  }
  async function saveFin(f) {
    const v = (n) => f.elements[n].value.trim(), e = S.finEdit
    const row = { project_id: v('project_id') || null, title: v('title'), client: v('client'), amount: parseFloat(v('amount')), currency: v('currency'), date: v('date'), status: v('status'), tools: v('tools').split(',').map((t) => t.trim()).filter(Boolean), notes: v('notes') }
    if (!row.title) throw new Error('Add a title.')
    if (!row.date) throw new Error('Pick a date.')
    if (!Number.isFinite(row.amount) || row.amount < 0) throw new Error('Enter the amount as a number, for example 150000.')
    const r = e.id ? await sb.from('finance').update(row).eq('id', e.id) : await sb.from('finance').insert(row)
    if (r.error) throw r.error
    S.finEdit = null; S.rev.y = +row.date.slice(0, 4); S.rev.m = 'all'; S.rev.c = row.currency; S.fin = null; paint(); scrollTo(0, 0); toast('Entry saved')
  }
  const SOCIALS = [['behance', 'Behance', 'Your Behance profile link.'], ['linkedin', 'LinkedIn', 'Your LinkedIn profile link.'], ['instagram', 'Instagram', 'Your Instagram profile link.'], ['twitter', 'X (Twitter)', 'Your X profile link.'], ['whatsapp', 'WhatsApp number', 'Digits only with the country code, for example 2348012345678. Visitors tap it to chat with you.']]
  const SEO_PAGES = [['home', 'Home'], ['work', 'Work'], ['services', 'Services'], ['about', 'About'], ['contact', 'Contact']]
  const cleanSoc = (k, v) => {
    v = (v || '').trim(); if (!v) return ''
    if (k === 'whatsapp') { if (isUrl(v)) return v; const d = v.replace(/[^0-9]/g, ''); if (d.length < 8) throw new Error('Enter the WhatsApp number with the country code, for example 2348012345678.'); return d }
    if (!isUrl(v)) v = 'https://' + v.replace(/^\/+/, '')
    try { new URL(v) } catch { throw new Error('The link for ' + k + ' does not look right.') }
    return v
  }
  function about() {
    const g = (k) => S.site[k] || D[k] || ''
    const so = { ...(D.socials || {}), ...(S.site.socials || {}) }, se = S.site.seo || {}
    if (!S.imgs) S.imgs = { portraitSrc: g('portraitSrc'), heroSrc: g('heroSrc') }
    return webTabs() + `<div class="ad-bar"><h1 class="ad-h">Home and about</h1></div>
<form id="af" class="ad-form" data-kind="about" novalidate>
<section class="ad-sec"><h3>Profile</h3><div class="ad-2">${field('Full name', input('name', g('name')))}${field('Brand name', input('brand', g('brand')))}</div>
<div class="ad-2">${field('Role', input('role', g('role')))}${field('Public email', input('email', g('email'), 'type="email"'))}</div>
<div class="ad-2">${field('Location', input('location', g('location'), 'maxlength="80"'), 'Separate several places with commas and they roll one after another.')}${field('Phone (optional)', input('phone', g('phone'), 'type="tel" maxlength="30"'))}</div>
</section>
<section class="ad-sec"><h3>Home page</h3>${field('Titles under your name', input('roles', g('roles'), 'maxlength="120"'), 'Separate with commas.')}
${field('Home page line', input('heroTitle', g('heroTitle')))}
${field('Footer text', area('heroText', g('heroText'), 3))}
</section>
<section class="ad-sec"><h3>About page</h3>${field('About (short summary)', area('about', g('about'), 5))}
${field('About page story', area('aboutLong', g('aboutLong'), 10), 'Leave a blank line between paragraphs.')}
</section>
<section class="ad-sec"><h3>Pictures</h3>${uploader('Profile photo', 'prev-portraitSrc', 'portraitSrc')}${uploader('Home page picture (the big one at the top). Uploading one replaces the background video.', 'prev-heroSrc', 'heroSrc')}
</section>
<div class="ad-foot"><span></span><div class="btns"><button class="ab pri" type="submit">Save changes</button></div></div></form>`
  }
  const webForm = (title, body, kind) => webTabs() + `<div class="ad-bar"><h1 class="ad-h">${title}</h1></div>\n<form id="af" class="ad-form" data-kind="${kind}" novalidate>${body}<div class="ad-foot"><span></span><div class="btns"><button class="ab pri" type="submit">Save changes</button></div></div></form>`
  function socialsView() {
    const so = { ...(D.socials || {}), ...(S.site.socials || {}) }
    return webForm('Social links', `<section class="ad-sec"><h3>Social links</h3><p class="ad-sub">These show as icons in the footer and on the contact page. Leave a box empty to hide that icon.</p>
${SOCIALS.map(([k, l, h]) => field(l, input('soc_' + k, so[k] || '', k === 'whatsapp' ? 'inputmode="tel" placeholder="2348012345678"' : 'placeholder="https://"'), h)).join('')}
</section>`, 'socials')
  }
  function seoView() {
    const se = S.site.seo || {}
    return webForm('Search (SEO)', `<section class="ad-sec"><h3>Search engine titles and descriptions</h3><p class="ad-sub">What Google shows for each page. Leave a box empty to keep the default. Titles around 60 characters and descriptions around 155 work best.</p>
${SEO_PAGES.map(([k, l]) => `<div class="seo-pg"><h4>${l}</h4>${field('Title', input('seo_' + k + '_title', (se[k] || {}).title || '', 'maxlength="70"'))}${field('Description', area('seo_' + k + '_description', (se[k] || {}).description || '', 2, 'maxlength="160"'))}</div>`).join('')}
</section>`, 'seo')
  }
  function contactView() {
    const g = (k) => S.site[k] || D[k] || ''
    return webForm('Contact card', `<section class="ad-sec"><h3>The card on the home and contact pages</h3><p class="ad-sub">Change the words visitors see around the contact form. Leave a box empty to use the standard wording.</p>
${field('Heading', input('contactTitle', g('contactTitle'), 'maxlength="90"'))}
${field('Short line under the heading (optional)', area('contactText', S.site.contactText || '', 2, 'maxlength="200"'))}
<div class="ad-2">${field('Name box label', input('contactName', g('contactName'), 'maxlength="40"'))}${field('Email box label', input('contactEmail', g('contactEmail'), 'maxlength="40"'))}</div>
<div class="ad-2">${field('Message box label', input('contactMessage', g('contactMessage'), 'maxlength="40"'))}${field('Button text', input('contactButton', g('contactButton'), 'maxlength="30"'))}</div>
${field('Message shown after sending', input('contactSuccess', g('contactSuccess'), 'maxlength="140"'))}
</section>
<section class="ad-sec"><h3>Contact details</h3>
<div class="ad-2">${field('Public email', input('email', g('email'), 'type="email"'), 'This is the email shown on the site. Messages from the form arrive at the email used when the Web3Forms key was created.')}${field('Phone (optional)', input('phone', g('phone'), 'type="tel" maxlength="30"'))}</div>
</section>`, 'contact')
  }
  const webView = () => (S.view === 'about' ? about() : S.view === 'socials' ? socialsView() : S.view === 'seo' ? seoView() : S.view === 'contact' ? contactView() : content(S.view))
  function content(which) {
    if (!S.lists) {
      S.lists = {}
      for (const k of Object.keys(LISTS)) S.lists[k] = (Array.isArray(S.site[k]) ? S.site[k] : D[k] || []).map((x) => ({ ...x }))
      S.lists.tools.forEach((t) => { if (!t.logo) t.logo = autoLogo(t.name) || 'none' })
    }
    const logoSel = (l, i, v) => `<select data-l="${l}" data-i="${i}" data-k="logo"><option value="none"${v === 'none' ? ' selected' : ''}>Letters only</option><optgroup label="Tool logos">${Object.keys(LOGOS).map((k) => `<option value="${k}"${v === k ? ' selected' : ''}>${cap(k)}</option>`).join('')}</optgroup><optgroup label="Skill icons">${Object.keys(ICONS).map((k) => `<option value="${k}"${v === k ? ' selected' : ''}>${cap(k)}</option>`).join('')}</optgroup></select>`
    const one = Object.entries(LISTS).filter(([l]) => l === which)
    return webTabs() + `<div class="ad-bar"><h1 class="ad-h">${(WEB.find(([v]) => v === which) || [0, 'Content'])[1]}</h1></div>` + one.map(([l, cfg], n) => `<details class="ad-det" open><summary>${cfg.title}<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary><div>${cfg.note ? `<p class="ad-mut" style="margin-bottom:1rem">${cfg.note}</p>` : ''}${S.lists[l].map((x, i) => `<div class="ad-rep">${cfg.photo ? `<div class="ad-up"><b>Client picture or logo</b><div class="ad-prev">${prev(x.photo)}</div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Choose picture<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-up="lphoto" data-l="${l}" data-i="${i}"></label>${x.photo ? `<button class="ab sm" type="button" data-act="l-photo-rm" data-l="${l}" data-i="${i}">Remove picture</button>` : ''}</div><p class="ad-mut" style="margin:-.5rem 0 1.1rem">PNG, JPG, WebP or SVG. Square, about 800 x 800 pixels.</p>` : ''}${cfg.fields.map(([k, lab, t]) => field(lab, t === 'textarea' ? `<textarea rows="3" data-l="${l}" data-i="${i}" data-k="${k}">${esc(x[k])}</textarea>` : t === 'logo' ? logoSel(l, i, x[k] || 'none') : `<input data-l="${l}" data-i="${i}" data-k="${k}" value="${esc(x[k])}">`)).join('')}<div class="ad-repctl"><button class="ab icon sm" type="button" data-act="l-up" data-l="${l}" data-i="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button><button class="ab icon sm" type="button" data-act="l-down" data-l="${l}" data-i="${i}" aria-label="Move down"${i === S.lists[l].length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button><button class="ab dan icon sm" type="button" data-act="l-del" data-l="${l}" data-i="${i}" aria-label="Remove"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></div>`).join('')}<button class="ab sm" type="button" data-act="l-add" data-l="${l}"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${cfg.add}</button></div></details>`).join('') + `<div class="ad-foot"><button class="ab pri" data-act="save-content">Save content</button></div>`
  }

  function account() {
    const m = S.me || {}, own = m.role === 'owner'
    const chips = own ? '<span class="rv-chip">Full access</span>' : (m.perms || []).map((p) => `<span class="rv-chip">${esc((PERMS.find((x) => x[0] === p) || [0, p])[1])}</span>`).join('') || '<span class="ad-mut">No sections yet</span>'
    return `<div class="ad-bar"><div><h1 class="ad-h">Account</h1><p class="ad-mut">Your profile and sign in details.</p></div>${own ? '<button class="ab" data-act="nav" data-v="team"><i class="fa-solid fa-user-group" aria-hidden="true"></i> Manage team</button>' : ''}</div>
<div class="ac-grid">
<form id="mf" class="ad-sec" novalidate><h3>Profile</h3><p class="ad-sub">Your name and photo appear in the admin only.</p>
<div class="ac-photo">${avatar(m, 'big')}<div class="ac-photo-b"><label class="ab"><i class="fa-solid fa-camera" aria-hidden="true"></i> ${m.avatar_url ? 'Change photo' : 'Add photo'}<input type="file" accept="image/png,image/jpeg,image/webp" data-up="avatar" hidden></label>${m.avatar_url ? '<button type="button" class="ab" data-act="avatar-rm">Remove</button>' : ''}</div></div>
${field('Name', input('name', m.name || '', 'maxlength="80" autocomplete="name" placeholder="Your name"'))}
${field('Email', `<input value="${esc(S.user.email)}" readonly>`, 'This is your sign in email.')}
<div class="af"><span>Access</span><div class="rv-chips">${m.legacy ? '<span class="rv-chip">Owner</span>' : `<span class="rv-chip">${own ? 'Owner' : 'Admin'}</span>`}${chips}</div></div>
${m.legacy ? '<p class="ad-sub">To save your name and photo, run supabase/team.sql once in Supabase.</p>' : ''}
<div class="ad-foot-i"><button class="ab pri" type="submit"><span>Save profile</span></button></div></form>
<form id="pw2" class="ad-sec" novalidate><h3>Password</h3><p class="ad-sub">Choose something at least 8 characters long.</p>
${field('Current password', input('cur', '', 'type="password" autocomplete="current-password" required'))}
<div class="ad-2">${field('New password', input('nw', '', 'type="password" autocomplete="new-password" required'))}${field('Confirm new password', input('cf', '', 'type="password" autocomplete="new-password" required'))}</div>
<div class="ad-foot-i"><button class="ab pri" type="submit"><span>Change password</span></button></div></form>
</div>`
  }
  function team() {
    const head = (x = '') => `<div class="ad-bar"><div><h1 class="ad-h">Team</h1><p class="ad-mut">Choose who can sign in and what each person can see and edit.</p></div>${x}</div>`
    if (S.me.legacy) return head() + '<div class="ad-empty"><i class="fa-solid fa-database rv-big" aria-hidden="true"></i><h2 class="ad-h2" style="margin:0">One quick setup step</h2><p class="ad-mut">Open Supabase, go to SQL Editor, paste the contents of <b>supabase/team.sql</b> and click Run. Then reload this page.</p></div>'
    if (S.teamEdit) return teamForm()
    if (S.team === null) return head() + '<p class="ad-mut">Loading...</p>'
    const rows = S.team.map((t) => {
      const ps = t.role === 'owner' ? '<span class="rv-chip">Full access</span>' : (t.perms || []).map((p) => `<span class="rv-chip">${esc((PERMS.find((x) => x[0] === p) || [0, p])[1])}</span>`).join('') || '<span class="ad-mut">No sections yet</span>'
      const me = t.email.toLowerCase() === S.user.email.toLowerCase()
      return `<li class="tm-row">${avatar(t)}<div class="tm-info"><b>${esc(t.name || t.email)}${me ? ' <em class="badge ok">You</em>' : ''}</b><small>${esc(t.email)}</small><div class="rv-chips">${ps}</div></div><div class="tm-act"><span class="badge${t.role === 'owner' ? ' ok' : ''}">${t.role === 'owner' ? 'Owner' : 'Admin'}</span><button class="ab" data-act="tm-edit" data-e="${esc(t.email)}">Edit</button>${me ? '' : `<button class="ab" data-act="tm-del" data-e="${esc(t.email)}" aria-label="Remove ${esc(t.email)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>`}</div></li>`
    }).join('')
    return head('<button class="ab pri" data-act="tm-new"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add team member</button>') + `<section class="ad-card"><ul class="tm-list">${rows}</ul></section>
<section class="ad-card tm-help"><h2 class="ad-h2">How a new person gets in</h2><ol><li>Add their email here and choose what they can do.</li><li>They open the admin sign in page and tap <b>New team member? Create account</b>.</li><li>They use the same email, choose a password, and confirm it from the email Supabase sends.</li></ol><p class="ad-mut">Owners can do everything, including managing the team. Admins only get the sections you tick.</p></section>`
  }
  function teamForm() {
    const e = S.teamEdit, own = e.role === 'owner'
    return `<div class="ad-bar"><h1 class="ad-h">${e.isNew ? 'Add team member' : 'Edit team member'}</h1><button class="ab" data-act="tm-cancel">Back to team</button></div>
<form id="tf" class="ad-form" novalidate><section class="ad-sec"><h3>Person</h3>
<div class="ad-2">${field('Name', input('name', e.name, 'maxlength="80"'))}${field('Email', input('email', e.email, `type="email" required autocomplete="off"${e.isNew ? '' : ' readonly'}`), e.isNew ? 'They must use this exact email to create their account.' : '')}</div>
${field('Role', `<select name="role" data-tm="role"><option value="admin"${own ? '' : ' selected'}>Admin: only the sections ticked below</option><option value="owner"${own ? ' selected' : ''}>Owner: everything, including the team</option></select>`)}</section>
<section class="ad-sec" id="tm-perms"><h3>What they can see and edit</h3><p class="ad-sub">${own ? 'Owners always have full access.' : 'Ticked sections appear in their menu. Everything else stays hidden and locked.'}</p>
<div class="tm-perms">${PERMS.map(([k, l, d]) => `<label class="tm-p"><input type="checkbox" name="perm" value="${k}"${own || (e.perms || []).includes(k) ? ' checked' : ''}${own ? ' disabled' : ''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div></section>
<div class="ad-foot"><span></span><div class="btns"><button class="ab" type="button" data-act="tm-cancel">Cancel</button><button class="ab pri" type="submit"><span>${e.isNew ? 'Add member' : 'Save changes'}</span></button></div></div></form>`
  }
  async function loadMe() {
    const email = (S.user.email || '').toLowerCase()
    S.noAccess = false; S.me = null; S.team = null; S.teamEdit = null
    const o = await sb.rpc('is_owner')
    if (o.error) { S.me = { legacy: true, role: 'owner', perms: PERMS.map((p) => p[0]), email, name: '', avatar_url: '' }; return }
    const ok = await sb.rpc('is_admin')
    const r = ok.data ? await sb.from('admins').select('*').ilike('email', email.replace(/[\\%_]/g, '\\$&')).maybeSingle() : { data: null }
    if (!r.data) { S.noAccess = true; return }
    S.me = { ...r.data, perms: r.data.perms || [] }
  }
  async function loadTeam() {
    const r = await sb.from('admins').select('*').order('created_at', { ascending: true })
    if (r.error) { toast(msg(r.error), true); S.team = []; return paint() }
    S.team = r.data || []; paint()
  }
  async function saveProfile(name, url) {
    const r = await sb.rpc('update_my_profile', { p_name: name, p_avatar: url })
    if (r.error) throw new Error(/does not exist|schema cache/i.test(r.error.message) ? 'Run supabase/team.sql in Supabase first.' : r.error.message)
    S.me.name = name; S.me.avatar_url = url
  }
  async function savePw(f) {
    const cur = f.elements.cur.value, nw = f.elements.nw.value, cf = f.elements.cf.value
    if (!cur) throw new Error('Enter your current password.')
    if (nw.length < 8) throw new Error('Use at least 8 characters for the new password.')
    if (nw !== cf) throw new Error('The new passwords do not match.')
    if (nw === cur) throw new Error('The new password must be different from the current one.')
    const v = await sb.auth.signInWithPassword({ email: S.user.email, password: cur })
    if (v.error) throw new Error('Your current password is wrong.')
    const r = await sb.auth.updateUser({ password: nw })
    if (r.error) throw r.error
    f.reset(); toast('Password changed')
  }
  async function saveTeam(f) {
    const e = S.teamEdit, email = f.elements.email.value.trim().toLowerCase(), role = f.elements.role.value
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.')
    const perms = role === 'owner' ? PERMS.map((p) => p[0]) : [...f.querySelectorAll('input[name=perm]:checked')].map((x) => x.value)
    const row = { name: f.elements.name.value.trim(), role, perms }
    const r = e.isNew ? await sb.from('admins').insert({ email, ...row }) : await sb.from('admins').update(row).eq('email', e.email)
    if (r.error) throw new Error(/duplicate/i.test(r.error.message) ? 'That email is already on the team.' : r.error.message)
    if (!e.isNew && email === S.user.email.toLowerCase()) { S.me.role = role; S.me.perms = perms; S.me.name = row.name }
    S.team = null; S.teamEdit = null; paint(); toast(e.isNew ? 'Team member added' : 'Saved')
  }
  function paint() {
    if (!S.user) { app.innerHTML = login(); return }
    if (S.recover) { app.innerHTML = recovery(); return }
    if (S.noAccess) { app.innerHTML = noAccess(); return }
    if (S.me && S.view !== 'overview' && S.view !== 'account' && !(S.view === 'team' ? S.me.role === 'owner' : can(permOf(S.view)))) S.view = 'overview'
    if (S.view === 'content') S.view = 'services'
    if (S.view === 'invoice' && !S.inv) S.inv = newInv()
    const view = S.loading ? '<p class="ad-mut">Loading...</p>' : S.view === 'projects' ? projects() : S.view === 'categories' ? categories() : S.view === 'revenue' ? revenue() : inWeb() ? webView() : S.view === 'invoice' ? invoice() : S.view === 'account' ? account() : S.view === 'team' ? team() : overview()
    app.innerHTML = shell(view)
    if (S.view === 'invoice') fitInv()
    if (S.view === 'invoice' && S.fin === null && !S.finBusy && !S.loading) loadFin()
    if (S.view === 'team' && S.team === null && !S.me.legacy && !S.loading) loadTeam()
    if (S.view === 'revenue' && S.fin === null && !S.finBusy && !S.loading) loadFin()
    if (S.view === 'projects' && S.edit) { setCover(); setGallery(); setMock(); setWire(); setVideo(); setClip(); setPimg() }
    if (S.view === 'about' && S.imgs) Object.keys(S.imgs).forEach(setSiteImg)
  }
  const setCover = () => { const e = $('#prev-cover'); if (e) e.innerHTML = prev(S.edit.cover_url) }
  const setGallery = () => { const e = $('#prev-gal'); if (e) e.innerHTML = S.edit.gallery.length ? S.edit.gallery.map((u, i) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="rm-gal" data-i="${i}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No images</span>' }
  const setMock = () => { const e = $('#prev-mock'); if (e) e.innerHTML = S.edit.mockups.length ? S.edit.mockups.map((u, i) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="rm-mock" data-i="${i}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No images</span>' }
  const setWire = () => { const e = $('#prev-wire'); if (e) e.innerHTML = S.edit.wireframes.length ? S.edit.wireframes.map((u, i) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="rm-wire" data-i="${i}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No images</span>' }
  const setPimg = () => { const e = $('#prev-pimg'); if (e) e.innerHTML = S.edit.preview_image ? `<div class="pv wide"><img src="${esc(imgSrc(S.edit.preview_image))}" alt=""><button type="button" data-act="rm-pimg" aria-label="Remove preview image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` : '<span class="ad-none">No image yet</span>' }
  const setClip = () => { const e = $('#prev-clip'); if (e) e.innerHTML = vprev(S.edit.thumb_clip_url, 'rm-clip') }
  const setVideo = () => { const e = $('#prev-vid'); if (e) e.innerHTML = vprev(S.edit.video_url) }
  const setSiteImg = (k) => { const e = $('#prev-' + k); if (e) e.innerHTML = prev(S.imgs[k]) }

  const withBusy = async (btn, fn) => {
    if (btn) btn.disabled = true
    try { await fn() } catch (e) { toast(msg(e), true) } finally { if (btn && btn.isConnected) btn.disabled = false }
  }
  const ACT = {
    web: () => { if (!inWeb() || S.view === 'testimonials') { const f = webAvail()[0]; if (f) { S.webOpen = true; S.view = f[0]; S.edit = null; paint(); scrollTo(0, 0) } } else { S.webOpen = S.webOpen === undefined ? false : !S.webOpen; paint() } },
    nav: (b) => { S.view = b.dataset.v; S.edit = null; paint(); scrollTo(0, 0) },
    logout: () => sb.auth.signOut(),
    pw: (b) => { const i = b.parentElement.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.innerHTML = `<i class="fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>` },
    new: () => { S.view = 'projects'; S.edit = { slug: '', title: '', category: '', summary: '', description: '', client: '', role: '', year: '', tools: [], link: '', cover_url: '', gallery: [], video_url: '', thumb_clip_url: '', show_video: true, video_first: false, preview_image: '', mockups: [], wireframes: [], problem: '', approach: '', results: '', process: '', quote: '', quote_name: '', quote_role: '', subcategory: '', blocks: layoutOf([]), featured: false, thumb_video: false, seo_title: '', seo_description: '', published: true, fresh: true }; paint(); scrollTo(0, 0) },
    edit: (b) => { const p = S.projects.find((x) => x.id === b.dataset.id); if (p) { S.view = 'projects'; S.edit = { ...p, tools: [...(p.tools || [])], gallery: [...(p.gallery || [])], mockups: [...(p.mockups || [])], wireframes: [...(p.wireframes || [])], video_url: p.video_url || '', thumb_clip_url: p.thumb_clip_url || '', show_video: p.show_video !== false, video_first: !!p.video_first, preview_image: p.preview_image || '', problem: p.problem || '', approach: p.approach || '', results: p.results || '', process: p.process || '', quote: p.quote || '', quote_name: p.quote_name || '', quote_role: p.quote_role || '', subcategory: p.subcategory || '', blocks: layoutOf(p.blocks), featured: !!p.featured, thumb_video: !!p.thumb_video, seo_title: p.seo_title || '', seo_description: p.seo_description || '' }; paint(); scrollTo(0, 0) } },
    'inv-new': () => { S.inv = newInv(); paint() },
    'inv-add': () => { S.inv.items.push({ d: '', q: 1, r: 0 }); paint() },
    'inv-rm': (b) => { if (S.inv.items.length > 1) { S.inv.items.splice(+b.dataset.i, 1); paint() } },
    'inv-pdf': (b) => withBusy(b, async () => {
      const v = S.inv
      if (!v.to.name.trim()) throw new Error('Add the client name first.')
      if (!v.items.some((x) => x.d.trim() || +x.r)) throw new Error('Add at least one item.')
      if (!window.html2pdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the PDF tool. Check your connection.')); document.head.appendChild(s) })
      const host = document.createElement('div'); host.className = 'iv-host'; host.innerHTML = invoiceHTML(v); document.body.appendChild(host)
      try {
        await window.html2pdf().set({ margin: 0, filename: `${v.no}-${v.to.name.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}.pdf`, image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: 'tr' } }).from(host.firstElementChild).save()
      } finally { host.remove() }
      const n = +((v.no.match(/(\d+)$/) || [])[1] || 0); invSave(n || undefined); toast('Invoice downloaded')
    }),
    lmode: (b) => { S.lmode = b.dataset.m; paint() },
    'avatar-rm': (b) => withBusy(b, async () => { await saveProfile($('#mf')?.elements.name.value.trim() || S.me.name || '', ''); paint(); toast('Photo removed') }),
    'tm-new': () => { S.teamEdit = { isNew: true, name: '', email: '', role: 'admin', perms: [] }; paint(); scrollTo(0, 0) },
    'tm-edit': (b) => { const t = (S.team || []).find((x) => x.email === b.dataset.e); if (t) { S.teamEdit = { ...t, perms: [...(t.perms || [])] }; paint(); scrollTo(0, 0) } },
    'tm-cancel': () => { S.teamEdit = null; paint() },
    'tm-del': (b) => {
      const t = (S.team || []).find((x) => x.email === b.dataset.e)
      if (!t || !confirm(`Remove ${t.name || t.email} from the team? They will lose access straight away.`)) return
      return withBusy(b, async () => { const r = await sb.from('admins').delete().eq('email', t.email); if (r.error) throw r.error; S.team = null; paint(); toast('Removed') })
    },
    'fin-new': () => { S.view = 'revenue'; S.finEdit = { title: '', client: '', amount: '', currency: S.rev.c || 'NGN', date: today(), status: 'paid', tools: [], notes: '', project_id: '' }; paint(); scrollTo(0, 0) },
    'fin-edit': (b) => { const x = (S.fin || []).find((y) => y.id === b.dataset.id); if (x) { S.finEdit = { ...x, tools: [...x.tools] }; paint(); scrollTo(0, 0) } },
    'fin-cancel': () => { S.finEdit = null; paint() },
    'fin-reload': () => { S.fin = null; S.finErr = ''; paint() },
    'cat-reload': (b) => withBusy(b, async () => { await loadCats(); paint() }),
    'fin-del': (b) => {
      const x = (S.fin || []).find((y) => y.id === b.dataset.id)
      if (!x || !confirm(`Delete "${x.title}" from your revenue? This cannot be undone.`)) return
      return withBusy(b, async () => { const r = await sb.from('finance').delete().eq('id', x.id); if (r.error) throw r.error; S.fin = null; paint(); toast('Entry deleted') })
    },
    'rev-xlsx': async (b) => {
      const R = S.rev, c = R.c, mOf = (x) => +x.date.slice(5, 7) - 1
      const per = S.fin.filter((x) => x.currency === c && +x.date.slice(0, 4) === R.y && (R.m === 'all' || mOf(x) === R.m)).sort((x, y) => (x.date < y.date ? -1 : 1))
      if (!per.length) return toast('Nothing to download for this period', 'err')
      b.disabled = true
      try {
        if (!window.XLSX) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the Excel library')); document.head.appendChild(s) })
        const X = window.XLSX, wb = X.utils.book_new(), label = R.m === 'all' ? String(R.y) : `${MFULL[R.m]} ${R.y}`
        const rows = per.map((x) => ({ Date: x.date, Project: x.title, Client: x.client || '', Tools: (x.tools || []).join(', '), Status: x.status, Amount: x.amount, Currency: x.currency, Notes: x.notes || '' }))
        const ws = X.utils.json_to_sheet(rows); ws['!cols'] = [{ wch: 12 }, { wch: 34 }, { wch: 22 }, { wch: 30 }, { wch: 10 }, { wch: 14 }, { wch: 9 }, { wch: 30 }]
        X.utils.book_append_sheet(wb, ws, 'Entries')
        const cl = {}; per.forEach((x) => { const k = x.client || 'No client name'; cl[k] = cl[k] || { Client: k, Projects: 0, Total: 0 }; cl[k].Projects++; cl[k].Total += x.amount })
        const tot = per.reduce((s, x) => s + x.amount, 0), paid = per.filter((x) => x.status === 'paid').reduce((s, x) => s + x.amount, 0)
        const sm = [['Period', label], ['Currency', c], ['Projects', per.length], ['Total', tot], ['Paid', paid], ['Pending', tot - paid], [], ['Client', 'Projects', 'Total', 'Share']].concat(Object.values(cl).sort((x, y) => y.Total - x.Total).map((r) => [r.Client, r.Projects, r.Total, tot ? Math.round((r.Total / tot) * 1000) / 10 + '%' : '']))
        const ws2 = X.utils.aoa_to_sheet(sm); ws2['!cols'] = [{ wch: 26 }, { wch: 14 }, { wch: 16 }, { wch: 10 }]
        X.utils.book_append_sheet(wb, ws2, 'Summary')
        X.writeFile(wb, `vikkreative-revenue-${label.replace(/\s+/g, '-').toLowerCase()}.xlsx`)
      } catch (e) { toast(e.message || 'Download failed', 'err') }
      b.disabled = false
    },
    'rev-month': (b) => { const m = +b.dataset.m; S.rev.m = S.rev.m === m ? 'all' : m; paint() },
    cancel: () => { S.edit = null; paint() },
    'blk-add': () => { syncEdit(); const pr = BLOCK_PRESETS[+($('#blk-pre') || {}).value || 0], bl = S.edit.blocks; let at = bl.map((x, k) => (x.type !== 'std' ? k : -1)).filter((k) => k >= 0).pop(); at = at === undefined ? bl.findIndex((x) => x.type === 'std' && x.key === 'case') : at; bl.splice(at + 1, 0, mkBlock(pr[1], pr[2], pr[3] || {})); repaintKeep() },
    'blk-tpl': () => { syncEdit(); const bl = S.edit.blocks; if (bl.some((x) => x.type !== 'std') && !confirm('This adds about 20 empty sections after your current ones. Sections you leave empty stay hidden. Continue?')) return; const at = bl.findIndex((x) => x.type === 'std' && x.key === 'case'); bl.splice(at + 1, 0, ...TEMPLATE.map(([t, ti, o]) => mkBlock(t, ti, { numbered: true, _open: false, ...(o || {}) }))); repaintKeep(); toast('Layout added. Open a section to fill it in.') },
    'blk-up': (b) => { syncEdit(); const a = S.edit.blocks, i = +b.dataset.bi; if (i > 0) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; repaintKeep() } },
    'blk-down': (b) => { syncEdit(); const a = S.edit.blocks, i = +b.dataset.bi; if (i < a.length - 1) { [a[i + 1], a[i]] = [a[i], a[i + 1]]; repaintKeep() } },
    'blk-off': (b) => { syncEdit(); const x = S.edit.blocks[+b.dataset.bi]; x.off = !x.off; repaintKeep() },
    'blk-del': (b) => { syncEdit(); if (!confirm('Delete this section?')) return; S.edit.blocks.splice(+b.dataset.bi, 1); repaintKeep() },
    'blk-img-rm': (b) => { syncEdit(); S.edit.blocks[+b.dataset.bi].images.splice(+b.dataset.i, 1); repaintKeep() },
    'blk-vid-rm': (b) => { syncEdit(); S.edit.blocks[+b.dataset.bi].video = ''; repaintKeep() },
    'blk-item-add': (b) => { syncEdit(); S.edit.blocks[+b.dataset.bi].items.push({ title: '', text: '', image: '' }); repaintKeep() },
    'blk-item-del': (b) => { syncEdit(); const it = S.edit.blocks[+b.dataset.bi].items; if (it.length > 1) it.splice(+b.dataset.ii, 1); else it[0] = { title: '', text: '', image: '' }; repaintKeep() },
    'blk-scr-rm': (b) => { syncEdit(); const x = S.edit.blocks[+b.dataset.bi]; x.images = [...(x.images || [])]; x.images[+b.dataset.slot] = ''; repaintKeep() },
    'blk-item-img-rm': (b) => { syncEdit(); S.edit.blocks[+b.dataset.bi].items[+b.dataset.ii].image = ''; repaintKeep() },
    feat: (b) => {
      const p = S.projects.find((x) => x.id === b.dataset.id); if (!p) return
      return withBusy(b, async () => { const r = await sb.from('projects').update({ featured: !p.featured }).eq('id', p.id); if (r.error) throw r.error; await loadProjects(); paint(); toast(p.featured ? 'Removed from the home page' : 'Featured on the home page') })
    },
    'cat-import': (b) => withBusy(b, async () => {
      const names = [...new Set(S.projects.map((p) => String(p.category || '').split(',')[0].trim()).filter(Boolean))]
      if (!names.length) throw new Error('No project has a category yet.')
      const r = await sb.from('categories').insert(names.map((name, i) => ({ name, sort_order: i + 1 })), { defaultToNull: false }).select()
      if (r.error) throw r.error
      const pairs = [...new Set(S.projects.filter((p) => p.subcategory && p.category).map((p) => p.category.split(',')[0].trim() + '\u0001' + p.subcategory))]
      const rows = pairs.map((x, i) => { const [c, sc] = x.split('\u0001'), par = r.data.find((y) => y.name === c); return par ? { name: sc, parent_id: par.id, sort_order: i + 1 } : null }).filter(Boolean)
      if (rows.length) { const r2 = await sb.from('categories').insert(rows); if (r2.error) throw r2.error }
      await loadCats(); paint(); toast('Categories created from your projects')
    }),
    'cat-rename': (b) => {
      const c = S.cats.find((x) => x.id === b.dataset.id); if (!c) return
      const n = (prompt('New name', c.name) || '').trim(); if (!n || n === c.name) return
      return withBusy(b, async () => {
        const r = await sb.from('categories').update({ name: n }).eq('id', c.id); if (r.error) throw r.error
        const par = c.parent_id ? S.cats.find((x) => x.id === c.parent_id) : null
        const r2 = par ? await sb.from('projects').update({ subcategory: n }).eq('category', par.name).eq('subcategory', c.name) : await sb.from('projects').update({ category: n }).eq('category', c.name)
        if (r2.error) throw r2.error
        await Promise.all([loadCats(), loadProjects()]); paint(); toast('Renamed')
      })
    },
    'cat-del': (b) => {
      const c = S.cats.find((x) => x.id === b.dataset.id); if (!c) return
      const par = c.parent_id ? S.cats.find((x) => x.id === c.parent_id) : null
      if (!confirm(par ? `Delete the sub category "${c.name}"? Its projects stay in "${par.name}".` : `Delete the category "${c.name}" and its sub categories? Its projects stay, but will have no category until you move them.`)) return
      return withBusy(b, async () => {
        const r = await sb.from('categories').delete().eq('id', c.id); if (r.error) throw r.error
        const r2 = par ? await sb.from('projects').update({ subcategory: '' }).eq('category', par.name).eq('subcategory', c.name) : await sb.from('projects').update({ category: '', subcategory: '' }).eq('category', c.name)
        if (r2.error) throw r2.error
        await Promise.all([loadCats(), loadProjects()]); paint(); toast('Deleted')
      })
    },
    'cat-up': (b) => catMove(b, -1), 'cat-down': (b) => catMove(b, 1),
    'rm-gal': (b) => { S.edit.gallery.splice(+b.dataset.i, 1); setGallery() },
    'rm-wire': (b) => { S.edit.wireframes.splice(+b.dataset.i, 1); setWire() },
    'rm-mock': (b) => { S.edit.mockups.splice(+b.dataset.i, 1); setMock() },
    'rm-pimg': () => { S.edit.preview_image = ''; setPimg() },
    'rm-clip': () => { S.edit.thumb_clip_url = ''; setClip() },
    'rm-vid': () => { S.edit.video_url = ''; setVideo() },
    del: (b) => {
      const p = S.projects.find((x) => x.id === b.dataset.id)
      if (!p || !confirm(`Delete "${p.title}"? This cannot be undone.`)) return
      return withBusy(b, async () => { const r = await sb.from('projects').delete().eq('id', p.id); if (r.error) throw r.error; await loadProjects(); paint(); toast('Project deleted') })
    },
    up: (b) => move(+b.dataset.i, -1), down: (b) => move(+b.dataset.i, 1),
    top: (b) => { const a = S.projects, i = +b.dataset.i; if (i <= 0) return; a.unshift(a.splice(i, 1)[0]); return saveOrder().then(() => toast('Moved to the top')) },
    shuffle: () => {
      if (S.projects.length < 2 || !confirm('Shuffle the order of all projects at random? You can move any project back afterwards.')) return
      const a = S.projects; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
      return saveOrder().then(() => toast('Projects shuffled'))
    },
    import: (b) => withBusy(b, async () => {
      const rows = D.projects.map((p, i) => ({ slug: p.slug, title: p.title, category: p.category, summary: p.summary, description: p.description, client: p.client, role: p.role, year: p.year, tools: p.tools, link: p.link, cover_url: p.src, gallery: p.gallery, sort_order: i + 1, published: true }))
      const r = await sb.from('projects').insert(rows); if (r.error) throw r.error
      await loadProjects(); paint(); toast('Projects imported')
    }),
    'l-add': (b) => { const l = b.dataset.l; S.lists[l].push(LISTS[l].blank()); paint() },
    'l-photo-rm': (b) => { S.lists[b.dataset.l][+b.dataset.i].photo = ''; paint() },
    'l-del': (b) => { S.lists[b.dataset.l].splice(+b.dataset.i, 1); paint() },
    'l-up': (b) => lmove(b, -1), 'l-down': (b) => lmove(b, 1),
    'save-content': (b) => withBusy(b, async () => {
      const patch = {}
      for (const [l, cfg] of Object.entries(LISTS)) patch[l] = S.lists[l].filter((x) => (cfg.label(x) || '').trim()).map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])))
      await saveSite(patch); S.lists = null; paint(); toast('Content saved')
    }),
  }
  async function catMove(b, d) {
    const c = S.cats.find((x) => x.id === b.dataset.id); if (!c) return
    const sib = S.cats.filter((x) => (x.parent_id || null) === (c.parent_id || null)), i = sib.indexOf(c), j = i + d
    if (j < 0 || j >= sib.length) return
    ;[sib[i], sib[j]] = [sib[j], sib[i]]
    const ch = []; sib.forEach((x, n) => { if (x.sort_order !== n + 1) { x.sort_order = n + 1; ch.push(x) } })
    paint()
    try { const rs = await Promise.all(ch.map((x) => sb.from('categories').update({ sort_order: x.sort_order }).eq('id', x.id))); const bad = rs.find((r) => r.error); if (bad) throw bad.error } catch (e) { toast(msg(e), true); loadCats().then(paint) }
  }
  function categories() {
    const head = (extra = '') => `<div class="ad-bar"><div><h1 class="ad-h">Categories</h1><p class="ad-mut">Group your projects. A category can have sub categories, for example Product design with Fintech and Gaming UI under it.</p></div>${extra}</div>`
    if (S.catsErr === 'missing') return head() + '<div class="ad-empty"><i class="fa-solid fa-database rv-big" aria-hidden="true"></i><h2 class="ad-h2" style="margin:0">One quick setup step</h2><p class="ad-mut">Open Supabase, go to SQL Editor, paste everything from <b>supabase/site-structure.sql</b> and click Run. Then check again.</p><button class="ab pri" data-act="cat-reload">I have run it, check again</button></div>'
    if (S.catsErr) return head() + `<div class="ad-empty"><p class="ad-mut">${esc(S.catsErr)}</p><button class="ab" data-act="cat-reload">Try again</button></div>`
    const T = tops(), inCat = (p, c, sc) => String(p.category || '').split(',')[0].trim() === c.name && (!sc || p.subcategory === sc.name)
    const moveOpts = (p) => `<select data-move="${esc(p.id)}" aria-label="Move ${esc(p.title)} to another category"><option value="">Move to...</option>${T.map((c) => `<option value="${c.id}:">${esc(c.name)}</option>${subsOf(c.id).map((sc) => `<option value="${c.id}:${sc.id}">${esc(c.name)} / ${esc(sc.name)}</option>`).join('')}`).join('')}<option value="none">No category</option></select>`
    const prow = (p) => `<li><span>${esc(p.title)}${p.subcategory ? `<small>${esc(p.subcategory)}</small>` : ''}</span>${moveOpts(p)}</li>`
    const loose = S.projects.filter((p) => !T.some((c) => inCat(p, c)))
    const addForm = `<form id="cf" class="cat-add" novalidate><input name="name" maxlength="60" placeholder="New category name, for example Product design" aria-label="New category name"><button class="ab pri" type="submit"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add category</button></form>`
    const cards = T.map((c, i) => {
      const ss = subsOf(c.id), mine = S.projects.filter((p) => inCat(p, c))
      return `<section class="ad-card cat-card"><div class="cat-h"><h2 class="ad-h2">${esc(c.name)}<small>${mine.length} ${mine.length === 1 ? 'project' : 'projects'}</small></h2><div class="cat-btns"><button class="ab icon sm" data-act="cat-up" data-id="${c.id}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button><button class="ab icon sm" data-act="cat-down" data-id="${c.id}" aria-label="Move down"${i === T.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button><button class="ab sm" data-act="cat-rename" data-id="${c.id}">Rename</button><button class="ab sm dan" data-act="cat-del" data-id="${c.id}" aria-label="Delete ${esc(c.name)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></div>
<p class="cat-lab">Sub categories</p><div class="rv-chips">${ss.length ? ss.map((sc, k) => `<span class="rv-chip">${esc(sc.name)}<button type="button" class="cx" data-act="cat-up" data-id="${sc.id}" aria-label="Move ${esc(sc.name)} earlier"${k === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button><button type="button" class="cx" data-act="cat-rename" data-id="${sc.id}" aria-label="Rename ${esc(sc.name)}"><i class="fa-solid fa-pen" aria-hidden="true"></i></button><button type="button" class="cx" data-act="cat-del" data-id="${sc.id}" aria-label="Delete ${esc(sc.name)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></span>`).join('') : '<span class="ad-mut">None yet</span>'}</div>
<form class="cat-add sub" data-subf="${c.id}" novalidate><input name="name" maxlength="60" placeholder="Add a sub category, for example Fintech" aria-label="New sub category in ${esc(c.name)}"><button class="ab" type="submit">Add</button></form>
${mine.length ? `<p class="cat-lab">Projects</p><ul class="cat-pl">${mine.map(prow).join('')}</ul>` : ''}</section>`
    }).join('')
    const empty = !T.length ? `<div class="ad-empty"><i class="fa-solid fa-tags rv-big" aria-hidden="true"></i><h2 class="ad-h2" style="margin:0">No categories yet</h2><p class="ad-mut">Add your first one below${S.projects.some((p) => p.category) ? ', or create them from the categories your projects already use' : ''}.</p>${S.projects.some((p) => p.category) ? '<button class="ab pri" data-act="cat-import">Create them from my projects</button>' : ''}</div>` : ''
    const lo = loose.length ? `<section class="ad-card cat-card"><div class="cat-h"><h2 class="ad-h2">Not in a category<small>${loose.length}</small></h2></div><ul class="cat-pl">${loose.map(prow).join('')}</ul></section>` : ''
    return head() + addForm + empty + cards + (T.length ? lo : '')
  }
  async function move(i, d) {
    const a = S.projects, j = i + d
    if (j < 0 || j >= a.length) return
    ;[a[i], a[j]] = [a[j], a[i]]
    return saveOrder()
  }
  async function saveOrder() {
    const a = S.projects, changed = []
    a.forEach((p, n) => { if (p.sort_order !== n + 1) { p.sort_order = n + 1; changed.push(p) } })
    paint()
    try {
      const rs = await Promise.all(changed.map((p) => sb.from('projects').update({ sort_order: p.sort_order }).eq('id', p.id)))
      const bad = rs.find((r) => r.error); if (bad) throw bad.error
    } catch (e) { toast(msg(e), true); loadProjects().then(paint) }
  }
  function lmove(b, d) {
    const a = S.lists[b.dataset.l], i = +b.dataset.i, j = i + d
    if (j < 0 || j >= a.length) return
    ;[a[i], a[j]] = [a[j], a[i]]; paint()
  }
  async function onFile(inp) {
    const t = inp.dataset.up, files = [...inp.files]
    if (!files.length) return
    const box = inp.closest('.ad-up') || inp.closest('.ac-photo'); box.classList.add('busy')
    try {
      if (t === 'avatar') { const url = await upload(files[0], 'avatars', 480); await saveProfile($('#mf')?.elements.name.value.trim() || S.me.name || '', url); paint(); toast('Photo saved'); return }
      if (t === 'lphoto') { const row = S.lists[inp.dataset.l][+inp.dataset.i]; row.photo = await upload(files[0], 'clients'); box.querySelector('.ad-prev').innerHTML = prev(row.photo) }
      else if (t === 'bimg') { syncEdit(); const b = S.edit.blocks[+inp.dataset.bi], urls = []; for (const f of files) urls.push(await upload(f, 'projects')); b.images = ['image', 'split', 'quad'].includes(b.type) ? [urls[0]] : [...(b.images || []), ...urls]; repaintKeep(); return }
      else if (t === 'bscreen') { syncEdit(); const x = S.edit.blocks[+inp.dataset.bi], k = +inp.dataset.slot; x.images = [...(x.images || []), '', ''].slice(0, Math.max(2, (x.images || []).length)); x.images[k] = await upload(files[0], 'projects'); repaintKeep(); return }
      else if (t === 'bitem') { syncEdit(); S.edit.blocks[+inp.dataset.bi].items[+inp.dataset.ii].image = await upload(files[0], 'projects'); repaintKeep(); return }
      else if (t === 'bvid') { const f = files[0]; if (!/^video\/(mp4|webm)$/.test(f.type)) throw new Error('Choose an MP4 or WebM video.'); if (f.size > 40 * 1024 * 1024) throw new Error('That video is over 40 MB. Compress it first.'); syncEdit(); S.edit.blocks[+inp.dataset.bi].video = await upload(f, 'video'); repaintKeep(); return }
      else if (t === 'pimg') { S.edit.preview_image = await upload(files[0], 'projects'); setPimg() }
      else if (t === 'cover') { S.edit.cover_url = await upload(files[0], 'projects'); setCover() }
      else if (t === 'clip') { const f = files[0]; if (!/^video\/(mp4|webm)$/.test(f.type)) throw new Error('Choose an MP4 or WebM video.'); if (f.size > 40 * 1024 * 1024) throw new Error('That video is over 40 MB. Compress it first.'); S.edit.thumb_clip_url = await upload(f, 'video'); setClip() }
      else if (t === 'video') { const f = files[0]; if (!/^video\/(mp4|webm)$/.test(f.type)) throw new Error('Choose an MP4 or WebM video.'); if (f.size > 40 * 1024 * 1024) throw new Error('That video is over 40 MB. Compress it first.'); S.edit.video_url = await upload(f, 'video'); setVideo() }
      else if (t === 'wireframes') { for (const f of files) S.edit.wireframes.push(await upload(f, 'projects')); setWire() }
      else if (t === 'mockups') { for (const f of files) S.edit.mockups.push(await upload(f, 'projects')); setMock() }
      else if (t === 'gallery') { for (const f of files) S.edit.gallery.push(await upload(f, 'projects')); setGallery() }
      else { S.imgs[t] = await upload(files[0], 'site'); setSiteImg(t) }
    } catch (e) { toast(msg(e), true) }
    box.classList.remove('busy'); inp.value = ''
  }

  addEventListener('resize', () => { if (S.view === 'invoice') fitInv() })
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && b.closest('summary')) e.preventDefault(); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b) })
  let dragI = null
  app.addEventListener('dragstart', (e) => { const li = e.target.closest && e.target.closest('li[data-pi]'); if (!li) return; dragI = +li.dataset.pi; li.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragI)) } catch (x) {} })
  app.addEventListener('dragend', () => { dragI = null; app.querySelectorAll('li[data-pi]').forEach((l) => l.classList.remove('drag', 'over')) })
  app.addEventListener('dragover', (e) => { const li = e.target.closest && e.target.closest('li[data-pi]'); if (!li || dragI === null) return; e.preventDefault(); app.querySelectorAll('li.over').forEach((l) => l !== li && l.classList.remove('over')); li.classList.add('over') })
  app.addEventListener('drop', (e) => {
    const li = e.target.closest && e.target.closest('li[data-pi]'); if (!li || dragI === null) return
    e.preventDefault(); const to = +li.dataset.pi, from = dragI; dragI = null
    if (from === to) return paint()
    const a = S.projects; a.splice(to, 0, a.splice(from, 1)[0]); saveOrder().then(() => toast('Order saved'))
  })
  app.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.bd !== undefined && S.edit && S.edit.blocks[+d.dataset.bd]) S.edit.blocks[+d.dataset.bd]._open = d.open }, true)
  function setInv(t) {
    const p = t.dataset.inv.split('.'), last = p.pop(); let o = S.inv
    for (const k of p) o = o[k]
    o[last] = t.value
    const w = $('#iv-fit'); if (w) { w.innerHTML = invoiceHTML(S.inv); fitInv() }
    invSave()
  }
  app.addEventListener('change', (e) => {
    if (e.target.dataset.inv === 'cur' || e.target.dataset.inv === 'status') { setInv(e.target); return }
    if (e.target.dataset.invFill !== undefined) {
      const x = (S.fin || []).find((r) => String(r.id) === e.target.value)
      if (x) { S.inv.to.name = x.client || S.inv.to.name; S.inv.items = [{ d: x.title, q: 1, r: x.amount }]; S.inv.cur = x.currency || S.inv.cur; S.inv.status = 'unpaid'; paint() }
      return
    }
    const t = e.target
    if (t.matches('input[type=file]')) return onFile(t)
    if (t.dataset.bf !== undefined && S.edit) { const b = S.edit.blocks[+t.dataset.bf]; if (b) b[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.dataset.k === 'cols' ? +t.value : t.value; return }
    if (t.dataset.bt !== undefined) { syncEdit(); const b = S.edit.blocks[+t.dataset.bt]; b.type = t.value; if (t.value === 'image') b.images = (b.images || []).slice(0, 1); repaintKeep(); return }
    if (t.dataset.catsel !== undefined) { const sub = t.form.elements.subcategory; if (sub) sub.innerHTML = subOpts(t.value, ''); return }
    if (t.dataset.move) {
      const p = S.projects.find((x) => x.id === t.dataset.move), v = t.value; if (!p || !v) return
      const [cid, sid] = v === 'none' ? ['', ''] : v.split(':'), c = S.cats.find((x) => x.id === cid), sc = S.cats.find((x) => x.id === sid)
      return withBusy(t, async () => { const r = await sb.from('projects').update({ category: c ? c.name : '', subcategory: sc ? sc.name : '' }).eq('id', p.id); if (r.error) throw r.error; await loadProjects(); paint(); toast('Project moved') })
    }
    if (t.dataset.tm === 'role') { const own = t.value === 'owner'; app.querySelectorAll('#tm-perms input[name=perm]').forEach((c) => { c.disabled = own; if (own) c.checked = true }); return }
    if (t.dataset.rev) { const k = t.dataset.rev; S.rev[k] = k === 'y' ? +t.value : k === 'm' ? (t.value === 'all' ? 'all' : +t.value) : t.value; paint() }
    if (t.name === 'project_id' && t.form?.id === 'ff') {
      const p = S.projects.find((x) => x.id === t.value); if (!p) return
      const f = t.form.elements; if (!f.title.value) f.title.value = p.title; if (!f.client.value) f.client.value = p.client || ''; if (!f.tools.value) f.tools.value = (p.tools || []).join(', ')
    }
  })
  app.addEventListener('input', (e) => {
    const t = e.target
    if (t.dataset.inv) { setInv(t); return }
    if (t.dataset.b !== undefined && S.edit) { const b = S.edit.blocks[+t.dataset.b]; if (b) { if (t.dataset.it !== undefined) b.items[+t.dataset.it][t.dataset.k] = t.value; else b[t.dataset.k] = t.value } }
    if (t.dataset.l) {
      const row = S.lists[t.dataset.l][+t.dataset.i]; row[t.dataset.k] = t.value
      if (t.dataset.l === 'tools' && t.dataset.k === 'name' && (!row.logo || row.logo === 'none') && autoLogo(t.value)) { row.logo = autoLogo(t.value); const sel = t.closest('.ad-rep').querySelector('select'); if (sel) sel.value = row.logo }
    }
    if (t.name === 'title' && S.edit?.fresh) { const s = t.form.elements.slug; if (!s.dataset.touched) s.value = slugify(t.value) }
    if (t.name === 'slug') t.dataset.touched = '1'
  })
  app.addEventListener('submit', (e) => {
    e.preventDefault()
    const f = e.target
    if (f.id === 'lf') return doLogin(f)
    if (f.id === 'cf') return withBusy(f.querySelector('[type=submit]'), async () => {
      const name = f.elements.name.value.trim(); if (!name) throw new Error('Type a category name first.')
      const r = await sb.from('categories').insert({ name, sort_order: tops().length + 1 }); if (r.error) throw r.error
      await loadCats(); paint(); toast('Category added')
    })
    if (f.dataset.subf) return withBusy(f.querySelector('[type=submit]'), async () => {
      const name = f.elements.name.value.trim(); if (!name) throw new Error('Type a sub category name first.')
      const r = await sb.from('categories').insert({ name, parent_id: f.dataset.subf, sort_order: subsOf(f.dataset.subf).length + 1 }); if (r.error) throw r.error
      await loadCats(); paint(); toast('Sub category added')
    })
    if (f.id === 'pf') return withBusy(f.querySelector('[type=submit]'), () => saveProject(f))
    if (f.id === 'af') return withBusy(f.querySelector('[type=submit]'), () => saveAbout(f))
    if (f.id === 'mf') return withBusy(f.querySelector('[type=submit]'), async () => { await saveProfile(f.elements.name.value.trim(), S.me.avatar_url || ''); paint(); toast('Profile saved') })
    if (f.id === 'pw2') return withBusy(f.querySelector('[type=submit]'), () => savePw(f))
    if (f.id === 'tf') return withBusy(f.querySelector('[type=submit]'), () => saveTeam(f))
    if (f.id === 'rf') return withBusy(f.querySelector('[type=submit]'), async () => {
      const nw = f.elements.nw.value
      if (nw.length < 8) throw new Error('Use at least 8 characters.')
      if (nw !== f.elements.cf.value) throw new Error('The passwords do not match.')
      const r = await sb.auth.updateUser({ password: nw }); if (r.error) throw r.error
      S.recover = false; history.replaceState(null, '', location.pathname); toast('Password saved'); boot()
    })
    if (f.id === 'ff') return withBusy(f.querySelector('[type=submit]'), () => saveFin(f))
  })
  async function doLogin(f) {
    const b = f.querySelector('[type=submit]'), er = $('#lerr'), lab = b.querySelector('span'), m = S.lmode, was = lab.textContent
    const email = f.elements.email.value.trim(), pw = f.elements.password ? f.elements.password.value : ''
    er.className = 'ad-err'
    const fail = (t) => { er.textContent = t; b.disabled = false; lab.textContent = was }
    if (!email || (m !== 'reset' && !pw)) { er.textContent = m === 'reset' ? 'Enter your email.' : 'Enter your email and password.'; return }
    if (m === 'up' && (pw.length < 8 || pw !== f.elements.confirm.value)) { er.textContent = pw.length < 8 ? 'Use at least 8 characters.' : 'The passwords do not match.'; return }
    b.disabled = true; lab.textContent = 'Please wait...'; er.textContent = ''
    const back = location.origin + location.pathname
    if (m === 'reset') {
      const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: back })
      if (r.error) return fail(r.error.message)
      er.className = 'ad-err ok'; er.textContent = 'If that email has an account, a reset link is on its way.'; b.disabled = false; lab.textContent = was; return
    }
    if (m === 'up') {
      const r = await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: back } })
      if (r.error) return fail(r.error.message)
      if (r.data?.session) return
      S.lmode = 'in'; paint(); const e2 = $('#lerr'); e2.className = 'ad-err ok'; e2.textContent = 'Account created. Open the email we sent, confirm it, then sign in.'; return
    }
    const r = await sb.auth.signInWithPassword({ email, password: pw })
    if (r.error) fail(/invalid/i.test(r.error.message) ? 'Wrong email or password.' : r.error.message)
  }
  async function saveProject(f) {
    const v = (n) => f.elements[n].value.trim(), e = S.edit
    const row = { title: v('title'), slug: slugify(v('slug') || v('title')), category: v('category'), summary: v('summary'), description: v('description'), client: v('client'), role: v('role'), year: v('year'), tools: v('tools').split(',').map((s) => s.trim()).filter(Boolean), link: v('link'), cover_url: e.cover_url || '', gallery: e.gallery, video_url: e.video_url || '', thumb_clip_url: e.thumb_clip_url || '', show_video: f.elements.show_video.checked, video_first: f.elements.video_first.checked, preview_image: e.preview_image || '', mockups: e.mockups || [], wireframes: e.wireframes || [], problem: v('problem'), approach: v('approach'), process: v('process'), results: v('results'), quote: v('quote'), quote_name: v('quote_name'), quote_role: v('quote_role'), subcategory: f.elements.subcategory ? v('subcategory') : '', featured: f.elements.featured.checked, thumb_video: f.elements.thumb_video.checked, blocks: (e.blocks || []).map((b) => (b.type === 'std' ? { type: 'std', key: b.key, off: !!b.off } : { type: b.type || 'text', title: (b.title || '').trim(), intro: (b.intro || '').trim(), text: (b.text || '').trim(), images: b.type === 'screens' ? [(b.images || [])[0] || '', (b.images || [])[1] || ''].filter((u, k, a) => a.some(Boolean)) : (b.images || []).filter(Boolean), video: b.video || '', items: (b.items || []).map((x) => ({ title: (x.title || '').trim(), text: (x.text || '').trim(), image: x.image || '' })).filter((x) => x.title || x.text || x.image), side: b.side === 'left' ? 'left' : 'right', cols: +b.cols || 0, style: b.style === 'panel' ? 'panel' : 'plain', numbered: !!b.numbered, off: !!b.off })).filter((b) => b.type === 'std' || b.title || b.intro || b.text || b.images.length || b.video || b.items.length), seo_title: v('seo_title'), seo_description: v('seo_description'), published: f.elements.published.checked, updated_at: new Date().toISOString() }
    if (!row.title) throw new Error('Add a title.')
    if (!row.slug) throw new Error('Add a page address.')
    if (!row.cover_url) throw new Error('Add a cover image.')
    if (row.link && !isUrl(row.link)) throw new Error('The case study link must start with http:// or https://')
    if (S.projects.some((p) => p.slug === row.slug && p.id !== e.id)) throw new Error('Another project already uses that page address. Change it.')
    let r
    if (e.id) r = await sb.from('projects').update(row).eq('id', e.id)
    else { row.sort_order = S.projects.length ? Math.min(...S.projects.map((p) => p.sort_order)) - 1 : 1; r = await sb.from('projects').insert(row) }
    if (r.error) throw (/column|schema cache/i.test(r.error.message || '') ? new Error('Your database needs one update first. Open Supabase, go to SQL Editor, paste everything from supabase/site-structure.sql, click Run, then save again.') : r.error)
    await loadProjects(); S.edit = null; paint(); scrollTo(0, 0); toast('Project saved')
  }
  async function saveAbout(f) {
    const el = f.elements, patch = {}
    ;['name', 'brand', 'role', 'roles', 'location', 'phone', 'email', 'heroTitle', 'heroText', 'about', 'aboutLong', 'contactTitle', 'contactText', 'contactName', 'contactEmail', 'contactMessage', 'contactButton', 'contactSuccess'].forEach((k) => { if (el[k]) patch[k] = el[k].value.trim() })
    if (el.soc_behance) { patch.socials = {}; SOCIALS.forEach(([k]) => { patch.socials[k] = cleanSoc(k, el['soc_' + k].value) }) }
    if (el.seo_home_title) { patch.seo = {}; SEO_PAGES.forEach(([k]) => { const t = el['seo_' + k + '_title'].value.trim(), d = el['seo_' + k + '_description'].value.trim(); if (t || d) patch.seo[k] = { title: t, description: d } }) }
    if (f.dataset.kind === 'about' && S.imgs) Object.assign(patch, S.imgs)
    await saveSite(patch); toast('Saved. The website now shows your changes.')
  }

  const onUser = (u) => { if ((u?.id || null) === (S.user?.id || null)) { if (S.recover) paint(); return } S.user = u; S.view = 'overview'; S.edit = null; if (!u) { S.recover = false; S.lmode = 'in' }; if (u) setTimeout(boot, 0); else paint() }
  sb.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY') S.recover = true; onUser(session?.user || null) })
  sb.auth.getSession().then(({ data }) => { onUser(data.session?.user || null); if (!data.session) paint() })
})()
