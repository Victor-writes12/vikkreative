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

  const S = { user: null, view: 'overview', projects: [], site: {}, edit: null, lists: null, imgs: null, loading: false, me: null, noAccess: false, team: null, teamEdit: null, recover: false, lmode: 'in', inv: null, fin: null, finErr: '', finEdit: null, finBusy: false, rev: { y: new Date().getFullYear(), m: 'all', c: '', set: false } }
  const PERMS = [['projects', 'Projects', 'Add, edit and remove projects'], ['revenue', 'Revenue', 'See and edit revenue and invoices'], ['about', 'About', 'Edit the about page and contact details'], ['content', 'Content', 'Edit tools, services and testimonials']]
  const SET = [['team', 'Team', 'fa-user-group'], ['account', 'Account', 'fa-circle-user']]
  const can = (p) => !!S.me && (S.me.role === 'owner' || S.me.perms.includes(p))
  const avatar = (m, cls = '') => (m && m.avatar_url ? `<img class="av ${cls}" src="${esc(m.avatar_url)}" alt="">` : `<span class="av ${cls}">${esc(String((m && (m.name || m.email)) || '?').trim().charAt(0).toUpperCase())}</span>`)
  const NAV = [['overview', 'Overview', 'fa-gauge'], ['projects', 'Projects', 'fa-layer-group'], ['revenue', 'Revenue', 'fa-chart-line'], ['invoice', 'Invoices', 'fa-file-invoice'], ['about', 'About', 'fa-user'], ['content', 'Content', 'fa-sliders']]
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
  async function boot() {
    S.loading = true; S.fin = null; S.finBusy = false; paint()
    try {
      await loadMe()
      if (S.noAccess) { S.loading = false; paint(); return }
      await loadProjects()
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
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) throw new Error('Use a PNG, JPG or WebP image.')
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
    const isVideo = /^video\//.test(file.type), isSvg = file.type === 'image/svg+xml'
    if (isSvg && file.size > 2 * 1024 * 1024) throw new Error('That SVG is over 2 MB. Export a simpler one.')
    const blob = isVideo || isSvg ? file : await toWebp(file, maxW), ext = isSvg ? 'svg' : isVideo ? (file.type === 'video/webm' ? 'webm' : 'mp4') : blob.type === 'image/webp' ? 'webp' : (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const r = await sb.storage.from('portfolio').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
    if (r.error) throw r.error
    return sb.storage.from('portfolio').getPublicUrl(path).data.publicUrl
  }

  const field = (label, inner, hint) => `<label class="af">${label}${inner}${hint ? `<small>${hint}</small>` : ''}</label>`
  const input = (name, val = '', extra = '') => `<input name="${name}" value="${esc(val)}" ${extra}>`
  const area = (name, val = '', rows = 4, extra = '') => `<textarea name="${name}" rows="${rows}" ${extra}>${esc(val)}</textarea>`
  const prev = (u) => (u ? `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""></div>` : '<span class="ad-none">No image yet</span>')
  const uploader = (label, id, target, multiple) => `<div class="ad-up"><b>${label}</b><div class="ad-prev" id="${id}"></div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> ${multiple ? 'Add images' : 'Choose image'}<input type="file" accept="image/png,image/jpeg,image/webp" data-up="${target}" ${multiple ? 'multiple' : ''}></label></div>`

  const vprev = (u) => (u ? `<div class="pv wide"><video src="${esc(imgSrc(u))}" muted controls playsinline preload="metadata"></video><button type="button" data-act="rm-vid" aria-label="Remove video"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>` : '<span class="ad-none">No video yet</span>')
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
  const navBtns = (list, c) => list.map(([v, l, i]) => `<button${c ? ` class="${c}"` : ''} data-act="nav" data-v="${v}"${S.view === v ? ' aria-current="page"' : ''}><i class="fa-solid ${i}" aria-hidden="true"></i>${l}</button>`).join('')
  function shell(inner) {
    const cur = (NAV.concat(SET).find(([v]) => v === S.view) || NAV[0])[1]
    const mark = esc(String(D.brand || 'V').trim().charAt(0).toUpperCase())
    return `<div class="ad-app"><aside class="ad-side"><a class="ad-brand" href="../"><i>${mark}</i><span>${esc(D.brand)}<small>Admin</small></span></a>
<nav class="ad-nav" aria-label="Admin"><p class="ad-nav-h">Manage</p>${navBtns(NAV.filter(([v]) => v === 'overview' || can(v === 'invoice' ? 'revenue' : v)), '')}${S.me ? `<p class="ad-nav-h set">Settings</p>${navBtns(SET.filter(([v]) => v !== 'team' || S.me.role === 'owner'), 'set')}` : ''}</nav>
<div class="ad-side-foot"><a href="../" target="_blank" rel="noreferrer"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>View site</a><button data-act="logout"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>Sign out</button></div></aside>
<div class="ad-wrap"><header class="ad-top"><a class="ad-brand m" href="../"><i>${mark}</i></a><span class="ad-crumb">Dashboard / <b>${cur}</b></span><div class="ad-acts"><button class="ad-me-t" data-act="nav" data-v="account" aria-label="Your account">${avatar(S.me, 'sm')}</button><a class="ab" href="../" target="_blank" rel="noreferrer" aria-label="View site"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i><span>View site</span></a><button class="ab" data-act="logout" aria-label="Sign out"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i><span>Sign out</span></button></div></header>
<main class="ad-main">${inner}</main></div></div>`
  }
  function overview() {
    const pub = S.projects.filter((p) => p.published).length, recent = S.projects.slice(0, 5)
    const rows = recent.length
      ? `<ul class="ad-list">${recent.map((p) => `<li class="ad-item"><img class="ad-th" src="${esc(imgSrc(p.cover_url))}" alt=""><div class="ad-meta"><b>${esc(p.title)}</b><span>${esc(p.category || '')}</span>${p.published ? '<em class="badge ok">Live</em>' : '<em class="badge">Draft</em>'}</div><div class="ad-ctl"><button class="ab sm" data-act="edit" data-id="${esc(p.id)}"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit</button></div></li>`).join('')}</ul>`
      : `<div class="ad-empty"><p class="ad-mut">No projects yet.</p><button class="ab pri" data-act="new">Add your first project</button></div>`
    return `<div class="ad-bar"><div><h1 class="ad-h">Overview</h1></div><div class="ad-actions">${can('about') ? '<button class="ab" data-act="nav" data-v="about"><i class="fa-solid fa-user" aria-hidden="true"></i> Edit about</button>' : ''}${can('projects') ? '<button class="ab pri" data-act="new"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add project</button>' : ''}</div></div>
<div class="ad-stats"><div class="ad-stat r"><i class="fa-solid fa-layer-group" aria-hidden="true"></i><div><b>${S.projects.length}</b><span>Projects</span></div></div><div class="ad-stat g"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><div><b>${pub}</b><span>Live</span></div></div><div class="ad-stat y"><i class="fa-solid fa-file-pen" aria-hidden="true"></i><div><b>${S.projects.length - pub}</b><span>Drafts</span></div></div></div>
<div class="ad-bar" style="margin-top:2rem"><h2 class="ad-h2" style="margin:0">Recent projects</h2><button class="ab sm" data-act="nav" data-v="projects">View all</button></div>${rows}
`
  }
  function projects() {
    if (S.edit) return projectForm()
    const list = S.projects.length
      ? `<ul class="ad-list">${S.projects.map((p, i) => `<li class="ad-item"><img class="ad-th" src="${esc(imgSrc(p.cover_url))}" alt=""><div class="ad-meta"><b>${esc(p.title)}</b><span>${esc(p.category || '')}</span>${p.published ? '<em class="badge ok">Live</em>' : '<em class="badge">Draft</em>'}</div><div class="ad-ctl"><button class="ab icon sm" data-act="up" data-i="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button><button class="ab icon sm" data-act="down" data-i="${i}" aria-label="Move down"${i === S.projects.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button><button class="ab sm" data-act="edit" data-id="${esc(p.id)}"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit</button><button class="ab dan icon sm" data-act="del" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.title)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></li>`).join('')}</ul>`
      : `<div class="ad-empty"><p class="ad-mut">No projects in the database yet. The website is currently showing the ${D.projects.length} starter projects from js/content.js.</p><button class="ab pri" data-act="import">Import the ${D.projects.length} current projects</button><button class="ab" data-act="new">Add a new project instead</button></div>`
    return `<div class="ad-bar"><h1 class="ad-h">Projects</h1><button class="ab pri" data-act="new"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add project</button></div>${list}`
  }
  function projectForm() {
    const e = S.edit, cats = [...new Set(['Brand identity', 'Web design', 'Mobile app', 'E-commerce', 'Product design', ...S.projects.map((p) => p.category).filter(Boolean)])]
    return `<div class="ad-bar"><h1 class="ad-h">${e.id ? 'Edit project' : 'New project'}</h1><button class="ab" data-act="cancel">Back to projects</button></div>
<form id="pf" class="ad-form" novalidate>
<section class="ad-sec"><h3>Basic details</h3>${field('Title', input('title', e.title, 'required maxlength="80"'))}
${field('Page address', input('slug', e.slug, 'maxlength="60" autocapitalize="off"'), 'Used in the link: yoursite.com/project?p=this-part. Changing it later breaks old links.')}
${field('Category', input('category', e.category, 'list="cats" maxlength="60"') + `<datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>`, 'Separate several with commas.')}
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
<section class="ad-sec"><h3>Media</h3>${uploader('Cover image', 'prev-cover', 'cover')}<p class="ad-mut" style="margin:-.5rem 0 1.1rem">Landscape, about 4:3.</p>
${vuploader('Preview video (optional)', 'prev-vid', 'video')}<p class="ad-mut" style="margin:-.5rem 0 1.1rem">MP4 or WebM, under 40 MB.</p>
${uploader('Wireframes (optional)', 'prev-wire', 'wireframes', true)}
${uploader('Mockups (optional)', 'prev-mock', 'mockups', true)}
${uploader('Gallery images (optional)', 'prev-gal', 'gallery', true)}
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
  function about() {
    const g = (k) => S.site[k] || D[k] || ''
    if (!S.imgs) S.imgs = { portraitSrc: g('portraitSrc'), heroSrc: g('heroSrc') }
    return `<div class="ad-bar"><h1 class="ad-h">About and home page</h1></div>
<form id="af" class="ad-form" novalidate>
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
  function content() {
    if (!S.lists) {
      S.lists = {}
      for (const k of Object.keys(LISTS)) S.lists[k] = (Array.isArray(S.site[k]) ? S.site[k] : D[k] || []).map((x) => ({ ...x }))
      S.lists.tools.forEach((t) => { if (!t.logo) t.logo = autoLogo(t.name) || 'none' })
    }
    const logoSel = (l, i, v) => `<select data-l="${l}" data-i="${i}" data-k="logo"><option value="none"${v === 'none' ? ' selected' : ''}>Letters only</option><optgroup label="Tool logos">${Object.keys(LOGOS).map((k) => `<option value="${k}"${v === k ? ' selected' : ''}>${cap(k)}</option>`).join('')}</optgroup><optgroup label="Skill icons">${Object.keys(ICONS).map((k) => `<option value="${k}"${v === k ? ' selected' : ''}>${cap(k)}</option>`).join('')}</optgroup></select>`
    return `<div class="ad-bar"><h1 class="ad-h">Content</h1></div>` + Object.entries(LISTS).map(([l, cfg], n) => `<details class="ad-det"${n === 0 ? ' open' : ''}><summary>${cfg.title}<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary><div>${cfg.note ? `<p class="ad-mut" style="margin-bottom:1rem">${cfg.note}</p>` : ''}${S.lists[l].map((x, i) => `<div class="ad-rep">${cfg.photo ? `<div class="ad-up"><b>Client picture or logo</b><div class="ad-prev">${prev(x.photo)}</div><label class="ad-file"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Choose picture<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-up="lphoto" data-l="${l}" data-i="${i}"></label>${x.photo ? `<button class="ab sm" type="button" data-act="l-photo-rm" data-l="${l}" data-i="${i}">Remove picture</button>` : ''}</div><p class="ad-mut" style="margin:-.5rem 0 1.1rem">PNG, JPG, WebP or SVG. Square, about 800 x 800 pixels.</p>` : ''}${cfg.fields.map(([k, lab, t]) => field(lab, t === 'textarea' ? `<textarea rows="3" data-l="${l}" data-i="${i}" data-k="${k}">${esc(x[k])}</textarea>` : t === 'logo' ? logoSel(l, i, x[k] || 'none') : `<input data-l="${l}" data-i="${i}" data-k="${k}" value="${esc(x[k])}">`)).join('')}<div class="ad-repctl"><button class="ab icon sm" type="button" data-act="l-up" data-l="${l}" data-i="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button><button class="ab icon sm" type="button" data-act="l-down" data-l="${l}" data-i="${i}" aria-label="Move down"${i === S.lists[l].length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button><button class="ab dan icon sm" type="button" data-act="l-del" data-l="${l}" data-i="${i}" aria-label="Remove"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div></div>`).join('')}<button class="ab sm" type="button" data-act="l-add" data-l="${l}"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${cfg.add}</button></div></details>`).join('') + `<div class="ad-foot"><button class="ab pri" data-act="save-content">Save content</button></div>`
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
    if (S.me && S.view !== 'overview' && S.view !== 'account' && !(S.view === 'team' ? S.me.role === 'owner' : can(S.view === 'invoice' ? 'revenue' : S.view))) S.view = 'overview'
    if (S.view === 'invoice' && !S.inv) S.inv = newInv()
    const view = S.loading ? '<p class="ad-mut">Loading...</p>' : S.view === 'projects' ? projects() : S.view === 'revenue' ? revenue() : S.view === 'about' ? about() : S.view === 'content' ? content() : S.view === 'invoice' ? invoice() : S.view === 'account' ? account() : S.view === 'team' ? team() : overview()
    app.innerHTML = shell(view)
    if (S.view === 'invoice') fitInv()
    if (S.view === 'invoice' && S.fin === null && !S.finBusy && !S.loading) loadFin()
    if (S.view === 'team' && S.team === null && !S.me.legacy && !S.loading) loadTeam()
    if (S.view === 'revenue' && S.fin === null && !S.finBusy && !S.loading) loadFin()
    if (S.view === 'projects' && S.edit) { setCover(); setGallery(); setMock(); setWire(); setVideo() }
    if (S.view === 'about' && S.imgs) Object.keys(S.imgs).forEach(setSiteImg)
  }
  const setCover = () => { const e = $('#prev-cover'); if (e) e.innerHTML = prev(S.edit.cover_url) }
  const setGallery = () => { const e = $('#prev-gal'); if (e) e.innerHTML = S.edit.gallery.length ? S.edit.gallery.map((u, i) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="rm-gal" data-i="${i}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No images</span>' }
  const setMock = () => { const e = $('#prev-mock'); if (e) e.innerHTML = S.edit.mockups.length ? S.edit.mockups.map((u, i) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="rm-mock" data-i="${i}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No images</span>' }
  const setWire = () => { const e = $('#prev-wire'); if (e) e.innerHTML = S.edit.wireframes.length ? S.edit.wireframes.map((u, i) => `<div class="pv"><img src="${esc(imgSrc(u))}" alt=""><button type="button" data-act="rm-wire" data-i="${i}" aria-label="Remove image"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('') : '<span class="ad-none">No images</span>' }
  const setVideo = () => { const e = $('#prev-vid'); if (e) e.innerHTML = vprev(S.edit.video_url) }
  const setSiteImg = (k) => { const e = $('#prev-' + k); if (e) e.innerHTML = prev(S.imgs[k]) }

  const withBusy = async (btn, fn) => {
    if (btn) btn.disabled = true
    try { await fn() } catch (e) { toast(msg(e), true) } finally { if (btn && btn.isConnected) btn.disabled = false }
  }
  const ACT = {
    nav: (b) => { S.view = b.dataset.v; S.edit = null; paint(); scrollTo(0, 0) },
    logout: () => sb.auth.signOut(),
    pw: (b) => { const i = b.parentElement.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.innerHTML = `<i class="fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>` },
    new: () => { S.view = 'projects'; S.edit = { slug: '', title: '', category: '', summary: '', description: '', client: '', role: '', year: '', tools: [], link: '', cover_url: '', gallery: [], video_url: '', mockups: [], wireframes: [], problem: '', approach: '', results: '', process: '', quote: '', quote_name: '', quote_role: '', published: true, fresh: true }; paint(); scrollTo(0, 0) },
    edit: (b) => { const p = S.projects.find((x) => x.id === b.dataset.id); if (p) { S.view = 'projects'; S.edit = { ...p, tools: [...(p.tools || [])], gallery: [...(p.gallery || [])], mockups: [...(p.mockups || [])], wireframes: [...(p.wireframes || [])], video_url: p.video_url || '', problem: p.problem || '', approach: p.approach || '', results: p.results || '', process: p.process || '', quote: p.quote || '', quote_name: p.quote_name || '', quote_role: p.quote_role || '' }; paint(); scrollTo(0, 0) } },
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
    'rm-gal': (b) => { S.edit.gallery.splice(+b.dataset.i, 1); setGallery() },
    'rm-wire': (b) => { S.edit.wireframes.splice(+b.dataset.i, 1); setWire() },
    'rm-mock': (b) => { S.edit.mockups.splice(+b.dataset.i, 1); setMock() },
    'rm-vid': () => { S.edit.video_url = ''; setVideo() },
    del: (b) => {
      const p = S.projects.find((x) => x.id === b.dataset.id)
      if (!p || !confirm(`Delete "${p.title}"? This cannot be undone.`)) return
      return withBusy(b, async () => { const r = await sb.from('projects').delete().eq('id', p.id); if (r.error) throw r.error; await loadProjects(); paint(); toast('Project deleted') })
    },
    up: (b) => move(+b.dataset.i, -1), down: (b) => move(+b.dataset.i, 1),
    import: (b) => withBusy(b, async () => {
      const rows = D.projects.map((p, i) => ({ slug: p.slug, title: p.title, category: p.category, summary: p.summary, description: p.description, client: p.client, role: p.role, year: p.year, tools: p.tools, link: p.link, cover_url: p.src, gallery: p.gallery, sort_order: i + 1, published: true }))
      const r = await sb.from('projects').insert(rows); if (r.error) throw r.error
      await loadProjects(); paint(); toast('Projects imported')
    }),
    'l-add': (b) => { const l = b.dataset.l; S.lists[l].push(LISTS[l].blank()); paint() },
    'l-photo-rm': (b) => { S.lists[b.dataset.l][+b.dataset.i].photo = ''; paint(); document.querySelectorAll('.ad-det')[3]?.setAttribute('open', '') },
    'l-del': (b) => { S.lists[b.dataset.l].splice(+b.dataset.i, 1); paint() },
    'l-up': (b) => lmove(b, -1), 'l-down': (b) => lmove(b, 1),
    'save-content': (b) => withBusy(b, async () => {
      const patch = {}
      for (const [l, cfg] of Object.entries(LISTS)) patch[l] = S.lists[l].filter((x) => (cfg.label(x) || '').trim()).map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])))
      await saveSite(patch); S.lists = null; paint(); toast('Content saved')
    }),
  }
  async function move(i, d) {
    const a = S.projects, j = i + d
    if (j < 0 || j >= a.length) return
    ;[a[i], a[j]] = [a[j], a[i]]
    const changed = []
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
      else if (t === 'cover') { S.edit.cover_url = await upload(files[0], 'projects'); setCover() }
      else if (t === 'video') { const f = files[0]; if (!/^video\/(mp4|webm)$/.test(f.type)) throw new Error('Choose an MP4 or WebM video.'); if (f.size > 40 * 1024 * 1024) throw new Error('That video is over 40 MB. Compress it first.'); S.edit.video_url = await upload(f, 'video'); setVideo() }
      else if (t === 'wireframes') { for (const f of files) S.edit.wireframes.push(await upload(f, 'projects')); setWire() }
      else if (t === 'mockups') { for (const f of files) S.edit.mockups.push(await upload(f, 'projects')); setMock() }
      else if (t === 'gallery') { for (const f of files) S.edit.gallery.push(await upload(f, 'projects')); setGallery() }
      else { S.imgs[t] = await upload(files[0], 'site'); setSiteImg(t) }
    } catch (e) { toast(msg(e), true) }
    box.classList.remove('busy'); inp.value = ''
  }

  addEventListener('resize', () => { if (S.view === 'invoice') fitInv() })
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b) })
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
    const row = { title: v('title'), slug: slugify(v('slug') || v('title')), category: v('category'), summary: v('summary'), description: v('description'), client: v('client'), role: v('role'), year: v('year'), tools: v('tools').split(',').map((s) => s.trim()).filter(Boolean), link: v('link'), cover_url: e.cover_url || '', gallery: e.gallery, video_url: e.video_url || '', mockups: e.mockups || [], wireframes: e.wireframes || [], problem: v('problem'), approach: v('approach'), process: v('process'), results: v('results'), quote: v('quote'), quote_name: v('quote_name'), quote_role: v('quote_role'), published: f.elements.published.checked, updated_at: new Date().toISOString() }
    if (!row.title) throw new Error('Add a title.')
    if (!row.slug) throw new Error('Add a page address.')
    if (!row.cover_url) throw new Error('Add a cover image.')
    if (row.link && !isUrl(row.link)) throw new Error('The case study link must start with http:// or https://')
    if (S.projects.some((p) => p.slug === row.slug && p.id !== e.id)) throw new Error('Another project already uses that page address. Change it.')
    let r
    if (e.id) r = await sb.from('projects').update(row).eq('id', e.id)
    else { row.sort_order = S.projects.length ? Math.min(...S.projects.map((p) => p.sort_order)) - 1 : 1; r = await sb.from('projects').insert(row) }
    if (r.error) throw r.error
    await loadProjects(); S.edit = null; paint(); scrollTo(0, 0); toast('Project saved')
  }
  async function saveAbout(f) {
    const v = (n) => f.elements[n].value.trim(), patch = {}
    ;['name', 'brand', 'role', 'roles', 'location', 'phone', 'email', 'heroTitle', 'heroText', 'about', 'aboutLong'].forEach((k) => (patch[k] = v(k)))
    Object.assign(patch, S.imgs)
    await saveSite(patch); toast('Saved. The website now shows your changes.')
  }

  const onUser = (u) => { if ((u?.id || null) === (S.user?.id || null)) { if (S.recover) paint(); return } S.user = u; S.view = 'overview'; S.edit = null; if (!u) { S.recover = false; S.lmode = 'in' }; if (u) setTimeout(boot, 0); else paint() }
  sb.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY') S.recover = true; onUser(session?.user || null) })
  sb.auth.getSession().then(({ data }) => { onUser(data.session?.user || null); if (!data.session) paint() })
})()
