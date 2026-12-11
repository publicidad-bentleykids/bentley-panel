// Utilidades compartidas por todas las páginas del panel (solo lectura, sin datos personales).
const ESTADOS=[
 {id:"por_confirmar",t:"Por confirmar",tono:"warn",c:"var(--warn)",activo:1},
 {id:"en_cambio",t:"Cambiando datos",tono:"warn",c:"var(--warn)",activo:1},
 {id:"requiere_asesor",t:"Requiere asesor",tono:"bad",c:"var(--bad)",activo:1},
 {id:"confirmado",t:"Confirmados",tono:"ok",c:"var(--ok)",activo:1},
 {id:"despachando",t:"Creando remisión y guía",tono:"",c:"var(--acc)",activo:1},
 {id:"con_guia",t:"Con guía",tono:"",c:"var(--acc)",activo:1},
 {id:"guia_enviada",t:"Guía enviada",tono:"",c:"var(--acc)",activo:1},
 {id:"preparado",t:"Preparados",tono:"ok",c:"var(--ok)",activo:1},
 {id:"enviado",t:"Enviados",tono:"gris",c:"var(--mut)",futuro:1},
 {id:"entregado",t:"Entregados",tono:"gris",c:"var(--mut)",futuro:1},
 {id:"devuelto",t:"Devueltos",tono:"gris",c:"var(--mut)",futuro:1}];
const POR_ID=Object.fromEntries(ESTADOS.map(e=>[e.id,e]));
const NAV=[["index.html","Resumen"],["flujo.html","Flujo"],["asesor.html","Asesor"],["pedidos.html","Pedidos"],["entregas.html","Entregas"],["devoluciones.html","Devoluciones"]];
const cfg=window.PANEL_CONFIG||{};
async function api(ruta){
 const r=await fetch(`${cfg.url}/rest/v1/${ruta}`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${cfg.anonKey}`}});
 if(!r.ok)throw new Error(r.status);return r.json()}
const pedidos=()=>api("pedidos_panel?select=pedido,ciudad,estado,motivo,flujo,actualizado_en&order=actualizado_en.desc&limit=1000");
const eventos=()=>api("eventos_panel?select=pedido,estado,ocurrio_en&order=ocurrio_en.desc&limit=15");
function hace(iso){const m=Math.max(0,Math.round((Date.now()-new Date(iso))/60000));return m<1?"ahora":m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} d`}
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function pildora(estado){const e=POR_ID[estado]||{t:estado,tono:"gris"};return el("span","pildora "+(e.tono||""),e.t)}
function encabezado(activa,titulo,sub){
 const top=el("header","top"),in_=el("div","top-in");
 const m=el("a","marca");m.href="index.html";m.append("BENTLEY ",Object.assign(el("span",null,"KIDS")),"  PEDIDOS");
 const nav=el("nav");for(const[h,t]of NAV){const a=el("a",h===activa?"on":"",t);a.href=h;nav.append(a)}
 const v=el("div","vivo");v.id="vivo";v.append(el("span","punto"),el("span",null,"Conectando…"));
 in_.append(m,nav,v);top.append(in_);document.body.prepend(top);
 const main=document.getElementById("contenido");main.prepend(el("h1",null,titulo),el("p","sub",sub))}
function marcarVivo(ok){const v=document.getElementById("vivo");if(!v)return;v.firstChild.className="punto "+(ok?"ok":"mal");
 v.lastChild.textContent=ok?"En vivo · "+new Date().toLocaleTimeString("es-CO",{hour:"2-digit",minute:"2-digit",second:"2-digit"}):"Sin conexión, reintentando…"}
function iniciar(pintar,ms=10000){
 const ciclo=async()=>{try{await pintar();marcarVivo(true)}catch(e){marcarVivo(false)}};ciclo();setInterval(ciclo,ms)}

// Cada número de pedido, en cualquier parte del panel, abre su ficha (pedido.html) donde se ve y se cambia su estado.
function enlacePedido(p,tag="a",cls){const a=el(tag,cls,p);a.href="pedido.html?p="+encodeURIComponent(p);a.title="Abrir pedido";a.style.fontWeight="700";return a}
const FLUJOS={contraentrega_fuera:"Contra entrega · fuera de Bogotá",contraentrega_bogota:"Contra entrega · Bogotá"};
const MOTIVOS={datos_incompletos:"Faltan datos del cliente en la orden (nombre, cédula, dirección…)",telefono_invalido:"El teléfono no sirve para WhatsApp",
 no_aparece_en_effi:"El pedido no llegó a Effi",sin_productos:"La orden no trae productos",respuesta_effi_invalida:"Effi respondió algo inesperado",
 devuelto_por_asesor:"Un asesor lo devolvió a la bandeja"};
