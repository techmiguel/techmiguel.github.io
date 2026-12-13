"""Build lite.html: the review page with no capabilities (opens on older iOS apps).

Same look and markup as index.html, but the weeks' data is embedded and the
buttons prepare a reply email (mailto + copy) instead of firing the task.

Usage: python build_lite.py            # reads weeks/*.json, writes lite.html
"""
import json, re
from pathlib import Path

HERE = Path(__file__).parent
ADDR = "techmigue@gmail.com"
src = (HERE / "index.html").read_text(encoding="utf-8")
weeks = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((HERE / "weeks").glob("*.json"))}
data = json.dumps(weeks, ensure_ascii=False).replace("<", "\\u003c")

head, rest = src.split("<script src=", 1)
head = head.replace("<title>Blog semanal</title>", "<title>Blog semanal lite</title>")
head = re.sub(r'<meta name="claude:search" content="[^"]*">',
              '<meta name="claude:search" content="Versión ligera del panel del blog semanal: temas propuestos, el borrador del post con medidores SEO y botones que preparan la respuesta por correo para aceptar un tema, publicar o pedir cambios. Funciona sin conexión a servicios.">', head)
head = head.replace('<button id="pub" disabled>Publicar</button>', '<button id="pub" disabled>Publicar</button>')
head = head.replace('<p id="msg" aria-live="polite"></p>',
  '<p id="msg" aria-live="polite"></p><div id="reply" class="box" style="display:none;background:var(--bg);border:1px solid var(--line);margin-top:8px"></div>')

