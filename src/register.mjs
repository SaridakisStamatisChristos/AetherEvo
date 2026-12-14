import {assertInt,pick,sequenceOperators,evolve} from "./evolution.mjs";
const OPS=Object.freeze(["add","sub","and","or","xor","not","shl1","shr1"]);

function validateProgram(bits,program){
  assertInt(bits,2,6,"bits");
  if(!Array.isArray(program)||program.length>256)throw new RangeError("program length");
  for(const g of program){
    if(!Array.isArray(g)||g.length!==4||!OPS.includes(g[0]))throw new TypeError("instruction");
    assertInt(g[1],0,3,"destination");assertInt(g[2],0,3,"source");assertInt(g[3],0,3,"source");
  }
}

function interpret(bits,program,a,b){
  const mask=(1<<bits)-1,r=[a,b,0,0];
  for(const [op,d,s,t] of program){
    const x=r[s],y=r[t];let v;
    switch(op){
      case "add":v=x+y;break;
      case "sub":v=x-y;break;
      case "and":v=x&y;break;
      case "or":v=x|y;break;
      case "xor":v=x^y;break;
      case "not":v=~x;break;
      case "shl1":v=x<<1;break;
      case "shr1":v=x>>>1;break;
      default:throw new TypeError("opcode");
    }
    r[d]=v&mask;
  }
  return r[2];
}

function executeProgram(bits,program,a,b){
  validateProgram(bits,program);assertInt(a,0,(1<<bits)-1,"a");assertInt(b,0,(1<<bits)-1,"b");
  return interpret(bits,program,a,b);
}

function oracle(task,bits,a,b){
  const mask=(1<<bits)-1;
  switch(task){
    case "affine":return (3*a+b)&mask;
    case "average":return Math.floor((a+b)/2);
    case "xor":return a^b;
    default:throw new RangeError("task");
  }
}

function evaluateProgram(task,bits,program){
  validateProgram(bits,program);oracle(task,bits,0,0);
  const size=1<<bits;let failures=0,firstCounterexample=null;
  for(let a=0;a<size;a++)for(let b=0;b<size;b++){
    const expected=oracle(task,bits,a,b),actual=interpret(bits,program,a,b);
    if(actual!==expected){failures++;if(firstCounterexample===null)firstCounterexample={a,b,expected,actual};}
  }
  return {failures,cases:size*size,instructions:program.length,firstCounterexample};
}

function referenceProgram(task){
  switch(task){
    case "affine":return [["shl1",2,0,0],["add",2,2,0],["add",2,2,1]];
    case "average":return [["xor",3,0,1],["shr1",3,3,3],["and",2,0,1],["add",2,2,3]];
    case "xor":return [["xor",2,0,1]];
    default:throw new RangeError("task");
  }
}

function registerDomain({task="affine",bits=4,maxLength=8}={}){
  assertInt(bits,2,6,"bits");oracle(task,bits,0,0);
  const ops=sequenceOperators(rng=>[OPS[pick(rng,OPS.length)],pick(rng,4),pick(rng,4),pick(rng,4)],maxLength);
  return {id:"register-v1",...ops,evaluate:program=>evaluateProgram(task,bits,program),cost:s=>s.instructions};
}

function searchPrograms({task="affine",bits=4,maxLength=8,...options}={}){
  const run=evolve(registerDomain({task,bits,maxLength}),options);
  return {...run,config:{...run.config,task,bits,maxLength}};
}

export {OPS,validateProgram,executeProgram,oracle,evaluateProgram,referenceProgram,registerDomain,searchPrograms};
