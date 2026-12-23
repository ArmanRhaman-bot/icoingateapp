const $ = selector => document.querySelector(selector);

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

async function api(path, body) {
  const options = body === undefined
    ? { credentials: 'same-origin' }
    : {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-icg': '1' },
        body: JSON.stringify(body)
      };

  const response = await fetch('/app/' + path, options);
  const data = await response.json().catch(() => ({ error: 'Unreadable server response' }));

  if (response.status === 401 && path !== 'login') {
    login();
    throw new Error('Your session expired. Please sign in again.');
  }

  if (!response.ok) throw new Error(data.error || data.message || 'Request failed');
  return data;
}

function formatValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function show(data) {
  const list = Array.isArray(data) ? data : Object.values(data || {}).find(Array.isArray);

  if (list) {
    if (!list.length) return '<p class="muted">No records yet.</p>';
    if (typeof list[0] !== 'object' || list[0] === null) {
      return `<p>${list.map(esc).join(', ')}</p>`;
    }

    const keys = Object.keys(list[0]);
    return `<div class="table-wrap"><table><thead><tr>${keys.map(key => `<th>${esc(key)}</th>`).join('')}</tr></thead><tbody>${list.map(item => `<tr>${keys.map(key => `<td>${esc(formatValue(item[key]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  if (!data || typeof data !== 'object') return `<p>${esc(data)}</p>`;

  return `<div class="table-wrap"><table><tbody>${Object.entries(data).map(([key, value]) => `<tr><th>${esc(key)}</th><td>${esc(formatValue(value))}</td></tr>`).join('')}</tbody></table></div>`;
}

async function load(element, path) {
  element.innerHTML = '<p class="muted">Loading…</p>';
  try {
    element.innerHTML = show(await api(path));
  } catch (error) {
    element.innerHTML = `<p class="error">${esc(error.message)}</p>`;
  }
}

const card = (title, content = '') =>
  `<article class="card"><h2>${title}</h2>${content}</article>`;

const chainSelect = `
  <label>Network
    <select name="chain" required>
      ${['BEP20', 'TRC20', 'ERC20', 'SOLANA', 'CNG20'].map(chain => `<option value="${chain}">${chain}</option>`).join('')}
    </select>
  </label>`;

function login() {
  $('#nav').innerHTML = '';
  $('#view').innerHTML = `
    <div class="login-shell">
      <div class="login-logo">i</div>
      <h1>Welcome back</h1>
      <p class="muted">Sign in to your iCoinGate wallet dashboard.</p>
      <form id="login-form" class="form">
        <label>App password
          <input type="password" name="password" placeholder="Enter app password" autocomplete="current-password" required>
        </label>
        <button class="primary" type="submit">Sign in</button>
        <p id="login-error" class="error"></p>
      </form>
    </div>`;
  $('#login-form').onsubmit = async event => {
    event.preventDefault();
    const output = $('#login-error');
    output.textContent = 'Signing in…';
    try {
      await api('login', Object.fromEntries(new FormData(event.target)));
      render();
    } catch (error) {
      output.textContent = error.message;
    }
  };
}

const pages = {
  home() {
    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">OVERVIEW</p><h1>Wallet dashboard</h1><p class="muted">Manage your iCoinGate wallet activity.</p></div></div>
      <div class="grid-two">
        ${card('Wallet balance', '<div id="balance-data"><p class="muted">Loading…</p></div>')}
        ${card('Recent deposits', '<div id="deposit-data"><p class="muted">Loading…</p></div>')}
      </div>`;
    load($('#balance-data'), 'balance');
    load($('#deposit-data'), 'deposits');
  },

  wallet() {
    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">ASSETS</p><h1>My wallet</h1><p class="muted">View your available wallet balance.</p></div></div>
      <div class="action-row"><a class="button-link primary" href="/deposit">Deposit</a><a class="button-link" href="/withdraw">Withdraw</a></div>
      ${card('Balance details', '<div id="wallet-balance">Loading…</div>')}`;
    load($('#wallet-balance'), 'balance');
  },

  history() {
    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">ACTIVITY</p><h1>Transaction history</h1><p class="muted">Review deposits and check withdrawal references.</p></div></div>
      ${card('Deposit history', '<div id="history-deposits">Loading…</div>')}
      ${card('Check withdrawal status', `
        <form id="status-form" class="form-inline">
          <input name="key" placeholder="Withdrawal reference / idempotency key" required>
          <button class="primary" type="submit">Check status</button>
        </form>
        <div id="status-result"></div>`)}
    `;
    load($('#history-deposits'), 'deposits');
    $('#status-form').onsubmit = event => {
      event.preventDefault();
      const key = event.target.key.value.trim();
      load($('#status-result'), 'status/' + encodeURIComponent(key));
    };
  },

  deposit() {
    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">ADD FUNDS</p><h1>Deposit crypto</h1><p class="muted">Generate a deposit address for the selected network.</p></div></div>
      ${card('Generate deposit address', `
        <form id="deposit-form" class="form">
          ${chainSelect}
          <label>Customer ID
            <input name="customerId" placeholder="Enter customer ID" maxlength="64" required>
          </label>
          <button class="primary" type="submit">Generate address</button>
        </form>
        <div class="notice">Only send assets using the selected network. Sending funds on the wrong network may result in permanent loss.</div>
        <div id="deposit-result"></div>
        <div id="deposit-qr"></div>`)}
    `;

    $('#deposit-form').onsubmit = async event => {
      event.preventDefault();
      const output = $('#deposit-result');
      const qr = $('#deposit-qr');
      output.innerHTML = '<p class="muted">Generating address…</p>';
      qr.innerHTML = '';

      try {
        const params = new URLSearchParams(new FormData(event.target));
        const data = await api('address?' + params.toString());
        const address = data.address || data.data?.address || data.depositAddress || data.data?.depositAddress;

        output.innerHTML = show(data);
        if (address) {
          const addressBox = document.createElement('div');
          addressBox.className = 'address-box';
          addressBox.innerHTML = `<span class="muted">Deposit address</span><code>${esc(address)}</code><button type="button" id="copy-address">Copy address</button>`;
          output.prepend(addressBox);

          if (window.QRCode) new QRCode(qr, { text: address, width: 190, height: 190 });
          $('#copy-address').onclick = async () => {
            try {
              await navigator.clipboard.writeText(address);
              $('#copy-address').textContent = 'Copied';
            } catch {
              $('#copy-address').textContent = 'Copy unavailable';
            }
          };
        }
      } catch (error) {
        output.innerHTML = `<p class="error">${esc(error.message)}</p>`;
      }
    };
  },

  withdraw() {
    let idempotencyKey = crypto.randomUUID();

    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">SEND FUNDS</p><h1>Withdraw crypto</h1><p class="muted">Review all details carefully before confirming.</p></div></div>
      ${card('Withdrawal request', `
        <form id="withdraw-form" class="form">
          ${chainSelect}
          <label>Coin
            <input name="token" placeholder="Example: USDT" maxlength="12" required>
          </label>
          <label>Destination address
            <input name="toAddress" placeholder="Paste destination wallet address" required>
          </label>
          <label>Amount
            <input name="amount" inputmode="decimal" placeholder="0.00" required>
          </label>
          <label>App password
            <input name="password" type="password" placeholder="Confirm your app password" required>
          </label>
          <button class="primary" type="submit">Review withdrawal</button>
        </form>
        <div id="withdraw-result"></div>`)}
      ${card('Fees and limits', '<div id="withdraw-info">Loading…</div>')}
    `;

    load($('#withdraw-info'), 'withdraw-info');

    $('#withdraw-form').onsubmit = event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.target));
      values.token = values.token.trim().toUpperCase();
      values.toAddress = values.toAddress.trim();
      values.idempotencyKey = idempotencyKey;

      const output = $('#withdraw-result');
      output.innerHTML = `
        <div class="confirm-panel">
          <h3>Confirm withdrawal details</h3>
          <p><strong>Amount:</strong> ${esc(values.amount)} ${esc(values.token)}</p>
          <p><strong>Network:</strong> ${esc(values.chain)}</p>
          <p><strong>Destination:</strong> <code>${esc(values.toAddress)}</code></p>
          <p class="muted">Reference: ${esc(idempotencyKey)}</p>
          <button class="primary" id="confirm-withdraw" type="button">Confirm withdrawal</button>
          <button id="cancel-withdraw" type="button">Cancel</button>
        </div>`;

      $('#cancel-withdraw').onclick = () => {
        output.innerHTML = '';
        idempotencyKey = crypto.randomUUID();
      };

      $('#confirm-withdraw').onclick = async buttonEvent => {
        const button = buttonEvent.currentTarget;
        button.disabled = true;
        button.textContent = 'Submitting…';

        try {
          const result = await api('withdraw', values);
          output.innerHTML = `<div class="success">Request response</div>${show(result)}<p class="muted">Reference: ${esc(idempotencyKey)}</p>`;
          idempotencyKey = crypto.randomUUID();
        } catch (error) {
          output.innerHTML = `<p class="error">${esc(error.message)}</p><p class="muted">Reference: ${esc(idempotencyKey)}. Check status before retrying.</p>`;
          button.disabled = false;
          button.textContent = 'Confirm withdrawal';
        }
      };
    };
  },

  trade() {
    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">MARKETS</p><h1>Trade & swap</h1><p class="muted">Spot trading will be available after market and order API integration.</p></div></div>
      ${card('Trading', '<p class="muted">Trading is not connected yet. This page does not place orders or move funds.</p><button disabled>Buy</button> <button disabled>Sell</button> <button disabled>Swap</button>')}
    `;
  },

  profile() {
    $('#view').innerHTML = `
      <div class="welcome"><div><p class="eyebrow">ACCOUNT</p><h1>Profile & settings</h1><p class="muted">Manage your web app session.</p></div></div>
      ${card('Session', '<p>Signed in to the iCoinGate wallet dashboard.</p><button class="danger" id="logout">Sign out</button>')}
    `;

    $('#logout').onclick = async () => {
      try {
        await api('logout', {});
        login();
      } catch (error) {
        alert(error.message);
      }
    };
  }
};

const tabs = [
  ['home', 'Home'],
  ['wallet', 'Wallet'],
  ['deposit', 'Deposit'],
  ['withdraw', 'Withdraw'],
  ['history', 'History'],
  ['trade', 'Trade'],
  ['profile', 'Profile']
];

function render() {
  const path = location.pathname.slice(1);
  const page = Object.hasOwn(pages, path) ? path : 'home';

  $('#nav').innerHTML = tabs.map(([key, label]) =>
    `<a href="/${key}" class="${key === page ? 'on' : ''}">${label}</a>`
  ).join('');

  pages[page]();
}

$('#theme').addEventListener('click', () => {
  const light = document.documentElement.classList.toggle('light');
  try { localStorage.setItem('icg-theme', light ? 'light' : 'dark'); } catch {}
});

try {
  if (localStorage.getItem('icg-theme') === 'light') {
    document.documentElement.classList.add('light');
  }
} catch {}

window.addEventListener('popstate', render);

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="/"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null, '', link.getAttribute('href'));
  render();
});

// Initial screen is the login page. The API will authenticate protected pages.
login();