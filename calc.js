// Freelancer tax calculator, Portugal 2026 and 2027 (simplified regime, recibos verdes)
// 2026: conhecimento/portugal-independentes-2026.md (official sources, read Dec 2026).
// 2027: livros/edicao2027/calc.py PARAMS[2027] (OE2027: same rates, band limits +3.88%).
//       IAS 2027 = 555.39 is PROVISIONAL until the government portaria (late Dec 2026 / Jan 2027).
(function () {
  var YEARS = {
    // art. 68 CIRS, DL 212/2026; IAS: Portaria 480-A/2025/1
    2026: { ias: 537.13, iasOfficial: true, limits: [8342, 12587, 17838, 23089, 29397, 43090, 46566, 86634] },
    // OE2027 approved 24/11/2026; IAS provisional
    2027: { ias: 555.39, iasOfficial: false, limits: [8666, 13075, 18530, 23985, 30538, 44762, 48373, 89995] }
  };
  var DEFAULT_YEAR = 2027;
  var RATES = [12.2, 15.2, 20.7, 23.6, 30.6, 34.6, 43.1, 44.6, 48.0]; // %, same in 2026 and 2027
  var SS_RATE = 0.214;        // self-employed rate
  var SS_REL = 0.70;          // relevant income for services
  var SS_MIN = 20;            // minimum monthly contribution
  function r2(v) { return Math.round((v + 1e-9) * 100) / 100; }
  // average rates, rounded to 3 decimals (as published in art. 68 and as in calc.py)
  function avgRates(lim) {
    var out = [], tax = 0, prev = 0;
    for (var i = 0; i < lim.length; i++) {
      tax += (lim[i] - prev) * RATES[i] / 100; prev = lim[i];
      out.push(Math.round(tax / lim[i] * 100 * 1000) / 1000);
    }
    return out;
  }
  function params(y) {
    var p = YEARS[y] || YEARS[DEFAULT_YEAR];
    if (!p.avg) {
      p.avg = avgRates(p.limits);
      p.ded = r2(8.54 * p.ias);          // art. 25 CIRS, used by the 15% rule
      p.ssMaxBase = r2(12 * p.ias);      // maximum monthly base
      p.jovemCap = r2(55 * p.ias);       // IRS Jovem yearly cap (art. 12-B)
    }
    return p;
  }
  // IRS Jovem (art. 12-B CIRS, Law 45-A/2024): exempt share by year of the regime
  function jovemPct(y) {
    y = +y || 0;
    if (y < 1 || y > 10) return 0;
    return y === 1 ? 1 : y <= 4 ? 0.75 : y <= 7 ? 0.5 : 0.25;
  }
  function irs(x, p) {
    if (x <= 0) return 0;
    var lim = p.limits, i = 0;
    while (i < lim.length && lim[i] <= x) i++;
    if (i === 0) return r2(x * RATES[0] / 100);
    return r2(r2(lim[i - 1] * p.avg[i - 1] / 100) + r2((x - lim[i - 1]) * RATES[i] / 100));
  }

  window.calcYears = { list: [2027, 2026], def: DEFAULT_YEAR, params: params };
  window.calcFreelance = function (o) {
    var year = YEARS[+o.year] ? +o.year : DEFAULT_YEAR;
    var p = params(year);
    var gross = Math.max(0, +o.gross || 0);
    var coef = o.coef || 0.75;
    var ssMonthly = 0;
    if (!o.firstYear) {
      var base = Math.min(gross * SS_REL / 12, p.ssMaxBase);
      ssMonthly = Math.max(base * SS_RATE, SS_MIN);
    }
    var ssYear = r2(r2(ssMonthly) * 12);
    var taxable = gross * coef;
    var gap = 0;
    if (!o.expensesCovered) gap = Math.max(0, 0.15 * gross - Math.max(p.ded, ssYear));
    taxable += gap;
    // IRS Jovem: part of the category B taxable income is exempt; the exempt part still counts
    // to determine the rate (englobamento para determinação da taxa), so the average rate of the
    // whole taxable income is applied to the part that is not exempt.
    var jPct = jovemPct(o.irsJovem);
    var exempt = Math.min(taxable * jPct, p.jovemCap);
    var tax = irs(taxable, p);
    if (exempt > 0) tax = taxable > 0 ? tax * (taxable - exempt) / taxable : 0;
    var vat;
    if (gross <= 15000) vat = 'exempt';
    else if (gross <= 18750) vat = 'nextyear';
    else vat = 'now';
    var total = ssYear + tax;
    return {
      year: year, ias: p.ias, iasOfficial: p.iasOfficial, jovemCap: p.jovemCap,
      gross: gross, ssMonthly: r2(ssMonthly), ssYear: r2(ssYear), taxable: r2(taxable), gap: r2(gap),
      jovemPct: jPct, exempt: r2(exempt),
      irs: r2(tax), net: r2(gross - total), total: r2(total),
      setAside: gross > 0 ? total / gross : 0, vat: vat, high: taxable > 80000
    };
  };
})();
