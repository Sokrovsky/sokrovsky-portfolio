const DATA_URL = './data/income.json';
const DAYS_PER_MONTH = 30.4375;
const RU_NAMES = {AGO:'Ангола',ALB:'Албания',ARE:'ОАЭ',ARG:'Аргентина',ARM:'Армения',AUS:'Австралия',AUT:'Австрия',AZE:'Азербайджан',BDI:'Бурунди',BEL:'Бельгия',BEN:'Бенин',BFA:'Буркина-Фасо',BGD:'Бангладеш',BGR:'Болгария',BIH:'Босния и Герцеговина',BLR:'Беларусь',BOL:'Боливия',BRA:'Бразилия',BTN:'Бутан',BWA:'Ботсвана',CAF:'ЦАР',CAN:'Канада',CHE:'Швейцария',CHL:'Чили',CHN:'Китай',CIV:'Кот-д’Ивуар',CMR:'Камерун',COD:'ДР Конго',COG:'Республика Конго',COL:'Колумбия',CRI:'Коста-Рика',CYP:'Кипр',CZE:'Чехия',DEU:'Германия',DNK:'Дания',DOM:'Доминиканская Республика',DZA:'Алжир',ECU:'Эквадор',EGY:'Египет',ESP:'Испания',EST:'Эстония',ETH:'Эфиопия',FIN:'Финляндия',FJI:'Фиджи',FRA:'Франция',GAB:'Габон',GBR:'Великобритания',GEO:'Грузия',GHA:'Гана',GIN:'Гвинея',GMB:'Гамбия',GNB:'Гвинея-Бисау',GRC:'Греция',GTM:'Гватемала',HND:'Гондурас',HRV:'Хорватия',HTI:'Гаити',HUN:'Венгрия',IDN:'Индонезия',IND:'Индия',IRL:'Ирландия',IRN:'Иран',IRQ:'Ирак',ISL:'Исландия',ISR:'Израиль',ITA:'Италия',JAM:'Ямайка',JOR:'Иордания',JPN:'Япония',KAZ:'Казахстан',KEN:'Кения',KGZ:'Кыргызстан',KOR:'Южная Корея',LAO:'Лаос',LBN:'Ливан',LBR:'Либерия',LKA:'Шри-Ланка',LSO:'Лесото',LTU:'Литва',LUX:'Люксембург',LVA:'Латвия',MAR:'Марокко',MDA:'Молдова',MDG:'Мадагаскар',MEX:'Мексика',MKD:'Северная Македония',MLI:'Мали',MLT:'Мальта',MMR:'Мьянма',MNE:'Черногория',MNG:'Монголия',MOZ:'Мозамбик',MRT:'Мавритания',MUS:'Маврикий',MWI:'Малави',MYS:'Малайзия',NAM:'Намибия',NER:'Нигер',NGA:'Нигерия',NIC:'Никарагуа',NLD:'Нидерланды',NOR:'Норвегия',NPL:'Непал',PAK:'Пакистан',PAN:'Панама',PER:'Перу',PHL:'Филиппины',PNG:'Папуа — Новая Гвинея',POL:'Польша',PRT:'Португалия',PRY:'Парагвай',PSE:'Палестина',QAT:'Катар',ROU:'Румыния',RUS:'Россия',RWA:'Руанда',SDN:'Судан',SEN:'Сенегал',SLE:'Сьерра-Леоне',SLV:'Сальвадор',SRB:'Сербия',SSD:'Южный Судан',SVK:'Словакия',SVN:'Словения',SWE:'Швеция',SWZ:'Эсватини',TCD:'Чад',TGO:'Того',THA:'Таиланд',TJK:'Таджикистан',TKM:'Туркменистан',TLS:'Восточный Тимор',TUN:'Тунис',TUR:'Турция',TZA:'Танзания',UGA:'Уганда',UKR:'Украина',URY:'Уругвай',USA:'США',UZB:'Узбекистан',VNM:'Вьетнам',ZAF:'ЮАР',ZMB:'Замбия'};
const $ = (selector) => document.querySelector(selector);
const form = $('#compare-form');
const status = $('#status');
let dataset;
let current = null;

