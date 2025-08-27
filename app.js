const framesEl = document.getElementById("frames");
const lengthEl = document.getElementById("length");
const biasEl = document.getElementById("bias");

const fifoFaultsEl = document.getElementById("fifoFaults");
const lruFaultsEl = document.getElementById("lruFaults");
const optFaultsEl = document.getElementById("optFaults");
const traceEl = document.getElementById("trace");
const verdictEl = document.getElementById("verdict");

const canvas = document.getElementById("chart");
const ctx = canvas.getContext("2d");

let trace = [];

function generateTrace() {
  const n = Number(lengthEl.value);
  const bias = Number(biasEl.value) / 100;
  const keyspace = 20;
  const hot = 6;

  trace = [];
  for (let i = 0; i < n; i += 1) {
    if (Math.random() < bias) trace.push(1 + Math.floor(Math.random() * hot));
    else trace.push(1 + Math.floor(Math.random() * keyspace));
  }

  traceEl.textContent = `Trace (${trace.length}): ${trace.slice(0, 80).join(" ")}${trace.length > 80 ? " ..." : ""}`;
}

function runFIFO(ref, cap) {
  const frames = [];
  const queue = [];
  let faults = 0;
  const series = [];

  ref.forEach((p) => {
    if (!frames.includes(p)) {
      faults += 1;
      if (frames.length < cap) {
        frames.push(p);
        queue.push(p);
      } else {
        const victim = queue.shift();
        frames[frames.indexOf(victim)] = p;
        queue.push(p);
      }
    }
    series.push(faults);
  });

  return { faults, series };
}

function runLRU(ref, cap) {
  const frames = [];
  const lastUsed = new Map();
  let faults = 0;
  const series = [];

  ref.forEach((p, t) => {
    if (!frames.includes(p)) {
      faults += 1;
      if (frames.length < cap) frames.push(p);
      else {
        let victim = frames[0];
        let oldest = Infinity;
        frames.forEach((x) => {
          const lu = lastUsed.get(x) ?? -Infinity;
          if (lu < oldest) {
            oldest = lu;
            victim = x;
          }
        });
        frames[frames.indexOf(victim)] = p;
      }
    }
    lastUsed.set(p, t);
    series.push(faults);
  });

  return { faults, series };
}

function runOPT(ref, cap) {
  const frames = [];
  let faults = 0;
  const series = [];

  ref.forEach((p, i) => {
    if (!frames.includes(p)) {
      faults += 1;
      if (frames.length < cap) frames.push(p);
      else {
        let victim = frames[0];
        let farthest = -1;
        frames.forEach((x) => {
          const next = ref.slice(i + 1).indexOf(x);
          const dist = next === -1 ? Infinity : next;
          if (dist > farthest) {
            farthest = dist;
            victim = x;
          }
        });
        frames[frames.indexOf(victim)] = p;
      }
    }
    series.push(faults);
  });

  return { faults, series };
}

function draw(lines) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#17140f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pad = 26;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;

  ctx.strokeStyle = "#5a503a";
  ctx.strokeRect(pad, pad, w, h);

  const maxY = Math.max(...lines.flatMap((x) => x.series), 1);

  lines.forEach((line) => {
    ctx.beginPath();
    ctx.strokeStyle = line.color;
    ctx.lineWidth = 2;
    line.series.forEach((v, i) => {
      const x = pad + (w * i) / Math.max(line.series.length - 1, 1);
      const y = pad + h * (1 - v / maxY);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
}

function run() {
  if (!trace.length) generateTrace();
  const cap = Number(framesEl.value);

  const fifo = runFIFO(trace, cap);
  const lru = runLRU(trace, cap);
  const opt = runOPT(trace, cap);

  fifoFaultsEl.textContent = String(fifo.faults);
  lruFaultsEl.textContent = String(lru.faults);
  optFaultsEl.textContent = String(opt.faults);

  draw([
    { name: "FIFO", color: "#8fd3ff", series: fifo.series },
    { name: "LRU", color: "#ffd28d", series: lru.series },
    { name: "OPT", color: "#a7f59e", series: opt.series }
  ]);

  const best = [
    { name: "FIFO", v: fifo.faults },
    { name: "LRU", v: lru.faults },
    { name: "OPT", v: opt.faults }
  ].sort((a, b) => a.v - b.v)[0];

  verdictEl.textContent = `Best on this trace: ${best.name} (${best.v} faults). OPT is theoretical lower bound; LRU approximates it when locality is strong.`;
}

document.getElementById("generate").addEventListener("click", generateTrace);
document.getElementById("run").addEventListener("click", run);

generateTrace();
run();
