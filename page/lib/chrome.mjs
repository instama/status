/**
 * What stands around the page: the website's header (its logo, its Platform and Company menus with their panels,
 * the ways in), its menu on a phone, the trust center's subnav and its footer, drawn as the website draws them.
 *
 * Every word, link, icon and the logo come from `page/site.json`, which the monorepo writes from the website's own
 * copy, so the two never differ. Its strings are escaped here; its drawings (`logo`, `icons`, `marks`) are SVG the
 * monorepo rendered from the website's components and go in as they are.
 */
import { esc } from './markdown.mjs'

export const SITE = 'https://status.instama.co'

/** A link of the website's lists; the one that names this site is the page itself. */
const here = (href) => href === SITE
const to = (href) => (here(href) ? '/' : href)

const tile = (site, icon) => `<span class="tile">${site.icons[icon] ?? ''}</span>`

function row(site, item) {
  return `<li><a class="nm-row" href="${esc(to(item.href))}">${tile(site, item.icon)}<span class="nm-row-text"><span class="nm-row-title">${esc(item.title)}</span><span class="nm-row-line">${esc(item.text)}</span></span></a></li>`
}

/** A menu's featured card: Platform's is the maker / marketer switch, flipping on its own; Company's the team. */
function visual(site, id) {
  if (id === 'platform') {
    return `<span class="vis-switch"><span class="sw"><span class="sw-knob"></span><span class="sw-a">${esc(site.switch.maker)}</span><span class="sw-b">${esc(site.switch.marketer)}</span></span></span>`
  }
  return '<img src="/assets/menu/team.webp" alt="" width="520" height="358" loading="lazy" decoding="async" draggable="false">'
}

function panel(site, menu) {
  const wide = menu.items.length > 5
  return `<li><button type="button" class="nm-trigger" aria-expanded="false" aria-controls="menu-${menu.id}">${esc(menu.label)}${site.marks.chevron}</button>
<div class="nm-pop" id="menu-${menu.id}"><div class="nm-panel"><div class="nm-content${wide ? ' nm-content--wide' : ''}">
<div class="nm-main">
<ul class="nm-items">
${menu.items.map((item) => row(site, item)).join('\n')}
</ul>
<a class="nm-more" href="${esc(menu.more.href)}">${esc(menu.more.label)}${site.marks.arrow}</a>
</div>
<a class="nm-feature" href="${esc(menu.feature.href)}"><span class="nm-visual"><span>${visual(site, menu.id)}</span></span><span class="nm-feature-title">${esc(menu.feature.title)}${site.marks.out}</span><span class="nm-feature-line">${esc(menu.feature.text)}</span></a>
</div></div></div></li>`
}

/** The bar: the logo, the menu in the middle, sign in and "Try for free"; on a phone the logo and the menu's button. */
export function header(site) {
  const [platform, company] = site.menus
  return `<div class="bar" data-bar>
<header class="bar-in">
<a class="bar-logo" href="${esc(site.home)}" aria-label="Instama">${site.logo}</a>
<nav class="nm" aria-label="Main" data-menu>
<ul class="nm-list">
${panel(site, platform)}
<li><a class="nm-trigger" href="${esc(site.pricing.href)}">${esc(site.pricing.title)}</a></li>
${panel(site, company)}
</ul>
</nav>
<div class="bar-ways"><a class="bar-link" href="${esc(site.login.href)}">${esc(site.login.label)}</a><a class="btn" href="${esc(site.start.href)}">${esc(site.start.label)}</a></div>
<div class="bar-phone"><button type="button" class="bar-toggle" data-toggle aria-label="Menu" aria-expanded="false" aria-controls="mobile-menu"><span class="i-menu">${site.marks.menu}</span><span class="i-close">${site.marks.close}</span></button></div>
</header>
</div>`
}

/** The menu on a phone: the desktop's in one list under the bar, the ways in at its foot. */
export function mobileMenu(site) {
  const [platform, company] = site.menus
  const item = (i) => `<li><a class="mm-row" href="${esc(to(i.href))}">${tile(site, i.icon)}${esc(i.title)}</a></li>`
  const group = (label, items) => `<section class="mm-group">${label ? `<p class="mm-label">${esc(label)}</p>` : ''}<ul>${items.map(item).join('')}</ul></section>`
  return `<nav class="mm" id="mobile-menu" aria-label="Main" hidden>
<div class="mm-scroll">
${group(platform.label, platform.items.filter((i) => i.page))}
${group(null, [site.pricing])}
${group(company.label, company.items)}
</div>
<div class="mm-foot">
<div class="mm-ways"><a class="btn btn--outline" href="${esc(site.login.href)}">${esc(site.login.label)}</a><a class="btn" href="${esc(site.start.href)}">${esc(site.start.label)}</a></div>
<p class="mm-legal"><a href="${esc(site.footer.terms.href)}">${esc(site.footer.terms.label)}</a><a href="${esc(site.footer.privacy.href)}">${esc(site.footer.privacy.label)}</a></p>
</div>
</nav>`
}

/** The trust center's pages beside the page, Status marked: this page is one of them. `home`: the page on screen is the status itself. */
export function trustNav(site, home) {
  return `<nav class="tn" aria-label="Trust center">
<p class="tn-label">${esc(site.footer.trust.label)}</p>
<ul>
${site.trust.map((p) => `<li><a class="tn-link" href="${esc(to(p.href))}"${here(p.href) ? ` aria-current="${home ? 'page' : 'true'}"` : ''}>${site.icons[p.icon] ?? ''}${esc(p.title)}</a></li>`).join('\n')}
</ul>
</nav>`
}

/** The website's footer: the header's two menus item for item, contact, and the trust center's pages with the legal ones. */
export function footer(site, year) {
  const [platform, company] = site.menus
  const { footer: f } = site
  const link = (href, label) => `<a href="${esc(to(href))}">${esc(label)}</a>`
  const column = (title, links) => `<div class="foot-col"><h2>${esc(title)}</h2>${links.join('')}</div>`
  // the trust center's own pages between the overview and the Terms; the privacy statement has its own line
  const trust = site.trust.slice(1, -1).filter((p) => p.href !== f.privacy.href)
  return `<div class="foot"><div class="foot-in"><footer class="foot-body">
<div class="foot-cols">
<div><a class="foot-logo" href="${esc(site.home)}" aria-label="Instama">${site.logo}</a></div>
${column(platform.label, [...platform.items.map((i) => link(i.href, i.title)), link(site.pricing.href, site.pricing.title)])}
${column(company.label, company.items.map((i) => link(i.href, i.title)))}
${column('Contact', [link('mailto:hello@instama.co', 'hello@instama.co'), link('https://wa.me/31237856986', '+31 23 785 69 86'), link('https://www.linkedin.com/company/instama', 'LinkedIn')])}
${column(f.legal, [link(f.trust.href, f.trust.label), ...trust.map((p) => link(p.href, p.title)), link(f.terms.href, f.terms.label), link(f.privacy.href, f.privacy.label)])}
</div>
<p class="foot-note">© ${year} Instama B.V. ${link(f.trademarks.href, f.trademarks.label)}</p>
</footer></div></div>`
}
