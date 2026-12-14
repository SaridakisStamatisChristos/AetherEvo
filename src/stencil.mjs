function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;}

function stencilContract(task){
  if(task==="quadrature")return {degrees:[0,1,2,3],targets:[6,0,2,0]};
  if(task==="derivative")return {degrees:[0,1,2],targets:[0,6,0]};
  throw new RangeError("stencil task");
}

function stencilCheck(task,c,degree){
  stencilValidate(c);
  const {degrees,targets}=stencilContract(task),i=degrees.indexOf(degree);
  if(i<0)throw new RangeError("degree");
  const actual=6*c.weights.reduce((s,w,j)=>s+w*([-1,0,1][j]**degree),0),expected=c.denominator*targets[i];
  return {degree,actual,expected,pass:actual===expected};
}

function stencilValidate(c){
  if(!c||!Array.isArray(c.weights)||c.weights.length!==3||!Array.from(c.weights).every(w=>Number.isSafeInteger(w)&&w>=-4&&w<=4)||!Number.isSafeInteger(c.denominator)||c.denominator<1||c.denominator>6)throw new RangeError("stencil");
  return c.weights.reduce((s,w)=>s+Math.abs(w),c.denominator);
}

function stencilCandidates(){
  const bank=[];
  for(let d=1;d<=6;d++)for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++)for(let c=-4;c<=4;c++){
    if(gcd(gcd(gcd(d,a),b),c)!==1)continue;
    const candidate={weights:[a,b,c],denominator:d};bank.push({...candidate,cost:stencilValidate(candidate)});
  }
  return bank.sort((a,b)=>a.cost-b.cost||a.denominator-b.denominator||a.weights[0]-b.weights[0]||a.weights[1]-b.weights[1]||a.weights[2]-b.weights[2]);
}

function synthesizeStencil({task="quadrature",budget=4096,method="cegis"}={}){
  const {degrees}=stencilContract(task);
  if(!Number.isSafeInteger(budget)||budget<1||budget>10000)throw new RangeError("budget");
  if(!["cegis","fixed","full"].includes(method))throw new RangeError("method");
  const bank=stencilCandidates(),active=[0],history=[];
  let checks=0,best=null,firstSolvedAt=null;
  for(const candidate of bank.slice(0,budget)){
    const order=method==="cegis"?[...active,...degrees.filter(d=>!active.includes(d))]:degrees;
    const tests=[];let witness=null;
    for(const degree of order){
      const check=stencilCheck(task,candidate,degree);checks++;tests.push(check);
      if(!check.pass){witness??=check;if(method!=="full")break;}
    }
    const solved=witness===null;
    const entry={id:history.length,...candidate,tests,witness,solved};
    history.push(entry);
    if(method==="cegis"&&witness&&!active.includes(witness.degree))active.push(witness.degree);
    if(solved){best={...candidate,failures:0};firstSolvedAt=history.length;break;}
  }
  let finalChecks=0;
  if(!best){
    // A deterministic fallback, fully scored separately; no partial candidate ranking is asserted.
    const {weights,denominator,cost}=history[0];
    const c={weights,denominator,cost};
    const failures=degrees.filter(d=>{finalChecks++;return !stencilCheck(task,c,d).pass;}).length;
    best={...c,failures};
  }
  return {schema:1,domain:"rational-stencil-v1",config:{task,budget,method},best,stats:{evaluations:history.length,checks,finalChecks,bankSize:bank.length,firstSolvedAt,active,exhausted:history.length===bank.length&&firstSolvedAt===null},history};
}

function applyStencil(candidate,samples){
  stencilValidate(candidate);
  if(!Array.isArray(samples)||samples.length!==3||!Array.from(samples).every(Number.isFinite))throw new TypeError("samples");
  return candidate.weights.reduce((s,w,i)=>s+w*samples[i],0)/candidate.denominator;
}

function verifyPolynomials(task,candidate){
  stencilValidate(candidate);
  const {degrees,targets}=stencilContract(task),n=degrees.length,base=5;
  let cases=0,failures=0;
  for(let code=0;code<base**n;code++){
    let k=code;const coeff=Array.from({length:n},()=>{const v=k%base-2;k=Math.floor(k/base);return v;});
    const samples=[-1,0,1].map(x=>coeff.reduce((s,a,i)=>s+a*x**i,0));
    // Independent integer calculation over polynomial coefficients, not the moment checker.
    const numerator=6*samples.reduce((s,v,i)=>s+v*candidate.weights[i],0);
    const expected=task==="quadrature"?candidate.denominator*(6*coeff[0]+2*coeff[2]):candidate.denominator*6*coeff[1];
    if(numerator!==expected)failures++;
    cases++;
  }
  return {cases,failures};
}

export {stencilContract,stencilCheck,stencilValidate,stencilCandidates,synthesizeStencil,applyStencil,verifyPolynomials};
