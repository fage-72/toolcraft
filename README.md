# TOOLCRAFT — 툴크래프트

공구·DIY 셀렉트샵 개인 쇼핑몰 사이트입니다.
순수 정적 사이트(HTML/CSS/JS)라 **GitHub Pages**에서 바로 동작하며, 상품과 상점 정보는 JSON 파일로 분리되어 있어 코드를 몰라도 직접 수정할 수 있습니다.

- 배포 주소: https://toolcraftmall.com/ (기본 GitHub Pages 주소: https://fage-72.github.io/toolcraft/ → 301)
- 저장소: https://github.com/fage-72/toolcraft
- 로컬 미리보기: 저장소 폴더에서 `python3 -m http.server 8000` 후 `http://localhost:8000` 접속
  (JSON을 불러오는 방식이라 `file://`로 열면 상품이 보이지 않습니다.)

---

## 1. 폴더 구조

```
.
├─ index.html              메인 (히어로 + 카테고리 탭 + 상품 목록)
├─ product.html            상품 상세 (?id=상품ID)
├─ checkout.html           주문서 작성 + 무통장 입금 안내
├─ admin.html              관리자 도구 (판매가·원가·마진 편집 → JSON 내려받기)
├─ data/
│  ├─ products.json        ★ 상품 데이터 (이름, 가격, 옵션, 이미지, 후기 등)
│  └─ site-config.json     ★ 상점 설정 (브랜드, 계좌, 배송비, 사업자 정보, 문의 채널)
└─ assets/
   ├─ css/style.css        공용 스타일
   ├─ js/                  app.js(공용), home.js, product.js, checkout.js, admin.js
   └─ products/<상품ID>/   상품 이미지
```

---

## 2. 자주 하는 수정

### ① 입금 계좌 · 사업자 정보 · 문의 채널 바꾸기 — `data/site-config.json`

| 항목 | 설명 |
|---|---|
| `bankAccount.bank` / `number` / `holder` | 주문서와 푸터에 표시되는 입금 계좌 |
| `shipping.fee` / `freeThreshold` | 기본 배송비 / 무료배송 기준 금액(원) |
| `contact.kakaoUrl` | 카카오톡 채널 주소 (예: `https://pf.kakao.com/_xxxx`) |
| `contact.phone` / `email` / `hours` | 고객센터 안내 |
| `order.smsNumber` | 주문 완료 화면의 "문자로 보내기"에 연결되는 번호 |
| `business.*` | 푸터에 표시되는 상호 · 대표 · 사업자등록번호 · 통신판매업신고 · 주소 · 전화 · 이메일 |
| `brand.*` | 상호/브랜드명, 문구, 히어로 이미지·제목 |
| `brand.announcement` | 상단 검은 띠 공지 문구 |

> 현재 입금 계좌(신한은행 110-178-611782 · 예금주 이장희)와 사업자 정보(돈 프리미어 · 756-40-01016)는 실제 정보로 반영되어 있습니다. 정보가 바뀌면 위 항목을 수정하세요.

### ② 상품·가격 바꾸기 — `data/products.json`

`products` 배열에서 상품 하나를 통째로 추가/복제/삭제하면 됩니다. 주요 필드:

| 필드 | 의미 |
|---|---|
| `id` | 상품 주소에 쓰는 영문 ID (예: `cordless-driver-3-6v`) — 겹치지 않게 |
| `category` | `measure` · `power` · `site` · `hand` · `electro` · `clean` 중 하나 |
| `name` / `subtitle` | 상품명 / 한 줄 소개 |
| `price` / `originalPrice` | 판매가 / 정가(취소선 표시용, 없으면 지워도 됨) |
| `costPrice` | 매입 원가 — **사이트에는 표시되지 않고 `admin.html` 마진 계산에만 사용** |
| `rating` / `reviewCount` / `soldCount` | 평점 / 리뷰 수 / 판매량 문구 |
| `summary` / `highlights` | 상세페이지 한 줄 요약(문단) / 핵심 포인트 목록 |
| `info` | 상세 스펙 표: `[{"label":"소재","value":"..."}]` 형식 |
| `optionLabel` / `options` | 옵션 제목(예: 구성·길이·사이즈) / 옵션 목록 |
| `images` | 대표·갤러리 이미지 경로 목록 (첫 번째가 대표 이미지) |
| `detailImages` | 상세페이지 하단 "상세 이미지" 갤러리 경로 목록 |
| `reviews` | 후기 목록: `[{"author":"구매자 A","rating":5,"text":"..."}]` |

