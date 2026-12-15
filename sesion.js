// Sesión del asesor (compartida por asesor.html y pedido.html). La llave pública solo lee; escribir órdenes exige iniciar sesión.
let sesion=null;
try{sesion=JSON.parse(localStorage.getItem("asesor")||"null")}catch(e){}
function guardar(s){sesion=s;try{s?localStorage.setItem("asesor",JSON.stringify(s)):localStorage.removeItem("asesor")}catch(e){}}
async function auth(grant,cuerpo){
 const r=await fetch(`${cfg.url}/auth/v1/token?grant_type=${grant}`,{method:"POST",headers:{apikey:cfg.anonKey,"Content-Type":"application/json"},body:JSON.stringify(cuerpo)});
 if(!r.ok)throw new Error("auth");const j=await r.json();
 return{token:j.access_token,refresh:j.refresh_token,email:(j.user||{}).email||""}}
async function conToken(f){
 try{return await f(sesion.token)}catch(e){
  if(e.status!==401||!sesion.refresh)throw e;
  try{guardar(await auth("refresh_token",{refresh_token:sesion.refresh}))}catch(x){guardar(null);if(typeof alCaducar==="function")alCaducar();throw e}
  return f(sesion.token)}}
// Envía una orden al motor (tabla acciones_panel). El motor la toma en 1-2 minutos.
async function marcar(pedido,accion="resolver",datos){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/acciones_panel`,{method:"POST",headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(datos?{pedido,accion,datos}:{pedido,accion})});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}})}
async function ordenesDe(pedido){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/acciones_panel?select=accion,resultado,creado_en,procesada_en&pedido=eq.${encodeURIComponent(pedido)}&order=id.desc&limit=5`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`}});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}return r.json()})}
function formularioEntrada(alEntrar){
 const f=el("form","login"),m=el("p","msg");
 const em=Object.assign(el("input"),{type:"email",placeholder:"Correo",required:true,autocomplete:"username"});
 const pw=Object.assign(el("input"),{type:"password",placeholder:"Contraseña",required:true,autocomplete:"current-password"});
 const b=Object.assign(el("button","btn","Entrar"),{type:"submit"});
 f.append(em,pw,b,m);
 f.addEventListener("submit",async ev=>{ev.preventDefault();b.disabled=true;m.className="msg";m.textContent="Entrando…";
  try{guardar(await auth("password",{email:em.value.trim(),password:pw.value}));alEntrar()}
  catch(e){m.className="msg mal";m.textContent="Correo o contraseña incorrectos.";b.disabled=false}});
 return f}

// Teléfono, nombre y guía de cada pedido (tabla protegida: solo la ve un asesor con sesión). Devuelve {"#5777": {...}}.
async function clientesDe(){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/clientes_panel?select=pedido,nombre,telefono,guia,transportadora&limit=2000`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`}});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}
  return Object.fromEntries((await r.json()).map(x=>[x.pedido,x]))})}
async function clienteDe(pedido){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/clientes_panel?select=pedido,nombre,telefono,guia,transportadora&pedido=eq.${encodeURIComponent(pedido)}`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`}});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}
  return (await r.json())[0]||null})}

// Seguimiento de las guías hechas a mano (tablas protegidas: solo las ve un asesor con sesión).
async function enviosDe(){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/envios_panel?select=pedido,guia,transportadora,estado,actualizado_en&limit=2000`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`}});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}
  return Object.fromEntries((await r.json()).map(x=>[x.pedido,x]))})}
async function eventosEnvioDe(pedido){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/envios_eventos?select=estado,guia,por,ocurrio_en,aviso_cliente&pedido=eq.${encodeURIComponent(pedido)}&order=ocurrio_en.asc&limit=100`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`}});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}
  return r.json()})}

// Formulario para registrar la guía hecha a mano de un pedido (número + transportadora). alGuardar(numero) al enviarla.
function formGuia(pedido,alGuardar){
 const w=el("div","form-guia");
 const abrir=Object.assign(el("button","btn","Registrar guía"),{type:"button"});
 const f=el("form","guia-f");f.hidden=true;
 const g=Object.assign(el("input"),{type:"text",placeholder:"Número de guía",autocomplete:"off",required:true});g.setAttribute("aria-label","Número de guía");
 const t=el("select");t.setAttribute("aria-label","Transportadora");for(const n of TRANSPORTADORAS)t.append(new Option(n,n));
 const ok=Object.assign(el("button","btn","Guardar guía"),{type:"submit"});
 const no=Object.assign(el("button","btn sec","Cancelar"),{type:"button"});
 const m=el("p","msg");
 f.append(g,t,ok,no,m);
 abrir.onclick=()=>{abrir.hidden=true;f.hidden=false;g.focus()};
 no.onclick=()=>{f.hidden=true;abrir.hidden=false;m.textContent=""};
 f.onsubmit=async ev=>{ev.preventDefault();
  const num=g.value.replace(/[\s.-]/g,"").toUpperCase();
  if(!/^[A-Z0-9]{6,25}$/.test(num)){m.className="msg mal";m.textContent="El número de guía debe tener entre 6 y 25 letras o números.";return}
  if(!confirm(`Pedido ${pedido}\n\nGuía ${num} · ${t.value}\n\n¿El número está bien escrito?`))return;
  ok.disabled=true;ok.textContent="Enviando…";
  try{await marcar(pedido,"registrar_guia",{guia:num,transportadora:t.value});alGuardar(num)}
  catch(e){ok.disabled=false;ok.textContent="Guardar guía";m.className="msg mal";m.textContent=e.status===401||e.status===403?"Su usuario no tiene permiso para esto.":"No se pudo enviar. Intente de nuevo."}};
 w.append(abrir,f);return w}
// Lista para cambiar cómo va el envío (sirve para cualquier pedido con guía, también para corregir lo que dijo Effi).
// «Avisar al cliente» manda el WhatsApp de ese estado (una sola vez por estado). alCambiar(nombre) / alFallar(mensaje).
function selectorEnvio(pedido,alCambiar,alFallar){
 const w=el("div","sel-envio");
 const sel=el("select");sel.setAttribute("aria-label","Cambiar el estado del envío");
 sel.append(new Option("Cambiar estado del envío…",""));
 for(const e of ENVIOS.filter(x=>!["guia_registrada","cancelado"].includes(x.id)))sel.append(new Option(e.t,e.id));
 const lb=el("label","chk");const av=Object.assign(el("input"),{type:"checkbox",checked:true});lb.append(av," Avisar al cliente");
 sel.onchange=async()=>{const v=sel.value;if(!v)return;const e=ENVIO_POR_ID[v],avisa=av.checked&&e.aviso;
  if(!confirm(`Pedido ${pedido}\n\nMarcar el envío como «${e.t}».`+(avisa?"\nEl cliente recibe un WhatsApp con este estado (si no se le había enviado antes).":"\nNo se le escribe al cliente.")+(v==="devuelto"?"\nSe abre una PQR de devolución.":"")+"\n\n¿Continuar?")){sel.value="";return}
  sel.disabled=true;
  try{await marcar(pedido,"actualizar_envio",{estado:v,avisar:av.checked});alCambiar(e.t)}
  catch(er){sel.disabled=false;sel.value="";alFallar(er.status===401||er.status===403?"Su usuario no tiene permiso para esto.":"No se pudo enviar. Intente de nuevo.")}};
 w.append(sel,lb);return w}

// ---------- PQR: cambios, devoluciones y reclamos (tablas protegidas: solo asesores con sesión) ----------
const TIPOS_PQR=[["talla_incorrecta","Talla incorrecta"],["producto_equivocado","Llegó otro producto"],["producto_defectuoso","Producto defectuoso"],
 ["llego_sucio","Llegó sucio o manchado"],["incompleto","Llegó incompleto"],["no_llego","No le llegó"],["cambio","Quiere un cambio"],
 ["devolucion","Devolución"],["reporte_cliente","El cliente reportó un problema"],["otro","Otro"]];
const TIPO_PQR=Object.fromEntries(TIPOS_PQR);
const ESTADOS_PQR=[["abierta","Abierta","bad"],["en_proceso","En proceso","warn"],["resuelta","Resuelta","ok"],["cerrada","Cerrada","gris"]];
const ORIGEN_PQR={panel:"Registrada en el panel",cliente:"El cliente la abrió por WhatsApp",transportadora:"La transportadora devolvió el pedido"};
function pildoraPqr(e){const x=ESTADOS_PQR.find(a=>a[0]===e)||[e,e,"gris"];return el("span","pildora "+x[2],x[1])}
async function pedirProtegido(ruta,opciones={}){
 return conToken(async t=>{
  const r=await fetch(`${cfg.url}/rest/v1/${ruta}`,{...opciones,headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`,"Content-Type":"application/json",...(opciones.headers||{})}});
  if(!r.ok){const e=new Error("rechazada");e.status=r.status;throw e}
  return r.status===204||r.status===201?null:r.json()})}