lite_js = r"""
<script src="https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js"></script>
<script id="data" type="application/json">__DATA__</script>
<script>
{
const ADDR = "__ADDR__";
const WEEKS = JSON.parse(document.getElementById("data").textContent);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const STATUS = {proposed:[1,"Elige un tema"],drafting:[2,"Claude está escribiendo el borrador"],review:[2,"Borrador listo para revisar"],changes:[2,"Claude está aplicando tus cambios"],publishing:[3,"Claude está abriendo el PR"],pr:[3,"PR abierto: fusiónalo para publicar"],published:[3,"Publicado"]};
let cur = null;

function steps(w){const [n,label]=STATUS[w.status]||STATUS.proposed;$("steps").innerHTML=["Temas","Borrador","Publicar"].map((s,i)=>{const k=i+1,c=k<n||w.status==="published"?"done":k===n?"now":"";return `<div class="step ${c}">${s}<small>${k===n?esc(label):k<n?"Hecho":""}</small></div>`}).join("")}
function topics(w){$("reco").textContent=w.recommendedWhy?`Recomendado: ${w.recommended}. ${w.recommendedWhy}`:"";const locked=w.choice!=null;$("topics").innerHTML=(w.topics||[]).map(t=>{const ch=w.choice===t.n,re=w.recommended===t.n;return `<div class="t ${ch?"chosen":re?"reco":""}"><h3>${t.n}. ${esc(t.title)}${re?'<span class="tag">recomendado</span>':""}${ch?'<span class="tag">elegido</span>':""}</h3><button data-n="${t.n}" ${locked?"disabled":""}>${ch?"Aceptado":"Aceptar"}</button><ul><li><b>Gancho:</b> ${esc(t.hook)}</li><li><b>Material:</b> ${esc(t.material)}</li><li><b>Keyword:</b> ${esc(t.keyword)} · <b>Esfuerzo:</b> ${esc(t.effort)}</li></ul></div>`}).join("")||'<div class="empty">Sin temas esta semana todavía.</div>'}
function meter(l,len,lo,hi){const ok=len>=lo&&len<=hi,p=Math.min(100,len/hi*100);return `<div class="lbl"><span>${l}</span><span>${len} / ${lo}–${hi}</span></div><div class="meter ${ok?"":"bad"}"><i style="width:${p}%"></i></div>`}
function draft(w){const d=w.draft;
 if(!d||!d.markdown){$("draft").innerHTML='<div class="empty">Todavía no hay borrador.</div>';$("seo").innerHTML='<h2 style="font-size:18px">SEO</h2><p class="mute">Aparece con el borrador.</p>'}
 else{const host=document.createElement("div");host.className="post";const h=document.createElement("h1");h.textContent=d.title;host.append(h);const body=document.createElement("div");
  const md=String(d.markdown).replace(/\]\((\/[^)]*)\)/g,"](https://techmiguel.github.io$1)");const html=window.marked?marked.parse(md):null;
  if(html&&window.DOMPurify){body.innerHTML=DOMPurify.sanitize(html,{FORBID_TAGS:["style","form","input","button","select","textarea"],FORBID_ATTR:["style","color","bgcolor"]});body.querySelectorAll("table").forEach(t=>{const s=document.createElement("div");s.className="tw";t.replaceWith(s);s.append(t)});body.querySelectorAll("a").forEach(a=>{if(!/^https:\/\//.test(a.getAttribute("href")||""))a.removeAttribute("href");a.target="_blank";a.rel="noopener"})}else body.textContent=d.markdown;
  host.append(body);$("draft").replaceChildren(host);const words=(String(d.markdown).match(/\b\w+\b/g)||[]).length;
  $("seo").innerHTML=`<h2 style="font-size:18px">SEO</h2>${meter("Título",(d.title||"").length,30,60)}${meter("Descripción",(d.description||"").length,140,160)}${meter("Palabras",words,500,800)}<p style="font-size:14px;margin-top:10px"><b>Tags:</b> ${esc((d.tags||[]).join(", "))}</p><p style="font-size:14px"><b>Repo:</b> ${esc(d.repoNote||"—")}</p><p style="font-size:14px" class="mute"><code>${esc(d.path)}</code> en <code>${esc(d.branch)}</code></p>${d.pr&&/^https:\/\//.test(d.pr)?`<p style="font-size:14px"><a href="${esc(d.pr)}" target="_blank" rel="noopener">Abrir el PR</a></p>`:""}`}
 const can=w.status==="review";$("pub").disabled=!can;$("chg").disabled=!can;
 $("log").innerHTML=(w.log||[]).slice(-8).reverse().map(l=>`<li>${esc(l)}</li>`).join("")||'<li class="mute">Nada todavía.</li>'}
function render(id){const w={id,...WEEKS[id]};cur=w;$("h").textContent=`Blog semanal · ${id}`;steps(w);topics(w);draft(w);$("reply").style.display="none";$("msg").textContent=""}

function reply(subject, body){
 const href="mailto:"+ADDR+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
 const r=$("reply");r.style.display="block";
 r.innerHTML=`<p style="font-size:14px;margin-bottom:8px">Envía este correo a <b>${esc(ADDR)}</b>. La tarea de la tarde lo recoge.</p>
  <p style="font-size:14px"><b>Asunto:</b> <span id="rs"></span></p><p style="font-size:14px;white-space:pre-wrap" id="rb"></p>
  <div class="acts"><a id="ml" style="display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:8px;background:var(--ink);color:var(--bg);font-weight:700;text-decoration:none">Abrir en Mail</a><button class="alt" id="cp">Copiar</button></div>`;
 $("rs").textContent=subject;$("rb").textContent=body;$("ml").href=href;
 $("cp").onclick=()=>{navigator.clipboard.writeText(`Para: ${ADDR}\nAsunto: ${subject}\n\n${body}`).then(()=>{$("cp").textContent="Copiado"},()=>{$("cp").textContent="No se pudo copiar"})};
 r.scrollIntoView({behavior:"smooth",block:"nearest"});
}

$("topics").addEventListener("click",e=>{const b=e.target.closest("button[data-n]");if(!b||!cur)return;const n=+b.dataset.n,t=cur.topics.find(x=>x.n===n);
 $("s-draft").scrollIntoView({behavior:"smooth"});reply(`[Blog semanal ${cur.id}] Acepto tema ${n}`,`Acepto el tema ${n}: ${t.title}\n\nNotas (opcional):\n`)});
$("pub").addEventListener("click",()=>{const d=cur.draft||{};reply(`[Blog semanal ${cur.id}] Publica`,`Rama: ${d.branch}\nBorrador: ${d.path}\n`)});
$("chg").addEventListener("click",()=>{const n=$("notes").value.trim();if(!n){$("msg").textContent="Escribe qué cambiar.";$("msg").className="err";$("notes").focus();return}$("msg").textContent="";const d=cur.draft||{};reply(`[Blog semanal ${cur.id}] Cambios`,`Rama: ${d.branch}\nBorrador: ${d.path}\n\nCambios:\n${n}\n`)});

const ids=Object.keys(WEEKS).sort().reverse();
$("wk").innerHTML=ids.map(w=>`<option>${esc(w)}</option>`).join("");
$("wk").addEventListener("change",e=>render(e.target.value));
if(ids.length)render(ids[0]);else $("topics").innerHTML='<div class="empty">Sin semanas todavía.</div>';
}
</script>
</body>
</html>
""".replace("__DATA__", data).replace("__ADDR__", ADDR)

out = head + lite_js.lstrip("\n")
assert "claude.use" not in out
(HERE / "lite.html").write_text(out, encoding="utf-8")
print("lite.html", len(out), "bytes,", len(weeks), "weeks")
