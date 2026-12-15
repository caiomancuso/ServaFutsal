/* Fechamento anual. Lê o banco ao vivo e monta a página por temporada. */
(function () {
  "use strict";
  var S = window.SERVA, db = S.db;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ALL = null, year = null;

  function fetchAll(make) {
    var out = [];
    function pg(de) { return make().range(de, de + 999).then(function (r) { var d = S.ok(r); out = out.concat(d); return d.length === 1000 ? pg(de + 1000) : out; }); }
    return pg(0);
  }
  function carregar() {
    return Promise.all([
      db.from("partidas").select("id,data,adversario,tipo,quadros(quadro,gols_pro,gols_contra)").order("data", { ascending: true }),
      db.from("atletas").select("id,nome,ativo"),
      fetchAll(function () { return db.from("gols").select("partida_id,atleta_id,quadro,qtd").order("partida_id").order("atleta_id").order("quadro"); }),
      fetchAll(function () { return db.from("participacao").select("partida_id,atleta_id,presente").order("partida_id").order("atleta_id"); })
    ]).then(function (r) {
      var datas = {};
      var partidas = S.ok(r[0]).map(function (p) {
        datas[p.id] = p.data;
        return { id: p.id, data: p.data, adv: p.adversario, tipo: p.tipo, q: p.quadros.map(function (x) { return { q: x.quadro, gp: x.gols_pro, gc: x.gols_contra }; }) };
      });
      ALL = {
        atletas: S.ok(r[1]), partidas: partidas,
        gols: r[2].map(function (g) { return { p: g.partida_id, a: g.atleta_id, q: g.quadro, n: g.qtd }; }),
        pres: r[3].filter(function (x) { return x.presente && datas[x.partida_id]; }).map(function (x) { return { d: datas[x.partida_id], a: x.atleta_id }; })
      };
      var anos = {}; partidas.forEach(function (p) { anos[p.data.slice(0, 4)] = 1; });
      ALL.anos = Object.keys(anos).sort();
      year = ALL.anos.length ? ALL.anos[ALL.anos.length - 1] : S.hoje().slice(0, 4);
    });
  }
  function recorte(y) {
    var ids = {};
    var P = ALL.partidas.filter(function (p) { if (p.data.slice(0, 4) === y) { ids[p.id] = 1; return true; } });
    var datas = {}; P.forEach(function (p) { datas[p.data] = 1; });
    return {
      atletas: ALL.atletas, partidas: P,
      gols: ALL.gols.filter(function (g) { return ids[g.p]; }),
      pres: dedup(ALL.pres.filter(function (x) { return datas[x.d]; }))
    };
  }
  function dedup(l) { var s = {}; return l.filter(function (x) { var k = x.d + "|" + x.a; if (s[k]) return false; s[k] = 1; return true; }); }

  function render(D) {
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
var nome={};D.atletas.forEach(function(a){nome[a.id]=a});
var P=D.partidas,G=D.gols,byP={};P.forEach(function(p){byP[p.id]=p});
var dias={};P.forEach(function(p){dias[p.data]=1});var nd=Object.keys(dias).length;
function q(p,n){return p.q.filter(function(x){return x.q===n})[0]}
function res(x){return x.gp>x.gc?"V":x.gp<x.gc?"D":"E"}
var liga=P.filter(function(p){return p.tipo==="liga"}),out=P.filter(function(p){return p.tipo!=="liga"});
function st(list,n){var t={j:0,v:0,e:0,d:0,gp:0,gc:0};list.forEach(function(p){var x=q(p,n);if(!x)return;var r=res(x);t.j++;t[r.toLowerCase()]++;t.gp+=x.gp;t.gc+=x.gc});return t}
var L1=st(liga,1),L2=st(liga,2),O=st(out,1);
var gp=0,gc=0,qv=0;P.forEach(function(p){p.q.forEach(function(x){gp+=x.gp;gc+=x.gc;if(res(x)==="V")qv++})});
function ap(t){return t.j?Math.round((3*t.v+t.e)/(3*t.j)*100):0}
var A={};D.atletas.forEach(function(a){A[a.id]={id:a.id,nome:a.nome,ativo:a.ativo,g:0,q1:0,q2:0,ht:0,pres:0,best:0}});
G.forEach(function(g){var p=byP[g.p],a=A[g.a];if(!p||!a)return;a.g+=g.n;if(p.tipo==="liga"){if(g.q===1)a.q1+=g.n;else a.q2+=g.n}if(g.n>=3)a.ht++;if(g.n>a.best)a.best=g.n});
var pd={};D.pres.forEach(function(x){pd[x.a]=(pd[x.a]||0)+1});Object.keys(pd).forEach(function(k){if(A[k])A[k].pres=pd[k]});
var arr=Object.keys(A).map(function(k){return A[k]});
var art=arr.slice().sort(function(a,b){return b.g-a.g})[0];
function htBy(n){var c={};G.forEach(function(g){if(g.q===n&&g.n>=3&&byP[g.p].tipo==="liga")c[g.a]=(c[g.a]||0)+1});var k=Object.keys(c).sort(function(a,b){return c[b]-c[a]})[0];return k?{a:A[k],n:c[k]}:null}
var recG=G.slice().sort(function(a,b){return b.n-a.n})[0],recP=byP[recG.p];
function goleada(n){var b=null;liga.forEach(function(p){var x=q(p,n);if(x&&(!b||x.gp-x.gc>b.x.gp-b.x.gc))b={p:p,x:x}});return b}
function fd(d){return d.slice(8,10)+"/"+d.slice(5,7)}
var meses=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"],M=meses.map(function(){return{p:0,c:0,j:0}}),seen={};
P.forEach(function(p){var m=+p.data.slice(5,7)-1;p.q.forEach(function(x){M[m].p+=x.gp;M[m].c+=x.gc});if(!seen[p.data]){seen[p.data]=1;M[m].j++}});
var streak=0,cur=0;liga.slice().sort(function(a,b){return a.data<b.data?-1:1}).forEach(function(p){var x=q(p,1);if(x&&res(x)==="V"){cur++;streak=Math.max(streak,cur)}else cur=0});
var adv={};P.forEach(function(p){var o=adv[p.adv]=adv[p.adv]||{n:0,gp:0};o.n++;p.q.forEach(function(x){o.gp+=x.gp})});
var advA=Object.keys(adv);
function curve(pts){var d="M"+pts[0][0]+","+pts[0][1];for(var i=1;i<pts.length;i++){var a=pts[i-1],b=pts[i],mx=(a[0]+b[0])/2;d+=" C"+mx+","+a[1]+" "+mx+","+b[1]+" "+b[0]+","+b[1]}return d}
function chart(){var W=640,H=240,pad=30,mx=Math.max.apply(null,M.map(function(m){return Math.max(m.p,m.c)}))||1,
x=function(i){return pad+i*(W-2*pad)/11},y=function(v){return H-30-v/mx*(H-60)};
var pp=M.map(function(m,i){return[x(i),y(m.p)]}),cc=M.map(function(m,i){return[x(i),y(m.c)]});
var area=curve(pp)+" L"+x(11)+","+(H-30)+" L"+x(0)+","+(H-30)+"Z";
var lab=meses.map(function(n,i){return'<text x="'+x(i)+'" y="'+(H-8)+'" text-anchor="middle">'+n+'</text>'}).join("");
var dots=M.map(function(m,i){return m.j?'<circle cx="'+x(i)+'" cy="'+y(m.p)+'" r="4.5" fill="#7fe0ab"/><text x="'+x(i)+'" y="'+(y(m.p)-12)+'" text-anchor="middle" style="fill:#f4f1e8">'+m.p+'</text>':''}).join("");
return'<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Gols pró e contra por mês"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9d68" stop-opacity=".7"/><stop offset="1" stop-color="#2f9d68" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#ga)"/><path d="'+curve(pp)+'" fill="none" stroke="#7fe0ab" stroke-width="3.5" stroke-linecap="round"/><path d="'+curve(cc)+'" fill="none" stroke="#ff7a88" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round"/>'+dots+lab+'</svg>'}
function orb(t,r,c,tt){return'<div class="orb '+(c||"")+'" data-p="'+ap(t)+'"><i></i><div><span>'+tt+'</span><b>'+ap(t)+'%</b><span>'+t.v+'V · '+t.e+'E · '+t.d+'D</span><span style="font-weight:600;opacity:.85">'+t.gp+' x '+t.gc+' gols</span></div></div>'}
function hc(k,b,s,sub){return'<div class="hc"><small>'+k+'</small><b>'+b+'</b><strong>'+esc(s)+'</strong><span>'+esc(sub)+'</span></div>'}
var recs=G.filter(function(g){return g.n===recG.n});var h1=htBy(1),h2=htBy(2),g1=goleada(1),g2=goleada(2);
var hall=[hc("ARTILHEIRO DA TEMPORADA",art.g,art.nome,"gols em todos os jogos"),
h1&&hc("HAT-TRICKS · 1º QUADRO",h1.n,h1.a.nome,"jogos com 3 gols ou mais"),
h2&&hc("HAT-TRICKS · 2º QUADRO",h2.n,h2.a.nome,"jogos com 3 gols ou mais"),
hc("RECORDE INDIVIDUAL",recG.n+" gols",recs.map(function(g){return nome[g.a].nome}).join(" e "),recs.map(function(g){return byP[g.p].adv+" "+fd(byP[g.p].data)}).join(" · ")),
g1&&hc("MAIOR GOLEADA · 1º QUADRO",g1.x.gp+"x"+g1.x.gc,g1.p.adv,fd(g1.p.data)),
g2&&hc("MAIOR GOLEADA · 2º QUADRO",g2.x.gp+"x"+g2.x.gc,g2.p.adv,fd(g2.p.data)),
hc("MAIOR SEQUÊNCIA",streak,"vitórias seguidas","no 1º quadro da Liga")].filter(Boolean).join("");
var ativos=arr.filter(function(a){return a.ativo&&a.pres>0}).sort(function(a,b){return b.g-a.g||a.nome.localeCompare(b.nome)});
var tit={};function dar(k,rot){var mx=Math.max.apply(null,ativos.map(function(a){return a[k]}));if(mx<=0)return;ativos.forEach(function(a){if(a[k]===mx)(tit[a.id]=tit[a.id]||[]).push(rot)})}
dar("g","👑 Artilheiro");dar("q1","🥇 Craque do 1º quadro");dar("q2","🥇 Craque do 2º quadro");dar("ht","🎩 Rei dos hat-tricks");dar("best","💥 Recorde em um jogo");
var med=["","🥈","🥉"];
var cards=ativos.map(function(a,i){var pc=Math.round(a.pres/nd*100),t=tit[a.id]||[],win=t.length>0,pos=i>0&&i<3&&a.g>0?'<span class="med">'+med[i]+' '+(i+1)+'º em gols</span>':'';
var desafio=a.g>0?'Desafio 2027: passar de '+a.g+' gols':'Desafio 2027: o primeiro gol';
return'<div class="pc rv'+(win?' win':'')+'">'+(win?'<div class="tits">'+t.map(function(x){return'<span>'+x+'</span>'}).join("")+'</div>':pos)+'<div class="av" style="--p:'+pc+'"><span>'+esc(a.nome.slice(0,2).toUpperCase())+'</span></div><strong>'+esc(a.nome)+'</strong><b>'+a.g+'</b><small>gols · 1ºQ '+a.q1+' · 2ºQ '+a.q2+'</small>'+(a.ht?'<em>'+a.ht+' hat-trick'+(a.ht>1?'s':'')+'</em>':'')+'<p class="des">'+desafio+'</p></div>'}).join("");
function lista(order){return advA.sort(order).slice(0,5).map(function(k){return'<li><span>'+esc(k)+'</span><b>'+(order.f==="n"?adv[k].n+"x":adv[k].gp)+'</b></li>'}).join("")}
var o1=function(a,b){return adv[b].n-adv[a].n||adv[b].gp-adv[a].gp};o1.f="n";var o2=function(a,b){return adv[b].gp-adv[a].gp};o2.f="g";
var fest=out.map(function(p){var x=q(p,1);return'<div class="fest rv"><div><small style="letter-spacing:.2em;font-weight:800;font-size:10px">'+p.tipo.toUpperCase()+' · '+fd(p.data)+'</small><h3 style="font:italic 900 28px var(--d);font-stretch:70%;text-transform:uppercase">'+esc(p.adv)+'</h3></div><b>'+x.gp+':'+x.gc+'</b></div>'}).join("");
var app=document.getElementById("app");app.innerHTML=
'<section class="rv"><div class="nums"><div><b data-n="'+nd+'">0</b><span>jogos</span></div><div><b data-n="'+gp+'" style="color:var(--gold)">0</b><span>gols marcados</span></div><div><b data-n="'+(gp-gc)+'">0</b><span>saldo de gols</span></div></div></section>'+
'<section class="rv"><h2>A temporada<em>mês a mês</em></h2><p class="sec-sub">Gols marcados em cada mês, com os sofridos na linha pontilhada.</p>'+chart()+'<div class="leg"><span><i style="background:#7fe0ab"></i>gols marcados</span><span><i style="background:#ff7a88"></i>gols sofridos</span></div></section>'+
'<section class="rv"><h2>Duas equipes<em>Liga</em></h2><p class="sec-sub">Aproveitamento de cada quadro, separado, como a gente joga.</p><div class="orbs">'+orb(L1,0,"","1º quadro")+orb(L2,0,"r","2º quadro")+'</div></section>'+
'<section class="rv"><h2>Hall<em>da temporada</em></h2><div class="hall">'+hall+'</div></section>'+
'<section class="rv"><h2>Cada um<em>no seu cartão</em></h2><p class="sec-sub">Os craques do ano em destaque. Agora é olhar para 2027 e buscar mais.</p><div class="cards">'+cards+'</div></section>'+
'<section class="rv"><h2>Adversários<em>do ano</em></h2><div class="adv"><div><h3>MAIS ENFRENTADOS</h3><ol style="padding:0">'+lista(o1)+'</ol></div><div><h3>MAIS GOLS MARCADOS</h3><ol style="padding:0">'+lista(o2)+'</ol></div></div></section>'+
(fest?'<section class="rv"><h2>Festivais<em>e campeonatos</em></h2>'+fest+'</section>':'')+
'<section class="rv" style="text-align:center"><h2 style="margin-bottom:8px">Bora pra<em style="display:inline">'+(+year+1)+'</em></h2><button class="share" id="sh">Baixar imagem do fechamento</button></section>';
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;var s=e.target;s.classList.add("in");io.unobserve(s);
s.querySelectorAll("[data-n]").forEach(function(el){var n=+el.getAttribute("data-n"),t0=performance.now();(function f(now){var k=still?1:Math.min(1,(now-t0)/1400);el.textContent=(n>0&&el.parentNode.lastChild.textContent==="saldo de gols"?"+":"")+Math.round(n*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)})(t0)});
s.querySelectorAll(".orb").forEach(function(el){el.style.setProperty("--p",el.getAttribute("data-p"))})})},{threshold:.12});
app.querySelectorAll(".rv").forEach(function(s){io.observe(s)});
var nm=D.atletas.filter(function(a){return a.ativo&&A[a.id].pres>0}).map(function(a){return a.nome}).sort(function(a,b){return a.localeCompare(b)});
  window.__fech = { geral: { ano: year, itens: [[nd, "jogos"], [gp, "gols"], [(gp - gc > 0 ? "+" : "") + (gp - gc), "saldo"]], linha: "1º quadro " + ap(L1) + "%  ·  2º quadro " + ap(L2) + "%", nome: "" } };
  }

  function vazio() {
    document.getElementById("tick").textContent = "";
    document.getElementById("app").innerHTML = '<section class="empty"><b>0 x 0</b><p>O fechamento de ' + year + ' aparece quando a temporada tiver jogos.</p></section>';
  }

  function topo() {
    document.getElementById("yy").textContent = "Fechamento " + year;
    document.getElementById("kk").textContent = "FECHAMENTO · FUTSAL";
    document.getElementById("soon").hidden = false;
    document.getElementById("ghost").textContent = +year + 1;
    var box = document.getElementById("years"); S.clear(box);
    ALL.anos.forEach(function (y) {
      var b = S.h("button", { type: "button", "aria-pressed": y === year ? "true" : "false" }, y);
      b.onclick = function () { year = y; tudo(); scrollTo({ top: 0 }); };
      box.appendChild(b);
    });
    var hb = S.h("button", { type: "button", class: "off", id: "hist", "aria-pressed": "false" }, "Histórico");
    box.appendChild(hb);
  }
  function tudo() {
    topo();
    var D = recorte(year);
    if (!D.partidas.length) vazio(); else render(D);
  }

  /* ---------- imagem para compartilhar ---------- */
  var toastT;
  function toast(t) { var e = document.getElementById("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove("on"); }, 2400); }
  function arredonda(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function imagem(c) {
    var cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1350;
    var x = cv.getContext("2d"), F = "Anybody, Impact, sans-serif", B = "Manrope, system-ui, sans-serif";
    var g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, "#0e3a26"); g.addColorStop(.6, "#06110c"); g.addColorStop(1, "#3a1219");
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = "#ffffff0d"; x.beginPath(); x.arc(900, 220, 380, 0, 7); x.fill();
    x.textAlign = "center"; x.fillStyle = "#f2b632"; x.font = "800 30px " + B; x.fillText("S E R V A   F U T S A L", 540, 120);
    x.fillStyle = "#f4f1e8"; x.font = "italic 900 " + (c.nome ? 190 : 200) + "px " + F; x.fillText((c.nome || "TEMPORADA").toUpperCase(), 540, 360, 960);
    x.font = "italic 900 80px " + F; x.fillStyle = "#7fe0ab"; x.fillText(String(c.ano), 540, 450);
    c.itens.forEach(function (it, i) {
      var cx = 200 + i * 340, cy = 800;
      x.fillStyle = "#f4f1e8"; x.font = "italic 900 190px " + F; x.fillText(String(it[0]), cx, cy, 300);
      x.fillStyle = "#93a89b"; x.font = "700 32px " + B; x.fillText(it[1], cx, cy + 60, 300);
    });
    x.fillStyle = "#ffffff14"; arredonda(x, 90, 990, 900, 150, 60); x.fill();
    x.fillStyle = "#f4f1e8"; x.font = "800 38px " + B; x.fillText(c.linha, 540, 1080, 840);
    x.fillStyle = "#93a89b"; x.font = "700 28px " + B; x.fillText("caiomancuso.github.io/ServaFutsal", 540, 1325);
    return new Promise(function (ok) {
      var im = new Image(); im.onload = function () { x.save(); x.beginPath(); x.arc(540, 1225, 56, 0, 7); x.clip(); x.fillStyle = "#fff"; x.fill(); x.drawImage(im, 490, 1175, 100, 100); x.restore(); ok(cv); }; im.onerror = function () { ok(cv); }; im.src = "logo.png";
    });
  }
  function entrega(cv, nome) {
    cv.toBlob(function (b) {
      if (!b) { toast("Não foi possível gerar a imagem"); return; }
      var f = new File([b], nome, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(function () {}); return; }
      var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
      toast("Imagem baixada");
    }, "image/png");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("#sh,#hist"); if (!b) return;
    if (b.id === "hist") { toast("O histórico entra a partir de 2027"); return; }
    var d = window.__fech; if (!d) return;
    var c = d.geral;
    if (c) imagem(c).then(function (cv) { entrega(cv, "serva-" + (c.nome ? c.nome.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "fechamento") + "-" + c.ano + ".png"); });
  });

  carregar().then(tudo).catch(function (e) {
    document.getElementById("app").innerHTML = '<div class="err">Não foi possível carregar os dados: ' + String(e.message).replace(/[<>&]/g, "") + "</div>";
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
