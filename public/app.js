const $=id=>document.getElementById(id);
let catalogue=[], editing=null;
const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
async function api(path,options){
 const r=await fetch("/api/"+path,options);
 if(r.status===204)return;
 const data=await r.json();if(!r.ok)throw Error(data.message||"Request failed");return data;
}
function cards(parent,items,local){
 parent.replaceChildren();
 if(!items.length){parent.append(el("p","No products to display."));return;}
 for(const item of items){
  const card=el("article","");
  card.append(el("h3",item.name),el("p",(item.category||"Uncategorized")+" · "+item.price.toFixed(2)+" "+item.currency+" · Stock "+item.stock));
  if(item.description)card.append(el("p",item.description));
  if(local){
   const edit=el("button","Edit"), remove=el("button","Delete");
   edit.onclick=()=>{editing=item.id;for(const k of ["name","category","price","stock","description"])$("form").elements[k].value=item[k]??"";$("submit").textContent="Save product";$("cancel").hidden=false;$("form").elements.name.focus();};
   remove.onclick=async()=>{if(!confirm("Delete "+item.name+"?"))return;remove.disabled=true;try{await api("products/"+item.id,{method:"DELETE"});if(editing===item.id)reset();await load();$("message").textContent="Product deleted.";}catch(e){$("message").textContent=e.message;remove.disabled=false;}};
   card.append(edit,remove);
  }
  parent.append(card);
 }
}
function draw(){const q=$("filter").value.trim().toLowerCase();cards($("local"),catalogue.filter(x=>x.name.toLowerCase().includes(q)),true);}
async function load(){catalogue=await api("products");draw();}
function reset(){editing=null;$("form").reset();$("submit").textContent="Add product";$("cancel").hidden=true;}
$("filter").oninput=draw;$("cancel").onclick=reset;
$("form").onsubmit=async e=>{
 e.preventDefault();const x=Object.fromEntries(new FormData(e.target));x.price=Number(x.price);x.stock=Number(x.stock);
 $("submit").disabled=true;
 try{await api("products"+(editing===null?"":"/"+editing),{method:editing===null?"POST":"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(x)});reset();await load();$("message").textContent="Product saved.";}catch(err){$("message").textContent=err.message;}finally{$("submit").disabled=false;}
};
async function external(){
 $("refresh").disabled=true;$("state").textContent="Loading partner catalogue…";
 try{
  const x=await api("partner");$("source").textContent="Partner products · "+(x.info?x.info.appName+" (72354)":"72354");
  $("state").textContent=x.state==="live"?"Live":x.state==="cached"?"Cached · last successful fetch "+new Date(x.timestamp).toLocaleString():"Unavailable · no cached response.";
  cards($("external"),x.products,false);
 }catch{$("state").textContent="Unavailable · could not load partner catalogue."; }finally{$("refresh").disabled=false;}
}
$("refresh").onclick=external;load().catch(e=>{$("message").textContent=e.message;});external();
