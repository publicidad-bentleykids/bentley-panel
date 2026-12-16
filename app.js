// Utilidades compartidas por todas las páginas del panel (solo lectura, sin datos personales).
const ESTADOS=[
 {id:"preventa",t:"Preventa (en espera)",tono:"warn",c:"var(--warn)",activo:1},
 {id:"preventa_confirmada",t:"Preventa · datos confirmados",tono:"warn",c:"var(--warn)",activo:1},
 {id:"por_confirmar",t:"Por confirmar",tono:"warn",c:"var(--warn)",activo:1},
 {id:"en_cambio",t:"Cambiando datos",tono:"warn",c:"var(--warn)",activo:1},
 {id:"requiere_asesor",t:"Requiere asesor",tono:"bad",c:"var(--bad)",activo:1},
 {id:"confirmado",t:"Confirmados",tono:"ok",c:"var(--ok)",activo:1},
 {id:"despachando",t:"Creando remisión y guía",tono:"",c:"var(--acc)",activo:1},
 {id:"con_guia",t:"Con guía",tono:"",c:"var(--acc)",activo:1},
 {id:"guia_enviada",t:"Guía enviada",tono:"",c:"var(--acc)",activo:1},
 {id:"preparado",t:"Preparados",tono:"ok",c:"var(--ok)",activo:1},
 {id:"prepago_confirmado",t:"Guía manual · confirmados (falta guía)",tono:"ok",c:"var(--ok)",activo:1},
 {id:"prepago_listo",t:"Guía manual · guía hecha",tono:"ok",c:"var(--ok)",activo:1},
 {id:"enviado",t:"Enviados",tono:"gris",c:"var(--mut)",futuro:1},
 {id:"entregado",t:"Entregados",tono:"gris",c:"var(--mut)",futuro:1},
 {id:"devuelto",t:"Devueltos",tono:"gris",c:"var(--mut)",futuro:1}];
// Cómo va el envío: las guías de Effi las revisa el sistema cada hora; las hechas a mano las marca una persona.
// En cada estado con «aviso» el cliente recibe un WhatsApp (una sola vez por estado).
const ENVIOS=[{id:"guia_registrada",t:"Guía creada",tono:"gris"},{id:"en_transito",t:"En tránsito",tono:"",aviso:1},
 {id:"en_reparto",t:"En reparto",tono:"",aviso:1},{id:"en_oficina",t:"En oficina para recoger",tono:"warn",aviso:1},
 {id:"novedad",t:"Con novedad",tono:"warn",aviso:1},{id:"entregado",t:"Entregado",tono:"ok",aviso:1},
 {id:"devuelto",t:"Devuelto",tono:"bad"},{id:"cancelado",t:"Cancelado",tono:"bad"}];
