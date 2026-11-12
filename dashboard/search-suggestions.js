/* Google query autocomplete for a static page, including dictated input events. */
(() => {
  const input = document.getElementById('googleQuery');
  const form = document.getElementById('googleSearch');
  const list = document.getElementById('googleSuggestions');
  const status = document.getElementById('googleSearchStatus');
  const callbacks = window.dashboardSearchCallbacks = Object.create(null);
  let suggestions = [], active = -1, generation = 0, sequence = 0;
  let debounce, cancelRequest, composing = false;

  function close() {
    list.hidden = true; input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant'); active = -1;
    for (const option of list.children) option.setAttribute('aria-selected','false');
    status.textContent = '';
  }
  function cancel() {
    generation++; clearTimeout(debounce);
    if (cancelRequest) cancelRequest();
    cancelRequest = undefined;
  }
  function dismiss() { cancel(); close(); }
  function choose(index) {
    if (!suggestions[index]) return;
    input.value = suggestions[index]; dismiss(); form.requestSubmit();
  }
  function highlight(index) {
    active = index;
    for (const [i, option] of Array.from(list.children).entries()) option.setAttribute('aria-selected',String(i === index));
    const option = list.children[index];
    if (option) {
      input.setAttribute('aria-activedescendant',option.id);
      option.scrollIntoView({block:'nearest'});
    }
  }
  function render(items) {
    suggestions = items; active = -1; list.replaceChildren();
    input.removeAttribute('aria-activedescendant');
    items.forEach((text,index) => {
      const option = document.createElement('li');
      option.id = 'googleSuggestion-' + index;
      option.setAttribute('role','option'); option.setAttribute('aria-selected','false');
      option.textContent = text;
      option.addEventListener('pointerdown',event => event.preventDefault());
      option.addEventListener('click',() => choose(index));
      list.append(option);
    });
    list.hidden = !items.length;
    input.setAttribute('aria-expanded',String(Boolean(items.length)));
    status.textContent = items.length ? items.length + ' Google suggestions. Use up and down arrows, then Enter to search.' : '';
  }
  function request(query, version) {
    const key = 'r' + (++sequence);
    const script = document.createElement('script');
    let timeout;
    const cleanup = () => {
      clearTimeout(timeout); delete callbacks[key]; script.remove();
      if (cancelRequest === cleanup) cancelRequest = undefined;
    };
    cancelRequest = cleanup;
    callbacks[key] = data => {
      cleanup();
      if (version !== generation || input.value.trim() !== query || document.activeElement !== input) return;
      const items = Array.isArray(data?.[1]) ? data[1].filter(item=>typeof item === 'string') : [];
      render([...new Set(items)].slice(0,10));
    };
    script.onerror = () => {
      cleanup();
      if (version === generation) {close();status.textContent='Suggestions unavailable. Press Enter to search Google.';}
    };
    // JSONP avoids the suggestion endpoint's lack of cross-origin fetch headers.
    // Google guards callbacks with `callback && callback(...)`; removed properties are safe.
    const url = new URL('https://suggestqueries.google.com/complete/search');
    url.search = new URLSearchParams({client:'chrome',q:query,hl:(navigator.language || 'en').split('-')[0],callback:'dashboardSearchCallbacks.'+key});
    script.src = url.href; script.referrerPolicy = 'no-referrer';
    timeout = setTimeout(script.onerror,5000);
    document.head.append(script);
  }
  function update() {
    cancel(); close(); suggestions = [];
    const query = input.value.trim();
    if (!query || composing) return;
    const version = generation;
    debounce = setTimeout(()=>request(query,version),200);
  }
  input.addEventListener('input',update);
  input.addEventListener('compositionstart',()=>{composing=true;dismiss();});
  input.addEventListener('compositionend',()=>{composing=false;update();});
  input.addEventListener('focus',()=>{if(input.value.trim()) update();});
  input.addEventListener('blur',dismiss);
  input.addEventListener('keydown',event => {
    if (composing || event.isComposing) return;
    if (event.key === 'Escape' || event.key === 'Tab') {dismiss();return;}
    if (list.hidden || !suggestions.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      highlight(active < 0 ? (event.key === 'ArrowDown' ? 0 : suggestions.length-1) : (active+(event.key === 'ArrowDown'?1:-1)+suggestions.length)%suggestions.length);
    } else if (event.key === 'Enter' && active >= 0) {event.preventDefault();choose(active);}
  });
  form.addEventListener('submit',dismiss);
  document.addEventListener('pointerdown',event=>{if(!form.contains(event.target)) dismiss();});
})();
