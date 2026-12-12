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
  const r=await fetch(`${cfg.url}/rest/v1/envios_eventos?select=estado,guia,por,ocurrio_en&pedido=eq.${encodeURIComponent(pedido)}&order=ocurrio_en.asc&limit=100`,{headers:{apikey:cfg.anonKey,Authorization:`Bearer ${t}`}});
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
// Lista para cambiar cómo va el envío de una guía registrada. alCambiar(nombreDelEstado) / alFallar(mensaje).
function selectorEnvio(pedido,alCambiar,alFallar){
 const sel=el("select");sel.setAttribute("aria-label","Cambiar el estado del envío");
 sel.append(new Option("Cambiar estado…",""));
 for(const [v,tx] of [["en_transito","En tránsito (avisa al cliente)"],["novedad","Con novedad"],["entregado","Entregado"],["devuelto","Devuelto"]])sel.append(new Option(tx,v));
 sel.onchange=async()=>{const v=sel.value;if(!v)return;const nom=ENVIO_POR_ID[v].t;
  if(!confirm(`Pedido ${pedido}\n\nMarcar el envío como «${nom}».`+(v==="en_transito"?"\nSe le avisa al cliente por WhatsApp que su pedido va en camino.":"")+"\n\n¿Continuar?")){sel.value="";return}
  sel.disabled=true;
  try{await marcar(pedido,"actualizar_envio",{estado:v});alCambiar(nom)}
  catch(er){sel.disabled=false;sel.value="";alFallar(er.status===401||er.status===403?"Su usuario no tiene permiso para esto.":"No se pudo enviar. Intente de nuevo.")}};
 return sel}