function nameOf(country) { return RU_NAMES[country.iso3] || country.name; }
function optionLabel(country) { return `${nameOf(country)} · ${country.iso3}`; }
function roundRank(rank) { return Math.min(99, Math.max(1, Math.round(rank))); }
function interpolateRank(curve, value) {
  if (!Array.isArray(curve) || !curve.length || !(value > 0)) return null;
  if (value <= curve[0]) return 0.5;
  const last = curve.length - 1;
  if (value >= curve[last]) return 99.5;
  let lo = 0, hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (curve[mid] <= value) lo = mid; else hi = mid;
  }
  const a = curve[lo], b = curve[hi];
  const t = (b > a && a > 0) ? (Math.log(value) - Math.log(a)) / (Math.log(b) - Math.log(a)) : 0;
  return ((lo + t) / last) * 100;
}
function ordinal(rank) { return `примерно ${roundRank(rank)}-й процентиль`; }
function welfareLabel(country) { return country.welfare === 'income' ? 'доход' : 'потребление'; }
function currencyFormatter(code, compact = false) {
  try { return new Intl.NumberFormat('ru-RU', {style:'currency',currency:code,maximumFractionDigits:0,notation:compact?'compact':'standard'}); }
  catch { return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}); }
}
function localEquivalent(dailyPPP, country, household) {
  return dailyPPP * country.ppp * country.infl * DAYS_PER_MONTH * household;
}
function incomeDailyPPP(monthly, household, country) {
  return monthly / household / DAYS_PER_MONTH / country.ppp / country.infl;
}
function setRankCard(prefix, country, rank, dailyPPP) {
  $(`#${prefix}-name`).textContent = country ? nameOf(country) : 'Весь мир';
  $(`#${prefix}-rank`).textContent = `${roundRank(rank)}%`;
  $(`#${prefix}-meter`).style.width = `${roundRank(rank)}%`;
  const equivalent = country ? currencyFormatter(country.currency,true).format(localEquivalent(dailyPPP,country,1)) : `$${dailyPPP.toFixed(1)} PPP/день`;
  const detail = country
    ? `Около ${equivalent} на человека в месяц · данные ${country.year}, показатель: ${welfareLabel(country)}.`
    : `Оценка на общем мировом распределении; бюджет приведён к долларам 2021 PPP.`;
  $(`#${prefix}-detail`).textContent = detail;
}
function curvePath(curve, minLog, maxLog, width, height, samples = 100) {
  const last = curve.length - 1;
  const points = [];
  for (let i=0;i<samples;i++) {
    const pct = i/(samples-1);
    const value = curve[Math.min(last,Math.round(pct*last))];
    const x = pct*width;
    const y = height - ((Math.log(Math.max(value,0.01))-minLog)/(maxLog-minLog))*height;
    points.push(`${i?'L':'M'}${x.toFixed(1)},${Math.max(0,Math.min(height,y)).toFixed(1)}`);
  }
  return points.join(' ');
}
function drawChart(home, dailyPPP, homeRank, worldRank) {
  const all = [...home.p, ...dataset.global.q].filter(v=>v>0);
  const minLog=Math.log(Math.min(...all)), maxLog=Math.log(Math.max(...all));
  const w=900,h=190;
  const homeCurve=curvePath(home.p,minLog,maxLog,w,h);
  const worldCurve=curvePath(dataset.global.q,minLog,maxLog,w,h);
  const yFor=value=>h-((Math.log(Math.max(value,.01))-minLog)/(maxLog-minLog))*h;
  const xHome=homeRank/100*w, xWorld=worldRank/100*w;
  const yHome=yFor(dailyPPP), yWorld=yFor(dailyPPP);
  $('#distribution-chart').innerHTML=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${worldCurve}" fill="none" stroke="#e58b6a" stroke-width="2.5" vector-effect="non-scaling-stroke"/><path d="${homeCurve}" fill="none" stroke="#718c23" stroke-width="2.5" vector-effect="non-scaling-stroke"/><line x1="${xHome}" x2="${xHome}" y1="${yHome}" y2="${h}" stroke="#718c23" stroke-dasharray="4 5"/><circle cx="${xHome}" cy="${yHome}" r="5" fill="#17231e"/><line x1="${xWorld}" x2="${xWorld}" y1="${yWorld}" y2="${h}" stroke="#e58b6a" stroke-dasharray="4 5" opacity=".8"/><text x="12" y="17" fill="#737b70" font-size="10">ВЫШЕ ДОХОД ↑</text><text x="12" y="${h-7}" fill="#737b70" font-size="10">НИЖЕ ДОХОД</text><text x="${w-30}" y="${h-7}" fill="#737b70" font-size="10">100%</text></svg>`;
  $('#distribution-chart').setAttribute('aria-label',`Процентильное распределение: ${nameOf(home)} около ${roundRank(homeRank)}%, мир около ${roundRank(worldRank)}%.`);
}
function updateDestination() {
  if (!current) return;
  const target=dataset.countries.find(c=>c.iso3===$('#target-country').value);
  if (!target) return;
  const rank=interpolateRank(target.p,current.dailyPPP);
  const home= current.home;
  $('#target-rank').textContent=`${roundRank(rank)}%`;
  const topShare=Math.max(1,100-roundRank(rank));
  $('#target-summary').textContent=`С той же покупательной способностью доход был бы выше, чем у примерно ${roundRank(rank)}% жителей: это около верхних ${topShare}% распределения. В ${nameOf(home)} исходная оценка — ${roundRank(current.homeRank)}-й процентиль. Местный показатель — ${welfareLabel(target)}, обследование ${target.year} года.`;
  $('#target-equivalent').textContent=currencyFormatter(target.currency).format(localEquivalent(current.dailyPPP,target,current.household));
  $('#chart-budget').textContent=`${currencyFormatter(home.currency,true).format(current.monthly)} / мес.`;
}
function renderResults(home, monthly, household) {
  const dailyPPP=incomeDailyPPP(monthly,household,home);
  const homeRank=interpolateRank(home.p,dailyPPP);
  const worldRank=interpolateRank(dataset.global.q,dailyPPP);
  current={home,monthly,household,dailyPPP,homeRank,worldRank};
  $('#home-flag').textContent=home.iso3;
  setRankCard('home',home,homeRank,dailyPPP);
  setRankCard('world',null,worldRank,dailyPPP);
  drawChart(home,dailyPPP,homeRank,worldRank);
  $('#results').hidden=false;
  updateDestination();
  status.textContent=`Расчёт готов. Исходная оценка: ${ordinal(homeRank)} в ${nameOf(home)}.`;
  status.classList.remove('error');
}
function populateCountries() {
  const sort=(a,b)=>nameOf(a).localeCompare(nameOf(b),'ru');
  const countries=[...dataset.countries].sort(sort);
  for (const select of [$('#home-country'),$('#target-country')]) {
    select.replaceChildren(...countries.map(country=>{const option=document.createElement('option');option.value=country.iso3;option.textContent=optionLabel(country);return option;}));
  }
  $('#home-country').value=dataset.countries.some(c=>c.iso3==='RUS')?'RUS':countries[0].iso3;
  $('#target-country').value=dataset.countries.some(c=>c.iso3==='ZWE')?'ZWE':(dataset.countries.some(c=>c.iso3==='ZAF')?'ZAF':'USA');
  updateCurrency();
  status.textContent=`Данные готовы: ${dataset.countries.length} стран, глобальная кривая World Bank PIP.`;
}
function updateCurrency() {
  const country=dataset?.countries.find(c=>c.iso3===$('#home-country').value);
  if(country) $('#currency-code').textContent=country.currency;
}
async function copyResult() {
  if(!current) return;
  const target=dataset.countries.find(c=>c.iso3===$('#target-country').value);
  const message=`Масштаб: доходное положение — около ${roundRank(current.homeRank)}-го процентиля в ${nameOf(current.home)}, ${roundRank(current.worldRank)}-го в мире и ${roundRank(interpolateRank(target.p,current.dailyPPP))}-го в ${nameOf(target)}. Оценка по данным World Bank PIP; это сравнение дохода/потребления, не качества жизни.`;
  try { await navigator.clipboard.writeText(message); $('#copy-status').textContent='Карточка скопирована'; }
  catch { $('#copy-status').textContent=message; }
}

