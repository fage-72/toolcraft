/* 주문·발주·송장 통합 API 클라이언트 (Cloudflare Worker orders-api)
   — 두 쇼핑몰 공통. SITE 값만 사이트별로 다릅니다. */
(function () {
  'use strict';

  var BASE = 'https://orders-api.shootjh.workers.dev';
  var SITE = 'toolcraft';           // muse-atelier | toolcraft
  var PREFIX = 'TC';       // MA | TC

  function call(path, method, body, headers) {
    var h = { 'Content-Type': 'application/json' };
    if (headers) for (var k in headers) h[k] = headers[k];
    return fetch(BASE + path, {
      method: method || 'GET',
      headers: h,
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.text().then(function (txt) {
        var d;
        try { d = JSON.parse(txt); } catch (e) { d = { ok: false, error: '서버 응답을 읽을 수 없습니다. (' + r.status + ')' }; }
        d._status = r.status;
        return d;
      });
    }, function () {
      return { ok: false, _network: true, error: '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.' };
    });
  }

  function qs(params) {
    var out = [];
    for (var k in (params || {})) {
      if (params[k]) out.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
    }
    return out.length ? '?' + out.join('&') : '';
  }

  window.OrdersAPI = {
    BASE: BASE,
    SITE: SITE,
    PREFIX: PREFIX,

    createOrder: function (payload) {
      payload.site = SITE;
      return call('/api/orders', 'POST', payload);
    },
    lookup: function (orderId, phone) {
      return call('/api/orders/lookup', 'POST', { order_id: orderId, phone: phone });
    },

    adminLogin: function (password) {
      return call('/api/admin/login', 'POST', { password: password });
    },
    adminOrders: function (key, params) {
      return call('/api/admin/orders' + qs(params), 'GET', null, { 'X-Admin-Key': key });
    },
    adminUpdate: function (key, orderId, payload) {
      return call('/api/admin/orders/' + encodeURIComponent(orderId) + '/update', 'POST', payload, { 'X-Admin-Key': key });
    },
    adminDelete: function (key, orderId) {
      return call('/api/admin/orders/' + encodeURIComponent(orderId) + '/delete', 'POST', {}, { 'X-Admin-Key': key });
    },
    adminPatch: function (key, orderId, payload) {
      return call('/api/admin/orders/' + encodeURIComponent(orderId), 'PATCH', payload, { 'X-Admin-Key': key });
    },
    adminCsvUrl: function (params) {
      return BASE + '/api/admin/orders.csv' + qs(params);
    },

    /* ── 게시판: 기술자 찾기 · 도와주세요 ── */
    boardList: function (params) {
      return call('/board/posts' + qs(params), 'GET');
    },
    boardGet: function (id) {
      return call('/board/posts/' + encodeURIComponent(id), 'GET');
    },
    boardCreate: function (payload, adminKey) {
      return call('/board/posts', 'POST', payload, adminKey ? { 'X-Admin-Key': adminKey } : null);
    },
    boardUpdate: function (id, payload, adminKey) {
      return call('/board/posts/' + encodeURIComponent(id), 'PATCH', payload, adminKey ? { 'X-Admin-Key': adminKey } : null);
    },
    boardDelete: function (id, payload, adminKey) {
      return call('/board/posts/' + encodeURIComponent(id), 'DELETE', payload || {}, adminKey ? { 'X-Admin-Key': adminKey } : null);
    },
    boardCommentCreate: function (postId, payload) {
      return call('/board/posts/' + encodeURIComponent(postId) + '/comments', 'POST', payload);
    },
    boardCommentDelete: function (id, payload, adminKey) {
      return call('/board/comments/' + encodeURIComponent(id), 'DELETE', payload || {}, adminKey ? { 'X-Admin-Key': adminKey } : null);
    },

    /* ── 사은품·혜택: 구매 리뷰 · 2,000원 쿠폰 ── */
    reviewsList: function (productId, limit) {
      return call('/api/reviews' + qs({ site: SITE, product_id: productId, limit: limit || 20 }), 'GET');
    },
    reviewCreate: function (payload) {
      payload.site = SITE;
      return call('/api/reviews', 'POST', payload);
    },
    couponValidate: function (code, subtotal) {
      return call('/api/coupons/validate', 'POST', { site: SITE, code: code, subtotal: subtotal });
    }
  };
})();
