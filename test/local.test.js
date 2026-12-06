import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createLocal} from "../scripts/local.js";
test("HTTP CRUD with real SQLite and separate unavailable partner",async()=>{
 const app=createLocal();app.listen(0,"127.0.0.1");await once(app,"listening");
 try{
 const base="http://127.0.0.1:"+app.address().port;
 const call=(path,method="GET",body)=>fetch(base+path,{method,headers:{"Content-Type":"application/json"},body:body&&JSON.stringify(body)});
 assert.equal((await call("/")).status,200);
 assert.equal((await (await call("/api/products")).json()).length,3);
 assert.equal((await (await call("/api/partner")).json()).state,"unavailable");
 const data={name:"Test product",price:10.15,stock:2};
 const response=await call("/api/products","POST",data);
 assert.equal(response.status,201);const path=response.headers.get("location");
 assert.equal((await (await call(path)).json()).price,10.15);
 assert.equal((await (await call(path,"PUT",{...data,stock:4})).json()).stock,4);
 assert.equal((await call(path,"DELETE")).status,204);
 assert.equal((await call(path)).status,404);
 assert.equal((await call("/api/products","POST",{...data,price:"10.15"})).status,400);
 }finally{await new Promise(r=>app.close(r));}
});