$('#home-country').addEventListener('change',updateCurrency);
$('#target-country').addEventListener('change',updateDestination);
form.addEventListener('submit',event=>{
  event.preventDefault();
  const home=dataset?.countries.find(c=>c.iso3===$('#home-country').value);
  const monthly=Number($('#monthly-income').value), household=Number($('#household-size').value);
  if(!home||!(monthly>0)||!(household>=1)||household>20){status.textContent='Проверь страну, сумму и количество людей в домохозяйстве.';status.classList.add('error');return;}
  try { renderResults(home,monthly,household); }
  catch(error) { console.error(error); status.textContent='Не удалось построить результат. Обнови страницу и попробуй ещё раз.'; status.classList.add('error'); return; }
  $('#results').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
});
$('#copy-result').addEventListener('click',copyResult);
fetch(DATA_URL).then(response=>{if(!response.ok)throw new Error('Не удалось загрузить локальный набор данных.');return response.json();}).then(data=>{
  dataset=data;
  if(!Array.isArray(data.countries)||!Array.isArray(data.global?.q))throw new Error('Структура набора данных не распознана.');
  populateCountries();
}).catch(error=>{status.textContent=`Не удалось подготовить расчёт: ${error.message} Открой проект через локальный веб-сервер или на GitHub Pages.`;status.classList.add('error');});

