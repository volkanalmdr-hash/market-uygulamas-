(function () {
  'use strict';

  var STORAGE_KEYS = {
    URL: 'ml_api_url_v1',
    SECRET: 'ml_api_secret_v1',
    PERSIST_SECRET: 'ml_persist_secret_v1',
    TAB: 'ml_active_tab_v34',
    VIEW_MODE: 'ml_view_mode_v34',
    CACHE: 'ml_snapshot_cache_v34'
  };

  var memorySecret = '';

  var DEMO_ITEMS = [
    { id: 'demo-1', category: 'Meyve ve Sebze', name: 'Salkım Domates', checked: false, qty: 1, note: '' },
    { id: 'demo-2', category: 'Meyve ve Sebze', name: 'Muz', checked: false, qty: 1, note: '' },
    { id: 'demo-3', category: 'Süt Ürünleri ve Kahvaltılık', name: 'Tam Yağlı Süt', checked: true, qty: 2, note: '' },
    { id: 'demo-4', category: 'Süt Ürünleri ve Kahvaltılık', name: 'Yumurta', checked: false, qty: 1, note: '' },
    { id: 'demo-5', category: 'Temel Gıda', name: 'Zeytinyağı', checked: false, qty: 1, note: '' },
    { id: 'demo-6', category: 'Fırın ve Pastane', name: 'Tam Buğday Ekmeği', checked: true, qty: 2, note: '' },
    { id: 'demo-7', category: 'Temizlik ve Ev Bakım', name: 'Bulaşık Makinesi Tableti', checked: false, qty: 1, note: '' }
  ];

  var DEFAULT_CATEGORIES = [
    'Meyve ve Sebze',
    'Et, Tavuk ve Balık',
    'Süt Ürünleri ve Kahvaltılık',
    'Temel Gıda',
    'Fırın ve Pastane',
    'Atıştırmalık ve Tatlı',
    'İçecek',
    'Dondurulmuş ve Hazır Gıda',
    'Temizlik ve Ev Bakım',
    'Kişisel Bakım ve Sağlık'
  ];

  var AISLE_COLORS = [
    { keywords: ['meyve', 'sebze'], emoji: '🥬', color: '#22C55E' },
    { keywords: ['et', 'tavuk', 'balık'], emoji: '🥩', color: '#EF4444' },
    { keywords: ['süt', 'kahvaltı', 'peynir', 'yumurta'], emoji: '🧀', color: '#F59E0B' },
    { keywords: ['temel gıda', 'bakliyat', 'yağ', 'makarna'], emoji: '🌾', color: '#EAB308' },
    { keywords: ['fırın', 'pastane', 'ekmek'], emoji: '🥐', color: '#D97706' },
    { keywords: ['atıştırmalık', 'tatlı', 'çikolata'], emoji: '🍫', color: '#EC4899' },
    { keywords: ['içecek', 'çay', 'kahve', 'su'], emoji: '🥤', color: '#06B6D4' },
    { keywords: ['dondurulmuş', 'hazır'], emoji: '❄️', color: '#3B82F6' },
    { keywords: ['temizlik', 'ev bakım'], emoji: '🏠', color: '#6366F1' },
    { keywords: ['kişisel bakım', 'sağlık'], emoji: '🧴', color: '#A855F7' }
  ];

  var FALLBACK_COLORS = ['#0EA5E9', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899'];

  function loadStorage(key, fallback) {
    try {
      if (!window.localStorage) return fallback;
      var val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, val);
    } catch (_) {}
  }

  function removeStorage(key) {
    try {
      if (window.localStorage) window.localStorage.removeItem(key);
    } catch (_) {}
  }

  function loadInitialSecret() {
    var persistMode = loadStorage(STORAGE_KEYS.PERSIST_SECRET, 'session');
    if (persistMode === 'local') {
      memorySecret = loadStorage(STORAGE_KEYS.SECRET, '');
    }
    return memorySecret;
  }

  function saveSecret(sec, persistMode) {
    memorySecret = sec;
    if (persistMode === 'local') {
      saveStorage(STORAGE_KEYS.PERSIST_SECRET, 'local');
      saveStorage(STORAGE_KEYS.SECRET, sec);
    } else {
      saveStorage(STORAGE_KEYS.PERSIST_SECRET, 'session');
      removeStorage(STORAGE_KEYS.SECRET);
    }
  }

  function saveSnapshotCache(data) {
    if (!data || typeof data !== 'object') return;
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEYS.CACHE, JSON.stringify({
          savedAt: Date.now(),
          data: data
        }));
      }
    } catch (_) {}
  }

  function loadSnapshotCache() {
    try {
      if (!window.localStorage) return null;
      var raw = window.localStorage.getItem(STORAGE_KEYS.CACHE);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.data ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  var savedTab = loadStorage(STORAGE_KEYS.TAB, 'liste');
  if (savedTab === 'kiler') savedTab = 'sepet';

  var state = {
    apiUrl: loadStorage(STORAGE_KEYS.URL, ''),
    apiSecret: loadInitialSecret(),
    persistSecretMode: loadStorage(STORAGE_KEYS.PERSIST_SECRET, 'session'),
    activeTab: savedTab,
    viewMode: loadStorage(STORAGE_KEYS.VIEW_MODE, 'aisle'),
    inlineDraft: '',
    searchQuery: '',
    items: DEMO_ITEMS.slice(),
    categories: DEFAULT_CATEGORIES.slice(),
    selectedAddCategory: DEFAULT_CATEGORIES[0],
    editingItemId: null,
    selectedEditCategory: DEFAULT_CATEGORIES[0],
    confirmDeleteItemId: null,
    lastActionUndo: null,
    isSubmitting: false,
    isLive: false,
    syncStatus: 'Örnek Mod'
  };

  function normalizeQty(val) {
    var n = parseInt(val, 10);
    return isNaN(n) || n < 1 ? 1 : n;
  }

  function getAisleVisual(catName, idx) {
    var lower = String(catName || '').toLowerCase();
    for (var i = 0; i < AISLE_COLORS.length; i++) {
      var match = AISLE_COLORS[i].keywords.some(function (kw) { return lower.indexOf(kw) !== -1; });
      if (match) return AISLE_COLORS[i];
    }
    return { emoji: '🛒', color: FALLBACK_COLORS[(idx || 0) % FALLBACK_COLORS.length] };
  }

  function guessCategoryFromName(name) {
    var lower = String(name || '').toLowerCase();
    if (!lower) return 'Temel Gıda';
    var rules = [
      { cat: 'Meyve ve Sebze', words: ['domates', 'salatalık', 'patates', 'soğan', 'muz', 'elma', 'limon', 'biber', 'marul', 'havuç', 'portakal', 'mandalina', 'çilek', 'patlıcan', 'kabak', 'ıspanak', 'maydanoz', 'sarımsak'] },
      { cat: 'Et, Tavuk ve Balık', words: ['et', 'kıyma', 'kuşbaşı', 'tavuk', 'piliç', 'balık', 'sucuk', 'salam', 'sosis', 'köfte', 'ton'] },
      { cat: 'Süt Ürünleri ve Kahvaltılık', words: ['süt', 'peynir', 'yoğurt', 'yumurta', 'tereyağ', 'zeytin', 'bal', 'reçel', 'labne', 'kaymak'] },
      { cat: 'Fırın ve Pastane', words: ['ekmek', 'lavaş', 'yufka', 'simit', 'poğaça', 'milföy', 'kek'] },
      { cat: 'Atıştırmalık ve Tatlı', words: ['çikolata', 'gofret', 'bisküvi', 'kraker', 'fındık', 'fıstık', 'ceviz', 'cips', 'helva', 'dondurma'] },
      { cat: 'İçecek', words: ['su', 'çay', 'kahve', 'ayran', 'kefir', 'meyve suyu', 'kola', 'gazoz', 'maden suyu'] },
      { cat: 'Dondurulmuş ve Hazır Gıda', words: ['mantı', 'pizza', 'nugget', 'dondurulmuş', 'hazır çorba', 'bezelye'] },
      { cat: 'Temizlik ve Ev Bakım', words: ['tuvalet kağıdı', 'kağıt havlu', 'deterjan', 'yumuşatıcı', 'çamaşır suyu', 'bulaşık', 'çöp torbası', 'poşet', 'peçete'] },
      { cat: 'Kişisel Bakım ve Sağlık', words: ['şampuan', 'sabun', 'diş', 'duş jeli', 'ıslak havlu', 'deodorant', 'krem', 'kolonya'] }
    ];
    for (var i = 0; i < rules.length; i++) {
      var hit = rules[i].words.some(function (w) { return lower.indexOf(w) !== -1; });
      if (hit) return rules[i].cat;
    }
    return 'Temel Gıda';
  }

  function getAllCategories() {
    var list = DEFAULT_CATEGORIES.slice();
    (state.categories || []).forEach(function (c) {
      var clean = String(c || '').trim();
      if (clean && !list.some(function (x) { return x.toLowerCase() === clean.toLowerCase(); })) {
        list.push(clean);
      }
    });
    (state.items || []).forEach(function (it) {
      var clean = String(it.category || '').trim();
      if (clean && !list.some(function (x) { return x.toLowerCase() === clean.toLowerCase(); })) {
        list.push(clean);
      }
    });
    return list;
  }

  var toastTimer = null;
  function showToast(msg, allowUndo) {
    var box = document.getElementById('toast-box');
    var txt = document.getElementById('toast-text');
    var undoBtn = document.getElementById('toast-undo-btn');
    if (!box || !txt) return;

    txt.textContent = msg;
    if (undoBtn) {
      if (allowUndo && state.lastActionUndo) {
        undoBtn.classList.remove('hidden');
      } else {
        undoBtn.classList.add('hidden');
      }
    }
    box.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      box.classList.add('hidden');
    }, allowUndo ? 4000 : 2500);
  }

  async function api(action, payloadObj) {
    if (!state.apiUrl || !state.apiSecret) {
      throw new Error('Drive bağlantı URL ve şifresi gereklidir.');
    }
    var body = Object.assign({}, payloadObj || {}, {
      sifre: state.apiSecret,
      action: action
    });
    var response = await fetch(state.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    });
    var json = await response.json();
    if (!json || !json.ok) {
      throw new Error((json && json.error) || 'İşlem sunucu tarafından reddedildi.');
    }
    return json.data;
  }

  function applySnapshot(data) {
    if (!data || typeof data !== 'object') return;
    if (Array.isArray(data.items)) {
      state.items = data.items.map(function (it, idx) {
        return {
          id: String(it.id || ('item-' + idx)),
          row: it.row || null,
          category: String(it.category || 'Temel Gıda').trim(),
          name: String(it.name || '').trim(),
          checked: Boolean(it.checked),
          qty: normalizeQty(it.qty),
          note: String(it.note || '').trim()
        };
      });
    }
    if (Array.isArray(data.categories) && data.categories.length > 0) {
      state.categories = data.categories.map(function (c) { return String(c || '').trim(); }).filter(Boolean);
    }
  }

  function hydrateFromCache() {
    if (!state.apiUrl || !state.apiSecret) return false;
    var cached = loadSnapshotCache();
    if (!cached || !cached.data) return false;
    applySnapshot(cached.data);
    var t = new Date(cached.savedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    state.isLive = true;
    state.syncStatus = 'Önbellek · ' + t;
    return true;
  }

  function persistCache() {
    if (!state.apiUrl || !state.apiSecret) return;
    saveSnapshotCache({ categories: state.categories, items: state.items });
  }

  async function syncSnapshot(silent) {
    if (!state.apiUrl || !state.apiSecret) {
      state.isLive = false;
      state.syncStatus = 'Örnek Mod';
      renderApp(true);
      if (!silent) openModal('settings-modal');
      return;
    }
    var hadCache = Boolean(loadSnapshotCache());
    if (!hadCache || !silent) {
      state.syncStatus = hadCache ? 'Güncelleniyor...' : 'Bağlanıyor...';
      renderApp(true);
    }
    try {
      var data = await api('snapshot', {});
      applySnapshot(data);
      saveSnapshotCache(data);
      var t = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      state.isLive = true;
      state.syncStatus = 'Canlı · ' + t;
      renderApp(true);
      if (!silent) showToast('Drive alışveriş listesi güncellendi', false);
    } catch (err) {
      if (!hadCache) {
        state.isLive = false;
        state.syncStatus = 'Hata · ⚙';
      } else {
        state.syncStatus = 'Önbellek';
      }
      renderApp(true);
      if (!silent) showToast(err.message, false);
    }
  }

  function computeStats() {
    var totalCount = state.items.length;
    var cartItems = state.items.filter(function (it) { return it.checked; });
    var cartCount = cartItems.length;
    var cartTotalQty = 0;
    cartItems.forEach(function (it) { cartTotalQty += normalizeQty(it.qty); });
    var remainingCount = Math.max(0, totalCount - cartCount);
    var pct = totalCount > 0 ? Math.round((cartCount / totalCount) * 100) : 0;
    return {
      totalCount: totalCount,
      cartCount: cartCount,
      cartTotalQty: cartTotalQty,
      remainingCount: remainingCount,
      pct: pct
    };
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function renderTopBar() {
    var slot = document.getElementById('topbar-slot');
    if (!slot) return;
    slot.textContent = '';

    var stats = computeStats();
    var bar = createEl('header', 'listonic-topbar');

    var topRow = createEl('div', 'topbar-row');
    var left = createEl('div', 'topbar-title-group');
    left.appendChild(createEl('h1', 'topbar-title truncate', 'Market Listesi'));
    var badgeText = state.activeTab === 'sepet'
      ? (stats.cartCount + ' ürün · ' + stats.cartTotalQty + ' adet')
      : (stats.remainingCount + ' kaldı');
    left.appendChild(createEl('span', 'topbar-count-chip num', badgeText));
    topRow.appendChild(left);

    var right = createEl('div', 'topbar-actions');
    var syncBtn = createEl('button', 'top-pill-btn');
    syncBtn.type = 'button';
    syncBtn.dataset.action = 'sync-now';
    syncBtn.appendChild(createEl('span', 'status-dot' + (state.isLive ? ' live' : '')));
    syncBtn.appendChild(createEl('span', '', state.isLive ? 'Drive Canlı' : state.syncStatus));
    right.appendChild(syncBtn);

    var gearBtn = createEl('button', 'top-icon-btn', '⚙');
    gearBtn.type = 'button';
    gearBtn.dataset.action = 'open-settings';
    gearBtn.setAttribute('aria-label', 'Drive Ayarları');
    right.appendChild(gearBtn);
    topRow.appendChild(right);
    bar.appendChild(topRow);

    if (state.activeTab === 'liste') {
      var viewBar = createEl('div', 'view-bar');
      var seg = createEl('div', 'view-segmented');
      var aisleBtn = createEl('button', 'view-seg-btn' + (state.viewMode === 'aisle' ? ' active' : ''), 'Reyon Sıralı');
      aisleBtn.type = 'button';
      aisleBtn.dataset.action = 'set-view-mode';
      aisleBtn.dataset.mode = 'aisle';

      var flatBtn = createEl('button', 'view-seg-btn' + (state.viewMode === 'flat' ? ' active' : ''), 'Sade Liste');
      flatBtn.type = 'button';
      flatBtn.dataset.action = 'set-view-mode';
      flatBtn.dataset.mode = 'flat';

      seg.appendChild(aisleBtn);
      seg.appendChild(flatBtn);
      viewBar.appendChild(seg);

      var prog = createEl('div', 'progress-mini-wrap num');
      var pTrack = createEl('div', 'progress-mini-bar');
      var pFill = createEl('div', 'progress-mini-fill');
      pFill.style.width = stats.pct + '%';
      pTrack.appendChild(pFill);
      prog.appendChild(pTrack);
      prog.appendChild(createEl('span', '', 'Sepet ' + stats.cartCount + '/' + stats.totalCount));
      viewBar.appendChild(prog);

      bar.appendChild(viewBar);
    }

    slot.appendChild(bar);
  }

  function buildListeItemRow(it, catIdx) {
    var visual = getAisleVisual(it.category, catIdx);
    var row = createEl('div', 'list-row' + (it.checked ? ' is-checked' : ''));

    var stripe = createEl('span', 'list-row-stripe');
    stripe.style.backgroundColor = it.checked ? '#CBD5E1' : visual.color;
    row.appendChild(stripe);

    var infoCol = createEl('div', 'row-main-info');
    infoCol.appendChild(createEl('p', 'row-item-name truncate', it.name));

    if (state.viewMode === 'flat' || it.note) {
      var sub = createEl('div', 'row-sub-meta');
      if (state.viewMode === 'flat') {
        sub.appendChild(createEl('span', 'truncate', it.category));
      }
      if (it.note) {
        sub.appendChild(createEl('span', 'truncate', (state.viewMode === 'flat' ? '· ' : '') + it.note));
      }
      infoCol.appendChild(sub);
    }
    row.appendChild(infoCol);

    var right = createEl('div', 'row-right-controls');

    var moreBtn = createEl('button', 'row-more-btn', '•••');
    moreBtn.type = 'button';
    moreBtn.dataset.action = 'open-edit-item';
    moreBtn.dataset.itemId = it.id;
    moreBtn.setAttribute('aria-label', 'Düzenle');
    right.appendChild(moreBtn);

    var checkBtn = createEl('button', 'row-check-btn', it.checked ? '✓' : '');
    checkBtn.type = 'button';
    checkBtn.dataset.action = 'toggle-item';
    checkBtn.dataset.itemId = it.id;
    checkBtn.setAttribute('aria-label', it.checked ? 'Sepetten çıkar' : 'Sepete at');
    right.appendChild(checkBtn);

    row.appendChild(right);
    return row;
  }

  function renderListeTab() {
    var frag = createEl('div');

    var addBar = createEl('div', 'inline-add-card');
    addBar.appendChild(createEl('span', 'inline-plus-icon', '+'));

    var inp = createEl('input', 'inline-add-input');
    inp.id = 'inline-quick-input';
    inp.type = 'text';
    inp.value = state.inlineDraft;
    inp.placeholder = 'Ürün ekle... (Örn: Süt, Domates, Ekmek)';
    inp.autocomplete = 'off';
    inp.dataset.action = 'inline-input';
    addBar.appendChild(inp);

    var detBtn = createEl('button', 'inline-detail-btn', 'Detay');
    detBtn.type = 'button';
    detBtn.dataset.action = 'open-add-modal';
    addBar.appendChild(detBtn);

    var goBtn = createEl('button', 'inline-submit-btn', 'Ekle');
    goBtn.type = 'button';
    goBtn.dataset.action = 'submit-inline-item';
    addBar.appendChild(goBtn);

    frag.appendChild(addBar);

    var activeItems = state.items.filter(function (it) { return !it.checked; });
    var cartCount = state.items.filter(function (it) { return it.checked; }).length;

    if (activeItems.length === 0) {
      var empty = createEl('div', 'empty-state-box');
      empty.appendChild(createEl('p', 'modal-title', cartCount > 0 ? 'Tüm ürünler sepete atıldı' : 'Listede ürün bulunmuyor'));
      empty.appendChild(createEl(
        'p',
        'modal-sub',
        cartCount > 0
          ? 'Sepet sekmesinden ürünleri ve miktarlarını görebilirsiniz.'
          : 'Yukarıdaki kutudan yeni ürün ekleyebilirsiniz.'
      ));
      frag.appendChild(empty);
    } else if (state.viewMode === 'flat') {
      var card = createEl('section', 'listonic-card');
      activeItems.forEach(function (it, idx) {
        card.appendChild(buildListeItemRow(it, idx));
      });
      frag.appendChild(card);
    } else {
      var groups = {};
      var order = getAllCategories();
      order.forEach(function (c) { groups[c] = []; });

      activeItems.forEach(function (it) {
        var cat = it.category || 'Temel Gıda';
        if (!groups[cat]) {
          groups[cat] = [];
          order.push(cat);
        }
        groups[cat].push(it);
      });

      order.forEach(function (catName, idx) {
        var list = groups[catName] || [];
        if (list.length === 0) return;

        var visual = getAisleVisual(catName, idx);
        var block = createEl('section', 'list-group-block');

        var head = createEl('div', 'aisle-section-header');
        var hLeft = createEl('div', 'aisle-section-left');
        var dot = createEl('span', 'aisle-dot');
        dot.style.backgroundColor = visual.color;
        hLeft.appendChild(dot);
        hLeft.appendChild(createEl('h2', 'aisle-section-title truncate', visual.emoji + ' ' + catName));
        head.appendChild(hLeft);
        head.appendChild(createEl('span', 'aisle-section-count num', list.length + ' ürün'));
        block.appendChild(head);

        var cCard = createEl('div', 'listonic-card');
        list.forEach(function (it) {
          cCard.appendChild(buildListeItemRow(it, idx));
        });
        block.appendChild(cCard);
        frag.appendChild(block);
      });
    }

    return frag;
  }

  function buildSepetItemRow(it, idx) {
    var visual = getAisleVisual(it.category, idx);
    var qty = normalizeQty(it.qty);
    var row = createEl('div', 'list-row');

    var stripe = createEl('span', 'list-row-stripe');
    stripe.style.backgroundColor = visual.color;
    row.appendChild(stripe);

    var infoCol = createEl('div', 'row-main-info');
    infoCol.appendChild(createEl('p', 'row-item-name truncate', it.name));

    var sub = createEl('div', 'row-sub-meta');
    sub.appendChild(createEl('span', 'truncate', visual.emoji + ' ' + it.category));
    if (it.note) {
      sub.appendChild(createEl('span', 'truncate', '· ' + it.note));
    }
    infoCol.appendChild(sub);
    row.appendChild(infoCol);

    var right = createEl('div', 'row-right-controls');

    var stepper = createEl('div', 'qty-stepper');

    var decBtn = createEl('button', 'qty-step-btn', '−');
    decBtn.type = 'button';
    decBtn.dataset.action = 'change-cart-qty';
    decBtn.dataset.itemId = it.id;
    decBtn.dataset.delta = '-1';
    decBtn.setAttribute('aria-label', 'Miktarı azalt');

    var valLbl = createEl('span', 'qty-value-label num', String(qty));

    var incBtn = createEl('button', 'qty-step-btn', '+');
    incBtn.type = 'button';
    incBtn.dataset.action = 'change-cart-qty';
    incBtn.dataset.itemId = it.id;
    incBtn.dataset.delta = '1';
    incBtn.setAttribute('aria-label', 'Miktarı artır');

    stepper.appendChild(decBtn);
    stepper.appendChild(valLbl);
    stepper.appendChild(incBtn);
    right.appendChild(stepper);

    var remBtn = createEl('button', 'cart-remove-btn', '✕');
    remBtn.type = 'button';
    remBtn.dataset.action = 'remove-from-cart';
    remBtn.dataset.itemId = it.id;
    remBtn.setAttribute('aria-label', 'Sepetten çıkar');
    right.appendChild(remBtn);

    row.appendChild(right);
    return row;
  }

  function renderSepetTab() {
    var frag = createEl('div');
    var q = (state.searchQuery || '').trim().toLowerCase();

    var search = createEl('input', 'search-input');
    search.id = 'sepet-search-input';
    search.type = 'search';
    search.value = state.searchQuery;
    search.placeholder = 'Sepetteki ürünlerde ara...';
    search.dataset.action = 'search-items';
    frag.appendChild(search);

    var cartItems = state.items.filter(function (it) {
      if (!it.checked) return false;
      if (!q) return true;
      return it.name.toLowerCase().indexOf(q) !== -1 ||
        it.category.toLowerCase().indexOf(q) !== -1 ||
        (it.note && it.note.toLowerCase().indexOf(q) !== -1);
    });

    var totalQty = 0;
    cartItems.forEach(function (it) { totalQty += normalizeQty(it.qty); });

    var head = createEl('div', 'aisle-section-header');
    head.appendChild(createEl('h2', 'aisle-section-title', 'Sepete Atılan Ürünler'));
    head.appendChild(createEl('span', 'aisle-section-count num', cartItems.length + ' çeşit · ' + totalQty + ' adet'));
    frag.appendChild(head);

    if (cartItems.length === 0) {
      var empty = createEl('div', 'empty-state-box');
      empty.appendChild(createEl('p', 'modal-title', q ? 'Aramayla eşleşen ürün yok' : 'Sepetiniz şu an boş'));
      empty.appendChild(createEl(
        'p',
        'modal-sub',
        q ? 'Arama kutusunu temizleyerek diğer ürünleri görün.' : 'Liste sekmesindeki sağ taraftaki tik (✓) butonuna basarak ürünleri sepete atın.'
      ));
      frag.appendChild(empty);
      return frag;
    }

    var card = createEl('div', 'listonic-card');
    cartItems.forEach(function (it, idx) {
      card.appendChild(buildSepetItemRow(it, idx));
    });
    frag.appendChild(card);

    var actionBar = createEl('div', 'cart-action-bar');
    var clearBtn = createEl('button', 'btn-danger-outline', 'Sepeti Temizle (Listeye Geri Al)');
    clearBtn.type = 'button';
    clearBtn.dataset.action = 'reset-checked';
    actionBar.appendChild(clearBtn);
    frag.appendChild(actionBar);

    return frag;
  }

  function renderOzetTab() {
    var frag = createEl('div');
    var stats = computeStats();

    var sumBox = createEl('section', 'summary-box');
    var sHead = createEl('div', 'summary-head');
    sHead.appendChild(createEl('h2', 'summary-head-title', 'Ürün ve Sepet Özeti'));
    sHead.appendChild(createEl('span', 'aisle-section-count num', '%' + stats.pct + ' Sepette'));
    sumBox.appendChild(sHead);

    var r1 = createEl('div', 'summary-row');
    r1.appendChild(createEl('span', 'form-label', 'Sepetteki Ürün'));
    r1.appendChild(createEl('span', 'summary-val-green num', stats.cartCount + ' çeşit (' + stats.cartTotalQty + ' adet)'));
    sumBox.appendChild(r1);

    var r2 = createEl('div', 'summary-row');
    r2.appendChild(createEl('span', 'form-label', 'Listedeki Kalan Ürün'));
    r2.appendChild(createEl('span', 'summary-val-dark num', stats.remainingCount + ' ürün'));
    sumBox.appendChild(r2);

    var r3 = createEl('div', 'summary-row');
    r3.appendChild(createEl('span', 'modal-title', 'Toplam Kayıtlı Ürün'));
    r3.appendChild(createEl('span', 'summary-val-blue num', stats.totalCount + ' ürün'));
    sumBox.appendChild(r3);

    frag.appendChild(sumBox);

    var catBox = createEl('section', 'summary-box');
    var cHead = createEl('div', 'summary-head');
    cHead.appendChild(createEl('h2', 'summary-head-title', 'Reyon Adet Dağılımı'));
    cHead.appendChild(createEl('span', 'aisle-section-count', 'Adet'));
    catBox.appendChild(cHead);

    var order = getAllCategories();
    var hasAnyCat = false;
    order.forEach(function (catName, idx) {
      var catItems = state.items.filter(function (it) { return (it.category || 'Temel Gıda') === catName; });
      if (catItems.length === 0) return;
      hasAnyCat = true;
      var visual = getAisleVisual(catName, idx);
      var catInCart = catItems.filter(function (i) { return i.checked; }).length;

      var row = createEl('div', 'summary-row');
      var left = createEl('div', 'min-w-0');
      left.appendChild(createEl('p', 'row-item-name truncate', visual.emoji + ' ' + catName));
      left.appendChild(createEl('p', 'row-sub-meta', catInCart + '/' + catItems.length + ' sepette'));
      row.appendChild(left);
      row.appendChild(createEl('span', 'summary-val-dark num', catItems.length + ' ürün'));
      catBox.appendChild(row);
    });

    if (!hasAnyCat) {
      var emptyRow = createEl('div', 'summary-row');
      emptyRow.appendChild(createEl('p', 'modal-sub', 'Listenizde henüz ürün bulunmuyor.'));
      catBox.appendChild(emptyRow);
    }

    frag.appendChild(catBox);

    if (stats.cartCount > 0) {
      var resetBtn = createEl('button', 'btn-primary', 'Alışverişi Tamamla (' + stats.cartCount + ' Sepet Ürünü Sıfırla)');
      resetBtn.type = 'button';
      resetBtn.dataset.action = 'reset-checked';
      frag.appendChild(resetBtn);
    }

    return frag;
  }

  function renderApp(skipAnim) {
    var prevY = window.scrollY || 0;
    var activeId = document.activeElement ? document.activeElement.id : '';
    var activeSelStart = document.activeElement && typeof document.activeElement.selectionStart === 'number'
      ? document.activeElement.selectionStart
      : null;

    renderTopBar();

    var main = document.getElementById('main-content');
    if (!main) return;

    main.textContent = '';
    if (state.activeTab === 'sepet') {
      main.appendChild(renderSepetTab());
    } else if (state.activeTab === 'ozet') {
      main.appendChild(renderOzetTab());
    } else {
      main.appendChild(renderListeTab());
    }

    ['liste', 'sepet', 'ozet'].forEach(function (t) {
      var btn = document.getElementById('nav-' + t);
      if (btn) btn.classList.toggle('active', state.activeTab === t);
    });

    if (skipAnim) {
      window.scrollTo(0, prevY);
    }

    if (activeId) {
      var restored = document.getElementById(activeId);
      if (restored) {
        restored.focus();
        if (activeSelStart !== null && typeof restored.setSelectionRange === 'function') {
          restored.setSelectionRange(activeSelStart, activeSelStart);
        }
      }
    }
  }

  function openModal(id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (el) el.classList.add('hidden');
    if (id === 'edit-modal') {
      state.editingItemId = null;
      state.confirmDeleteItemId = null;
    }
  }

  function renderCategoryGrid(containerId, selectedCat, actionName) {
    var grid = document.getElementById(containerId);
    if (!grid) return;
    grid.textContent = '';

    var cats = getAllCategories();
    cats.forEach(function (cat, idx) {
      var visual = getAisleVisual(cat, idx);
      var isSelected = cat.toLowerCase() === String(selectedCat || '').toLowerCase();
      var btn = createEl('button', 'cat-option-btn' + (isSelected ? ' selected' : ''));
      btn.type = 'button';
      btn.dataset.action = actionName;
      btn.dataset.category = cat;

      btn.appendChild(createEl('span', '', visual.emoji));
      btn.appendChild(createEl('span', 'truncate', cat));
      grid.appendChild(btn);
    });
  }

  async function createItemRecord(name, category, note) {
    var cleanName = String(name || '').trim();
    if (!cleanName) return;

    var resolvedCat = category || guessCategoryFromName(cleanName);
    var resolvedNote = String(note || '').trim();

    if (!state.apiUrl || !state.apiSecret) {
      var existingIdx = state.items.findIndex(function (x) { return x.name.toLowerCase() === cleanName.toLowerCase(); });
      if (existingIdx !== -1) {
        state.items[existingIdx].checked = false;
        if (!state.items[existingIdx].qty) state.items[existingIdx].qty = 1;
      } else {
        state.items.unshift({
          id: 'demo-' + Date.now() + '-' + Math.floor(Math.random() * 100),
          category: resolvedCat,
          name: cleanName,
          checked: false,
          qty: 1,
          note: resolvedNote
        });
      }
      renderApp(true);
      showToast('"' + cleanName + '" listeye eklendi', false);
      return;
    }

    if (state.isSubmitting) return;
    state.isSubmitting = true;
    try {
      var res = await api('add_item', {
        name: cleanName,
        category: resolvedCat,
        note: resolvedNote
      });
      var idxFound = state.items.findIndex(function (x) {
        return String(x.id) === String(res.id) || x.name.toLowerCase() === cleanName.toLowerCase();
      });
      var newObj = {
        id: res.id || ('row-' + Date.now()),
        row: res.row || null,
        category: res.category || resolvedCat,
        name: res.name || cleanName,
        checked: false,
        qty: normalizeQty(res.qty),
        note: res.note || resolvedNote
      };
      if (idxFound !== -1) {
        state.items[idxFound] = newObj;
      } else {
        state.items.unshift(newObj);
      }
      persistCache();
      renderApp(true);
      showToast(res.deduplicated ? ('"' + cleanName + '" listede aktifleştirildi') : ('"' + cleanName + '" Drive listesine eklendi'), false);
    } catch (err) {
      showToast(err.message, false);
    } finally {
      state.isSubmitting = false;
    }
  }

  async function handleInlineQuickAdd() {
    var inp = document.getElementById('inline-quick-input');
    var raw = inp ? inp.value.trim() : state.inlineDraft.trim();
    if (!raw) {
      if (inp) inp.focus();
      return;
    }
    state.inlineDraft = '';
    if (inp) inp.value = '';
    var autoCat = guessCategoryFromName(raw);
    await createItemRecord(raw, autoCat, '');
  }

  async function handleSubmitNewItem() {
    var nameInp = document.getElementById('add-name');
    var noteInp = document.getElementById('add-note');

    var name = nameInp ? nameInp.value.trim() : '';
    if (!name) {
      showToast('Lütfen ürün adı yazın.', false);
      if (nameInp) nameInp.focus();
      return;
    }

    var note = noteInp ? noteInp.value.trim() : '';
    var category = state.selectedAddCategory || guessCategoryFromName(name);

    state.inlineDraft = '';
    closeModal('add-modal');
    await createItemRecord(name, category, note);
  }

  async function handleToggleItem(itemId) {
    var item = state.items.find(function (it) { return it.id === itemId; });
    if (!item) return;

    var prevChecked = item.checked;
    var prevQty = normalizeQty(item.qty);
    item.checked = !prevChecked;
    if (item.checked && !item.qty) item.qty = 1;
    state.lastActionUndo = { type: 'toggle', id: item.id, prevChecked: prevChecked, prevQty: prevQty };
    renderApp(true);

    if (!state.apiUrl || !state.apiSecret) {
      showToast(item.checked ? ('Sepete atıldı: ' + item.name) : ('Sepetten çıkarıldı: ' + item.name), true);
      return;
    }

    try {
      await api('toggle_item', { id: item.id, row: item.row, name: item.name, checked: item.checked, qty: item.qty });
      persistCache();
      showToast(item.checked ? ('Sepete atıldı: ' + item.name) : ('Sepetten çıkarıldı: ' + item.name), true);
    } catch (err) {
      item.checked = prevChecked;
      item.qty = prevQty;
      renderApp(true);
      showToast(err.message, false);
    }
  }

  async function handleChangeCartQty(itemId, delta) {
    var item = state.items.find(function (it) { return it.id === itemId; });
    if (!item) return;

    var prevQty = normalizeQty(item.qty);
    var prevChecked = item.checked;
    var nextQty = prevQty + delta;

    if (nextQty <= 0) {
      item.qty = 1;
      item.checked = false;
      renderApp(true);
      if (state.apiUrl && state.apiSecret) {
        try {
          await api('toggle_item', { id: item.id, row: item.row, name: item.name, checked: false, qty: 1 });
          persistCache();
        } catch (_) {}
      }
      showToast('"' + item.name + '" sepetten çıkarıldı', false);
      return;
    }

    item.qty = nextQty;
    renderApp(true);

    if (!state.apiUrl || !state.apiSecret) {
      return;
    }

    try {
      await api('update_item', {
        id: item.id,
        row: item.row,
        name: item.name,
        note: item.note,
        category: item.category,
        qty: nextQty,
        checked: item.checked
      });
      persistCache();
    } catch (err) {
      item.qty = prevQty;
      item.checked = prevChecked;
      renderApp(true);
      showToast(err.message, false);
    }
  }

  async function handleSaveEditedItem() {
    var item = state.items.find(function (it) { return it.id === state.editingItemId; });
    if (!item) return;

    var nameInp = document.getElementById('edit-name');
    var noteInp = document.getElementById('edit-note');

    var prevSnapshot = { name: item.name, note: item.note, category: item.category };
    var newName = nameInp && nameInp.value.trim() ? nameInp.value.trim() : item.name;
    var newNote = noteInp ? noteInp.value.trim() : item.note;
    var newCat = state.selectedEditCategory || item.category;

    closeModal('edit-modal');
    item.name = newName;
    item.note = newNote;
    item.category = newCat;
    renderApp(true);

    if (!state.apiUrl || !state.apiSecret) {
      showToast('Ürün güncellendi', false);
      return;
    }

    try {
      await api('update_item', {
        id: item.id,
        row: item.row,
        name: newName,
        note: newNote,
        category: newCat,
        qty: normalizeQty(item.qty),
        checked: item.checked
      });
      persistCache();
      showToast('Ürün Drive üzerinde güncellendi', false);
    } catch (err) {
      item.name = prevSnapshot.name;
      item.note = prevSnapshot.note;
      item.category = prevSnapshot.category;
      renderApp(true);
      showToast(err.message, false);
    }
  }

  async function handleDeleteItem() {
    var item = state.items.find(function (it) { return it.id === state.editingItemId; });
    if (!item) return;

    var delBtn = document.getElementById('edit-modal-delete-btn');
    if (state.confirmDeleteItemId !== item.id) {
      state.confirmDeleteItemId = item.id;
      if (delBtn) {
        delBtn.textContent = 'Emin misiniz? Silmek için tekrar dokunun';
        delBtn.classList.add('btn-danger-solid');
      }
      return;
    }

    var idx = state.items.findIndex(function (it) { return it.id === item.id; });
    var removedItem = Object.assign({}, item);
    closeModal('edit-modal');
    state.items = state.items.filter(function (it) { return it.id !== item.id; });
    renderApp(true);

    if (!state.apiUrl || !state.apiSecret) {
      showToast('"' + item.name + '" silindi', false);
      return;
    }

    try {
      await api('delete_item', { id: item.id, row: item.row, name: item.name });
      persistCache();
      showToast('"' + item.name + '" Drive listesinden silindi', false);
    } catch (err) {
      if (idx >= 0) {
        state.items.splice(Math.min(idx, state.items.length), 0, removedItem);
      } else {
        state.items.unshift(removedItem);
      }
      renderApp(true);
      showToast(err.message, false);
    }
  }

  async function handleResetChecked() {
    var prevMap = {};
    state.items.forEach(function (it) {
      prevMap[it.id] = { checked: it.checked, qty: normalizeQty(it.qty) };
      it.checked = false;
      it.qty = 1;
    });
    renderApp(true);

    if (!state.apiUrl || !state.apiSecret) {
      showToast('Sepet temizlendi, ürünler listeye alındı', false);
      return;
    }

    try {
      await api('reset_checked', {});
      persistCache();
      showToast('Sepet temizlendi, ürünler listeye alındı', false);
    } catch (err) {
      state.items.forEach(function (it) {
        if (prevMap[it.id]) {
          it.checked = prevMap[it.id].checked;
          it.qty = prevMap[it.id].qty;
        }
      });
      renderApp(true);
      showToast(err.message, false);
    }
  }

  async function handleSaveSettings() {
    var urlInp = document.getElementById('settings-url');
    var secInp = document.getElementById('settings-secret');
    var perSel = document.getElementById('settings-persist');
    var urlVal = urlInp ? urlInp.value.trim() : '';
    var secVal = secInp ? secInp.value.trim() : '';
    var perVal = perSel ? perSel.value : 'session';

    if (!urlVal || urlVal.indexOf('https://script.google.com/') !== 0) {
      showToast('Geçerli bir Apps Script /exec URL girin.', false);
      return;
    }
    if (!secVal) {
      showToast('Güvenlik anahtarı boş bırakılamaz.', false);
      return;
    }

    state.apiUrl = urlVal;
    state.apiSecret = secVal;
    state.persistSecretMode = perVal;
    saveStorage(STORAGE_KEYS.URL, urlVal);
    saveSecret(secVal, perVal);
    closeModal('settings-modal');
    await syncSnapshot(false);
  }

  function handleForgetSettings() {
    state.apiUrl = '';
    state.apiSecret = '';
    memorySecret = '';
    state.isLive = false;
    state.syncStatus = 'Örnek Mod';
    state.items = DEMO_ITEMS.slice();
    state.categories = DEFAULT_CATEGORIES.slice();
    removeStorage(STORAGE_KEYS.URL);
    removeStorage(STORAGE_KEYS.SECRET);
    removeStorage(STORAGE_KEYS.CACHE);
    closeModal('settings-modal');
    renderApp(true);
    showToast('Bağlantı sıfırlandı (Örnek Mod)', false);
  }

  function openDetailedAddModal() {
    var nameInp = document.getElementById('add-name');
    var noteInp = document.getElementById('add-note');
    var initialName = state.inlineDraft.trim();

    if (nameInp) nameInp.value = initialName;
    if (noteInp) noteInp.value = '';

    state.selectedAddCategory = initialName ? guessCategoryFromName(initialName) : DEFAULT_CATEGORIES[0];
    renderCategoryGrid('add-category-grid', state.selectedAddCategory, 'pick-add-category');
    openModal('add-modal');
    if (nameInp) setTimeout(function () { nameInp.focus(); }, 20);
  }

  document.addEventListener('click', function (event) {
    var target = event.target.closest('[data-action]');
    if (!target) return;

    var action = target.dataset.action;

    if (action === 'switch-tab') {
      state.activeTab = target.dataset.tab || 'liste';
      saveStorage(STORAGE_KEYS.TAB, state.activeTab);
      renderApp(false);
      window.scrollTo(0, 0);
    } else if (action === 'set-view-mode') {
      state.viewMode = target.dataset.mode || 'aisle';
      saveStorage(STORAGE_KEYS.VIEW_MODE, state.viewMode);
      renderApp(true);
    } else if (action === 'submit-inline-item') {
      handleInlineQuickAdd();
    } else if (action === 'open-add-modal') {
      openDetailedAddModal();
    } else if (action === 'pick-add-category') {
      state.selectedAddCategory = target.dataset.category;
      renderCategoryGrid('add-category-grid', state.selectedAddCategory, 'pick-add-category');
    } else if (action === 'submit-item') {
      handleSubmitNewItem();
    } else if (action === 'toggle-item') {
      handleToggleItem(target.dataset.itemId);
    } else if (action === 'change-cart-qty') {
      handleChangeCartQty(target.dataset.itemId, parseInt(target.dataset.delta, 10) || 0);
    } else if (action === 'remove-from-cart') {
      var remItem = state.items.find(function (it) { return it.id === target.dataset.itemId; });
      if (remItem && remItem.checked) {
        handleToggleItem(remItem.id);
      }
    } else if (action === 'open-edit-item') {
      var item = state.items.find(function (it) { return it.id === target.dataset.itemId; });
      if (!item) return;
      state.editingItemId = item.id;
      state.selectedEditCategory = item.category;
      state.confirmDeleteItemId = null;
      document.getElementById('edit-modal-title').textContent = item.name;
      document.getElementById('edit-name').value = item.name;
      document.getElementById('edit-note').value = item.note || '';
      var delBtn = document.getElementById('edit-modal-delete-btn');
      if (delBtn) {
        delBtn.textContent = 'Ürünü Listeden Sil';
        delBtn.classList.remove('btn-danger-solid');
      }
      renderCategoryGrid('edit-category-grid', state.selectedEditCategory, 'pick-edit-category');
      openModal('edit-modal');
    } else if (action === 'pick-edit-category') {
      state.selectedEditCategory = target.dataset.category;
      renderCategoryGrid('edit-category-grid', state.selectedEditCategory, 'pick-edit-category');
    } else if (action === 'save-edited-item') {
      handleSaveEditedItem();
    } else if (action === 'request-delete-item') {
      handleDeleteItem();
    } else if (action === 'reset-checked') {
      handleResetChecked();
    } else if (action === 'undo-last') {
      if (state.lastActionUndo && state.lastActionUndo.type === 'toggle') {
        var u = state.lastActionUndo;
        state.lastActionUndo = null;
        document.getElementById('toast-box').classList.add('hidden');
        handleToggleItem(u.id);
      }
    } else if (action === 'sync-now') {
      syncSnapshot(false);
    } else if (action === 'open-settings') {
      var urlInp = document.getElementById('settings-url');
      var secInp = document.getElementById('settings-secret');
      var perSel = document.getElementById('settings-persist');
      if (urlInp) urlInp.value = state.apiUrl;
      if (secInp) secInp.value = state.apiSecret;
      if (perSel) perSel.value = state.persistSecretMode || 'session';
      openModal('settings-modal');
    } else if (action === 'save-settings') {
      handleSaveSettings();
    } else if (action === 'forget-settings') {
      handleForgetSettings();
    } else if (action === 'close-modal') {
      closeModal(target.dataset.modal);
    } else if (action === 'close-modal-backdrop') {
      if (event.target === target) closeModal(target.dataset.modal);
    }
  });

  var searchRenderTimer = null;
  document.addEventListener('input', function (event) {
    var target = event.target;
    if (!target || !target.dataset) return;
    if (target.dataset.action === 'inline-input') {
      state.inlineDraft = target.value;
    } else if (target.dataset.action === 'search-items') {
      state.searchQuery = target.value;
      clearTimeout(searchRenderTimer);
      searchRenderTimer = setTimeout(function () { renderApp(true); }, 80);
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && event.target && event.target.id === 'inline-quick-input') {
      event.preventDefault();
      handleInlineQuickAdd();
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  function initAppSafe() {
    try {
      hydrateFromCache();
      renderApp(false);
      if (state.apiUrl && state.apiSecret) {
        syncSnapshot(true);
      }
    } catch (err) {
      try {
        state.items = DEMO_ITEMS.slice();
        state.categories = DEFAULT_CATEGORIES.slice();
        renderApp(false);
      } catch (_) {}
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAppSafe);
  } else {
    initAppSafe();
  }
})();
