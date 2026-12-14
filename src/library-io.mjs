import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,openSync,fstatSync,closeSync} from "node:fs";
import {validateLibrary} from "./knowledge.mjs";
const maxBytes=16*1024*1024;
const hash=payload=>createHash("sha256").update(payload,"utf8").digest("hex");
function encodeLibrary(library){
  validateLibrary(library);
  const payload=JSON.stringify(library);
  return JSON.stringify({schema:1,sha256:hash(payload),payload})+"\n";
}
function decodeLibrary(text){
  if(typeof text!=="string"||Buffer.byteLength(text)>maxBytes)throw new RangeError("library file size");
  const envelope=JSON.parse(text);
  if(envelope?.schema!==1||typeof envelope.payload!=="string"||envelope.sha256!==hash(envelope.payload))throw new Error("library checksum mismatch");
  const library=JSON.parse(envelope.payload);
  validateLibrary(library);return library;
}
function saveLibrary(path,library){
  const content=encodeLibrary(library);
  if(Buffer.byteLength(content)>maxBytes)throw new RangeError("library file size");
  writeFileSync(path,content,{flag:"wx"});
}
function loadLibrary(path){
  const fd=openSync(path,"r");
  try{
    const stat=fstatSync(fd);
    if(!stat.isFile()||stat.size>maxBytes)throw new RangeError("library file size");
    return decodeLibrary(readFileSync(fd,"utf8"));
  }finally{closeSync(fd);}
}
export {encodeLibrary,decodeLibrary,saveLibrary,loadLibrary};
