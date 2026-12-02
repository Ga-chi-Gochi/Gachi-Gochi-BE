window.SITE = {
  title: "봉그깅 사진 중복 확인 테스트",
  subtitle: "SHA-256 + 인지 해시(dHash·pHash) 시험 기록",
  key: "notes-bongging-image-hash",
  crumb: "가치고치 백엔드 · 2026-12-02",
  intro: "봉그깅 인증 사진을 <b>다시 쓰는 악용</b>을 서버에서 어떻게 막는지, 어떤 사진으로 어떻게 시험했는지 정리했어요. 코드: <code>supabase/functions/_shared/image-hash.ts</code> · PR #5",
  kpis: [
    { v: "86%", label: "다시 쓴 사진 잡은 비율 (644쌍)", hl: true },
    { v: "0건", label: "다른 사진을 잘못 잡은 수 (1,035쌍)" },
    { v: "46장", label: "시험한 실제 쓰레기 사진" },
    { v: "약 0.1초", label: "사진 한 장 지문 계산 (앱이 줄인 사진)" },
  ],
  home: `<div class="rule"><span class="label">한 줄 요약</span>
  ① <b>똑같은 파일</b>은 SHA-256으로 막고(다른 사용자 것도), ② <b>다시 저장·축소·캡처·회전한 사진</b>은 인지 해시(dHash·pHash)로 찾아요.
  ②는 처음에는 <b>막지 않고 기록에 표시만</b> 해요. 운영 서버에 2026-12-02 적용했어요.</div>`,
};
window.PAGES = window.PAGES || [];

PAGES.push({
  id: "summary",
  title: "한눈에 보기",
  group: "결론",
  icon: "🧭",
  updated: "2026-12-02",
  tagline: "같은 파일은 막고, 비슷한 사진은 표시해요. 다른 사진을 잘못 잡은 경우는 시험에서 0건이었어요.",
  sections: [
    {
      h: "1. 서버가 사진을 받으면",
      type: "steps",
      items: [
        { t: "같은 파일인지 (SHA-256)", d: "파일 내용이 1바이트라도 같으면 같은 지문. <b>모든 사용자</b>의 이전 사진과 비교해서 같으면 <code>409 DUPLICATE_IMAGE</code>" },
        { t: "오늘 횟수", d: "하루 성공 5번 · 시도 20번 (원래 있던 규칙)" },
        { t: "비슷한 사진인지 (인지 해시)", d: "생김새 지문 dHash·pHash로 이전 사진과 비교. 비슷하면 기록에 <code>similar_to</code>로 표시 (지금은 막지 않음)" },
        { t: "Gemini 판별 → 저장 → 보상", d: "원래 있던 흐름 그대로" },
      ],
    },
    {
      h: "2. 무엇을 잡고 무엇을 못 잡나",
      html: `<div class="scroller"><table>
<tr><th>경우</th><th>결과</th></tr>
<tr><td>같은 파일을 그대로 다시 보냄 (나·친구)</td><td><span class="pill green">막음</span> SHA-256</td></tr>
<tr><td>다시 저장, 축소, 필터·밝기, 회전, 뒤집기, PNG 변환</td><td><span class="pill green">거의 100% 표시</span></td></tr>
<tr><td>폰 캡처 화면</td><td><span class="pill green">45/46 표시</span></td></tr>
<tr><td>가장자리 10% 자르기 / 5% 자르기</td><td><span class="pill green">46/46</span> / <span class="pill orange">32/46</span></td></tr>
<tr><td>스티커·글자 붙이기</td><td><span class="pill orange">18/46</span></td></tr>
<tr><td>한쪽만 자르기, 기울이기</td><td><span class="pill red">거의 못 잡음</span></td></tr>
<tr><td>다른 사진, 같은 장소에서 다시 찍은 사진, 쓰레기가 크게 바뀐 사진</td><td><span class="pill blue">잘못 잡은 것 0건</span></td></tr>
</table></div>
<p class="tip">👉 "그대로 또는 살짝 바꿔서 다시 쓰기"는 대부분 잡고, 정상 사진은 건드리지 않아요.</p>`,
    },
    {
      h: "3. 왜 처음에는 표시만 하나",
      html: `<div class="warn"><span class="label">⚠️ 피할 수 없는 한계</span>
구도가 완전히 같고 쓰레기만 작게(사진의 5~10%) 바뀐 사진은 <b>스티커를 붙인 같은 사진과 구별이 안 돼요.</b> 해시는 생김새만 보기 때문이에요.
시험에서 이런 사진의 절반쯤이 "비슷함"으로 표시됐어요.</div>
<div class="why">손으로 다시 찍은 진짜 사진(같은 사람이 같은 장소에서 몇 분 안에 찍은 7쌍)은 구도가 달라서 거리가 아주 멀었어요(dHash 18 이상). 그래서 실제로 억울하게 걸릴 일은 드물 것으로 보지만, 실제 사용 기록을 보고 막을지 정하려고 해요.
막으려면 <code>rewards.ts</code>의 <code>BONGGING_SIMILAR_ACTION</code>을 <code>'block'</code>으로 바꾸고 다시 배포하면 돼요.</div>`,
    },
    {
      h: "4. 관련 페이지",
      type: "links",
      items: [
        { t: "어떤 해시를 썼나", href: "#p/hashes", d: "SHA-256 · dHash · pHash, 지문 3쌍 저장 · 16쌍 비교" },
        { t: "테스트 방법", href: "#p/method", d: "사진 만들기 → 서버 코드로 비교 → DB 함수 확인 → 운영 서버 확인" },
        { t: "테스트 사진", href: "#p/photos", d: "위키미디어 쓰레기 사진 46장과 변형 예시" },
        { t: "결과", href: "#p/results", d: "기준값별 · 종류별 숫자" },
      ],
    },
  ],
});

