window.SITE_CONFIG = {
  siteUrl: '',
  supabaseUrl: 'https://bmlgxcdhruticmvigbqe.supabase.co',
  supabaseAnonKey: 'sb_publishable_ARrCbURYXNO1WFXaM5gIDQ_49Wwo2g5',
  web3formsKey: 'cabf11e3-5e2b-4d5c-91d4-a4ff865f8577',
}

window.LOGOS = {
  photoshop: 'images/logos/photoshop.svg',
  aftereffects: 'images/logos/aftereffects.svg',
  figma: 'images/logos/figma.svg',
  illustrator: 'images/logos/illustrator.svg',
  blender: 'images/logos/blender.svg',
  lightroom: 'images/logos/lightroom.svg',
  wordpress: 'images/logos/wordpress.svg',
  coreldraw: 'images/logos/coreldraw.svg',
}

window.ICONS = {
  uiux: 'fa-pen-ruler',
  graphic: 'fa-palette',
  motion: 'fa-film',
  branding: 'fa-signature',
  design3d: 'fa-cube',
}

const KIND = {
  'Brand identity': {
    time: '2 to 3 weeks', tools: ['Illustrator', 'Photoshop'],
    summary: 'A complete visual identity: logo, colour palette, typography and usage guidelines.',
    body: 'The brief was to give the business a recognisable, consistent look. I explored logo directions, settled on one with the client, then built out colour, type and example applications.\n\nThe result is a brand kit the client can hand to any printer, developer or agency and get consistent work back.',
  },
  'Web design': {
    time: '3 to 4 weeks', tools: ['Figma', 'Photoshop'],
    summary: 'A conversion focused website design, from layout and visuals to a developer ready handoff.',
    body: 'I started with the goal of the page and the questions a first-time visitor has, then shaped the layout, copy hierarchy and visuals around answering them quickly.\n\nThe design was delivered as organised Figma files with responsive layouts, ready for development.',
  },
  'Mobile app': {
    time: '6 to 8 weeks', tools: ['Figma'],
    summary: 'Mobile app interface design with clear flows, a consistent visual system and a clickable prototype.',
    body: 'I mapped the main user journeys first, then designed the screens, components and states needed to support them, so the app stays consistent as it grows.\n\nA clickable prototype let the team test the flow before any code was written.',
  },
  'E-commerce': {
    time: '4 to 6 weeks', tools: ['Figma', 'Photoshop'],
    summary: 'An online store experience designed to make browsing and buying simple.',
    body: 'The focus was on helping shoppers find a product quickly and feel confident checking out: clear product pages, simple navigation and a short path to purchase.\n\nThe store design was handed over with layouts for desktop and mobile.',
  },
  'Product design': {
    time: '4 to 6 weeks', tools: ['Figma'],
    summary: 'Product design from user flows to polished interface and prototype.',
    body: 'I worked from the core user tasks outward: flows first, then wireframes, then the visual layer, reviewing each stage with the team.\n\nThe final screens and prototype give developers a precise reference to build from.',
  },
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const p = (title, category, file, kind) => {
  const k = KIND[kind || category]
  return { slug: slug(title), title, category, src: `images/${file}.webp`, summary: k.summary, description: k.body, client: '', role: 'Designer', year: '', deliveryTime: k.time, tools: k.tools, link: '', gallery: [] }
}
window.SITE = {
  name: 'Victor Ibrahim',
  brand: 'VikKreative',
  role: 'Creative Product & Visual Designer',
  roles: 'Product Design, Brand Identity, Motion, 3D',
  location: 'Lagos, Abuja, Remote',
  phone: '',
  heroTitle: 'Product and visual designer creating brand identities, websites and apps that help businesses look credible and grow.',
  heroText: 'I design apps, websites and brands for teams building across Africa and beyond.',
  heroSrc: 'images/hero.webp',
  servicesSrc: 'images/services.webp',
  contactSrc: 'images/contact.webp',
  portraitSrc: 'images/portrait.webp',
  email: 'ibrahimvictor2001@gmail.com',
  contactTitle: 'Got a project in mind? Let\u2019s talk.',
  contactText: '',
  contactName: 'Name',
  contactEmail: 'Email',
  contactMessage: 'Project details',
  contactButton: 'Send message',
  contactSuccess: 'Message sent. Expect a reply by email.',
  socials: { behance: '', linkedin: '', instagram: '', twitter: '', whatsapp: '' },
  seo: {},
  cats: [
    { id: 'c1', name: 'Product Design / UI/UX', parent_id: null }, { id: 'c2', name: 'Graphic Design', parent_id: null }, { id: 'c3', name: 'Brand Identity', parent_id: null },
    { id: 'c4', name: 'Motion Design', parent_id: null }, { id: 'c5', name: 'Web Design', parent_id: null }, { id: 'c6', name: '3D Design', parent_id: null },
  ],
  about: 'I am a product and visual designer with several years of experience shipping fintech, entertainment, e-commerce and brand identity work. I care about clear structure, fast interfaces and details that make a first-time visitor feel safe.',
  aboutLong: 'I started designing because I wanted software that feels obvious to use. Since then I have worked on fintech wallets, entertainment apps, e-commerce stores and brand identities for businesses at different stages.\n\nI work closely with founders and developers, so what I design is something a team can actually build and ship. Replace this text with your own story in the admin.',
  process: [
    { title: 'Discover', text: 'We agree on goals, users and what success looks like before any screen is drawn.' },
    { title: 'Design', text: 'Flows, wireframes and visual design, reviewed with you at each stage.' },
    { title: 'Prototype', text: 'Clickable prototypes so you can test the product before it is built.' },
    { title: 'Hand off', text: 'Clean files and support for your developers until the product ships.' },
  ],
  testimonials: [],
  services: [
    { title: 'Product design', text: 'Research, flows, wireframes and polished UI for mobile and web apps, with working prototypes.' },
    { title: 'Graphic design', text: 'Posters, social media graphics and print pieces with a clear message and a consistent look.' },
    { title: 'Brand identity', text: 'Logos, colour, type and guidelines that stay consistent from a business card to a billboard.' },
    { title: 'Web design', text: 'Landing pages and e-commerce sites built around one goal: turning visitors into customers.' },
    { title: 'Motion design', text: 'Short animations and motion graphics that bring a brand or product to life.' },
    { title: '3D design', text: '3D visuals and product renders that give your work depth and polish.' },
  ],
  tools: [
    { name: 'Photoshop', logo: 'photoshop' }, { name: 'After Effects', logo: 'aftereffects' }, { name: 'Figma', logo: 'figma' },
    { name: 'Illustrator', logo: 'illustrator' }, { name: 'Blender', logo: 'blender' }, { name: 'Lightroom', logo: 'lightroom' },
    { name: 'WordPress', logo: 'wordpress' }, { name: 'CorelDRAW', logo: 'coreldraw' },
    { name: 'UI/UX', logo: 'uiux' }, { name: 'Graphic', logo: 'graphic' }, { name: 'Motion', logo: 'motion' },
    { name: 'Logo & Branding', logo: 'branding' }, { name: '3D Design', logo: 'design3d' },
  ],
  projects: [
    p('Jovine Touch', 'Brand Identity', 'jovine', 'Brand identity'), p('Kablux', 'Web Design', 'kablux', 'Web design'),
    p('Jollof Game', 'Product Design / UI/UX', 'jollof', 'Mobile app'), p('Hennessy Store', 'Web Design', 'hennessy', 'E-commerce'),
    p('Grandeur Structures', 'Brand Identity', 'grandeur', 'Brand identity'), p('Crypto Wallet', 'Product Design / UI/UX', 'wallet', 'Product design'),
    p('iOS Watch', 'Web Design', 'watch', 'Web design'), p('Ajosepo Movie App', 'Product Design / UI/UX', 'movie', 'Product design'),
  ],
}
