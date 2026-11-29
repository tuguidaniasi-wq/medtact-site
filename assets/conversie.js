/* MEDTACT — tot ce aduce clienți: formulare, WhatsApp, calculator, calendar, cifre reale.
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
    certificate: "https://tuguidaniasi-wq.github.io/medtact-verify/certificates.json",
    calendar: "data/calendar.json"
  };

  // Tarife pe cursant, aceleași ca pe pagina Cursuri
  var CURSURI = {
    angajati: { nume: "Instructaj de prim ajutor pentru angajați", durata: "4-6 ore", unit: "angajat",
      tiers: [[1, 9, 199], [10, 19, 150], [20, 9999, 100]],
      temei: "Pregătirea lucrătorilor desemnați pentru prim ajutor, conform art. 10 din Legea 319/2006 și HG 1425/2006." },
    mobile: { nume: "Prim ajutor pentru echipe mobile și agenți comerciali", durata: "3 ore", unit: "persoană",
      tiers: [[1, 9, 149], [10, 19, 100], [20, 9999, 80]],
      temei: "Curs scurt, concentrat pe urgențele din mașină, de pe drum sau de la client." },
    parinti: { nume: "Prim ajutor pentru părinți: sugar și copil", durata: "3 ore", unit: "persoană",
      tiers: [[1, 9999, 149]],
      temei: "Dezobstrucția și resuscitarea la sugar și copil, febră și convulsii, arsuri, intoxicații, căderi, după ghidurile ERC 2025." },
    bls: { nume: "Prim ajutor de bază BLS-AED", durata: "6 ore", unit: "cursant",
      tiers: [[1, 9, 199], [10, 19, 150], [20, 9999, 100]],
      temei: "Resuscitare, defibrilator, dezobstrucție, urgențe medicale și traumă, după ghidurile ERC 2025." }
  };

  var PL = { angajat: "angajați", cursant: "cursanți", "persoană": "persoane" };

  // Prețul unei grupe. Tariful pe treaptă se aplică, dar totalul nu scade niciodată
  // când se adaugă un participant (tarif minim de grupă la trecerea pe treapta următoare).
  function pretGrupa(c, k) {
    var tier = function (x) { for (var i = 0; i < c.tiers.length; i++) if (x >= c.tiers[i][0] && x <= c.tiers[i][1]) return i; return c.tiers.length - 1; };
    var best = 0;
    for (var x = 1; x <= k; x++) best = Math.max(best, x * c.tiers[tier(x)][2]);
    var i = tier(k), lista = k * c.tiers[i][2];
    var pana = k;
    if (best > lista) { while ((pana + 1) * c.tiers[tier(pana + 1)][2] <= best) pana++; }
    return { total: best, tier: i, pretTreapta: c.tiers[i][2], minim: best > lista, panaLa: pana, pp: Math.round(best / k * 100) / 100 };
  }
  function leiZec(n) { return n.toLocaleString("ro-RO", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " lei"; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function lei(n) { return n.toLocaleString("ro-RO") + " lei"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- Partener care a recomandat vizitatorul (?ref=COD) ---------- */
  var REF = (function () {
    var cod = (new URLSearchParams(location.search).get("ref") || "").replace(/[^A-Za-z0-9_-]/g, "").toUpperCase().slice(0, 24);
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

  /* ---------- Trimitere formular, cu email ca plasă de siguranță ---------- */
  function trimite(subiect, campuri) {
    var body = { _subject: subiect, _template: "table", _captcha: "false" };
    Object.keys(campuri).forEach(function (k) { if (campuri[k]) body[k] = campuri[k]; });
    body["Pagina"] = location.pathname.replace(/^\//, "") || "index.html";
    if (REF) body["Recomandat de partener"] = REF;
    return fetch(CFG.form, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { throw new Error("HTTP " + r.status + ": " + t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 160)); }
      });
    }).then(function (j) {
      if (String(j.success) !== "true") throw new Error(j.message || "netrimis");
      ev("lead-" + subiect.split(" ")[0].toLowerCase());
      return j;
    });
  }
  function mailtoDin(subiect, campuri) {
    var linii = Object.keys(campuri).filter(function (k) { return campuri[k]; }).map(function (k) { return k + ": " + campuri[k]; });
    return "mailto:" + CFG.email + "?subject=" + encodeURIComponent(subiect) + "&body=" + encodeURIComponent(linii.join("\n"));
  }
  function waDin(text) { return "https://wa.me/" + CFG.wa + "?text=" + encodeURIComponent(text); }
  window.MEDTACT = { trimite: trimite, CURSURI: CURSURI, PL: PL, lei: lei, pretGrupa: pretGrupa, leiZec: leiZec, wa: waDin, ev: ev, REF: REF };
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
      trimite(subiect, c).then(function () {
        form.classList.add("is-sent");
        st.className = "form-status ok";
        st.innerHTML = esc(form.getAttribute("data-ok") || "Am primit cererea. Vă sun în cel mai scurt timp, de obicei în aceeași zi.");
        btn.textContent = "Trimis";
      }).catch(function (err) {
        st.className = "form-status err";
        st.innerHTML = 'Cererea nu a plecat. Trimiteți-o <a href="' + waDin(Object.keys(c).map(function (k) { return k + ": " + c[k]; }).join("\n")) + '">pe WhatsApp</a>, <a href="' + mailtoDin(subiect, c) + '">pe email</a> sau sunați la <a href="tel:' + CFG.tel + '">0790 383 235</a>.' +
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
    if (tip === "grupa" && sel) { sel.value = "Curs pentru persoană fizică"; }
  })();

  // Recomandări: seria vine completată din pagina de verificare
  (function () { var el = $("#r-serie"), v = new URLSearchParams(location.search).get("serie"); if (el && v) el.value = v.slice(0, 40); })();

  /* ---------- Cifre reale, din registrul de certificate ---------- */
  (function () {
    var box = $("[data-live-stats]"); if (!box) return;
    fetch(CFG.certificate).then(function (r) { return r.json(); }).then(function (db) {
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

  /* ---------- Calendar de grupe pentru persoane fizice ---------- */
  (function () {
    var root = $("[data-calendar]"); if (!root) return;
    var list = $(".cal-list", root), empty = $(".cal-empty", root), selData = $("#grupa-data");
    fetch(CFG.calendar + "?t=" + Date.now()).then(function (r) { return r.json(); }).then(function (cal) {
      var azi = new Date(); azi.setHours(0, 0, 0, 0);
      var tip = root.getAttribute("data-calendar");
      var g = (cal.grupe || []).filter(function (x) { return new Date(x.data) >= azi && (!tip || (x.curs || "bls") === tip); })
        .sort(function (a, b) { return a.data < b.data ? -1 : 1; });
      if (!g.length) return;
      var luni = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "nov", "dec"];
      var zile = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];
      list.innerHTML = g.map(function (x) {
        var d = new Date(x.data + "T12:00:00"), libere = Math.max(0, (x.locuri || 0) - (x.ocupate || 0));
        var c = CURSURI[x.curs] || CURSURI.bls;
        var stare = libere === 0 ? '<span class="cal-full">Grupă completă</span>'
          : '<span class="cal-seats' + (libere <= 3 ? " few" : "") + '">' + libere + (libere === 1 ? " loc liber" : " locuri libere") + "</span>";
        var meter = x.locuri ? '<i class="cal-meter"><b style="width:' + Math.round((x.ocupate || 0) / x.locuri * 100) + '%"></b></i>' : "";
        return '<li class="cal-item' + (libere === 0 ? " is-full" : "") + '">' +
          '<div class="cal-date"><b>' + d.getDate() + "</b><span>" + luni[d.getMonth()] + "</span></div>" +
          '<div class="cal-info"><h3>' + esc(x.titlu || c.nume) + "</h3><p>" + zile[d.getDay()] + ", ora " + esc(x.ora || "09:00") + " · " + esc(x.loc || "Iași") + " · " + esc(c.durata) + (x.pret ? " · " + lei(x.pret) : "") + "</p>" + meter + "</div>" +
          '<div class="cal-act">' + stare + (libere ? '<a class="btn btn-primary" href="#rezerva" data-grupa="' + esc(x.data) + '" data-ev="rezerva-loc">Rezervă loc</a>' : "") + "</div></li>";
      }).join("");
      list.hidden = false; if (empty) empty.hidden = true;
      if (selData) {
        selData.innerHTML = g.filter(function (x) { return (x.locuri || 0) > (x.ocupate || 0); }).map(function (x) {
          return '<option value="' + esc(x.data + " " + (x.loc || "Iași")) + '">' + esc(new Date(x.data + "T12:00:00").toLocaleDateString("ro-RO", { day: "numeric", month: "long" }) + ", " + (x.loc || "Iași")) + "</option>";
        }).join("") + '<option value="Orice dată viitoare">Orice dată viitoare</option>';
        $("#grupa-data-wrap").hidden = false;
      }
      list.addEventListener("click", function (e) {
        var a = e.target.closest("[data-grupa]"); if (!a || !selData) return;
        var o = $$("option", selData).filter(function (op) { return op.value.indexOf(a.dataset.grupa) === 0; })[0];
        if (o) selData.value = o.value;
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
      if (!email && !tel) { st.className = "form-status err"; st.textContent = "Lăsați un email sau un telefon."; return; }
      var raport = "Rezultat: " + s.da + " din " + qs.length + " puncte în regulă.\n\n" + (s.lipsuri.length ? "De rezolvat:\n" + s.lipsuri.map(function (q) {
        return "- " + $(".quiz-t", q).textContent + "\n  " + q.getAttribute("data-fix");
      }).join("\n") : "Toate punctele verificate sunt în regulă.") + "\n\nPrețul instructajului la sediu îl calculați pe medtact.ro/firme.html. Dan Țugui, MEDTACT, 0790 383 235";
      var c = { Firma: firma, Email: email, Telefon: tel, "Scor test": s.da + " din " + qs.length, "Puncte lipsă": s.lipsuri.map(function (q) { return $(".quiz-t", q).textContent; }).join("; ") || "niciunul" };
      if (email) { c.email = email; c._autoresponse = "Bună ziua,\n\nVă mulțumesc că ați completat testul de pregătire pentru un control.\n\n" + raport; }
      btn.disabled = true;
      trimite("Test control ITM — " + (firma || email || tel), c).then(function () {
        st.className = "form-status ok";
        st.textContent = email ? "Am trimis raportul pe email. Vă sun și eu, dacă vreți o ofertă." : "Am primit datele. Vă sun în cel mai scurt timp.";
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
      hint: $("[data-out=hint]", root), unit: $("[data-out=unit]", root)
    };
    var marker = $(".calc-marker", root), form = $("#calc-form", root);
    function curs() { var r = $("input[name=curs]:checked", root); return CURSURI[r ? r.value : "angajati"]; }
    function n() { return Math.max(1, Math.min(500, parseInt(num.value, 10) || 1)); }
    function tierDe(c, k) { for (var i = 0; i < c.tiers.length; i++) if (k >= c.tiers[i][0] && k <= c.tiers[i][1]) return i; return 0; }
    function calc() {
      var c = curs(), k = n(), g = pretGrupa(c, k), i = g.tier;
      out.total.textContent = lei(g.total);
      out.pp.textContent = leiZec(g.pp);
      out.unit.textContent = "/ " + c.unit;
      $$(".calc-tier", root).forEach(function (t, j) {
        t.classList.toggle("on", j === i);
        var p = $("b", t); if (p) p.textContent = c.tiers[j][2] + " lei";
      });
      var next = c.tiers[i + 1];
      out.hint.textContent = g.minim
        ? "Tarif minim de grupă: totalul rămâne " + lei(g.total) + " până la " + g.panaLa + " " + PL[c.unit] + ". De la " + (g.panaLa + 1) + " se aplică " + g.pretTreapta + " lei pe " + c.unit + "."
        : next ? "De la " + next[0] + " " + PL[c.unit] + ", prețul pe " + c.unit + " scade." : "Ați ajuns la cel mai mic preț pe " + c.unit + ".";
      var pct = Math.min(k, 30) / 30 * 100;
      if (marker) marker.style.left = pct + "%";
      if (+range.value !== Math.min(k, 30)) range.value = Math.min(k, 30);
      root.dataset.total = g.total;
    }
    var qs = new URLSearchParams(location.search), qn = parseInt(qs.get("n"), 10);
    if (qn > 0) num.value = Math.min(500, qn);
    if (qs.get("f")) $("#calc-firma", root).value = qs.get("f");
    if (qs.get("p")) $("#calc-pers", root).value = qs.get("p");
    if (qs.get("c") && $('input[name=curs][value="' + qs.get("c").replace(/[^a-z]/g, "") + '"]', root)) $('input[name=curs][value="' + qs.get("c").replace(/[^a-z]/g, "") + '"]', root).checked = true;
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
        loc: $("#calc-loc", root).value.trim() || "Iași"
      };
    }
    $("#calc-wa", root).addEventListener("click", function () {
      var o = oferta(), c = CURSURI[o.curs];
      this.href = waDin("Bună ziua, vreau o ofertă MEDTACT.\nCurs: " + c.nume + "\nNumăr de " + PL[c.unit] + ": " + o.n + "\nLocalitate: " + o.loc + (o.firma ? "\nFirma: " + o.firma : "") + "\nTotal din calculator: " + lei(o.total));
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var o = oferta(), st = $(".form-status", form), c = CURSURI[o.curs];
      if (!o.tel && !o.email) { st.className = "form-status err"; st.textContent = "Lăsați un telefon sau un email, ca să vă pot confirma data cursului."; $("#calc-tel", root).focus(); return; }
      var nr = "OF-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + String(Date.now()).slice(-4);
      var q = new URLSearchParams({ nr: nr, c: o.curs, n: o.n, f: o.firma, p: o.pers, t: o.tel, e: o.email, l: o.loc });
      if (REF) q.set("ref", REF);
      // Fereastra se deschide imediat, ca browserul să nu o blocheze
      var w = window.open("oferta.html?" + q.toString(), "_blank");
      if (!w) location.href = "oferta.html?" + q.toString();
      trimite("Ofertă " + nr + " — " + (o.firma || o.pers || "fără nume"), {
        "Număr ofertă": nr, Firma: o.firma, "Persoană de contact": o.pers, Telefon: o.tel, Email: o.email,
        Curs: c.nume, "Număr cursanți": String(o.n), Localitate: o.loc, "Preț pe cursant": leiZec(o.pret), Total: lei(o.total),
        "Link ofertă": location.origin + "/oferta.html?" + q.toString()
      }).catch(function () {});
      st.className = "form-status ok";
      st.textContent = "Oferta " + nr + " s-a deschis într-o filă nouă. Am primit și eu o copie și vă sun pentru dată.";
    });
  })();
})();
