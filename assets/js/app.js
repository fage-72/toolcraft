/* ================================================================
   TOOLCRAFT — shared app script
   - loads data/site-config.json & data/products.json
   - renders header / footer / cart drawer
   - cart stored in localStorage ("toolcraft_cart_v1")
   ================================================================ */
(function () {
  'use strict';

  var CART_KEY = 'toolcraft_cart_v1';
  var DATA = { config: null, products: null };

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }

  function discountRate(p) {
    if (!p.originalPrice || p.originalPrice <= p.price) return 0;
    return Math.round((1 - p.price / p.originalPrice) * 100);
  }

  function loadData() {
    if (DATA.config && DATA.products) return Promise.resolve(DATA);
    return Promise.all([
      fetch('data/site-config.json', { cache: 'no-store' }).then(function (r) { return r.json(); }),
      fetch('data/products.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
    ]).then(function (res) {
      DATA.config = res[0];
      DATA.products = res[1];
      return DATA;
    });
  }

  /* ---------- cart ---------- */
  function readCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; }
  }
  function writeCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    renderCartCount();
  }
  function addToCart(id, option, qty) {
    var cart = readCart();
    var q = Number(qty || 1);
    var found = cart.filter(function (it) { return it.id === id && it.option === option; })[0];
    if (found) found.qty += q; else cart.push({ id: id, option: option, qty: q });
    writeCart(cart);
    return cart;
  }
  function updateQty(idx, delta) {
    var cart = readCart();
    if (!cart[idx]) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    writeCart(cart);
  }
  function removeAt(idx) {
    var cart = readCart();
    cart.splice(idx, 1);
    writeCart(cart);
  }
  function clearCart() { writeCart([]); }
  function cartCount() {
    return readCart().reduce(function (s, it) { return s + Number(it.qty || 0); }, 0);
  }

  function findProduct(id) {
    var list = (DATA.products && DATA.products.products) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function cartDetailed() {
    var cfg = DATA.config || {};
    var ship = cfg.shipping || {};
    var items = [];
    readCart().forEach(function (it, idx) {
      var p = findProduct(it.id);
      if (!p) return;
      items.push({ idx: idx, id: it.id, option: it.option || '', qty: it.qty, product: p, lineTotal: p.price * it.qty });
    });
    var subtotal = items.reduce(function (s, it) { return s + it.lineTotal; }, 0);
    var fee = 0;
    if (subtotal > 0 && ship.freeThreshold && subtotal < ship.freeThreshold) fee = Number(ship.fee || 0);
    return { items: items, subtotal: subtotal, shipping: fee, total: subtotal + fee };
  }

  /* ---------- toast ---------- */
  function toast(msg) {
    var t = document.getElementById('tc-toast');
    if (!t) { t = el('<div id="tc-toast" class="toast"></div>'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------- header ---------- */
  function renderHeader() {
    var host = document.getElementById('site-header');
    if (!host) return;
    var cfg = DATA.config || {};
    var brand = cfg.brand || {};
    var cats = (DATA.products.categories || []).filter(function (c) { return c.id !== 'all'; });
    var navHtml = cats.map(function (c) {
      return '<a href="index.html?cat=' + encodeURIComponent(c.id) + '#collection">' + c.name + '</a>';
    }).join('');
    var onBoard = document.body.getAttribute('data-page') === 'board';
    navHtml += '<a href="board.html" class="nav-board' + (onBoard ? ' active' : '') + '">기술자 찾기·도와주세요</a>';

    host.innerHTML =
      '<div class="announcement">' + (brand.announcement || '') + '</div>' +
      '<div class="wrap header-inner">' +
      '  <a class="logo" href="index.html" aria-label="' + (brand.name || 'TOOLCRAFT') + ' 홈">' +
      '    <span class="logo-en">' + (brand.name || 'TOOLCRAFT') + '</span>' +
      '    <span class="logo-ko">' + (brand.nameKo || '') + '</span>' +
      '  </a>' +
      '  <nav class="main-nav" id="main-nav">' + navHtml + '</nav>' +
      '  <div class="header-actions">' +
      '    <a class="icon-btn" href="orders.html" id="order-link">주문조회</a>' +
      '    <button class="icon-btn" type="button" id="cart-open-btn" aria-label="장바구니 열기">장바구니 <span class="cart-count" id="cart-count">0</span></button>' +
      '    <button class="menu-toggle" type="button" id="menu-toggle" aria-label="메뉴"><span></span><span></span><span></span></button>' +
      '  </div>' +
      '</div>';

    var toggle = document.getElementById('menu-toggle');
    var nav = document.getElementById('main-nav');
    if (toggle) toggle.addEventListener('click', function () { nav.classList.toggle('open'); });
    var openBtn = document.getElementById('cart-open-btn');
    if (openBtn) openBtn.addEventListener('click', openDrawer);
    renderCartCount();
  }

  /* ---------- footer ---------- */
  function renderFooter() {
    var host = document.getElementById('site-footer');
    if (!host) return;
    var cfg = DATA.config || {};
    var brand = cfg.brand || {};
    var biz = cfg.business || {};
    var cs = cfg.contact || {};
    var bank = cfg.bankAccount || {};
    var ship = cfg.shipping || {};
    var contactLines = [];
    if (cs.hours) contactLines.push('<li>' + cs.hours + '</li>');
    if (cs.phone) contactLines.push('<li>전화 ' + cs.phone + '</li>');
    if (cs.email) contactLines.push('<li>' + cs.email + '</li>');
    if (cs.kakaoUrl) contactLines.push('<li><a href="' + cs.kakaoUrl + '" target="_blank" rel="noopener">' + (cs.kakaoLabel || '카카오톡 상담') + '</a></li>');
    if (cs.instagramUrl) contactLines.push('<li><a href="' + cs.instagramUrl + '" target="_blank" rel="noopener">인스타그램</a></li>');

    host.innerHTML =
      '<div class="wrap">' +
      '  <div class="footer-top">' +
      '    <div class="footer-brand">' +
      '      <span class="logo-en">' + (brand.name || 'TOOLCRAFT') + '</span>' +
      '      <p>' + (brand.description || '') + '</p>' +
      '    </div>' +
      '    <div><p class="footer-title">SHOP</p><ul class="footer-list">' +
      (DATA.products.categories || []).filter(function (c) { return c.id !== 'all'; }).map(function (c) { return '<li><a href="index.html?cat=' + encodeURIComponent(c.id) + '#collection">' + c.name + '</a></li>'; }).join('') +
      '    </ul></div>' +
      '    <div><p class="footer-title">CUSTOMER CARE</p><ul class="footer-list">' + contactLines.join('') + '</ul></div>' +
      '    <div><p class="footer-title">무통장 입금 계좌</p><ul class="footer-list">' +
      '      <li>' + (bank.bank || '') + ' ' + (bank.number || '') + '</li>' +
      '      <li>예금주 ' + (bank.holder || '') + '</li>' +
      '      <li>' + (ship.note || '') + '</li>' +
      '    </ul></div>' +
      '  </div>' +
      '  <div class="footer-policy-links">' +
      '    <a href="board.html">기술자 찾기·도와주세요</a>' +
      '    <a href="#" data-policy="terms">이용약관</a>' +
      '    <a href="#" data-policy="privacy">개인정보처리방침</a>' +
      '    <a href="#" data-policy="refund">해외직구 교환/환불 규정</a>' +
      '    <a href="#" data-policy="faq">자주 묻는 질문(FAQ)</a>' +
      '  </div>' +
'  <div class="footer-bottom">' +
      '    <div class="footer-business">' +
      '      상호 ' + (biz.companyName || '') + ' · 대표 ' + (biz.representative || '—') + ' · 사업자등록번호 ' + (biz.registrationNumber || '—') +
      '      · 통신판매업신고 ' + (biz.mailOrderNumber || '—') + '<br>' +
      '      ' + (biz.address || '') + ' · TEL ' + (biz.phone || '—') + ' · ' + (biz.email || '—') +
      '    </div>' +
      '    <div>© ' + new Date().getFullYear() + ' ' + (brand.name || 'TOOLCRAFT') + '. All rights reserved. <a class="footer-admin-link" href="admin.html">관리자</a></div>' +
      '  </div>' +
      '</div>';
  }

  /* ---------- cart drawer ---------- */
  function ensureDrawer() {
    if (document.getElementById('cart-drawer')) return;
    var wrap = el(
      '<div>' +
      '<div class="overlay" id="cart-overlay"></div>' +
      '<aside class="cart-drawer" id="cart-drawer" aria-label="장바구니">' +
      '  <div class="drawer-head"><span class="drawer-title">장바구니</span><button class="drawer-close" type="button" id="drawer-close" aria-label="닫기">×</button></div>' +
      '  <div class="drawer-body" id="drawer-body"></div>' +
      '  <div class="drawer-foot" id="drawer-foot"></div>' +
      '</aside></div>'
    );
    document.body.appendChild(wrap);
    document.getElementById('cart-overlay').addEventListener('click', closeDrawer);
    document.getElementById('drawer-close').addEventListener('click', closeDrawer);
  }
  function openDrawer() {
    ensureDrawer();
    renderDrawer();
    document.getElementById('cart-overlay').classList.add('open');
    document.getElementById('cart-drawer').classList.add('open');
  }
  function closeDrawer() {
    var ov = document.getElementById('cart-overlay');
    var dr = document.getElementById('cart-drawer');
    if (ov) ov.classList.remove('open');
    if (dr) dr.classList.remove('open');
  }
  function renderCartCount() {
    var c = document.getElementById('cart-count');
    if (c) c.textContent = cartCount();
  }
  function renderDrawer() {
    var body = document.getElementById('drawer-body');
    var foot = document.getElementById('drawer-foot');
    if (!body || !foot) return;
    var d = cartDetailed();
    if (!d.items.length) {
      body.innerHTML = '<div class="cart-empty"><p>장바구니가 비어 있습니다.</p><a class="btn btn-outline btn-sm" href="index.html#collection" onclick="document.getElementById(\'cart-drawer\').classList.remove(\'open\');document.getElementById(\'cart-overlay\').classList.remove(\'open\')">공구 보러가기</a></div>';
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = d.items.map(function (it) {
      var img = it.product.images[0];
      return '<div class="cart-item">' +
        '<img src="' + img + '" alt="' + it.product.name + '">' +
        '<div>' +
        '  <p class="cart-item-name">' + it.product.name + '</p>' +
        '  <p class="cart-item-opt">' + (it.option ? '옵션 ' + it.option : '기본 구성') + '</p>' +
        '  <div class="cart-item-row">' +
        '    <div class="qty-box"><button type="button" data-qty="-1" data-idx="' + it.idx + '" aria-label="수량 빼기">−</button><span>' + it.qty + '</span><button type="button" data-qty="1" data-idx="' + it.idx + '" aria-label="수량 더하기">+</button></div>' +
        '    <span class="cart-item-price">' + won(it.lineTotal) + '</span>' +
        '  </div>' +
        '  <div style="margin-top:6px"><button class="cart-remove" type="button" data-remove="' + it.idx + '">삭제</button></div>' +
        '</div></div>';
    }).join('');
    var freeThreshold = (DATA.config.shipping || {}).freeThreshold || 0;
    var shipLabel = d.shipping > 0
      ? won(d.shipping)
      : (d.subtotal >= freeThreshold ? '<span class="free">무료배송</span>' : won(0));
    foot.innerHTML =
      '<div class="summary-row"><span>상품 금액</span><span>' + won(d.subtotal) + '</span></div>' +
      '<div class="summary-row"><span>배송비</span><span>' + shipLabel + '</span></div>' +
      (d.shipping > 0 ? '<div class="summary-row" style="font-size:11.5px;color:var(--accent)"><span></span><span>' + won(freeThreshold - d.subtotal) + ' 더 담으면 무료배송</span></div>' : '') +
      '<div class="summary-row total"><span>결제 예정 금액</span><span>' + won(d.total) + '</span></div>' +
      '<p class="drawer-benefit">💬 리뷰 작성 시 2,000원 재구매 쿠폰 즉시 발급<br>☕ 5만 원 이상 구매확정 시 아메리카노 기프티콘 증정</p>' +
      '<a class="btn btn-block" href="checkout.html">주문서 작성하기</a>';

    body.querySelectorAll('[data-qty]').forEach(function (b) {
      b.addEventListener('click', function () { updateQty(Number(b.dataset.idx), Number(b.dataset.qty)); renderDrawer(); });
    });
    body.querySelectorAll('[data-remove]').forEach(function (b) {
      b.addEventListener('click', function () { removeAt(Number(b.dataset.remove)); renderDrawer(); });
    });
  }

  /* ---------- shared helpers for pages ---------- */
  function stars(rating) {
    var full = Math.round(rating);
    return '★★★★★'.slice(0, full) + '☆☆☆☆☆'.slice(0, 5 - full);
  }

  window.Toolcraft = {
    loadData: loadData,
    getData: function () { return DATA; },
    el: el, won: won, discountRate: discountRate,
    readCart: readCart, writeCart: writeCart, addToCart: addToCart, updateQty: updateQty, removeAt: removeAt,
    clearCart: clearCart, cartDetailed: cartDetailed, findProduct: findProduct,
    toast: toast, openDrawer: openDrawer, closeDrawer: closeDrawer, renderDrawer: renderDrawer,
    renderHeader: renderHeader, renderFooter: renderFooter, renderCartCount: renderCartCount,
    stars: stars
  };
})();
