
const $ = s => document.querySelector(s);

const state = {
  balance: null,
  assets: [],
  asset: null,
  depositChain: 'BEP20',
  search: '',
  tab: 'Overview'
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  `&#${c.charCodeAt(0)};`
);

async function api(path, body) {
  const r = await fetch('/app/' + path, body ? {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-icg': '1'
    },
    body: JSON.stringify(body)
  } : {});

  const d = await r.json().catch(() => ({
    error: 'Invalid server response'
  }));

  if (r.status === 401) {
    login();
    throw new Error('Please sign in again');
  }

  if (!r.ok) throw new Error(d.error || d.message || 'Request failed');
  return d;
}

function money(v) {
  return Number.isFinite(Number(v))
    ? '$' + Number(v).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 6
      })
    : '$0.00';
}

function number(v) {
  return Number(v || 0).toLocaleString('en-US', {
    maximumFractionDigits: 10
  });
}

function findArray(d) {
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== 'object') return [];

  for (const key of ['assets', 'balances', 'coins', 'wallets', 'items', 'data']) {
    if (Array.isArray(d[key])) return d[key];
    if (d[key] && typeof d[key] === 'object') {
      const found = findArray(d[key]);
      if (found.length) return found;
    }
  }

  return [];
}

function normalizeAsset(x) {
  return {
    symbol: String(
      x.symbol || x.coin || x.currency || x.token || x.asset || 'UNKNOWN'
    ).toUpperCase(),

    name: x.name || x.coinName || x.symbol || x.currency || 'Asset',

    amount: Number(
      x.amount ?? x.balance ?? x.available ?? x.quantity ?? 0
    ),

    price: Number(
      x.price ?? x.usdPrice ?? x.currentPrice ?? 0
    ),

    usd: Number(
      x.usdValue ?? x.valueUSD ?? x.totalUsd ??
      x.usd ?? (
        Number(x.amount ?? x.balance ?? 0) *
        Number(x.price ?? x.usdPrice ?? 0)
      )
    ),

    change: Number(
      x.change24h ?? x.change ?? x.priceChangePercent ?? 0
    ),

    logo: x.logo || x.image || x.icon || ''
  };
}

function getAssets(d) {
  return findArray(d).map(normalizeAsset)
    .filter(x => x.symbol !== 'UNKNOWN');
}

function logo(a) {
  if (a.logo && /^https?:\/\//i.test(a.logo)) {
    return `<img src="${esc(a.logo)}" alt="${esc(a.symbol)}">`;
  }

  const icons = {
    USDT: '₮', USDC: '$', BTC: '₿', ETH: 'Ξ',
    BNB: '◆', TON: '💎', TRX: '△', SOL: '◎',
    CGATE: 'C'
  };

  return `<span>${esc(icons[a.symbol] || a.symbol.slice(0, 1))}</span>`;
}

function assetRow(a) {
  const change = a.change;
  return `
    <div class="asset-row" data-symbol="${esc(a.symbol)}">
      <div class="asset-left">
        <div class="coin-logo">${logo(a)}</div>
        <div class="asset-info">
          <strong>${esc(a.symbol)}</strong>
          <small>
            ${money(a.price)}
            <span class="${change >= 0 ? 'positive' : 'negative'}">
              ${change > 0 ? '+' : ''}${number(change)}%
            </span>
          </small>
        </div>
      </div>
      <div class="asset-right">
        <strong>${number(a.amount)}</strong>
        <small>${money(a.usd)}</small>
      </div>
    </div>`;
}

function totalBalance() {
  const d = state.balance || {};
  const raw = d.totalUsd ?? d.totalBalanceUSD ??
    d.total_balance_usd ?? d.usdBalance;

  if (raw !== undefined) return Number(raw) || 0;

  return state.assets.reduce((sum, a) => sum + a.usd, 0);
}

function cardAction(icon, label, page) {
  return `
    <button class="action" data-go="${page}">
      <span>${icon}</span>
      <small>${label}</small>
    </button>`;
}

