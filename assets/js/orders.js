/* 주문 조회 — 두 쇼핑몰 공통 (MUSE ATELIER / TOOLCRAFT)
   주문번호 + 연락처로 본인 주문의 진행 상태와 송장번호를 확인합니다. */
(function () {
  'use strict';
  var NS = window.Muse || window.Toolcraft;
  var API = window.OrdersAPI;

  var STEPS = ['입금대기', '입금확인', '발주완료', '배송중', '완료'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function fmtDate(iso) {
    var s = String(iso || '');
    return s.length >= 16 ? s.slice(0, 16).replace('T', ' ') : s;
  }

  function statusClass(s) {
    return { '입금대기': 'st-wait', '입금확인': 'st-paid', '발주완료': 'st-ordered', '배송중': 'st-ship', '완료': 'st-done', '취소': 'st-cancel' }[s] || 'st-wait';
  }

  function tabsHtml(active) {
    return '<nav class="page-tabs">' +
      '<a href="checkout.html" class="' + (active === 'checkout' ? 'active' : '') + '">주문서 작성</a>' +
      '<a href="orders.html" class="' + (active === 'orders' ? 'active' : '') + '">주문 조회</a>' +
      '</nav>';
  }

  function init() {
    NS.loadData().then(function (data) {
      NS.renderHeader();
      NS.renderFooter();
      var cfg = data.config || {};
      var bank = cfg.bankAccount || {};
      var root = document.getElementById('lookup-root');

      root.innerHTML = tabsHtml('orders') +
        '<div style="padding:26px 0 0"><p class="section-eyebrow">ORDER TRACKING</p><h1 class="section-title">주문 조회</h1>' +
        '<p class="section-desc" style="margin-top:8px">주문번호와 주문 시 입력하신 연락처로 주문 진행 상태와 송장번호를 확인할 수 있습니다.</p></div>' +
        '<div class="panel lookup-panel">' +
        '  <form id="lookup-form" novalidate>' +
        '    <div class="form-grid">' +
        '      <div class="field"><label for="l-order">주문번호 <em>*</em></label><input id="l-order" name="order" type="text" required placeholder="예: ' + API.PREFIX + '-261224-XXXX" autocomplete="off"></div>' +
        '      <div class="field"><label for="l-phone">연락처 <em>*</em></label><input id="l-phone" name="phone" type="tel" required placeholder="주문 시 입력한 연락처"></div>' +
        '    </div>' +
        '    <div style="margin-top:18px"><button class="btn" type="submit" id="lookup-btn">주문 조회하기</button></div>' +
        '  </form>' +
        '</div>' +
        '<div id="lookup-result" style="padding-bottom:90px"></div>';

      var form = document.getElementById('lookup-form');
      var params = new URLSearchParams(location.search);
      if (params.get('order')) form.order.value = params.get('order');
      if (params.get('phone')) form.phone.value = params.get('phone');

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var orderId = form.order.value.trim().toUpperCase();
        var phone = form.phone.value.trim();
        if (!orderId) { NS.toast('주문번호를 입력해 주세요.'); form.order.focus(); return; }
        if (!phone) { NS.toast('연락처를 입력해 주세요.'); form.phone.focus(); return; }
        var btn = document.getElementById('lookup-btn');
        btn.disabled = true;
        btn.textContent = '조회 중…';
        API.lookup(orderId, phone).then(function (res) {
          btn.disabled = false;
          btn.textContent = '주문 조회하기';
          if (!res.ok) {
            document.getElementById('lookup-result').innerHTML =
              '<div class="panel" style="margin-top:18px"><p class="lookup-msg">' + esc(res.error || '주문을 찾을 수 없습니다.') + '</p></div>';
            return;
          }
          renderOrder(res.order, bank);
        });
      });

      if (params.get('order')) {
        // 주문 완료 화면에서 넘어온 경우: 연락처는 직접 입력하도록 안내만
        form.phone.focus();
      }
    });
  }

  function renderOrder(order, bank) {
    var host = document.getElementById('lookup-result');
    var cancelled = order.status === '취소';
    var curIdx = STEPS.indexOf(order.status);
    if (curIdx < 0) curIdx = 0;

    var timeline = cancelled
      ? '<div class="lookup-cancel">이 주문은 <b>취소</b>되었습니다. 문의가 있으면 고객센터로 연락해 주세요.</div>'
      : '<ol class="lookup-steps">' + STEPS.map(function (s, i) {
          var cls = i < curIdx ? 'done' : (i === curIdx ? 'now' : '');
          return '<li class="' + cls + '"><span class="dot"></span><span class="lbl">' + s + '</span></li>';
        }).join('') + '</ol>';

    var itemsHtml = (order.items || []).map(function (it) {
      return '<div class="lookup-item">' +
        '<div><p class="cart-item-name">' + esc(it.name) + '</p>' +
        '<p class="cart-item-opt">' + (it.option ? esc(it.option) + ' · ' : '') + '수량 ' + it.qty + ' · ' + NS.won(it.price) + '</p></div>' +
        '<div class="lookup-item-price">' + NS.won((it.price || 0) * (it.qty || 0)) + '</div></div>';
    }).join('');

    var bankHtml = '';
    if (!cancelled && order.status === '입금대기') {
      bankHtml = '<div class="bank-box" style="margin-top:18px">' +
        '<p class="bank-name">입금 계좌 (입금자명을 주문자명과 동일하게 입금해 주세요)</p>' +
        '<p class="bank-num">' + esc(bank.bank || '') + ' ' + esc(bank.number || '') + '</p>' +
        '<p class="bank-holder">예금주 ' + esc(bank.holder || '') + ' · 입금 금액 ' + NS.won(order.total_amount) + '</p>' +
        '<p class="bank-note">' + esc(bank.note || '') + '</p>' +
        '</div>';
    }

    var shipHtml = '';
    if (order.tracking_no || order.carrier) {
      var query = encodeURIComponent((order.carrier ? order.carrier + ' ' : '') + (order.tracking_no || ''));
      shipHtml = '<div class="lookup-ship">' +
        '<p class="lookup-ship-title">🚚 배송 정보</p>' +
        '<div class="lookup-ship-rows">' +
        (order.carrier ? '<div><span>택배사</span><b>' + esc(order.carrier) + '</b></div>' : '') +
        (order.tracking_no ? '<div><span>송장번호</span><b class="mono" id="tracking-no">' + esc(order.tracking_no) + '</b></div>' : '') +
        '</div>' +
        '<div class="lookup-ship-actions">' +
        (order.tracking_no ? '<button class="btn btn-sm btn-outline" type="button" id="copy-tracking">송장번호 복사</button>' : '') +
        (order.tracking_no ? '<a class="btn btn-sm" href="https://search.naver.com/search.naver?query=' + query + '" target="_blank" rel="noopener">배송 조회</a>' : '') +
        '</div>' +
        '</div>';
    }

    host.innerHTML =
      '<div class="panel lookup-panel" style="margin-top:18px">' +
      '  <div class="lookup-head">' +
      '    <div><p class="section-eyebrow">' + esc(order.site_name || '') + '</p>' +
      '    <h2 class="lookup-order-id">' + esc(order.order_id) + '</h2>' +
      '    <p class="lookup-date">주문일시 ' + esc(fmtDate(order.created_at)) + ' · 주문자 ' + esc(order.customer_name) + '</p></div>' +
      '    <span class="status-badge ' + statusClass(order.status) + '">' + esc(order.status) + '</span>' +
      '  </div>' +
      timeline + bankHtml + shipHtml +
      '  <div class="lookup-items">' + itemsHtml + '</div>' +
      '  <div class="lookup-totals">' +
      '    <div class="summary-row"><span>상품 금액</span><span>' + NS.won(order.subtotal) + '</span></div>' +
      '    <div class="summary-row"><span>배송비</span><span>' + (order.shipping_fee > 0 ? NS.won(order.shipping_fee) : '무료배송') + '</span></div>' +
      (order.discount_amount > 0 ? '    <div class="summary-row"><span>쿠폰 할인 (' + esc(order.coupon_code || '') + ')</span><span>−' + NS.won(order.discount_amount) + '</span></div>' : '') +
      '    <div class="summary-row total"><span>총 결제 금액</span><span>' + NS.won(order.total_amount) + '</span></div>' +
      '  </div>' +
      '  <p class="lookup-foot">해외 직배송(구매대행) 상품으로 입금 확인 후 현지 발주가 진행되며 평균 영업일 기준 5~10일 소요됩니다. (현지 물류·세관 통관 사정에 따라 변동 가능) 상태는 입금 확인 후 순차적으로 업데이트됩니다.</p>' +
      '</div>';

    var copyBtn = document.getElementById('copy-tracking');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var val = order.tracking_no || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(function () { NS.toast('송장번호가 복사되었습니다.'); });
      } else { NS.toast('송장번호: ' + val); }
    });
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
