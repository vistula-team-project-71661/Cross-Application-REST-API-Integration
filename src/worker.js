const info={studentId:"71661",appName:"Denys Parts",version:"1.0.0",technology:"Cloudflare Workers + D1 (JavaScript)",partnerStudentId:"72354"};
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, PUT, DELETE, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Cache-Control":"no-store"};
const json=(value,status=200)=>Response.json(value,{status,headers});
const error=(status,message,path)=>json({status,error:({400:"Bad Request",404:"Not Found",405:"Method Not Allowed",500:"Internal Server Error"})[status],message,path},status);
const product=row=>({id:row.id,name:row.name,category:row.category,price:row.price_cents/100,currency:"EUR",stock:row.stock,description:row.description,supplierId:info.studentId,supplierName:info.appName});
const nullable=x=>x===null||typeof x==="string";
export function validPartner(x){
 return x && (typeof x.id==="string"||Number.isFinite(x.id)) && typeof x.name==="string" && x.name.trim().length>0 && x.name.length<=120 && nullable(x.category) && nullable(x.description) && Number.isFinite(x.price) && typeof x.currency==="string" && /^[A-Z]{3}$/.test(x.currency) && Number.isInteger(x.stock) && x.stock>=0 && x.supplierId==="72354" && typeof x.supplierName==="string" && !!x.supplierName.trim();
}
export function normalize(x){
 const opt=(s,max)=>s==null||s===""?null:typeof s==="string"&&s.length<=max?s.trim()||null:undefined;
 if(!x||typeof x.name!=="string"||!x.name.trim()||x.name.trim().length>120||!Number.isFinite(x.price)||x.price<0||x.price>10000000||!Number.isSafeInteger(x.stock)||x.stock<0||x.stock>2147483647||(x.currency!==undefined&&x.currency!=="EUR")) return null;
 const category=opt(x.category,120), description=opt(x.description,1000), cents=Math.round(x.price*100);
 if(category===undefined||description===undefined||Math.abs(cents-x.price*100)>0.00001) return null;
 return [x.name.trim(),category,cents,x.stock,description];
}
export async function partner(env,fetcher=fetch){
 const base=(env.PARTNER_API_BASE_URL??"").replace(/\/+$/,"");
 const unavailable={state:"unavailable",info:null,products:[],timestamp:null};
 if(!base)return unavailable;
 try{
  const url=new URL(base);
  if(url.protocol!=="https:"||url.username||url.password||url.pathname!=="/"||url.search||url.hash)throw Error("Invalid partner URL");
  const signal=AbortSignal.timeout(4800);
  const read=async path=>{
   const response=await fetcher(base+path,{signal,redirect:"manual",headers:{Accept:"application/json"}});
   if(!response.ok) throw Error(`Partner ${path} returned HTTP ${response.status}`);
   return response.json();
  };
  const [data,identity]=await Promise.all([read("/api/products"),read("/api/info")]);
  if(!Array.isArray(data)||identity?.studentId!=="72354"||typeof identity.appName!=="string"||!identity.appName.trim()||typeof identity.version!=="string"||!identity.version.trim())throw Error("Invalid partner response");
  const snapshot={info:identity,products:data.filter(validPartner),timestamp:new Date().toISOString()};
  try{await env.DB.prepare("INSERT INTO partner_cache VALUES (?, ?, ?) ON CONFLICT(base) DO UPDATE SET payload=excluded.payload,saved_at=excluded.saved_at WHERE excluded.saved_at >= partner_cache.saved_at").bind(base,JSON.stringify(snapshot),snapshot.timestamp).run();}catch(e){console.error("Cache write failed",e);}
  return {state:"live",...snapshot};
 }catch(error){
  console.warn("Partner catalogue request failed", error.message);
  try{const row=await env.DB.prepare("SELECT payload FROM partner_cache WHERE base=?").bind(base).first();return row?{state:"cached",...JSON.parse(row.payload)}:unavailable;}catch{return unavailable;}
 }
}
export default {async fetch(request,env){
 const url=new URL(request.url),path=url.pathname,method=request.method;
 if(!path.startsWith("/api/"))return env.ASSETS.fetch(request);
 if(method==="OPTIONS")return new Response(null,{status:204,headers});
 try{
  if(path==="/api/info"||path==="/api/partner"){
   if(method!=="GET")return error(405,"Use GET",path);
   return json(path==="/api/info"?info:await partner(env));
  }
  const match=path.match(/^\/api\/products(?:\/(\d+))?$/);
  if(!match)return error(404,"Unknown endpoint",path);
  const id=match[1]?Number(match[1]):null;
  if(id!==null&&(!Number.isSafeInteger(id)||id<1))return error(404,"Product does not exist",path);
  const db=env.DB;
  if(method==="GET"){
   if(id!==null){const row=await db.prepare("SELECT * FROM products WHERE id=?").bind(id).first();return row?json(product(row)):error(404,"Product does not exist",path);}
   const {results}=await db.prepare("SELECT * FROM products ORDER BY id").all(),q=(url.searchParams.get("name")??"").trim().toLowerCase();
   return json(results.filter(x=>x.name.toLowerCase().includes(q)).map(product));
  }
  if(method==="DELETE"&&id!==null){
   const result=await db.prepare("DELETE FROM products WHERE id=?").bind(id).run();
   return result.meta.changes?new Response(null,{status:204,headers}):error(404,"Product does not exist",path);
  }
  if((method==="POST"&&id===null)||(method==="PUT"&&id!==null)){
   let values; try{values=normalize(await request.json());}catch{}
   if(!values)return error(400,"Supply a name, EUR price with up to two decimals, and a nonnegative integer stock",path);
   const fields="name,category,price_cents,stock,description";
   const row=id===null?await db.prepare("INSERT INTO products ("+fields+") VALUES (?,?,?,?,?) RETURNING *").bind(...values).first():await db.prepare("UPDATE products SET name=?,category=?,price_cents=?,stock=?,description=? WHERE id=? RETURNING *").bind(...values,id).first();
   if(!row)return error(404,"Product does not exist",path);
   return Response.json(product(row),{status:id===null?201:200,headers:id===null?{...headers,Location:"/api/products/"+row.id}:headers});
  }
  return error(405,"Method not allowed for this resource",path);
 }catch(e){console.error(e);return error(500,"The request could not be completed",path);}
}};