function shell(title, content) {
  $('#view').innerHTML = `
    <div class="page">
      <h1>${title}</h1>
      ${content}
    </div>`;
}

function message(text) {
  $('#view').innerHTML = `
    <div class="page">
      <button class="back-link" data-go="wallet">← Back</button>
      <div class="notice">${esc(text)}</div>
    </div>`;
}

async function refreshBalance() {
  try {
    state.balance = await api('balance');
    state.assets = getAssets(state.balance);
  } catch (e) {
    if (e.message !== 'Please sign in again') console.error(e);
  }
}

function walletPage() {
  const total = totalBalance();

  shell('Wallet', `
    <div class="account">
      <div class="avatar">IC</div>
      <div>
        <strong>iCoinGate Account</strong>
        <small>Wallet Overview</small>
      </div>
    </div>

    <div class="tabs">
      ${['Overview', 'Funding', 'Trading'].map(t =>
        `<button class="${state.tab === t ? 'selected' : ''}"
          data-tab="${t}">${t}</button>`
      ).join('')}
    </div>

    <section class="balance-box">
      <div class="muted">Total balance <span>◉</span></div>
      <div class="total">${money(total)}
        <small>USD⌄</small>
      </div>
      <div class="actions">
        ${cardAction('↑', 'Withdraw', 'withdraw')}
        ${cardAction('↓', 'Deposit', 'deposit')}
        ${cardAction('⟳', 'Swap', 'swap')}
        ${cardAction('⇄', 'Transfer', 'transfer')}
      </div>
    </section>

    <section class="assets-section">
      <div class="section-heading">
        <h2>My assets</h2>
        <select id="assetFilter">
          <option value="all">All assets</option>
          <option value="positive">Positive balance</option>
        </select>
      </div>

      <div class="search">
        <span>⌕</span>
        <input id="assetSearch" placeholder="Search assets..."
          value="${esc(state.search)}">
      </div>

      <div id="assetList">
        ${renderAssetList()}
      </div>
    </section>
  `);
}

function renderAssetList() {
  let assets = state.assets.filter(a =>
    a.symbol.toLowerCase().includes(state.search.toLowerCase()) ||
    String(a.name).toLowerCase().includes(state.search.toLowerCase())
  );

  if ($('#assetFilter')?.value === 'positive') {
    assets = assets.filter(a => a.amount > 0);
  }

  if (!assets.length) {
    return `<div class="empty">No assets found.</div>`;
  }

  return assets.map(assetRow).join('');
}

function depositPage() {
  shell('Deposit', `
    <p class="description">
      If you don't have enough funds or want to top up your asset balance,
      you can do it in these ways:
    </p>

    <div class="deposit-options">
      <button class="option" data-go="deposit-crypto">
        <div class="option-icon">◉</div>
        <div><strong>Deposit Crypto</strong>
          <small>Top up from other wallets</small></div>
        <span>›</span>
      </button>

      <div class="or"><span></span>OR<span></span></div>

      <button class="option" data-go="transfer">
        <div class="option-icon">⟳</div>
        <div><strong>Transfer</strong>
          <small>Transfer between your balances</small></div>
        <span>›</span>
      </button>

      <button class="option" data-go="bank">
        <div class="option-icon">▤</div>
        <div><strong>Deposit from bank card</strong>
          <small>Card deposits are not configured</small></div>
        <span>›</span>
      </button>

      <button class="option" data-go="p2p">
        <div class="option-icon">P2P</div>
        <div><strong>Buy on P2P Market</strong>
          <small>Purchase from other users</small></div>
        <span>›</span>
      </button>
    </div>
  `);
}

