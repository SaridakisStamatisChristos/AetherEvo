import {assertInt,seeded,pick,sequenceOperators,evolve} from "./evolution.mjs";

function validateNetwork(width, network) {
  assertInt(width, 2, 10, "width");
  if (!Array.isArray(network) || network.length > 256) throw new RangeError("network length");
  for (const pair of network) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new TypeError("comparator");
    assertInt(pair[0], 0, width - 2, "left wire");
    assertInt(pair[1], pair[0] + 1, width - 1, "right wire");
  }
}

function execute(width, network, input) {
  validateNetwork(width, network);
  if (!Array.isArray(input) || input.length !== width || !Array.from(input).every(Number.isFinite)) throw new TypeError("finite numeric input required");
  const out = input.slice();
  for (const [i,j] of network) if (out[i] > out[j]) [out[i],out[j]] = [out[j],out[i]];
  return out;
}

function evaluate(width, network) {
  validateNetwork(width, network);
  let failures = 0, firstCounterexample = null;
  const cases = 1 << width;
  for (let mask = 0; mask < cases; mask++) {
    const input = Array.from({length: width}, (_,i) => (mask >>> i) & 1);
    const out = input.slice();
    for (const [i,j] of network) if (out[i] > out[j]) [out[i],out[j]] = [out[j],out[i]];
    if (out.some((v,i) => i > 0 && out[i-1] > v)) {
      failures++;
      if (firstCounterexample === null) firstCounterexample = input;
    }
  }
  return {failures, cases, comparators:network.length, firstCounterexample};
}

function referenceNetwork(width) {
  assertInt(width, 2, 10, "width");
  const result = [];
  for (let end = width - 1; end > 0; end--) for (let i=0; i<end; i++) result.push([i,i+1]);
  return result;
}

function randomPair(width, rng) {
  const a = pick(rng,width), b = pick(rng,width-1);
  const c = b >= a ? b+1 : b;
  return a < c ? [a,c] : [c,a];
}

function rank(a,b) {
  return a.score.failures-b.score.failures || a.score.comparators-b.score.comparators || a.id-b.id;
}
function search({width=4, seed=1, budget=512, population=16, maxLength=12, strategy="evolution"} = {}) {
  assertInt(width,2,10,"width");
  const domain={id:"sorting-v1",...sequenceOperators(rng=>randomPair(width,rng),maxLength),evaluate:network=>evaluate(width,network),cost:score=>score.comparators};
  const run=evolve(domain,{seed,budget,population,strategy});
  const convert=({id,parents,operation,genome,score})=>({id,parents,operation,network:genome,score});
  return {schema:1,config:{width,seed,budget,population,maxLength,strategy},best:convert(run.best),history:run.history.map(convert)};
}
export { seeded, validateNetwork, execute, evaluate, referenceNetwork, rank, search };
