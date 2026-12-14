function validatePolicy(policy){
  if(!policy||!Array.isArray(policy.thresholds)||policy.thresholds.length!==2||!Array.from(policy.thresholds).every(x=>Number.isSafeInteger(x)&&x>=-4&&x<=4)||policy.thresholds[0]>=policy.thresholds[1]||!Array.isArray(policy.actions)||policy.actions.length!==3||!Array.from(policy.actions).every(x=>Number.isSafeInteger(x)&&x>=-1&&x<=1))throw new TypeError("feedback policy");
  return 2+policy.actions.reduce((s,x,i)=>s+(i>0&&x!==policy.actions[i-1]?1:0),0);
}

function feedbackAction(policy,state,target){
  const e=target-state,[lo,hi]=policy.thresholds;
  return policy.actions[e<lo?0:e<hi?1:2];
}

function feedbackTrace(policy,n,state,target){
  validatePolicy(policy);
  for(const [x,lo,hi] of [[n,2,16],[state,0,n-1],[target,0,n-1]])if(!Number.isSafeInteger(x)||x<lo||x>hi)throw new RangeError("feedback input");
  const states=[state],actions=[];
  for(let i=0;i<n;i++){
    const u=feedbackAction(policy,state,target);
    actions.push(u);state=Math.max(0,Math.min(n-1,state+u));states.push(state);
  }
  return {states,actions};
}

function feedbackEvaluate(policy,n){
  const cost=validatePolicy(policy);
  if(!Number.isSafeInteger(n)||n<2||n>16)throw new RangeError("state count");
  let failures=0,steps=0,firstCounterexample=null;
  for(let state=0;state<n;state++)for(let target=0;target<n;target++){
    const trace=feedbackTrace(policy,n,state,target);
    const reach=trace.states.indexOf(target);
    // Exact shortest-time regulation and stable equilibrium through the whole horizon.
    const pass=reach===Math.abs(target-state)&&trace.states.slice(Math.max(0,reach)).every(x=>x===target);
    if(!pass){failures++;if(!firstCounterexample)firstCounterexample={state,target,trace};}
    steps+=reach<0?n+1:reach;
  }
  return {failures,cases:n*n,cost,steps,firstCounterexample};
}

function feedbackBank(){
  const bank=[];
  for(let lo=-4;lo<=4;lo++)for(let hi=lo+1;hi<=4;hi++)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
    const p={thresholds:[lo,hi],actions:[a,b,c]};
    bank.push({policy:p,cost:validatePolicy(p)});
  }
  return bank.sort((a,b)=>a.cost-b.cost||a.policy.thresholds[0]-b.policy.thresholds[0]||a.policy.thresholds[1]-b.policy.thresholds[1]||a.policy.actions[0]-b.policy.actions[0]||a.policy.actions[1]-b.policy.actions[1]||a.policy.actions[2]-b.policy.actions[2]);
}

function synthesizeFeedback({n=4,budget=1024}={}){
  if(!Number.isSafeInteger(n)||n<2||n>8||!Number.isSafeInteger(budget)||budget<1||budget>4096)throw new RangeError("feedback search bounds");
  const bank=feedbackBank(),history=[];let best=null;
  for(const {policy} of bank.slice(0,budget)){
    const c={id:history.length,policy,score:feedbackEvaluate(policy,n),parents:[],operation:"enumeration"};
    history.push(c);
    if(!best||c.score.failures<best.score.failures||c.score.failures===best.score.failures&&c.score.cost<best.score.cost)best=c;
    if(c.score.failures===0)break;
  }
  return {schema:1,domain:"feedback-v1",config:{n,budget},best,stats:{evaluations:history.length,bankSize:bank.length,firstSolvedAt:best.score.failures===0?best.id+1:null},history};
}

function verifyFeedback(policy){
  validatePolicy(policy);
  let cases=0,failures=0,firstCounterexample=null;
  for(let n=2;n<=16;n++)for(let state=0;state<n;state++)for(let target=0;target<n;target++){
    // Independent one-step reference, without simulating the production trace.
    const expected=target===state?0:target>state?1:-1,actual=feedbackAction(policy,state,target);
    cases++;
    if(expected!==actual){failures++;if(!firstCounterexample)firstCounterexample={n,state,target,expected,actual};}
  }
  return {kind:"exhaustive-bounded-feedback",cases,failures,firstCounterexample,maxStates:16};
}

export {validatePolicy,feedbackAction,feedbackTrace,feedbackEvaluate,feedbackBank,synthesizeFeedback,verifyFeedback};
