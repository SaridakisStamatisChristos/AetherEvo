// Optional qualification-only tool: Playwright, never a runtime dependency.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {chromium} from "playwright";
import {startLab} from "../src/index.mjs";
const dir=mkdtempSync(join(tmpdir(),"aetherevo-browser-"));
let lab,browser;
try{
 lab=await startLab({root:join(dir,"lab")});
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({acceptDownloads:true});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(lab.origin);
 await page.locator("#plan").fill(JSON.stringify({schema:1,name:"browser-test",limits:{workUnits:1024,caseSlots:100000},jobs:[{id:"sort",domain:"sorting",config:{width:4,budget:512,seed:1}},{id:"graph",domain:"graph",config:{budget:128}}]}));
 await page.locator("#create").click();
 await page.locator("#start").click();
 await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("complete · 2/2"),null,{timeout:30000});
 const downloaded=page.waitForEvent("download");
 await page.locator("#view").click();
 const artifact=await downloaded,path=join(dir,"workstation.html");await artifact.saveAs(path);
 await page.goto(pathToFileURL(path).href);
 await page.locator("#filter").fill("graph");
 await page.locator("#entries button").first().click();
 await page.locator("#candidate").fill("0");await page.locator("#candidate").press("Tab");
 assert.match(await page.locator("#node").innerText(),/"id": 0/);
 await page.locator("#next").click();assert.match(await page.locator("#node").innerText(),/"id": 1/);
 const moduleDownload=page.waitForEvent("download");await page.locator("#module").click();
 const moduleFile=join(dir,"algorithm.mjs");await (await moduleDownload).saveAs(moduleFile);
 const mod=await import(pathToFileURL(moduleFile).href);assert.equal(mod.execute(4,[2,4,8,0],1),15);
 const reportDownload=page.waitForEvent("download");await page.locator("#report").click();
 const report=join(dir,"report.md");await (await reportDownload).saveAs(report);assert.match(readFileSync(report,"utf8"),/Qualified distinct algorithms: 2/);
 assert.deepEqual(errors,[]);
 console.log("Browser qualification passed: create, execute, poll, offline download, filter, lineage, module execution, report download.");
}finally{if(browser)await browser.close();if(lab)await lab.close();rmSync(dir,{recursive:true,force:true});}
