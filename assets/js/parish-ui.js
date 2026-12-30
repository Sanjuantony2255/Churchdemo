/* Parish desk: the panel (notices, Mass times, programmes, ads, auditorium booking)
 * and the painted 3D notice board + advert hoarding. Content comes from parish.js.
 */
(function () {
  'use strict';
  const P = window.PARISH || {};
  const audio = window.churchAudio;
  let lang = 'en', tab = 'notices', lastFocus = null;
  const $ = id => document.getElementById(id);
  const el = $('parish'), body = $('parish-body');
  const t = (en, ml) => (lang === 'ml' ? ml : en);
  const L = o => (o ? (lang === 'ml' ? (o.ml || o.en) : o.en) : '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_ML = ['ജനു', 'ഫെബ്രു', 'മാർ', 'ഏപ്രി', 'മേയ്', 'ജൂൺ', 'ജൂലൈ', 'ഓഗ', 'സെപ്', 'ഒക്ടോ', 'നവം', 'ഡിസം'];
  function fmtDate(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y || !m || !d) return iso || '';
    return `${d} ${(lang === 'ml' ? MONTHS_ML : MONTHS)[m - 1]} ${y}`;
  }
  const upcoming = () => (P.programmes || []).filter(p => p.date >= todayISO()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const recentNotices = () => (P.notices || []).slice().sort((a, b) => (b.tag === 'important') - (a.tag === 'important') || a.date.localeCompare(b.date)); // important first, then by date

  // ---------- Panel ----------
  const RENDER = {
    notices() {
      const list = recentNotices();
      return `<ul class="pl-list">${list.map(n => `<li class="${n.tag === 'important' ? 'is-important' : ''}">
        <time>${esc(fmtDate(n.date))}</time><p>${esc(L(n))}</p></li>`).join('') || `<li><p>${t('No notices right now.', 'ഇപ്പോൾ അറിയിപ്പുകളില്ല.')}</p></li>`}</ul>`;
    },
    mass() {
      return `<div class="pl-mass">${(P.mass || []).map(d => `<section><h3>${esc(L(d))}</h3><ul>${d.items.map(i =>
        `<li><b>${esc(i.time)}</b><span>${esc(L(i))}</span></li>`).join('')}</ul></section>`).join('')}</div>`;
    },
    programmes() {
      const up = upcoming();
      if (!up.length) return `<p class="pl-empty">${t('No upcoming programmes. Check back soon.', 'വരാനിരിക്കുന്ന പരിപാടികളില്ല.')}</p>`;
      return `<ul class="pl-prog">${up.map((p, i) => `<li class="${i === 0 ? 'is-next' : ''}">
        <div class="pl-date"><b>${esc(fmtDate(p.date).split(' ')[0])}</b><span>${esc(fmtDate(p.date).split(' ')[1])}</span></div>
        <div><p class="pl-ptitle">${i === 0 ? `<em>${t('Next', 'അടുത്തത്')}</em>` : ''}${esc(L(p))}</p>
        <p class="pl-meta">${esc(p.time)} · ${esc(lang === 'ml' ? p.placeMl : p.placeEn)}</p></div></li>`).join('')}</ul>`;
    },
    ads() {
      return `<div class="pl-ads">${(P.ads || []).map(a => `<article>
        <span class="pl-ad-ico" aria-hidden="true">${esc(a.icon || '📣')}</span>
        <h3>${esc(L(a))}</h3><p>${esc(lang === 'ml' ? a.textMl : a.textEn)}</p>
        ${a.tab ? `<button type="button" class="pl-cta" data-goto="${esc(a.tab)}">${esc(lang === 'ml' ? a.ctaMl : a.ctaEn)} →</button>` : ''}
      </article>`).join('')}</div>`;
    },
    booking() {
      const A = P.auditorium || {};
      const saved = loadRequests();
      const min = todayISO();
      return `<div class="pl-book">
        <section class="pl-hall"><h3>${esc(L(A))}</h3>
          <ul class="pl-feat">${(A.features || []).map(f => `<li>✔ ${esc(L(f))}</li>`).join('')}</ul>
          <table class="pl-rates">${(A.rates || []).map(r => `<tr><td>${esc(L(r))}</td><td>${esc(r.price)}</td></tr>`).join('')}</table>
        </section>
        <form class="pl-form" id="book-form" novalidate>
          <h3>${t('Request a booking', 'ബുക്കിംഗ് അഭ്യർത്ഥന')}</h3>
          <label>${t('Your name', 'നിങ്ങളുടെ പേര്')}<input name="name" required autocomplete="name"></label>
          <label>${t('Phone', 'ഫോൺ')}<input name="phone" type="tel" required autocomplete="tel" inputmode="tel"></label>
          <div class="pl-row">
            <label>${t('Date', 'തീയതി')}<input name="date" type="date" min="${min}" required></label>
            <label>${t('Time', 'സമയം')}<select name="slot">
              <option value="Morning">${t('Morning', 'രാവിലെ')}</option><option value="Evening">${t('Evening', 'വൈകിട്ട്')}</option><option value="Full day">${t('Full day', 'മുഴുവൻ ദിവസം')}</option></select></label>
          </div>
          <div class="pl-row">
            <label>${t('Event', 'ചടങ്ങ്')}<select name="event">
              <option value="Wedding reception">${t('Wedding reception', 'വിവാഹ സൽക്കാരം')}</option>
              <option value="Engagement">${t('Engagement', 'മനസ്സമ്മതം')}</option>
              <option value="Baptism / First Communion">${t('Baptism / First Communion', 'മാമ്മോദീസ / ആദ്യകുർബാന')}</option>
              <option value="Meeting / Seminar">${t('Meeting / Seminar', 'യോഗം / സെമിനാർ')}</option>
              <option value="Other">${t('Other', 'മറ്റുള്ളവ')}</option></select></label>
            <label>${t('Guests', 'അതിഥികൾ')}<input name="guests" type="number" min="1" max="2000" value="200"></label>
          </div>
          <fieldset><legend>${t('Needs', 'ആവശ്യങ്ങൾ')}</legend>
            <label class="pl-chk"><input type="checkbox" name="needs" value="Dining hall">${t('Dining hall', 'ഭക്ഷണഹാൾ')}</label>
            <label class="pl-chk"><input type="checkbox" name="needs" value="Stage & sound">${t('Stage & sound', 'സ്റ്റേജ്, സൗണ്ട്')}</label>
            <label class="pl-chk"><input type="checkbox" name="needs" value="Decoration">${t('Decoration', 'അലങ്കാരം')}</label>
          </fieldset>
          <label>${t('Message', 'സന്ദേശം')}<textarea name="msg" rows="2"></textarea></label>
          <p class="pl-warn" id="book-warn" hidden></p>
          <div class="pl-actions">
            <button type="submit" class="pl-cta">${P.contact && (P.contact.whatsapp || P.contact.email) ? t('Send request', 'അഭ്യർത്ഥന അയയ്ക്കുക') : t('Prepare request', 'അഭ്യർത്ഥന തയ്യാറാക്കുക')}</button>
          </div>
          <p class="pl-note">${t('The parish office confirms every booking. Nothing is paid online.', 'എല്ലാ ബുക്കിംഗും പള്ളി ഓഫീസ് സ്ഥിരീകരിക്കും. ഓൺലൈൻ പണമടയ്ക്കൽ ഇല്ല.')}</p>
          <div id="book-result"></div>
        </form>
        ${saved.length ? `<section class="pl-saved"><h3>${t('Your requests on this device', 'ഈ ഉപകരണത്തിലെ നിങ്ങളുടെ അഭ്യർത്ഥനകൾ')}</h3><ul>${saved.map(r =>
          `<li>${esc(fmtDate(r.date))} · ${esc(r.slot)} · ${esc(r.event)} · ${esc(r.guests)}</li>`).join('')}</ul></section>` : ''}
      </div>`;
    }
  };

  function loadRequests() { try { return JSON.parse(localStorage.getItem('parish-bookings') || '[]'); } catch (e) { return []; } }
  function saveRequest(r) { try { const a = loadRequests(); a.unshift(r); localStorage.setItem('parish-bookings', JSON.stringify(a.slice(0, 6))); } catch (e) { /* storage blocked */ } }

  function render() {
    if (!el) return;
    $('parish-title').textContent = lang === 'ml' ? (P.nameMl || P.name) : P.name;
    $('parish-eyebrow').textContent = t('Parish Desk', 'ഇടവക ഡെസ്ക്');
    const names = { notices: ['Notices', 'അറിയിപ്പുകൾ'], mass: ['Mass Times', 'കുർബാന സമയം'], programmes: ['Programmes', 'പരിപാടികൾ'], ads: ['Church Ads', 'പരസ്യങ്ങൾ'], booking: ['Auditorium', 'ഓഡിറ്റോറിയം'] };
    el.querySelectorAll('[data-tab]').forEach(b => {
      const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      b.querySelector('span').textContent = t(...names[b.dataset.tab]);
    });
    body.innerHTML = (P.sample ? `<p class="pl-sample">${t('Sample details for this demo, not a real parish’s timings or prices.', 'ഇത് മാതൃകാ വിവരങ്ങളാണ്; യഥാർത്ഥ ഇടവകയുടെ സമയക്രമമോ നിരക്കോ അല്ല.')}</p>` : '') + RENDER[tab]();
    const form = $('book-form'); if (form) wireForm(form);
  }

  function wireForm(form) {
    const warn = $('book-warn');
    const booked = new Set(((P.auditorium || {}).bookedDates) || []);
    form.date.addEventListener('change', () => {
      const taken = booked.has(form.date.value);
      warn.hidden = !taken;
      warn.textContent = taken ? t('That date is already booked. Please choose another day.', 'ആ തീയതി ഇതിനകം ബുക്ക് ചെയ്തിട്ടുണ്ട്. മറ്റൊരു ദിവസം തിരഞ്ഞെടുക്കുക.') : '';
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form);
      const r = { name: (f.get('name') || '').trim(), phone: (f.get('phone') || '').trim(), date: f.get('date'), slot: f.get('slot'), event: f.get('event'), guests: f.get('guests'), needs: f.getAll('needs').join(', '), msg: (f.get('msg') || '').trim() };
      const missing = !r.name ? form.name : !/^[+\d][\d\s-]{6,}$/.test(r.phone) ? form.phone : !r.date ? form.date : null;
      if (missing) { warn.hidden = false; warn.textContent = t('Please fill in your name, a valid phone number and the date.', 'പേര്, ശരിയായ ഫോൺ നമ്പർ, തീയതി എന്നിവ നൽകുക.'); missing.focus(); return; }
      if (booked.has(r.date)) { warn.hidden = false; form.date.focus(); return; }
      warn.hidden = true;
      const text = `Auditorium booking request — ${P.name}\nName: ${r.name}\nPhone: ${r.phone}\nDate: ${r.date} (${r.slot})\nEvent: ${r.event}\nGuests: ${r.guests}\nNeeds: ${r.needs || '-'}\nMessage: ${r.msg || '-'}`;
      saveRequest(r);
      const c = P.contact || {};
      const out = $('book-result');
      let links = '';
      if (c.whatsapp) links += `<a class="pl-cta" target="_blank" rel="noopener" href="https://wa.me/${encodeURIComponent(c.whatsapp.replace(/[^\d]/g, ''))}?text=${encodeURIComponent(text)}">WhatsApp</a>`;
      if (c.email) links += `<a class="pl-cta" href="mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent('Auditorium booking ' + r.date)}&body=${encodeURIComponent(text)}">${t('Email', 'ഇമെയിൽ')}</a>`;
      if (c.phone) links += `<a class="pl-cta is-ghost" href="tel:${esc(c.phone)}">${t('Call office', 'ഓഫീസിൽ വിളിക്കുക')}</a>`;
      out.innerHTML = `<div class="pl-done"><p>✅ ${t('Your request is ready. Send it to the parish office:', 'അഭ്യർത്ഥന തയ്യാറാണ്. പള്ളി ഓഫീസിലേക്ക് അയയ്ക്കുക:')}</p>
        <pre>${esc(text)}</pre><div class="pl-actions">${links}<button type="button" class="pl-cta is-ghost" id="book-copy">${t('Copy request', 'പകർത്തുക')}</button></div></div>`;
      $('book-copy').addEventListener('click', () => {
        const done = () => { $('book-copy').textContent = t('Copied ✓', 'പകർത്തി ✓'); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
      });
    });
  }

  function open(which) {
    if (!el) return;
    if (which && RENDER[which]) tab = which;
    lastFocus = document.activeElement;
    render(); el.hidden = false;
    requestAnimationFrame(() => { const b = el.querySelector('[aria-selected="true"]'); if (b) b.focus(); });
  }
  function close() {
    if (!el || el.hidden) return;
    el.hidden = true; if (audio) audio.stopSpeech();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  const isOpen = () => !!el && !el.hidden;

  function tabText(which, inLang) {
    const keep = lang; lang = inLang;
    let s = '';
    if (which === 'notices') s = t('Parish notices. ', 'ഇടവക അറിയിപ്പുകൾ. ') + recentNotices().map(n => fmtDate(n.date) + '. ' + L(n)).join(' ');
    else if (which === 'mass') s = t('Mass timings. ', 'കുർബാന സമയങ്ങൾ. ') + (P.mass || []).map(d => L(d) + ': ' + d.items.map(i => i.time + ', ' + L(i)).join('. ')).join('. ');
    else if (which === 'programmes') { const u = upcoming(); s = u.length ? t('Next programme: ', 'അടുത്ത പരിപാടി: ') + u.map(p => `${L(p)}, ${fmtDate(p.date)}, ${p.time}, ${lang === 'ml' ? p.placeMl : p.placeEn}`).join('. ') : t('No upcoming programmes.', 'വരാനിരിക്കുന്ന പരിപാടികളില്ല.'); }
    else if (which === 'ads') s = (P.ads || []).map(a => L(a) + '. ' + (lang === 'ml' ? a.textMl : a.textEn)).join(' ');
    else { const A = P.auditorium || {}; s = L(A) + '. ' + (A.features || []).map(L).join('. ') + '. ' + (A.rates || []).map(r => L(r) + ' ' + r.price).join('. '); }
    lang = keep; return s;
  }

  if (el) {
    el.addEventListener('click', e => {
      if (e.target === el) close();
      const g = e.target.closest('[data-goto]'); if (g) { tab = g.dataset.goto; render(); }
      const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; if (audio) audio.stopSpeech(); render(); }
    });
    el.querySelector('.parish-tabs').addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = [...el.querySelectorAll('[data-tab]')]; const i = tabs.findIndex(b => b.dataset.tab === tab);
      tab = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].dataset.tab; render();
      el.querySelector('[aria-selected="true"]').focus();
    });
    $('parish-close').addEventListener('click', close);
    $('parish-read').addEventListener('click', () => {
      if (!audio) return;
      audio.ensureContext();
      if (audio.isSpeaking) { audio.stopSpeech(); return; }
      audio.speakStation(l => tabText(tab, l), lang);
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') { // keep focus inside the dialog
        const f = [...el.querySelectorAll('button, a[href], input, select, textarea')].filter(x => !x.disabled && x.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }

  // ---------- Painted boards for the 3D world ----------
  function fit(ctx, text, maxW, size, weight, family, minSize) {
    let s = size;
    do { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; s -= 2; } while (s > minSize);
    return s;
  }
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/), out = []; let cur = '';
    words.forEach(w => { const tst = cur ? cur + ' ' + w : w; if (ctx.measureText(tst).width > maxW && cur) { out.push(cur); cur = w; } else cur = tst; });
    if (cur) out.push(cur); return out;
  }
  function board(ctx, w, h, head, headCol) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f3e6c9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = headCol; ctx.fillRect(0, 0, w, 118);
    ctx.fillStyle = '#d6a53a'; ctx.fillRect(0, 118, w, 8);
    ctx.fillStyle = '#fff8e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${lang === 'ml' ? 52 : 60}px ${lang === 'ml' ? '"Noto Sans Malayalam"' : '"Fraunces", Georgia'}, sans-serif`;
    ctx.fillText(head, w / 2, 62);
    if (P.sample) { ctx.font = `700 20px ${SANS()}`; ctx.fillStyle = '#ffe29a'; ctx.textAlign = 'right'; ctx.fillText(t('SAMPLE', 'മാതൃക'), w - 18, 102); }
    ctx.textAlign = 'left';
  }
  const SANS = () => (lang === 'ml' ? '"Noto Sans Malayalam", sans-serif' : '"Nunito", "Noto Sans Malayalam", sans-serif');

  function paintNoticeBoard(ctx, w, h, curLang) {
    lang = curLang || lang;
    board(ctx, w, h, t('PARISH NOTICES', 'ഇടവക അറിയിപ്പുകൾ'), '#7d1f1a');
    const colW = w / 2 - 50; let y = 170;
    // Left column: Mass timings
    ctx.fillStyle = '#7d1f1a'; ctx.font = `800 40px ${SANS()}`; ctx.fillText('⛪ ' + t('Mass Times', 'കുർബാന സമയം'), 36, y); y += 54;
    (P.mass || []).slice(0, 3).forEach(d => {
      ctx.fillStyle = '#2d5a3f'; ctx.font = `800 32px ${SANS()}`; ctx.fillText(L(d), 36, y); y += 40;
      d.items.slice(0, 4).forEach(i => {
        ctx.fillStyle = '#21180f'; ctx.font = `800 30px ${SANS()}`; ctx.fillText(i.time, 50, y);
        const fs = fit(ctx, L(i), colW - 170, 28, 700, SANS(), 18); ctx.fillStyle = '#3b2c20'; ctx.font = `700 ${fs}px ${SANS()}`; ctx.fillText(L(i), 200, y); y += 36;
      }); y += 10;
    });
    // Right column: next programme + latest notices
    const x2 = w / 2 + 24; let y2 = 170;
    ctx.fillStyle = '#d6a53a'; ctx.fillRect(w / 2 - 4, 150, 4, h - 190);
    const nxt = upcoming()[0];
    ctx.fillStyle = '#7d1f1a'; ctx.font = `800 40px ${SANS()}`; ctx.fillText('📅 ' + t('Next Programme', 'അടുത്ത പരിപാടി'), x2, y2); y2 += 52;
    if (nxt) {
      ctx.fillStyle = '#21180f'; ctx.font = `800 34px ${SANS()}`;
      wrap(ctx, L(nxt), colW).slice(0, 2).forEach(l => { ctx.fillText(l, x2, y2); y2 += 42; });
      ctx.fillStyle = '#2d5a3f'; ctx.font = `700 30px ${SANS()}`; ctx.fillText(`${fmtDate(nxt.date)} · ${nxt.time}`, x2, y2); y2 += 56;
    } else { ctx.fillStyle = '#3b2c20'; ctx.font = `700 30px ${SANS()}`; ctx.fillText(t('Coming soon', 'ഉടൻ'), x2, y2); y2 += 56; }
    ctx.fillStyle = '#7d1f1a'; ctx.font = `800 40px ${SANS()}`; ctx.fillText('📌 ' + t('Notices', 'അറിയിപ്പുകൾ'), x2, y2); y2 += 50;
    recentNotices().slice(0, 3).forEach(n => {
      ctx.fillStyle = '#21180f'; ctx.font = `700 28px ${SANS()}`;
      const lines = wrap(ctx, '• ' + L(n), colW).slice(0, 3);
      if (y2 + lines.length * 34 > h - 30) return;
      lines.forEach(l => { ctx.fillText(l, x2, y2); y2 += 34; }); y2 += 10;
    });
  }

  function paintAdBoard(ctx, w, h, curLang) {
    lang = curLang || lang;
    const A = P.auditorium || {};
    board(ctx, w, h, t('BOOK OUR AUDITORIUM', 'ഓഡിറ്റോറിയം ബുക്ക് ചെയ്യൂ'), '#1f4a7a');
    ctx.fillStyle = '#1f4a7a'; ctx.font = `800 46px ${SANS()}`;
    const name = L(A); const fs = fit(ctx, name, w - 80, 46, 800, SANS(), 26); ctx.font = `800 ${fs}px ${SANS()}`; ctx.fillText(name, 40, 180);
    let y = 240;
    (A.features || []).forEach(f => { ctx.fillStyle = '#21180f'; ctx.font = `700 32px ${SANS()}`; ctx.fillText('✔ ' + L(f), 50, y); y += 44; });
    y += 6;
    (A.rates || []).slice(0, 2).forEach(r => { ctx.fillStyle = '#7d1f1a'; ctx.font = `800 32px ${SANS()}`; ctx.fillText(`${L(r)}: ${r.price}`, 50, y); y += 44; });
    // Church ads strip
    const ads = (P.ads || []).filter(a => !a.tab).slice(0, 3);
    const top = h - 190; ctx.fillStyle = '#2d5a3f'; ctx.fillRect(0, top, w, 190);
    const cw = w / Math.max(1, ads.length);
    ads.forEach((a, i) => {
      const x = i * cw + 24; ctx.fillStyle = '#ffe9a8'; ctx.font = `800 30px ${SANS()}`;
      const ttl = (a.icon || '') + ' ' + L(a);
      wrap(ctx, ttl, cw - 40).slice(0, 2).forEach((l, k) => ctx.fillText(l, x, top + 44 + k * 36));
      ctx.fillStyle = '#f4f0e4'; ctx.font = `700 22px ${SANS()}`;
      wrap(ctx, lang === 'ml' ? a.textMl : a.textEn, cw - 40).slice(0, 2).forEach((l, k) => ctx.fillText(l, x, top + 126 + k * 28));
    });
  }

  window.parishUI = {
    open, close, isOpen,
    setLang(l) { lang = l === 'ml' ? 'ml' : 'en'; if (isOpen()) render(); },
    paintNoticeBoard, paintAdBoard
  };
})();