PAGES.push({
  id: "hashes",
  title: "어떤 해시를 썼나",
  group: "방법",
  icon: "🔑",
  updated: "2026-12-02",
  tagline: "SHA-256은 '똑같은 파일', dHash·pHash는 '생김새가 비슷한 사진'을 찾아요. 둘 다 거리 기준 안이어야 비슷하다고 봐요.",
  sections: [
    {
      h: "1. 세 가지 해시",
      html: `<div class="scroller"><table>
<tr><th>해시</th><th>무엇을 보나</th><th>잡는 것</th><th>어디서</th></tr>
<tr><td><b>SHA-256</b><br><span class="sm">암호용 해시, 256비트</span></td><td>파일의 모든 바이트</td><td>똑같은 파일만. 1바이트만 달라도 완전히 다른 값</td><td>DB <code>image_sha256</code> + 인덱스로 바로 찾기</td></tr>
<tr><td><b>dHash</b><br><span class="sm">차이 해시, 64비트</span></td><td>9×8로 줄인 흑백 그림에서 옆 칸보다 밝은지</td><td>다시 저장·축소·밝기 변화</td><td rowspan="2">엣지 펑션에서 계산, DB 함수 <code>find_similar_bongging</code>으로 비교</td></tr>
<tr><td><b>pHash</b><br><span class="sm">인지 해시, 64비트</span></td><td>32×32 흑백 그림의 큰 무늬(DCT 낮은 주파수 8×8)가 중앙값보다 큰지</td><td>필터·압축·작은 변화에 강함</td></tr>
</table></div>
<div class="rule"><span class="label">비슷한 사진 기준</span>
두 지문의 <b>해밍 거리</b>(서로 다른 비트 수, 0~64)를 세서, <b>dHash ≤ 5 그리고 pHash ≤ 8</b>이면 비슷한 사진이에요.
둘 중 하나만 가까우면 비슷하다고 보지 않아요.</div>`,
    },
    {
      h: "2. 사진 한 장에 지문을 여러 개 만드는 이유",
      html: `<p>지문은 사진 <b>전체</b>의 생김새라서, 캡처 화면처럼 위아래에 띠가 붙거나 가장자리를 자르면 거리가 커져요. 그래서 "보는 범위"를 여러 개 만들어요.</p>
<div class="scroller"><table>
<tr><th>보는 범위</th><th>저장할 때</th><th>비교할 때</th><th>대비하는 경우</th></tr>
<tr><td>전체</td><td>✓</td><td>✓ (8방향)</td><td>다시 저장, 축소, 필터</td></tr>
<tr><td>검정·흰색 띠를 자른 범위</td><td>✓</td><td>✓ (8방향)</td><td>폰 캡처 화면, 사진 보기 화면</td></tr>
<tr><td>가운데 90%</td><td>✓</td><td></td><td>가장자리를 조금 잘라 다시 올린 사진</td></tr>
</table></div>
<p>새 사진은 <b>2범위 × 8방향(회전 4 × 좌우 뒤집기) = 16쌍</b>, 저장된 사진은 <b>3쌍</b>이에요. 16 × 3 = 48가지 짝 중 하나라도 기준 안이면 비슷한 사진이에요.</p>
<p class="tip">👉 회전·뒤집기는 지문을 돌려서 비교하므로 거리 0으로 잡혀요.</p>`,
    },
    {
      h: "3. 캡처 띠 자르는 규칙",
      html: `<div class="rule"><span class="label">규칙</span>
가장자리부터 "한 색 줄"(화소 75% 이상이 한 밝기 ±12 안)이 이어지는 동안 보면서, 그중 <b>마지막 검정(밝기 ≤ 40) 또는 흰색(≥ 215) 줄까지만</b> 잘라요.<br>
<span class="label">적용</span> 상태 표시줄의 시계·배터리 글자가 조금 있어도 띠로 봐요. 검정 표시줄과 흰 여백 사이 회색 경계 줄도 넘어가요.<br>
<span class="label">안 자르는 경우</span> 하늘·모래·벽처럼 중간 밝기의 매끈한 부분. 잘라 낸 뒤 남은 넓이가 원래의 20%보다 작으면 아예 자르지 않아요.</div>`,
    },
    {
      h: "4. DB에 저장하는 것",
      html: `<pre>bongging_certifications
  image_sha256   text        같은 파일 확인 (인덱스)
  dhashes        bigint[3]   [전체, 띠 자른 범위, 가운데 90%]
  phashes        bigint[3]   (같은 순서)
  similar_to     uuid        비슷하다고 본 이전 기록
  similar_dhash  smallint    그때 거리
  similar_phash  smallint</pre>
<p class="sm">비교는 DB 안의 SQL 함수 <code>find_similar_bongging</code>이 해요(<code>bit_count(a # b)</code>로 거리 계산). 엣지 펑션이 지문을 전부 가져오지 않아도 돼서 빨라요. 지금은 전부 훑는 방식이라 기록이 수십만 건이 되면 인덱스 방식으로 바꿔야 해요.</p>`,
    },
    {
      h: "5. 용어",
      type: "terms",
      items: [
        { t: "해시", d: "데이터를 정해진 길이의 짧은 값(지문)으로 바꾼 것" },
        { t: "SHA-256", d: "파일이 조금만 달라도 값이 완전히 바뀌는 암호용 해시. 같은 파일 찾기에 씀" },
        { t: "인지 해시", d: "사진의 생김새를 요약한 해시. 비슷한 사진은 비슷한 값이 나옴" },
        { t: "해밍 거리", d: "두 지문에서 서로 다른 비트 수. 0이면 같고, 다른 사진끼리는 보통 25 안팎" },
        { t: "DCT", d: "그림을 큰 무늬·작은 무늬로 나누는 계산. pHash는 큰 무늬(낮은 주파수)만 씀" },
      ],
    },
  ],
});