function depositCryptoPage() {
  const assets = state.assets.filter(a => a.symbol !== 'UNKNOWN');

  shell('Asset to deposit', `
    <div class="search">
      <span>⌕</span>
      <input id="depositSearch" placeholder="Start typing, for example, USDT">
    </div>

    <div id="depositAssets">
      ${assets.length ? assets.map(a => `
        <button class="deposit-asset" data-asset="${esc(a.symbol)}">
          <div class="coin-logo">${logo(a)}</div>
          <div><strong>${esc(a.symbol)}</strong>
            <small>${number(a.amount)} ${esc(a.symbol)}</small></div>
        </button>
      `).join('') : '<div class="empty">No asset records available.</div>'}
    </div>
  `);
}

function depositNetworkPage() {
  const a = state.asset;
  if (!a) return depositCryptoPage();

  shell('Deposit ' + esc(a.symbol), `
    <p class="description">Select the deposit network.</p>

    <div class="network-list">
      ${['BEP20', 'TRC20', 'ERC20', 'SOLANA', 'CNG20'].map(c => `
        <button class="network" data-chain="${c}">
          <strong>${c}</strong><span>›</span>
        </button>
      `).join('')}
    </div>

    <p class="warning">
      Only send ${esc(a.symbol)} using the selected network.
      Sending through an unsupported network may result in lost funds.
    </p>
  `);
}

async function addressPage(chain) {
  const a = state.asset;
  shell('Deposit address', `
    <p class="description">${esc(a.symbol)} · ${esc(chain)}</p>
    <form id="addressForm">
      <label>Customer ID</label>
      <input name="customerId" placeholder="Enter customer ID" required>
      <button class="primary">Generate address</button>
    </form>
    <div id="addressResult"></div>
  `);

  $('#addressForm').onsubmit = async e => {
    e.preventDefault();
    const out = $('#addressResult');
    out.innerHTML = '<div class="empty">Generating address…</div>';

    try {
      const customerId = new FormData(e.target).get('customerId');
      const d = await api(
        'address?' + new URLSearchParams({chain, customerId})
      );

      const address = d.address || d.data?.address;

      out.innerHTML = `
        ${address ? `
          <div class="address-card">
            <h3>Your deposit address</h3>
            <div class="qr" id="qr"></div>
            <code>${esc(address)}</code>
            <button class="primary" id="copyAddress">Copy address</button>
          </div>
        ` : `<div class="notice">${esc(JSON.stringify(d))}</div>`}
      `;

      if (address) {
        new QRCode($('#qr'), {
          text: address,
          width: 190,
          height: 190
        });

        $('#copyAddress').onclick = async () => {
          await navigator.clipboard.writeText(address);
          $('#copyAddress').textContent = 'Copied ✓';
        };
      }
    } catch (x) {
      out.innerHTML = `<div class="notice error">${esc(x.message)}</div>`;
    }
  };
}

function withdrawPage() {
  shell('Withdraw', `
    <p class="description">Withdraw crypto to an external wallet.</p>
    <form id="withdrawForm">
      <label>Network</label>
      <select name="chain">
        ${['BEP20','TRC20','ERC20','SOLANA','CNG20'].map(c =>
          `<option>${c}</option>`).join('')}
      </select>

      <label>Asset</label>
      <input name="token" placeholder="e.g. USDT" required>

      <label>Destination address</label>
      <input name="toAddress" placeholder="Wallet address" required>

      <label>Amount</label>
      <input name="amount" type="number" step="any" min="0"
        placeholder="Enter amount" required>

      <label>Account password</label>
      <input name="password" type="password" required>

      <button class="primary">Review withdrawal</button>
    </form>
    <div id="withdrawResult"></div>
  `);

  $('#withdrawForm').onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    v.token = v.token.trim().toUpperCase();
    v.toAddress = v.toAddress.trim();
    v.idempotencyKey = crypto.randomUUID();

    $('#withdrawResult').innerHTML = `
      <div class="address-card">
        <h3>Confirm withdrawal</h3>
        <p>${esc(v.amount)} ${esc(v.token)}</p>
        <p>${esc(v.chain)}</p>
        <code>${esc(v.toAddress)}</code>
        <button class="primary" id="confirmWithdraw">Confirm withdrawal</button>
      </div>
    `;

    $('#confirmWithdraw').onclick = async ev => {
      ev.target.disabled = true;
      try {
        const result = await api('withdraw', v);
        $('#withdrawResult').innerHTML =
          `<div class="notice">${esc(JSON.stringify(result))}</div>`;
      } catch (x) {
        $('#withdrawResult').innerHTML =
          `<div class="notice error">${esc(x.message)}</div>`;
      }
    };
  };
}

