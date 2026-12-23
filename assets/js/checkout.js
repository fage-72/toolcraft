/* 주문서 작성 — 두 쇼핑몰 공통 (MUSE ATELIER / TOOLCRAFT)
   - 장바구니(localStorage) → 주문 DB(orders-api) 저장 → 주문번호·무통장 계좌 안내 */
(function () {
  'use strict';
  var NS = window.Muse || window.Toolcraft;
  var API = window.OrdersAPI;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function localOrderCode() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    var tail = Math.random().toString(36).slice(2, 6).toUpperCase();
    return API.PREFIX + '-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + tail;
  }

  function optText(it) {
    if (it.color) return it.color + (it.size ? ' / ' + it.size : '');
    return it.option || '';
  }

  function itemImg(it) {
    return (it.product.colorImages && it.product.colorImages[it.color]) || it.product.images[0];
  }

  function renderSummaryHtml(d) {
    var itemsHtml = d.items.map(function (it) {
      return '<div class="cart-item">' +
        '<img src="' + itemImg(it) + '" alt="' + esc(it.product.name) + '">' +
        '<div><p class="cart-item-name">' + esc(it.product.name) + '</p>' +
        '<p class="cart-item-opt">' + esc(optText(it)) + ' · 수량 ' + it.qty + '</p>' +
        '<div class="cart-item-row"><span></span><span class="cart-item-price">' + NS.won(it.lineTotal) + '</span></div></div></div>';
    }).join('');
    return '<div class="order-items">' + itemsHtml + '</div>' +
      '<div style="margin-top:16px">' +
      '<div class="summary-row"><span>상품 금액</span><span>' + NS.won(d.subtotal) + '</span></div>' +
      '<div class="summary-row"><span>배송비</span><span>' + (d.shipping > 0 ? NS.won(d.shipping) : '무료배송') + '</span></div>' +
      '<div class="summary-row total"><span>총 결제 금액</span><span>' + NS.won(d.total) + '</span></div>' +
      '</div>';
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
      var cfg = data.config;
      var brandName = (cfg.brand || {}).name || 'ORDER';
      var bank = cfg.bankAccount || {};
      var cs = cfg.contact || {};
      var orderCfg = cfg.order || {};
      var root = document.getElementById('checkout-root');

      var d = NS.cartDetailed();
      if (!d.items.length) {
        root.innerHTML = tabsHtml('checkout') +
          '<div style="padding:90px 0 120px;text-align:center">' +
          '<p class="section-eyebrow">ORDER</p>' +
          '<h1 class="section-title">장바구니가 비어 있습니다</h1>' +
          '<p style="color:var(--muted);margin-top:10px">마음에 드는 상품을 담은 뒤 다시 주문서를 작성해 주세요.</p>' +
          '<p style="margin-top:24px"><a class="btn" href="index.html#collection">상품 보기</a> ' +
          '<a class="btn btn-outline" href="orders.html" style="margin-left:8px">주문 조회</a></p></div>';
        return;
      }

      root.innerHTML = tabsHtml('checkout') +
        '<div style="padding:26px 0 0"><p class="section-eyebrow">ORDER SHEET</p><h1 class="section-title">주문서 작성</h1>' +
        '<p class="section-desc" style="margin-top:8px">' + esc(orderCfg.inquiryNote || '') + '</p></div>' +
        '<div class="checkout">' +
        '  <form id="order-form" novalidate>' +
        '    <div class="panel">' +
        '      <h2 class="panel-title">주문자 정보</h2>' +
        '      <div class="form-grid">' +
        '        <div class="field"><label for="f-name">주문자명 <em>*</em></label><input id="f-name" name="name" type="text" required placeholder="받는 분 성함"></div>' +
        '        <div class="field"><label for="f-phone">연락처 <em>*</em></label><input id="f-phone" name="phone" type="tel" required placeholder="010-0000-0000"></div>' +
        '        <div class="field"><label for="f-postcode">우편번호</label><input id="f-postcode" name="postcode" type="text" inputmode="numeric" maxlength="6" placeholder="예: 06343"></div>' +
        '        <div class="field full"><label for="f-address">배송 주소 <em>*</em></label><input id="f-address" name="address" type="text" required placeholder="도로명 주소, 동·호수까지"></div>' +
        '        <div class="field full"><label for="f-address2">상세 주소</label><input id="f-address2" name="address2" type="text" placeholder="층 / 호수 등 (선택)"></div>' +
        '        <div class="field full"><label for="f-customs">개인통관고유부호 <em>*</em></label><input id="f-customs" name="customs" type="text" required maxlength="13" placeholder="P로 시작하는 13자리 (P + 숫자 12자리)" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:0.06em"></div>' +
        '        <div class="field"><label for="f-email">이메일</label><input id="f-email" name="email" type="email" placeholder="선택 입력"></div>' +
        '        <div class="field"><label for="f-depositor">입금자명</label><input id="f-depositor" name="depositor" type="text" placeholder="주문자명과 다를 경우 입력"></div>' +
        '        <div class="field full"><label for="f-memo">배송 메모</label><textarea id="f-memo" name="memo" placeholder="문 앞에 놓아주세요 / 배송 전 연락 부탁드려요 등"></textarea></div>' +
        '      </div>' +
        '      <div class="ship-notice">' +
        '        <strong>해외 직배송(구매대행) 상품 안내</strong>' +
        '        <p>본 상품은 해외 구매대행(테무)으로 <b>입금 확인 후 현지 발주</b>되어 고객님 주소로 직배송됩니다. <b>평균 영업일 기준 5~10일</b> 소요되며 현지 물류·세관 통관 사정에 따라 일부 변동될 수 있습니다.<br>수령인 명의의 <b>개인통관고유부호(P + 숫자 12자리)</b> 입력이 필수이며, 1회 미화 150달러 이하 자가사용 목적은 관·부가세가 면제됩니다.</p>' +
        '      </div>' +
        '      <label class="check-line"><input type="checkbox" id="f-agree" required><span>주문 상품 및 금액을 확인했으며, 해외 직배송(구매대행) 안내와 무통장 입금 안내에 동의합니다.</span></label>' +
        '      <p class="pol-consent">주문하시면 <a href="#" data-policy="terms" onclick="return false">이용약관</a> · <a href="#" data-policy="privacy" onclick="return false">개인정보처리방침</a> · <a href="#" data-policy="refund" onclick="return false">해외직구 교환/환불 규정</a>에 동의한 것으로 봅니다. · <a href="#" data-policy="faq" onclick="return false">자주 묻는 질문(FAQ)</a></p>' +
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
        var postcode = form.postcode.value.trim();
        var address = form.address.value.trim();
        var customs = form.customs.value.trim().toUpperCase();
        var agree = document.getElementById('f-agree').checked;
        if (!name) { NS.toast('주문자명을 입력해 주세요.'); form.name.focus(); return; }
        if (!phone) { NS.toast('연락처를 입력해 주세요.'); form.phone.focus(); return; }
        if (!address) { NS.toast('배송 주소를 입력해 주세요.'); form.address.focus(); return; }
        if (!/^P\d{12}$/.test(customs)) { NS.toast('개인통관고유부호를 P + 숫자 12자리(총 13자리)로 입력해 주세요.'); form.customs.focus(); return; }
        if (!agree) { NS.toast('주문 내용 확인 및 입금 안내에 동의해 주세요.'); return; }

        var cur = NS.cartDetailed();
        var customer = {
          name: name,
          phone: phone,
          postcode: postcode,
          address: address + (form.address2.value.trim() ? ' ' + form.address2.value.trim() : ''),
          customs: customs,
          email: form.email.value.trim(),
          depositor: form.depositor.value.trim() || name,
          memo: form.memo.value.trim()
        };
        var payload = {
          customer_name: customer.name,
          customer_phone: customer.phone,
          postcode: customer.postcode,
          address: customer.address,
          customs_id: customer.customs,
          depositor_name: customer.depositor,
          memo: customer.memo,
          shipping_fee: cur.shipping,
          items: cur.items.map(function (it) {
            return {
              id: it.id,
              name: it.product.name,
              option: optText(it),
              qty: it.qty,
              price: it.product.price,
              costPrice: it.product.costPrice || 0,
              temuUrl: it.product.temuUrl || (it.product.temuId ? 'https://www.temu.com/kr/g-' + it.product.temuId + '.html' : ''),
              temuId: it.product.temuId || ''
            };
          })
        };

        var btn = document.getElementById('submit-order');
        btn.disabled = true;
        btn.textContent = '주문 접수 중…';

        API.createOrder(payload).then(function (res) {
          btn.disabled = false;
          btn.textContent = '주문서 작성 완료';
          if (res.ok && res.order) {
            var text = buildOrderText(res.order, customer, cur, bank, brandName);
            renderComplete(res.order, customer, cur, text, bank, orderCfg, cs, false);
            NS.clearCart();
            return;
          }
          if (res._network) {
            // 서버 연결 실패 시: 기존 '주문서 복사' 방식으로 안내
            var code = localOrderCode();
            var manual = buildManualText(code, customer, cur, bank, brandName);
            renderComplete({ order_id: code, items: cur.items.map(function (it) {
              return { name: it.product.name, option: optText(it), qty: it.qty, price: it.product.price, line_total: it.lineTotal };
            }), subtotal: cur.subtotal, shipping_fee: cur.shipping, total_amount: cur.total }, customer, cur, manual, bank, orderCfg, cs, true);
            NS.clearCart();
            return;
          }
          NS.toast(res.error || '주문 저장에 실패했습니다. 다시 시도해 주세요.');
        });
      });
    });
  }

  function buildOrderText(order, customer, cur, bank, brandName) {
    var lines = (order.items || []).map(function (it) {
      return '- ' + it.name + (it.option ? ' / ' + it.option : '') + ' / ' + it.qty + '개 / ' + NS.won(it.price * it.qty);
    });
    return '[' + brandName + ' 주문서]\n' +
      '주문번호: ' + order.order_id + '\n' +
      '주문일시: ' + (order.created_at || new Date().toLocaleString('ko-KR')) + '\n\n' +
      '[주문 상품]\n' + lines.join('\n') + '\n\n' +
      '상품 금액: ' + NS.won(order.subtotal) + '\n' +
      '배송비: ' + (order.shipping_fee > 0 ? NS.won(order.shipping_fee) : '무료배송') + '\n' +
      '총 결제 금액: ' + NS.won(order.total_amount) + '\n\n' +
      '[입금 계좌]\n' + (bank.bank || '') + ' ' + (bank.number || '') + ' (예금주 ' + (bank.holder || '') + ')\n' +
      '입금자명: ' + customer.depositor + '\n\n' +
      '[배송 정보]\n' +
      '받는 분: ' + customer.name + '\n' +
      '연락처: ' + customer.phone + '\n' +
      '주소: ' + (customer.postcode ? '(' + customer.postcode + ') ' : '') + customer.address + '\n' +
      '개인통관고유부호: ' + customer.customs + '\n' +
      (customer.email ? '이메일: ' + customer.email + '\n' : '') +
      (customer.memo ? '배송 메모: ' + customer.memo + '\n' : '');
  }

  function buildManualText(code, customer, cur, bank, brandName) {
    var lines = cur.items.map(function (it) {
      return '- ' + it.product.name + ' / ' + optText(it) + ' / ' + it.qty + '개 / ' + NS.won(it.lineTotal);
    });
    return '[' + brandName + ' 주문서]\n' +
      '주문번호: ' + code + '\n' +
      '주문일시: ' + new Date().toLocaleString('ko-KR') + '\n\n' +
      '[주문 상품]\n' + lines.join('\n') + '\n\n' +
      '상품 금액: ' + NS.won(cur.subtotal) + '\n' +
      '배송비: ' + (cur.shipping > 0 ? NS.won(cur.shipping) : '무료배송') + '\n' +
      '총 결제 금액: ' + NS.won(cur.total) + '\n\n' +
      '[입금 계좌]\n' + (bank.bank || '') + ' ' + (bank.number || '') + ' (예금주 ' + (bank.holder || '') + ')\n' +
      '입금자명: ' + customer.depositor + '\n\n' +
      '[배송 정보]\n' +
      '받는 분: ' + customer.name + '\n' +
      '연락처: ' + customer.phone + '\n' +
      '주소: ' + (customer.postcode ? '(' + customer.postcode + ') ' : '') + customer.address + '\n' +
      '개인통관고유부호: ' + customer.customs + '\n' +
      (customer.email ? '이메일: ' + customer.email + '\n' : '') +
      (customer.memo ? '배송 메모: ' + customer.memo + '\n' : '');
  }

  function renderComplete(order, customer, cur, text, bank, orderCfg, cs, offline) {
    var root = document.getElementById('checkout-root');
    var smsHref = '';
    if (orderCfg.smsNumber) smsHref = 'sms:' + orderCfg.smsNumber.replace(/[^0-9+]/g, '') + '?body=' + encodeURIComponent(text);
    var lookupHref = 'orders.html?order=' + encodeURIComponent(order.order_id);
    root.innerHTML = tabsHtml('checkout') +
      '<nav class="crumbs" style="margin-top:18px"><a href="index.html">홈</a> &nbsp;/&nbsp; <span>주문 완료</span></nav>' +
      '<div class="panel" style="margin-top:18px">' +
      '  <div class="order-complete">' +
      '    <p class="section-eyebrow">ORDER COMPLETE</p>' +
      '    <h2>' + (offline ? '주문서가 준비되었습니다' : '주문이 접수되었습니다') + '</h2>' +
      (offline
        ? '    <p class="ship-notice" style="text-align:left">지금 서버 연결이 원활하지 않아 주문이 자동 저장되지 않았습니다. 아래 <b>주문서 복사하기</b>로 주문서를 복사해 카카오톡/문자로 보내주세요.</p>'
        : '    <p>주문번호를 꼭 저장해 두세요. 아래 계좌로 <b>입금자명 ' + esc(customer.depositor) + '</b> 이름으로 입금하시면 확인 후 해외 현지 발주를 진행합니다.<br>해외 직배송(구매대행) 상품으로 <b>평균 영업일 기준 5~10일</b> 소요됩니다. (현지 물류·세관 통관 사정에 따라 변동 가능)</p>') +
      '    <span class="order-code">주문번호 ' + esc(order.order_id) + '</span>' +
      '    <div class="copy-area"><textarea id="order-text" readonly>' + esc(text) + '</textarea></div>' +
      '    <div class="order-actions">' +
      (offline ? '' : '      <a class="btn" href="' + lookupHref + '">주문 조회하기</a>') +
      '      <button class="btn ' + (offline ? '' : 'btn-outline') + '" type="button" id="copy-order-btn">주문서 복사하기</button>' +
      (smsHref ? '<a class="btn btn-outline" href="' + smsHref + '">문자로 보내기</a>' : '') +
      (cs.kakaoUrl ? '<a class="btn btn-outline" href="' + cs.kakaoUrl + '" target="_blank" rel="noopener">' + esc(cs.kakaoLabel || '카카오톡 상담') + '</a>' : '') +
      '      <a class="btn btn-outline" href="index.html#collection">쇼핑 계속하기</a>' +
      '    </div>' +
      '  </div>' +
      '  <div style="border-top:1px solid var(--line);padding-top:24px;margin-top:12px" class="bank-box">' +
      '    <p class="bank-name">입금 계좌</p>' +
      '    <p class="bank-num">' + esc(bank.bank || '') + ' ' + esc(bank.number || '') + '</p>' +
      '    <p class="bank-holder">예금주 ' + esc(bank.holder || '') + ' · 입금자명 ' + esc(customer.depositor) + ' · 입금 금액 ' + NS.won(order.total_amount != null ? order.total_amount : cur.total) + '</p>' +
      '    <p class="bank-note">' + esc(bank.note || '') + '</p>' +
      '  </div>' +
      '</div>';
    var btn = document.getElementById('copy-order-btn');
    btn.addEventListener('click', function () {
      var ta = document.getElementById('order-text');
      ta.select();
      var done = function () { NS.toast('주문서가 복사되었습니다.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { document.execCommand('copy'); done(); });
      } else { document.execCommand('copy'); done(); }
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
