import {createServer} from "node:http";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import worker from "../src/worker.js";

export function createLocal({database=":memory:",partnerUrl=""}={}){
 const sqlite=new DatabaseSync(database);
 if(!sqlite.prepare("SELECT name FROM sqlite_master WHERE name='products'").get()) sqlite.exec(readFileSync(new URL("../migrations/0001_init.sql",import.meta.url),"utf8"));
 const DB={prepare(sql){
  const stmt=sqlite.prepare(sql);
  function binding(args){return {bind:(...next)=>binding(next),all:async()=>({results:stmt.all(...args)}),first:async()=>stmt.get(...args)??null,run:async()=>({meta:stmt.run(...args)})};}
  return binding([]);
 }};
 const assets={"/":["index.html","text/html"],"/app.js":["app.js","text/javascript"],"/style.css":["style.css","text/css"]};
 const ASSETS={fetch(request){const path=new URL(request.url).pathname; const hit=Object.hasOwn(assets,path)?assets[path]:null;return hit?new Response(readFileSync(new URL("../public/"+hit[0],import.meta.url)),{headers:{"Content-Type":hit[1]+"; charset=utf-8"}}):new Response("Not found",{status:404});}};
 const server=createServer(async(req,res)=>{
  try{
   const method=req.method, options={method,headers:req.headers};
   if(method!=="GET"&&method!=="HEAD"){const chunks=[];for await(const chunk of req)chunks.push(chunk);options.body=Buffer.concat(chunks);}
   const response=await worker.fetch(new Request("http://localhost"+req.url,options),{DB,ASSETS,PARTNER_API_BASE_URL:partnerUrl});
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end("Local adapter error");}
 });
 server.on("close",()=>sqlite.close());
 return server;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 mkdirSync(".local",{recursive:true});
 const config=JSON.parse(readFileSync(new URL("../wrangler.jsonc",import.meta.url),"utf8"));
 createLocal({database:".local/catalogue.sqlite",partnerUrl:process.env.PARTNER_API_BASE_URL??config.vars.PARTNER_API_BASE_URL}).listen(8787,"127.0.0.1",()=>console.log("http://localhost:8787"));
}
