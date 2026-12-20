import { mkdir, rm, cp, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as c } from '../src/config.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'dist');
const production = process.argv.includes('--production');
const esc = value => String(value ?? '').replace(/[&<>"']/g, v => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const arrow = '<span class="arrow" aria-hidden="true">→</span>';
const secureUrl = (value, label) => {
  if (!value) return '';
  try {
    const result = new URL(value);
    if (result.protocol === 'https:' && !result.username && !result.password) return result.href;
  } catch {}
  throw new Error(label + ' must be a valid HTTPS URL (without credentials).');
};
const site = new URL(secureUrl(c.siteUrl, 'siteUrl')).origin;
if (!/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(c.supportEmail)) throw new Error('Invalid supportEmail');
// Terms and refund/cancellation pages are OPTIONAL for now: when termsUrl or refundUrl is blank, those links and cards are simply left out (no blank pages).
const required = ['privacyUrl','accountDeletionUrl','driverAccountDeletionUrl'];
for (const key of [...required,'termsUrl','refundUrl','customerWeb','driverWeb']) {
  secureUrl(c[key], key);
  if (production && required.includes(key) && !c[key]) throw new Error('Production blocked: set the verified ' + key + ' in src/config.mjs.');
}
for (const [key, value] of Object.entries(c.storeLinks)) secureUrl(value, key);
for (const svc of c.services) {
  if (!/^[a-z]+$/.test(svc.id)) throw new Error('Invalid service ID');
  if (svc.enabled && !svc.href) throw new Error('Enabled service must have a verified URL: ' + svc.id);
  secureUrl(svc.href, svc.id);
}
const mail = subject => 'mailto:' + c.supportEmail + '?subject=' + encodeURIComponent(subject);
const hrefAttr = href => esc(href);
function button(label, href, variant = '', showArrow = true) {
  return '<a class="btn ' + esc(variant) + '" href="' + hrefAttr(href) + '">' + esc(label) + (showArrow ? arrow : '') + '</a>';
}
function link(label, href, cls='') {
  return '<a' + (cls ? ' class="' + esc(cls) + '"' : '') + ' href="' + hrefAttr(href) + '">' + esc(label) + '</a>';
}
function visual(svc, lazy = true) {
  return '<div class="service-visual ' + esc(svc.colour) + '"><img src="/assets/' + esc(svc.image) + '" alt="' + esc(svc.alt) + '" width="800" height="600"' + (lazy ? ' loading="lazy"' : '') + '></div>';
}
const navItems = [
  ['Services','/#services'],['Drive with us','/drive/'],['Partner with us','/partners/'],['About','/about/'],['Help','/help/']
];
function header(path) {
  return `<a class="skip" href="#content">Skip to content</a>
  <header class="site-header"><div class="container header-inner">
    <a href="/" class="brand" aria-label="2zero9 home"><img src="/assets/logo.png" width="3000" height="960" alt="2zero9"></a>
    <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-navigation" data-menu-toggle>Menu <span aria-hidden="true">☰</span></button>
    <nav class="main-nav" id="main-navigation" aria-label="Main navigation" data-main-nav>
      ${navItems.map(([label, url])=>'<a href="'+url+'"'+(path===url?' aria-current="page"':'')+'>'+esc(label)+'</a>').join('')}
    </nav>
    <div class="header-cta">${button('Open customer app', c.customerWeb, 'dark', false)}</div>
  </div></header>`;
}
function footer() {
  const col = (name, links) => '<div><h3>'+esc(name)+'</h3><ul>'+links.map(([label,url])=>'<li>'+link(label,url)+'</li>').join('')+'</ul></div>';
  return `<footer class="footer"><div class="container">
   <div class="footer-grid">
    <div><a href="/" class="footer-brand" aria-label="2zero9 home">2zero<span>9</span></a>
     <p>Connecting customers, drivers and local businesses through one platform.</p>
     <p>${link(c.supportEmail, 'mailto:'+c.supportEmail)}</p></div>
    ${col('Services',c.services.map(s=>[s.title,'/services/'+s.id+'/']))}
    ${col('Company',[['About 2zero9','/about/'],['Become a driver','/drive/'],['Become a partner','/partners/'],['Safety','/safety/']])}
    ${col('Support & legal',[['Help centre','/help/'],['Privacy policy',c.privacyUrl||'/legal/#privacy'],['Account deletion','/legal/#deletion'],...(c.termsUrl?[['Terms',c.termsUrl]]:[]),...(c.refundUrl?[['Refunds & cancellations',c.refundUrl]]:[])])}
   </div><div class="footer-bottom"><span>© ${new Date().getFullYear()} 2zero9 · Operated by ${esc(c.company)}</span><span>Made for Australia.</span></div>
  </div></footer>`;
}
const pages = [];
function add(path,title,description,body) { pages.push({path,title,description,body}); }
function interior(title,description,content,lead='') {
  return `<section class="interior-hero"><div class="container">
   <div class="breadcrumbs"><a href="/">Home</a><span aria-hidden="true">/</span><span>${esc(title)}</span></div>
   <h1>${esc(title)}</h1><p class="lead">${esc(lead||description)}</p></div></section>
   <div class="container section-tight">${content}</div>`;
}
function card(title,body,extra='') {
  return '<article class="info-card"><h3>'+esc(title)+'</h3><p>'+body+'</p>'+extra+'</article>';
}
function storeButtons(who, variant='light-outline') {
  const audience=who==='driver'?'Driver':'Customer';
  const labels = [[who+'Apple',audience+' · App Store'],[who+'Google',audience+' · Google Play']];
  const links = labels.filter(([key])=>c.storeLinks[key]);
  return links.map(([key,label])=>button(label,c.storeLinks[key],variant)).join('');
}

const serviceCards = c.services.map(s=>`<article class="service-card">
  ${visual(s)}
  <div class="card-content"><p class="service-status ${s.enabled?'available':''}">${esc(s.status)}</p>
  <h3>${esc(s.title)}</h3><p>${esc(s.id==='food'?'Explore local restaurants and takeaway menus.':s.id==='rides'?'Connect with drivers for local journeys.':s.id==='parcels'?'Send items across town with local couriers.':'Connect with freight and transport operators.')}</p>
  <a class="card-link" href="/services/${s.id}/">${esc(s.enabled?s.action:'Learn more')} ${arrow}</a></div>
</article>`).join('');
const storesReady = Object.values(c.storeLinks).some(Boolean);
add('/', '2zero9 — Food, rides, parcels & freight', '2zero9 connects customers, drivers and businesses in Australia. Discover food ordering and our planned mobility and delivery services.', `
<div class="container"><div class="hero-shell"><section class="hero">
  <div class="hero-copy">
   <p class="location">Starting in Perth, Western Australia</p>
   <h1>Connecting people.<br><span>Delivering possibilities.</span></h1>
   <p>From local meals to everyday journeys, parcels and freight — one platform built to bring people and businesses together.</p>
   <div class="hero-actions">${button('Open food ordering',c.customerWeb)}${button('Explore our services','/#services','light-outline')}</div>
   <p class="launch-note">Food ordering web app available. Other services are planned.</p>
  </div>
  <div class="hero-image"><img src="/assets/restaurants.webp" alt="Freshly prepared grilled food with vegetables" width="1200" height="700" fetchpriority="high"></div>
</section></div></div>
<section class="section" id="services"><div class="container">
 <div class="section-head"><h2>What can we do for you?</h2><p>Explore our services for customers, local businesses and transport operators.</p></div>
 <div class="service-grid">${serviceCards}</div>
</div></section>
<section class="section split-section"><div class="container">
 <div class="section-head"><h2>Grow with 2zero9.</h2><p>Join the network as a driver, restaurant or transport business.</p></div>
 <div class="two-col">
  <article class="opportunity"><div class="opportunity-copy"><h3>Drive with us</h3><p>Explore delivery opportunities and learn how to register as a driver.</p><a class="card-link" href="/drive/">Become a driver ${arrow}</a></div><div class="opportunity-visual blue"><img src="/assets/ride.webp" alt="Passenger car" width="800" height="600" loading="lazy"></div></article>
  <article class="opportunity"><div class="opportunity-copy"><h3>Partner with us</h3><p>Reach customers through 2zero9 as a restaurant or transport partner.</p><a class="card-link" href="/partners/">Become a partner ${arrow}</a></div><div class="opportunity-visual photo"><img src="/assets/restaurants.webp" width="1200" height="700" alt="Prepared restaurant meal" loading="lazy"></div></article>
 </div>
</div></section>
<section class="section"><div class="container trust-section">
 <div><h2>Built for local connections.</h2><p>2zero9 is operated by ${esc(c.company)}, an Australian business. We are starting with Perth and planning to expand as our services become available.</p><a class="card-link" href="/about/">About 2zero9 ${arrow}</a></div>
 <ul class="trust-list">
  <li><div><strong>Local businesses</strong><span>Discover participating restaurants and businesses in your area.</span></div></li>
  <li><div><strong>Clear support</strong><span>Contact us about orders, driver applications, privacy or account requests.</span></div></li>
  <li><div><strong>Launch by service</strong><span>We will announce new service areas and bookings as they become available.</span></div></li>
 </ul>
</div></section>
<div class="container section-tight"><section class="app-panel"><div><h2>${storesReady?'Get the 2zero9 apps.':'Try 2zero9 on the web.'}</h2><p>${storesReady?'Choose your device or visit our customer and driver web apps.':'Access the customer and driver web apps today. Mobile store links will be added after approval.'}</p></div><div class="app-links">${button('Customer web app',c.customerWeb)}${button('Driver web app',c.driverWeb,'light-outline')}${storeButtons('customer')}${storeButtons('driver')}</div></section></div>
`);
for (const svc of c.services) {
  const title=svc.title;
  const actions=svc.enabled?button(svc.action,svc.href):button('Register your interest',mail('2zero9 interest: '+title));
  add('/services/'+svc.id+'/',title+' | 2zero9',svc.intro,interior(title,svc.intro,`
    <div class="service-page-grid">
      <div><p class="service-status ${svc.enabled?'available':''}">${esc(svc.status)}</p><h2>${esc(svc.audience)}</h2><p>${esc(svc.detail)}</p><div class="stack">${actions}${button('Contact support','/help/','outline',false)}</div></div>
      ${visual(svc,false)}
    </div>
    <section class="section-tight"><h2>${svc.enabled?'How it works':'Planned experience'}</h2><ol class="steps">${svc.steps.map(step=>'<li>'+esc(step)+'</li>').join('')}</ol></section>
    ${svc.enabled?'':'<p class="notice">This service is not yet accepting bookings through the website. You can send an enquiry to our support team.</p>'}
  `));
}
add('/drive/','Become a driver | 2zero9','Explore driver and delivery opportunities with 2zero9.',interior('Drive with 2zero9','Explore delivery opportunities and register your interest in future services.',`
 <div class="service-page-grid"><div><h2>Get started as a delivery driver</h2><p>Use our existing driver web app to learn about registration, required documents and account approval. Access to jobs depends on your approval, location and service availability.</p><div class="stack">${button('Open driver app',c.driverWeb)}${button('Ask about joining',mail('Driver registration enquiry'),'outline')}</div><div class="app-links">${storeButtons('driver','outline')}</div></div>
 <div class="service-visual blue"><img src="/assets/ride.webp" alt="Car used for transport" width="800" height="600"></div></div>
 <section class="section-tight"><h2>What to expect</h2><ol class="steps"><li>Create your driver account.</li><li>Submit the required documents through the official app.</li><li>Wait for review and service activation.</li></ol><p class="notice">For your security, do not send identity documents, bank details, passwords or one-time codes by email.</p></section>
`));
add('/partners/','Partner with 2zero9','Connect your restaurant or transport business with 2zero9.',interior('Partner with 2zero9','Build your business with our growing marketplace.',`
 <div class="content-grid">
  ${card('Restaurants','Learn about listing your restaurant, managing menus and accepting customer orders.',button('Restaurant enquiry',mail('Restaurant partnership enquiry')))}
  ${card('Transport operators','Tell us about your transport business, routes and service offering. Freight and parcel opportunities will open as the relevant services launch.',button('Transport enquiry',mail('Transport partnership enquiry')))}
 </div><section class="section-tight"><h2>Let's talk</h2><p class="text-block">Every partnership starts with a conversation. Send us your business name, preferred contact details and the service you are interested in. Our team can discuss availability, onboarding and applicable terms.</p></section>
`));
add('/about/','About 2zero9','Learn about 2zero9, an Australian marketplace operated by Techway Pty Ltd.',interior('About 2zero9','Connecting people, local businesses and transport operators.',`
 <div class="service-page-grid"><div class="text-block"><h2>One platform, multiple services</h2><p>2zero9 is an Australian business platform operated by ${esc(c.company)}. Our goal is to connect people with local food and delivery options, passenger transport and freight services as these become available.</p><p>We are starting with Perth, Western Australia. Our planned freight marketplace aims to connect transport operators with customers across Australia.</p>${button('Explore services','/#services')}</div><div class="service-visual mint"><img src="/assets/truck.webp" alt="Freight truck" width="800" height="600"></div></div>
`));
add('/help/','Help centre | 2zero9','Contact 2zero9 customer and driver support and find account assistance.',interior('How can we help?','Contact our team about customer orders, driver accounts, partnerships, privacy or account deletion.',`
 <div class="content-grid">
 ${card('Email support',link(c.supportEmail,'mailto:'+c.supportEmail)+'<br>For order enquiries, include your order reference if available.',button('Email support',mail('2zero9 support request')))}
 ${card('Driver support','If you have a driver account or an application in progress, use the driver web app or contact our team.',button('Driver support',mail('2zero9 driver support')))}
 ${card('Privacy & account requests','Use our legal and privacy hub to locate the relevant policies and account deletion options.',button('Privacy & account deletion','/legal/'))}
 ${card('Company contact',esc(c.company)+'<br>'+link(c.supportEmail,'mailto:'+c.supportEmail)+(c.supportPhone?'<br>'+esc(c.supportPhone):'')+(c.supportAddress?'<br>'+esc(c.supportAddress):''))}
 </div>
 <section class="section-tight faq"><h2>Frequently asked questions</h2>
 <details><summary>Where is 2zero9 available?</summary><p>Our food web app is focused on Perth. Check your delivery address in the app for participating restaurants. Other service areas are planned and will be announced as they open.</p></details>
 <details><summary>How do I contact support about an order?</summary><p>Email ${esc(c.supportEmail)} with your order reference and a description of the issue. Do not include card details, passwords or one-time codes.</p></details>
 <details><summary>Can I register as a driver?</summary><p>Open the driver web app for registration. Driver applications and eligibility are reviewed before access to jobs.</p></details>
 <details><summary>How do I request account deletion?</summary><p>Use the account settings in the relevant app and check our ${link('privacy and account deletion information','/legal/#deletion')} for the applicable process.</p></details>
 <details><summary>Are the mobile apps available?</summary><p>${storesReady?'Use the verified store links on the homepage and relevant service pages.':'Mobile app store links will be added when approved. In the meantime, the customer and driver web apps are linked on the home page.'}</p></details>
 </section>
`));
add('/safety/','Safety information | 2zero9','Practical safety and security advice for customers and drivers.',interior('Safety information','Practical advice for using our platform.',`
 <div class="content-grid">
 ${card('Protect your account','Never disclose your password, payment card details or verification codes. Use official 2zero9 websites and apps.')}
 ${card('For drivers','Only interact with your device when it is safe and lawful to do so. Follow applicable road rules and licence, vehicle and insurance requirements.')}
 ${card('Report a concern','If an order, delivery or account raises a concern, contact our support team with relevant details.',button('Report to support',mail('2zero9 safety concern')))}
 ${card('Emergencies','If someone is in immediate danger, contact the appropriate emergency services. Our support inbox is not an emergency-response service.')}
 </div>
`));
const legalItems = [
 ['privacy','Privacy policy','Learn how the relevant app collects, uses and handles personal information.',c.privacyUrl,'Privacy enquiry'],
 ['deletion','Account deletion','Customers can delete their account in the 2zero9 Food app or on the customer deletion page. Drivers close their account by emailing support, as explained on the driver page.',c.accountDeletionUrl,'Account deletion enquiry'],
 ...(c.termsUrl?[['terms','Terms and conditions','Review the terms that apply to the specific service before booking or ordering.',c.termsUrl,'Terms enquiry']]:[]),
 ...(c.refundUrl?[['refunds','Refunds and cancellations','Review the applicable service-specific cancellation and refund policy.',c.refundUrl,'Refund or cancellation enquiry']]:[])
];
add('/legal/','Privacy and legal | 2zero9','Find 2zero9 policy links and account deletion information.',interior('Privacy & legal','Find our service policies and account management information.',`
 <div class="content-grid">${legalItems.map(([id,title,desc,url,subject])=>'<article class="info-card" id="'+id+'"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p>'+(url?button(id==='deletion'?'Customer account deletion':'Read '+title.toLowerCase(),url)+(id==='deletion'&&c.driverAccountDeletionUrl?' '+button('Driver account closure',c.driverAccountDeletionUrl,'outline'):''):'<p class="notice">Policy link is not yet configured for this website preview.</p>'+button('Contact support',mail(subject),'outline'))+'</article>').join('')}</div>
 ${production?'':'<p class="notice">Preview only: Kiro must connect the verified existing policy and deletion pages before a public build. Contacting support is not a substitute for an in-app deletion mechanism.</p>'}
`));
add('/404.html','Page not found | 2zero9','The requested page could not be found.',interior('Page not found','The page you were looking for may have moved.',button('Back to home','/')));
function layout(page) {
 return `<!DOCTYPE html>
<html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="robots" content="${production && page.path!=='/404.html'?'index,follow':'noindex,nofollow'}">
<meta name="theme-color" content="#101c31">
<link rel="canonical" href="${esc(site+page.path)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}"><meta property="og:url" content="${esc(site+page.path)}"><meta property="og:image" content="${esc(site+'/assets/restaurants.webp')}">
<link rel="icon" href="/assets/logo.png" type="image/png">
<link rel="stylesheet" href="/assets/styles.css">
<script src="/assets/site.js" defer></script>
</head><body>${header(page.path)}<main id="content">${page.body}</main>${footer()}</body></html>`;
}
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
await cp(resolve(root,'assets'),resolve(output,'assets'),{recursive:true});
await cp(resolve(root,'src/styles.css'),resolve(output,'assets/styles.css'));
await cp(resolve(root,'src/site.js'),resolve(output,'assets/site.js'));
for (const page of pages) {
 const path=resolve(output,page.path.slice(1)+(page.path.endsWith('/')?'index.html':''));
 await mkdir(dirname(path),{recursive:true});
 await writeFile(path,layout(page),'utf8');
}
await writeFile(resolve(output,'robots.txt'),production?'User-agent: *\nAllow: /\nSitemap: '+site+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n','utf8');
if(production) await writeFile(resolve(output,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.filter(p=>p.path!=='/404.html').map(p=>'<url><loc>'+esc(site+p.path)+'</loc></url>').join('')+'</urlset>\n');
console.log('Built '+pages.length+' pages in dist/ ('+(production?'production':'noindex preview')+').');
