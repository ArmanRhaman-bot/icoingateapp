const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
async function api(path, body) {
  const r = await fetch('/app/' + path, body ? {method:'POST', headers:{'content-type':'application/json','x-icg':'1'}, body:JSON.stringify(body)} : {});
  const d = await r.json().catch(() => ({error:'Unreadable response'}));
  if (r.status === 401) login();
  if (!r.ok) throw new Error(d.error || d.message || 'Request failed');
  return d;
}
// Shows whatever the backend returns, without assuming field names
function show(d) {
  const list = Array.isArray(d) ? d : Object.values(d || {}).find(Array.isArray);
  if (list) {
    if (!list.length) return '<p>No records yet.</p>';
    if (typeof list[0] !== 'object') return `<p>${list.map(esc).join(', ')}</p>`;
    const keys = Object.keys(list[0]);
    return `<table><tr>${keys.map(k=>`<th>${esc(k)}</th>`).join('')}</tr>${list.map(x=>`<tr>${keys.map(k=>`<td>${esc(typeof x[k]==='object'?JSON.stringify(x[k]):x[k])}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  return `<table>${Object.entries(d||{}).map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(typeof v==='object'?JSON.stringify(v):v)}</td></tr>`).join('')}</table>`;
}
async function load(el, path) {
  el.textContent = 'Loading…';
  try { el.innerHTML = show(await api(path)); } catch (e) { el.textContent = e.message; }
}
const card = (title, html='') => `<div class="card"><h2>${title}</h2>${html}</div>`;
const chainSelect = `<select name="chain">${['BEP20','TRC20','ERC20','SOLANA','CNG20'].map(c=>`<option>${c}</option>`).join('')}</select>`;
function login() {
  $('#view').innerHTML = card('Sign in', '<form id="f"><input type="password" name="password" placeholder="Password" required><button class="go">Sign in</button><p id="out"></p></form>');
  $('#f').onsubmit = async e => { e.preventDefault(); try { await api('login', Object.fromEntries(new FormData(e.target))); render(); } catch (x) { $('#out').textContent = x.message; } };
}
const pages = {
  home() { $('#view').innerHTML = card('Balance','<div id="a"></div>') + card('Recent deposits','<div id="b"></div>'); load($('#a'),'balance'); load($('#b'),'deposits'); },
  wallet() { $('#view').innerHTML = card('Wallet','<a href="/deposit"><button class="go">Deposit</button></a> <a href="/withdraw"><button>Withdraw</button></a><div id="a"></div>'); load($('#a'),'balance'); },
  history() { $('#view').innerHTML = card('Deposit history','<div id="a"></div>') + card('Withdrawal status','<form id="f"><input name="key" placeholder="Idempotency key" required><button>Check status</button></form><div id="b"></div>'); load($('#a'),'deposits'); $('#f').onsubmit = e => { e.preventDefault(); load($('#b'),'status/'+encodeURIComponent(e.target.key.value)); }; },
  deposit() {
    $('#view').innerHTML = card('Deposit', `<form id="f">${chainSelect}<input name="customerId" placeholder="Customer ID" required><button class="go">Get address</button></form><p>Send only assets on the selected network. A wrong network can lose funds.</p><div id="a"></div><div id="qr"></div>`);
    $('#f').onsubmit = async e => { e.preventDefault(); $('#a').textContent='Loading…'; $('#qr').innerHTML='';
      try { const d = await api('address?' + new URLSearchParams(new FormData(e.target)));
        const address = d.address || d.data?.address;
        $('#a').innerHTML = show(d) + (address ? '<button id="copy">Copy address</button>' : '');
        if (address) { new QRCode($('#qr'), {text:address, width:180, height:180}); $('#copy').onclick = async ev => { await navigator.clipboard.writeText(address); ev.target.textContent='Copied'; }; }
      } catch (x) { $('#a').textContent = x.message; } };
  },
  withdraw() {
    let id = crypto.randomUUID();
    $('#view').innerHTML = card('Withdraw', `<form id="f">${chainSelect}<input name="token" placeholder="Coin, e.g. USDT" required><input name="toAddress" placeholder="Destination address" required><input name="amount" inputmode="decimal" placeholder="Amount" required><input name="password" type="password" placeholder="Confirm your password" required><button class="go">Review withdrawal</button></form><div id="a"></div>`) + card('Fees and limits','<div id="i"></div>');
    load($('#i'),'withdraw-info');
    $('#f').oninput = () => { $('#a').innerHTML=''; };
    $('#f').onchange = e => { if (e.target.name !== 'password') id = crypto.randomUUID(); };
    $('#f').onsubmit = e => { e.preventDefault(); const v = {...Object.fromEntries(new FormData(e.target)), idempotencyKey:id};
      v.token = v.token.trim().toUpperCase(); v.toAddress = v.toAddress.trim();
      $('#a').innerHTML = `<p>Send <b>${esc(v.amount)} ${esc(v.token)}</b> on ${esc(v.chain)} to <code>${esc(v.toAddress)}</code>?<br>Reference: <code>${id}</code></p><button class="go" id="ok">Confirm withdrawal</button>`;
      $('#ok').onclick = async ev => { ev.target.disabled = true; try { $('#a').innerHTML = show(await api('withdraw', v)) + `<p>Reference: <code>${esc(v.idempotencyKey)}</code></p>`; } catch (x) { $('#a').innerHTML = `<p>${esc(x.message)}</p><p>Reference: <code>${esc(v.idempotencyKey)}</code></p>`; } };
    };
  },
  trade() { $('#view').innerHTML = card('Trade and swap', '<p>Not available yet. The backend needs market data, quote and order endpoints.</p><button disabled>Buy</button> <button disabled>Sell</button> <button disabled>Swap</button>'); },
  profile() { $('#view').innerHTML = card('Profile', '<p>Signed in as the account operator.</p><button id="out">Sign out</button>'); $('#out').onclick = async () => { await api('logout',{}); login(); }; }
};
const tabs = [['home','Home'],['wallet','Wallet'],['trade','Trade'],['history','History'],['profile','Profile'],['deposit','Deposit',1],['withdraw','Withdraw',1]];
function render() {
  const path = location.pathname.slice(1);
  const page = Object.hasOwn(pages, path) ? path : 'home';
  $('#nav').innerHTML = tabs.map(([k,n,w])=>`<a href="/${k}" class="${k===page?'on':''} ${w?'wide':''}">${n}</a>`).join('');
  pages[page]();
}
$('#theme').onclick = () => { const l = document.documentElement.classList.toggle('light'); try { localStorage.theme = l ? 'light' : 'dark'; } catch {} };
try { if (localStorage.theme === 'light') document.documentElement.classList.add('light'); } catch {}
onpopstate = render;
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); render();
});
render();
