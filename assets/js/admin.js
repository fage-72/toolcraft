/* 관리자 — 실시간 주문·발주·송장 관리 + 판매가·마진 편집
   두 쇼핑몰 공통 (MUSE ATELIER / TOOLCRAFT) */
(function () {
  'use strict';
  var NS = window.Muse || window.Toolcraft;
  var API = window.OrdersAPI;

  var KEY_STORE = 'shop_orders_admin_key';
  var STATUSES = ['입금대기', '입금확인', '발주완료', '배송중', '완료', '취소'];
  var QUICK = ['입금확인', '발주완료', '배송중', '완료', '취소'];
  var SITE_LABELS = { 'muse-atelier': '뮤즈 아틀리에(의류)', 'toolcraft': '툴크래프트(공구)' };
  var CARRIERS = ['CJ대한통운', '한진택배', '롯데택배', '우체국택배', '로젠택배', 'GS25편의점택배', 'CU편의점택배', '대한통운', '기타'];

  var state = {
    key: sessionStorage.getItem(KEY_STORE) || '',
    orders: [],
    stats: { total: 0, byStatus: {}, bySite: {}, coffeePending: 0, coffeeSent: 0 },
    filter: { site: '', status: '', q: '', coffee: '' },
    loading: false
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function fmtDate(iso) {
    var s = String(iso || '');
    return s.length >= 16 ? s.slice(0, 16).replace('T', ' ') : s;
  }
  function statusClass(s) {
    return { '입금대기': 'st-wait', '입금확인': 'st-paid', '발주완료': 'st-ordered', '배송중': 'st-ship', '완료': 'st-done', '취소': 'st-cancel' }[s] || 'st-wait';
  }
  function copyText(text, okMsg) {
    var done = function () { NS.toast(okMsg || '복사되었습니다.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  function download(filename, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ── 탭 ─────────────────────────────────────────── */
  function initTabs() {
    var buttons = document.querySelectorAll('#admin-tabs [data-tab]');
    function show(tab) {
      document.querySelectorAll('.admin-tab-panel').forEach(function (p) {
        p.classList.toggle('hidden', p.id !== 'tab-' + tab);
      });
      buttons.forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
      try { history.replaceState(null, '', '#' + tab); } catch (e) {}
      if (tab === 'board') loadBoardAdmin();
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
    var initial = (location.hash || '').replace('#', '');
    show(['price', 'board'].indexOf(initial) >= 0 ? initial : 'orders');
  }

  /* ── 주문 관리 ───────────────────────────────────── */
  function root() { return document.getElementById('order-admin-root'); }

  function renderLogin(msg) {
    root().innerHTML =
      '<div class="panel" style="max-width:440px;margin-top:20px">' +
      '  <h2 class="panel-title">관리자 로그인</h2>' +
      '  <p style="font-size:13px;color:var(--ink-soft);margin-bottom:14px">주문·발주·송장 관리와 가격 편집은 관리자 비밀번호가 필요합니다.</p>' +
      '  <form id="admin-login-form" autocomplete="off">' +
      '    <div class="field"><label for="admin-pw">관리자 비밀번호</label><input id="admin-pw" type="password" placeholder="비밀번호 입력" autocomplete="current-password"></div>' +
      (msg ? '    <p style="color:var(--sale);font-size:12.5px;margin-top:8px">' + esc(msg) + '</p>' : '') +
      '    <div style="margin-top:16px"><button class="btn" type="submit">로그인</button></div>' +
      '  </form>' +
      '</div>';
    var f = document.getElementById('admin-login-form');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = document.getElementById('admin-pw').value;
      if (!pw) return;
      API.adminLogin(pw).then(function (res) {
        if (res.ok) {
          state.key = pw;
          try { sessionStorage.setItem(KEY_STORE, pw); } catch (e) {}
          renderShell();
          loadOrders();
        } else {
          renderLogin(res.error || '비밀번호가 올바르지 않습니다.');
        }
      });
    });
    document.getElementById('admin-pw').focus();
  }

  function renderShell() {
    root().innerHTML =
      '<div class="ord-toolbar">' +
      '  <div class="ord-stats" id="ord-stats"></div>' +
      '  <div class="ord-tool-actions">' +
      '    <button class="btn btn-sm btn-soft" type="button" id="ord-refresh">새로고침</button>' +
      '    <button class="btn btn-sm btn-outline" type="button" id="ord-csv">세무·정산 CSV 다운로드</button>' +
      '    <button class="btn btn-sm btn-soft" type="button" id="ord-logout">로그아웃</button>' +
      '  </div>' +
      '</div>' +
      '<div class="ord-filters">' +
      '  <div class="field"><label for="f-site">사이트</label><select id="f-site">' +
      '    <option value="">전체 사이트</option><option value="muse-atelier">뮤즈 아틀리에(의류)</option><option value="toolcraft">툴크래프트(공구)</option></select></div>' +
      '  <div class="field"><label for="f-status">상태</label><select id="f-status"><option value="">전체 상태</option>' +
      STATUSES.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('') + '</select></div>' +
      '  <div class="field" style="flex:1;min-width:180px"><label for="f-q">검색</label><input id="f-q" type="text" placeholder="주문번호 · 고객명 · 연락처 · 송장번호"></div>' +
      '  <label class="ord-check" for="f-coffee"><input type="checkbox" id="f-coffee"><span>☕ 커피쿠폰 발송 대기만 보기</span></label>' +
      '  <button class="btn btn-sm" type="button" id="ord-search">검색</button>' +
      '</div>' +
      '<div id="ord-list"></div>';

    document.getElementById('f-site').value = state.filter.site;
    document.getElementById('f-status').value = state.filter.status;
    document.getElementById('f-q').value = state.filter.q;
    document.getElementById('f-coffee').checked = state.filter.coffee === 'pending';

    document.getElementById('ord-refresh').addEventListener('click', loadOrders);
    document.getElementById('ord-logout').addEventListener('click', function () {
      state.key = ''; try { sessionStorage.removeItem(KEY_STORE); } catch (e) {}
      renderLogin();
    });
    document.getElementById('ord-csv').addEventListener('click', downloadCsv);
    document.getElementById('ord-search').addEventListener('click', applyFilters);
    document.getElementById('f-site').addEventListener('change', applyFilters);
    document.getElementById('f-status').addEventListener('change', applyFilters);
    document.getElementById('f-coffee').addEventListener('change', applyFilters);
    document.getElementById('f-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') applyFilters(); });

    var list = document.getElementById('ord-list');
    list.addEventListener('click', onListClick);
  }

  function applyFilters() {
    state.filter.site = document.getElementById('f-site').value;
    state.filter.status = document.getElementById('f-status').value;
    state.filter.q = document.getElementById('f-q').value.trim();
    state.filter.coffee = document.getElementById('f-coffee').checked ? 'pending' : '';
    loadOrders();
  }

  function loadOrders() {
    if (!state.key) return renderLogin();
    if (state.loading) return;
    state.loading = true;
    var list = document.getElementById('ord-list');
    if (list) list.innerHTML = '<p class="ord-empty">주문을 불러오는 중…</p>';
    API.adminOrders(state.key, state.filter).then(function (res) {
      state.loading = false;
      if (res._status === 401) {
        state.key = ''; try { sessionStorage.removeItem(KEY_STORE); } catch (e) {}
        return renderLogin('세션이 만료되었습니다. 다시 로그인해 주세요.');
      }
      if (!res.ok) {
        if (list) list.innerHTML = '<p class="ord-empty">' + esc(res.error || '주문을 불러오지 못했습니다.') + '</p>';
        return;
      }
      state.orders = res.orders || [];
      state.stats = res.stats || { total: 0, byStatus: {}, bySite: {} };
      renderStats();
      renderList();
    });
  }

  function renderStats() {
    var s = state.stats || {};
    var el = document.getElementById('ord-stats');
    if (!el) return;
    var chips = '<span class="ord-stat-chip"><b>' + (s.total || 0) + '</b> 건</span>';
    STATUSES.forEach(function (st) {
      var n = (s.byStatus || {})[st] || 0;
      if (!n && st !== '입금대기' && st !== '입금확인') return;
      chips += '<span class="ord-stat-chip ' + statusClass(st) + '">' + st + ' <b>' + n + '</b></span>';
    });
    if (s.bySite && s.bySite['muse-atelier']) chips += '<span class="ord-stat-chip">뮤즈 <b>' + s.bySite['muse-atelier'] + '</b></span>';
    if (s.bySite && s.bySite['toolcraft']) chips += '<span class="ord-stat-chip">툴크래프트 <b>' + s.bySite['toolcraft'] + '</b></span>';
    if (s.coffeePending) chips += '<span class="ord-stat-chip coffee-chip">☕ 커피쿠폰 발송 대기 <b>' + s.coffeePending + '</b></span>';
    if (s.coffeeSent) chips += '<span class="ord-stat-chip coffee-sent-chip">☕ 발송 완료 <b>' + s.coffeeSent + '</b></span>';
    el.innerHTML = chips;
  }

  function addrCopyText(o) {
    return '받는사람: ' + o.customer_name + '\n' +
      '연락처: ' + o.customer_phone + '\n' +
      '주소: ' + (o.postcode ? '[' + o.postcode + '] ' : '') + o.address + '\n' +
      '개인통관고유부호: ' + o.customs_id;
  }

  function temuHref(it) {
    if (it.temuUrl) return it.temuUrl;
    return 'https://www.temu.com/kr/search_result.html?search_key=' + encodeURIComponent(it.name || '');
  }

  function orderLinkLabel(it) {
    var u = it.temuUrl || '';
    if (/aliexpress\./i.test(u)) return '알리 발주 열기';
    return '테무 발주 열기';
  }

  function renderList() {
    var host = document.getElementById('ord-list');
    if (!host) return;
    if (!state.orders.length) {
      host.innerHTML = '<p class="ord-empty">조건에 맞는 주문이 없습니다.</p>';
      return;
    }
    host.innerHTML = state.orders.map(function (o) {
      var items = (o.items || []).map(function (it) {
        return '<div class="ord-item">' +
          '<div class="ord-item-main"><b>' + esc(it.name) + '</b>' +
          (it.option ? ' <span class="ord-item-opt">' + esc(it.option) + '</span>' : '') +
          ' <span class="ord-item-qty">× ' + it.qty + '</span>' +
          '<div class="ord-item-nums">판매 ' + won(it.price) + ' · 매입 ' + won(it.costPrice) + ' · 수량 ' + it.qty + ' → <b>' + won((it.price || 0) * it.qty) + '</b></div>' +
          '</div>' +
          '<div class="ord-item-actions">' +
          '<a class="btn btn-sm" href="' + esc(temuHref(it)) + '" target="_blank" rel="noopener">' + orderLinkLabel(it) + '</a>' +
          '<button class="btn btn-sm btn-soft" type="button" data-act="copy-name" data-id="' + esc(o.order_id) + '" data-i="' + (o.items || []).indexOf(it) + '">상품명 복사</button>' +
          '</div></div>';
      }).join('');

      var quick = QUICK.map(function (s) {
        return '<button type="button" class="ord-status-btn ' + statusClass(s) + (o.status === s ? ' active' : '') + '" data-act="status" data-id="' + esc(o.order_id) + '" data-status="' + s + '">' + s + '</button>';
      }).join('');

      return '<article class="ord-card" data-order="' + esc(o.order_id) + '">' +
        '<div class="ord-card-head">' +
        '  <div><span class="ord-site-badge site-' + esc(o.site) + '">' + esc(SITE_LABELS[o.site] || o.site) + '</span>' +
        '  <b class="ord-id">' + esc(o.order_id) + '</b>' +
        '  <span class="ord-date">' + esc(fmtDate(o.created_at)) + '</span>' +
        (o.coffee_coupon_eligible ? '  <span class="coffee-eligible-badge">☕ 커피쿠폰 대상</span>' : '') +
        (o.purchase_confirmed ? '  <span class="confirmed-badge">✓ 구매확정</span>' : '') +
        '</div>' +
        '  <span class="status-badge ' + statusClass(o.status) + '">' + esc(o.status) + '</span>' +
        '</div>' +
        '<div class="ord-card-body">' +
        '  <div class="ord-cust">' +
        '    <div class="ord-cust-row"><span>주문자</span><b>' + esc(o.customer_name) + '</b> <span class="ord-phone">' + esc(o.customer_phone) + '</span></div>' +
        '    <div class="ord-cust-row"><span>주소</span><b>' + (o.postcode ? '[' + esc(o.postcode) + '] ' : '') + esc(o.address) + '</b></div>' +
        '    <div class="ord-cust-row"><span>통관부호</span><b class="mono">' + esc(o.customs_id) + '</b></div>' +
        '    <div class="ord-cust-row"><span>입금자</span><b>' + esc(o.depositor_name || '-') + '</b>' + (o.memo ? ' <span class="ord-memo">메모: ' + esc(o.memo) + '</span>' : '') + '</div>' +
        '    <div class="ord-cust-actions">' +
        '      <button class="btn btn-sm" type="button" data-act="copy-addr" data-id="' + esc(o.order_id) + '">배송지·통관부호 복사</button>' +
        '      <button class="btn btn-sm btn-soft" type="button" data-act="copy-phone" data-id="' + esc(o.order_id) + '">연락처 복사</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="ord-items">' + items + '</div>' +
        '</div>' +
        '<div class="ord-total-row">상품 ' + won(o.subtotal) + ' + 배송비 ' + won(o.shipping_fee) +
        (o.discount_amount ? ' − 쿠폰 ' + won(o.discount_amount) + ' (' + esc(o.coupon_code || '') + ')' : '') +
        ' = <b>' + won(o.total_amount) + '</b>' +
        ' <span class="ord-margin">테무매입 ' + won(o.total_cost) + ' · 대행수수료(마진) <b>' + won(o.margin_amount) + '</b></span></div>' +
        '<div class="ord-status-row"><span class="ord-lbl">상태 변경</span>' + quick + '</div>' +
        '<div class="ord-coffee-row">' +
        '  <span class="ord-lbl">구매확정</span>' +
        '  <button class="btn btn-sm ' + (o.purchase_confirmed ? 'btn-soft' : '') + '" type="button" data-act="toggle-confirm" data-id="' + esc(o.order_id) + '">' +
        (o.purchase_confirmed ? '✓ 구매확정 완료' + (o.purchase_confirmed_at ? ' (' + esc(fmtDate(o.purchase_confirmed_at)) + ')' : '') + ' · 취소' : '구매확정 처리') + '</button>' +
        (o.coffee_coupon_eligible
          ? '  <span class="ord-lbl" style="margin-left:10px">커피쿠폰 발송</span>' +
            '  <span class="coffee-status-chip ' + (o.coffee_coupon_status === '발송 완료' ? 'sent' : 'pending') + '">☕ ' + esc(o.coffee_coupon_status || '발송 대기') + '</span>' +
            '  <button class="btn btn-sm ' + (o.coffee_coupon_status === '발송 완료' ? 'btn-soft' : 'btn-coffee') + '" type="button" data-act="toggle-coffee" data-id="' + esc(o.order_id) + '">' +
            (o.coffee_coupon_status === '발송 완료' ? '발송 대기로 되돌리기' : '발송 완료 처리') + '</button>'
          : '') +
        '</div>' +
        '<div class="ord-fields">' +
        '  <div class="field"><label>테무 주문번호</label><input type="text" data-f="temu_order_no" value="' + esc(o.temu_order_no) + '" placeholder="테무 주문번호"></div>' +
        '  <div class="field"><label>택배사</label><input type="text" data-f="carrier" list="carrier-list" value="' + esc(o.carrier) + '" placeholder="예: CJ대한통운"></div>' +
        '  <div class="field"><label>송장번호</label><input type="text" data-f="tracking_no" value="' + esc(o.tracking_no) + '" placeholder="운송장 번호"></div>' +
        '  <div class="field ord-field-wide"><label>관리자 메모</label><input type="text" data-f="admin_note" value="' + esc(o.admin_note) + '" placeholder="내부 메모"></div>' +
        '</div>' +
        '<div class="ord-card-actions">' +
        '  <button class="btn btn-sm" type="button" data-act="save" data-id="' + esc(o.order_id) + '">저장</button>' +
        '  <button class="btn btn-sm btn-soft" type="button" data-act="delete" data-id="' + esc(o.order_id) + '">주문 삭제</button>' +
        '  <span class="ord-updated">최근 수정 ' + esc(fmtDate(o.updated_at)) + '</span>' +
        '</div>' +
        '</article>';
    }).join('') + '<datalist id="carrier-list">' + CARRIERS.map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist>';
  }

  function findOrder(id) {
    for (var i = 0; i < state.orders.length; i++) if (state.orders[i].order_id === id) return state.orders[i];
    return null;
  }

  function onListClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.dataset.act;
    var id = btn.dataset.id;
    var o = findOrder(id);
    if (!o && act !== 'status') return;

    if (act === 'copy-addr') return copyText(addrCopyText(o), '배송지·통관부호가 복사되었습니다.');
    if (act === 'copy-phone') return copyText(o.customer_phone, '연락처가 복사되었습니다.');
    if (act === 'copy-name') {
      var it = (o.items || [])[Number(btn.dataset.i)];
      return it ? copyText(it.name, '상품명이 복사되었습니다.') : null;
    }
    if (act === 'status') {
      API.adminUpdate(state.key, id, { status: btn.dataset.status }).then(afterUpdate(id));
      return;
    }
    if (act === 'toggle-confirm') {
      var wantConfirm = !o.purchase_confirmed;
      API.adminPatch(state.key, id, { purchase_confirmed: wantConfirm }).then(afterUpdate(id, wantConfirm ? '구매확정 처리되었습니다.' : '구매확정을 취소했습니다.'));
      return;
    }
    if (act === 'toggle-coffee') {
      var nextCoffee = o.coffee_coupon_status === '발송 완료' ? '발송 대기' : '발송 완료';
      API.adminPatch(state.key, id, { coffee_coupon_status: nextCoffee }).then(afterUpdate(id, '커피쿠폰 상태: ' + nextCoffee));
      return;
    }
    if (act === 'save') {
      var card = btn.closest('.ord-card');
      var payload = {};
      card.querySelectorAll('[data-f]').forEach(function (inp) { payload[inp.dataset.f] = inp.value.trim(); });
      btn.disabled = true;
      API.adminUpdate(state.key, id, payload).then(function (res) {
        btn.disabled = false;
        afterUpdate(id)(res);
      });
      return;
    }
    if (act === 'delete') {
      if (!confirm(id + ' 주문을 DB에서 삭제할까요? 되돌릴 수 없습니다.')) return;
      API.adminDelete(state.key, id).then(function (res) {
        if (res.ok) {
          NS.toast('주문이 삭제되었습니다.');
          loadOrders();
        } else {
          NS.toast(res.error || '삭제에 실패했습니다.');
        }
      });
    }
  }

  function afterUpdate(id, okMsg) {
    return function (res) {
      if (res._status === 401) return renderLogin('세션이 만료되었습니다. 다시 로그인해 주세요.');
      if (!res.ok) { NS.toast(res.error || '저장에 실패했습니다.'); return; }
      for (var i = 0; i < state.orders.length; i++) {
        if (state.orders[i].order_id === id) { state.orders[i] = res.order; break; }
      }
      // 필터 때문에 목록에서 빠질 수 있으므로 필터 없을 때만 자리 갱신, 아니면 재조회
      if ((state.filter.status && state.filter.status !== res.order.status) || state.filter.coffee === 'pending') {
        loadOrders();
      } else {
        state.stats = recomputeStats();
        renderStats();
        renderList();
      }
      NS.toast(okMsg || ('저장되었습니다. (' + res.order.status + ')'));
    };
  }

  function recomputeStats() {
    var stats = { total: 0, byStatus: {}, bySite: {}, coffeePending: 0, coffeeSent: 0 };
    state.orders.forEach(function (o) {
      stats.total++;
      stats.byStatus[o.status] = (stats.byStatus[o.status] || 0) + 1;
      stats.bySite[o.site] = (stats.bySite[o.site] || 0) + 1;
      if (o.coffee_coupon_eligible) {
        if (o.coffee_coupon_status === '발송 대기') stats.coffeePending++;
        else if (o.coffee_coupon_status === '발송 완료') stats.coffeeSent++;
      }
    });
    return stats;
  }

  function downloadCsv() {
    if (!state.key) return;
    var url = API.adminCsvUrl(state.filter);
    fetch(url, { headers: { 'X-Admin-Key': state.key } }).then(function (r) {
      if (!r.ok) throw new Error('csv ' + r.status);
      return r.blob();
    }).then(function (blob) {
      var d = new Date();
      function p(n) { return String(n).padStart(2, '0'); }
      var name = '주문_세무정산_' + (state.filter.site || '전체') + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '.csv';
      download(name, blob);
      NS.toast('CSV를 내려받았습니다.');
    }).catch(function () {
      NS.toast('CSV 다운로드에 실패했습니다. 다시 로그인해 주세요.');
    });
  }

  /* ── 게시판 관리 (기술자 찾기 · 도와주세요) ─────────── */
  var boardState = { posts: [], loading: false };

  function bRoot() { return document.getElementById('board-admin-root'); }

  function loadBoardAdmin() {
    var rootEl = bRoot();
    if (!rootEl) return;
    if (!rootEl._boardBound) {
      rootEl._boardBound = true;
      rootEl.addEventListener('click', onBoardAdminClick);
    }
    if (!state.key) {
      rootEl.innerHTML =
        '<div class="panel" style="max-width:520px;margin-top:20px">' +
        '  <h2 class="panel-title">관리자 로그인 필요</h2>' +
        '  <p style="font-size:13px;color:var(--ink-soft);margin-bottom:14px">게시판 관리는 관리자 비밀번호로 로그인한 뒤 사용할 수 있습니다.</p>' +
        '  <button class="btn btn-sm" type="button" id="bd-admin-goto-login">주문 관리 탭에서 로그인하기</button>' +
        '</div>';
      var go = document.getElementById('bd-admin-goto-login');
      if (go) go.addEventListener('click', function () {
        var b = document.querySelector('#admin-tabs [data-tab="orders"]');
        if (b) b.click();
      });
      return;
    }
    if (boardState.loading) return;
    boardState.loading = true;
    rootEl.innerHTML = '<p class="ord-empty">게시글을 불러오는 중…</p>';
    API.boardList({ limit: 50 }).then(function (res) {
      boardState.loading = false;
      if (!res.ok) {
        rootEl.innerHTML = '<p class="ord-empty">' + esc(res.error || '게시글을 불러오지 못했습니다.') + '</p>';
        return;
      }
      boardState.posts = res.posts || [];
      renderBoardAdmin();
    });
  }

  function renderBoardAdmin() {
    var rootEl = bRoot();
    if (!rootEl) return;
    var rows = boardState.posts;
    var stat = { total: rows.length, open: 0, done: 0, comments: 0 };
    rows.forEach(function (p) {
      if (p.status === '해결완료') stat.done++; else stat.open++;
      stat.comments += (p.comment_count || 0);
    });

    var table = rows.length ? (
      '<div style="overflow-x:auto;margin-top:16px"><table class="admin-table">' +
      '<thead><tr><th style="width:52px">ID</th><th style="width:110px">구분</th><th style="min-width:250px">제목</th><th style="width:96px">작성자</th>' +
      '<th style="width:88px">상태</th><th style="width:56px">댓글</th><th style="width:110px">작성일</th><th style="width:230px">관리</th></tr></thead><tbody>' +
      rows.map(function (p) {
        var done = p.status === '해결완료';
        return '<tr data-bid="' + p.id + '">' +
          '<td>' + p.id + '</td>' +
          '<td>' + esc(p.category) + (p.is_notice ? ' · <b>공지</b>' : '') + '</td>' +
          '<td><a href="board.html?id=' + p.id + '" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:underline;text-underline-offset:2px">' + esc(p.title) + '</a>' +
          '  <div style="font-size:11px;color:var(--muted);margin-top:2px">' + esc(p.field || '') + (p.region ? ' · ' + esc(p.region) : '') + '</div></td>' +
          '<td>' + esc(p.author) + '</td>' +
          '<td><span class="status-badge ' + (done ? 'st-done' : 'st-wait') + '">' + esc(p.status) + '</span></td>' +
          '<td>' + (p.comment_count || 0) + '</td>' +
          '<td>' + esc(fmtDate(p.created_at)) + '</td>' +
          '<td><div style="display:flex;gap:4px;flex-wrap:wrap">' +
            '<button class="btn btn-sm btn-soft" type="button" data-bact="toggle" data-id="' + p.id + '">' + (done ? '모집중으로' : '완료 처리') + '</button>' +
            '<button class="btn btn-sm btn-soft" type="button" data-bact="comments" data-id="' + p.id + '">댓글 보기</button>' +
            '<button class="btn btn-sm btn-soft bd-danger" type="button" data-bact="delete" data-id="' + p.id + '">삭제</button>' +
          '</div></td>' +
        '</tr>' +
        '<tr class="hidden" data-crow="' + p.id + '"><td colspan="8" style="background:var(--surface-2)"></td></tr>';
      }).join('') + '</tbody></table></div>'
    ) : '<p class="ord-empty">등록된 게시글이 없습니다.</p>';

    rootEl.innerHTML =
      '<div class="ord-toolbar">' +
      '  <div class="ord-stats">' +
      '    <span class="ord-stat-chip">전체 <b>' + stat.total + '</b></span>' +
      '    <span class="ord-stat-chip st-wait">모집중 <b>' + stat.open + '</b></span>' +
      '    <span class="ord-stat-chip st-done">해결완료 <b>' + stat.done + '</b></span>' +
      '    <span class="ord-stat-chip">댓글 <b>' + stat.comments + '</b></span>' +
      '  </div>' +
      '  <div class="ord-tool-actions"><button class="btn btn-sm btn-soft" type="button" id="bd-admin-refresh">새로고침</button></div>' +
      '</div>' + table;

    var rf = document.getElementById('bd-admin-refresh');
    if (rf) rf.addEventListener('click', loadBoardAdmin);
  }

  function findBoardPost(id) {
    for (var i = 0; i < boardState.posts.length; i++) if (boardState.posts[i].id === id) return boardState.posts[i];
    return null;
  }

  function onBoardAdminClick(e) {
    var btn = e.target.closest('[data-bact], [data-cact]');
    if (!btn || !state.key) return;

    if (btn.dataset.cact === 'del-comment') {
      var cid = Number(btn.dataset.cid);
      var pid = Number(btn.dataset.pid);
      if (!confirm('이 댓글을 삭제할까요? 되돌릴 수 없습니다.')) return;
      API.boardCommentDelete(cid, {}, state.key).then(function (res) {
        if (!res.ok) { NS.toast(res.error || '댓글 삭제에 실패했습니다.'); return; }
        NS.toast('댓글이 삭제되었습니다.');
        loadBoardComments(pid, true);
      });
      return;
    }

    var act = btn.dataset.bact;
    var id = Number(btn.dataset.id);
    var p = findBoardPost(id);
    if (!p) return;

    if (act === 'toggle') {
      var next = p.status === '해결완료' ? '모집중' : '해결완료';
      btn.disabled = true;
      API.boardUpdate(id, { status: next }, state.key).then(function (res) {
        btn.disabled = false;
        if (!res.ok) { NS.toast(res.error || '상태 변경에 실패했습니다.'); return; }
        p.status = res.post.status;
        NS.toast('게시글 #' + id + '을(를) ' + next + '(으)로 바꿨습니다.');
        renderBoardAdmin();
      });
    } else if (act === 'delete') {
      if (!confirm('#' + id + ' 게시글을 삭제할까요? 댓글도 함께 삭제되며 되돌릴 수 없습니다.')) return;
      API.boardDelete(id, {}, state.key).then(function (res) {
        if (!res.ok) { NS.toast(res.error || '삭제에 실패했습니다.'); return; }
        NS.toast('게시글이 삭제되었습니다.');
        loadBoardAdmin();
      });
    } else if (act === 'comments') {
      loadBoardComments(id, false);
    }
  }

  function loadBoardComments(pid, forceOpen) {
    var row = document.querySelector('[data-crow="' + pid + '"]');
    if (!row) return;
    var cell = row.querySelector('td');
    var isOpen = !row.classList.contains('hidden');
    if (isOpen && !forceOpen) { row.classList.add('hidden'); cell.innerHTML = ''; return; }
    row.classList.remove('hidden');
    cell.innerHTML = '<p style="font-size:12px;color:var(--muted)">댓글을 불러오는 중…</p>';
    API.boardGet(pid).then(function (res) {
      if (!res.ok) { cell.innerHTML = '<p style="font-size:12px;color:var(--sale)">' + esc(res.error || '댓글을 불러오지 못했습니다.') + '</p>'; return; }
      var list = res.comments || [];
      cell.innerHTML = list.length ? list.map(function (c) {
        return '<div style="display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line);font-size:12.5px">' +
          '<div><b>' + esc(c.author) + '</b> <span style="color:var(--muted);font-size:11px">' + esc(fmtDate(c.created_at)) + '</span>' +
          '<div style="margin-top:2px;white-space:pre-wrap">' + esc(c.content) + '</div></div>' +
          '<button class="btn btn-sm btn-soft bd-danger" type="button" data-cact="del-comment" data-cid="' + c.id + '" data-pid="' + pid + '">댓글 삭제</button>' +
        '</div>';
      }).join('') : '<p style="font-size:12px;color:var(--muted);padding:6px 0">댓글이 없습니다.</p>';
    });
  }

  /* ── 판매가·마진 편집 (기존 기능 유지) ──────────────── */
  function initPriceEditor(data) {
    function downloadJson(filename, text) {
      download(filename, new Blob([text], { type: 'application/json;charset=utf-8' }));
    }
    var original = JSON.parse(JSON.stringify(data.products));
    var products = data.products;
    var catMap = {};
    (products.categories || []).forEach(function (c) { catMap[c.id] = c.name; });
    var tbody = document.getElementById('price-tbody');

    function draw() {
      tbody.innerHTML = products.products.map(function (p, i) {
        var margin = p.price - p.costPrice;
        var rate = p.price ? Math.round(margin / p.price * 100) : 0;
        var disc = (p.originalPrice && p.originalPrice > p.price) ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
        return '<tr>' +
          '<td>' + p.name + '</td>' +
          '<td>' + (catMap[p.category] || p.category) + '</td>' +
          '<td><input type="number" min="0" step="100" data-i="' + i + '" data-f="costPrice" value="' + p.costPrice + '"></td>' +
          '<td><input type="number" min="0" step="100" data-i="' + i + '" data-f="originalPrice" value="' + (p.originalPrice || 0) + '"></td>' +
          '<td><input type="number" min="0" step="100" data-i="' + i + '" data-f="price" value="' + p.price + '"></td>' +
          '<td>' + disc + '%</td>' +
          '<td class="' + (margin >= 0 ? 'margin-pos' : 'margin-neg') + '">' + margin.toLocaleString('ko-KR') + '원</td>' +
          '<td>' + rate + '%</td>' +
          '</tr>';
      }).join('');
      tbody.querySelectorAll('input').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var i = Number(inp.dataset.i);
          var f = inp.dataset.f;
          var v = Math.max(0, Number(inp.value) || 0);
          products.products[i][f] = v;
          draw();
        });
      });
    }
    draw();

    document.getElementById('download-products').addEventListener('click', function () {
      downloadJson('products.json', JSON.stringify(products, null, 2));
    });
    document.getElementById('download-config').addEventListener('click', function () {
      downloadJson('site-config.json', JSON.stringify(data.config, null, 2));
    });
    document.getElementById('reset-changes').addEventListener('click', function () {
      products.products = JSON.parse(JSON.stringify(original.products));
      draw();
      NS.toast('변경 사항을 취소했습니다.');
    });
  }

  /* ── 시작 ───────────────────────────────────────── */
  function init() {
    NS.loadData().then(function (data) {
      NS.renderHeader();
      NS.renderFooter();
      initTabs();
      initPriceEditor(data);
      if (state.key) {
        renderShell();
        loadOrders();
      } else {
        renderLogin();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