function login() {
  $('#nav').style.display = 'none';
  $('#view').innerHTML = `
    <div class="login-page">
      <div class="login-logo">iCoinGate</div>
      <h1>Welcome back</h1>
      <p>Sign in to your wallet account.</p>
      <form id="loginForm">
        <input type="password" name="password"
          placeholder="Account password" required>
        <button class="primary">Sign in</button>
        <div id="loginError"></div>
      </form>
    </div>
  `;

  $('#loginForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('login', Object.fromEntries(new FormData(e.target)));
      $('#nav').style.display = '';
      await refreshBalance();
      navigate('wallet');
    } catch (x) {
      $('#loginError').textContent = x.message;
    }
  };
}

function navigate(page) {
  history.pushState({}, '', '/' + page);
  render();
}

async function render() {
  const page = location.pathname.slice(1) || 'wallet';

  if (page !== 'login') {
    try {
      if (!state.balance) await refreshBalance();
    } catch {}
  }

  $('#nav').querySelectorAll('a').forEach(a => {
    a.classList.toggle('active', a.dataset.page === page ||
      (page.startsWith('deposit') && a.dataset.page === 'wallet'));
  });

  $('#back').style.visibility =
    ['wallet','home'].includes(page) ? 'hidden' : 'visible';

  switch (page) {
    case 'home':
    case 'wallet': walletPage(); break;
    case 'deposit': depositPage(); break;
    case 'deposit-crypto': depositCryptoPage(); break;
    case 'deposit-network': depositNetworkPage(); break;
    case 'withdraw': withdrawPage(); break;
    case 'trade': message('Trading will be available after market and order APIs are connected.'); break;
    case 'p2p': message('P2P trading is not configured yet.'); break;
    case 'transfer': message('Internal transfer is not configured yet.'); break;
    case 'swap': message('Swap is not configured yet.'); break;
    case 'bank': message('Bank card deposits are not configured yet.'); break;
    case 'profile':
      shell('Profile', `
        <div class="option">
          <strong>iCoinGate Account</strong>
          <button id="logout" class="primary">Sign out</button>
        </div>
      `);
      $('#logout').onclick = async () => {
        await api('logout', {});
        state.balance = null;
        login();
      };
      break;
    default: walletPage();
  }
}

document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) {
    navigate(go.dataset.go);
    return;
  }

  const tab = e.target.closest('[data-tab]');
  if (tab) {
    state.tab = tab.dataset.tab;
    walletPage();
    return;
  }

  const asset = e.target.closest('[data-asset]');
  if (asset) {
    state.asset = state.assets.find(a => a.symbol === asset.dataset.asset);
    navigate('deposit-network');
    return;
  }

  const chain = e.target.closest('[data-chain]');
  if (chain) {
    state.depositChain = chain.dataset.chain;
    addressPage(chain.dataset.chain);
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'assetSearch') {
    state.search = e.target.value;
    $('#assetList').innerHTML = renderAssetList();
  }

  if (e.target.id === 'depositSearch') {
    const q = e.target.value.toLowerCase();
    $('#depositAssets').querySelectorAll('[data-asset]').forEach(el => {
      el.style.display = el.dataset.asset.toLowerCase().includes(q)
        ? '' : 'none';
    });
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'assetFilter') {
    $('#assetList').innerHTML = renderAssetList();
  }
});

$('#back').onclick = () => history.back();
$('#profileBtn').onclick = () => navigate('profile');

document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="/"]');
  if (!link) return;
  e.preventDefault();
  navigate(link.dataset.page || link.getAttribute('href').slice(1));
});

window.addEventListener('popstate', render);

render();
