# PPT 사냥꾼 — 사이트 사본

원본: https://ppthunter.sos33377.workers.dev/ (v15.3)

## 구성
- `index.html` — 진입 페이지
- `src/` — ES 모듈 전체 (main.js 외 약 90개 파일: 상태·렌더러·레이아웃·변주·내보내기 등)
- `og-image.png` — OG 미리보기 이미지
- 외부 CDN 의존: Pretendard, Noto Sans KR, Tabler Icons, pptxgenjs (모두 CDN 로드, 별도 설치 불필요)

## 로컬 실행
ES 모듈이라 file:// 로는 안 열립니다. 아무 정적 서버로 실행:

```bash
npx serve .        # 또는
python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 접속.

## 배포 (Cloudflare Pages 추천)
1. dash.cloudflare.com → Workers & Pages → Create → Pages → Upload assets
2. 이 폴더 전체를 업로드하면 끝. (빌드 과정 없음)
GitHub Pages, Netlify, Vercel 등 어떤 정적 호스팅에도 그대로 올라갑니다.

## 수정해 둔 부분 (2곳)
1. `src/visits.js` — 방문자 카운터 네임스페이스를 `slidehunter_v5` → `slidehunter_copy_v1` 로 변경.
   원본 사이트의 방문자 수를 오염시키지 않기 위함. 원하는 이름으로 바꿔 쓰세요.
2. `src/feedback.js` — 개선요청 전송 URL(`WEBAPP_URL`)이 **원본 제작자의 Google Apps Script**를 그대로 가리키고 있습니다.
   이대로 두면 피드백이 원본 운영자에게 전송되니, 본인 Apps Script 웹앱 URL로 교체하거나 기능을 끄세요.
