# 미수금 (시험판) — 2026-12-31

- 시험 화면: `misugeum.html` → https://bluemankyh-hash.github.io/naeup/misugeum.html
- 앱에 붙일 부분: `misugeum_src/module.html` ([§43])
- **상태: 시험 중. 부장님이 "완성"이라고 하기 전에는 `index.html`에 넣지 않는다.**

## 시험판의 원칙
- 로그인·구글 시트 연결 없음. 기록은 그 휴대폰 브라우저 안(`misugeum_data`, `misugeum_done`, `misugeum_manual`)에만 남는다.
- 앱이 쓰는 저장 칸(`completed_deposits_v1`, `my_work_manual_deposits_v1`)은 읽지도 쓰지도 않는다.
- 폴더 주소(`/misugeum/`)로 옮기지 않는다. `sw.js`가 `/`로 끝나는 주소를 앱 첫 화면으로 보관해서 실제 앱 화면이 바뀔 수 있다.
- 거래처·금액 같은 실제 자료는 이 저장소에 올리지 않는다(공개 저장소).

## 나중에 앱에 붙이는 순서
1. `index.html`의 마지막 `</body>` 바로 앞에 `module.html` 내용을 그대로 넣는다.
2. `getMergedUnpaidDeposits()`의 `list.push({...})`에 `paidDate: item.paidDate || '',`를 넣는다(입금일이 빠져 있어 '들어온 돈'에 날짜가 안 나옴).
3. 같은 함수의 `if (completedMap[itemId]) st = '입금완료';`를 `if (completedMap[itemId] && !item.rowIndex) st = '입금완료';`로 바꾼다(시트에서 미입금으로 되돌려도 그 휴대폰에서는 계속 완료로 보이던 문제).
4. `APP_BUILD`와 `version.json`을 새 시각으로 같이 바꾼다.
- 서버(Code.gs)와 시트 칸은 바꾸지 않는다. 쓰는 기능: `syncDepositDirectV2`, `applyBankDepositBackend`, `handleAction(saveDepositProgress)`.

## 저장 방식
- 홈택스에서 넣은 계산서 ID: `DEP_HT_` + 승인번호(같은 승인번호는 한 번만).
- 계산서별 예정일·사유: '입금진행' 진행기록에 `[발행일 건]` 표시를 붙여 저장. 표시가 없는 예전 기록은 그 업체 전체에 적용.
- 같은 업체가 같은 날 발행한 계산서 두 장은 예정일·사유를 함께 쓴다.

## 검증 (휴대폰 320·360·375·390·430px)
- 홈택스 실제 파일 6개 158건: 파일의 총합계와 읽은 합계가 원 단위까지 같음.
- 휴대폰 시험 69가지, 앱에 붙인 것으로 가정한 시험 25가지 통과.
- 못 한 것: 실제 아이폰 사파리, 로그인한 실제 앱.
