import {join} from "node:path";
import {normalizePlan} from "./campaign-model.mjs";
import {digest,readRecord,readCompleted} from "./campaign-store.mjs";
import {buildCatalog} from "./catalog.mjs";
function loadCatalog(dir){
  const manifest=readRecord(join(dir,"manifest.json")),p=manifest.plan;
  const plan=normalizePlan({schema:p.schema,name:p.name,limits:p.limits,jobs:p.jobs.map(({id,domain,config})=>({id,domain,config}))});
  if(manifest.schema!==1||JSON.stringify(p)!==JSON.stringify(plan)||manifest.id!==digest(JSON.stringify(plan)))throw Error("manifest identity");
  return {...buildCatalog(plan,readCompleted(dir,manifest)),campaignId:manifest.id};
}
export {loadCatalog};
