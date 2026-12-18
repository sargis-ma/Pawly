/* In-app confirmation dialog: replaces the browser's confirm() in Pawly and Pawly Partner.
   ask({text, title, ok, cancel, danger, dismiss}) → Promise<true | false>
   - ok / cancel: verb-first button labels (cancel defaults to the app's «Отмена»)
   - danger: red OK button, focus starts on Cancel
   - dismiss: false = Esc and a tap outside do nothing (for choices where «cancel» also changes data)
   Keyboard: Tab stays inside, Esc = cancel, focus returns to where it was. Styles: .ask-* in each app's CSS. */
function ask(o){
  if(typeof o === 'string') o = {text: o};
  const tr = (k, fb) => { try { const v = t(k); return v && v !== k ? v : fb; } catch(e){ return fb; } };
  const prev = document.activeElement;
  document.querySelector('.ask-bg')?.remove();
  const bg = document.createElement('div');
  bg.className = 'ask-bg';
  bg.innerHTML = `<div class="ask" role="alertdialog" aria-modal="true" aria-describedby="askText"${o.title ? ' aria-labelledby="askTitle"' : ''}>
    ${o.title ? '<h2 id="askTitle"></h2>' : ''}<p id="askText"></p>
    <div class="ask-acts"><button type="button" class="btn ask-no"></button><button type="button" class="btn ask-yes ${o.danger ? 'danger' : 'primary'}"></button></div></div>`;
  if(o.title) bg.querySelector('#askTitle').textContent = o.title;
  bg.querySelector('#askText').textContent = o.text || '';
  const yes = bg.querySelector('.ask-yes'), no = bg.querySelector('.ask-no');
  yes.textContent = o.ok || tr('common.ok', 'OK');
  no.textContent = o.cancel || tr('common.cancel', tr('cancel', 'Cancel'));
  document.body.appendChild(bg);
  requestAnimationFrame(() => bg.classList.add('show'));
  (o.danger ? no : yes).focus();
  return new Promise(res => {
    const done = v => { document.removeEventListener('keydown', key, true); bg.classList.remove('show'); setTimeout(() => bg.remove(), 160);
      if(prev && prev.focus && document.contains(prev)) prev.focus(); res(v); };
    const key = e => {
      if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); if(o.dismiss !== false) done(false); }
      else if(e.key === 'Tab'){ e.preventDefault(); (document.activeElement === yes ? no : yes).focus(); }
    };
    document.addEventListener('keydown', key, true);
    yes.onclick = () => done(true); no.onclick = () => done(false);
    bg.onclick = e => { if(e.target === bg && o.dismiss !== false) done(false); };
  });
}
