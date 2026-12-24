/* ================================================================
   TOOLCRAFT — 기술자 찾기 · 도와주세요 게시판
   Cloudflare Worker orders-api 게시판 API(/board/*) 연동
   - 목록: 카테고리 탭 · 분야/지역/상태 필터 · 검색 · 페이지네이션
   - 글쓰기/수정 모달, 상세 모달(본문·연락 수단·댓글·완료 처리·삭제)
   ================================================================ */
(function () {
  'use strict';

  var NS = window.Toolcraft;
  var API = window.OrdersAPI;

  var CATEGORIES = ['기술자 찾기', '도와주세요', '기술자 PR'];
  var CAT_LABEL = { '기술자 PR': '기술자 등록(PR)' };
  var FIELDS = ['전기·조명', '설비·배관', '목공·가구', '타일·도배', '기타'];
  var REGIONS = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '전국'];
  var PAGE_SIZE = 8;

  var state = {
    category: '', field: '', region: '', status: '', q: '',
    page: 1, total: 0, posts: [], loading: false,
    detailId: null, detailPost: null, comments: [],
    editId: null
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function catLabel(cat) { return CAT_LABEL[cat] || cat || ''; }

  function badgeCls(cat) {
    if (cat === '기술자 찾기') return 'bd-cat-find';
    if (cat === '도와주세요') return 'bd-cat-help';
    return 'bd-cat-pr';
  }

  function fmtDate(iso) {
    var s = String(iso || '');
    if (s.length < 10) return s;
    var y = s.slice(0, 4), mo = s.slice(5, 7), d = s.slice(8, 10);
    var hm = s.length >= 16 ? s.slice(11, 16) : '';
    if (y === String(new Date().getFullYear())) return mo + '.' + d + (hm ? ' ' + hm : '');
    return y + '.' + mo + '.' + d;
  }

  function fillSelect(sel, list, placeholder) {
    if (!sel) return;
    sel.innerHTML = '<option value="">' + placeholder + '</option>' + list.map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join('');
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

  /* ---------- modal ---------- */
  function openModal(name) {
    var m = $('bd-' + name + '-modal');
    if (!m) return;
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    document.body.classList.add('bd-modal-open');
    var f = m.querySelector('.bd-dialog-body input, .bd-dialog-body select, .bd-dialog-body textarea');
    if (f) setTimeout(function () { try { f.focus(); } catch (e) {} }, 40);
  }

  function closeModal(name) {
    var m = $('bd-' + name + '-modal');
    if (!m) return;
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.bd-modal.open')) document.body.classList.remove('bd-modal-open');
    if (name === 'detail') {
      state.detailId = null; state.detailPost = null; state.comments = [];
      if (location.hash) {
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      }
    }
  }

  /* ---------- list ---------- */
  function activeFilterCount() {
    var n = 0;
    if (state.category) n++;
    if (state.field) n++;
    if (state.region) n++;
    if (state.status) n++;
    if (state.q) n++;
    return n;
  }

  function syncControlsToState() {
    document.querySelectorAll('#bd-tabs [data-cat]').forEach(function (b) {
      b.classList.toggle('active', (b.dataset.cat || '') === state.category);
    });
    $('bd-field').value = state.field;
    $('bd-region').value = state.region;
    $('bd-status').value = state.status;
    $('bd-q').value = state.q;
  }

  function renderCount() {
    var el = $('bd-count');
    if (!el) return;
    var totalPages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
    el.innerHTML = '총 <b>' + state.total + '</b>건 · ' + state.page + ' / ' + totalPages + ' 페이지';
    var rb = $('bd-reset-btn');
    if (rb) rb.classList.toggle('hidden', activeFilterCount() === 0);
  }

  function renderList() {
    var host = $('bd-list');
    if (!host) return;
    if (state.loading) {
      host.innerHTML = '<div class="bd-empty"><strong>글을 불러오는 중…</strong></div>';
      return;
    }
    if (!state.posts.length) {
      host.innerHTML =
        '<div class="bd-empty">' +
        '  <strong>표시할 글이 없습니다.</strong>' +
        '  <span>검색 조건을 바꾸거나 첫 글을 남겨 보세요.</span>' +
        '  <button type="button" class="btn btn-sm" id="bd-empty-write">✎ 글쓰기</button>' +
        '</div>';
      var eb = $('bd-empty-write');
      if (eb) eb.addEventListener('click', function () { openWrite(); });
      return;
    }
    host.innerHTML = state.posts.map(function (p) {
      var isNotice = !!p.is_notice;
      return '<article class="bd-card' + (isNotice ? ' notice' : '') + '" data-id="' + p.id + '" tabindex="0" role="button" aria-label="' + esc(p.title) + '">' +
        '<div class="bd-card-top">' +
          (isNotice ? '<span class="bd-badge bd-badge-notice">공지</span>' : '') +
          '<span class="bd-badge ' + badgeCls(p.category) + '">' + esc(catLabel(p.category)) + '</span>' +
          '<span class="bd-status ' + (p.status === '해결완료' ? 'bd-done' : 'bd-open') + '">' + esc(p.status) + '</span>' +
        '</div>' +
        '<h3 class="bd-card-title">' + esc(p.title) + '</h3>' +
        '<p class="bd-card-excerpt">' + esc(p.excerpt || '') + '</p>' +
        '<div class="bd-card-meta">' +
          (p.field ? '<span class="bd-meta-chip">' + esc(p.field) + '</span>' : '') +
          (p.region ? '<span class="bd-meta-chip">' + esc(p.region) + '</span>' : '') +
          '<span class="bd-meta-author">' + esc(p.author) + '</span>' +
          '<span>' + esc(fmtDate(p.created_at)) + '</span>' +
          '<span class="bd-meta-comment">💬 ' + (p.comment_count || 0) + '</span>' +
          '<span>조회 ' + (p.views || 0) + '</span>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function renderPager() {
    var host = $('bd-pager');
    if (!host) return;
    var totalPages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
    if (state.total <= PAGE_SIZE) { host.innerHTML = ''; return; }
    var cur = state.page;
    var html = '<button type="button" class="bd-page-btn" data-page="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + '>‹ 이전</button>';
    var start = Math.max(1, cur - 2);
    var end = Math.min(totalPages, start + 4);
    start = Math.max(1, end - 4);
    for (var i = start; i <= end; i++) {
      html += '<button type="button" class="bd-page-btn' + (i === cur ? ' active' : '') + '" data-page="' + i + '"' + (i === cur ? ' aria-current="page"' : '') + '>' + i + '</button>';
    }
    html += '<button type="button" class="bd-page-btn" data-page="' + (cur + 1) + '"' + (cur >= totalPages ? ' disabled' : '') + '>다음 ›</button>';
    host.innerHTML = html;
  }

  function loadPosts() {
    state.loading = true;
    renderList();
    API.boardList({
      category: state.category, field: state.field, region: state.region,
      status: state.status, q: state.q,
      limit: PAGE_SIZE, offset: (state.page - 1) * PAGE_SIZE
    }).then(function (res) {
      state.loading = false;
      if (!res.ok) {
        var host = $('bd-list');
        host.innerHTML = '<div class="bd-empty"><strong>게시글을 불러오지 못했습니다.</strong><span>' + esc(res.error || '') + '</span><button type="button" class="btn btn-sm btn-soft" id="bd-retry">다시 시도</button></div>';
        var rb = $('bd-retry');
        if (rb) rb.addEventListener('click', loadPosts);
        return;
      }
      state.posts = res.posts || [];
      state.total = res.total || 0;
      var maxPage = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
      if (state.page > maxPage) { state.page = maxPage; return loadPosts(); }
      renderCount();
      renderList();
      renderPager();
    });
  }

  function applyFilters() {
    state.field = $('bd-field').value;
    state.region = $('bd-region').value;
    state.status = $('bd-status').value;
    state.q = $('bd-q').value.trim();
    state.page = 1;
    renderCount();
    loadPosts();
  }

  function resetFilters() {
    state.category = ''; state.field = ''; state.region = ''; state.status = ''; state.q = '';
    state.page = 1;
    syncControlsToState();
    loadPosts();
  }

  /* ---------- detail ---------- */
  function openDetail(id) {
    state.detailId = id;
    $('bd-detail-body').innerHTML = '<div class="bd-empty"><strong>불러오는 중…</strong></div>';
    openModal('detail');
    API.boardGet(id).then(function (res) {
      if (state.detailId !== id) return;
      if (!res.ok) {
        $('bd-detail-body').innerHTML = '<div class="bd-empty"><strong>게시글을 불러오지 못했습니다.</strong><span>' + esc(res.error || '') + '</span></div>';
        return;
      }
      state.detailPost = res.post;
      state.comments = res.comments || [];
      renderDetail();
    });
  }

  function renderDetail() {
    var p = state.detailPost;
    if (!p) return;
    var isDone = p.status === '해결완료';
    var host = $('bd-detail-body');

    var contactHtml = p.contact
      ? '<div class="bd-contact"><span class="bd-contact-lbl">연락 수단</span><b id="bd-contact-text">' + esc(p.contact) + '</b><button type="button" class="btn btn-soft btn-sm" id="bd-contact-copy">복사</button></div>'
      : '';

    var commentsHtml = state.comments.length
      ? state.comments.map(function (c) {
          return '<div class="bd-comment" data-cid="' + c.id + '">' +
            '<div class="bd-comment-head"><b>' + esc(c.author) + '</b><span>' + esc(fmtDate(c.created_at)) + '</span>' +
            '<button type="button" class="bd-comment-del" data-cid="' + c.id + '">삭제</button></div>' +
            '<p class="bd-comment-content">' + esc(c.content) + '</p>' +
          '</div>';
        }).join('')
      : '<p class="bd-comment-empty">아직 댓글이 없습니다. 첫 답변을 남겨 보세요.</p>';

    host.innerHTML =
      '<div class="bd-detail-head">' +
        '<div class="bd-detail-badges">' +
          (p.is_notice ? '<span class="bd-badge bd-badge-notice">공지</span>' : '') +
          '<span class="bd-badge ' + badgeCls(p.category) + '">' + esc(catLabel(p.category)) + '</span>' +
          '<span class="bd-status ' + (isDone ? 'bd-done' : 'bd-open') + '">' + esc(p.status) + '</span>' +
        '</div>' +
        '<h3 class="bd-detail-title">' + esc(p.title) + '</h3>' +
        '<div class="bd-card-meta">' +
          (p.field ? '<span class="bd-meta-chip">' + esc(p.field) + '</span>' : '') +
          (p.region ? '<span class="bd-meta-chip">' + esc(p.region) + '</span>' : '') +
          '<span class="bd-meta-author">' + esc(p.author) + '</span>' +
          '<span>' + esc(fmtDate(p.created_at)) + '</span>' +
          '<span>조회 ' + (p.views || 0) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="bd-content">' + esc(p.content) + '</div>' +
      contactHtml +
      '<div class="bd-detail-actions">' +
        '<input type="password" id="bd-post-pw" class="bd-pw-input" maxlength="40" placeholder="글 비밀번호" aria-label="글 비밀번호" autocomplete="off">' +
        '<button type="button" class="btn btn-sm" id="bd-toggle-status">' + (isDone ? '모집중으로 되돌리기' : '완료 처리') + '</button>' +
        '<button type="button" class="btn btn-soft btn-sm" id="bd-edit-btn">수정</button>' +
        '<button type="button" class="btn btn-soft btn-sm bd-danger" id="bd-delete-btn">삭제</button>' +
      '</div>' +
      '<p class="bd-action-hint">수정 · 완료 처리 · 삭제는 작성할 때 정한 비밀번호가 필요합니다.</p>' +
      '<section class="bd-comments">' +
        '<h4 class="bd-comments-title">댓글 <span>' + state.comments.length + '</span></h4>' +
        '<div class="bd-comment-list" id="bd-comment-list">' + commentsHtml + '</div>' +
        '<form class="bd-comment-form" id="bd-comment-form" autocomplete="off" novalidate>' +
          '<div class="bd-comment-fields">' +
            '<div class="field"><label for="cm-author">작성자명</label><input id="cm-author" type="text" maxlength="30" placeholder="닉네임"></div>' +
            '<div class="field"><label for="cm-pw">비밀번호 (4자 이상)</label><input id="cm-pw" type="password" maxlength="40" placeholder="삭제용 비밀번호"></div>' +
          '</div>' +
          '<div class="field"><label for="cm-content">댓글 내용</label><textarea id="cm-content" rows="3" maxlength="1000" placeholder="도움이 될 만한 답변이나 추가 정보를 남겨 주세요."></textarea></div>' +
          '<p class="bd-form-error" id="cm-error" role="alert"></p>' +
          '<div class="bd-comment-form-actions"><button type="submit" class="btn btn-sm" id="cm-submit">댓글 등록</button></div>' +
        '</form>' +
      '</section>';

    bindDetailEvents();
  }

  function readPostPw() {
    var inp = $('bd-post-pw');
    var pw = inp ? inp.value.trim() : '';
    if (pw.length < 4) {
      NS.toast('글 비밀번호(4자 이상)를 먼저 입력해 주세요.');
      if (inp) inp.focus();
      return '';
    }
    return pw;
  }

  function bindDetailEvents() {
    var p = state.detailPost;
    if (!p) return;

    var copyBtn = $('bd-contact-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () { copyText(p.contact, '연락 수단이 복사되었습니다.'); });

    var toggleBtn = $('bd-toggle-status');
    if (toggleBtn) toggleBtn.addEventListener('click', function () {
      var pw = readPostPw();
      if (!pw) return;
      var next = p.status === '해결완료' ? '모집중' : '해결완료';
      toggleBtn.disabled = true;
      API.boardUpdate(p.id, { status: next, password: pw }).then(function (res) {
        toggleBtn.disabled = false;
        if (!res.ok) { NS.toast(res.error || '상태 변경에 실패했습니다.'); return; }
        p.status = res.post.status;
        p.updated_at = res.post.updated_at;
        renderDetail();
        NS.toast(next === '해결완료' ? '해결완료로 바꿨습니다.' : '모집중으로 되돌렸습니다.');
        loadPosts();
      });
    });

    var editBtn = $('bd-edit-btn');
    if (editBtn) editBtn.addEventListener('click', function () { openWrite(p); });

    var delBtn = $('bd-delete-btn');
    if (delBtn) delBtn.addEventListener('click', function () {
      var pw = readPostPw();
      if (!pw) return;
      if (!confirm('이 게시글을 삭제할까요? 댓글도 함께 삭제되며 되돌릴 수 없습니다.')) return;
      delBtn.disabled = true;
      API.boardDelete(p.id, { password: pw }).then(function (res) {
        delBtn.disabled = false;
        if (!res.ok) { NS.toast(res.error || '삭제에 실패했습니다.'); return; }
        closeModal('detail');
        NS.toast('게시글이 삭제되었습니다.');
        loadPosts();
      });
    });

    var clist = $('bd-comment-list');
    if (clist) clist.addEventListener('click', function (e) {
      var btn = e.target.closest('.bd-comment-del');
      if (!btn) return;
      var cid = Number(btn.dataset.cid);
      var pw = prompt('댓글을 삭제하려면 작성할 때 정한 비밀번호를 입력해 주세요.');
      if (pw == null) return;
      pw = String(pw).trim();
      if (pw.length < 4) { NS.toast('비밀번호는 4자 이상입니다.'); return; }
      API.boardCommentDelete(cid, { password: pw }).then(function (res) {
        if (!res.ok) { NS.toast(res.error || '댓글 삭제에 실패했습니다.'); return; }
        state.comments = state.comments.filter(function (c) { return c.id !== cid; });
        renderDetail();
        NS.toast('댓글이 삭제되었습니다.');
        loadPosts();
      });
    });

    var cform = $('bd-comment-form');
    if (cform) cform.addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = $('cm-error');
      errEl.textContent = '';
      var payload = {
        author: $('cm-author').value.trim(),
        password: $('cm-pw').value.trim(),
        content: $('cm-content').value.trim()
      };
      var err = '';
      if (!payload.author) err = '작성자명을 입력해 주세요.';
      else if (payload.content.length < 1) err = '댓글 내용을 입력해 주세요.';
      else if (payload.password.length < 4) err = '삭제용 비밀번호를 4자 이상 입력해 주세요.';
      if (err) { errEl.textContent = err; return; }
      var btn = $('cm-submit');
      btn.disabled = true;
      API.boardCommentCreate(p.id, payload).then(function (res) {
        btn.disabled = false;
        if (!res.ok) { errEl.textContent = res.error || '댓글 등록에 실패했습니다.'; return; }
        state.comments.push(res.comment);
        p.comment_count = state.comments.length;
        renderDetail();
        NS.toast('댓글이 등록되었습니다.');
        loadPosts();
      });
    });
  }

  /* ---------- write / edit ---------- */
  function openWrite(editPost) {
    state.editId = editPost ? editPost.id : null;
    var form = $('bd-write-form');
    form.reset();
    $('wf-error').textContent = '';
    $('bd-write-title').textContent = editPost ? '글 수정' : '글쓰기';
    $('wf-submit').textContent = editPost ? '수정 저장' : '등록하기';
    $('bd-write-note').textContent = editPost
      ? '내용을 고친 뒤, 작성할 때 정한 비밀번호를 입력하면 수정됩니다.'
      : '글 구분을 고르고 내용을 적어 주세요. 작성할 때 정한 비밀번호로 나중에 수정·삭제할 수 있습니다.';
    $('wf-password').placeholder = editPost
      ? '기존 글 비밀번호를 입력해 주세요 (4자 이상)'
      : '작성자가 기억할 수 있는 비밀번호 (4자 이상)';

    if (editPost) {
      $('wf-category').value = editPost.category;
      $('wf-field').value = editPost.field || '기타';
      $('wf-region').value = editPost.region || '전국';
      $('wf-author').value = editPost.author || '';
      $('wf-title').value = editPost.title || '';
      $('wf-contact').value = editPost.contact || '';
      $('wf-content').value = editPost.content || '';
    } else {
      $('wf-category').value = state.category || '기술자 찾기';
      $('wf-field').value = state.field || '기타';
      $('wf-region').value = state.region || '전국';
    }
    openModal('write');
    setTimeout(function () { try { $('wf-author').focus(); } catch (e) {} }, 80);
  }

  function onWriteSubmit(e) {
    e.preventDefault();
    var errEl = $('wf-error');
    errEl.textContent = '';
    var payload = {
      category: $('wf-category').value,
      field: $('wf-field').value,
      region: $('wf-region').value,
      author: $('wf-author').value.trim(),
      title: $('wf-title').value.trim(),
      contact: $('wf-contact').value.trim(),
      content: $('wf-content').value.trim(),
      password: $('wf-password').value
    };
    var err = '';
    if (CATEGORIES.indexOf(payload.category) < 0) err = '글 구분을 선택해 주세요.';
    else if (payload.title.length < 2) err = '제목을 2자 이상 입력해 주세요.';
    else if (payload.author.length < 1) err = '작성자명을 입력해 주세요.';
    else if (payload.content.length < 5) err = '내용을 5자 이상 입력해 주세요.';
    else if (payload.password.trim().length < 4) err = state.editId ? '기존에 정한 비밀번호(4자 이상)를 입력해 주세요.' : '비밀번호를 4자 이상 입력해 주세요.';
    if (err) { errEl.textContent = err; return; }

    var btn = $('wf-submit');
    btn.disabled = true;
    var editing = !!state.editId;
    var req = editing ? API.boardUpdate(state.editId, payload) : API.boardCreate(payload);
    req.then(function (res) {
      btn.disabled = false;
      if (!res.ok) { errEl.textContent = res.error || '저장에 실패했습니다.'; return; }
      var post = res.post;
      closeModal('write');
      if (editing) {
        NS.toast('수정되었습니다.');
        if (state.detailId === post.id && state.detailPost) {
          state.detailPost.category = post.category;
          state.detailPost.field = post.field;
          state.detailPost.region = post.region;
          state.detailPost.author = post.author;
          state.detailPost.title = post.title;
          state.detailPost.contact = post.contact;
          state.detailPost.content = post.content;
          state.detailPost.updated_at = post.updated_at;
          renderDetail();
        }
        loadPosts();
      } else {
        NS.toast('글이 등록되었습니다.');
        state.category = ''; state.field = ''; state.region = ''; state.status = ''; state.q = '';
        state.page = 1;
        syncControlsToState();
        loadPosts();
        openDetail(post.id);
      }
    });
  }

  /* ---------- init ---------- */
  function readInitialParams() {
    try {
      var sp = new URLSearchParams(location.search);
      var cat = sp.get('category') || '';
      if (CATEGORIES.indexOf(cat) >= 0) state.category = cat;
      state.q = (sp.get('q') || '').trim();
      var pid = parseInt(sp.get('id') || '', 10);
      if (!pid) {
        var m = (location.hash || '').match(/^#post-(\d+)$/);
        if (m) pid = parseInt(m[1], 10);
      }
      return pid || 0;
    } catch (e) { return 0; }
  }

  function bindStaticEvents() {
    document.querySelectorAll('#bd-tabs [data-cat]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.category = b.dataset.cat || '';
        state.page = 1;
        document.querySelectorAll('#bd-tabs [data-cat]').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
        loadPosts();
      });
    });

    $('bd-write-btn').addEventListener('click', function () { openWrite(); });
    $('bd-search-btn').addEventListener('click', applyFilters);
    $('bd-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyFilters(); } });
    $('bd-field').addEventListener('change', applyFilters);
    $('bd-region').addEventListener('change', applyFilters);
    $('bd-status').addEventListener('change', applyFilters);
    $('bd-reset-btn').addEventListener('click', resetFilters);

    $('bd-list').addEventListener('click', function (e) {
      var card = e.target.closest('.bd-card');
      if (card) openDetail(Number(card.dataset.id));
    });
    $('bd-list').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.bd-card');
      if (card) { e.preventDefault(); openDetail(Number(card.dataset.id)); }
    });

    $('bd-pager').addEventListener('click', function (e) {
      var btn = e.target.closest('.bd-page-btn');
      if (!btn || btn.disabled) return;
      var page = Number(btn.dataset.page);
      if (!page || page === state.page) return;
      state.page = page;
      loadPosts();
      try { document.getElementById('bd-list').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) {}
    });

    document.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', function () { closeModal(el.dataset.close); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('bd-write-modal').classList.contains('open')) return closeModal('write');
      if ($('bd-detail-modal').classList.contains('open')) return closeModal('detail');
    });

    $('bd-write-form').addEventListener('submit', onWriteSubmit);
  }

  function init() {
    var pid = readInitialParams();
    fillSelect($('bd-field'), FIELDS, '전체 분야');
    fillSelect($('bd-region'), REGIONS, '전체 지역');
    fillSelect($('wf-field'), FIELDS, '분야 선택');
    fillSelect($('wf-region'), REGIONS, '지역 선택');
    syncControlsToState();
    bindStaticEvents();

    if (NS && NS.loadData) {
      NS.loadData().then(function () {
        NS.renderHeader();
        NS.renderFooter();
      }, function () {
        NS.renderHeader && NS.renderHeader();
        NS.renderFooter && NS.renderFooter();
      });
    }
    loadPosts();
    if (pid) openDetail(pid);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
