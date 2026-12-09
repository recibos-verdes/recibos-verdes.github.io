// Freelancer tax calculator, Portugal 2026 (simplified regime, recibos verdes)
// Every number comes from conhecimento/portugal-independentes-2026.md (official sources, read Dec 2026).
(function () {
  var IAS = 537.13;
  var DED = 4587.09;          // 8.54 x IAS (art. 25 CIRS), used by the 15% rule
  var SS_RATE = 0.214;        // self-employed rate
  var SS_REL = 0.70;          // relevant income for services
  var SS_MIN = 20;            // minimum monthly contribution
  var SS_MAX_BASE = 12 * IAS; // 6,445.56 / month
  // IRS Jovem (art. 12-B CIRS, Law 45-A/2024): exempt share by year of the regime, capped at 55 x IAS a year
  var JOVEM_CAP = 55 * IAS;   // 29,542.15
  function jovemPct(y) {
    y = +y || 0;
    if (y < 1 || y > 10) return 0;
    return y === 1 ? 1 : y <= 4 ? 0.75 : y <= 7 ? 0.5 : 0.25;
  }
  // art. 68 CIRS, DL 212/2026: [upper limit, normal rate, average rate]
  var BR = [
    [8342, 0.122, 0.122], [12587, 0.152, 0.13212], [17838, 0.207, 0.15416],
    [23089, 0.236, 0.17277], [29397, 0.306, 0.20136], [43090, 0.346, 0.24732],
    [46566, 0.431, 0.26103], [86634, 0.446, 0.34658], [Infinity, 0.48, null]
  ];
  function irs(x) {
    if (x <= 0) return 0;
    if (x <= BR[0][0]) return x * BR[0][1];
    for (var i = 1; i < BR.length; i++) {
      if (x <= BR[i][0]) return BR[i - 1][0] * BR[i - 1][2] + (x - BR[i - 1][0]) * BR[i][1];
    }
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  window.calcFreelance = function (o) {
    var gross = Math.max(0, +o.gross || 0);
    var coef = o.coef || 0.75;
    var ssMonthly = 0;
    if (!o.firstYear) {
      var base = Math.min(gross * SS_REL / 12, SS_MAX_BASE);
      ssMonthly = Math.max(base * SS_RATE, SS_MIN);
    }
    var ssYear = r2(ssMonthly) * 12;
    var taxable = gross * coef;
    var gap = 0;
    if (!o.expensesCovered) gap = Math.max(0, 0.15 * gross - Math.max(DED, ssYear));
    taxable += gap;
    // IRS Jovem: part of the category B taxable income is exempt; the exempt part still counts
    // to determine the rate (englobamento para determinação da taxa), so the average rate of the
    // whole taxable income is applied to the part that is not exempt.
    var jPct = jovemPct(o.irsJovem);
    var exempt = Math.min(taxable * jPct, JOVEM_CAP);
    var tax = irs(taxable);
    if (exempt > 0) tax = taxable > 0 ? tax * (taxable - exempt) / taxable : 0;
    var vat;
    if (gross <= 15000) vat = 'exempt';
    else if (gross <= 18750) vat = 'nextyear';
    else vat = 'now';
    var total = ssYear + tax;
    return {
      gross: gross, ssMonthly: r2(ssMonthly), ssYear: r2(ssYear), taxable: r2(taxable), gap: r2(gap),
      jovemPct: jPct, exempt: r2(exempt),
      irs: r2(tax), net: r2(gross - total), total: r2(total),
      setAside: gross > 0 ? total / gross : 0, vat: vat, high: taxable > 80000
    };
  };
})();
