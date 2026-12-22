(() => {
  const licenses = [
    { id: "solo", label: "Solo copy", cents: 100, detail: "Personal use by one musician" },
    { id: "choir", label: "Choir/group license", cents: 1000, detail: "Up to 20 singers" },
    { id: "unlimited", label: "Unlimited church/group license", cents: 2375, detail: "Unlimited use within one church or group" }
  ];
  const money = cents => "$" + (cents / 100).toFixed(cents % 100 ? 2 : 0);
  const $ = id => document.getElementById(id);
  const config = window.musicPayments;
  const catalog = $("catalog");
  const sidebar = document.querySelector(".checkout");
  let piece = {title: document.body.dataset.compositionTitle, slug: document.body.dataset.slug};
  let license = licenses[0];
  function make(tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function link(text, href, cls) {
    const a = make("a", text, cls);
    a.href = href;
    return a;
  }
  function renderCheckout() {
    const total = money(license.cents);
    const memo = [piece.title, license.label, total].join(" · ");
    $("selected-title").textContent = piece.title;
    $("selected-price").textContent = total;
    $("payment-memo").textContent = memo;
    $("copy-memo").textContent = "Copy memo";
    for (const option of $("license-options").children) {
      const selected = option.dataset.license === license.id;
      option.classList.toggle("active", selected);
      option.setAttribute("aria-pressed", selected);
    }
    const entry = config.hosted[piece.slug]?.[license.id];
    const hosted = entry?.cents === license.cents ? entry : {};
    const grid = $("payments");
    grid.replaceChildren();
    const instructions = $("payment-instructions");
    instructions.replaceChildren();
    const unavailable = [];
    const shared = config.licenseCheckout;
    function showInstructions(text) {
      instructions.textContent = text;
      instructions.hidden = false;
    }
    instructions.hidden = true;
    if (shared?.startsWith("https://www.paypal.com/") || shared?.startsWith("https://paypal.com/")) {
      const checkout = link("PayPal or card", shared, "payment-link");
      checkout.target = "_blank";
      checkout.rel = "noopener noreferrer";
      grid.append(checkout);
      const guide = make("p","At PayPal, enter “" + piece.title + "” and choose " + license.label + " (" + total + "). Card and Venmo availability depends on your device and account.");
      guide.className = "small";
      guide.style.gridColumn = "1 / -1";
      grid.append(guide);
    }
    const methods = grid.children.length ? [] : [["Credit card",hosted.card],["PayPal",hosted.paypal]];
    methods.push(["Venmo",config.venmo]);
    for (const [label, url] of methods) {
      if (!url || !url.startsWith("https://")) { unavailable.push(label); continue; }
      const pay = link(label, url, "payment-link");
      pay.target = "_blank";
      pay.rel = "noopener noreferrer";
      if (label === "Venmo") {
        pay.textContent = "Open Venmo";
        pay.onclick = () => showInstructions("In Venmo, verify the recipient, enter " + total + " and paste the memo above. Mark it as a purchase. If that option is unavailable for a personal profile, do not send the payment.");
      }
      grid.append(pay);
    }
    if (config.zelle?.recipient && config.zelle?.name) {
      const zelle = make("button","Zelle","payment-link");
      zelle.onclick = () => showInstructions("In your banking app, use Zelle to send " + total + " to " + config.zelle.recipient + ". Confirm that the recipient is " + config.zelle.name + " before sending. Include the memo above.");
      grid.append(zelle);
    } else unavailable.push("Zelle");
    $("manual-note").textContent = config.venmo ? "Enter the total and memo in Venmo. Use a business profile or mark the payment as a purchase. Transfers are confirmed manually." : "";
    const request = $("request-payment");
    request.hidden = !unavailable.length;
    request.textContent = "Ask about " + unavailable.map(x => x === "Credit card" ? "credit card" : x).join(", ").replace(/, ([^,]+)$/, " or $1");
    const url = new URL(catalog ? "../index.html" : "../../../index.html", location.href);
    url.searchParams.set("inquiry","score");
    url.searchParams.set("score",piece.title);
    url.searchParams.set("license",license.id);
    url.hash = "contact-form";
    request.href = url.href;
  }
  $("copy-memo").onclick = async () => {
    const memo = $("payment-memo");
    try {
      await navigator.clipboard.writeText(memo.textContent);
      $("copy-memo").textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(memo);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      $("copy-memo").textContent = "Select and copy";
    }
  };
  for (const item of licenses) {
    const button = make("button",null,"license-button");
    button.dataset.license = item.id;
    button.append(make("strong", item.label), make("b",money(item.cents)),make("span",item.detail,"small"));
    button.onclick = () => { license = item; renderCheckout(); };
    $("license-options").append(button);
  }
  if (!catalog) { renderCheckout(); return; }
  function choose(composition, scroll) {
    piece = composition;
    for (const row of catalog.children) {
      const selected = row.dataset.slug === piece.slug;
      row.classList.toggle("chosen",selected);
      row.querySelector("button").setAttribute("aria-pressed",selected);
    }
    renderCheckout();
    if (scroll && matchMedia("(max-width: 860px)").matches) {
      sidebar.scrollIntoView({block:"start"});
      sidebar.focus({preventScroll:true});
    }
  }
  for (const c of compositions) {
    const row = make("article",null,"panel composition-card");
    row.dataset.slug=c.slug;
    row.style.setProperty("--accent","hsl("+c.hueA+",75%,66%)");
    const title=make("h2");
    title.append(link(c.title,c.localDetailPath));
    const info=make("div",null,"piece-info");
    info.append(title,make("div",[c.instrumentation,c.difficulty,c.duration].join(" · "),"meta"));
    const sample=link("PDF",c.url,"sample");
    sample.target="_blank"; sample.rel="noopener";sample.setAttribute("aria-label","Preview PDF for "+c.title);
    const select=make("button","From "+money(licenses[0].cents),"select-score");
    select.setAttribute("aria-label","Choose "+c.title+" for checkout");
    select.onclick=()=>choose(c,true);
    row.append(info,sample,select);
    catalog.append(row);
  }
  choose(compositions[0],false);
})();
