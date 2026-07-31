# Pikachu Plush Archive

피카츄 인형을 이미지 중심으로 기록하고 검색하는 아카이브입니다. 이 프로젝트는 Vercel에서 바로 인식할 수 있는 표준 Next.js 앱이며, 전체 좋아요 수는 Neon Postgres에 저장됩니다.

## 로컬에서 실행하기

필요한 환경:

- Node.js 22 이상
- npm
- Neon Postgres 데이터베이스

```bash
npm install
cp .env.example .env.local
npm run dev
```

`.env.local`의 `DATABASE_URL`을 Neon에서 발급받은 연결 문자열로 바꿔주세요.

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
```

브라우저에서 `http://localhost:3000`을 열면 됩니다. 좋아요 테이블은 `/api/likes`가 처음 호출될 때 자동으로 생성됩니다.

## Vercel에 배포하기

1. 이 폴더의 파일을 GitHub 저장소에 올립니다.
2. Vercel에서 **Add New → Project**를 선택하고 저장소를 가져옵니다.
3. Framework Preset이 **Next.js**인지 확인합니다.
4. Vercel 프로젝트의 Storage 또는 Marketplace에서 Neon을 연결합니다.
5. 프로젝트 환경 변수에 `DATABASE_URL`이 등록됐는지 확인합니다.
6. Deploy를 누릅니다. Neon을 배포 뒤에 연결했다면 한 번 Redeploy 합니다.

별도의 `vercel.json`이나 빌드 명령 설정은 필요하지 않습니다.

## 인형 정보 추가하기

인형 데이터는 `data/plushies.json`에 추가합니다.

```json
{
  "id": "airport-pikachu",
  "name": "피카츄 공항 버전",
  "year": 2025,
  "series": "마스코트 키링",
  "size": "약 13cm",
  "region": "한국",
  "price": 25000,
  "images": [
    "images/airport-pikachu-01.jpg",
    "images/airport-pikachu-02.jpg"
  ],
  "link": "https://example.com",
  "tags": ["공항", "피카츄", "키링"]
}
```

이미지 파일은 `public/images` 폴더에 넣습니다. 이미지가 여러 장이면 `images` 배열에 파일명을 순서대로 추가하면 모달의 좌우 화살표로 넘겨볼 수 있습니다.

`id`는 좋아요 데이터의 기준값입니다. 이미 공개한 상품의 `id`를 바꾸면 이전 좋아요와 연결되지 않으므로 그대로 유지하세요.

## 좋아요 저장 방식

- 전체 좋아요 수: Neon Postgres에 저장
- 현재 브라우저에서 눌렀는지 여부: 브라우저의 로컬 저장소에 저장
- 로그인: 필요 없음

`DATABASE_URL`이 없으면 사이트 화면은 열리지만 전체 좋아요 API는 사용할 수 없습니다.