PAGES.push({
  id: "method",
  title: "테스트 방법",
  group: "방법",
  icon: "🧪",
  updated: "2026-12-02",
  tagline: "실제 쓰레기 사진 46장으로 '다시 쓴 사진'과 '다른 사진' 쌍을 만들고, 서버와 똑같은 코드로 거리를 쟀어요.",
  sections: [
    {
      h: "1. 순서",
      type: "steps",
      items: [
        { t: "사진 모으기", d: "위키미디어 공용 분류 <code>Litter</code>, <code>Beach_cleanups</code>에서 JPEG 46장 (긴 변 1600px). 촬영 시각·올린 사람도 기록" },
        { t: "서버가 받는 사진으로 만들기", d: "앱처럼 긴 변 1280px · JPEG 화질 70으로 줄임 = <b>원본</b>" },
        { t: "다시 쓴 사진 만들기 (막아야 함)", d: "원본마다 16가지 변형: 다시 저장, 축소, 밝기, 필터, 스티커, 자르기, 캡처, 회전, 뒤집기, PNG 등" },
        { t: "통과해야 하는 사진 만들기", d: "다른 사진끼리 모든 쌍, 같은 사람이 10분 안에 찍은 실제 사진 쌍, 배경은 같고 가운데만 다른 사진으로 바꾼 합성 사진" },
        { t: "서버 코드로 비교", d: "<code>tests/image-hash-eval.ts</code>가 <code>_shared/image-hash.ts</code>(배포된 코드와 같은 파일)로 지문을 만들고 기준값별로 셈" },
        { t: "DB 함수 확인", d: "PGlite(내장 Postgres 17)에 migration의 SQL 함수를 그대로 넣고, 1,012장 비교 결과가 TS 계산과 같은지 확인" },
        { t: "운영 서버 확인", d: "배포 뒤 익명 사용자 2명으로 실제 요청을 보내 막힘·표시를 확인" },
      ],
    },
    {
      h: "2. 쌍의 종류와 기대 결과",
      html: `<div class="scroller"><table>
<tr><th>기대</th><th>종류</th><th>쌍 수</th></tr>
<tr><td><span class="pill green">막아야 함</span></td><td>다시 저장(화질 50), 축소(1000·640px), 밝기 +15%, 필터, 스티커·글자, 가장자리 5·10% 자르기, 한쪽 10% 자르기, 캡처 화면, 회전 90·180°, 좌우 뒤집기, PNG 변환</td><td>644</td></tr>
<tr><td><span class="pill blue">통과해야 함</span></td><td>다른 사진끼리 (1,028), 같은 장소에서 다시 찍은 실제 사진 (7), 가운데 25·45%를 다른 사진으로 바꿈 (92)</td><td>1,127</td></tr>
<tr><td><span class="pill">어느 쪽이든</span></td><td>가장자리 25% 자르기, 3° 기울이기, 카메라 3·8% 이동 흉내</td><td>184</td></tr>
<tr><td><span class="pill orange">애매함</span></td><td>가운데 5·10%만 다른 사진으로 바꿈 (구도가 같고 쓰레기만 작게 바뀐 경우 흉내)</td><td>92</td></tr>
</table></div>
<p class="sm">"애매함"은 처음에 통과해야 함으로 넣었다가, 스티커 붙인 사진과 구별할 수 없다는 걸 확인하고 따로 봤어요.</p>`,
    },
    {
      h: "3. 직접 다시 돌리는 법",
      html: `<pre>cd C:/dev/gachigochi-be
# 코드로 그린 그림 테스트 7개
deno test -A --config supabase/functions/bongging/deno.json supabase/functions/_shared/image-hash.test.ts

# 실제 사진 평가 (사진 폴더에 manifest.json 필요)
deno run -A --config supabase/functions/bongging/deno.json tests/image-hash-eval.ts &lt;사진 폴더&gt;

# 다른 기준값으로 보기
MAX_D=6 MAX_P=10 deno run -A --config ... tests/image-hash-eval.ts &lt;사진 폴더&gt;</pre>
<div class="warn"><span class="label">⚠️ 사진은 레포에 없어요</span>시험 사진 46장과 변형본 약 1,000장은 용량·라이선스 때문에 레포에 올리지 않았어요. 이 문서의 예시 사진만 작게 줄여 넣었어요.</div>`,
    },
  ],
});

