// Moscow, 25 December 2026. Comparison prices per package. No automatic orders.
(function(root){
 const products={
 "rope": {
  "name": "Трос оцинкованный Ø4 мм",
  "price": 678,
  "pack": 10,
  "url": "https://www.ozon.ru/product/tros-stalnoy-otsinkovannyy-4-mm-10-metrov-1872808113/"
 },
 "eye": {
  "name": "D-скоба A4, 6 мм с пальцем",
  "price": 253,
  "pack": 2,
  "url": "https://www.ozon.ru/product/skoba-takelazhnaya-d-obraznaya-nerzhaveyushchaya-stal-a4-6-mm-shakl-dlya-trosa-i-tsepi-5147004747/"
 },
 "thimble": {
  "name": "Коуш Ø4 мм",
  "price": 100,
  "pack": 2,
  "url": "https://www.ozon.ru/product/koush-dlya-trosa-4-mm-stalnoy-otsinkovannyy-dlya-trosa-i-kanata-takelazhnyy-din-6899-nabor-2-sht-1108190397/"
 },
 "pad": {
  "name": "Обушок на пластине 6 × 40 × 35 мм",
  "price": 597,
  "pack": 4,
  "url": "https://www.ozon.ru/product/obushok-na-pryamougolnoy-plastine-6h40h35-mm-art-8225-nerzhaveyushchaya-stal-4-sht-1645186168/"
 },
 "bolt2": {
  "name": "Винт М5 × 70, DIN 965",
  "price": 118,
  "pack": 10,
  "url": "https://www.ozon.ru/product/vint-potaynoy-din-965-m5h70-10-sht-917011230/"
 },
 "nut": {
  "name": "Гайка М5 самоконтрящаяся",
  "price": 84,
  "pack": 50,
  "url": "https://www.ozon.ru/product/gayka-m5-otsinkovannaya-samokontryashchayasya-50-shtuk-2504694674/"
 },
 "washer": {
  "name": "Шайба М5 увеличенная",
  "price": 113,
  "pack": 100,
  "url": "https://www.ozon.ru/product/shayba-m5-uvelichennaya-100-shtuk-shayba-ploskaya-usilennaya-kuzovnaya-din9021-3175066167/"
 },
 "turn": {
  "name": "Талреп М6 вилка-вилка",
  "price": 278,
  "pack": 1,
  "url": "https://www.ozon.ru/product/talrep-nerzhaveyushchiy-a4-m6-vilka-vilka-din-1478-1-sht-4424722653/"
 },
 "link": {
  "name": "Звено винтовое А4, 6 мм",
  "price": 242,
  "pack": 1,
  "url": "https://www.ozon.ru/product/karabin-nerzhaveyushchiy-6-mm-art-9077-a4-vintovoy-dlya-soedineniya-tsepey-1-sht-745293305/"
 },
 "pla": {
  "name": "PLA, 1,75 мм, белый, 1 кг",
  "price": 2004,
  "pack": 1,
  "url": "https://www.ozon.ru/product/pla-plastik-dlya-3d-printera-1-75-mm-belyy-1-kg-4701928086/"
 },
 "pap2": {
  "name": "Бумага A3, 200 г/м²",
  "price": 306,
  "pack": 20,
  "url": "https://www.ozon.ru/product/bumaga-papka-dlya-akvareli-belaya-dlya-risovaniya-bolshogo-formata-a3-20-l-200-g-m2-297h420-mm-6225428398/"
 },
 "short": {
  "name": "Винт М5 × 40, DIN 965",
  "price": 99,
  "pack": 10,
  "url": "https://www.ozon.ru/product/vint-potaynoy-din-965-m5h40-10-sht-1530745044/"
 },
 "crimp": {
  "name": "Втулка алюминиевая для троса 4 мм",
  "price": 181,
  "pack": 10,
  "url": "https://www.wildberries.ru/catalog/460545784/detail.aspx"
 },
 "alum": {
  "name": "Профиль АД31Т1 40 × 25 × 2 мм, 5 × 1,8 м",
  "price": 6406,
  "pack": 9,
  "url": "https://www.ozon.ru/product/alyuminievyy-profil-40h25h2-mm-komplekt-5-shtuk-po-1800-mm-ad31t1-6650247407/"
 }
};
 root.PartsCatalog=products;
 if(typeof module!=='undefined')module.exports=products;
})(globalThis);
