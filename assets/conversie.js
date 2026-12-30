/* MEDTACT — tot ce aduce clienți: formulare, WhatsApp, calculator, test pentru control, cifre reale.
   Fără biblioteci externe. Totul funcționează și dacă un serviciu extern nu răspunde. */
(function () {
  "use strict";

  var CFG = {
    tel: "0790383235",
    wa: "40790383235",
    email: "tuguidaniasi@gmail.com",
    // FormSubmit: formular activat pe 29.11.2026. Codul de mai jos trimite cererile la adresa de email de mai sus.
    // Codul ascunde adresa de email de roboții de spam.
    form: "https://formsubmit.co/ajax/b96faa41b54805219a99426a45ac236b",
    certificate: "https://tuguidaniasi-wq.github.io/medtact-verify/certificates.json"
  };

  // Tarife pe cursant, aceleași ca pe pagina Cursuri. Prețul treptei în care intră grupul
  // se aplică fiecărui cursant din grup: 1-10, 11-20, 21 sau mai mulți.
  var CURSURI = {
    angajati: { nume: "Instructaj de prim ajutor pentru angajați", durata: "4-6 ore", unit: "angajat",
      tiers: [[1, 10, 199], [11, 20, 150], [21, 9999, 100]],
      temei: "Pregătirea lucrătorilor desemnați pentru prim ajutor, conform art. 10 din Legea 319/2006 și HG 1425/2006." },
    mobile: { nume: "Prim ajutor pentru echipe mobile și agenți comerciali", durata: "3 ore", unit: "persoană",
      tiers: [[1, 10, 149], [11, 20, 100], [21, 9999, 80]],
      temei: "Curs scurt, concentrat pe urgențele din mașină, de pe drum sau de la client." },
    bls: { nume: "Curs complet BLS-AED", durata: "6 ore", unit: "angajat",
      tiers: [[1, 10, 199], [11, 20, 150], [21, 9999, 100]],
      temei: "Resuscitare, defibrilator, dezobstrucție, urgențe medicale și traumă, după ghidurile ERC 2025." }
  };

  var PL = { angajat: "angajați", cursant: "cursanți", "persoană": "persoane" };

  // Prețul unei grupe: numărul de cursanți × prețul treptei în care intră grupul.
  function pretGrupa(c, k) {
    var i = 0; while (i < c.tiers.length - 1 && k > c.tiers[i][1]) i++;
    var pret = c.tiers[i][2];
    return { total: k * pret, tier: i, pret: pret, calcul: k + " × " + pret + " lei", pp: pret };
  }
  function leiZec(n) { return n.toLocaleString("ro-RO", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " lei"; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function lei(n) { return n.toLocaleString("ro-RO") + " lei"; }
  function explicatieDeplasare(loc) {
    var nume = String(loc || "").trim();
    if (!nume) return "Alegeți localitatea. Deplasarea nu este calculată în suma afișată.";
    if (/^(?:municipiul\s+)?ia[sșş]i$/i.test(nume)) return "Deplasarea în municipiul Iași este inclusă în suma afișată.";
    return "Carburantul pentru deplasare nu este inclus în suma afișată. Costul lui poate fi redus sau zero, în funcție de numărul cursanților.";
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- Partener care a recomandat vizitatorul (?ref=COD) ---------- */
  var REF = (function () {
    var params = new URLSearchParams(location.search);
    if (location.pathname.endsWith("/oferta.html") && location.hash.startsWith("#oferta=")) {
      params = new URLSearchParams(location.hash.slice("#oferta=".length));
    }
    var cod = (params.get("ref") || "").replace(/[^A-Za-z0-9_-]/g, "").toUpperCase().slice(0, 24);
    try {
      if (cod) localStorage.setItem("medtact_ref", JSON.stringify({ cod: cod, t: Date.now() }));
      else {
        var v = JSON.parse(localStorage.getItem("medtact_ref") || "null");
        if (v && Date.now() - v.t < 90 * 864e5) cod = v.cod;
      }
    } catch (e) {}
    return cod;
  })();

  /* ---------- Statistici de vizite (GoatCounter, fără cookie-uri) ---------- */
  function ev(name) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "ev-" + name, title: name, event: true }); } catch (e) {}
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a, button");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    if (a.dataset.ev) ev(a.dataset.ev);
    else if (h.indexOf("tel:") === 0) ev("apel");
    else if (h.indexOf("wa.me") > -1) ev("whatsapp");
    else if (h.indexOf("mailto:") === 0) ev("email");
  });

  /* ---------- Atribuirea cererilor din campania Google Ads ---------- */
  var numeCampanieOferta = "medtact_firme_iasi";
  var campanieOferta = new URLSearchParams(location.search);
  var dinGoogleAds = campanieOferta.get("utm_source") === "google" &&
    campanieOferta.get("utm_medium") === "cpc" &&
    campanieOferta.get("utm_campaign") === numeCampanieOferta;

  if (dinGoogleAds && location.pathname === "/firme.html") {
    $$('a[href^="contact.html"]').forEach(function (link) {
      var destinatie = new URL(link.href);
      destinatie.searchParams.set("utm_source", "google");
      destinatie.searchParams.set("utm_medium", "cpc");
      destinatie.searchParams.set("utm_campaign", numeCampanieOferta);
      link.href = destinatie.href;
    });
  }

  /* ---------- Trimitere formular, cu email ca plasă de siguranță ---------- */
  function trimite(subiect, campuri, formspreeEndpoint) {
    var body = { _subject: subiect, _template: "table", _captcha: "false" };
    Object.keys(campuri).forEach(function (k) { if (campuri[k]) body[k] = campuri[k]; });
    body["Pagina"] = location.pathname.replace(/^\//, "") || "index.html";
    if (REF) body["Recomandat de partener"] = REF;
    if (formspreeEndpoint && dinGoogleAds) body["Sursa campaniei"] = "Google Ads / " + numeCampanieOferta;
    var headers = { "Accept": "application/json" };
    var payload;
    if (formspreeEndpoint) {
      payload = new FormData();
      Object.keys(body).forEach(function (key) {
        if (key !== "_template" && key !== "_captcha") payload.append(key, body[key]);
      });
    } else {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    return fetch(formspreeEndpoint || CFG.form, {
      method: "POST",
      headers: headers,
      body: payload
    }).then(function (r) {
      return r.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { throw new Error("HTTP " + r.status + ": " + t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 160)); }
      });
    }).then(function (j) {
      if (formspreeEndpoint ? j.ok !== true : String(j.success) !== "true") {
        throw new Error(j.message || "netrimis");
      }
      ev("lead-" + subiect.split(" ")[0].toLowerCase());
      return j;
    });
  }
  function mailtoDin(subiect, campuri) {
    var linii = Object.keys(campuri).filter(function (k) { return campuri[k]; }).map(function (k) { return k + ": " + campuri[k]; });
    return "mailto:" + CFG.email + "?subject=" + encodeURIComponent(subiect) + "&body=" + encodeURIComponent(linii.join("\n"));
  }
  function waDin(text) { return "https://wa.me/" + CFG.wa + "?text=" + encodeURIComponent(text); }
  window.MEDTACT = { trimite: trimite, CURSURI: CURSURI, PL: PL, lei: lei, pretGrupa: pretGrupa, leiZec: leiZec, wa: waDin, ev: ev, REF: REF, explicatieDeplasare: explicatieDeplasare };
  if (REF && new URLSearchParams(location.search).get("ref")) setTimeout(function () { ev("partener-" + REF); }, 1500);

  function campuriDin(form) {
    var o = {};
    $$("input, select, textarea", form).forEach(function (el) {
      if (!el.name || el.name === "_honey") return;
      if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return;
      o[el.name] = el.value.trim();
    });
    return o;
  }

  // Orice formular cu data-lead se trimite direct. Mesajul de confirmare stă în .form-status.
  $$("form[data-lead]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form._honey && form._honey.value) return;
      var st = $(".form-status", form), btn = $("button[type=submit]", form);
      var subiect = form.getAttribute("data-lead");
      var c = campuriDin(form);
      if (c.Nume) subiect += " — " + c.Nume;
      btn.disabled = true; var txt = btn.textContent; btn.textContent = "Se trimite...";
      st.className = "form-status"; st.textContent = "";
      var endpoint = form.hasAttribute("data-formspree") ? form.action : undefined;
      trimite(subiect, c, endpoint).then(function () {
        form.classList.add("is-sent");
        st.className = "form-status ok";
        st.innerHTML = esc(form.getAttribute("data-ok") || "Am primit cererea. Vă răspund în cel mult 3 zile.");
        btn.textContent = "Trimis";
      }).catch(function (err) {
        st.className = "form-status err";
        st.innerHTML = 'Cererea nu a plecat. Trimiteți-o <a href="' + waDin(Object.keys(c).map(function (k) { return k + ": " + c[k]; }).join("\n")) + '">pe WhatsApp</a>, <a href="' + mailtoDin(subiect, c) + '">pe e-mail</a> sau sunați la <a href="tel:' + CFG.tel + '">0790 383 235</a>.' +
          '<small style="display:block;margin-top:8px;opacity:.75">Detaliu tehnic: ' + esc(err && err.message ? err.message : String(err)) + '</small>';
        btn.disabled = false; btn.textContent = txt;
      });
    });
  });

  /* ---------- Contact: completare din link (?tip=reinnoire&serie=...) ---------- */
  (function () {
    var f = $("form.contact-form"); if (!f) return;
    var q = new URLSearchParams(location.search);
    var tip = q.get("tip"), serie = q.get("serie"), n = q.get("n");
    var sel = $("#tip", f), msg = $("#mesaj", f);
    if (tip === "reinnoire" && sel) { sel.value = "Reînnoire certificat"; if (msg && serie) msg.value = "Certificatul cu seria " + serie + " expiră. Vreau să programez reîmprospătarea."; }
    if (tip === "firma" && sel) { sel.value = "Curs pentru firmă / angajați"; if (msg && n) msg.value = "Avem " + n + " angajați."; }
  })();

  // Recomandări: seria vine completată din pagina de verificare
  (function () { var el = $("#r-serie"), v = new URLSearchParams(location.search).get("serie"); if (el && v) el.value = v.slice(0, 40); })();

  /* ---------- Cifre reale, din registrul de certificate ---------- */
  (function () {
    var box = $("[data-live-stats]"); if (!box) return;
    fetch(CFG.certificate, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("Registrul nu a răspuns"); return r.json(); }).then(function (db) {
      if (!Array.isArray(db) || !db.length) return;
      var zile = {}, loc = {};
      db.forEach(function (c) { zile[c.data] = 1; if (c.loc) loc[c.loc] = (loc[c.loc] || 0) + 1; });
      var orase = Object.keys(loc).sort(function (a, b) { return loc[b] - loc[a]; });
      var set = function (k, v) { var el = $('[data-stat="' + k + '"]', box); if (el) { el.textContent = v; if (el.hasAttribute("data-count")) el.setAttribute("data-count", v); } };
      set("certificate", db.length);
      set("zile", Object.keys(zile).length);
      set("orase", orase.length);
      var lista = $('[data-stat="lista-orase"]', box); if (lista) lista.textContent = orase.join(", ");
    }).catch(function () {});
  })();

  /* ---------- Cifre pe localități (localitati.html), din același registru ---------- */
  (function () {
    var box = $("[data-live-loc]"); if (!box) return;
    var LUNI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
    fetch(CFG.certificate, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("Registrul nu a răspuns"); return r.json(); }).then(function (db) {
      if (!Array.isArray(db)) return;
      $$("[data-loc]", box).forEach(function (tr) {
        var ale = db.filter(function (c) { return c.loc === tr.dataset.loc && /^\d{2}\.\d{2}\.\d{4}$/.test(c.data); });
        if (!ale.length) return;
        var zile = {}; ale.forEach(function (c) { zile[c.data.split(".").reverse().join("-")] = 1; });
        var ord = Object.keys(zile).sort(), u = ord[ord.length - 1].split("-");
        $("[data-loc-zile]", tr).textContent = ord.length;
        $("[data-loc-n]", tr).textContent = ale.length;
        $("[data-loc-ultim]", tr).textContent = (+u[2]) + " " + LUNI[+u[1] - 1] + " " + u[0];
      });
    }).catch(function () {});
  })();

  /* ---------- Bandă rapidă de pe prima pagină ---------- */
  $$("form[data-qq]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = Math.max(1, parseInt($("input", f).value, 10) || 10);
      location.href = "firme.html?n=" + v + "#calculator";
    });
  });

  /* ---------- Test: sunteți pregătiți pentru un control? ---------- */
  (function () {
    var root = $("[data-quiz]"); if (!root) return;
    var qs = $$(".quiz-q", root), out = $(".quiz-result", root), form = $("#quiz-form");
    function stare() {
      var raspunse = 0, da = 0, lipsuri = [];
      qs.forEach(function (q) {
        var r = $("input:checked", q);
        q.classList.toggle("answered", !!r);
        if (!r) return;
        raspunse++;
        if (r.value === "da") da++; else lipsuri.push(q);
      });
      return { raspunse: raspunse, da: da, lipsuri: lipsuri };
    }
    function arata() {
      var s = stare(), total = qs.length;
      $(".quiz-progress i", root).style.width = (s.raspunse / total * 100) + "%";
      $(".quiz-count", root).textContent = s.raspunse + " din " + total;
      if (s.raspunse < total) { out.hidden = true; return; }
      var nivel = s.da === total ? ["ok", "Firma e pregătită", "Toate punctele verificate sunt în regulă. Păstrați certificatele la zi: expiră după 12 luni."]
        : s.da >= total - 3 ? ["mid", "Aproape pregătită", "Mai sunt câteva puncte de rezolvat înainte de un control."]
        : ["low", "Risc ridicat la un control", "Lipsesc mai multe obligații de bază. Se rezolvă cu un singur instructaj la sediu."];
      out.className = "quiz-result lvl-" + nivel[0];
      $(".quiz-score b", out).textContent = s.da;
      $(".quiz-score span", out).textContent = "din " + total;
      $(".quiz-level", out).textContent = nivel[1];
      $(".quiz-sum", out).textContent = nivel[2];
      $(".quiz-gaps", out).innerHTML = s.lipsuri.map(function (q) {
        return "<li><b>" + esc($(".quiz-t", q).textContent) + "</b><span>" + esc(q.getAttribute("data-fix")) + "</span></li>";
      }).join("");
      $(".quiz-gaps-h", out).hidden = !s.lipsuri.length;
      out.hidden = false;
      if (!root.dataset.done) { root.dataset.done = "1"; ev("test-itm-terminat"); out.scrollIntoView({ behavior: "smooth", block: "start" }); }
    }
    root.addEventListener("change", arata);
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      var s = stare(), st = $(".form-status", form), btn = $("button[type=submit]", form);
      var firma = $("#qf-firma").value.trim(), email = $("#qf-email").value.trim(), tel = $("#qf-tel").value.trim();
      if (!email && !tel) { st.className = "form-status err"; st.textContent = "Lăsați un e-mail sau un telefon."; return; }
      var raport = "Rezultat: " + s.da + " din " + qs.length + " puncte în regulă.\n\n" + (s.lipsuri.length ? "De rezolvat:\n" + s.lipsuri.map(function (q) {
        return "- " + $(".quiz-t", q).textContent + "\n  " + q.getAttribute("data-fix");
      }).join("\n") : "Toate punctele verificate sunt în regulă.") + "\n\nPrețul instructajului la sediu îl calculați pe medtact.ro/firme.html. Dan Țugui, MEDTACT, 0790 383 235";
      var c = { Firma: firma, Email: email, Telefon: tel, "Scor test": s.da + " din " + qs.length, "Puncte lipsă": s.lipsuri.map(function (q) { return $(".quiz-t", q).textContent; }).join("; ") || "niciunul" };
      if (email) { c.email = email; c._autoresponse = "Bună ziua,\n\nVă mulțumesc că ați completat testul de pregătire pentru un control.\n\n" + raport; }
      btn.disabled = true;
      trimite("Test control ITM — " + (firma || email || tel), c).then(function () {
        st.className = "form-status ok";
        st.textContent = email ? "Am trimis raportul pe e-mail. Vă sun și eu, dacă vreți o ofertă." : "Am primit datele. Vă sun în cel mai scurt timp.";
      }).catch(function () {
        btn.disabled = false;
        st.className = "form-status err";
        st.innerHTML = 'Nu s-a trimis. Sunați la <a href="tel:' + CFG.tel + '">0790 383 235</a> sau scrieți pe <a href="' + waDin("Am făcut testul pentru control, am " + s.da + " din " + qs.length + " puncte.") + '">WhatsApp</a>.';
      });
    });
  })();

  /* ---------- Calculator de preț pentru firme ---------- */
  (function () {
    var root = $("[data-calc]"); if (!root) return;
    var range = $("#calc-n-range", root), num = $("#calc-n", root), out = {
      total: $("[data-out=total]", root), pp: $("[data-out=pp]", root), tier: $("[data-out=tier]", root),
      hint: $("[data-out=hint]", root), unit: $("[data-out=unit]", root), transport: $("[data-out=transport]", root),
      curs: $("[data-out=curs]", root), prag: $("[data-out=prag]", root)
    };
    var marker = $(".calc-marker", root), form = $("#calc-form", root), locInput = $("#calc-loc", root);
    function curs() { var r = $("input[name=curs]:checked", root); return CURSURI[r ? r.value : "angajati"]; }
    function n() { return Math.max(1, Math.min(500, parseInt(num.value, 10) || 1)); }
    function calc() {
      var c = curs(), k = n(), g = pretGrupa(c, k);
      out.total.textContent = lei(g.total);
      out.pp.textContent = leiZec(g.pp);
      out.unit.textContent = "/ " + c.unit;
      $$(".calc-tier", root).forEach(function (t, j) {
        t.classList.toggle("on", j === g.tier);
        var b = $("b", t); if (b) b.textContent = c.tiers[j][2] + " lei / " + c.unit;
      });
      var next = c.tiers[g.tier + 1];
      var lipsa = next ? next[0] - k : 0;
      out.hint.textContent = !next ? "Ați ajuns la cel mai mic preț de " + c.unit + "."
        : lipsa <= 3 ? "Cu încă " + lipsa + " " + (lipsa === 1 ? c.unit : PL[c.unit]) + " intrați la " + next[2] + " lei de " + c.unit + "."
        : "De la " + next[0] + (next[0] >= 20 ? " de " : " ") + PL[c.unit] + ", prețul scade la " + next[2] + " lei de " + c.unit + ".";
      if (out.curs) out.curs.textContent = c.nume + ", " + c.durata;
      // Pragul următor costă mai puțin în total: o spunem și lăsăm un buton care schimbă numărul.
      var gNext = next ? pretGrupa(c, next[0]) : null;
      var maiIeftin = !!gNext && gNext.total < g.total;
      if (out.prag) {
        out.prag.hidden = !maiIeftin;
        if (maiIeftin) {
          var de = next[0] >= 20 ? " de " : " ";
          out.hint.textContent = "Cu " + next[0] + de + PL[c.unit] + " plătiți " + lei(gNext.total) + ", mai puțin decât acum.";
          out.prag.textContent = "Calculați pentru " + next[0] + de + PL[c.unit];
          out.prag.dataset.n = next[0];
        }
      }
      if (out.transport && locInput) out.transport.textContent = locInput.value.trim() ? explicatieDeplasare(locInput.value)
        : "În municipiul Iași, deplasarea este inclusă. În alte localități se adaugă carburantul. Costul lui poate fi redus sau zero, în funcție de numărul cursanților.";
      var pct = Math.min(k, 30) / 30 * 100;
      if (marker) marker.style.left = pct + "%";
      if (+range.value !== Math.min(k, 30)) range.value = Math.min(k, 30);
      root.dataset.total = g.total;
    }
    var qs = new URLSearchParams(location.search), qn = parseInt(qs.get("n"), 10);
    if (qn > 0) num.value = Math.min(500, qn);
    if (locInput && qs.get("l")) locInput.value = qs.get("l").trim().slice(0, 100);
    if (locInput) locInput.addEventListener("input", calc);
    if (qs.get("f")) $("#calc-firma", root).value = qs.get("f");
    if (qs.get("p")) $("#calc-pers", root).value = qs.get("p");
    if (qs.get("c") && $('input[name=curs][value="' + qs.get("c").replace(/[^a-z]/g, "") + '"]', root)) $('input[name=curs][value="' + qs.get("c").replace(/[^a-z]/g, "") + '"]', root).checked = true;
    if (out.prag) out.prag.addEventListener("click", function () { num.value = out.prag.dataset.n; calc(); num.focus({ preventScroll: true }); ev("calculator-prag"); });
    range.addEventListener("input", function () { num.value = range.value; calc(); });
    num.addEventListener("input", calc);
    $$("input[name=curs]", root).forEach(function (r) { r.addEventListener("change", calc); });
    $$(".calc-step", root).forEach(function (b) { b.addEventListener("click", function () { num.value = Math.max(1, n() + (+b.dataset.d)); calc(); }); });
    calc();

    function oferta() {
      var r = $("input[name=curs]:checked", root), c = curs(), k = n(), g = pretGrupa(c, k);
      return {
        curs: r ? r.value : "angajati", n: k, pret: g.pp, total: g.total,
        firma: $("#calc-firma", root).value.trim(), pers: $("#calc-pers", root).value.trim(),
        tel: $("#calc-tel", root).value.trim(), email: $("#calc-email", root).value.trim(),
        loc: locInput.value.trim()
      };
    }
    $("#calc-wa", root).addEventListener("click", function () {
      var o = oferta(), c = CURSURI[o.curs];
      this.href = waDin("Bună ziua, vreau o ofertă MEDTACT.\nCurs: " + c.nume + "\nNumăr de " + PL[c.unit] + ": " + o.n + "\nLocalitate: " + (o.loc || "de precizat") + (o.firma ? "\nFirma: " + o.firma : "") + "\nCostul instruirii: " + lei(o.total) + ". " + explicatieDeplasare(o.loc));
    });
    var submit = $('button[type="submit"]', form);
    var st = $(".form-status", form);
    var sending = false;
    var telInput = $("#calc-tel", root), emailInput = $("#calc-email", root);
    var contactChecked = false;
    function telefonValid(value) {
      // Preserve the supplied formatting in the offer, but validate its digits.
      if (!/^(?:\+)?[0-9(][0-9 .()\-]*$/.test(value) || !/\d$/.test(value)) return false;
      var withoutGroups = value.replace(/\(\d+\)/g, "");
      if (/[()]/.test(withoutGroups)) return false;
      var compact = value.replace(/[ .()\-]/g, "");
      if (/^(?:\+40|0040)/.test(compact)) return /^(?:\+40|0040)[1-9]\d{8}$/.test(compact);
      return /^0[1-9]\d{8}$/.test(compact) || /^(?:\+|00)[1-9]\d{6,14}$/.test(compact);
    }
    function emailValid(value) {
      return !emailInput.validity.typeMismatch && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(value);
    }
    function eroareCamp(input, message) {
      var feedback = $("#" + input.id + "-error", form);
      input.setAttribute("aria-invalid", message ? "true" : "false");
      feedback.textContent = message;
      feedback.hidden = !message;
    }
    function verificaContact(tel, email) {
      var telError = tel && !telefonValid(tel) ? "Introduceți un număr de telefon valid, de exemplu 07xx xxx xxx sau +40 7xx xxx xxx." : "";
      var emailError = email && !emailValid(email) ? "Introduceți o adresă de e-mail validă, de exemplu nume@domeniu.ro." : "";
      if (!tel && !email) telError = "Completați telefonul sau introduceți o adresă de e-mail.";
      eroareCamp(telInput, telError);
      eroareCamp(emailInput, emailError);
      return telError ? telInput : emailError ? emailInput : null;
    }
    [telInput, emailInput].forEach(function (input) {
      input.addEventListener("input", function () {
        if (contactChecked) {
          var invalid = verificaContact(telInput.value.trim(), emailInput.value.trim());
          if (!invalid && st.dataset.contactError === "1") {
            status("", "");
            delete st.dataset.contactError;
          }
        }
      });
    });
    function control(tag, label, href) {
      var el = document.createElement(tag);
      el.textContent = label;
      if (tag === "a") el.href = href;
      else el.type = "button";
      st.appendChild(document.createTextNode(" "));
      st.appendChild(el);
      return el;
    }
    function status(kind, message, url) {
      st.className = "form-status" + (kind ? " " + kind : "");
      st.textContent = message;
      if (url) {
        var link = control("a", "Deschideți oferta PDF", url);
        link.target = "_blank";
        link.rel = "noopener";
      }
    }
    function sendOffer(request) {
      if (sending) return;
      sending = true;
      submit.disabled = true;
      status("", "Cererea se trimite…", request.url);
      trimite(request.subject, request.fields, form.dataset.quoteEndpoint).then(function () {
        status("ok", "Cererea pentru oferta " + request.number + " a fost acceptată pentru trimitere.", request.url);
      }, function () {
        status("err", "Trimiterea cererii nu a fost confirmată. Oferta PDF rămâne disponibilă.", request.url);
        var retry = control("button", "Reîncercați trimiterea");
        retry.className = "btn btn-ghost";
        retry.addEventListener("click", function () { sendOffer(request); });
        control("a", "Scrieți pe WhatsApp", waDin("Bună ziua, doresc să discut despre oferta MEDTACT " + request.number + "."));
      }).finally(function () {
        sending = false;
        submit.disabled = false;
      });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (sending) return;
      var o = oferta(), c = CURSURI[o.curs];
      if (!o.loc) {
        delete st.dataset.contactError;
        status("err", "Introduceți localitatea cursului pentru a preciza condițiile de deplasare.");
        locInput.focus();
        return;
      }
      contactChecked = true;
      var invalidContact = verificaContact(o.tel, o.email);
      if (invalidContact) {
        status("err", "Verificați datele de contact înainte de a trimite cererea.");
        st.dataset.contactError = "1";
        invalidContact.focus();
        return;
      }
      delete st.dataset.contactError;
      var nr = "OF-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + String(Date.now()).slice(-4);
      var q = new URLSearchParams({ nr: nr, c: o.curs, n: o.n, f: o.firma, p: o.pers, t: o.tel, e: o.email, l: o.loc });
      if (REF) q.set("ref", REF);
      var url = "oferta.html#oferta=" + q.toString();
      // Keep PDF access independent of delivery, including when a new tab is blocked.
      window.open(url, "_blank", "noopener");
      sendOffer({
        number: nr, url: url, subject: "Ofertă " + nr + " — " + (o.firma || o.pers || "fără nume"),
        fields: {
          "Număr ofertă": nr, Firma: o.firma, "Persoană de contact": o.pers, Telefon: o.tel, Email: o.email,
          Curs: c.nume, "Număr cursanți": String(o.n), Localitate: o.loc, "Preț pe cursant": leiZec(o.pret), "Costul instruirii": lei(o.total), "Deplasare": explicatieDeplasare(o.loc),
          "Link ofertă": location.origin + "/" + url
        }
      });
    });
  })();
})();
