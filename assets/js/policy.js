/* 쇼핑몰 공통 약관·정책·FAQ 모달 (이용약관 / 개인정보처리방침 / 해외직구 교환·환불 / FAQ)
   - 푸터의 data-policy 링크나 ShopPolicy.open('terms'|'privacy'|'refund'|'faq') 로 엽니다. */
(function () {
  'use strict';
  var NS = window.Muse || window.Toolcraft;
  var UNIPASS = 'https://unipass.customs.go.kr/csp/persIndex.do';
  var MODAL_ID = 'shop-policy-modal';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function bizInfo() {
    var cfg = (NS.getData && NS.getData().config) || {};
    var b = cfg.business || {};
    var cs = cfg.contact || {};
    return {
      brand: (cfg.brand || {}).name || '',
      company: b.companyName || '',
      rep: b.representative || '',
      regNo: b.registrationNumber || '',
      mailOrder: b.mailOrderNumber || '',
      addr: b.address || '',
      phone: cs.phone || b.phone || '',
      email: cs.email || b.email || '',
      hours: cs.hours || ''
    };
  }

  function content(tab, b) {
    if (tab === 'terms') {
      return '<h3>이용약관</h3>' +
        '<p class="pol-lead">' + esc(b.brand) + '(' + esc(b.company) + ')은(는) 본 사이트에서 해외 구매대행(해외 직배송) 방식의 상품 판매 서비스를 제공합니다.</p>' +
        '<h4>제1조 (목적·적용)</h4><p>본 약관은 ' + esc(b.company) + '이(가) 운영하는 본 사이트의 이용 조건과 절차, 판매자와 구매자의 권리·의무를 정합니다.</p>' +
        '<h4>제2조 (서비스의 내용)</h4><p>본 사이트의 모든 상품은 <b>해외 구매대행(직배송) 상품</b>으로, 구매자가 주문·입금하면 판매자가 해외 판매처(테무 등)에 주문하여 구매자의 주소로 직배송합니다. 평균 배송 기간은 <b>5~10일(영업일 기준)</b>이며 통관·현지 상황에 따라 지연될 수 있습니다.</p>' +
        '<h4>제3조 (주문과 계약 성립)</h4><p>주문서 작성만으로는 계약이 성립하지 않으며, 신용카드·간편결제는 결제 승인이 확인된 시점, 가상계좌(무통장 입금)는 표시된 입금 계좌에 입금이 확인된 시점에 계약이 성립합니다. 입금 금액이 주문 금액과 다르거나 주문 후 일정 기간 내 입금이 확인되지 않으면 주문이 취소될 수 있습니다.</p>' +
        '<h4>제4조 (가격·결제)</h4><p>상품 가격·배송비는 주문 시점의 사이트 표시를 따르며, <b>신용카드(체크카드 포함), 간편결제(카카오페이·네이버페이·토스페이 등), 가상계좌, 무통장 입금</b>으로 결제하실 수 있습니다. 카드·간편결제는 결제대행사 <b>포트원(PortOne)</b>을 통해 <b>KG이니시스</b>의 결제 서비스로 처리되며, 결제 승인·취소·환불은 해당 카드사·결제수단의 정책에 따릅니다. 해외 구매대행 특성상 환율·현지 가격 변동에 따라 이후 주문 가격이 달라질 수 있습니다.</p>' +
        '<h4>제5조 (배송·통관)</h4><p>구매자는 세관 통관을 위해 <b>개인통관고유부호(P + 숫자 12자리)</b>를 정확히 입력해야 합니다. 관세청 유니패스(<a href="' + UNIPASS + '" target="_blank" rel="noopener">unipass.customs.go.kr</a>)에서 무료 발급받을 수 있습니다. 주소·통관부호 오기로 인한 통관 지연·반송은 구매자 책임이며 추가 비용이 발생할 수 있습니다.</p>' +
        '<h4>제6조 (취소·교환·환불)</h4><p>취소·교환·환불은 본 사이트의 <b>해외직구 교환/환불 규정</b>에 따릅니다. 통관 진행 전에는 취소가 가능하나, 통관·발송 후 단순 변심에 의한 반품은 <b>왕복 해외 배송비 15,000원(편도 7,500원)</b> 및 관부과세가 발생할 수 있습니다. 오배송·파손·불량은 사진 확인 후 무료로 교환·환불해 드립니다.</p>' +
        '<h4>제7조 (구매자의 의무)</h4><p>구매자는 정확한 주문자명·연락처·주소·개인통관고유부호를 제공해야 하며, 본인 명의의 통관부호를 사용해야 합니다.</p>' +
        '<h4>제8조 (책임의 제한)</h4><p>천재지변, 해외 판매처의 품절·배송 지연, 통관 지연 등 판매자의 합리적 통제를 벗어난 사유로 인한 지연에 대해 판매자는 책임을 지지 않습니다. 다만 해당 사실을 안내하고 취소·환불 등 구제 절차를 진행합니다.</p>' +
        '<h4>제9조 (분쟁 해결)</h4><p>본 약관은 대한민국 법률에 따르며, 분쟁은 관계 법령 및 소비자분쟁해결기준에 따라 해결합니다.</p>' +
        '<p class="pol-meta">판매자: ' + esc(b.company) + ' · 대표 ' + esc(b.rep) + ' · 사업자등록번호 ' + esc(b.regNo) + ' · 통신판매업신고 ' + esc(b.mailOrder) + '<br>' + esc(b.addr) + ' · ' + esc(b.phone) + ' · ' + esc(b.email) + '</p>';
    }
    if (tab === 'privacy') {
      return '<h3>개인정보처리방침</h3>' +
        '<p class="pol-lead">' + esc(b.company) + '은(는) 주문·발주·통관을 위해 아래와 같이 개인정보를 수집·이용합니다.</p>' +
        '<h4>1. 수집하는 개인정보 항목</h4><p>주문자명, 연락처, 우편번호·배송 주소, <b>개인통관고유부호(P+12자리)</b>, 입금자명, 이메일(선택), 배송 메모, 주문 상품, 결제수단·결제 승인번호·결제 내역 (카드번호·계좌번호 등 결제 정보는 결제대행사가 직접 처리하며 판매자는 보관하지 않습니다)</p>' +
        '<h4>2. 수집·이용 목적</h4><p>① 주문 접수·결제 및 입금 확인 ② 해외 구매대행(테무) 발주 및 세관 통관 ③ 상품 배송 및 송장 안내 ④ 주문 조회·고객 상담·교환/환불 처리 ⑤ 세무·회계 정산 ⑥ 신용카드·간편결제 승인 및 취소 처리</p>' +
        '<h4>3. 보유 및 이용 기간</h4><p>목적 달성 시 지체 없이 파기합니다. 다만 전자상거래법 등 관계 법령에 따라 계약·대금결제·공급 기록은 5년, 소비자 불만·분쟁 처리 기록은 3년 보관합니다. 개인통관고유부호는 통관·배송 완료 후 정산에 필요한 기간이 지나면 파기합니다.</p>' +
        '<h4>4. 제3자 제공·처리 위탁</h4><p>주문 이행을 위해 ① 해외 판매처(테무 등)에 배송지·연락처·수령인명·개인통관고유부호를 제공하고, ② 관세청 유니패스 등 통관 기관에 통관 정보를 제출하며, ③ 택배사에 배송지 정보를 제공합니다. 결제 서비스 제공을 위해 ④ 결제대행사 <b>㈜포트원(PortOne)</b>에 결제 연동·결제 처리를 위탁하고, <b>㈜KG이니시스</b>에 신용카드 승인·매입·취소에 필요한 주문 정보(주문번호, 상품명, 결제 금액, 구매자 성명·연락처·이메일)를 제공합니다. 그 밖의 제3자에게는 법령에 근거하지 않는 한 제공하지 않습니다.</p>' +
        '<h4>5. 정보주체의 권리</h4><p>이용자는 언제든지 본인의 개인정보 조회·정정·삭제·처리정지를 요청할 수 있습니다. 주문 조회 화면에서 진행 상태를 확인하실 수 있으며, 정정·삭제는 고객센터(' + esc(b.email || b.phone) + ')로 요청해 주세요.</p>' +
        '<h4>6. 파기 방법</h4><p>전자적 파일은 복구할 수 없는 방법으로 삭제하고, 종이 문서는 분쇄합니다.</p>' +
        '<h4>7. 안전성 확보 조치</h4><p>주문 정보는 암호화된 통신(HTTPS)으로 전송되며, 관리자 비밀번호로만 열람할 수 있습니다.</p>' +
        '<h4>8. 개인정보 보호책임자</h4><p>' + esc(b.company) + ' 대표 ' + esc(b.rep) + ' · ' + esc(b.email) + ' · ' + esc(b.phone) + '</p>' +
        '<p class="pol-meta">시행일: 2026년 12월 24일</p>';
    }
    if (tab === 'refund') {
      return '<h3>해외직구 교환/환불 규정</h3>' +
        '<p class="pol-lead">본 사이트의 상품은 해외 구매대행(직배송) 상품입니다. 아래 기준을 꼭 확인해 주세요.</p>' +
        '<h4>1. 배송 기간</h4><p>해외 직배송(구매대행) 상품으로 <b>평균 5~10일(영업일 기준)</b> 소요됩니다. 통관·현지 출고 상황에 따라 추가로 지연될 수 있습니다.</p>' +
        '<h4>2. 개인통관고유부호 필수</h4><p>세관 통관을 위해 <b>P로 시작하는 13자리(P + 숫자 12자리)</b> 개인통관고유부호가 반드시 필요합니다. 관세청 유니패스(<a href="' + UNIPASS + '" target="_blank" rel="noopener">발급 바로가기</a>)에서 무료로 발급받을 수 있으며, 입력 오류로 인한 통관 지연·반송은 구매자 부담입니다. <b>1회 미화 150달러 이하 자가사용 목적</b>의 해외 직배송은 관·부가세가 면제됩니다.</p>' +
        '<h4>3. 취소</h4><p><b>통관 진행 전까지는 취소가 가능합니다.</b> 주문 조회 화면에서 상태가 <b>입금대기·입금확인</b>인 경우 고객센터로 취소를 요청해 주세요. 이미 해외 발주·통관이 진행된 주문은 취소가 어려울 수 있습니다. 신용카드·간편결제로 결제하신 주문은 취소 요청 확인 후 결제 승인 취소(또는 부분취소)로 처리해 드립니다.</p>' +
        '<h4>4. 단순 변심 반품</h4><p>통관·발송 후 단순 변심으로 반품하시는 경우 <b>현지 발송 및 통관 진행 후 단순 변심 반품 시 왕복 해외 배송비 15,000원(편도 7,500원)과 관부과세를 환불 금액에서 차감</b>합니다(구매자 부담). 상품 수령 후 7일 이내에 고객센터로 접수해 주세요. 개봉·사용으로 가치가 감소한 상품, 주소·통관부호 오기로 반송된 상품은 반품이 제한될 수 있습니다.</p>' +
        '<h4>5. 오배송·파손·불량</h4><p><b>사진 확인 후 무료로 교환 또는 환불</b>해 드립니다. 상품 수령 즉시 사진을 촬영해 고객센터로 연락해 주세요.</p>' +
        '<h4>6. 청약철회 제한 안내 (해외 구매대행)</h4><p>본 사이트의 상품은 주문 후 해외 판매처에 즉시 발주가 진행되는 <b>해외 구매대행 상품</b>으로, 「전자상거래 등에서의 소비자보호에 관한 법률」 제17조 제2항에 따라 <b>청약철회가 제한</b>될 수 있습니다. 다만 <b>상품이 표시·광고의 내용과 다르거나 계약 내용과 다르게 이행된 경우</b>에는 상품을 수령한 날부터 3개월 이내, 그 사실을 안 날 또는 알 수 있었던 날부터 30일 이내에 청약철회를 요청하실 수 있으며, 이 경우 교환·환불 비용은 판매자가 부담합니다.</p>' +
        '<h4>7. 수입신고필증·통관 안내</h4><p>상품은 세관 통관을 거쳐 구매자님 명의의 개인통관고유부호로 수입신고가 처리됩니다. 통관 완료 후 관세청 유니패스(<a href="' + UNIPASS + '" target="_blank" rel="noopener">unipass.customs.go.kr</a>)에서 본인 명의로 수입신고 수리 내역(수입신고필증)을 조회하실 수 있으며, 필요하신 경우 고객센터로 요청해 주시면 판매자가 확인한 통관 내역을 안내해 드립니다.</p>' +
        '<h4>8. 정품·가품 보상 안내</h4><p>본 사이트는 해외 판매처가 정품으로 등록·판매하는 상품만 취급합니다. 수령하신 상품이 <b>정품이 아니거나(가품), 주문한 상품·옵션과 다른 상품</b>인 경우 수령일부터 30일 이내에 사진 등 증빙을 첨부해 고객센터로 알려 주시면 <b>결제 금액 전액 환불 또는 교환</b>으로 보상해 드리며, 반품·회수에 드는 비용은 판매자가 부담합니다.</p>' +
        '<h4>9. 환불 처리</h4><p><b>신용카드·간편결제</b>로 결제하신 경우 결제 <b>승인 취소</b> 또는 환불 금액에 대한 <b>부분취소</b>로 처리해 드립니다. 카드사·결제수단의 매입취소 처리 기간에 따라 <b>영업일 기준 3~5일</b>이 소요될 수 있으며, 카드 결제일과 취소 반영일이 다르면 청구서에 환불이 다음 달에 표시될 수 있습니다. <b>가상계좌·무통장 입금</b>으로 결제하신 경우에는 반품 상품 확인 후 3영업일 이내 환불 계좌로 입금해 드립니다. (왕복 해외 배송비 15,000원·관부과세 공제 후)</p>' +
        '<p class="pol-meta">문의: ' + esc(b.email) + ' · ' + esc(b.phone) + ' (' + esc(b.hours) + ')</p>';
    }
    return '<h3>자주 묻는 질문 (FAQ)</h3>' +
      faq('Q. 배송은 얼마나 걸리나요?', '해외 직배송(구매대행) 상품으로 <b>평균 5~10일(영업일 기준)</b> 소요됩니다. 입금 확인 후 해외 발주가 진행되며, 통관·현지 출고 상황에 따라 더 걸릴 수 있습니다. 진행 상태는 <a href="orders.html">주문 조회</a>에서 확인하실 수 있습니다.') +
      faq('Q. 개인통관고유부호는 어떻게 발급받나요?', '관세청 유니패스(<a href="' + UNIPASS + '" target="_blank" rel="noopener">unipass.customs.go.kr</a>)에서 본인 인증 후 무료로 발급받을 수 있습니다. <b>P로 시작하는 13자리(P + 숫자 12자리)</b>이며, 주문서에 정확히 입력해 주세요. 잘못 입력하셨다면 입금 확인 전 고객센터로 알려 주세요.') +
      faq('Q. 입금 확인은 얼마나 걸리나요?', '평일 오후 2시 이전 입금 확인 시 당일 확인·발주 준비를 시작합니다. 이후 입금은 다음 영업일에 확인됩니다. 입금자명이 주문자명과 다르면 확인이 늦어질 수 있으니 <b>입금자명을 주문자명과 동일하게</b> 입금해 주세요.') +
      faq('Q. 불량·파손·오배송은 어떻게 처리되나요?', '상품 수령 즉시 사진을 촬영해 고객센터로 보내주시면 <b>사진 확인 후 무료로 교환 또는 환불</b>해 드립니다. 단순 변심 반품은 현지 발송·통관 진행 후 왕복 해외 배송비 15,000원과 관부과세가 차감됩니다.') +
      faq('Q. 묶음 배송 되나요?', '한 주문에 담긴 여러 상품은 가능한 한 함께 해외 발주합니다. 다만 해외 판매처 사정에 따라 나뉘어 발송될 수 있으며, 분할 발송 시에도 추가 배송비는 없습니다.') +
      faq('Q. 주문 상태와 송장번호는 어디서 보나요?', '<a href="orders.html">주문 조회</a>에서 <b>주문번호 + 연락처</b>를 입력하시면 입금대기 → 입금확인 → 발주완료 → 배송중 → 완료 상태와 택배사·송장번호를 확인하실 수 있습니다.');
  }

  function faq(q, a) {
    return '<div class="pol-faq"><p class="pol-q">' + q + '</p><p class="pol-a">' + a + '</p></div>';
  }

  var TABS = [
    ['terms', '이용약관'],
    ['privacy', '개인정보처리방침'],
    ['refund', '해외직구 교환/환불'],
    ['faq', 'FAQ']
  ];

  function build(tab) {
    var b = bizInfo();
    var modal = document.createElement('div');
    modal.id = MODAL_ID;
    modal.className = 'pol-modal';
    modal.innerHTML =
      '<div class="pol-backdrop" data-pol-close></div>' +
      '<div class="pol-dialog" role="dialog" aria-modal="true" aria-label="이용약관 및 정책">' +
      '  <div class="pol-head">' +
      '    <div class="pol-tabs">' + TABS.map(function (t) {
            return '<button type="button" data-pol-tab="' + t[0] + '" class="' + (t[0] === tab ? 'active' : '') + '">' + t[1] + '</button>';
          }).join('') + '</div>' +
      '    <button type="button" class="pol-close" data-pol-close aria-label="닫기">×</button>' +
      '  </div>' +
      '  <div class="pol-body" id="pol-body">' + content(tab, b) + '</div>' +
      '</div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-pol-close]')) return close();
      var t = e.target.closest('[data-pol-tab]');
      if (t) {
        modal.querySelectorAll('[data-pol-tab]').forEach(function (x) { x.classList.toggle('active', x === t); });
        document.getElementById('pol-body').innerHTML = content(t.dataset.polTab, bizInfo());
        document.getElementById('pol-body').scrollTop = 0;
      }
    });
    return modal;
  }

  function open(tab) {
    tab = tab || 'terms';
    var modal = document.getElementById(MODAL_ID) || build(tab);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    return modal;
  }
  function close() {
    var modal = document.getElementById(MODAL_ID);
    if (modal) modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest('[data-policy]');
    if (link) { e.preventDefault(); open(link.dataset.policy); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  window.ShopPolicy = { open: open, close: close };
})();