PAGES.push({
  id: "photos",
  title: "테스트 사진",
  group: "방법",
  icon: "🖼️",
  updated: "2026-12-02",
  tagline: "길거리·바닷가 쓰레기 사진 46장을 썼고, 한 장을 16가지로 바꿔 서버가 알아보는지 봤어요.",
  sections: [
    {
      h: "1. 사진 46장",
      html: `<img src="img/all46.jpg" alt="시험에 쓴 사진 46장" style="width:100%;border-radius:8px">
<p class="sm">위키미디어 공용 분류 Litter 23장, Beach cleanups 23장. 퍼블릭 도메인 17 · CC0 5 · CC BY-SA 21 · CC BY 3장. 출처는 맨 아래 "사진 출처"에 있어요.</p>`,
    },
    {
      h: "2. 한 장을 바꾼 예시와 거리",
      html: `<p>원본 사진 하나(<span class="sm">Basura20220312.jpg</span>)를 바꿔서 보낸 결과예요. <b>d</b> = dHash 거리, <b>p</b> = pHash 거리(가장 가까운 짝). 기준은 d ≤ 5 그리고 p ≤ 8.</p>
<div class="cards"><div class="card"><img src="img/ex00.jpg" alt="원본 (서버가 받은 사진)" style="width:100%;border-radius:6px"><b>원본 (서버가 받은 사진)</b><p>d0 p0 · <span class="pill blue">기준</span></p></div>
<div class="card"><img src="img/ex01.jpg" alt="다시 저장 (화질 50)" style="width:100%;border-radius:6px"><b>다시 저장 (화질 50)</b><p>d0 p0 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex02.jpg" alt="축소 640px" style="width:100%;border-radius:6px"><b>축소 640px</b><p>d0 p0 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex03.jpg" alt="필터 (채도·대비)" style="width:100%;border-radius:6px"><b>필터 (채도·대비)</b><p>d1 p2 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex04.jpg" alt="90° 회전" style="width:100%;border-radius:6px"><b>90° 회전</b><p>d0 p0 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex05.jpg" alt="폰 캡처 화면" style="width:100%;border-radius:6px"><b>폰 캡처 화면</b><p>d2 p2 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex06.jpg" alt="가장자리 10% 자르기" style="width:100%;border-radius:6px"><b>가장자리 10% 자르기</b><p>d0 p0 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex07.jpg" alt="가장자리 5% 자르기" style="width:100%;border-radius:6px"><b>가장자리 5% 자르기</b><p>d4 p6 · <span class="pill green">비슷함</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex08.jpg" alt="스티커·글자" style="width:100%;border-radius:6px"><b>스티커·글자</b><p>d4 p10 · <span class="pill">다름</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex09.jpg" alt="한쪽 10% 자르기" style="width:100%;border-radius:6px"><b>한쪽 10% 자르기</b><p>d13 p18 · <span class="pill">다름</span> <span class="sm">기대: 막아야 함</span></p></div>
<div class="card"><img src="img/ex10.jpg" alt="3° 기울이기" style="width:100%;border-radius:6px"><b>3° 기울이기</b><p>d8 p6 · <span class="pill">다름</span> <span class="sm">기대: 어느 쪽이든</span></p></div>
<div class="card"><img src="img/ex11.jpg" alt="가운데 5%를 다른 사진으로" style="width:100%;border-radius:6px"><b>가운데 5%를 다른 사진으로</b><p>d1 p8 · <span class="pill green">비슷함</span> <span class="sm">기대: 애매함</span></p></div>
<div class="card"><img src="img/ex12.jpg" alt="가운데 10%를 다른 사진으로" style="width:100%;border-radius:6px"><b>가운데 10%를 다른 사진으로</b><p>d3 p8 · <span class="pill green">비슷함</span> <span class="sm">기대: 애매함</span></p></div>
<div class="card"><img src="img/ex13.jpg" alt="가운데 25%를 다른 사진으로" style="width:100%;border-radius:6px"><b>가운데 25%를 다른 사진으로</b><p>d3 p12 · <span class="pill">다름</span> <span class="sm">기대: 통과해야 함</span></p></div>
<div class="card"><img src="img/ex14.jpg" alt="카메라 3% 이동 흉내" style="width:100%;border-radius:6px"><b>카메라 3% 이동 흉내</b><p>d1 p6 · <span class="pill green">비슷함</span> <span class="sm">기대: 어느 쪽이든</span></p></div></div>`,
    },
    {
      h: "3. 같은 장소에서 다시 찍은 실제 사진",
      html: `<p>같은 사람이 같은 장소에서 몇 분 안에 찍은 사진이에요. 사람 눈에는 비슷하지만 구도가 달라서 거리가 아주 멀어요. <b>잡히지 않는 게 맞아요.</b></p>
<div class="cards">
<div class="card"><img src="img/same0a.jpg" alt="" style="width:100%;border-radius:6px"><img src="img/same0b.jpg" alt="" style="width:100%;border-radius:6px;margin-top:6px"><b>바닷가 청소 (같은 날)</b><p>d26 p20 · <span class="pill blue">통과</span></p></div>
<div class="card"><img src="img/same1a.jpg" alt="" style="width:100%;border-radius:6px"><img src="img/same1b.jpg" alt="" style="width:100%;border-radius:6px;margin-top:6px"><b>버려진 책상 (같은 장소)</b><p>d29 p26 · <span class="pill blue">통과</span></p></div>
</div>`,
    },
    {
      h: "4. 사진 출처",
      html: `<details class="told"><summary>46장 출처와 라이선스 펼치기</summary><div class="tbody"><div class="scroller"><table><tr><th>파일</th><th>올린 사람</th><th>라이선스</th></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:160122-G-KL864-637_(24020134034).jpg">160122-G-KL864-637 (24020134034).jpg</a></td><td>Vanished Account Byeznhpyxeuztibuo</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:2015_ondarreta_001.JPG">2015 ondarreta 001.JPG</a></td><td>Joxemai</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:20230315_151328_Deteriorated_litter.jpg">20230315 151328 Deteriorated litter.jpg</a></td><td>Gayest Frogs</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:20230613_103616_Bus_stop_-_abandoned_bowl_and_bottles.jpg">20230613 103616 Bus stop - abandoned bowl and bottles.jpg</a></td><td>Gayest Frogs</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:2023.05.09_Recycling_From_Walking_Trail.jpg">2023.05.09 Recycling From Walking Trail.jpg</a></td><td>Itsasatire</td><td>CC0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:230126-G-DV874-1161_-_USCGC_Spencer_(WMEC_905)_participates_in_a_joint_organization_beach_clean-up.jpg">230126-G-DV874-1161 - USCGC Spencer (WMEC 905) participates in a joint organization beach clean-up.jpg</a></td><td>Noah Wulf</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:230126-G-DV874-1262_-_USCGC_Spencer_(WMEC_905)_participates_in_a_joint_organization_beach_clean-up.jpg">230126-G-DV874-1262 - USCGC Spencer (WMEC 905) participates in a joint organization beach clean-up.jpg</a></td><td>Noah Wulf</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:230126-G-DV874-1398_-_USCGC_Spencer_(WMEC_905)_participates_in_a_joint_organization_beach_clean-up.jpg">230126-G-DV874-1398 - USCGC Spencer (WMEC 905) participates in a joint organization beach clean-up.jpg</a></td><td>Noah Wulf</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:230126-G-DV874-1430_-_USCGC_Spencer_(WMEC_905)_participates_in_a_joint_organization_beach_clean-up.jpg">230126-G-DV874-1430 - USCGC Spencer (WMEC 905) participates in a joint organization beach clean-up.jpg</a></td><td>Noah Wulf</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:75014_Petite_Ceinture_Tunnel_de_Montsouris_vers_la_tranchée_d&#x27;Arcueil.jpg">75014 Petite Ceinture Tunnel de Montsouris vers la tranchée d&#x27;Arcueil.jpg</a></td><td>Boing-boing</td><td>CC BY 2.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:8TH_GRADE_STUDENTS_PICK_UP_LITTER._(FROM_THE_DOCUMERICA-1_EXHIBITION._FOR_OTHER_IMAGES_IN_THIS_ASSIGNMENT,_SEE_FICHE..._-_NARA_-_552951.jpg">8TH GRADE STUDENTS PICK UP LITTER. (FROM THE DOCUMERICA-1 EXHIBITION. FOR OTHER IMAGES IN THIS ASSIGNMENT, SEE FICHE... - NARA - 552951.jpg</a></td><td>US National Archives bot</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:A_Coast_Guard_MH-60_Jayhawk_helicopter_crew_lifting_a_net_full_of_beach_debris.jpg">A Coast Guard MH-60 Jayhawk helicopter crew lifting a net full of beach debris.jpg</a></td><td>Vanished Account Byeznhpyxeuztibuo</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:A_Sailor_collects_trash_on_the_beach.jpg">A Sailor collects trash on the beach.jpg</a></td><td>Handelsgeselschaft</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:A_man_cleaning_up_the_beach.jpg">A man cleaning up the beach.jpg</a></td><td>Rwebogora</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:A_strange_bag_(8914705066)_(2).jpg">A strange bag (8914705066) (2).jpg</a></td><td>File Upload Bot (Magnus Manske)</td><td>CC BY 2.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Abandoned_School_Desk_2.jpg">Abandoned School Desk 2.jpg</a></td><td>Noah Wulf</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Abandoned_School_Desk.jpg">Abandoned School Desk.jpg</a></td><td>Noah Wulf</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:After_party_-_после_вечеринки_(23369216404).jpg">After party - после вечеринки (23369216404).jpg</a></td><td>Спасимир</td><td>CC BY-SA 2.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Afvalstort_Weijenberg_(30942926626).jpg">Afvalstort Weijenberg (30942926626).jpg</a></td><td>Rudolphous</td><td>CC0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Afvalstort_(30729210744).jpg">Afvalstort (30729210744).jpg</a></td><td>Rudolphous</td><td>CC0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Afvalstort_(31532629096).jpg">Afvalstort (31532629096).jpg</a></td><td>Rudolphous</td><td>CC0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Aldamar_zaborra.JPG">Aldamar zaborra.JPG</a></td><td>Rotatebot</td><td>CC BY-SA 3.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Almeda_Av_Bch_58th_St_td_09_-_Rockaway_Community_Park.jpg">Almeda Av Bch 58th St td 09 - Rockaway Community Park.jpg</a></td><td>Tdorante10</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:An_Impulse_to_Tidiness?.jpg">An Impulse to Tidiness?.jpg</a></td><td>Oxyman</td><td>CC BY-SA 2.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:An_elder_getting_ready_for_beach_clean_up.jpg">An elder getting ready for beach clean up.jpg</a></td><td>Rwebogora</td><td>CC0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:At_Arucas_2022_033.jpg">At Arucas 2022 033.jpg</a></td><td>Mike Peel</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:At_Arucas_2022_034.jpg">At Arucas 2022 034.jpg</a></td><td>Mike Peel</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:BEER_CAN_FLOATING_ON_DUWAMISH_RIVER_-_NARA_-_552126.jpg">BEER CAN FLOATING ON DUWAMISH RIVER - NARA - 552126.jpg</a></td><td>US National Archives bot</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Balled_up_aluminum_foil.jpg">Balled up aluminum foil.jpg</a></td><td>Everyday English</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Balloon,_looks_like_an_octopus_or_squid_2014-01-08_12-59.jpg">Balloon, looks like an octopus or squid 2014-01-08 12-59.jpg</a></td><td>SaunieInDiego</td><td>CC BY-SA 3.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Basura20220312.jpg">Basura20220312.jpg</a></td><td>Lmalena</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:BeachTech.jpg">BeachTech.jpg</a></td><td>Kässbohrer</td><td>CC BY-SA 3.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_Cleaning_Volunteers.jpg">Beach Cleaning Volunteers.jpg</a></td><td>I Have No Authority</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_Cleanup_060302-N-9246W-0061.jpg">Beach Cleanup 060302-N-9246W-0061.jpg</a></td><td>Pmsyyz</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_LItter.jpg">Beach LItter.jpg</a></td><td>Qwexcxewq</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_clean_up_(16419859666).jpg">Beach clean up (16419859666).jpg</a></td><td>OceanAtoll</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_cleaning.jpg">Beach cleaning.jpg</a></td><td>JotaCartas</td><td>CC BY-SA 2.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_cleanup_140502-N-RI884-006.jpg">Beach cleanup 140502-N-RI884-006.jpg</a></td><td>Fæ</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_cleanup_140502-N-RI884-015.jpg">Beach cleanup 140502-N-RI884-015.jpg</a></td><td>Fæ</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach_cleanup_crew_(4908044890).jpg">Beach cleanup crew (4908044890).jpg</a></td><td>OptimusPrimeBot</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Beach-cleanup-reusable-bags-no-plastic-bags-by-ocean-blue-project.jpg">Beach-cleanup-reusable-bags-no-plastic-bags-by-ocean-blue-project.jpg</a></td><td>OceanBlueOregon</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Belait_beach_cleanup_2023_02.jpg">Belait beach cleanup 2023 02.jpg</a></td><td>Pangalau</td><td>CC BY-SA 4.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Bella_bella_Argemone_mexicana_(26356421537).jpg">Bella bella Argemone mexicana (26356421537).jpg</a></td><td>English Roger</td><td>CC BY-SA 2.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Blue_Ridge_Sailors_clean_a_beach_with_the_New_Zealand_Defence_Force_(9051205).jpg">Blue Ridge Sailors clean a beach with the New Zealand Defence Force (9051205).jpg</a></td><td>OptimusPrimeBot</td><td>Public domain</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Bonaire_Art_-_panoramio.jpg">Bonaire Art - panoramio.jpg</a></td><td>Panoramio upload bot</td><td>CC BY 3.0</td></tr><tr><td><a href="https://commons.wikimedia.org/wiki/File:Boracay_Cleanup_EMB_DENR_R6.jpg">Boracay Cleanup EMB DENR R6.jpg</a></td><td>Hariboneagle927</td><td>Public domain</td></tr></table></div></div></details>
<p class="sm">이 문서의 사진은 위키미디어 공용(commons.wikimedia.org)에서 받아 작게 줄인 것이에요. CC BY-SA 사진을 바꾼 예시(변형본)도 같은 라이선스를 따라요.</p>`,
    },
  ],
});

