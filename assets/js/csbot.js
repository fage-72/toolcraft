/* 무료 실시간 CS 챗봇 (규칙·키워드 응답 + 주문 조회 API + 상품 스펙 안내) — 두 쇼핑몰 공통
   추가 API 비용 0원. site-config.json · products.json 값을 실시간으로 읽어 답변합니다. */
(function () {
  'use strict';
  var NS = window.Muse || window.Toolcraft;
  var API = window.OrdersAPI;
  var UNIPASS = 'https://unipass.customs.go.kr/csp/persIndex.do';
  var STOP_WORDS = /^(가격|얼마|얼마야|얼마예요|얼마인가요|사이즈|스펙|스펙좀|사용법|사용|방법|어때|어때요|좋아|추천|색상|컬러|옵션|재질|소재|배송|있어|있어요|뭐야|뭐예요|알려줘|보여줘|정보|상품|제품|좀|해줘|주세요|어떤|그거|이거|그|이)$/;
  var INFO_LABELS = { material: '소재', thickness: '두께감', fit: '핏 / 실루엣', season: '계절감', details: '디테일' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function cfg() { return ((NS.getData && NS.getData().config) || {}); }
  function products() { var d = NS.getData && NS.getData().products; return (d && d.products) || []; }
  function digits(v) { return String(v || '').replace(/[^0-9]/g, ''); }

  var state = { open: false, step: 'idle', orderId: '', seeded: false };

  /* ── CS 답변 ─────────────────────────────────────── */
  function ansShipping() {
    return '<b>🚚 배송 기간</b><br>해외 직배송(구매대행) 상품으로 <b>입금 확인 후 현지 발주</b>가 진행되며 <b>평균 영업일 기준 5~10일</b> 소요됩니다. 현지 물류·세관 통관 사정에 따라 일부 변동될 수 있어요.<br>진행 상태는 <a href="orders.html">주문 조회</a>에서 확인하실 수 있습니다.';
  }
  function ansCustoms() {
    return '<b>🛂 개인통관고유부호</b><br>세관 통관을 위해 <b>P로 시작하는 13자리(P + 숫자 12자리)</b>가 필수예요.<br>관세청 유니패스에서 본인 인증 후 무료로 발급받을 수 있습니다: <a href="' + UNIPASS + '" target="_blank" rel="noopener">유니패스 발급 바로가기</a><br>1회 미화 150달러 이하 자가사용 목적은 관·부가세가 면제됩니다.';
  }
  function ansBank() {
    var c = cfg();
    var bank = c.bankAccount || {};
    var ship = c.shipping || {};
    var shipText = !Number(ship.fee || 0)
      ? '전 상품 무료배송 (배송비 0원)'
      : (ship.freeThreshold ? (won(ship.freeThreshold) + ' 이상 무료배송 · 그 아래 ' + won(ship.fee)) : '무료배송');
    return '<b>🏦 입금 계좌 · 배송비</b><br>입금 계좌: <b>' + esc(bank.bank || '') + ' ' + esc(bank.number || '') + '</b> (예금주 ' + esc(bank.holder || '') + ')<br>배송비: ' + shipText + '<br>' + esc(bank.note || '') + '<br>※ 입금자명은 주문자명과 동일하게 입금해 주세요.';
  }
  function ansReturn() {
    return '<b>↩️ 교환 · 반품 · 파손 안내</b><br>· 통관 진행 전에는 <b>취소 가능</b>합니다.<br>· 통관·발송 후 단순 변심 반품은 <b>해외 왕복 배송비 및 관부과세</b>가 발생할 수 있어요.<br>· <b>오배송·파손·불량은 사진 확인 후 무료 교환/환불</b>해 드립니다.<br>자세한 내용: <a href="#" data-policy="refund" onclick="return false">해외직구 교환/환불 규정</a>';
  }
  function ansFaq() {
    return '<b>❓ 자주 묻는 질문</b><br>배송 기간 · 통관부호 발급 · 입금 확인 시간 · 불량/교환 · 묶음 배송 · 주문 조회를 확인할 수 있어요.<br><a href="#" data-policy="faq" onclick="return false">FAQ 열어보기</a> · <a href="#" data-policy="terms" onclick="return false">이용약관</a> · <a href="#" data-policy="privacy" onclick="return false">개인정보처리방침</a>';
  }
  function ansContact() {
    var c = cfg();
    var cs = c.contact || {};
    var biz = c.business || {};
    var parts = [];
    if (cs.kakaoUrl) parts.push('<a href="' + cs.kakaoUrl + '" target="_blank" rel="noopener">' + esc(cs.kakaoLabel || '카카오톡 상담') + '</a>');
    if (cs.phone || biz.phone) parts.push('전화 ' + esc(cs.phone || biz.phone));
    if (cs.email || biz.email) parts.push('메일 ' + esc(cs.email || biz.email));
    if (cs.hours) parts.push(esc(cs.hours));
    return '<b>💬 고객센터</b><br>' + (parts.length ? parts.join(' · ') : '사이트 하단 고객센터 안내를 확인해 주세요.') + '<br>궁금한 점을 고객센터로 남겨 주시면 친절히 안내해 드릴게요.';
  }

  function answerFor(text) {
    var t = String(text || '').toLowerCase().replace(/\s+/g, '');
    if (/배송기간|며칠|얼마나걸|언제와|언제오|도착|배송은|배송일|직배송/.test(t)) return ansShipping();
    if (/통관|부호|유니패스|unipass|customs|p로|개인통관/.test(t)) return ansCustoms();
    if (/계좌|입금|배송비|무료배송|송금|이체/.test(t)) return ansBank();
    if (/반품|교환|환불|파손|불량|취소|오배송/.test(t)) return ansReturn();
    if (/faq|자주묻|질문/.test(t)) return ansFaq();
    if (/상담|연락|전화|카톡|카카오|문의|고객센터/.test(t)) return ansContact();
    if (/송장|주문조회|주문확인|내주문|조회|배송조회/.test(t)) return '__LOOKUP__';
    if (/배송/.test(t)) return ansShipping();
    return null;
  }

  /* ── 상품 검색·스펙 ─────────────────────────────── */
  function currentProduct() {
    if (!/product\.html$/.test(location.pathname)) return null;
    var id = new URLSearchParams(location.search).get('id');
    if (!id) return null;
    var list = products();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function infoText(p) {
    if (Array.isArray(p.info)) {
      return p.info.map(function (r) { return (r.label || '') + ' ' + (r.value || ''); }).join(' ');
    }
    if (p.info && typeof p.info === 'object') {
      return Object.keys(p.info).map(function (k) { return (INFO_LABELS[k] || k) + ' ' + p.info[k]; }).join(' ');
    }
    return '';
  }

  function matchProducts(q) {
    var raw = String(q || '').toLowerCase();
    var norm = raw.replace(/\s+/g, '');
    var tokens = raw.split(/\s+/).map(function (t) { return t.replace(/[?!.,~]/g, ''); })
      .filter(function (t) { return t.length >= 2 && !STOP_WORDS.test(t); });
    var out = [];
    products().forEach(function (p) {
      var nameRaw = String(p.name || '').toLowerCase();
      var name = nameRaw.replace(/\s+/g, '');
      var hay = [p.name, p.subtitle, p.category, (p.options || []).join(' '), (p.colors || []).join(' '),
        (p.sizes || []).join(' '), (p.highlights || []).join(' '), p.summary || '', infoText(p)]
        .join(' ').toLowerCase().replace(/\s+/g, '');
      var score = 0;
      if (norm.length >= 2 && name.indexOf(norm) >= 0) score += 12;
      nameRaw.split(/\s+/).forEach(function (w) {
        w = w.replace(/[?!.,~()]/g, '');
        if (w.length >= 2 && norm.indexOf(w) >= 0) score += 5;
      });
      tokens.forEach(function (t) {
        var tt = t.replace(/\s+/g, '');
        if (name.indexOf(tt) >= 0) score += 6;
        else if (hay.indexOf(tt) >= 0) score += 2;
      });
      if (score > 0) out.push({ p: p, score: score });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }

  function productLink(p, label) {
    return '<a href="product.html?id=' + encodeURIComponent(p.id) + '">' + (label || '상품 페이지 보기') + ' →</a>';
  }

  function specLines(p) {
    var rows = [];
    if (Array.isArray(p.info)) {
      p.info.slice(0, 8).forEach(function (r) { if (r && r.label) rows.push('· ' + esc(r.label) + ': ' + esc(r.value)); });
    } else if (p.info && typeof p.info === 'object') {
      Object.keys(p.info).slice(0, 6).forEach(function (k) { rows.push('· ' + esc(INFO_LABELS[k] || k) + ': ' + esc(p.info[k])); });
    }
    return rows;
  }

  function optionLines(p) {
    var rows = [];
    if (p.colors && p.colors.length) rows.push('색상: ' + esc(p.colors.slice(0, 10).join(', ')) + (p.colors.length > 10 ? ' 외 ' + (p.colors.length - 10) + '개' : ''));
    if (p.sizes && p.sizes.length) rows.push('사이즈: ' + esc(p.sizes.join(' / ')));
    if (p.options && p.options.length) {
      rows.push(esc(p.optionLabel || '옵션') + ': ' + esc(p.options.slice(0, 6).join(', ')) + (p.options.length > 6 ? ' 외 ' + (p.options.length - 6) + '개' : ''));
    }
    return rows;
  }

  function productDetailHtml(p) {
    var opts = optionLines(p);
    var specs = specLines(p);
    var hl = (p.highlights || []).slice(0, 5).map(function (h) { return '· ' + esc(h); });
    var usage = (p.usage || []).slice(0, 8);
    var html = '<b>🔎 ' + esc(p.name) + '</b>' +
      (p.subtitle ? '<br><small>' + esc(p.subtitle) + '</small>' : '') +
      '<br>가격: <b>' + won(p.price) + '</b>' + (p.originalPrice && p.originalPrice > p.price ? ' <small>(정가 ' + won(p.originalPrice) + ')</small>' : '') +
      (p.rating ? '<br>★ ' + p.rating + ' · 리뷰 ' + Number(p.reviewCount || 0).toLocaleString('ko-KR') + '건' : '');
    if (opts.length) html += '<br><b>옵션</b><br>' + opts.join('<br>');
    if (specs.length) html += '<br><b>핵심 스펙</b><br>' + specs.join('<br>');
    if (hl.length) html += '<br><b>하이라이트</b><br>' + hl.join('<br>');
    if (usage.length) html += '<br><b>사용법</b><br>' + usage.map(function (u, i) { return (i + 1) + ') ' + esc(u); }).join('<br>');
    if (p.sizeAdvice) html += '<br><small>사이즈 안내: ' + esc(p.sizeAdvice) + '</small>';
    html += '<br><br>' + productLink(p);
    return html;
  }

  function productAnswer(query) {
    var list = matchProducts(query);
    if (!list.length) return null;
    var top = list[0];
    var second = list[1];
    // 확실히 한 상품이면 상세 스펙, 여러 상품이 비슷하면 목록
    if (list.length === 1 || top.score >= 10 || top.score >= (second ? second.score * 1.6 : 99)) {
      var html = productDetailHtml(top.p);
      var others = list.slice(1, 4);
      if (others.length) {
        html += '<br><small>비슷한 상품: ' + others.map(function (o) {
          return '<a href="product.html?id=' + encodeURIComponent(o.p.id) + '">' + esc(o.p.name) + '</a>';
        }).join(' · ') + '</small>';
      }
      return { html: html, single: true };
    }
    // 여러 상품 나열
    var lines = list.slice(0, 5).map(function (o) {
      return '<a href="product.html?id=' + encodeURIComponent(o.p.id) + '">' + esc(o.p.name) + '</a> · <b>' + won(o.p.price) + '</b>';
    });
    return {
      html: '<b>🔎 찾으시는 상품이 여러 개예요.</b><br>' + lines.join('<br>') +
        '<br><small>상품명을 조금 더 정확히 입력하시면 가격·옵션·스펙·사용법을 자세히 안내해 드려요.</small>',
      single: false
    };
  }

  /* ── UI ─────────────────────────────────────────── */
  function ensureWidget() {
    if (document.getElementById('csbot')) return;
    var c = cfg();
    var brand = (c.brand || {}).name || '';
    var cur = currentProduct();
    var chips =
      (cur ? '    <button type="button" class="csbot-chip-cur" data-q="__CURRENT__">🔍 현재 상품 스펙·사용법</button>' : '') +
      '    <button type="button" data-q="배송 기간">🚚 배송 기간</button>' +
      '    <button type="button" data-q="통관부호 발급">🛂 통관부호 발급</button>' +
      '    <button type="button" data-q="입금 계좌 · 배송비">🏦 입금계좌·배송비</button>' +
      '    <button type="button" data-q="교환 · 반품 · 파손">↩️ 교환·반품</button>' +
      '    <button type="button" data-q="내 주문 / 송장 조회">📦 주문·송장 조회</button>' +
      '    <button type="button" data-q="자주 묻는 질문">❓ FAQ</button>';

    var wrap = document.createElement('div');
    wrap.id = 'csbot';
    wrap.innerHTML =
      '<button type="button" class="csbot-fab" id="csbot-fab" aria-label="CS 상담 열기">💬 <span>CS 상담</span></button>' +
      '<section class="csbot-panel" id="csbot-panel" aria-label="CS 챗봇" hidden>' +
      '  <header class="csbot-head">' +
      '    <div><b>CS 도우미</b><small>' + esc(brand) + ' · 평일 10:00–17:00</small></div>' +
      '    <button type="button" class="csbot-close" id="csbot-close" aria-label="닫기">×</button>' +
      '  </header>' +
      '  <div class="csbot-body" id="csbot-body"></div>' +
      '  <div class="csbot-chips" id="csbot-chips">' + chips + '</div>' +
      '  <form class="csbot-form" id="csbot-form" autocomplete="off">' +
      '    <input id="csbot-input" type="text" placeholder="질문 또는 상품명을 입력해 주세요" aria-label="질문 입력">' +
      '    <button type="submit" aria-label="전송">전송</button>' +
      '  </form>' +
      '</section>';
    document.body.appendChild(wrap);

    document.getElementById('csbot-fab').addEventListener('click', function () { toggle(true); });
    document.getElementById('csbot-close').addEventListener('click', function () { toggle(false); });
    document.getElementById('csbot-chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-q]');
      if (b) handleUser(b.dataset.q);
    });
    document.getElementById('csbot-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = document.getElementById('csbot-input');
      var v = inp.value.trim();
      if (!v) return;
      inp.value = '';
      handleUser(v);
    });
    addBot('안녕하세요! ' + esc(brand) + ' CS 도우미입니다. 😊<br>배송·통관부호·입금계좌·교환/반품·주문조회는 물론, <b>상품명을 입력</b>하시면 가격·옵션·스펙·사용법도 알려드려요.' +
      (cur ? '<br>👉 <b>' + esc(cur.name) + '</b> 스펙·사용법은 위 <b>🔍 현재 상품 스펙·사용법</b> 버튼을 눌러 주세요.' : ''));
  }

  function toggle(force) {
    var panel = document.getElementById('csbot-panel');
    var fab = document.getElementById('csbot-fab');
    if (!panel) return;
    state.open = typeof force === 'boolean' ? force : !state.open;
    panel.hidden = !state.open;
    fab.classList.toggle('open', state.open);
    if (state.open) document.getElementById('csbot-input').focus();
  }

  function addMsg(html, who) {
    var body = document.getElementById('csbot-body');
    var d = document.createElement('div');
    d.className = 'csbot-msg ' + who;
    d.innerHTML = html;
    body.appendChild(d);
    body.scrollTop = body.scrollHeight;
    d.querySelectorAll('[data-policy]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); toggle(false); if (window.ShopPolicy) window.ShopPolicy.open(a.dataset.policy); });
    });
  }
  function addBot(html) { addMsg(html, 'bot'); }
  function addUser(text) { addMsg(esc(text), 'user'); }

  function resetLookup() { state.step = 'idle'; state.orderId = ''; }

  function statusBadge(s) { return '<span class="csbot-status">' + esc(s) + '</span>'; }

  function handleUser(text) {
    ensureWidget();
    if (!state.open) toggle(true);

    if (text === '__CURRENT__') {
      var cur = currentProduct();
      if (!cur) { addBot('현재 보고 계신 상품 정보를 찾을 수 없어요. 상품명을 입력해 주세요.'); return; }
      var q0 = '현재 상품 스펙·사용법';
      addUser(cur.name + ' 스펙·사용법');
      addBot(productDetailHtml(cur));
      return;
    }

    addUser(text);

    // 주문번호(+연락처)가 한 번에 들어온 경우
    var om = String(text).toUpperCase().match(/(MA|TC)-\d{6}-[A-Z0-9]{4}/);
    if (om) {
      var phoneInText = digits(text.replace(om[0], ''));
      if (phoneInText.length >= 9) { doLookup(om[0], phoneInText); return; }
      state.step = 'phone'; state.orderId = om[0];
      addBot('주문번호 <b>' + esc(om[0]) + '</b> 확인했어요. 주문 시 입력하신 <b>연락처</b>를 입력해 주세요.');
      return;
    }
    if (state.step === 'order') {
      if (/^(취소|그만|뒤로|reset)$/i.test(text.trim())) { resetLookup(); addBot('주문 조회를 취소했어요. 다른 질문이 있으시면 말씀해 주세요.'); return; }
      state.step = 'idle';
      var a = answerFor(text);
      if (a && a !== '__LOOKUP__') { addBot(a); return; }
      var pa = productAnswer(text);
      if (pa) { addBot(pa.html); return; }
      addBot('주문번호 형식이 아니에요. 예: <b>' + API.PREFIX + '-261224-AB12</b> 처럼 입력해 주세요.<br>다시 시도하려면 아래 <b>📦 주문·송장 조회</b> 버튼을 눌러 주세요.');
      return;
    }
    if (state.step === 'phone') {
      if (/^(취소|그만|뒤로|reset)$/i.test(text.trim())) { resetLookup(); addBot('주문 조회를 취소했어요.'); return; }
      var ph = digits(text);
      if (ph.length < 9) { addBot('연락처가 너무 짧아요. 주문 시 입력하신 연락처(예: 010-1234-5678)를 다시 입력해 주세요.'); return; }
      doLookup(state.orderId, ph);
      return;
    }

    // 1) 일반 CS 의도
    var a2 = answerFor(text);
    if (a2 === '__LOOKUP__') {
      state.step = 'order';
      addBot('주문번호를 입력해 주세요.<br>예: <b>' + API.PREFIX + '-261224-AB12</b><br>주문 완료 화면이나 주문 안내에서 확인할 수 있어요.');
      return;
    }
    if (a2) { addBot(a2); return; }

    // 2) 상품 검색·스펙
    if (/^(사용법|스펙|옵션|가격)(이|은|좀|을)?$/.test(text.trim())) {
      addBot('어떤 상품이 궁금하세요? <b>상품명</b>을 함께 입력해 주세요.<br>예: “글루건 사용법”, “니트 사이즈”, “멀티미터 스펙”, “무스탕 가격”');
      return;
    }
    var pa2 = productAnswer(text);
    if (pa2) { addBot(pa2.html); return; }

    addBot('죄송해요, 질문을 정확히 이해하지 못했어요. 😅<br>아래 버튼으로 빠르게 확인하시거나, <b>상품명</b>을 입력해 상품 스펙을 확인해 보세요.<br><a href="#" data-policy="faq" onclick="return false">FAQ</a> · <a href="orders.html">주문 조회</a><br><br>' + ansContact());
  }

  function doLookup(orderId, phone) {
    resetLookup();
    addBot('주문 정보를 확인하고 있어요…');
    API.lookup(orderId, phone).then(function (res) {
      var body = document.getElementById('csbot-body');
      var last = body.querySelector('.csbot-msg.bot:last-child');
      if (last && last.textContent.indexOf('확인하고 있어요') >= 0) last.remove();
      if (!res.ok) {
        addBot('😥 ' + esc(res.error || '주문을 찾을 수 없어요.') + '<br>주문번호와 연락처를 다시 확인해 주세요.<br><a href="orders.html">주문 조회 페이지에서 다시 조회하기</a>');
        return;
      }
      var o = res.order;
      var items = (o.items || []).map(function (it) {
        return esc(it.name) + (it.option ? ' (' + esc(it.option) + ')' : '') + ' × ' + it.qty;
      }).join('<br>');
      var ship = '';
      if (o.tracking_no || o.carrier) {
        ship = '<br>🚚 <b>배송 정보</b>: ' + (o.carrier ? esc(o.carrier) + ' ' : '') + '<b>' + esc(o.tracking_no || '') + '</b>';
      } else if (o.status === '입금대기') {
        var bank = (cfg().bankAccount || {});
        ship = '<br>🏦 입금 계좌: <b>' + esc(bank.bank || '') + ' ' + esc(bank.number || '') + '</b> (' + esc(bank.holder || '') + ') · 입금 금액 <b>' + won(o.total_amount) + '</b>';
      } else if (o.status === '발주완료') {
        ship = '<br>📦 해외 현지 발주가 완료되었어요. 곧 송장번호가 등록됩니다.';
      }
      addBot('📦 <b>주문 ' + esc(o.order_id) + '</b><br>' +
        '상태: ' + statusBadge(o.status) + ' · ' + esc(String(o.created_at || '').slice(0, 16).replace('T', ' ')) + '<br>' +
        '상품:<br>' + items + '<br>' +
        '총 결제 금액: <b>' + won(o.total_amount) + '</b>' + ship +
        '<br><br><a href="orders.html?order=' + encodeURIComponent(o.order_id) + '">주문 조회 페이지에서 자세히 보기 →</a><br>' +
        '<small>다른 주문을 조회하려면 <b>📦 주문·송장 조회</b> 버튼을 눌러 주세요.</small>');
    });
  }

  function init() {
    if (!NS.loadData) return;
    NS.loadData().then(function () { ensureWidget(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
