/* TOOLCRAFT — checkout / order sheet */
(function () {
  'use strict';
  var T = window.Toolcraft;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function orderCode() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    var tail = Math.random().toString(36).slice(2, 6).toUpperCase();
    return 'TC-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + tail;
  }

  function renderSummaryHtml(d) {
    var itemsHtml = d.items.map(function (it) {
      var img = it.product.images[0];
      return '<div class="cart-item">' +
        '<img src="' + img + '" alt="' + esc(it.product.name) + '">' +
        '<div><p class="cart-item-name">' + esc(it.product.name) + '</p>' +
        '<p class="cart-item-opt">' + (it.option ? esc(it.option) + ' ' : '') + '· 수량 ' + it.qty + '</p>' +
        '<div class="cart-item-row"><span></span><span class="cart-item-price">' + T.won(it.lineTotal) + '</span></div></div></div>';
    }).join('');
    return '<div class="order-items">' + itemsHtml + '</div>' +
      '<div style="margin-top:16px">' +
      '<div class="summary-row"><span>상품 금액</span><span>' + T.won(d.subtotal) + '</span></div>' +
      '<div class="summary-row"><span>배송비</span><span>' + (d.shipping > 0 ? T.won(d.shipping) : '무료배송') + '</span></div>' +
      '<div class="summary-row total"><span>총 결제 금액</span><span>' + T.won(d.total) + '</span></div>' +
      '</div>';
  }

  function init() {
    T.loadData().then(function (data) {
      T.renderHeader();
      T.renderFooter();
      var cfg = data.config;
      var bank = cfg.bankAccount || {};
      var cs = cfg.contact || {};
      var orderCfg = cfg.order || {};
      var root = document.getElementById('checkout-root');

      var d = T.cartDetailed();
      if (!d.items.length) {
        root.innerHTML = '<div style="padding:120px 0;text-align:center">' +
          '<p class="section-eyebrow">ORDER</p>' +
          '<h1 class="section-title">장바구니가 비어 있습니다</h1>' +
          '<p style="color:var(--muted);margin-top:10px">마음에 드는 공구를 담은 뒤 다시 주문서를 작성해 주세요.</p>' +
          '<p style="margin-top:24px"><a class="btn" href="index.html#collection">공구 보기</a></p></div>';
        return;
      }

      root.innerHTML =
        '<nav class="crumbs"><a href="index.html">홈</a> &nbsp;/&nbsp; <span>주문서 작성</span></nav>' +
        '<div style="padding:26px 0 0"><p class="section-eyebrow">ORDER SHEET</p><h1 class="section-title">주문서 작성</h1>' +
        '<p class="section-desc" style="margin-top:8px">' + esc(orderCfg.inquiryNote || '') + '</p></div>' +
        '<div class="checkout">' +
        '  <form id="order-form" novalidate>' +
        '    <div class="panel">' +
        '      <h2 class="panel-title">주문자 정보</h2>' +
        '      <div class="form-grid">' +
        '        <div class="field"><label for="f-name">주문자명 <em>*</em></label><input id="f-name" name="name" type="text" required placeholder="받는 분 성함"></div>' +
        '        <div class="field"><label for="f-phone">연락처 <em>*</em></label><input id="f-phone" name="phone" type="tel" required placeholder="010-0000-0000"></div>' +
        '        <div class="field full"><label for="f-address">배송 주소 <em>*</em></label><input id="f-address" name="address" type="text" required placeholder="도로명 주소, 동·호수까지"></div>' +
        '        <div class="field full"><label for="f-address2">상세 주소</label><input id="f-address2" name="address2" type="text" placeholder="층 / 호수 등 (선택)"></div>' +
        '        <div class="field"><label for="f-email">이메일</label><input id="f-email" name="email" type="email" placeholder="선택 입력"></div>' +
        '        <div class="field"><label for="f-depositor">입금자명</label><input id="f-depositor" name="depositor" type="text" placeholder="주문자명과 다를 경우 입력"></div>' +
        '        <div class="field full"><label for="f-memo">배송 메모</label><textarea id="f-memo" name="memo" placeholder="문 앞에 놓아주세요 / 배송 전 연락 부탁드려요 등"></textarea></div>' +
        '      </div>' +
        '      <label class="check-line"><input type="checkbox" id="f-agree" required><span>주문 상품 및 금액을 확인했으며, 무통장 입금 안내에 동의합니다.</span></label>' +
        '      <div style="margin-top:22px"><button class="btn btn-block" type="submit" id="submit-order">주문서 작성 완료</button></div>' +
        '    </div>' +
        '  </form>' +
        '  <aside>' +
        '    <div class="panel">' +
        '      <h2 class="panel-title">주문 상품</h2>' +
        renderSummaryHtml(d) +
        '    </div>' +
        '    <div class="panel">' +
        '      <h2 class="panel-title">무통장 입금 안내</h2>' +
        '      <div class="bank-box">' +
        '        <p class="bank-name">입금 계좌</p>' +
        '        <p class="bank-num">' + esc(bank.bank || '') + ' ' + esc(bank.number || '') + '</p>' +
        '        <p class="bank-holder">예금주 ' + esc(bank.holder || '') + '</p>' +
        '        <p class="bank-note">' + esc(bank.note || '') + '</p>' +
        '      </div>' +
        '    </div>' +
        '  </aside>' +
        '</div>';

      var form = document.getElementById('order-form');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = form.name.value.trim();
        var phone = form.phone.value.trim();
        var address = form.address.value.trim();
        var agree = document.getElementById('f-agree').checked;
        if (!name) { T.toast('주문자명을 입력해 주세요.'); form.name.focus(); return; }
        if (!phone) { T.toast('연락처를 입력해 주세요.'); form.phone.focus(); return; }
        if (!address) { T.toast('배송 주소를 입력해 주세요.'); form.address.focus(); return; }
        if (!agree) { T.toast('주문 내용 확인 및 입금 안내에 동의해 주세요.'); return; }

        var cur = T.cartDetailed();
        var code = orderCode();
        var customer = {
          name: name,
          phone: phone,
          address: address + (form.address2.value.trim() ? ' ' + form.address2.value.trim() : ''),
          email: form.email.value.trim(),
          depositor: form.depositor.value.trim() || name,
          memo: form.memo.value.trim()
        };
        var lines = cur.items.map(function (it) {
          return '- ' + it.product.name + (it.option ? ' / ' + it.option : '') + ' / ' + it.qty + '개 / ' + T.won(it.lineTotal);
        });
        var text =
          '[TOOLCRAFT 주문서]\n' +
          '주문번호: ' + code + '\n' +
          '주문일시: ' + new Date().toLocaleString('ko-KR') + '\n\n' +
          '[주문 상품]\n' + lines.join('\n') + '\n\n' +
          '상품 금액: ' + T.won(cur.subtotal) + '\n' +
          '배송비: ' + (cur.shipping > 0 ? T.won(cur.shipping) : '무료배송') + '\n' +
          '총 결제 금액: ' + T.won(cur.total) + '\n\n' +
          '[입금 계좌]\n' + (bank.bank || '') + ' ' + (bank.number || '') + ' (예금주 ' + (bank.holder || '') + ')\n' +
          '입금자명: ' + customer.depositor + '\n\n' +
          '[배송 정보]\n' +
          '받는 분: ' + customer.name + '\n' +
          '연락처: ' + customer.phone + '\n' +
          '주소: ' + customer.address + '\n' +
          (customer.email ? '이메일: ' + customer.email + '\n' : '') +
          (customer.memo ? '배송 메모: ' + customer.memo + '\n' : '');

        renderComplete(code, customer, cur, text, bank, orderCfg, cs);
        T.clearCart();
      });
    });
  }

  function renderComplete(code, customer, cur, text, bank, orderCfg, cs) {
    var root = document.getElementById('checkout-root');
    var smsHref = '';
    if (orderCfg.smsNumber) smsHref = 'sms:' + orderCfg.smsNumber.replace(/[^0-9+]/g, '') + '?body=' + encodeURIComponent(text);
    root.innerHTML =
      '<nav class="crumbs"><a href="index.html">홈</a> &nbsp;/&nbsp; <span>주문 완료</span></nav>' +
      '<div class="panel" style="margin-top:26px">' +
      '  <div class="order-complete">' +
      '    <p class="section-eyebrow">ORDER COMPLETE</p>' +
      '    <h2>주문서가 준비되었습니다</h2>' +
      '    <p>아래 주문서를 복사해 카카오톡 상담 또는 문자로 보내주시면<br>입금 확인 후 순차적으로 출고해 드립니다.</p>' +
      '    <span class="order-code">주문번호 ' + code + '</span>' +
      '    <div class="copy-area"><textarea id="order-text" readonly>' + esc(text) + '</textarea></div>' +
      '    <div class="order-actions">' +
      '      <button class="btn" type="button" id="copy-order-btn">주문서 복사하기</button>' +
      (smsHref ? '<a class="btn btn-outline" href="' + smsHref + '">문자로 보내기</a>' : '') +
      (cs.kakaoUrl ? '<a class="btn btn-outline" href="' + cs.kakaoUrl + '" target="_blank" rel="noopener">' + esc(cs.kakaoLabel || '카카오톡 상담') + '</a>' : '') +
      '      <a class="btn btn-outline" href="index.html#collection">쇼핑 계속하기</a>' +
      '    </div>' +
      '  </div>' +
      '  <div style="border-top:1px solid var(--line);padding-top:24px;margin-top:12px" class="bank-box">' +
      '    <p class="bank-name">입금 계좌</p>' +
      '    <p class="bank-num">' + esc(bank.bank || '') + ' ' + esc(bank.number || '') + '</p>' +
      '    <p class="bank-holder">예금주 ' + esc(bank.holder || '') + ' · 입금자명 ' + esc(customer.depositor) + ' · 입금 금액 ' + T.won(cur.total) + '</p>' +
      '    <p class="bank-note">' + esc(bank.note || '') + '</p>' +
      '  </div>' +
      '</div>';
    var btn = document.getElementById('copy-order-btn');
    btn.addEventListener('click', function () {
      var ta = document.getElementById('order-text');
      ta.select();
      var done = function () { T.toast('주문서가 복사되었습니다.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { document.execCommand('copy'); done(); });
      } else { document.execCommand('copy'); done(); }
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