PAGES.push({
  id: "results",
  title: "결과",
  group: "결과",
  icon: "📊",
  updated: "2026-12-02",
  tagline: "기준 d≤5·p≤8에서 다시 쓴 사진 86%를 잡았고, 다른 사진은 하나도 잘못 잡지 않았어요. 8/12부터는 다른 사진을 잘못 잡기 시작해요.",
  sections: [
    {
      h: "1. 기준값별",
      html: `<div class="scroller"><table>
<tr><th>기준</th><th>막을 것 중 잡음 (644)</th><th>다른 사진 잘못 잡음 (1,127)</th><th>애매한 사진 표시 (92)</th></tr>
<tr><td>d≤2 · p≤4</td><td>508 (78.9%)</td><td>0</td><td>5</td></tr>
<tr><td>d≤3 · p≤6</td><td>521 (80.9%)</td><td>0</td><td>16</td></tr>
<tr><td>d≤4 · p≤8</td><td>541 (84.0%)</td><td>0</td><td>27</td></tr>
<tr><td><b>d≤5 · p≤8 (사용)</b></td><td><b>554 (86.0%)</b></td><td><b>0</b></td><td>32</td></tr>
<tr><td>d≤6 · p≤10</td><td>569 (88.4%)</td><td>0</td><td>48</td></tr>
<tr><td>d≤8 · p≤12</td><td>581 (90.2%)</td><td><span class="pill red">3</span></td><td>60</td></tr>
<tr><td>d≤10 · p≤14</td><td>587 (91.1%)</td><td><span class="pill red">9</span></td><td>71</td></tr>
</table></div>
<p class="tip">👉 5/8은 잘못 잡기 시작하는 8/12보다 한 단계 아래라 여유가 있어요.</p>
<p class="sm">"다른 사진 잘못 잡음"은 가운데 25%를 바꾼 합성 사진에서만 나왔어요. 실제 다른 사진끼리는 거리가 가장 가까워도 dHash 12 이상, pHash 16 이상이었어요.</p>`,
    },
    {
      h: "2. 종류별 (d≤5 · p≤8)",
      html: `<div class="scroller"><table>
<tr><th>종류</th><th>기대</th><th>표시됨</th><th>평균 거리</th></tr>
<tr><td>다시 저장(화질 50)</td><td>막기</td><td>46/46</td><td>d0.2 p0.1</td></tr>
<tr><td>축소 1000px / 640px</td><td>막기</td><td>46/46 / 46/46</td><td>d0.1 p0.2</td></tr>
<tr><td>밝기 +15%</td><td>막기</td><td>45/46</td><td>d0.5 p1.3</td></tr>
<tr><td>필터</td><td>막기</td><td>46/46</td><td>d0.5 p1.1</td></tr>
<tr><td>회전 90° · 180° · 좌우 뒤집기</td><td>막기</td><td>46/46 씩</td><td>d0 p0</td></tr>
<tr><td>PNG 변환</td><td>막기</td><td>46/46</td><td>d0.1 p0</td></tr>
<tr><td>가장자리 10% 자르기</td><td>막기</td><td>46/46</td><td>d0.1 p0.1</td></tr>
<tr><td>캡처 화면</td><td>막기</td><td>45/46</td><td>d0.7 p1.0</td></tr>
<tr><td>가장자리 5% 자르기</td><td>막기</td><td><span class="pill orange">32/46</span></td><td>d5.2 p4.4</td></tr>
<tr><td>스티커·글자</td><td>막기</td><td><span class="pill orange">18/46</span></td><td>d3.3 p10.9</td></tr>
<tr><td>한쪽 10% 자르기</td><td>막기</td><td><span class="pill red">0/46</span></td><td>d17.6 p17.4</td></tr>
<tr><td>다른 사진끼리</td><td>통과</td><td>0/1,028</td><td>d26.0 p26.0</td></tr>
<tr><td>같은 장소 다시 찍은 실제 사진</td><td>통과</td><td>0/7</td><td>d21.9 p26.6</td></tr>
<tr><td>가운데 25% · 45% 바꿈</td><td>통과</td><td>0/46 · 0/46</td><td>d11.0 p17.8</td></tr>
<tr><td>가운데 5% · 10% 바꿈</td><td>애매함</td><td>22/46 · 10/46</td><td>d3.2 p10.1</td></tr>
<tr><td>3° 기울이기 / 카메라 3% 이동</td><td>어느 쪽이든</td><td>10/46 / 28/46</td><td>d7.3 p6.4</td></tr>
</table></div>`,
    },
    {
      h: "3. DB 함수 · 시간",
      type: "kpis",
      html: `<p>PGlite(Postgres 17)로 SQL 함수와 TS 계산을 비교하고, 사진 크기별 지문 계산 시간을 쟀어요(내 PC 기준).</p>`,
      items: [
        { v: "1,012/1,012", label: "SQL 함수 = TS 계산 (가장 가까운 거리·기준 판정 모두)", hl: true },
        { v: "약 0.1초", label: "앱이 줄인 사진 (1280px)" },
        { v: "약 1초", label: "폰 원본 (12MP)" },
        { v: "건너뜀", label: "13MP 초과 · HEIC · WEBP → SHA-256만 확인" },
      ],
    },
    {
      h: "4. 운영 서버 확인 (2026-12-02 배포 뒤)",
      html: `<div class="scroller"><table>
<tr><th>보낸 것</th><th>결과</th></tr>
<tr><td>① 사용자 A, 새 쓰레기 사진</td><td>200 성공 (쓰레기 4종)</td></tr>
<tr><td>② 사용자 A, 같은 파일 다시</td><td><span class="pill green">409 DUPLICATE_IMAGE</span></td></tr>
<tr><td>③ 사용자 B, A와 같은 파일</td><td><span class="pill green">409 DUPLICATE_IMAGE</span> (이번에 새로 막힘)</td></tr>
<tr><td>④ 사용자 B, 다시 저장한 사진</td><td>200 성공 · 기록에 ①과 비슷함 표시 (d0 p0)</td></tr>
<tr><td>⑤ 사용자 B, 캡처 화면</td><td>200 성공 · 기록에 ①과 비슷함 표시 (d2 p2)</td></tr>
<tr><td>⑥ 다른 사진 2장</td><td>200 · 비슷함 표시 없음, 지문 3개 저장</td></tr>
</table></div>
<p class="sm">⑥의 바닷가 사진은 처음 두 번 Gemini가 응답하지 못해(503) 세 번째에 성공했어요. 해시 확인은 Gemini보다 앞 단계라 이번 변경과 관계없어요.</p>`,
    },
  ],
});