const ENVIO_FINAL=["entregado","devuelto","cancelado"];
const ENVIO_POR_ID=Object.fromEntries(ENVIOS.map(e=>[e.id,e]));
const TRANSPORTADORAS=["Inter Rapidísimo","Servientrega","Envía","Coordinadora","Otra"];
const URL_RASTREO={"Inter Rapidísimo":"https://siguetuenvio.interrapidisimo.com/"};
const HORAS_SIN_REVISAR=6;
function pildoraEnvio(id){const e=ENVIO_POR_ID[id]||{t:id,tono:"gris"};return el("span","pildora "+(e.tono||""),e.t)}
function envioSinRevisar(e){return e&&!ENVIO_FINAL.includes(e.estado)&&(Date.now()-new Date(e.actualizado_en))/3600000>=HORAS_SIN_REVISAR}
const POR_ID=Object.fromEntries(ESTADOS.map(e=>[e.id,e]));
const NAV=[["index.html","Resumen"],["flujo.html","Flujo"],["asesor.html","Asesor"],["guias-manuales.html","Guías manuales"],["pedidos.html","Pedidos"],["entregas.html","Envíos"],["devoluciones.html","PQR"]];
const cfg=window.PANEL_CONFIG||{};
async function api(ruta){
 const r=await fetch(`${cfg.url}/rest/v1/${ruta}`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${cfg.anonKey}`}});
 if(!r.ok)throw new Error(r.status);return r.json()}
const pedidos=()=>api("pedidos_panel?select=pedido,ciudad,estado,motivo,flujo,actualizado_en&order=actualizado_en.desc&limit=1000");
const eventos=()=>api("eventos_panel?select=pedido,estado,ocurrio_en&order=ocurrio_en.desc&limit=15");
function hace(iso){const m=Math.max(0,Math.round((Date.now()-new Date(iso))/60000));return m<1?"ahora":m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} d`}
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function pildora(estado){const e=POR_ID[estado]||{t:estado,tono:"gris"};return el("span","pildora "+(e.tono||""),e.t)}
function sesionGuardada(){try{return JSON.parse(localStorage.getItem("asesor")||"null")}catch(e){return null}}
function encabezado(activa,titulo,sub){
 const top=el("header","top"),in_=el("div","top-in");
 const m=el("a","marca");m.href="index.html";m.append("BENTLEY ",el("span",null,"KIDS"));
 const v=el("div","vivo");v.id="vivo";v.append(el("span","punto"),el("span",null,"Conectando…"));
 const burger=el("button","burger");burger.type="button";burger.setAttribute("aria-label","Abrir menú");burger.setAttribute("aria-expanded","false");burger.setAttribute("aria-controls","menu");
 burger.append(el("i"),el("i"),el("i"));
 const nav=el("nav");nav.id="menu";nav.setAttribute("aria-label","Secciones");
 for(const[h,t]of NAV){const a=el("a",h===activa?"on":"",t);a.href=h;if(h===activa)a.setAttribute("aria-current","page");nav.append(a)}
 const s=sesionGuardada(),caja=el("div","sesion-m");
 if(s){caja.append(el("span",null,"Sesión: "+(s.email||"asesor")));const so=el("button","btn sec","Salir");so.type="button";
  so.onclick=()=>{try{localStorage.removeItem("asesor")}catch(e){}location.reload()};caja.append(so)}
 else{caja.append(el("span",null,"Inicie sesión para ver teléfonos y cambiar estados."));const en=el("a","btn","Iniciar sesión");en.href="asesor.html";caja.append(en)}
 nav.append(caja);
 const cerrar=()=>{top.classList.remove("abierto");document.body.classList.remove("sin-scroll");burger.setAttribute("aria-expanded","false");burger.setAttribute("aria-label","Abrir menú")};
 burger.onclick=()=>{const ab=top.classList.toggle("abierto");document.body.classList.toggle("sin-scroll",ab);burger.setAttribute("aria-expanded",String(ab));burger.setAttribute("aria-label",ab?"Cerrar menú":"Abrir menú")};
 document.addEventListener("keydown",e=>{if(e.key==="Escape")cerrar()});
 matchMedia("(min-width:900px)").addEventListener("change",e=>{if(e.matches)cerrar()});
 in_.append(m,v,burger,nav);top.append(in_);document.body.prepend(top);
 const main=document.getElementById("contenido");main.prepend(el("h1",null,titulo),el("p","sub",sub))}
function marcarVivo(ok){const v=document.getElementById("vivo");if(!v)return;v.firstChild.className="punto "+(ok?"ok":"mal");
 v.lastChild.textContent=ok?"En vivo · "+new Date().toLocaleTimeString("es-CO",{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"Sin conexión, reintentando…"}
function iniciar(pintar,ms=10000){
 const ciclo=async()=>{try{await pintar();marcarVivo(true)}catch(e){marcarVivo(false)}};ciclo();setInterval(ciclo,ms)}

// Cada número de pedido, en cualquier parte del panel, abre su ficha (pedido.html) donde se ve y se cambia su estado.
function enlacePedido(p,tag="a",cls){const a=el(tag,cls,p);a.href="pedido.html?p="+encodeURIComponent(p);a.title="Abrir pedido";a.style.fontWeight="700";return a}
const FLUJOS={contraentrega_fuera:"Contra entrega · fuera de Bogotá",contraentrega_bogota:"Contra entrega · Bogotá",prepago:"Pagado por adelantado"}
const esBogotaFila=f=>f.flujo==="contraentrega_bogota"||(f.ciudad||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().includes("bogot");;
const MOTIVOS={datos_incompletos:"Faltan datos del cliente en la orden (nombre, cédula, dirección…)",telefono_invalido:"El teléfono no sirve para WhatsApp",
 no_aparece_en_effi:"El pedido no llegó a Effi",sin_productos:"La orden no trae productos",respuesta_effi_invalida:"Effi respondió algo inesperado",
 devuelto_por_asesor:"Un asesor lo devolvió a la bandeja",
 guia_sin_numero:"Ya está preparado en Shopify, pero falta anotar el número de guía",
 remision_sin_guia:"Effi ya tiene la remisión pero todavía sin guía",preparado_en_shopify_sin_guia:"Shopify ya lo tiene preparado pero sin número de guía: escribir la guía aquí",
 solo_preventa:"Todo el pedido es de preventa: el sistema no le escribe al cliente hasta que llegue el producto",
 preventa_prepago:"Pedido pagado con producto de preventa: una persona decide cuándo escribirle",
 preventa_y_stock:"Mezcla preventa con productos en stock: una persona debe decidir (¿enviar aparte o esperar todo?)"};

// ---------- Datos de contacto (solo con sesión): teléfono con WhatsApp directo y copiar ----------
function fmtTel(t){const d=String(t||"").replace(/\D/g,"");const n=d.startsWith("57")&&d.length===12?d.slice(2):d;
 return n.length===10?`+57 ${n.slice(0,3)} ${n.slice(3,6)} ${n.slice(6)}`:(t||"—")}
function waLink(t){const d=String(t||"").replace(/\D/g,"");const n=d.length===10?"57"+d:d;return n?"https://wa.me/"+n:null}
function botonWhatsApp(t,chico){const u=waLink(t);if(!u)return el("span");const a=el("a","btn wa"+(chico?" chico":""),"WhatsApp");a.href=u;a.target="_blank";a.rel="noopener";return a}
function botonCopiar(texto,rotulo="Copiar"){const b=el("button","btn sec chico",rotulo);b.type="button";
 b.onclick=async()=>{try{await navigator.clipboard.writeText(texto);b.textContent="Copiado"}catch(e){const r=document.createRange();const s=el("span",null,texto);document.body.append(s);r.selectNodeContents(s);const g=getSelection();g.removeAllRanges();g.addRange(r);b.textContent="Seleccionado";setTimeout(()=>s.remove(),3000)}
  setTimeout(()=>{b.textContent=rotulo},1800)};return b}
