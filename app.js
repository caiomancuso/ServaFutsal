/* Painel público (somente leitura). 3D só na abertura; elenco e jogos são telas de consulta.
   Tudo é calculado no navegador a partir do banco, por ano (temporada). */
(function () {
  "use strict";
  var S = window.SERVA, h = S.h, db = S.db;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s) { return document.querySelectorAll(s); };
  var D = null, Q = null, year = null, ordK = "gols", filK = "";

  /* ---------- dados ---------- */
  function fetchAll(make) {
    var out = [];
    function pagina(de) {
      return make().range(de, de + 999).then(function (r) {
        var d = S.ok(r); out = out.concat(d);
        return d.length === 1000 ? pagina(de + 1000) : out;
      });
    }
    return pagina(0);
  }
  function carregar() {
    return Promise.all([
      db.from("partidas").select("id,data,adversario,tipo,quadros(quadro,gols_pro,gols_contra)").order("data", { ascending: false }),
      db.from("atletas").select("id,nome,ativo"),
      fetchAll(function () { return db.from("gols").select("partida_id,atleta_id,quadro,qtd").order("partida_id").order("atleta_id").order("quadro"); }),
      fetchAll(function () { return db.from("participacao").select("partida_id,atleta_id,presente").order("partida_id").order("atleta_id"); })
    ]).then(function (r) {
      D = { partidas: S.ok(r[0]), atletas: S.ok(r[1]), gols: r[2], part: r[3], nome: {}, golsPor: {} };
      D.atletas.forEach(function (a) { D.nome[a.id] = a.nome; });
      D.gols.forEach(function (g) { (D.golsPor[g.partida_id] = D.golsPor[g.partida_id] || []).push(g); });
      var anos = {};
      D.partidas.forEach(function (p) { anos[p.data.slice(0, 4)] = 1; });
      anos[S.hoje().slice(0, 4)] = 1; // o ano corrente aparece mesmo antes do primeiro jogo
      D.anos = Object.keys(anos).sort();
      var comJogo = D.partidas.length ? D.partidas[0].data.slice(0, 4) : S.hoje().slice(0, 4);
      year = comJogo; // abre no ano do jogo mais recente
    });
  }

  function vazio() { return { j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0 }; }
  function aprov(t) { return t.j ? (3 * t.v + t.e) / (3 * t.j) : NaN; }

  function calc(y) {
    var gs = D.partidas.filter(function (p) { return p.data.slice(0, 4) === y; });
    var por = {}, dias = {};
    gs.forEach(function (p) { por[p.id] = p; dias[p.data] = 1; });
    var liga = { 1: vazio(), 2: vazio() }, outros = vazio(), gp = 0, gc = 0, qv = 0;
    gs.forEach(function (p) {
      p.quadros.forEach(function (q) {
        var r = S.resultado(q), t = p.tipo === "liga" ? liga[q.quadro] : outros;
        gp += q.gols_pro; gc += q.gols_contra; if (r === "V") qv++;
        t.j++; t[r.toLowerCase()]++; t.gp += q.gols_pro; t.gc += q.gols_contra;
      });
    });
    var at = {};
    D.atletas.forEach(function (a) { at[a.id] = { id: a.id, nome: a.nome, ativo: a.ativo, gols: 0, q1: 0, q2: 0, dias: {}, pres: 0 }; });
    D.gols.forEach(function (g) {
      var p = por[g.partida_id], a = at[g.atleta_id];
      if (!p || !a) return;
      a.gols += g.qtd;
      if (p.tipo === "liga") { if (g.quadro === 1) a.q1 += g.qtd; else a.q2 += g.qtd; }
    });
    D.part.forEach(function (x) {
      var p = por[x.partida_id];
      if (p && x.presente && at[x.atleta_id]) at[x.atleta_id].dias[p.data] = 1; // 1 presença por dia de jogo
    });
    var lista = Object.keys(at).map(function (k) { var a = at[k]; a.pres = Object.keys(a.dias).length; return a; });
    return { gs: gs, nd: Object.keys(dias).length, liga: liga, outros: outros, gp: gp, gc: gc, qv: qv, atletas: lista };
  }

  /* ---------- peças ---------- */
  function setSel(el, v) { el.setAttribute("aria-pressed", v ? "true" : "false"); }
  function golsTxt(pid, quadro) {
    return (D.golsPor[pid] || []).filter(function (g) { return g.quadro === quadro; })
      .sort(function (a, b) { return b.qtd - a.qtd || D.nome[a.atleta_id].localeCompare(D.nome[b.atleta_id]); })
      .map(function (g) { return D.nome[g.atleta_id] + (g.qtd > 1 ? " ×" + g.qtd : ""); }).join(", ");
  }
  function quadroDe(p, n) {
    for (var i = 0; i < p.quadros.length; i++) if (p.quadros[i].quadro === n) return p.quadros[i];
    return null;
  }
  function curta(tipo) { return tipo === "festival" ? "FEST." : "CAMP."; }

  function face(p, n, back, dica) {
    var q = quadroDe(p, n);
    if (!q) return null;
    var r = S.resultado(q);
    return h("span", { class: "face res-" + r.toLowerCase() + (back ? " b" : "") },
      h("small", null, S.nomeQuadro(p.tipo, n).toUpperCase()),
      h("em", { class: "badge" }, S.NOME_RES[r].toUpperCase()),
      h("span", { class: "score" }, q.gols_pro + ":" + q.gols_contra),
      h("p", null, golsTxt(p.id, n)),
      dica ? h("small", { class: "dica" }, dica) : null);
  }
  function ultimoJogo(p) {
    var cabeca = h("h2", null, "Último jogo", h("em", null, p.adversario + " · " + S.fmtData(p.data)));
    if (p.tipo !== "liga") {
      return h("section", { class: "rv" }, cabeca, h("div", { class: "flip single" }, h("span", { class: "in3" }, face(p, 1, false))));
    }
    var bt = h("button", { class: "flip", type: "button", "aria-pressed": "false", "aria-label": "Virar o placar para ver o outro quadro" },
      h("span", { class: "in3" }, face(p, 1, false, "toque para virar"), face(p, 2, true, "toque para voltar")));
    bt.onclick = function () { setSel(bt, bt.getAttribute("aria-pressed") !== "true"); };
    return h("section", { class: "rv" }, cabeca, bt);
  }
  function orb(rotulo, t, cor) {
    var a = aprov(t);
    return h("div", { class: "orb" + (cor ? " " + cor : ""), "data-p": isFinite(a) ? Math.round(a * 100) : 0 },
      h("i"), h("div", null, h("span", null, rotulo), h("b", null, S.pct(a)), h("span", null, t.v + "V · " + t.e + "E · " + t.d + "D")));
  }
  function artilharia(lista) {
    var top = lista.filter(function (a) { return a.gols > 0; })
      .sort(function (a, b) { return b.gols - a.gols || a.nome.localeCompare(b.nome); }).slice(0, 8);
    if (!top.length) return null;
    var max = top[0].gols;
    var ordem = [1, 0, 2].filter(function (i) { return top[i]; });
    var podio = h("div", { class: "podium" }, ordem.map(function (i) {
      return h("div", { class: "step" + (i === 0 ? " g" : "") }, h("strong", null, top[i].nome),
        h("div", { "data-h": Math.round(70 + 160 * top[i].gols / max) }, top[i].gols));
    }));
    var resto = top.slice(3);
    return h("section", { class: "rv" }, h("h2", null, "Artilharia", h("em", null, "todos os jogos")), podio,
      resto.length ? h("ol", { class: "rank", start: "4" }, resto.map(function (a) {
        return h("li", null, a.nome, h("i", { "data-w": Math.round(100 * a.gols / max) }), h("b", null, a.gols));
      })) : null);
  }
  function carrossel(gs) {
    var cards = gs.slice(0, 8).map(function (p) {
      return h("article", { class: "g1" }, h("time", null, S.fmtData(p.data)), h("h3", null, p.adversario),
        S.quadrosDe(p.tipo).map(function (n) {
          var q = quadroDe(p, n);
          if (!q) return null;
          var r = S.resultado(q);
          return h("p", { class: r === "V" ? "v" : r === "D" ? "dd" : "e" },
            h("small", null, p.tipo === "liga" ? n + "ºQ" : curta(p.tipo)), q.gols_pro + ":" + q.gols_contra);
        }));
    });
    var reel = h("div", { class: "reel", id: "reel", tabindex: "0" }, cards);
    reel.addEventListener("scroll", curva, { passive: true });
    return h("section", { class: "rv" }, h("h2", null, "Jogos", h("em", null, "arraste para o lado")), reel);
  }

  /* ---------- telas ---------- */
  function resumo() {
    var box = document.getElementById("resumo-body");
    S.clear(box);
    if (!Q.gs.length) {
      box.appendChild(h("section", { class: "empty" }, h("b", null, "0 x 0"),
        h("p", null, "A temporada " + year + " começa no primeiro jogo lançado. Os anos anteriores continuam no seletor.")));
      return;
    }
    var temOutros = Q.outros.j > 0;
    var orbs = [orb("Liga · 1º quadro", Q.liga[1]), orb("Liga · 2º quadro", Q.liga[2], "r")];
    if (temOutros) orbs.push(orb("Festivais e campeonatos", Q.outros, "o"));
    [
      h("section", { class: "rv" }, h("div", { class: "nums" },
        h("div", null, h("b", { "data-n": Q.nd }, "0"), h("span", null, "jogos")),
        h("div", null, h("b", { "data-n": Q.gp, style: "color:var(--gold)" }, "0"), h("span", null, "gols marcados")),
        h("div", null, h("b", { "data-n": Q.qv }, "0"), h("span", null, "quadros vencidos")))),
      ultimoJogo(Q.gs[0]),
      h("section", { class: "rv" }, h("h2", null, "Aproveitamento", h("em", null, "temporada " + year)), h("div", { class: "orbs" }, orbs)),
      artilharia(Q.atletas),
      carrossel(Q.gs),
      h("section", { class: "rv", style: "text-align:center" }, h("h2", { style: "margin-bottom:10px" }, "Fechamento", h("em", null, "temporada " + year)),
        h("a", { class: "share", href: "fechamento.html", style: "text-decoration:none" }, "Ver o fechamento " + year))
    ].forEach(function (s) { if (s) { box.appendChild(s); io.observe(s); } });
    curva();
  }

  function elenco() {
    [["ativos", true], ["saiu", false]].forEach(function (cfg) {
      var box = document.getElementById(cfg[0]);
      S.clear(box);
      var linhas = Q.atletas.filter(function (a) { return a.ativo === cfg[1] && (cfg[1] || a.pres > 0 || a.gols > 0); })
        .sort(function (a, b) {
          if (ordK === "nome") return a.nome.localeCompare(b.nome);
          var k = ordK === "pres" ? "pres" : "gols";
          return b[k] - a[k] || a.nome.localeCompare(b.nome);
        });
      if (!linhas.length) { box.appendChild(h("p", { class: "msg" }, "Ninguém por aqui ainda.")); return; }
      linhas.forEach(function (a) {
        var pc = Q.nd ? Math.round(a.pres / Q.nd * 100) : 0;
        box.appendChild(h("div", { class: "pl" },
          h("div", { class: "av", style: "--p:" + pc }, h("span", null, a.nome.slice(0, 2).toUpperCase())),
          h("div", null, h("strong", null, a.nome), h("small", null, a.pres + " presenças · " + pc + "%"),
            h("small", null, "Liga: 1ºQ " + a.q1 + " · 2ºQ " + a.q2)),
          h("b", null, a.gols, h("small", null, a.gols === 1 ? "GOL" : "GOLS"))));
      });
    });
  }

  function jogos() {
    var box = document.getElementById("lista");
    S.clear(box);
    var gs = Q.gs.filter(function (p) { return !filK || (filK === "liga") === (p.tipo === "liga"); });
    if (!gs.length) { box.appendChild(h("p", { class: "msg" }, "Nenhum jogo por aqui ainda.")); return; }
    gs.forEach(function (p) {
      var titulo = h("h3", null, p.adversario, p.tipo !== "liga" ? h("em", { class: "tag" }, S.TIPOS[p.tipo].toUpperCase()) : null);
      var linhas = S.quadrosDe(p.tipo).map(function (n) {
        var q = quadroDe(p, n);
        if (!q) return null;
        var r = S.resultado(q);
        return h("div", { class: "ln" }, h("i", null, p.tipo === "liga" ? n + "ºQ" : "Único"),
          h("b", { class: r === "V" ? "v" : r === "D" ? "dd" : "e" }, q.gols_pro + ":" + q.gols_contra),
          h("span", null, golsTxt(p.id, n)));
      });
      box.appendChild(h("article", { class: "mt" }, h("time", null, S.fmtData(p.data)), h("div", null, titulo, linhas)));
    });
  }

  function cabecalho() {
    document.getElementById("yy").textContent = "Temporada " + year;
    var tk = document.getElementById("tick");
    S.clear(tk);
    var nomes = Q.atletas.filter(function (a) { return a.ativo && a.pres > 0; })
      .map(function (a) { return a.nome; }).sort(function (a, b) { return a.localeCompare(b); });
    for (var k = 0; k < 2; k++) {
      var g = h("span", { class: "run" }, h("span", { class: "tt" }, "SERVA FUTSAL · TEMPORADA " + year), h("i", null, "★"));
      nomes.forEach(function (n) { g.appendChild(h("b", null, n)); g.appendChild(h("i", null, "★")); });
      tk.appendChild(g);
    }
    $(".yl").forEach(function (e) { e.textContent = "Temporada " + year; });
    var anos = document.getElementById("years");
    S.clear(anos);
    D.anos.forEach(function (y) {
      var b = h("button", { type: "button", "aria-pressed": y === year ? "true" : "false" }, y);
      b.onclick = function () { year = y; tudo(); };
      anos.appendChild(b);
    });
  }
  function tudo() { Q = calc(year); cabecalho(); resumo(); elenco(); jogos(); }

  /* ---------- animações de entrada ---------- */
  function mostrar(s) {
    s.classList.add("in");
    s.querySelectorAll("[data-n]").forEach(function (el) {
      var n = +el.getAttribute("data-n"), t0 = performance.now();
      (function f(now) {
        var k = still ? 1 : Math.min(1, (now - t0) / 1400);
        el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(f);
      })(t0);
    });
    s.querySelectorAll("[data-p]").forEach(function (el) { el.style.setProperty("--p", el.getAttribute("data-p")); });
    s.querySelectorAll("[data-h]").forEach(function (el) { el.style.height = el.getAttribute("data-h") + "px"; });
    s.querySelectorAll("[data-w]").forEach(function (el) { el.style.width = el.getAttribute("data-w") + "%"; });
    curva();
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { mostrar(e.target); io.unobserve(e.target); } });
  }, { threshold: .15 });

  function curva() {
    var reel = document.getElementById("reel");
    if (!reel || still) return;
    var m = reel.getBoundingClientRect(), c = m.left + m.width / 2;
    reel.querySelectorAll(".g1").forEach(function (el) {
      var r = el.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (r.left + r.width / 2 - c) / m.width));
      el.style.transform = "rotateY(" + (-x * 34) + "deg) scale(" + (1 - Math.abs(x) * .12) + ")";
    });
  }
  addEventListener("resize", curva);

  /* ---------- navegação ---------- */
  function chips(id, fn) {
    var bs = $("#" + id + " button");
    bs.forEach(function (b) { b.onclick = function () { bs.forEach(function (x) { setSel(x, x === b); }); fn(b.getAttribute("data-k")); }; });
  }
  chips("ord", function (k) { ordK = k; if (Q) elenco(); });
  chips("fil", function (k) { filK = k; if (Q) jogos(); });
  $(".nav button").forEach(function (b) {
    b.onclick = function () {
      $(".nav button").forEach(function (x) { if (x === b) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
      ["resumo", "elenco", "jogos"].forEach(function (v) { document.getElementById("v-" + v).hidden = v !== b.getAttribute("data-v"); });
      scrollTo({ top: 0, behavior: "instant" });
      dispatchEvent(new Event("resize"));
    };
  });
  var crest = document.getElementById("crest");
  addEventListener("pointermove", function (e) {
    if (still) return;
    crest.style.transform = "perspective(300px) rotateY(" + ((e.clientX / innerWidth - .5) * 40) + "deg) rotateX(" + ((.5 - e.clientY / innerHeight) * 30) + "deg)";
  }, { passive: true });

  carregar().then(tudo).catch(function (e) {
    S.clear(document.getElementById("resumo-body")).appendChild(h("div", { class: "err" }, "Não foi possível carregar os dados: " + e.message));
  });

  /* ---------- abertura 3D: bola de futsal e fitas nas três cores ---------- */
  var cv = document.getElementById("gl");
  if (!window.THREE) return;
  var R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; }
  R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 100);
  cam.position.z = 9;
  var P = (1 + Math.sqrt(5)) / 2, pent = [], hex = [];
  function V(x, y, z) { return new THREE.Vector3(x, y, z).normalize(); }
  [-1, 1].forEach(function (a) {
    [-1, 1].forEach(function (b) {
      pent.push(V(0, a, b * P), V(a, b * P, 0), V(b * P, 0, a));
      hex.push(V(0, a / P, b * P), V(a / P, b * P, 0), V(b * P, 0, a / P));
      [-1, 1].forEach(function (c) { hex.push(V(a, b, c)); });
    });
  });
  var ball = new THREE.Mesh(new THREE.SphereGeometry(1.55, 96, 96), new THREE.ShaderMaterial({
    uniforms: { c: { value: pent.concat(hex) } },
    vertexShader: "varying vec3 p;varying vec3 n;void main(){p=normalize(position);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform vec3 c[32];varying vec3 p;varying vec3 n;void main(){vec3 q=normalize(p);float a=-2.,b=-2.;int id=0;for(int i=0;i<32;i++){float w=i<12?1.0:1.022;float d=dot(q,c[i])*w;if(d>a){b=a;a=d;id=i;}else if(d>b){b=d;}}vec3 col=vec3(.95,.94,.9);if(id<12)col=q.y>0.?vec3(.82,.13,.23):vec3(.1,.48,.3);col*=mix(.25,1.,smoothstep(.002,.012,a-b));float l=max(dot(n,normalize(vec3(-.5,.7,.8))),0.);float s=pow(l,28.);float rim=pow(1.-max(n.z,0.),3.);gl_FragColor=vec4(col*(.22+.85*l)+s*.45+rim*vec3(.2,.7,.45),1.);}"
  }));
  var group = new THREE.Group(); group.add(ball); scene.add(group);
  var ribbons = [0xd1213b, 0xf4f1e8, 0x1f7a4d].map(function (color, i) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(22, .62, 140, 1), new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide, transparent: true, opacity: .82 }));
    m.userData = { base: m.geometry.attributes.position.array.slice(), i: i };
    m.position.set(0, 1.1 - i * .72, -3); m.rotation.z = .32; scene.add(m);
    return m;
  });
  function size() {
    var w = cv.clientWidth, hh = cv.clientHeight;
    if (!w || !hh) return;
    R.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix();
    var wide = w > 760;
    group.position.set(wide ? 3.3 : .35, wide ? .5 : .9, 0); group.scale.setScalar(wide ? 1.15 : .82);
    if (still) draw(0);
  }
  var drag = false, lx = 0, ly = 0, vx = .006, vy = .002;
  cv.addEventListener("pointerdown", function (e) { drag = true; lx = e.clientX; ly = e.clientY; });
  addEventListener("pointerup", function () { drag = false; });
  addEventListener("pointercancel", function () { drag = false; });
  addEventListener("pointermove", function (e) {
    if (!drag) return;
    vx = (e.clientX - lx) * .008; vy = (e.clientY - ly) * .008; lx = e.clientX; ly = e.clientY;
  }, { passive: true });
  function draw(ms) {
    var t = ms / 1000;
    ball.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), vx); ball.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), vy);
    vx += (.005 - vx) * .03; vy += (.0015 - vy) * .03;
    ball.position.y = Math.sin(t * 1.3) * .16;
    ribbons.forEach(function (m) {
      var a = m.geometry.attributes.position, b = m.userData.base, i = m.userData.i;
      for (var k = 0; k < a.count; k++) {
        var x = b[k * 3];
        a.setY(k, b[k * 3 + 1] + Math.sin(x * .55 + t * 1.5 + i * .5) * .55);
        a.setZ(k, Math.cos(x * .7 + t * 1.1 + i) * .7);
      }
      a.needsUpdate = true;
    });
    R.render(scene, cam);
  }
  var vis = true;
  new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(cv);
  addEventListener("resize", size); size();
  if (still) draw(0); else (function loop(ms) { if (vis) draw(ms || 0); requestAnimationFrame(loop); })();
})();
