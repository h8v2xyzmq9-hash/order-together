/**
 * =====================================================================
 *  식당 / 메뉴 정적 데이터
 * =====================================================================
 *  실제 서비스라면 DB나 외부 API에서 가져오겠지만, 포트폴리오에서는
 *  "실시간 동기화·정산 로직"에 집중하기 위해 정적 데이터로 둡니다.
 *  (기존 '예산별 배달 가게' 프로젝트의 데이터를 가져와 교체해도 됩니다.)
 */
import type { Restaurant, MenuItem } from "./types";

export const RESTAURANTS: Restaurant[] = [
  {
    id: "chicken-house",
    name: "황금 치킨하우스",
    category: "치킨",
    deliveryFee: 3000,
    menu: [
      { id: "fried", name: "후라이드 치킨", price: 18000, description: "바삭한 기본 후라이드" },
      { id: "soy", name: "간장 치킨", price: 19000, description: "달짝지근한 간장 소스" },
      { id: "half", name: "반반 치킨", price: 19500, description: "후라이드 + 양념" },
      { id: "cheese-ball", name: "치즈볼 (8개)", price: 6000 },
      { id: "cola", name: "콜라 1.25L", price: 2500 },
    ],
  },
  {
    id: "pizza-lab",
    name: "피자 연구소",
    category: "피자",
    deliveryFee: 2500,
    menu: [
      { id: "pepperoni", name: "페퍼로니 피자 (L)", price: 24900 },
      { id: "potato", name: "포테이토 피자 (L)", price: 26900 },
      { id: "cheese", name: "치즈 피자 (M)", price: 19900 },
      { id: "wings", name: "핫윙 6조각", price: 7900 },
      { id: "sprite", name: "사이다 500ml", price: 2000 },
    ],
  },
  {
    id: "bunsik-corner",
    name: "모퉁이 분식",
    category: "분식",
    deliveryFee: 2000,
    menu: [
      { id: "tteok", name: "떡볶이 (2인)", price: 9000 },
      { id: "kimbap", name: "참치 김밥", price: 4500 },
      { id: "sundae", name: "순대 (소)", price: 5000 },
      { id: "twigim", name: "모둠 튀김 (5개)", price: 5500 },
      { id: "ramen", name: "라면", price: 4000 },
    ],
  },
  {
    id: "banchan-house",
    name: "경진이네 반찬가게",
    category: "반찬",
    deliveryFee: 3000,
    menu: [
      { id: "jeyuk", name: "제육볶음 (300g)", price: 9500, description: "달콤한 고추장 양념" },
      { id: "bulgogi", name: "소불고기 (300g)", price: 11000 },
      { id: "gyeran-mari", name: "계란말이", price: 5500 },
      { id: "kimchi-jjigae", name: "김치찌개 (2인)", price: 9000 },
      { id: "doenjang", name: "된장찌개 (2인)", price: 8000 },
      { id: "myeolchi", name: "멸치볶음", price: 4000 },
      { id: "kongnamul", name: "콩나물무침", price: 3000 },
      { id: "gamja", name: "감자조림", price: 4000 },
      { id: "jangjorim", name: "장조림", price: 6500 },
      { id: "rice", name: "흰밥 (1공기)", price: 1500 },
    ],
  },
];

/** id로 식당 찾기. 없으면 undefined (호출 측에서 처리) */
export function findRestaurant(id: string): Restaurant | undefined {
  return RESTAURANTS.find((r) => r.id === id);
}

/** 식당 + 메뉴 id로 메뉴 찾기 */
export function findMenuItem(restaurantId: string, menuItemId: string): MenuItem | undefined {
  return findRestaurant(restaurantId)?.menu.find((m) => m.id === menuItemId);
}