PAGES.push({
  id: "fixes",
  title: "고친 문제와 남은 일",
  group: "결과",
  icon: "🛠️",
  updated: "2026-12-02",
  tagline: "시험하면서 캡처 화면을 못 잡는 문제와 하늘·모래를 띠로 잘라 내는 문제를 찾아 고쳤어요.",
  sections: [
    {
      h: "1. 시험하면서 고친 것",
      type: "steps",
      items: [
        { n: "1차", t: "지문 하나만 저장", d: "다시 쓴 사진 65%를 잡음. <b>캡처 0/46</b>, 가장자리 자르기 거의 못 잡음" },
        { n: "2차", t: "캡처 띠 자르기를 '거의 한 색 줄'로 바꿈", d: "캡처 43/46으로 좋아졌지만, 바닷가 하늘·모래를 띠로 착각해 많게는 38%까지 잘라서 축소본을 못 잡는 사진이 생김" },
        { n: "3차", t: "지문을 여러 범위로 (전체 · 띠 자름 · 가운데 90%)", d: "어느 범위든 맞으면 같은 사진 → 81%. 가운데 80%까지 넣어도 더 좋아지지 않음" },
        { n: "4차", t: "띠는 검정·흰색만, 남은 넓이 20% 미만이면 자르지 않기", d: "매끈한 그림이 통째로 잘려 귀퉁이 8×8만 남는 문제를 코드로 그린 그림 테스트에서 발견해 고침" },
        { n: "5차", t: "검정 표시줄과 흰 여백 사이 회색 경계 줄 넘어가기", d: "캡처 45/46, 전체 86%, 다른 사진 잘못 잡음 0건 (최종)" },
      ],
    },
    {
      h: "2. 남은 한계",
      html: `<div class="warn"><span class="label">⚠️ 해시로는 어려운 것</span>
<b>한쪽만 크게 자르기, 기울이기</b>는 거의 못 잡아요. 사진 전체의 생김새가 바뀌기 때문이에요. 잡으려면 특징점 비교 같은 무거운 방법이 필요해요.<br>
<b>구도가 같고 쓰레기만 작게 바뀐 사진</b>은 스티커 붙인 사진과 구별이 안 돼요 → 그래서 처음에는 표시만.</div>
<div class="why">시험 사진의 "같은 장소에서 다시 찍은 실제 사진"은 7쌍뿐이에요. 팀이 같은 장소에서 직접 여러 장 찍어 보내면 더 확실하게 확인할 수 있어요.</div>`,
    },
    {
      h: "3. 다음에 할 일",
      type: "checklist",
      items: [
        { t: "운영 기록에서 similar_to 가 붙은 사진 살펴보기", n: "억울하게 걸린 사진이 있는지 보고 막을지 정하기" },
        { t: "같은 장소에서 직접 찍은 사진으로 추가 시험" },
        { t: "Gemini에 '실제로 찍은 사진인지' 확인 추가", n: "화면을 다시 찍은 사진·인터넷 사진 막기" },
        { t: "촬영 시각이 오늘·어제인 사진만 인정", n: "앱이 보내는 capturedAt 이용" },
        { t: "기록이 많아지면 지문 비교를 인덱스 방식으로 바꾸기" },
      ],
    },
  ],
});
