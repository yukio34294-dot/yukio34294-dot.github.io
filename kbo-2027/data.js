/* 2026-12-21 기준 KBO 10개 구단 2027 예상 로스터 데이터 (research/build_data.py 자동 생성) */
window.KBO_DATA = {
 "meta": {
  "asOf": "2026-12-21",
  "title": "2027 KBO 우리 팀 예상 라인업 & 선발 로테이션 카드 빌더",
  "season": 2027,
  "positions": [
   "C",
   "1B",
   "2B",
   "3B",
   "SS",
   "LF",
   "CF",
   "RF",
   "DH"
  ],
  "posNames": {
   "C": "포수",
   "1B": "1루수",
   "2B": "2루수",
   "3B": "3루수",
   "SS": "유격수",
   "LF": "좌익수",
   "CF": "중견수",
   "RF": "우익수",
   "DH": "지명타자"
  },
  "teamOrder": [
   "KIA",
   "SAMSUNG",
   "LG",
   "DOOSAN",
   "KT",
   "SSG",
   "LOTTE",
   "HANWHA",
   "NC",
   "KIWOOM"
  ],
  "sources": [
   "kbo-dashboard.co.kr — 2026 시즌 구단별 선수 기록·포지션·투타 (2026-12-21 수집)",
   "kbonote.com — 2026~2027 KBO 스토브리그 데이터 허브 (2026-12-21 12:00 기준)",
   "kbo-dashboard.co.kr/stove-league/teams — 구단별 스토브리그 공식 발표 정리",
   "각 구단 공식 발표·KBO 공시 보도 (연합뉴스·스포츠조선·OSEN·스포티비뉴스 등)"
  ]
 },
 "teams": {
  "KIA": {
   "id": "KIA",
   "name": "KIA 타이거즈",
   "short": "KIA",
   "eng": "TIGERS",
   "colors": {
    "primary": "#EA0029",
    "dark": "#7C0016",
    "accent": "#FFD200",
    "onPrimary": "#FFFFFF",
    "onAccent": "#1A1A1A"
   },
   "result": "2026 3위 (79승 63패 2무) · 준PO 3-0 → PO 2-3",
   "comment": "홍창기 합류! 김도영과 만드는 우승 타선",
   "moves": [
    {
     "type": "in",
     "title": "홍창기 영입",
     "detail": "LG → KIA FA · 4년 최대 100억 (12.10)"
    },
    {
     "type": "keep",
     "title": "김태군·전상현 잔류",
     "detail": "김태군 3년 25억 · 전상현 비FA 4년 56억"
    },
    {
     "type": "keep",
     "title": "외국인 4인 전원 재계약",
     "detail": "네일 180만 · 올러 150만 · 카스트로 130만 · 시라카와 20만"
    },
    {
     "type": "out",
     "title": "김호령 이적",
     "detail": "KIA → 키움 FA · 4년 최대 55억 (12.20)"
    },
    {
     "type": "out",
     "title": "박민 이적",
     "detail": "홍창기 보상선수로 LG 이전 (12.18)"
    },
    {
     "type": "etc",
     "title": "상무 입대·보류 제외",
     "detail": "정해영·한재승·윤도현 상무 입대(12.7) · 김대유 등 6명 보류 제외"
    }
   ],
   "preset": {
    "comment": "홍창기 합류! 김도영과 만드는 우승 타선",
    "lineup": [
     {
      "name": "홍창기",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "박재현",
      "pos": "LF",
      "hand": "좌타"
     },
     {
      "name": "김도영",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "나성범",
      "pos": "RF",
      "hand": "좌타"
     },
     {
      "name": "카스트로",
      "pos": "1B",
      "hand": "좌타"
     },
     {
      "name": "한준수",
      "pos": "DH",
      "hand": "좌타"
     },
     {
      "name": "김태군",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "김선빈",
      "pos": "2B",
      "hand": "우타"
     },
     {
      "name": "하주석",
      "pos": "SS",
      "hand": "좌타"
     }
    ],
    "rotation": [
     {
      "name": "네일",
      "hand": "우투"
     },
     {
      "name": "올러",
      "hand": "우투"
     },
     {
      "name": "양현종",
      "hand": "좌투"
     },
     {
      "name": "황동하",
      "hand": "우투"
     },
     {
      "name": "시라카와",
      "hand": "우투"
     }
    ],
    "closer": {
     "name": "성영탁",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "조상우",
      "hand": "우투"
     },
     {
      "name": "전상현",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "홍창기",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .239 · 0홈런 · 33타점",
      "note": "LG → KIA FA (4년 최대 100억)"
     },
     {
      "name": "박재현",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .293 · 19홈런 · 69타점",
      "note": ""
     },
     {
      "name": "김도영",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .308 · 45홈런 · 118타점",
      "note": ""
     },
     {
      "name": "나성범",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .303 · 31홈런 · 97타점",
      "note": ""
     },
     {
      "name": "카스트로",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .327 · 21홈런 · 88타점",
      "note": ""
     },
     {
      "name": "한준수",
      "pos": "C",
      "hand": "좌타",
      "stat": "타율 .281 · 7홈런 · 38타점",
      "note": ""
     },
     {
      "name": "김태군",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .252 · 6홈런 · 27타점",
      "note": ""
     },
     {
      "name": "김선빈",
      "pos": "2B",
      "hand": "우타",
      "stat": "타율 .285 · 1홈런 · 50타점",
      "note": ""
     },
     {
      "name": "하주석",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .249 · 4홈런 · 22타점",
      "note": ""
     },
     {
      "name": "김규성",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .229 · 0홈런 · 27타점",
      "note": ""
     },
     {
      "name": "박정우",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .292 · 0홈런 · 17타점",
      "note": ""
     },
     {
      "name": "박상준",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .267 · 4홈런 · 13타점",
      "note": ""
     },
     {
      "name": "아데를린",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .264 · 10홈런 · 31타점",
      "note": ""
     },
     {
      "name": "변우혁",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .198 · 3홈런 · 9타점",
      "note": ""
     },
     {
      "name": "김민규",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .265 · 0홈런 · 6타점",
      "note": ""
     },
     {
      "name": "이호연",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .234 · 1홈런 · 9타점",
      "note": ""
     }
    ],
    "pitchers": [
     {
      "name": "네일",
      "hand": "우투",
      "stat": "ERA 3.49 · 13승 7패 · 156탈삼진",
      "note": ""
     },
     {
      "name": "올러",
      "hand": "우투",
      "stat": "ERA 3.13 · 11승 10패 · 180탈삼진",
      "note": ""
     },
     {
      "name": "양현종",
      "hand": "좌투",
      "stat": "ERA 4.19 · 12승 6패 · 85탈삼진",
      "note": ""
     },
     {
      "name": "황동하",
      "hand": "우투",
      "stat": "ERA 5.03 · 7승 6패 · 70탈삼진",
      "note": ""
     },
     {
      "name": "시라카와",
      "hand": "우투",
      "stat": "ERA 4.75 · 4승 5패 · 69탈삼진",
      "note": ""
     },
     {
      "name": "성영탁",
      "hand": "우투",
      "stat": "ERA 3.47 · 3승 3패 · 13세이브",
      "note": ""
     },
     {
      "name": "조상우",
      "hand": "우투",
      "stat": "ERA 3.29 · 8승 4패 · 21홀드",
      "note": ""
     },
     {
      "name": "전상현",
      "hand": "우투",
      "stat": "ERA 2.33 · 4승 2패 · 15홀드",
      "note": ""
     },
     {
      "name": "김태형",
      "hand": "우투",
      "stat": "ERA 4.99 · 3승 4패 · 52탈삼진",
      "note": ""
     },
     {
      "name": "이의리",
      "hand": "좌투",
      "stat": "ERA 6.68 · 3승 9패 · 6세이브",
      "note": ""
     },
     {
      "name": "김범수",
      "hand": "좌투",
      "stat": "ERA 5.63 · 1승 3패 · 13홀드",
      "note": ""
     },
     {
      "name": "최지민",
      "hand": "좌투",
      "stat": "ERA 7.36 · 1승 0패 · 30탈삼진",
      "note": ""
     },
     {
      "name": "이태양",
      "hand": "우투",
      "stat": "ERA 2.55 · 1승 0패 · 6홀드",
      "note": ""
     },
     {
      "name": "곽도규",
      "hand": "좌투",
      "stat": "ERA 2.81 · 2승 0패 · 11홀드",
      "note": ""
     }
    ]
   }
  },
  "SAMSUNG": {
   "id": "SAMSUNG",
   "name": "삼성 라이온즈",
   "short": "삼성",
   "eng": "LIONS",
   "colors": {
    "primary": "#074CA1",
    "dark": "#03295A",
    "accent": "#B8C4D0",
    "onPrimary": "#FFFFFF",
    "onAccent": "#08203D"
   },
   "result": "정규 2위 (83승 58패 3무) → 한국시리즈 우승 (4승 1패)",
   "comment": "구자욱 공백? 마타·오러클린으로 재정비",
   "moves": [
    {
     "type": "keep",
     "title": "원태인·전병우 잔류",
     "detail": "원태인 4년 최대 195억 · 전병우 4년 최대 14억"
    },
    {
     "type": "keep",
     "title": "외국인 재계약 + 마타 영입",
     "detail": "후라도 170만 · 디아즈 140만 · 브라이언 마타 90만 (12.18)"
    },
    {
     "type": "keep",
     "title": "오러클린 아시아쿼터 재계약",
     "detail": "잭 오러클린 20만 달러"
    },
    {
     "type": "out",
     "title": "구자욱 이적",
     "detail": "삼성 → SSG FA · 8년 308억 → 보상선수 박시후 영입 (12.11)"
    },
    {
     "type": "out",
     "title": "페덱 결별",
     "detail": "일본 지바 롯데로 이적"
    },
    {
     "type": "etc",
     "title": "보류 제외",
     "detail": "백정현·양현·홍원표·홍현빈"
    }
   ],
   "preset": {
    "comment": "구자욱 공백? 마타·오러클린으로 재정비",
    "lineup": [
     {
      "name": "김지찬",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "이재현",
      "pos": "SS",
      "hand": "우타"
     },
     {
      "name": "김성윤",
      "pos": "RF",
      "hand": "좌타"
     },
     {
      "name": "디아즈",
      "pos": "1B",
      "hand": "좌타"
     },
     {
      "name": "최형우",
      "pos": "DH",
      "hand": "좌타"
     },
     {
      "name": "전병우",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "박승규",
      "pos": "LF",
      "hand": "우타"
     },
     {
      "name": "강민호",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "류지혁",
      "pos": "2B",
      "hand": "좌타"
     }
    ],
    "rotation": [
     {
      "name": "후라도",
      "hand": "우투"
     },
     {
      "name": "브라이언 마타",
      "hand": "우투"
     },
     {
      "name": "원태인",
      "hand": "우투"
     },
     {
      "name": "최원태",
      "hand": "우투"
     },
     {
      "name": "오러클린",
      "hand": "좌투"
     }
    ],
    "closer": {
     "name": "김재윤",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "이승민",
      "hand": "좌투"
     },
     {
      "name": "김태훈",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "김지찬",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .315 · 0홈런 · 38타점",
      "note": ""
     },
     {
      "name": "이재현",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .222 · 17홈런 · 45타점",
      "note": ""
     },
     {
      "name": "김성윤",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .300 · 6홈런 · 54타점",
      "note": ""
     },
     {
      "name": "디아즈",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .305 · 26홈런 · 129타점",
      "note": ""
     },
     {
      "name": "최형우",
      "pos": "DH",
      "hand": "좌타",
      "stat": "타율 .301 · 18홈런 · 106타점",
      "note": ""
     },
     {
      "name": "전병우",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .238 · 12홈런 · 54타점",
      "note": ""
     },
     {
      "name": "박승규",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .265 · 13홈런 · 47타점",
      "note": ""
     },
     {
      "name": "강민호",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .267 · 13홈런 · 58타점",
      "note": ""
     },
     {
      "name": "류지혁",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .280 · 5홈런 · 60타점",
      "note": ""
     },
     {
      "name": "김영웅",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .167 · 5홈런 · 18타점",
      "note": ""
     },
     {
      "name": "김헌곤",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .294 · 2홈런 · 9타점",
      "note": ""
     },
     {
      "name": "김도환",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .234 · 3홈런 · 11타점",
      "note": ""
     },
     {
      "name": "김현준",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .212 · 0홈런 · 10타점",
      "note": ""
     },
     {
      "name": "양우현",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .173 · 1홈런 · 11타점",
      "note": ""
     },
     {
      "name": "박세혁",
      "pos": "C",
      "hand": "좌타",
      "stat": "타율 .151 · 0홈런 · 1타점",
      "note": ""
     },
     {
      "name": "박계범",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .189 · 3홈런 · 4타점",
      "note": ""
     }
    ],
    "pitchers": [
     {
      "name": "후라도",
      "hand": "우투",
      "stat": "ERA 3.54 · 9승 3패 · 98탈삼진",
      "note": ""
     },
     {
      "name": "브라이언 마타",
      "hand": "우투",
      "stat": "2027 신규 · 외국인 90만 달러",
      "note": "외국인 신규 영입 (12.18)"
     },
     {
      "name": "원태인",
      "hand": "우투",
      "stat": "ERA 4.52 · 7승 9패 · 117탈삼진",
      "note": ""
     },
     {
      "name": "최원태",
      "hand": "우투",
      "stat": "ERA 4.68 · 7승 5패 · 119탈삼진",
      "note": ""
     },
     {
      "name": "오러클린",
      "hand": "좌투",
      "stat": "ERA 4.86 · 5승 5패 · 81탈삼진",
      "note": ""
     },
     {
      "name": "김재윤",
      "hand": "우투",
      "stat": "ERA 3.22 · 7승 5패 · 35세이브",
      "note": ""
     },
     {
      "name": "이승민",
      "hand": "좌투",
      "stat": "ERA 2.65 · 6승 2패 · 23홀드",
      "note": ""
     },
     {
      "name": "김태훈",
      "hand": "우투",
      "stat": "ERA 2.48 · 2승 1패 · 8홀드",
      "note": ""
     },
     {
      "name": "양창섭",
      "hand": "우투",
      "stat": "ERA 5.00 · 8승 2패 · 72탈삼진",
      "note": ""
     },
     {
      "name": "장찬희",
      "hand": "우투",
      "stat": "ERA 4.50 · 4승 5패 · 57탈삼진",
      "note": ""
     },
     {
      "name": "배찬승",
      "hand": "좌투",
      "stat": "ERA 2.25 · 4승 2패 · 10홀드",
      "note": ""
     },
     {
      "name": "최지광",
      "hand": "우투",
      "stat": "ERA 2.45 · 4승 0패 · 8홀드",
      "note": ""
     },
     {
      "name": "임기영",
      "hand": "우언",
      "stat": "ERA 4.74 · 0승 1패 · 39탈삼진",
      "note": ""
     },
     {
      "name": "이재희",
      "hand": "우투",
      "stat": "ERA 2.25 · 1승 0패 · 15탈삼진",
      "note": ""
     },
     {
      "name": "박시후",
      "hand": "좌투",
      "stat": "ERA 6.17 · 0승 2패 · 38탈삼진",
      "note": "구자욱 FA 보상선수 (SSG → 삼성)"
     }
    ]
   }
  },
  "LG": {
   "id": "LG",
   "name": "LG 트윈스",
   "short": "LG",
   "eng": "TWINS",
   "colors": {
    "primary": "#C30452",
    "dark": "#66002A",
    "accent": "#E8E8EE",
    "onPrimary": "#FFFFFF",
    "onAccent": "#1A1A1A"
   },
   "result": "2026 4위 (78승 65패 1무) · WC 1승 → 준PO 0-3",
   "comment": "홍창기 떠난 타선, 오스틴·문보경이 이끈다",
   "moves": [
    {
     "type": "out",
     "title": "홍창기 이적",
     "detail": "LG → KIA FA · 4년 최대 100억 (12.10) → 보상선수 박민 지명 (12.18)"
    },
    {
     "type": "keep",
     "title": "외국인 재계약",
     "detail": "오스틴 200만 · 톨허스트 120만 · 케네디(아시아쿼터) 20만"
    },
    {
     "type": "in",
     "title": "트리스탄 벡 영입",
     "detail": "외국인 투수 87.8만 달러 (11.5)"
    },
    {
     "type": "in",
     "title": "김민식 영입",
     "detail": "SSG 방출 포수 영입 (11.26)"
    },
    {
     "type": "out",
     "title": "결별",
     "detail": "카라스코·웰스·치리노스 · 함덕주 등 6명 보류 제외"
    },
    {
     "type": "etc",
     "title": "박동원 FA",
     "detail": "12.21 기준 협상 중 (미계약)"
    }
   ],
   "preset": {
    "comment": "홍창기 떠난 타선, 오스틴·문보경이 이끈다",
    "lineup": [
     {
      "name": "박해민",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "신민재",
      "pos": "2B",
      "hand": "좌타"
     },
     {
      "name": "오스틴",
      "pos": "1B",
      "hand": "우타"
     },
     {
      "name": "문보경",
      "pos": "3B",
      "hand": "좌타"
     },
     {
      "name": "오지환",
      "pos": "SS",
      "hand": "좌타"
     },
     {
      "name": "송찬의",
      "pos": "LF",
      "hand": "우타"
     },
     {
      "name": "문정빈",
      "pos": "DH",
      "hand": "우타"
     },
     {
      "name": "이재원",
      "pos": "RF",
      "hand": "우타"
     },
     {
      "name": "이주헌",
      "pos": "C",
      "hand": "우타"
     }
    ],
    "rotation": [
     {
      "name": "톨허스트",
      "hand": "우투"
     },
     {
      "name": "임찬규",
      "hand": "우투"
     },
     {
      "name": "트리스탄 벡",
      "hand": "우투"
     },
     {
      "name": "송승기",
      "hand": "좌투"
     },
     {
      "name": "김진수",
      "hand": "우투"
     }
    ],
    "closer": {
     "name": "손주영",
     "hand": "좌투"
    },
    "setup": [
     {
      "name": "우강훈",
      "hand": "우언"
     },
     {
      "name": "김진성",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "박해민",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .288 · 5홈런 · 57타점",
      "note": ""
     },
     {
      "name": "신민재",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .251 · 0홈런 · 26타점",
      "note": ""
     },
     {
      "name": "오스틴",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .331 · 41홈런 · 127타점",
      "note": ""
     },
     {
      "name": "문보경",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .258 · 10홈런 · 60타점",
      "note": ""
     },
     {
      "name": "오지환",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .242 · 14홈런 · 61타점",
      "note": ""
     },
     {
      "name": "송찬의",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .274 · 16홈런 · 73타점",
      "note": ""
     },
     {
      "name": "문정빈",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .277 · 19홈런 · 66타점",
      "note": ""
     },
     {
      "name": "이재원",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .244 · 9홈런 · 27타점",
      "note": ""
     },
     {
      "name": "이주헌",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .212 · 4홈런 · 19타점",
      "note": ""
     },
     {
      "name": "구본혁",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .278 · 0홈런 · 27타점",
      "note": ""
     },
     {
      "name": "천성호",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .283 · 2홈런 · 31타점",
      "note": ""
     },
     {
      "name": "문성주",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .284 · 1홈런 · 21타점",
      "note": ""
     },
     {
      "name": "이영빈",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .200 · 1홈런 · 9타점",
      "note": ""
     },
     {
      "name": "박동원",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .225 · 14홈런 · 56타점",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     },
     {
      "name": "박민",
      "pos": "SS",
      "hand": "우타",
      "stat": "2026 KIA .192 · 3홈런",
      "note": "홍창기 FA 보상선수 (KIA → LG), 내야 전 포지션"
     },
     {
      "name": "김민식",
      "pos": "C",
      "hand": "좌타",
      "stat": "2026 SSG .143 · 14경기",
      "note": "SSG 방출 후 영입 (11.26)"
     }
    ],
    "pitchers": [
     {
      "name": "톨허스트",
      "hand": "우투",
      "stat": "ERA 4.24 · 12승 11패 · 126탈삼진",
      "note": ""
     },
     {
      "name": "임찬규",
      "hand": "우투",
      "stat": "ERA 4.46 · 15승 7패 · 102탈삼진",
      "note": ""
     },
     {
      "name": "트리스탄 벡",
      "hand": "우투",
      "stat": "2027 신규 · 외국인 87.8만 달러",
      "note": "외국인 신규 영입 (11.5)"
     },
     {
      "name": "송승기",
      "hand": "좌투",
      "stat": "ERA 5.53 · 3승 3패 · 54탈삼진",
      "note": ""
     },
     {
      "name": "김진수",
      "hand": "우투",
      "stat": "ERA 3.84 · 6승 4패 · 13홀드",
      "note": ""
     },
     {
      "name": "손주영",
      "hand": "좌투",
      "stat": "ERA 3.22 · 1승 2패 · 31세이브",
      "note": ""
     },
     {
      "name": "우강훈",
      "hand": "우언",
      "stat": "ERA 5.30 · 0승 2패 · 20홀드",
      "note": ""
     },
     {
      "name": "김진성",
      "hand": "우투",
      "stat": "ERA 4.94 · 6승 2패 · 18홀드",
      "note": ""
     },
     {
      "name": "장현식",
      "hand": "우투",
      "stat": "ERA 4.02 · 7승 3패 · 7홀드",
      "note": ""
     },
     {
      "name": "고우석",
      "hand": "우투",
      "stat": "ERA 1.57 · 3승 1패 · 5홀드",
      "note": ""
     },
     {
      "name": "김영우",
      "hand": "우투",
      "stat": "ERA 4.17 · 3승 0패 · 5홀드",
      "note": ""
     },
     {
      "name": "이정용",
      "hand": "우투",
      "stat": "ERA 7.31 · 1승 4패 · 26탈삼진",
      "note": ""
     },
     {
      "name": "케네디",
      "hand": "좌투",
      "stat": "ERA 3.80 · 1승 2패 · 10홀드",
      "note": ""
     },
     {
      "name": "이우찬",
      "hand": "좌투",
      "stat": "ERA 3.29 · 1승 0패 · 24탈삼진",
      "note": ""
     }
    ]
   }
  },
  "DOOSAN": {
   "id": "DOOSAN",
   "name": "두산 베어스",
   "short": "두산",
   "eng": "BEARS",
   "colors": {
    "primary": "#1C2E6B",
    "dark": "#09091A",
    "accent": "#E2373F",
    "onPrimary": "#FFFFFF",
    "onAccent": "#FFFFFF"
   },
   "result": "2026 5위 (73승 66패 5무) · 와일드카드 0-1",
   "comment": "배정대 합류! 곽빈·최민석 원투펀치",
   "moves": [
    {
     "type": "in",
     "title": "배정대 영입",
     "detail": "KT와 사인 앤드 트레이드 · 3년 최대 14억 승계 (12.21)"
    },
    {
     "type": "out",
     "title": "김기연·천현재 이적",
     "detail": "배정대 트레이드로 KT로 이적 (12.21)"
    },
    {
     "type": "keep",
     "title": "양의지·정수빈 잔류",
     "detail": "양의지 2년 최대 55억 · 정수빈 4년 최대 44억 (12.18)"
    },
    {
     "type": "in",
     "title": "외국인 투수 영입",
     "detail": "호세 수아레즈(좌완) 100만 · 타카다(아시아쿼터) 22만 재계약"
    },
    {
     "type": "etc",
     "title": "외국인 2자리 남음",
     "detail": "투수·타자 각 1 · 스펜서 비벤스 / 타일러 록클리어 유력"
    },
    {
     "type": "out",
     "title": "결별·FA",
     "detail": "잭로그·벤자민·세베리노·카메론 결별 · 박치국 FA 협상 중"
    }
   ],
   "preset": {
    "comment": "배정대 합류! 곽빈·최민석 원투펀치",
    "lineup": [
     {
      "name": "정수빈",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "김민석",
      "pos": "LF",
      "hand": "좌타"
     },
     {
      "name": "박찬호",
      "pos": "SS",
      "hand": "우타"
     },
     {
      "name": "양의지",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "박준순",
      "pos": "2B",
      "hand": "우타"
     },
     {
      "name": "안재석",
      "pos": "3B",
      "hand": "좌타"
     },
     {
      "name": "강승호",
      "pos": "1B",
      "hand": "우타"
     },
     {
      "name": "배정대",
      "pos": "RF",
      "hand": "우타"
     },
     {
      "name": "양석환",
      "pos": "DH",
      "hand": "우타"
     }
    ],
    "rotation": [
     {
      "name": "곽빈",
      "hand": "우투"
     },
     {
      "name": "최민석",
      "hand": "우투"
     },
     {
      "name": "호세 수아레즈",
      "hand": "좌투"
     },
     {
      "name": "최승용",
      "hand": "좌투"
     },
     {
      "name": "외국인 투수(영입 예정)",
      "hand": "미정"
     }
    ],
    "closer": {
     "name": "이영하",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "김택연",
      "hand": "우투"
     },
     {
      "name": "김정우",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "정수빈",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .253 · 7홈런 · 52타점",
      "note": ""
     },
     {
      "name": "김민석",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .310 · 5홈런 · 57타점",
      "note": ""
     },
     {
      "name": "박찬호",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .283 · 5홈런 · 54타점",
      "note": ""
     },
     {
      "name": "양의지",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .249 · 23홈런 · 79타점",
      "note": ""
     },
     {
      "name": "박준순",
      "pos": "2B",
      "hand": "우타",
      "stat": "타율 .302 · 16홈런 · 61타점",
      "note": ""
     },
     {
      "name": "안재석",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .278 · 11홈런 · 67타점",
      "note": ""
     },
     {
      "name": "강승호",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .272 · 9홈런 · 41타점",
      "note": ""
     },
     {
      "name": "배정대",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .214 · 0홈런 · 14타점",
      "note": ""
     },
     {
      "name": "양석환",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .217 · 6홈런 · 21타점",
      "note": ""
     },
     {
      "name": "박지훈",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .270 · 2홈런 · 26타점",
      "note": ""
     },
     {
      "name": "조수행",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .323 · 0홈런 · 21타점",
      "note": ""
     },
     {
      "name": "윤준호",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .202 · 4홈런 · 14타점",
      "note": ""
     },
     {
      "name": "오명진",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .246 · 3홈런 · 17타점",
      "note": ""
     },
     {
      "name": "김대한",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .218 · 3홈런 · 11타점",
      "note": ""
     },
     {
      "name": "이유찬",
      "pos": "2B",
      "hand": "우타",
      "stat": "타율 .200 · 1홈런 · 16타점",
      "note": ""
     },
     {
      "name": "류승민",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .226 · 0홈런 · 3타점",
      "note": ""
     },
     {
      "name": "김인태",
      "pos": "DH",
      "hand": "좌타",
      "stat": "타율 .208 · 1홈런 · 4타점",
      "note": ""
     },
     {
      "name": "외국인 타자(영입 예정)",
      "pos": "1B",
      "hand": "미정",
      "stat": "영입 미확정",
      "note": "외인 1자리 남음 · 타일러 록클리어 유력"
     }
    ],
    "pitchers": [
     {
      "name": "곽빈",
      "hand": "우투",
      "stat": "ERA 2.24 · 11승 7패 · 197탈삼진",
      "note": ""
     },
     {
      "name": "최민석",
      "hand": "우투",
      "stat": "ERA 3.20 · 14승 5패 · 129탈삼진",
      "note": ""
     },
     {
      "name": "호세 수아레즈",
      "hand": "좌투",
      "stat": "2027 신규 · 외국인 100만 달러",
      "note": "좌완 외국인 신규 영입 (11.24)"
     },
     {
      "name": "최승용",
      "hand": "좌투",
      "stat": "ERA 6.47 · 3승 14패 · 82탈삼진",
      "note": ""
     },
     {
      "name": "외국인 투수(영입 예정)",
      "hand": "미정",
      "stat": "영입 미확정",
      "note": "외인 1자리 남음 · 스펜서 비벤스 유력"
     },
     {
      "name": "이영하",
      "hand": "우투",
      "stat": "ERA 3.18 · 6승 5패 · 26세이브",
      "note": ""
     },
     {
      "name": "김택연",
      "hand": "우투",
      "stat": "ERA 2.54 · 3승 3패 · 13홀드",
      "note": ""
     },
     {
      "name": "김정우",
      "hand": "우투",
      "stat": "ERA 2.28 · 2승 3패 · 10홀드",
      "note": ""
     },
     {
      "name": "타카다",
      "hand": "좌투",
      "stat": "ERA 3.21 · 3승 1패 · 8홀드",
      "note": ""
     },
     {
      "name": "박치국",
      "hand": "우언",
      "stat": "ERA 5.40 · 0승 2패 · 8홀드",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     },
     {
      "name": "이용찬",
      "hand": "우투",
      "stat": "ERA 4.20 · 3승 1패 · 7홀드",
      "note": ""
     },
     {
      "name": "이병헌",
      "hand": "좌투",
      "stat": "ERA 5.44 · 2승 1패 · 8홀드",
      "note": ""
     },
     {
      "name": "윤태호",
      "hand": "우투",
      "stat": "ERA 3.65 · 1승 1패 · 23탈삼진",
      "note": ""
     },
     {
      "name": "최준호",
      "hand": "우투",
      "stat": "ERA 4.30 · 4승 1패 · 25탈삼진",
      "note": ""
     },
     {
      "name": "박신지",
      "hand": "우투",
      "stat": "ERA 6.37 · 0승 2패 · 30탈삼진",
      "note": ""
     }
    ]
   }
  },
  "KT": {
   "id": "KT",
   "name": "KT 위즈",
   "short": "KT",
   "eng": "WIZ",
   "colors": {
    "primary": "#232323",
    "dark": "#000000",
    "accent": "#EB1C24",
    "onPrimary": "#FFFFFF",
    "onAccent": "#FFFFFF"
   },
   "result": "정규 1위 (90승 49패 5무) → 한국시리즈 준우승 (1승 4패)",
   "comment": "디펜딩 정규 1위, 44홈런 힐리어드와 함께",
   "moves": [
    {
     "type": "in",
     "title": "김기연·천현재 영입",
     "detail": "두산과 배정대 사인 앤드 트레이드 (12.21)"
    },
    {
     "type": "out",
     "title": "배정대 이적",
     "detail": "KT → 두산 · 3년 최대 14억 FA 계약 승계 (12.21)"
    },
    {
     "type": "keep",
     "title": "내부 FA·외국인",
     "detail": "김상수 2+1년 18억 · 힐리어드 150만 · 대니엘 120만"
    },
    {
     "type": "in",
     "title": "루이스 소프·박성웅 영입",
     "detail": "아시아쿼터 좌완 소프(20만) · 울산 웨일즈 좌완 박성웅 (12.21)"
    },
    {
     "type": "etc",
     "title": "외국인 투수 1자리 남음",
     "detail": "로건·사우어·보쉴리 결별"
    },
    {
     "type": "etc",
     "title": "FA 4명 협상 중",
     "detail": "김민혁·오윤석·김민수·한승혁 (12.21 기준 미계약)"
    }
   ],
   "preset": {
    "comment": "디펜딩 정규 1위, 44홈런 힐리어드와 함께",
    "lineup": [
     {
      "name": "최원준",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "김상수",
      "pos": "2B",
      "hand": "우타"
     },
     {
      "name": "힐리어드",
      "pos": "LF",
      "hand": "좌타"
     },
     {
      "name": "김현수",
      "pos": "1B",
      "hand": "좌타"
     },
     {
      "name": "안현민",
      "pos": "RF",
      "hand": "우타"
     },
     {
      "name": "허경민",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "장성우",
      "pos": "DH",
      "hand": "우타"
     },
     {
      "name": "한승택",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "권동진",
      "pos": "SS",
      "hand": "좌타"
     }
    ],
    "rotation": [
     {
      "name": "고영표",
      "hand": "우언"
     },
     {
      "name": "소형준",
      "hand": "우투"
     },
     {
      "name": "대니엘",
      "hand": "우투"
     },
     {
      "name": "외국인 투수(영입 예정)",
      "hand": "미정"
     },
     {
      "name": "오원석",
      "hand": "좌투"
     }
    ],
    "closer": {
     "name": "박영현",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "손동현",
      "hand": "우투"
     },
     {
      "name": "전용주",
      "hand": "좌투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "최원준",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .356 · 9홈런 · 74타점",
      "note": ""
     },
     {
      "name": "김상수",
      "pos": "2B",
      "hand": "우타",
      "stat": "타율 .282 · 1홈런 · 41타점",
      "note": ""
     },
     {
      "name": "힐리어드",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .304 · 44홈런 · 139타점",
      "note": ""
     },
     {
      "name": "김현수",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .286 · 14홈런 · 95타점",
      "note": ""
     },
     {
      "name": "안현민",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .298 · 14홈런 · 63타점",
      "note": ""
     },
     {
      "name": "허경민",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .330 · 4홈런 · 44타점",
      "note": ""
     },
     {
      "name": "장성우",
      "pos": "DH",
      "hand": "우타",
      "stat": "타율 .203 · 12홈런 · 41타점",
      "note": ""
     },
     {
      "name": "한승택",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .234 · 3홈런 · 39타점",
      "note": ""
     },
     {
      "name": "권동진",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .268 · 3홈런 · 33타점",
      "note": ""
     },
     {
      "name": "류현인",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .338 · 1홈런 · 27타점",
      "note": ""
     },
     {
      "name": "장준원",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .204 · 7홈런 · 26타점",
      "note": ""
     },
     {
      "name": "이정훈",
      "pos": "DH",
      "hand": "좌타",
      "stat": "타율 .293 · 1홈런 · 16타점",
      "note": ""
     },
     {
      "name": "장진혁",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .286 · 3홈런 · 10타점",
      "note": ""
     },
     {
      "name": "조대현",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .293 · 1홈런 · 5타점",
      "note": ""
     },
     {
      "name": "유준규",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .288 · 0홈런 · 11타점",
      "note": ""
     },
     {
      "name": "김기연",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .241 · 0홈런 · 8타점",
      "note": "배정대 사인 앤드 트레이드 (두산 → KT, 12.21)"
     },
     {
      "name": "천현재",
      "pos": "CF",
      "hand": "좌타",
      "stat": "2026 퓨처스 .371 · 11도루",
      "note": "배정대 사인 앤드 트레이드 (두산 → KT, 12.21)"
     },
     {
      "name": "김민혁",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .285 · 1홈런 · 41타점",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     },
     {
      "name": "오윤석",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .285 · 1홈런 · 28타점",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     }
    ],
    "pitchers": [
     {
      "name": "고영표",
      "hand": "우언",
      "stat": "ERA 3.28 · 15승 7패 · 183탈삼진",
      "note": ""
     },
     {
      "name": "소형준",
      "hand": "우투",
      "stat": "ERA 3.15 · 10승 3패 · 106탈삼진",
      "note": ""
     },
     {
      "name": "대니엘",
      "hand": "우투",
      "stat": "ERA 2.13 · 5승 2패 · 69탈삼진",
      "note": ""
     },
     {
      "name": "외국인 투수(영입 예정)",
      "hand": "미정",
      "stat": "영입 미확정",
      "note": "외인 투수 1자리 남음"
     },
     {
      "name": "오원석",
      "hand": "좌투",
      "stat": "ERA 5.58 · 7승 7패 · 94탈삼진",
      "note": ""
     },
     {
      "name": "박영현",
      "hand": "우투",
      "stat": "ERA 2.48 · 7승 0패 · 30세이브",
      "note": ""
     },
     {
      "name": "손동현",
      "hand": "우투",
      "stat": "ERA 3.57 · 6승 2패 · 14홀드",
      "note": ""
     },
     {
      "name": "전용주",
      "hand": "좌투",
      "stat": "ERA 4.37 · 5승 2패 · 10홀드",
      "note": ""
     },
     {
      "name": "배제성",
      "hand": "우투",
      "stat": "ERA 2.92 · 3승 2패 · 67탈삼진",
      "note": ""
     },
     {
      "name": "루이스 소프",
      "hand": "좌투",
      "stat": "2027 신규 · 아시아쿼터 20만 달러",
      "note": "호주 국대 좌완, MLB 경력 (12.3)"
     },
     {
      "name": "박성웅",
      "hand": "좌투",
      "stat": "2026 퓨처스 ERA 3.86 · 83K",
      "note": "울산 웨일즈 → KT (12.21), 구명 박주홍"
     },
     {
      "name": "주권",
      "hand": "우투",
      "stat": "ERA 4.25 · 3승 1패 · 24탈삼진",
      "note": ""
     },
     {
      "name": "우규민",
      "hand": "우언",
      "stat": "ERA 3.35 · 1승 0패 · 5홀드",
      "note": ""
     },
     {
      "name": "김정운",
      "hand": "우언",
      "stat": "ERA 3.12 · 1승 0패 · 5홀드",
      "note": ""
     },
     {
      "name": "김민수",
      "hand": "우투",
      "stat": "ERA 5.70 · 2승 3패 · 36탈삼진",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     },
     {
      "name": "한승혁",
      "hand": "우투",
      "stat": "ERA 6.68 · 3승 2패 · 10홀드",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     }
    ]
   }
  },
  "SSG": {
   "id": "SSG",
   "name": "SSG 랜더스",
   "short": "SSG",
   "eng": "LANDERS",
   "colors": {
    "primary": "#CE0E2D",
    "dark": "#6B0717",
    "accent": "#FFD166",
    "onPrimary": "#FFFFFF",
    "onAccent": "#1A1A1A"
   },
   "result": "2026 6위 (65승 74패 5무)",
   "comment": "구자욱 308억 + 김광현 복귀, 마지막 문학 시즌",
   "moves": [
    {
     "type": "in",
     "title": "구자욱 영입",
     "detail": "삼성 → SSG FA · 8년 최대 308억 (12.3) → 박시후 삼성 이전"
    },
    {
     "type": "keep",
     "title": "내부 FA 잔류",
     "detail": "최지훈 4년 67억 · 문승원 2+1년 15억 · 오태곤 3년 11억"
    },
    {
     "type": "keep",
     "title": "외국인·아시아쿼터",
     "detail": "아빌라 2년 310만 · 리차드슨 100만 · 하인즈 87.8만 · 이와시타 15만"
    },
    {
     "type": "in",
     "title": "김명신·김광현 합류",
     "detail": "우완 김명신(두산 방출) 영입 · 김광현 어깨 수술 후 개막 복귀"
    },
    {
     "type": "out",
     "title": "결별",
     "detail": "에레디아·타케다·해치·베니지아노"
    },
    {
     "type": "etc",
     "title": "전역·방출",
     "detail": "신헌민·정현승 상무 전역 · 김민식(LG) 등 방출, 김성현 은퇴"
    }
   ],
   "preset": {
    "comment": "구자욱 308억 + 김광현 복귀, 마지막 문학 시즌",
    "lineup": [
     {
      "name": "박성한",
      "pos": "SS",
      "hand": "좌타"
     },
     {
      "name": "최지훈",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "구자욱",
      "pos": "LF",
      "hand": "좌타"
     },
     {
      "name": "최정",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "김재환",
      "pos": "DH",
      "hand": "좌타"
     },
     {
      "name": "리스 하인즈",
      "pos": "RF",
      "hand": "우타"
     },
     {
      "name": "전의산",
      "pos": "1B",
      "hand": "좌타"
     },
     {
      "name": "조형우",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "정준재",
      "pos": "2B",
      "hand": "좌타"
     }
    ],
    "rotation": [
     {
      "name": "아빌라",
      "hand": "우투"
     },
     {
      "name": "라이언 리차드슨",
      "hand": "우투"
     },
     {
      "name": "김광현",
      "hand": "좌투"
     },
     {
      "name": "김민준",
      "hand": "우투"
     },
     {
      "name": "이로운",
      "hand": "우투"
     }
    ],
    "closer": {
     "name": "조병현",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "김민",
      "hand": "우투"
     },
     {
      "name": "문승원",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "박성한",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .330 · 5홈런 · 71타점",
      "note": ""
     },
     {
      "name": "최지훈",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .250 · 13홈런 · 64타점",
      "note": ""
     },
     {
      "name": "구자욱",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .371 · 15홈런 · 102타점",
      "note": "삼성 → SSG FA (8년 최대 308억, 12.3)"
     },
     {
      "name": "최정",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .306 · 20홈런 · 57타점",
      "note": ""
     },
     {
      "name": "김재환",
      "pos": "DH",
      "hand": "좌타",
      "stat": "타율 .217 · 24홈런 · 70타점",
      "note": ""
     },
     {
      "name": "리스 하인즈",
      "pos": "RF",
      "hand": "우타",
      "stat": "2027 신규 · 외국인 87.8만 달러",
      "note": "외국인 외야수 신규 영입 (12.2), 우투우타"
     },
     {
      "name": "전의산",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .248 · 13홈런 · 53타점",
      "note": ""
     },
     {
      "name": "조형우",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .268 · 8홈런 · 40타점",
      "note": ""
     },
     {
      "name": "정준재",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .274 · 1홈런 · 39타점",
      "note": ""
     },
     {
      "name": "오태곤",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .252 · 9홈런 · 34타점",
      "note": ""
     },
     {
      "name": "안상현",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .227 · 3홈런 · 20타점",
      "note": ""
     },
     {
      "name": "고명준",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .272 · 12홈런 · 31타점",
      "note": ""
     },
     {
      "name": "한유섬",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .213 · 3홈런 · 15타점",
      "note": ""
     },
     {
      "name": "김성욱",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .261 · 4홈런 · 13타점",
      "note": ""
     },
     {
      "name": "이지영",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .270 · 1홈런 · 8타점",
      "note": ""
     },
     {
      "name": "임근우",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .236 · 1홈런 · 13타점",
      "note": ""
     },
     {
      "name": "채현우",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .215 · 1홈런 · 7타점",
      "note": ""
     },
     {
      "name": "최준우",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .238 · 1홈런 · 2타점",
      "note": ""
     }
    ],
    "pitchers": [
     {
      "name": "아빌라",
      "hand": "우투",
      "stat": "ERA 1.44 · 9승 2패 · 93탈삼진",
      "note": ""
     },
     {
      "name": "라이언 리차드슨",
      "hand": "우투",
      "stat": "2027 신규 · 외국인 100만 달러",
      "note": "최고 157km 우완 신규 영입 (11.12)"
     },
     {
      "name": "김광현",
      "hand": "좌투",
      "stat": "2026 미출전 · 어깨 수술 후 복귀",
      "note": "2025시즌 후 어깨 수술, 2027 개막 복귀 준비"
     },
     {
      "name": "김민준",
      "hand": "우투",
      "stat": "ERA 3.56 · 9승 3패 · 76탈삼진",
      "note": ""
     },
     {
      "name": "이로운",
      "hand": "우투",
      "stat": "ERA 5.61 · 8승 4패 · 7홀드",
      "note": ""
     },
     {
      "name": "조병현",
      "hand": "우투",
      "stat": "ERA 2.33 · 2승 4패 · 24세이브",
      "note": ""
     },
     {
      "name": "김민",
      "hand": "우투",
      "stat": "ERA 3.36 · 6승 4패 · 21홀드",
      "note": ""
     },
     {
      "name": "문승원",
      "hand": "우투",
      "stat": "ERA 3.45 · 2승 2패 · 17홀드",
      "note": ""
     },
     {
      "name": "김건우",
      "hand": "좌투",
      "stat": "ERA 6.38 · 9승 11패 · 120탈삼진",
      "note": ""
     },
     {
      "name": "최민준",
      "hand": "우투",
      "stat": "ERA 4.91 · 4승 7패 · 73탈삼진",
      "note": ""
     },
     {
      "name": "이와시타 다이키",
      "hand": "우투",
      "stat": "2027 신규 · 아시아쿼터 15만 달러",
      "note": "일본 우완, NPB 141경기 (11.29)"
     },
     {
      "name": "김명신",
      "hand": "우투",
      "stat": "2026 두산 3경기 · 통산 45홀드",
      "note": "두산 방출 후 영입 (12.1)"
     },
     {
      "name": "전영준",
      "hand": "우투",
      "stat": "ERA 5.56 · 4승 3패 · 6홀드",
      "note": ""
     },
     {
      "name": "이건욱",
      "hand": "우투",
      "stat": "ERA 3.13 · 1승 2패 · 38탈삼진",
      "note": ""
     },
     {
      "name": "노경은",
      "hand": "우투",
      "stat": "ERA 4.72 · 3승 5패 · 10홀드",
      "note": ""
     }
    ]
   }
  },
  "LOTTE": {
   "id": "LOTTE",
   "name": "롯데 자이언츠",
   "short": "롯데",
   "eng": "GIANTS",
   "colors": {
    "primary": "#002955",
    "dark": "#00142B",
    "accent": "#E4002B",
    "onPrimary": "#FFFFFF",
    "onAccent": "#FFFFFF"
   },
   "result": "2026 7위 (64승 77패 3무)",
   "comment": "레이예스·황성빈·한동희, 사직 반등 선언",
   "moves": [
    {
     "type": "keep",
     "title": "외국인 4인 완성",
     "detail": "레이예스 180만 · 로드리게스 130만 · 비슬리 110만 · 이이무라 20만"
    },
    {
     "type": "in",
     "title": "임지열 영입",
     "detail": "롯데 ↔ 키움 1:1 트레이드 (정철원↔임지열, 11.20)"
    },
    {
     "type": "out",
     "title": "정철원 이적",
     "detail": "우완 정철원, 키움으로 트레이드"
    },
    {
     "type": "etc",
     "title": "상무 전역",
     "detail": "전미르·진승현·강성우 복귀 (11.11)"
    },
    {
     "type": "etc",
     "title": "보류 제외",
     "detail": "김태혁·김민성 · FA 계약 0명"
    }
   ],
   "preset": {
    "comment": "레이예스·황성빈·한동희, 사직 반등 선언",
    "lineup": [
     {
      "name": "황성빈",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "전민재",
      "pos": "SS",
      "hand": "우타"
     },
     {
      "name": "레이예스",
      "pos": "LF",
      "hand": "양타"
     },
     {
      "name": "한동희",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "나승엽",
      "pos": "1B",
      "hand": "좌타"
     },
     {
      "name": "고승민",
      "pos": "2B",
      "hand": "좌타"
     },
     {
      "name": "윤동희",
      "pos": "RF",
      "hand": "우타"
     },
     {
      "name": "손성빈",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "전준우",
      "pos": "DH",
      "hand": "우타"
     }
    ],
    "rotation": [
     {
      "name": "로드리게스",
      "hand": "우투"
     },
     {
      "name": "비슬리",
      "hand": "우투"
     },
     {
      "name": "박세웅",
      "hand": "우투"
     },
     {
      "name": "나균안",
      "hand": "우투"
     },
     {
      "name": "김진욱",
      "hand": "좌투"
     }
    ],
    "closer": {
     "name": "최준용",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "박정민",
      "hand": "우투"
     },
     {
      "name": "김원중",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "황성빈",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .289 · 0홈런 · 38타점",
      "note": ""
     },
     {
      "name": "전민재",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .278 · 9홈런 · 70타점",
      "note": ""
     },
     {
      "name": "레이예스",
      "pos": "LF",
      "hand": "양타",
      "stat": "타율 .363 · 18홈런 · 109타점",
      "note": ""
     },
     {
      "name": "한동희",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .306 · 25홈런 · 81타점",
      "note": ""
     },
     {
      "name": "나승엽",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .287 · 8홈런 · 60타점",
      "note": ""
     },
     {
      "name": "고승민",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .288 · 16홈런 · 75타점",
      "note": ""
     },
     {
      "name": "윤동희",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .231 · 5홈런 · 24타점",
      "note": ""
     },
     {
      "name": "손성빈",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .267 · 8홈런 · 40타점",
      "note": ""
     },
     {
      "name": "전준우",
      "pos": "DH",
      "hand": "우타",
      "stat": "타율 .221 · 3홈런 · 16타점",
      "note": ""
     },
     {
      "name": "장두성",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .285 · 0홈런 · 22타점",
      "note": ""
     },
     {
      "name": "노진혁",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .213 · 5홈런 · 27타점",
      "note": ""
     },
     {
      "name": "한태양",
      "pos": "2B",
      "hand": "우타",
      "stat": "타율 .238 · 1홈런 · 8타점",
      "note": ""
     },
     {
      "name": "손호영",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .212 · 4홈런 · 17타점",
      "note": ""
     },
     {
      "name": "박승욱",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .230 · 1홈런 · 20타점",
      "note": ""
     },
     {
      "name": "유강남",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .221 · 3홈런 · 9타점",
      "note": ""
     },
     {
      "name": "조세진",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .220 · 2홈런 · 5타점",
      "note": ""
     },
     {
      "name": "김세민",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .188 · 1홈런 · 2타점",
      "note": ""
     },
     {
      "name": "임지열",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .208 · 1홈런 · 4타점",
      "note": "롯데 ↔ 키움 1:1 트레이드 (정철원↔임지열, 11.20)"
     }
    ],
    "pitchers": [
     {
      "name": "로드리게스",
      "hand": "우투",
      "stat": "ERA 4.28 · 10승 11패 · 186탈삼진",
      "note": ""
     },
     {
      "name": "비슬리",
      "hand": "우투",
      "stat": "ERA 4.96 · 10승 8패 · 159탈삼진",
      "note": ""
     },
     {
      "name": "박세웅",
      "hand": "우투",
      "stat": "ERA 4.64 · 3승 9패 · 127탈삼진",
      "note": ""
     },
     {
      "name": "나균안",
      "hand": "우투",
      "stat": "ERA 4.27 · 6승 11패 · 128탈삼진",
      "note": ""
     },
     {
      "name": "김진욱",
      "hand": "좌투",
      "stat": "ERA 4.12 · 7승 9패 · 123탈삼진",
      "note": ""
     },
     {
      "name": "최준용",
      "hand": "우투",
      "stat": "ERA 3.71 · 5승 3패 · 15세이브",
      "note": ""
     },
     {
      "name": "박정민",
      "hand": "우투",
      "stat": "ERA 3.66 · 9승 4패 · 14홀드",
      "note": ""
     },
     {
      "name": "김원중",
      "hand": "우투",
      "stat": "ERA 4.91 · 1승 5패 · 5세이브",
      "note": ""
     },
     {
      "name": "이이무라",
      "hand": "우투",
      "stat": "ERA 6.11 · 2승 4패 · 6세이브",
      "note": ""
     },
     {
      "name": "현도훈",
      "hand": "우투",
      "stat": "ERA 4.67 · 4승 3패 · 5홀드",
      "note": ""
     },
     {
      "name": "이민석",
      "hand": "우투",
      "stat": "ERA 6.19 · 2승 2패 · 38탈삼진",
      "note": ""
     },
     {
      "name": "이진하",
      "hand": "우투",
      "stat": "ERA 2.74 · 2승 0패 · 14탈삼진",
      "note": ""
     },
     {
      "name": "김강현",
      "hand": "우투",
      "stat": "ERA 4.50 · 1승 0패 · 10탈삼진",
      "note": ""
     },
     {
      "name": "이영재",
      "hand": "좌투",
      "stat": "ERA 4.85 · 1승 0패 · 17탈삼진",
      "note": ""
     }
    ]
   }
  },
  "HANWHA": {
   "id": "HANWHA",
   "name": "한화 이글스",
   "short": "한화",
   "eng": "EAGLES",
   "colors": {
    "primary": "#F15A00",
    "dark": "#6E2A00",
    "accent": "#FFD24A",
    "onPrimary": "#1A1200",
    "onAccent": "#1A1A1A"
   },
   "result": "2026 9위 (57승 83패 4무)",
   "comment": "숄튼스·왓슨 원투펀치로 반격 준비",
   "moves": [
    {
     "type": "keep",
     "title": "박상원·왕옌청 잔류",
     "detail": "박상원 2+2년 최대 27억 · 왕옌청(아시아쿼터) 30만"
    },
    {
     "type": "in",
     "title": "원투펀치 영입",
     "detail": "트로이 왓슨 100만 (11.11) · 제시 숄튼스 87.5만 (11.22)"
    },
    {
     "type": "etc",
     "title": "외국인 타자 1자리 남음",
     "detail": "페라자 재계약 또는 새 외국인 중견수"
    },
    {
     "type": "out",
     "title": "결별",
     "detail": "화이트·짐머맨·에르난데스·쿠싱 · 이재원 보류 제외"
    },
    {
     "type": "etc",
     "title": "FA·전역",
     "detail": "최재훈 협상 중 · 김규연 상무 전역 (11.11)"
    }
   ],
   "preset": {
    "comment": "숄튼스·왓슨 원투펀치로 반격 준비",
    "lineup": [
     {
      "name": "최인호",
      "pos": "CF",
      "hand": "좌타"
     },
     {
      "name": "이도윤",
      "pos": "2B",
      "hand": "좌타"
     },
     {
      "name": "문현빈",
      "pos": "LF",
      "hand": "좌타"
     },
     {
      "name": "강백호",
      "pos": "DH",
      "hand": "좌타"
     },
     {
      "name": "노시환",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "김태연",
      "pos": "1B",
      "hand": "우타"
     },
     {
      "name": "외국인 타자(영입 예정)",
      "pos": "RF",
      "hand": "미정"
     },
     {
      "name": "허인서",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "심우준",
      "pos": "SS",
      "hand": "우타"
     }
    ],
    "rotation": [
     {
      "name": "트로이 왓슨",
      "hand": "우투"
     },
     {
      "name": "제시 숄튼스",
      "hand": "우투"
     },
     {
      "name": "류현진",
      "hand": "좌투"
     },
     {
      "name": "왕옌청",
      "hand": "좌투"
     },
     {
      "name": "박준영",
      "hand": "우투"
     }
    ],
    "closer": {
     "name": "이민우",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "박상원",
      "hand": "우투"
     },
     {
      "name": "조동욱",
      "hand": "좌투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "최인호",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .325 · 5홈런 · 24타점",
      "note": ""
     },
     {
      "name": "이도윤",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .263 · 2홈런 · 38타점",
      "note": ""
     },
     {
      "name": "문현빈",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .297 · 15홈런 · 76타점",
      "note": ""
     },
     {
      "name": "강백호",
      "pos": "DH",
      "hand": "좌타",
      "stat": "타율 .285 · 34홈런 · 118타점",
      "note": ""
     },
     {
      "name": "노시환",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .283 · 29홈런 · 96타점",
      "note": ""
     },
     {
      "name": "김태연",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .269 · 13홈런 · 44타점",
      "note": ""
     },
     {
      "name": "외국인 타자(영입 예정)",
      "pos": "RF",
      "hand": "미정",
      "stat": "재계약·영입 협상 중",
      "note": "페라자 재계약 또는 새 외국인 중견수"
     },
     {
      "name": "허인서",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .283 · 20홈런 · 79타점",
      "note": ""
     },
     {
      "name": "심우준",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .264 · 7홈런 · 47타점",
      "note": ""
     },
     {
      "name": "이원석",
      "pos": "CF",
      "hand": "우타",
      "stat": "타율 .269 · 1홈런 · 17타점",
      "note": ""
     },
     {
      "name": "채은성",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .292 · 6홈런 · 20타점",
      "note": ""
     },
     {
      "name": "오재원",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .265 · 0홈런 · 16타점",
      "note": ""
     },
     {
      "name": "황영묵",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .192 · 1홈런 · 23타점",
      "note": ""
     },
     {
      "name": "박정현",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .230 · 11홈런 · 30타점",
      "note": ""
     },
     {
      "name": "한지윤",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .248 · 6홈런 · 24타점",
      "note": ""
     },
     {
      "name": "이진영",
      "pos": "CF",
      "hand": "우타",
      "stat": "타율 .241 · 2홈런 · 12타점",
      "note": ""
     },
     {
      "name": "유민",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .269 · 3홈런 · 11타점",
      "note": ""
     },
     {
      "name": "정은원",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .216 · 1홈런 · 2타점",
      "note": ""
     },
     {
      "name": "장규현",
      "pos": "C",
      "hand": "좌타",
      "stat": "타율 .275 · 0홈런 · 5타점",
      "note": ""
     },
     {
      "name": "최재훈",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .170 · 0홈런 · 13타점",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     },
     {
      "name": "페라자",
      "pos": "RF",
      "hand": "양타",
      "stat": "타율 .289 · 20홈런 · 68타점",
      "note": "외국인 재계약 협상 중"
     }
    ],
    "pitchers": [
     {
      "name": "트로이 왓슨",
      "hand": "우투",
      "stat": "2027 신규 · 외국인 100만 달러",
      "note": "외국인 우완 신규 영입 (11.11)"
     },
     {
      "name": "제시 숄튼스",
      "hand": "우투",
      "stat": "2027 신규 · 외국인 87.5만 달러",
      "note": "최고 154km 우완, MLB 탬파베이 (11.22)"
     },
     {
      "name": "류현진",
      "hand": "좌투",
      "stat": "ERA 3.88 · 9승 6패 · 115탈삼진",
      "note": ""
     },
     {
      "name": "왕옌청",
      "hand": "좌투",
      "stat": "ERA 3.97 · 11승 6패 · 100탈삼진",
      "note": ""
     },
     {
      "name": "박준영",
      "hand": "우투",
      "stat": "ERA 6.06 · 2승 4패 · 63탈삼진",
      "note": ""
     },
     {
      "name": "이민우",
      "hand": "우투",
      "stat": "ERA 4.74 · 1승 4패 · 7세이브",
      "note": ""
     },
     {
      "name": "박상원",
      "hand": "우투",
      "stat": "ERA 4.80 · 3승 4패 · 11홀드",
      "note": ""
     },
     {
      "name": "조동욱",
      "hand": "좌투",
      "stat": "ERA 4.31 · 3승 4패 · 10홀드",
      "note": ""
     },
     {
      "name": "황준서",
      "hand": "좌투",
      "stat": "ERA 5.51 · 1승 5패 · 66탈삼진",
      "note": ""
     },
     {
      "name": "문동주",
      "hand": "우투",
      "stat": "ERA 5.18 · 1승 1패 · 18탈삼진",
      "note": ""
     },
     {
      "name": "강재민",
      "hand": "우언",
      "stat": "ERA 4.44 · 0승 1패 · 26탈삼진",
      "note": ""
     },
     {
      "name": "이상규",
      "hand": "우투",
      "stat": "ERA 5.19 · 3승 4패 · 9홀드",
      "note": ""
     },
     {
      "name": "장유호",
      "hand": "우투",
      "stat": "ERA 3.38 · 3승 1패 · 34탈삼진",
      "note": ""
     },
     {
      "name": "김서현",
      "hand": "우투",
      "stat": "ERA 6.92 · 1승 4패 · 28탈삼진",
      "note": ""
     },
     {
      "name": "정우주",
      "hand": "우투",
      "stat": "ERA 8.02 · 1승 3패 · 5홀드",
      "note": ""
     }
    ]
   }
  },
  "NC": {
   "id": "NC",
   "name": "NC 다이노스",
   "short": "NC",
   "eng": "DINOS",
   "colors": {
    "primary": "#315288",
    "dark": "#16294F",
    "accent": "#FFC72C",
    "onPrimary": "#FFFFFF",
    "onAccent": "#1A1A1A"
   },
   "result": "2026 8위 (64승 78패 2무)",
   "comment": "줄리엔·알렉산더 합류, 창원의 반격",
   "moves": [
    {
     "type": "in",
     "title": "알렉산더·줄리엔 영입",
     "detail": "제이슨 알렉산더(우완) 90만 · 에드워드 줄리엔(1루수) 100만 (12.18)"
    },
    {
     "type": "keep",
     "title": "토다 재계약",
     "detail": "토다 나츠키 아시아쿼터 21만 달러"
    },
    {
     "type": "out",
     "title": "결별",
     "detail": "라일리(메츠 이적) · 테일러 · 블레인"
    },
    {
     "type": "etc",
     "title": "외국인 투수 1자리 남음",
     "detail": "라일리 대체 외인 투수 영입 예정"
    },
    {
     "type": "etc",
     "title": "FA·전역",
     "detail": "권희동 협상 중 · 박한결·신용석 상무 전역"
    }
   ],
   "preset": {
    "comment": "줄리엔·알렉산더 합류, 창원의 반격",
    "lineup": [
     {
      "name": "박민우",
      "pos": "2B",
      "hand": "좌타"
     },
     {
      "name": "김주원",
      "pos": "SS",
      "hand": "양타"
     },
     {
      "name": "박건우",
      "pos": "DH",
      "hand": "우타"
     },
     {
      "name": "에드워드 줄리엔",
      "pos": "1B",
      "hand": "좌타"
     },
     {
      "name": "김휘집",
      "pos": "3B",
      "hand": "우타"
     },
     {
      "name": "이우성",
      "pos": "LF",
      "hand": "우타"
     },
     {
      "name": "한석현",
      "pos": "RF",
      "hand": "좌타"
     },
     {
      "name": "천재환",
      "pos": "CF",
      "hand": "우타"
     },
     {
      "name": "김형준",
      "pos": "C",
      "hand": "우타"
     }
    ],
    "rotation": [
     {
      "name": "구창모",
      "hand": "좌투"
     },
     {
      "name": "제이슨 알렉산더",
      "hand": "우투"
     },
     {
      "name": "토다",
      "hand": "우투"
     },
     {
      "name": "외국인 투수(영입 예정)",
      "hand": "미정"
     },
     {
      "name": "이준혁",
      "hand": "우투"
     }
    ],
    "closer": {
     "name": "전사민",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "배재환",
      "hand": "우투"
     },
     {
      "name": "이용준",
      "hand": "우투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "박민우",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .320 · 7홈런 · 72타점",
      "note": ""
     },
     {
      "name": "김주원",
      "pos": "SS",
      "hand": "양타",
      "stat": "타율 .280 · 18홈런 · 61타점",
      "note": ""
     },
     {
      "name": "박건우",
      "pos": "DH",
      "hand": "우타",
      "stat": "타율 .301 · 20홈런 · 78타점",
      "note": ""
     },
     {
      "name": "에드워드 줄리엔",
      "pos": "1B",
      "hand": "좌타",
      "stat": "2027 신규 · 외국인 100만 달러",
      "note": "MLB 30홈런 내야수, 1루수 기용 예정 (12.18)"
     },
     {
      "name": "김휘집",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .279 · 14홈런 · 64타점",
      "note": ""
     },
     {
      "name": "이우성",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .294 · 7홈런 · 53타점",
      "note": ""
     },
     {
      "name": "한석현",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .268 · 2홈런 · 17타점",
      "note": ""
     },
     {
      "name": "천재환",
      "pos": "CF",
      "hand": "우타",
      "stat": "타율 .300 · 8홈런 · 38타점",
      "note": ""
     },
     {
      "name": "김형준",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .251 · 17홈런 · 66타점",
      "note": ""
     },
     {
      "name": "최정원",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .262 · 0홈런 · 9타점",
      "note": ""
     },
     {
      "name": "안중열",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .267 · 3홈런 · 19타점",
      "note": ""
     },
     {
      "name": "서호철",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .206 · 2홈런 · 14타점",
      "note": ""
     },
     {
      "name": "김한별",
      "pos": "2B",
      "hand": "우타",
      "stat": "타율 .213 · 0홈런 · 7타점",
      "note": ""
     },
     {
      "name": "박시원",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .224 · 3홈런 · 15타점",
      "note": ""
     },
     {
      "name": "오태양",
      "pos": "CF",
      "hand": "우타",
      "stat": "타율 .321 · 0홈런 · 5타점",
      "note": ""
     },
     {
      "name": "오장한",
      "pos": "RF",
      "hand": "좌타",
      "stat": "타율 .273 · 1홈런 · 5타점",
      "note": ""
     },
     {
      "name": "권희동",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .233 · 5홈런 · 34타점",
      "note": "FA 협상 중 (12.21 기준 미계약)"
     }
    ],
    "pitchers": [
     {
      "name": "구창모",
      "hand": "좌투",
      "stat": "ERA 4.03 · 12승 8패 · 133탈삼진",
      "note": ""
     },
     {
      "name": "제이슨 알렉산더",
      "hand": "우투",
      "stat": "2027 신규 · 외국인 90만 달러",
      "note": "MLB 통산 7승 우완 (12.18)"
     },
     {
      "name": "토다",
      "hand": "우투",
      "stat": "ERA 5.03 · 8승 11패 · 107탈삼진",
      "note": ""
     },
     {
      "name": "외국인 투수(영입 예정)",
      "hand": "미정",
      "stat": "영입 미확정",
      "note": "라일리(메츠행) 대체 외인 투수 1자리"
     },
     {
      "name": "이준혁",
      "hand": "우투",
      "stat": "ERA 2.78 · 0승 1패 · 34탈삼진",
      "note": ""
     },
     {
      "name": "전사민",
      "hand": "우투",
      "stat": "ERA 5.43 · 6승 6패 · 10세이브",
      "note": ""
     },
     {
      "name": "배재환",
      "hand": "우투",
      "stat": "ERA 4.93 · 4승 4패 · 17홀드",
      "note": ""
     },
     {
      "name": "이용준",
      "hand": "우투",
      "stat": "ERA 3.81 · 1승 2패 · 10홀드",
      "note": ""
     },
     {
      "name": "신민혁",
      "hand": "우투",
      "stat": "ERA 4.79 · 0승 3패 · 17탈삼진",
      "note": ""
     },
     {
      "name": "신영우",
      "hand": "우투",
      "stat": "ERA 2.86 · 1승 2패 · 7홀드",
      "note": ""
     },
     {
      "name": "김진호",
      "hand": "우투",
      "stat": "ERA 6.15 · 3승 5패 · 18홀드",
      "note": ""
     },
     {
      "name": "임지민",
      "hand": "우투",
      "stat": "ERA 5.40 · 4승 5패 · 6세이브",
      "note": ""
     },
     {
      "name": "김영규",
      "hand": "좌투",
      "stat": "ERA 3.92 · 1승 2패 · 19탈삼진",
      "note": ""
     },
     {
      "name": "임정호",
      "hand": "좌투",
      "stat": "ERA 7.62 · 0승 0패 · 13탈삼진",
      "note": ""
     },
     {
      "name": "류진욱",
      "hand": "우투",
      "stat": "ERA 8.72 · 3승 7패 · 27탈삼진",
      "note": ""
     },
     {
      "name": "송명기",
      "hand": "우투",
      "stat": "ERA 6.75 · 1승 3패 · 37탈삼진",
      "note": ""
     },
     {
      "name": "손주환",
      "hand": "우투",
      "stat": "ERA 7.45 · 2승 3패 · 42탈삼진",
      "note": ""
     }
    ]
   }
  },
  "KIWOOM": {
   "id": "KIWOOM",
   "name": "키움 히어로즈",
   "short": "키움",
   "eng": "HEROES",
   "colors": {
    "primary": "#7A0C1E",
    "dark": "#3A0510",
    "accent": "#F2C14E",
    "onPrimary": "#FFFFFF",
    "onAccent": "#1A1A1A"
   },
   "result": "2026 10위 (50승 90패 4무)",
   "comment": "김호령·정철원 합류, 고척에서 도약",
   "moves": [
    {
     "type": "in",
     "title": "김호령 영입",
     "detail": "KIA → 키움 FA · 4년 최대 55억 (12.20)"
    },
    {
     "type": "in",
     "title": "정철원 영입",
     "detail": "롯데 ↔ 키움 1:1 트레이드 (임지열↔정철원, 11.20)"
    },
    {
     "type": "keep",
     "title": "외국인 3인 재계약",
     "detail": "알칸타라 110만 · 데이비슨 110만 · 히우라 80만"
    },
    {
     "type": "in",
     "title": "후쿠타니 코지 영입",
     "detail": "아시아쿼터 우완 · 연봉 20만 달러 (11.19)"
    },
    {
     "type": "out",
     "title": "결별",
     "detail": "유토(아시아쿼터) · 브룩스 · 로젠버그 · 와일스"
    },
    {
     "type": "etc",
     "title": "상무 전역",
     "detail": "장재영·이승원·이종민 복귀 (11.11)"
    }
   ],
   "preset": {
    "comment": "김호령·정철원 합류, 고척에서 도약",
    "lineup": [
     {
      "name": "김호령",
      "pos": "CF",
      "hand": "우타"
     },
     {
      "name": "서건창",
      "pos": "2B",
      "hand": "좌타"
     },
     {
      "name": "히우라",
      "pos": "LF",
      "hand": "우타"
     },
     {
      "name": "데이비슨",
      "pos": "1B",
      "hand": "우타"
     },
     {
      "name": "안치홍",
      "pos": "DH",
      "hand": "우타"
     },
     {
      "name": "박찬혁",
      "pos": "RF",
      "hand": "우타"
     },
     {
      "name": "김웅빈",
      "pos": "3B",
      "hand": "좌타"
     },
     {
      "name": "김건희",
      "pos": "C",
      "hand": "우타"
     },
     {
      "name": "권혁빈",
      "pos": "SS",
      "hand": "우타"
     }
    ],
    "rotation": [
     {
      "name": "알칸타라",
      "hand": "우투"
     },
     {
      "name": "안우진",
      "hand": "우투"
     },
     {
      "name": "하영민",
      "hand": "우투"
     },
     {
      "name": "후쿠타니 코지",
      "hand": "우투"
     },
     {
      "name": "박준현",
      "hand": "우투"
     }
    ],
    "closer": {
     "name": "정철원",
     "hand": "우투"
    },
    "setup": [
     {
      "name": "원종현",
      "hand": "우언"
     },
     {
      "name": "박정훈",
      "hand": "좌투"
     }
    ]
   },
   "pool": {
    "batters": [
     {
      "name": "김호령",
      "pos": "CF",
      "hand": "우타",
      "stat": "타율 .267 · 13홈런 · 68타점",
      "note": "KIA → 키움 FA (4년 최대 55억, 12.20)"
     },
     {
      "name": "서건창",
      "pos": "2B",
      "hand": "좌타",
      "stat": "타율 .308 · 3홈런 · 32타점",
      "note": ""
     },
     {
      "name": "히우라",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .272 · 13홈런 · 43타점",
      "note": ""
     },
     {
      "name": "데이비슨",
      "pos": "1B",
      "hand": "우타",
      "stat": "타율 .297 · 28홈런 · 89타점",
      "note": ""
     },
     {
      "name": "안치홍",
      "pos": "DH",
      "hand": "우타",
      "stat": "타율 .259 · 9홈런 · 53타점",
      "note": ""
     },
     {
      "name": "박찬혁",
      "pos": "RF",
      "hand": "우타",
      "stat": "타율 .237 · 12홈런 · 45타점",
      "note": ""
     },
     {
      "name": "김웅빈",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .253 · 9홈런 · 32타점",
      "note": ""
     },
     {
      "name": "김건희",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .268 · 8홈런 · 50타점",
      "note": ""
     },
     {
      "name": "권혁빈",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .226 · 0홈런 · 23타점",
      "note": ""
     },
     {
      "name": "추재현",
      "pos": "LF",
      "hand": "좌타",
      "stat": "타율 .283 · 4홈런 · 20타점",
      "note": ""
     },
     {
      "name": "최주환",
      "pos": "1B",
      "hand": "좌타",
      "stat": "타율 .229 · 3홈런 · 30타점",
      "note": ""
     },
     {
      "name": "임병욱",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .246 · 11홈런 · 34타점",
      "note": ""
     },
     {
      "name": "이형종",
      "pos": "LF",
      "hand": "우타",
      "stat": "타율 .207 · 5홈런 · 19타점",
      "note": ""
     },
     {
      "name": "여동욱",
      "pos": "3B",
      "hand": "우타",
      "stat": "타율 .176 · 5홈런 · 13타점",
      "note": ""
     },
     {
      "name": "박주홍",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .212 · 2홈런 · 8타점",
      "note": ""
     },
     {
      "name": "김동헌",
      "pos": "C",
      "hand": "우타",
      "stat": "타율 .198 · 2홈런 · 14타점",
      "note": ""
     },
     {
      "name": "이주형",
      "pos": "CF",
      "hand": "좌타",
      "stat": "타율 .245 · 2홈런 · 12타점",
      "note": ""
     },
     {
      "name": "어준서",
      "pos": "SS",
      "hand": "좌타",
      "stat": "타율 .230 · 0홈런 · 3타점",
      "note": ""
     },
     {
      "name": "오선진",
      "pos": "SS",
      "hand": "우타",
      "stat": "타율 .191 · 0홈런 · 3타점",
      "note": ""
     },
     {
      "name": "김지석",
      "pos": "3B",
      "hand": "좌타",
      "stat": "타율 .224 · 1홈런 · 3타점",
      "note": ""
     }
    ],
    "pitchers": [
     {
      "name": "알칸타라",
      "hand": "우투",
      "stat": "ERA 3.87 · 9승 9패 · 137탈삼진",
      "note": ""
     },
     {
      "name": "안우진",
      "hand": "우투",
      "stat": "ERA 3.54 · 5승 8패 · 132탈삼진",
      "note": ""
     },
     {
      "name": "하영민",
      "hand": "우투",
      "stat": "ERA 4.37 · 8승 9패 · 115탈삼진",
      "note": ""
     },
     {
      "name": "후쿠타니 코지",
      "hand": "우투",
      "stat": "2027 신규 · 아시아쿼터 20만 달러",
      "note": "NPB 14시즌 베테랑 우완 (11.19)"
     },
     {
      "name": "박준현",
      "hand": "우투",
      "stat": "ERA 5.75 · 1승 10패 · 87탈삼진",
      "note": ""
     },
     {
      "name": "정철원",
      "hand": "우투",
      "stat": "2026 롯데 ERA 6.75 · 3홀드",
      "note": "롯데 ↔ 키움 1:1 트레이드 (11.20)"
     },
     {
      "name": "원종현",
      "hand": "우언",
      "stat": "ERA 6.19 · 1승 4패 · 7세이브",
      "note": ""
     },
     {
      "name": "박정훈",
      "hand": "좌투",
      "stat": "ERA 5.71 · 2승 3패 · 11홀드",
      "note": ""
     },
     {
      "name": "배동현",
      "hand": "우투",
      "stat": "ERA 6.28 · 4승 8패 · 66탈삼진",
      "note": ""
     },
     {
      "name": "전준표",
      "hand": "우투",
      "stat": "ERA 4.29 · 0승 6패 · 37탈삼진",
      "note": ""
     },
     {
      "name": "조영건",
      "hand": "우투",
      "stat": "ERA 4.50 · 1승 1패 · 6홀드",
      "note": ""
     },
     {
      "name": "김성진",
      "hand": "우투",
      "stat": "ERA 6.25 · 2승 3패 · 8홀드",
      "note": ""
     },
     {
      "name": "박진형",
      "hand": "우투",
      "stat": "ERA 4.10 · 4승 2패 · 28탈삼진",
      "note": ""
     },
     {
      "name": "김재웅",
      "hand": "좌투",
      "stat": "ERA 9.30 · 0승 2패 · 5세이브",
      "note": ""
     },
     {
      "name": "정다훈",
      "hand": "우투",
      "stat": "ERA 6.11 · 1승 0패 · 15탈삼진",
      "note": ""
     },
     {
      "name": "김윤하",
      "hand": "우투",
      "stat": "ERA 6.83 · 1승 2패 · 21탈삼진",
      "note": ""
     }
    ]
   }
  }
 }
};