const pqrDe=(pedido)=>pedirProtegido(`pqr_panel?select=id,pedido,tipo,descripcion,estado,resolucion,origen,creado_por,creado_en,actualizado_en&order=actualizado_en.desc&limit=500${pedido?"&pedido=eq."+encodeURIComponent(pedido):""}`);
const eventosPqrDe=(id)=>pedirProtegido(`pqr_eventos?select=estado,nota,por,ocurrio_en&pqr=eq.${Number(id)}&order=ocurrio_en.asc&limit=100`);
const crearPqr=(pedido,tipo,descripcion)=>pedirProtegido("pqr_panel",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({pedido,tipo,descripcion})});
const cambiarPqr=(id,cambios)=>pedirProtegido(`pqr_panel?id=eq.${Number(id)}`,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify(cambios)});
const msgError=e=>e&&(e.status===401||e.status===403)?"Su usuario no tiene permiso para esto.":"No se pudo guardar. Intente de nuevo.";
// Formulario para abrir una PQR. Si `pedido` viene vacío pide el número. alCrear(pedido) al guardarla.
function formPqr(pedido,alCrear,abierto){
 const w=el("div","form-guia");
 const abrir=Object.assign(el("button","btn sec","Abrir PQR"),{type:"button"});
 const f=el("form","pqr-f");f.hidden=!abierto;abrir.hidden=!!abierto;
 const num=Object.assign(el("input"),{type:"text",placeholder:"Pedido, ej. #5819",required:true,autocomplete:"off"});num.setAttribute("aria-label","Número de pedido");
 const tipo=el("select");tipo.setAttribute("aria-label","Tipo de caso");for(const[v,t]of TIPOS_PQR.filter(x=>x[0]!=="reporte_cliente"))tipo.append(new Option(t,v));
 const desc=Object.assign(el("textarea"),{placeholder:"¿Qué pasó? (talla, referencia, qué pide el cliente…)",rows:3,maxLength:1000,required:true});desc.setAttribute("aria-label","Descripción");
 const ok=Object.assign(el("button","btn","Guardar PQR"),{type:"submit"});
 const no=Object.assign(el("button","btn sec","Cancelar"),{type:"button"});
 const m=el("p","msg");
 if(!pedido)f.append(num);f.append(tipo,desc,ok);if(!abierto)f.append(no);f.append(m);
 abrir.onclick=()=>{abrir.hidden=true;f.hidden=false;(pedido?desc:num).focus()};
 no.onclick=()=>{f.hidden=true;abrir.hidden=false;m.textContent=""};
 f.onsubmit=async ev=>{ev.preventDefault();
  let p=pedido||num.value.trim().toUpperCase();if(/^\d+$/.test(p))p="#"+p;
  if(!/^#[A-Z0-9-]{1,30}$/.test(p)){m.className="msg mal";m.textContent="Escriba el número del pedido, por ejemplo #5819.";return}
  ok.disabled=true;ok.textContent="Guardando…";
  try{await crearPqr(p,tipo.value,desc.value.trim());desc.value="";num.value="";ok.disabled=false;ok.textContent="Guardar PQR";
   if(!abierto){f.hidden=true;abrir.hidden=false}alCrear(p)}
  catch(e){ok.disabled=false;ok.textContent="Guardar PQR";m.className="msg mal";m.textContent=msgError(e)}};
 w.append(abrir,f);return w}
// Tarjeta de una PQR: datos, cambio de estado con nota de resolución e historial.
function tarjetaPqr(x,alGuardar,conPedido=true){
 const c=el("article","panel pqr");
 const cab=el("div","pqr-cab");if(conPedido)cab.append(enlacePedido(x.pedido));cab.append(el("strong",null,TIPO_PQR[x.tipo]||x.tipo),pildoraPqr(x.estado));c.append(cab);
 if(x.descripcion)c.append(el("p",null,x.descripcion));
 c.append(el("p","msg",`${ORIGEN_PQR[x.origen]||x.origen} · abierta ${hace(x.creado_en)}`+(x.creado_por&&x.creado_por!=="sistema"?" por "+x.creado_por:"")+` · último cambio ${hace(x.actualizado_en)}`));
 if(x.resolucion)c.append(el("p","pqr-res","Solución: "+x.resolucion));
 const f=el("form","pqr-f");
 const st=el("select");st.setAttribute("aria-label","Estado de la PQR");for(const[v,t]of ESTADOS_PQR)st.append(new Option(t,v));st.value=x.estado;
 const res=Object.assign(el("textarea"),{placeholder:"Qué se hizo o se acordó con el cliente",rows:2,maxLength:1000,value:x.resolucion||""});res.setAttribute("aria-label","Solución");
 const ok=Object.assign(el("button","btn","Guardar cambios"),{type:"submit"});const m=el("p","msg");
 f.append(st,res,ok,m);
 f.onsubmit=async ev=>{ev.preventDefault();
  if((st.value==="resuelta"||st.value==="cerrada")&&!res.value.trim()){m.className="msg mal";m.textContent="Escriba la solución antes de marcarla como resuelta o cerrada.";return}
  ok.disabled=true;ok.textContent="Guardando…";
  try{await cambiarPqr(x.id,{estado:st.value,resolucion:res.value.trim()||null});alGuardar()}
  catch(e){ok.disabled=false;ok.textContent="Guardar cambios";m.className="msg mal";m.textContent=msgError(e)}};
 c.append(f);
 const ver=Object.assign(el("button","btn sec chico","Ver historial"),{type:"button"});const ul=el("ul","linea");ul.hidden=true;
 ver.onclick=async()=>{if(!ul.hidden){ul.hidden=true;ver.textContent="Ver historial";return}
  try{const ev=await eventosPqrDe(x.id);ul.replaceChildren(...ev.map(e=>{const li=el("li");li.append(pildoraPqr(e.estado),el("small",null,new Date(e.ocurrio_en).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"medium",timeStyle:"short"})+" · "+(e.por||"")+(e.nota?" · "+e.nota:"")));return li}));
   ul.hidden=false;ver.textContent="Ocultar historial"}catch(e){ver.textContent="No se pudo cargar"}};
 c.append(ver,ul);return c}
