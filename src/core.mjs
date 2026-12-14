function assertInt(x, lo, hi, name) {
  if (!Number.isSafeInteger(x) || x < lo || x > hi) throw new RangeError(name);
}

function seeded(seed) {
  assertInt(seed, 0, 0xffffffff, "seed");
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = Math.imul(s ^ (s >>> 15), s | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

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

function pick(rng, n) { return Math.floor(rng() * n); }

function randomPair(width, rng) {
  const a = pick(rng,width), b = pick(rng,width-1);
  const c = b >= a ? b+1 : b;
  return a < c ? [a,c] : [c,a];
}

function randomNetwork(width, maxLength, rng) {
  return Array.from({length:pick(rng,maxLength+1)}, () => randomPair(width,rng));
}

function mutate(width, network, maxLength, rng) {
  const result = network.map(p => p.slice());
  const actions = [];
  if (result.length < maxLength) actions.push("insert");
  if (result.length > 0) actions.push("delete","replace");
  const op = actions[pick(rng,actions.length)];
  if (op === "insert") result.splice(pick(rng,result.length+1),0,randomPair(width,rng));
  else if (op === "delete") result.splice(pick(rng,result.length),1);
  else if (op === "replace") result[pick(rng,result.length)] = randomPair(width,rng);
  return result;
}

function crossover(a,b,maxLength,rng) {
  return a.slice(0,pick(rng,a.length+1)).concat(b.slice(pick(rng,b.length+1))).slice(0,maxLength).map(p=>p.slice());
}

function rank(a,b) {
  return a.score.failures-b.score.failures || a.score.comparators-b.score.comparators || a.id-b.id;
}

function search({width=4, seed=1, budget=512, population=16, maxLength=12, strategy="evolution"} = {}) {
  assertInt(width,2,10,"width");
  assertInt(seed,0,0xffffffff,"seed");
  assertInt(budget,1,10000,"budget");
  assertInt(population,1,budget,"population");
  assertInt(maxLength,1,256,"maxLength");
  if (!["evolution","random"].includes(strategy)) throw new RangeError("strategy");
  const rng = seeded(seed), history=[], pool=[];
  const tournament = () => {
    const a=pool[pick(rng,pool.length)], b=pool[pick(rng,pool.length)];
    return rank(a,b) <= 0 ? a : b;
  };
  for (let id=0; id<budget; id++) {
    let network, parents=[], operation="random";
    if (id<population || strategy==="random") network=randomNetwork(width,maxLength,rng);
    else {
      const a=tournament();
      parents=[a.id]; network=a.network;
      if (rng()<0.35) {
        const b=tournament(); parents.push(b.id);
        network=crossover(network,b.network,maxLength,rng);
        operation="crossover+mutation";
      } else operation="mutation";
      network=mutate(width,network,maxLength,rng);
    }
    const candidate={id,parents,operation,network,score:evaluate(width,network)};
    history.push(candidate);
    pool.push(candidate);
    pool.sort(rank);
    if(pool.length>population) pool.pop();
  }
  return {schema:1,config:{width,seed,budget,population,maxLength,strategy},best:pool[0],history};
}

export { seeded, validateNetwork, execute, evaluate, referenceNetwork, rank, search };
