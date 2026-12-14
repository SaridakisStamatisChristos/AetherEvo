import {join} from "node:path";
import {createVocabularyController,vocabularyRoute} from "./vocabulary-lab.mjs";
import {renderVocabularyPanel} from "./vocabulary-ui.mjs";
import {createServer} from "node:http";
import {randomBytes,timingSafeEqual} from "node:crypto";
import {createController,labError} from "./lab-controller.mjs";
import {routeRequest} from "./lab-model.mjs";
import {renderControlPanel} from "./lab-ui.mjs";
import {loadCatalog} from "./catalog-io.mjs";
import {renderWorkstation} from "./workstation.mjs";
const MAX_BODY=128*1024;
function send(res,status,body,type="application/json; charset=utf-8"){
  const data=type.startsWith("application/json")?JSON.stringify(body):body;
  res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
  res.end(data);
}
async function bodyJson(req){
  if((req.headers["content-type"]??"").split(";")[0].trim()!=="application/json")throw labError(415,"JSON required");
  if(req.headers["content-length"]&&Number(req.headers["content-length"])>MAX_BODY){req.resume();throw labError(413,"request too large");}
  let bytes=0;const chunks=[];
  for await(const chunk of req){bytes+=chunk.length;if(bytes>MAX_BODY)throw labError(413,"request too large");chunks.push(chunk);}
  try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw labError(400,"invalid JSON");}
}
function validToken(value,token){
  if(typeof value!=="string"||value.length!==token.length)return false;
  const a=Buffer.from(value),b=Buffer.from(token);
  return a.length===b.length&&timingSafeEqual(a,b);
}
async function startLab({root,port=0,controllerOptions}={}){
  if(!Number.isSafeInteger(port)||port<0||port>65535)throw RangeError("port");
  let vocabulary;
  const controller=createController(root,{...controllerOptions,otherActive:()=>Boolean(vocabulary?.active())}),token=randomBytes(32).toString("hex");
  try{vocabulary=createVocabularyController(join(root,"vocabulary"),{otherActive:()=>Boolean(controller.status().activeCampaign)});}catch(e){await controller.close();throw e;}
  let host="",origin="";
  const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
    try{
      // Literal loopback Host only: prevents DNS rebinding through an attacker-controlled hostname.
      if(req.headers.host!==host||req.socket.remoteAddress!=="127.0.0.1")throw labError(403,"loopback host required");
      if(req.headers.origin&&req.headers.origin!==origin)throw labError(403,"foreign origin");
      if(req.headers["sec-fetch-site"]==="cross-site")throw labError(403,"cross-site request");
      const route=routeRequest(req.method,req.url)??vocabularyRoute(req.method,req.url);
      if(!route)throw labError(404,"route not found");
      if(route.action==="home")return send(res,200,renderControlPanel(token),"text/html; charset=utf-8");
      if(route.action==="vocabulary-home")return send(res,200,renderVocabularyPanel(token),"text/html; charset=utf-8");
      if(!validToken(req.headers["x-aetherevo-token"],token))throw labError(403,"session token required");
      switch(route.action){
        case "status":return send(res,200,{...controller.status(),activeCurriculum:vocabulary.active(),curricula:vocabulary.list().length});
        case "vocabulary-list":return send(res,200,{curricula:vocabulary.list(),unreadable:vocabulary.unreadable()});
        case "vocabulary-create":{const r=vocabulary.create(await bodyJson(req));return send(res,r.created?201:200,r);}
        case "vocabulary-detail":return send(res,200,vocabulary.detail(route.id));
        case "vocabulary-start":case "vocabulary-pause":{
          const data=await bodyJson(req);
          if(!data||Array.isArray(data)||typeof data!=="object"||Object.keys(data).length)throw labError(400,"empty object required");
          return send(res,202,route.action==="vocabulary-start"?vocabulary.start(route.id):vocabulary.pause(route.id));
        }
        case "vocabulary-library":return send(res,200,vocabulary.library(route.id));
        case "vocabulary-report":return send(res,200,vocabulary.report(route.id),"text/plain; charset=utf-8");
        case "vocabulary-module":return send(res,200,vocabulary.module(route.id,route.module),"text/plain; charset=utf-8");
        case "vocabulary-candidate":return send(res,200,vocabulary.candidate(route.id,route.index,route.arm,route.candidate));
        case "list":return send(res,200,{campaigns:controller.list()});
        case "create":{const result=controller.create(await bodyJson(req));return send(res,result.created?201:200,result);}
        case "detail":return send(res,200,controller.detail(route.id));
        case "start":return send(res,202,controller.start(route.id,await bodyJson(req)));
        case "pause":{const data=await bodyJson(req);if(!data||Array.isArray(data)||typeof data!=="object"||Object.keys(data).length)throw labError(400,"empty object required");return send(res,202,controller.pause(route.id));}
        case "workstation":{
          const state=controller.detail(route.id);
          if(["running","pausing"].includes(state.phase))throw labError(409,"pause campaign before building workstation");
          return send(res,200,renderWorkstation(loadCatalog(controller.directory(route.id))),"text/html; charset=utf-8");
        }
      }
    }catch(e){if(!res.headersSent&&!res.destroyed)send(res,e.status??500,{error:e.status?e.message:"internal error"});else if(!res.writableEnded)res.end();}
  });
  server.maxConnections=32;
  server.setTimeout(15000,socket=>socket.destroy());
  try{await new Promise((ok,fail)=>{server.once("error",fail);server.listen(port,"127.0.0.1",()=>{server.removeListener("error",fail);ok();});});}
  catch(e){await vocabulary.close();await controller.close();throw e;}
  host="127.0.0.1:"+server.address().port;origin="http://"+host;
  let closed=null;
  function close(){
    if(!closed)closed=(async()=>{await new Promise(resolve=>server.close(resolve));await vocabulary.close();await controller.close();})();
    return closed;
  }
  return {origin,token,close,controller,vocabulary};
}
export {startLab};