카테고리를 새로 만들려면 `categories` 배열에 `{"id":"...","name":"..."}`를 추가하세요.

### ③ 판매가·마진 한눈에 보기 — `admin.html`

- 원가·정가·판매가를 고치면 할인율·마진(원/%)이 바로 계산됩니다.
- 수정 후 **products.json 내려받기** → 저장소의 `data/products.json`에 덮어쓰기 → 커밋/푸시.

---

## 3. 커스텀 도메인 연결 (예: `toolcraft.kr`)

1. 도메인 구입 (가비아·카페24·Cloudflare 등).
2. 저장소 루트에 `CNAME` 파일을 만들고 도메인만 한 줄 적기 (예: `shop.toolcraft.kr`).
3. DNS 관리에서 `CNAME` 레코드 `shop` → `fage-72.github.io` 추가 (루트 도메인은 A 레코드 4개: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`).
4. GitHub 저장소 → Settings → Pages → Custom domain 입력 후 Save, **Enforce HTTPS** 체크.
5. 연결 후 `data/site-config.json`의 `links.customDomain`에 주소를 적어 두세요.

---

## 4. 운영 전 체크리스트

- [ ] `site-config.json`의 `bankAccount` · `business` · `contact` · `order.smsNumber` 실제 값 입력
- [ ] `contact.kakaoUrl`에 카카오톡 채널 주소 입력 (없으면 빈 문자열 유지)
- [ ] 상품 가격·재고·배송 정책 최종 확인
- [ ] `data/*.json`은 공개 파일이라 `costPrice`(매입가)는 화면에는 안 나오지만 파일을 열면 보입니다. 원가를 완전히 숨기려면 비공개 관리표로 옮기는 편이 안전합니다.

---

## 5. 상품 출처 (테무 리뷰·평점 기준 선별)

모든 상품은 테무(Temu) 검색에서 평점 4.7 이상·리뷰가 많은 상품을 골라, 한글 상품명·옵션·후기 요약으로 재구성했습니다.
`products.json`의 `temuId` / `temuUrl`에 원본 상품 링크가 남아 있습니다.

---

## 6. 주문·발주·송장 자동 관리 시스템 (2026-12-24 추가)

무통장 입금 주문이 **자동으로 DB에 저장**되고, 사장님이 관리자 화면에서 입금확인 → 테무 발주 → 송장 입력까지 처리하면 고객이 주문 조회 화면에서 진행 상태와 송장번호를 직접 확인할 수 있습니다. **추가 비용 0원**(Cloudflare Worker + D1 무료 플랜)입니다.

| 화면 | 주소 | 설명 |
|---|---|---|
| 주문서 | `checkout.html` | 개인통관고유부호(P+12자리) 필수 입력 → 주문 DB 저장 → 주문번호·입금 계좌 안내 |
| 주문 조회 | `orders.html` | 주문번호 + 연락처로 진행 상태(입금대기→입금확인→발주완료→배송중→완료)와 송장번호 확인 |
| 관리자 | `admin.html` | **[실시간 주문·발주 관리]** 탭 — 주문 목록·상태 변경·[테무 발주 열기]·[배송지·통관부호 복사]·테무 주문번호/택배사/송장번호/메모 저장·세무·정산 CSV 다운로드 |

- **API**: `https://orders-api.shootjh.workers.dev` (Cloudflare Worker `orders-api` + D1 `orders-api`, 두 사이트가 `site` 값으로 구분되어 한 DB에 저장됩니다)
- **API 키/비밀번호**: 관리자 비밀번호는 Worker 시크릿 `ADMIN_KEY`에 저장되어 있습니다(보고서 참고). 변경은 Worker 시크릿에서.
- **프론트 설정**: `assets/js/orders-api.js`의 `SITE`(사이트 구분)만 사이트별로 다릅니다.
- **주문번호**: `{사이트코드}-YYMMDD-XXXX` (예: 의류 `MA-…`, 공구 `TC-…`)
- **CSV 구성**: 주문번호, 사이트, 주문일시, 고객명, 연락처, 상품, 판매가(상품금액), 배송비, 총결제금액, 테무매입원가, 대행수수료(부가세과세표준), 상태, 테무주문번호, 택배사, 송장번호, 관리자메모
- **대행수수료(마진)** = 상품 판매금액 − 테무 매입원가 (배송비 제외)

---

## 7. 기술자 찾기 · 도와주세요 게시판 (2026-12-24 추가)

시공이 필요한 고객과 기술자(시공자)가 직접 글을 남기는 커뮤니티 게시판입니다. 주문 시스템과 같은 **Cloudflare Worker(`orders-api`) + D1**을 쓰므로 추가 비용이 없습니다.

| 화면 | 주소 | 설명 |
|---|---|---|
| 게시판 | `board.html` | 카테고리 탭(`전체`/`기술자 찾기`/`도와주세요`/`기술자 등록(PR)`), 분야·지역·상태 필터, 검색, 글쓰기/상세 모달(본문·연락 수단·댓글·완료 처리·수정·삭제) |
| 관리자 | `admin.html` | **[🛠️ 게시판 관리]** 탭 — 게시글 마감(`모집중`↔`해결완료`)·삭제, 댓글 보기·삭제 (관리자 로그인 후) |
| 진입 링크 | 모든 페이지 | 공통 헤더 내비 `기술자 찾기·도와주세요`, 푸터 링크, 메인(`index.html`) 배너 |

- **API** (`https://orders-api.shootjh.workers.dev`, CORS 허용):
  - `GET /board/posts?category=&field=&region=&status=&q=&limit=&offset=` 목록(공지 고정 후 최신순, 요약만 반환)
  - `GET /board/posts/{id}` 상세 + 댓글 목록(조회수 +1)
  - `POST /board/posts` 글 등록 (`category`, `field`, `region`, `title`, `author`, `contact`(선택), `content`, `password` 4자 이상)
  - `PATCH /board/posts/{id}` 상태 변경(`모집중`↔`해결완료`)·내용 수정 — 비밀번호 또는 `X-Admin-Key`
  - `DELETE /board/posts/{id}` 글 삭제(댓글 함께 삭제) — 비밀번호 또는 `X-Admin-Key`
  - `POST /board/posts/{id}/comments` 댓글 등록 / `DELETE /board/comments/{id}` 댓글 삭제 — 비밀번호 또는 `X-Admin-Key`
- **안전장치**: 비밀번호는 SHA-256(무작위 salt) 해시로만 저장, IP 기준 요청 제한(글 10건/10분·댓글 30건/10분, 관리자 키는 예외), 입력 길이 제한(제목 80·작성자 30·연락 80·내용 5000·댓글 1000자), 링크 개수 제한, 프론트 전 구간 HTML 이스케이프(XSS 방지).
- **초기 콘텐츠**: `work/orders-api/seed_board.py` (공지 1건 + `도와주세요` 공구 활용 팁 2건, 제목 기준 멱등). 시드 글은 `SEED_PW` 비밀번호로도, 관리자 화면에서도 관리할 수 있습니다.
- **DB 테이블**: `board_posts`, `board_comments` (`work/orders-api/schema.sql`).
- **직거래 면책 고지**: 게시판 상단에 고정 표시(툴크래프트는 정보 공유 공간만 제공, 직거래·시공·결제 책임은 당사자, 개인정보 노출 주의).
