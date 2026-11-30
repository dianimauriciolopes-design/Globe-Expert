/**
 * Population (habitants) et superficie (km²) par code ISO.
 * Ordres de grandeur ~2023 : suffisants pour les duels et les fiches pays,
 * pas pour un annuaire statistique. Les duels évitent les écarts < 15 %.
 */
export interface Fact {
  pop: number;
  area: number;
}

export const FACTS: Record<string, Fact> = {
  DZ: { pop: 45600000, area: 2381741 }, AO: { pop: 36700000, area: 1246700 }, BJ: { pop: 13700000, area: 112622 },
  BW: { pop: 2630000, area: 581730 }, BF: { pop: 23250000, area: 274200 }, BI: { pop: 13240000, area: 27834 },
  CV: { pop: 598000, area: 4033 }, CM: { pop: 28650000, area: 475442 }, CF: { pop: 5740000, area: 622984 },
  TD: { pop: 18280000, area: 1284000 }, KM: { pop: 850000, area: 1862 }, CG: { pop: 6100000, area: 342000 },
  CD: { pop: 102260000, area: 2344858 }, CI: { pop: 28870000, area: 322463 }, DJ: { pop: 1140000, area: 23200 },
  EG: { pop: 112700000, area: 1002450 }, GQ: { pop: 1710000, area: 28051 }, ER: { pop: 3750000, area: 117600 },
  SZ: { pop: 1210000, area: 17364 }, ET: { pop: 126500000, area: 1104300 }, GA: { pop: 2440000, area: 267668 },
  GM: { pop: 2770000, area: 11295 }, GH: { pop: 34120000, area: 238533 }, GN: { pop: 14190000, area: 245857 },
  GW: { pop: 2150000, area: 36125 }, KE: { pop: 55100000, area: 580367 }, LS: { pop: 2330000, area: 30355 },
  LR: { pop: 5420000, area: 111369 }, LY: { pop: 6890000, area: 1759540 }, MG: { pop: 30330000, area: 587041 },
  MW: { pop: 20930000, area: 118484 }, ML: { pop: 23290000, area: 1240192 }, MR: { pop: 4860000, area: 1030700 },
  MU: { pop: 1300000, area: 2040 }, MA: { pop: 37840000, area: 446550 }, MZ: { pop: 33900000, area: 801590 },
  NA: { pop: 2600000, area: 824292 }, NE: { pop: 27200000, area: 1267000 }, NG: { pop: 223800000, area: 923768 },
  RW: { pop: 14100000, area: 26338 }, ST: { pop: 231000, area: 964 }, SN: { pop: 17760000, area: 196722 },
  SC: { pop: 108000, area: 452 }, SL: { pop: 8790000, area: 71740 }, SO: { pop: 18140000, area: 637657 },
  ZA: { pop: 60410000, area: 1221037 }, SS: { pop: 11090000, area: 644329 }, SD: { pop: 48110000, area: 1861484 },
  TZ: { pop: 67440000, area: 947303 }, TG: { pop: 9050000, area: 56785 }, TN: { pop: 12460000, area: 163610 },
  UG: { pop: 48580000, area: 241550 }, ZM: { pop: 20570000, area: 752612 }, ZW: { pop: 16670000, area: 390757 },

  AF: { pop: 42240000, area: 652230 }, AM: { pop: 2780000, area: 29743 }, AZ: { pop: 10410000, area: 86600 },
  BH: { pop: 1490000, area: 778 }, BD: { pop: 172950000, area: 147570 }, BT: { pop: 787000, area: 38394 },
  BN: { pop: 452000, area: 5765 }, KH: { pop: 16940000, area: 181035 }, CN: { pop: 1425670000, area: 9596961 },
  CY: { pop: 1260000, area: 9251 }, GE: { pop: 3730000, area: 69700 }, IN: { pop: 1428630000, area: 3287263 },
  ID: { pop: 277530000, area: 1904569 }, IR: { pop: 89170000, area: 1648195 }, IQ: { pop: 45500000, area: 438317 },
  IL: { pop: 9170000, area: 22072 }, JP: { pop: 123290000, area: 377975 }, JO: { pop: 11330000, area: 89342 },
  KZ: { pop: 19600000, area: 2724900 }, KW: { pop: 4310000, area: 17818 }, KG: { pop: 6730000, area: 199951 },
  LA: { pop: 7630000, area: 236800 }, LB: { pop: 5490000, area: 10452 }, MY: { pop: 34310000, area: 330803 },
  MV: { pop: 521000, area: 298 }, MN: { pop: 3450000, area: 1564110 }, MM: { pop: 54580000, area: 676578 },
  NP: { pop: 30900000, area: 147181 }, KP: { pop: 26160000, area: 120540 }, KR: { pop: 51780000, area: 100210 },
  OM: { pop: 4640000, area: 309500 }, PK: { pop: 240480000, area: 881913 }, PH: { pop: 117340000, area: 300000 },
  QA: { pop: 2720000, area: 11586 }, SA: { pop: 36950000, area: 2149690 }, SG: { pop: 6010000, area: 735 },
  LK: { pop: 21890000, area: 65610 }, SY: { pop: 23230000, area: 185180 }, TJ: { pop: 10140000, area: 143100 },
  TH: { pop: 71800000, area: 513120 }, TL: { pop: 1360000, area: 14874 }, TR: { pop: 85330000, area: 783562 },
  TM: { pop: 6520000, area: 488100 }, AE: { pop: 9520000, area: 83600 }, UZ: { pop: 35160000, area: 448978 },
  VN: { pop: 98860000, area: 331212 }, YE: { pop: 34450000, area: 527968 },

  AL: { pop: 2830000, area: 28748 }, AD: { pop: 80000, area: 468 }, AT: { pop: 8960000, area: 83879 },
  BY: { pop: 9500000, area: 207600 }, BE: { pop: 11690000, area: 30528 }, BA: { pop: 3210000, area: 51197 },
  BG: { pop: 6690000, area: 110879 }, HR: { pop: 4010000, area: 56594 }, CZ: { pop: 10500000, area: 78867 },
  DK: { pop: 5910000, area: 43094 }, EE: { pop: 1320000, area: 45227 }, FI: { pop: 5550000, area: 338455 },
  FR: { pop: 64760000, area: 551695 }, DE: { pop: 83290000, area: 357588 }, GR: { pop: 10340000, area: 131957 },
  HU: { pop: 10160000, area: 93028 }, IS: { pop: 376000, area: 103000 }, IE: { pop: 5060000, area: 70273 },
  IT: { pop: 58870000, area: 302068 }, LV: { pop: 1830000, area: 64589 }, LI: { pop: 39000, area: 160 },
  LT: { pop: 2720000, area: 65300 }, LU: { pop: 655000, area: 2586 }, MT: { pop: 535000, area: 316 },
  MD: { pop: 3440000, area: 33846 }, MC: { pop: 36000, area: 2 }, ME: { pop: 626000, area: 13812 },
  NL: { pop: 17620000, area: 41850 }, MK: { pop: 2090000, area: 25713 }, NO: { pop: 5470000, area: 385207 },
  PL: { pop: 41030000, area: 312696 }, PT: { pop: 10250000, area: 92212 }, RO: { pop: 19890000, area: 238397 },
  RU: { pop: 144440000, area: 17098246 }, SM: { pop: 33600, area: 61 }, RS: { pop: 7150000, area: 88361 },
  SK: { pop: 5790000, area: 49035 }, SI: { pop: 2120000, area: 20273 }, ES: { pop: 47520000, area: 505990 },
  SE: { pop: 10610000, area: 450295 }, CH: { pop: 8800000, area: 41285 }, UA: { pop: 36740000, area: 603500 },
  GB: { pop: 67740000, area: 242495 }, VA: { pop: 800, area: 0.44 },

  AG: { pop: 94000, area: 442 }, BS: { pop: 412000, area: 13878 }, BB: { pop: 281000, area: 430 },
  BZ: { pop: 411000, area: 22966 }, CA: { pop: 38780000, area: 9984670 }, CR: { pop: 5210000, area: 51100 },
  CU: { pop: 11190000, area: 109884 }, DM: { pop: 73000, area: 751 }, DO: { pop: 11330000, area: 48671 },
  SV: { pop: 6360000, area: 21041 }, GD: { pop: 126000, area: 344 }, GT: { pop: 18090000, area: 108889 },
  HT: { pop: 11720000, area: 27750 }, HN: { pop: 10590000, area: 112492 }, JM: { pop: 2830000, area: 10991 },
  MX: { pop: 128460000, area: 1964375 }, NI: { pop: 7050000, area: 130373 }, PA: { pop: 4470000, area: 75417 },
  KN: { pop: 47000, area: 261 }, LC: { pop: 180000, area: 616 }, VC: { pop: 104000, area: 389 },
  TT: { pop: 1530000, area: 5130 }, US: { pop: 339990000, area: 9833517 },

  AR: { pop: 45770000, area: 2780400 }, BO: { pop: 12390000, area: 1098581 }, BR: { pop: 216420000, area: 8515767 },
  CL: { pop: 19630000, area: 756102 }, CO: { pop: 52090000, area: 1141748 }, EC: { pop: 18190000, area: 283561 },
  GY: { pop: 813000, area: 214969 }, PY: { pop: 6860000, area: 406752 }, PE: { pop: 34350000, area: 1285216 },
  SR: { pop: 623000, area: 163820 }, UY: { pop: 3420000, area: 176215 }, VE: { pop: 28840000, area: 916445 },

  AU: { pop: 26440000, area: 7692024 }, FJ: { pop: 936000, area: 18274 }, KI: { pop: 133000, area: 811 },
  MH: { pop: 41600, area: 181 }, FM: { pop: 115000, area: 702 }, NR: { pop: 12800, area: 21 },
  NZ: { pop: 5230000, area: 268021 }, PW: { pop: 18100, area: 459 }, PG: { pop: 10330000, area: 462840 },
  WS: { pop: 225000, area: 2842 }, SB: { pop: 740000, area: 28896 }, TO: { pop: 107000, area: 747 },
  TV: { pop: 11400, area: 26 }, VU: { pop: 334000, area: 12189 },
};

const NF = new Intl.NumberFormat('fr-CH');

export function fmtPop(n: number): string {
  if (n >= 1000000) return `${NF.format(Math.round(n / 100000) / 10)} M`;
  if (n >= 10000) return `${NF.format(Math.round(n / 1000))} 000`;
  return NF.format(n);
}

export function fmtArea(n: number): string {
  return `${NF.format(n < 10 ? n : Math.round(n))} km²`;
}
