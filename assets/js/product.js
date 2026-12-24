/* TOOLCRAFT — product detail page */
(function () {
  'use strict';
  var T = window.Toolcraft;

  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- 구매 리뷰 · 2,000원 재구매 쿠폰 ---------- */
  function fmtDay(iso) {
    var s = String(iso || '');
    return s.length >= 10 ? s.slice(0, 10).replace(/-/g, '.') : s;
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  function renderReviewList(productId) {
    var host = document.getElementById('review-list');
    if (!host) return;
    var API = window.OrdersAPI;
    if (!API) { host.innerHTML = '<div class="review-empty">후기를 불러올 수 없습니다.</div>'; return; }
    API.reviewsList(productId, 30).then(function (res) {
      if (!res.ok) { host.innerHTML = '<div class="review-empty">' + esc(res.error || '후기를 불러오지 못했습니다.') + '</div>'; return; }
      var list = res.reviews || [];
      if (!list.length) {
        host.innerHTML = '<div class="review-empty">아직 등록된 구매 후기가 없습니다. 첫 후기를 남기고 2,000원 쿠폰을 받아 보세요.</div>';
        return;
      }
      host.innerHTML =
        '<div class="review-summary"><b>' + res.total + '건</b>의 구매 후기 · 평균 ★ ' + (res.average || 0) + ' / 5</div>' +
        '<div class="review-grid">' + list.map(function (r) {
          return '<article class="review-card">' +
            '<div class="review-card-head"><span class="review-stars">' + T.stars(r.rating) + '</span>' +
            (r.verified ? '<span class="review-verified">구매 인증</span>' : '') + '</div>' +
            '<p class="review-text">' + esc(r.content) + '</p>' +
            '<p class="review-author">' + esc(r.author) + ' · ' + fmtDay(r.created_at) + '</p>' +
            '</article>';
        }).join('') + '</div>';
    });
  }

  function reviewFormHtml() {
    var stars = [5, 4, 3, 2, 1].map(function (n) {
      return '<label class="rating-opt"><input type="radio" name="rating" value="' + n + '"' + (n === 5 ? ' checked' : '') + '><span>' + n + '점 ' + T.stars(n) + '</span></label>';
    }).join('');
    return '<form id="review-form" class="review-form" novalidate>' +
      '<div class="review-form-head"><strong>구매 리뷰 작성</strong><span>실제 주문을 확인한 뒤 작성 즉시 2,000원 재구매 쿠폰이 발급됩니다.</span></div>' +
      '<div class="form-grid">' +
      '  <div class="field"><label for="rv-order">주문번호 <em>*</em></label><input id="rv-order" name="order_id" type="text" placeholder="예: TC-261225-XXXX" autocomplete="off" autocapitalize="characters"></div>' +
      '  <div class="field"><label for="rv-phone">주문자 휴대폰 뒤 4자리 <em>*</em></label><input id="rv-phone" name="phone" type="tel" inputmode="numeric" maxlength="11" placeholder="예: 6231 (전체 번호도 가능)"></div>' +
      '  <div class="field full"><label>별점 <em>*</em></label><div class="rating-pick">' + stars + '</div></div>' +
      '  <div class="field full"><label for="rv-content">후기 내용 <em>*</em></label><textarea id="rv-content" name="content" maxlength="1000" placeholder="상품의 품질·사용감·배송 경험을 10자 이상 적어 주세요."></textarea></div>' +
      '</div>' +
      '<p class="review-form-msg" id="rv-msg"></p>' +
      '<div class="review-form-actions">' +
      '  <button class="btn btn-sm btn-soft" type="button" id="rv-cancel">닫기</button>' +
      '  <button class="btn btn-sm" type="submit" id="rv-submit">리뷰 등록하고 2,000원 쿠폰 받기</button>' +
      '</div>' +
      '<p class="review-form-note">주문번호와 연락처는 주문 완료 화면과 <a href="orders.html">주문 조회</a>에서 확인할 수 있습니다. 1개 주문당 1회만 쿠폰이 발급됩니다.</p>' +
      '</form>';
  }

  function renderCouponResult(wrap, coupon) {
    wrap.innerHTML =
      '<div class="coupon-result" id="coupon-result">' +
      '  <p class="coupon-result-title">🎉 후기가 등록되었습니다! 2,000원 재구매 쿠폰이 발급되었습니다</p>' +
      '  <p class="coupon-result-desc">다음 주문 때 주문서의 <b>할인 쿠폰 코드</b> 칸에 아래 코드를 입력하면 2,000원이 할인됩니다.</p>' +
      '  <div class="coupon-code-row"><code id="issued-coupon-code">' + esc(coupon.code) + '</code>' +
      '    <button class="btn btn-sm" type="button" id="copy-coupon-btn">복사</button></div>' +
      '  <p class="coupon-meta">' + Number(coupon.min_order).toLocaleString('ko-KR') + '원 이상 주문 시 사용 가능 · ' + fmtDay(coupon.expires_at) + '까지 · 1회용</p>' +
      '  <p class="coupon-hint"><a href="checkout.html">주문서 작성하러 가기 →</a></p>' +
      '</div>';
    var cb = document.getElementById('copy-coupon-btn');
    cb.addEventListener('click', function () {
      var code = coupon.code;
      var done = function () { T.toast('쿠폰 코드가 복사되었습니다.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, function () { fallbackCopy(code); done(); });
      } else { fallbackCopy(code); done(); }
    });
  }

  function toggleReviewForm(productId) {
    var wrap = document.getElementById('review-form-wrap');
    var btn = document.getElementById('review-write-btn');
    if (!wrap) return;
    if (!wrap.classList.contains('hidden')) { wrap.classList.add('hidden'); return; }
    wrap.innerHTML = reviewFormHtml();
    wrap.classList.remove('hidden');
    if (btn) btn.classList.add('hidden');
    var form = document.getElementById('review-form');
    var closeForm = function () { wrap.classList.add('hidden'); if (btn) btn.classList.remove('hidden'); };
    document.getElementById('rv-cancel').addEventListener('click', closeForm);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = document.getElementById('rv-msg');
      var orderId = form.order_id.value.trim().toUpperCase();
      var phone = form.phone.value.replace(/[^0-9]/g, '');
      var content = form.content.value.trim();
      var ratingEl = form.querySelector('input[name="rating"]:checked');
      var rating = ratingEl ? Number(ratingEl.value) : 0;
      if (!orderId) { msg.textContent = '주문번호를 입력해 주세요.'; form.order_id.focus(); return; }
      if (phone.length < 4) { msg.textContent = '주문자 휴대폰 번호 뒷 4자리를 입력해 주세요.'; form.phone.focus(); return; }
      if (content.length < 10) { msg.textContent = '후기 내용을 10자 이상 입력해 주세요.'; form.content.focus(); return; }
      var btnEl = document.getElementById('rv-submit');
      btnEl.disabled = true; btnEl.textContent = '등록 중…';
      msg.textContent = '';
      window.OrdersAPI.reviewCreate({ product_id: productId, order_id: orderId, phone: phone, rating: rating, content: content }).then(function (res) {
        btnEl.disabled = false; btnEl.textContent = '리뷰 등록하고 2,000원 쿠폰 받기';
        if (!res.ok) { msg.textContent = res.error || '리뷰 등록에 실패했습니다.'; return; }
        renderCouponResult(wrap, res.coupon);
        if (btn) btn.classList.remove('hidden');
        renderReviewList(productId);
        T.toast('후기가 등록되었습니다. 2,000원 쿠폰이 발급되었습니다.');
      }, function () {
        btnEl.disabled = false; btnEl.textContent = '리뷰 등록하고 2,000원 쿠폰 받기';
        msg.textContent = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
      });
    });
  }

  function init() {
    T.loadData().then(function (data) {
      T.renderHeader();
      T.renderFooter();
      var cfg = data.config;
      var products = data.products.products;
      var cats = data.products.categories;
      var catMap = {};
      cats.forEach(function (c) { catMap[c.id] = c.name; });

      var id = param('id');
      var p = T.findProduct(id);
      var root = document.getElementById('pdp-root');
      if (!p) {
        root.innerHTML = '<div style="padding:120px 0;text-align:center"><p style="color:var(--muted)">상품을 찾을 수 없습니다.</p><p style="margin-top:18px"><a class="btn btn-outline" href="index.html#collection">공구 목록으로 돌아가기</a></p></div>';
        return;
      }
      document.title = p.name + ' — TOOLCRAFT';
      var soldOut = !!p.soldOut;

      var state = {
        image: p.images[0],
        option: p.options[0] || '',
        qty: 1
      };

      var rate = T.discountRate(p);
      var ship = cfg.shipping || {};
      var shipNote = !Number(ship.fee || 0)
        ? (ship.note || '전 상품 무료배송')
        : ((ship.freeThreshold ? (T.won(ship.freeThreshold) + ' 이상 무료배송 · 그 아래 ' + T.won(ship.fee)) : '무료배송') + (ship.note ? ' · ' + ship.note : ''));

      var infoRows = (p.info || []).map(function (row) {
        return '<tr><th>' + esc(row.label) + '</th><td>' + esc(row.value) + '</td></tr>';
      }).join('');

      root.innerHTML =
        '<nav class="crumbs"><a href="index.html">홈</a> &nbsp;/&nbsp; <a href="index.html?cat=' + encodeURIComponent(p.category) + '#collection">' + esc(catMap[p.category] || '') + '</a> &nbsp;/&nbsp; <span>' + esc(p.name) + '</span></nav>' +
        '<section class="pdp">' +
        '  <div class="gallery">' +
        '    <div class="gallery-thumbs" id="gallery-thumbs"></div>' +
        '    <div class="gallery-main"><img id="gallery-main-img" src="' + state.image + '" alt="' + esc(p.name) + '"><span class="gallery-nav" id="gallery-count"></span></div>' +
        '  </div>' +
        '  <div class="pdp-info">' +
        (p.badge ? '<span class="card-badge" style="position:static;display:inline-block;margin-bottom:12px">' + esc(p.badge) + '</span>' : '') +
        '    <p class="p-cat">' + esc(catMap[p.category] || '') + '</p>' +
        '    <h1>' + esc(p.name) + '</h1>' +
        '    <p class="pdp-sub">' + esc(p.subtitle) + '</p>' +
        '    <div class="pdp-price">' +
        (rate ? '<span class="pdp-discount">' + rate + '%</span>' : '') +
        '      <span class="price" id="pdp-price">' + T.won(p.price) + '</span>' +
        (p.originalPrice ? '<span class="pdp-orig">' + T.won(p.originalPrice) + '</span>' : '') +
        '    </div>' +
        '    <p class="pdp-summary">' + esc(p.summary) + '</p>' +
        '    <p class="pdp-notice">' + esc(shipNote) + '</p>' +
        (soldOut ? '    <p class="pdp-notice" style="color:#b23b2e;font-weight:700">현재 품절된 상품입니다. 재입고 시 다시 판매됩니다.</p>' : '') +
        '    <div class="benefit-box" id="pdp-benefits">' +
        '      <p class="benefit-title">🎁 구매 혜택</p>' +
        '      <ul class="benefit-list">' +
        '        <li><span class="benefit-emo">💬</span><div><b>리뷰 작성 시 2,000원 재구매 쿠폰 즉시 발급</b><span>실제 주문 확인 후 후기 1건당 1회 발급 · 주문서에서 바로 사용</span></div></li>' +
        '        <li><span class="benefit-emo">☕</span><div><b>5만 원 이상 구매확정 시 아메리카노 기프티콘 증정</b><span>구매확정 후 카카오톡 선물하기로 발송</span></div></li>' +
        '      </ul>' +
        '    </div>' +
        '    <div class="opt-block">' +
        '      <div class="opt-label">' + esc(p.optionLabel || '옵션') + ' <span id="option-selected">' + esc(state.option) + '</span></div>' +
        '      <div class="opt-chips" id="option-chips"></div>' +
        '    </div>' +
        '    <div class="opt-block">' +
        '      <div class="opt-label">수량</div>' +
        '      <div class="qty-box" style="border-color:var(--line-strong)"><button type="button" id="qty-minus" aria-label="수량 빼기">−</button><span id="qty-val">1</span><button type="button" id="qty-plus" aria-label="수량 더하기">+</button></div>' +
        '    </div>' +
        '    <div class="pdp-total"><span>총 상품 금액 <small style="color:var(--muted)">(전 상품 무료배송)</small></span><strong id="pdp-total">' + T.won(p.price * state.qty) + '</strong></div>' +
        '    <div class="pdp-buy-row">' +
        (soldOut
          ? '      <button class="btn btn-outline" type="button" disabled>장바구니 담기</button>' +
            '      <button class="btn" type="button" disabled>품절된 상품입니다</button>'
          : '      <button class="btn btn-outline" type="button" id="add-cart-btn">장바구니 담기</button>' +
            '      <button class="btn" type="button" id="buy-now-btn">바로 주문하기</button>') +
        '    </div>' +
        '    <div class="pdp-accordion">' +
        '      <details open><summary>상품 정보</summary><div class="accordion-body">' +
        '        <table class="info-table">' + infoRows + '</table>' +
        '        <ul class="highlight-list">' + (p.highlights || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>' +
        (p.usage && p.usage.length ? '<div class="usage-title">한글 사용법</div><ol class="usage-list">' + p.usage.map(function (u) { return '<li>' + esc(u) + '</li>'; }).join('') + '</ol>' : '') +
        '      </div></details>' +
        '      <details><summary>배송 안내</summary><div class="accordion-body">' + esc(shipNote) + '<br><b>해외 직배송(구매대행)</b> 상품입니다. 입금 확인 후 해외 현지 발주가 진행되며 평균 <b>영업일 기준 5~10일</b> 소요됩니다. (현지 물류 및 세관 통관 사정에 따라 일부 변동될 수 있습니다)<br>수령인 명의의 <b>개인통관고유부호(P + 숫자 12자리)</b> 입력이 필수이며, 1회 미화 150달러 이하 자가사용 목적은 관·부가세가 면제됩니다.<br>통관·배송 진행 상태는 <a href="orders.html">주문 조회</a>에서 확인하실 수 있습니다.</div></details>' +
        '      <details><summary>교환 · 반품 안내</summary><div class="accordion-body">해외 직배송(구매대행) 상품입니다. 통관 진행 전에는 취소가 가능하며, 통관·발송 후 단순 변심 반품은 왕복 해외 배송비 15,000원(현지 발송·통관 진행 후) 및 관부과세가 발생할 수 있습니다. 오배송·파손·불량은 사진 확인 후 무료로 교환·환불해 드립니다. 자세한 내용은 <a href="#" data-policy="refund" onclick="return false">해외직구 교환/환불 규정</a>을 확인해 주세요.</div></details>' +
        '    </div>' +
        '  </div>' +
        '</section>' +
        '<section class="detail-section">' +
        '  <div class="section-head"><div><p class="section-eyebrow">DETAIL</p><h2 class="section-title">상세 이미지</h2></div></div>' +
        '  <div class="detail-grid">' + (p.detailImages || []).map(function (src) { return '<img src="' + src + '" alt="' + esc(p.name) + ' 상세 이미지" loading="lazy">'; }).join('') + '</div>' +
        '</section>' +
        '<section class="detail-section review-section" id="review-section" style="margin-top:70px">' +
        '  <div class="section-head"><div><p class="section-eyebrow">REVIEW</p><h2 class="section-title">구매자 후기</h2>' +
        '    <p class="section-desc">실제 주문하신 분만 후기를 남길 수 있고, 후기 1건당 2,000원 재구매 쿠폰을 즉시 발급해 드립니다.</p></div>' +
        '    <button class="btn btn-sm" type="button" id="review-write-btn">✏️ 리뷰 쓰기</button>' +
        '  </div>' +
        '  <div id="review-form-wrap" class="review-form-wrap hidden"></div>' +
        '  <div id="review-list" class="review-list"><div class="review-empty">후기를 불러오는 중…</div></div>' +
        '</section>' +
        '<section class="related">' +
        '  <div class="section-head"><div><p class="section-eyebrow">MORE</p><h2 class="section-title">함께 보면 좋은 공구</h2></div></div>' +
        '  <div class="product-grid" id="related-grid"></div>' +
        '</section>';

      /* gallery */
      var thumbs = document.getElementById('gallery-thumbs');
      var mainImg = document.getElementById('gallery-main-img');
      var countEl = document.getElementById('gallery-count');
      function drawGallery() {
        thumbs.innerHTML = p.images.map(function (src, i) {
          return '<button type="button" data-src="' + src + '" class="' + (src === state.image ? 'active' : '') + '"><img src="' + src + '" alt="' + esc(p.name) + ' 이미지 ' + (i + 1) + '" loading="lazy"></button>';
        }).join('');
        mainImg.src = state.image;
        var idx = p.images.indexOf(state.image);
        countEl.textContent = (idx >= 0 ? (idx + 1) : 1) + ' / ' + p.images.length;
        thumbs.querySelectorAll('button').forEach(function (b) {
          b.addEventListener('click', function () { state.image = b.dataset.src; drawGallery(); });
        });
      }
      drawGallery();

      /* options */
      var optWrap = document.getElementById('option-chips');
      optWrap.innerHTML = (p.options || []).map(function (o) {
        return '<button type="button" class="opt-chip' + (o === state.option ? ' active' : '') + '" data-option="' + esc(o) + '">' + esc(o) + '</button>';
      }).join('');
      optWrap.querySelectorAll('[data-option]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.option = b.dataset.option;
          document.getElementById('option-selected').textContent = state.option;
          optWrap.querySelectorAll('.opt-chip').forEach(function (x) { x.classList.toggle('active', x === b); });
        });
      });

      /* qty */
      function drawTotal() {
        document.getElementById('qty-val').textContent = state.qty;
        document.getElementById('pdp-total').textContent = T.won(p.price * state.qty);
      }
      document.getElementById('qty-minus').addEventListener('click', function () { state.qty = Math.max(1, state.qty - 1); drawTotal(); });
      document.getElementById('qty-plus').addEventListener('click', function () { state.qty = Math.min(20, state.qty + 1); drawTotal(); });

      /* cart actions */
      function addCurrent() {
        T.addToCart(p.id, state.option, state.qty);
      }
      if (!soldOut) {
        document.getElementById('add-cart-btn').addEventListener('click', function () {
          addCurrent();
          T.openDrawer();
          T.toast('장바구니에 담았습니다.');
        });
        document.getElementById('buy-now-btn').addEventListener('click', function () {
          addCurrent();
          location.href = 'checkout.html';
        });
      }

      /* related */
      var others = products.filter(function (x) { return x.id !== p.id && !x.soldOut; });
      var same = others.filter(function (x) { return x.category === p.category; });
      var rest = others.filter(function (x) { return x.category !== p.category; });
      var rel = same.concat(rest).slice(0, 3);
      document.getElementById('related-grid').innerHTML = rel.map(function (x) {
        var r = T.discountRate(x);
        return '<article class="product-card"><a href="product.html?id=' + encodeURIComponent(x.id) + '" class="card-media">' +
          (x.badge ? '<span class="card-badge">' + esc(x.badge) + '</span>' : '') +
          '<img src="' + x.images[0] + '" alt="' + esc(x.name) + '" loading="lazy"></a>' +
          '<div class="card-body"><span class="card-cat">' + esc(catMap[x.category] || '') + '</span>' +
          '<a class="card-name" href="product.html?id=' + encodeURIComponent(x.id) + '">' + esc(x.name) + '</a>' +
          '<div class="card-price-row">' + (r ? '<span class="card-discount">' + r + '%</span>' : '') + '<span class="card-price">' + T.won(x.price) + '</span>' +
          (x.originalPrice ? '<span class="card-orig">' + T.won(x.originalPrice) + '</span>' : '') + '</div></div></article>';
      }).join('');

      /* reviews */
      var writeBtn = document.getElementById('review-write-btn');
      if (writeBtn) writeBtn.addEventListener('click', function () { toggleReviewForm(p.id); });
      renderReviewList(p.id);
    }).catch(function (e) {
      document.getElementById('pdp-root').innerHTML = '<p style="padding:80px 0;color:var(--muted)">상품 정보를 불러오지 못했습니다.</p>';
      console.error(e);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
