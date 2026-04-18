const form = document.getElementById("emotionForm");
const recordList = document.getElementById("recordList");

const patternText = document.getElementById("patternText");
const fluctuationText = document.getElementById("fluctuationText");
const activityText = document.getElementById("activityText");
const surfaceText = document.getElementById("surfaceText");
const summaryText = document.getElementById("summaryText");

const canvas = document.getElementById("emotionCanvas");
const ctx = canvas.getContext("2d");

function getRecords() {
  const records = localStorage.getItem("emotionRecords");
  return records ? JSON.parse(records) : [];
}

function saveRecords(records) {
  localStorage.setItem("emotionRecords", JSON.stringify(records));
}
ß
function deleteRecord(index) {
  const records = getRecords();
  records.splice(index, 1);
  saveRecords(records);
  renderAll();
}

function renderRecords() {
  const records = getRecords();

  if (records.length === 0) {
    recordList.innerHTML = '<p class="empty-message">まだ記録がありません。</p>';
    return;
  }

  const reversed = [...records].reverse();

  recordList.innerHTML = reversed.map((record) => {
    const originalIndex = records.findIndex((r) =>
      r.date === record.date &&
      r.energy === record.energy &&
      r.stress === record.stress &&
      r.fun === record.fun &&
      r.memo === record.memo
    );

    return `
      <div class="record-item">
        <h3>${record.date}</h3>
        <p>元気度：${record.energy}</p>
        <p>ストレス：${record.stress}</p>
        <p>楽しさ：${record.fun}</p>
        <p>メモ：${record.memo ? record.memo : "なし"}</p>
        <button class="delete-btn" onclick="deleteRecord(${originalIndex})">この記録を削除</button>
      </div>
    `;
  }).join("");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function mapValue(value, inMin, inMax, outMin, outMax) {
  return outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);
}

let coreParams = {
  energy: 3,
  stress: 3,
  fun: 3,
  brightness: 0.8,
  roughness: 0.15,
  pulseSpeed: 0.02,
  blobSize: 120,
  hueA: 220,
  hueB: 310,
  hueC: 160
};

let time = 0;

function updateCoreFromLatestRecord() {
  const records = getRecords();

  if (records.length === 0) {
    patternText.textContent = "未解析";
    fluctuationText.textContent = "未解析";
    activityText.textContent = "未解析";
    surfaceText.textContent = "未解析";
    summaryText.textContent = "感情を記録すると解析が表示されます。";

    coreParams = {
      energy: 3,
      stress: 3,
      fun: 3,
      brightness: 0.8,
      roughness: 0.12,
      pulseSpeed: 0.02,
      blobSize: 110,
      hueA: 220,
      hueB: 300,
      hueC: 170
    };
    return;
  }

  const latest = records[records.length - 1];
  const energy = Number(latest.energy);
  const stress = Number(latest.stress);
  const fun = Number(latest.fun);

  coreParams.energy = energy;
  coreParams.stress = stress;
  coreParams.fun = fun;

  coreParams.brightness = mapValue(energy, 1, 5, 0.45, 1.15);
  coreParams.roughness = mapValue(stress, 1, 5, 0.05, 0.34);
  coreParams.pulseSpeed = mapValue(fun, 1, 5, 0.01, 0.05);
  coreParams.blobSize = mapValue(energy, 1, 5, 88, 140);

  coreParams.hueA = mapValue(energy, 1, 5, 280, 190);
  coreParams.hueB = mapValue(stress, 1, 5, 200, 345);
  coreParams.hueC = mapValue(fun, 1, 5, 90, 40);

  let pattern = "";
  let fluctuation = "";
  let activity = "";
  let surface = "";
  let summary = "";

  if (energy >= 4 && stress <= 2) {
    pattern = "安定した高活性";
    summary = "全体として前向きで、内部状態は比較的クリアです。";
  } else if (stress >= 4 && energy <= 2) {
    pattern = "高負荷状態";
    summary = "負荷が高く、内面に強いざわつきが見られます。";
  } else if (fun >= 4 && energy >= 3) {
    pattern = "拡張的な活性";
    summary = "楽しさが全体を押し上げ、感情コアがよく弾んでいます。";
  } else {
    pattern = "混合状態";
    summary = "複数の感情が同時に存在し、揺らぎを伴って混ざっています。";
  }

  if (stress >= 4) {
    fluctuation = "大きい";
    surface = "鋭い凹凸とノイズ";
  } else if (stress >= 3) {
    fluctuation = "やや大きい";
    surface = "細かいざらつき";
  } else {
    fluctuation = "穏やか";
    surface = "比較的なめらか";
  }

  if (energy >= 4) {
    activity = "高い";
  } else if (energy <= 2) {
    activity = "低い";
  } else {
    activity = "中程度";
  }

  patternText.textContent = pattern;
  fluctuationText.textContent = fluctuation;
  activityText.textContent = activity;
  surfaceText.textContent = surface;
  summaryText.textContent = summary;
}

function drawBackgroundGlow(cx, cy, radius) {
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.8);
  glow.addColorStop(0, `hsla(${coreParams.hueA}, 90%, 70%, 0.30)`);
  glow.addColorStop(0.4, `hsla(${coreParams.hueB}, 90%, 60%, 0.14)`);
  glow.addColorStop(1, `hsla(${coreParams.hueC}, 90%, 60%, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlob(cx, cy, baseRadius, t) {
  const points = 120;
  const roughness = coreParams.roughness;
  const pulse = Math.sin(t * (0.8 + coreParams.pulseSpeed * 30)) * 10;
  const radius = baseRadius + pulse;

  ctx.beginPath();

  for (let i = 0; i <= points; i++) {
    const angle = (Math.PI * 2 * i) / points;

    const noise1 = Math.sin(angle * 3 + t * 1.4) * roughness * 30;
    const noise2 = Math.cos(angle * 5 - t * 0.9) * roughness * 18;
    const noise3 = Math.sin(angle * 9 + t * 2.2) * roughness * 10;

    const dynamicRadius = radius + noise1 + noise2 + noise3;

    const x = cx + Math.cos(angle) * dynamicRadius;
    const y = cy + Math.sin(angle) * dynamicRadius;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.closePath();

  const gradient = ctx.createRadialGradient(
    cx - radius * 0.28,
    cy - radius * 0.35,
    radius * 0.12,
    cx,
    cy,
    radius * 1.05
  );

  const lightnessBase = clamp(45 + coreParams.brightness * 18, 35, 75);
  const centerLight = clamp(lightnessBase + 18, 45, 88);
  const midLight = clamp(lightnessBase, 35, 72);
  const edgeLight = clamp(lightnessBase - 20, 18, 60);

  gradient.addColorStop(0, `hsla(${coreParams.hueA}, 95%, ${centerLight}%, 0.98)`);
  gradient.addColorStop(0.45, `hsla(${coreParams.hueB}, 85%, ${midLight}%, 0.95)`);
  gradient.addColorStop(1, `hsla(${coreParams.hueC}, 90%, ${edgeLight}%, 0.98)`);

  ctx.fillStyle = gradient;
  ctx.shadowColor = `hsla(${coreParams.hueB}, 90%, 60%, 0.35)`;
  ctx.shadowBlur = 28;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawInnerLayers(cx, cy, baseRadius, t) {
  for (let i = 0; i < 4; i++) {
    const scale = 0.72 - i * 0.12;
    const alpha = 0.12 - i * 0.02;
    const offsetX = Math.cos(t * (0.7 + i * 0.2)) * (6 + i * 3);
    const offsetY = Math.sin(t * (0.5 + i * 0.25)) * (5 + i * 2);
    const r = baseRadius * scale + Math.sin(t * 1.2 + i) * 4;

    const g = ctx.createRadialGradient(
      cx + offsetX - r * 0.2,
      cy + offsetY - r * 0.25,
      r * 0.1,
      cx + offsetX,
      cy + offsetY,
      r
    );

    g.addColorStop(0, `hsla(${coreParams.hueC}, 100%, 80%, ${alpha + 0.05})`);
    g.addColorStop(0.6, `hsla(${coreParams.hueA}, 90%, 60%, ${alpha})`);
    g.addColorStop(1, `hsla(${coreParams.hueB}, 90%, 40%, 0)`);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + offsetX, cy + offsetY, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSurfaceLines(cx, cy, baseRadius, t) {
  const lineCount = 6 + Math.floor(coreParams.stress);

  for (let i = 0; i < lineCount; i++) {
    const angle = (Math.PI * 2 * i) / lineCount + t * 0.1;
    const len = baseRadius * (0.5 + i * 0.03);

    ctx.beginPath();
    ctx.strokeStyle = `hsla(${coreParams.hueA + i * 10}, 90%, 80%, 0.10)`;
    ctx.lineWidth = 1.2;

    for (let j = 0; j <= 24; j++) {
      const p = j / 24;
      const localAngle = angle + Math.sin(t + p * 8 + i) * coreParams.roughness * 0.7;
      const localRadius = len * p + Math.sin(t * 1.4 + p * 10 + i) * 4 * coreParams.fun;
      const x = cx + Math.cos(localAngle) * localRadius;
      const y = cy + Math.sin(localAngle) * localRadius;

      if (j === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.stroke();
  }
}

function drawNoiseParticles(cx, cy, baseRadius, t) {
  const count = 18 + coreParams.stress * 4;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + t * 0.2;
    const distance = baseRadius * (0.65 + (i % 5) * 0.08) + Math.sin(t + i) * 8;
    const x = cx + Math.cos(angle) * distance;
    const y = cy + Math.sin(angle) * distance;
    const size = 1 + (i % 3);

    ctx.beginPath();
    ctx.fillStyle = `hsla(${coreParams.hueB + i * 4}, 95%, 75%, 0.16)`;
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCore() {
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const baseRadius = coreParams.blobSize;

  ctx.clearRect(0, 0, w, h);

  drawBackgroundGlow(cx, cy, baseRadius);
  drawNoiseParticles(cx, cy, baseRadius, time);
  drawBlob(cx, cy, baseRadius, time);
  drawInnerLayers(cx, cy, baseRadius, time);
  drawSurfaceLines(cx, cy, baseRadius, time);

  time += 0.02 + coreParams.pulseSpeed * 0.4;
  requestAnimationFrame(drawCore);
}

form.addEventListener("submit", function (e) {
  e.preventDefault();

  const date = document.getElementById("date").value;
  const energy = Number(document.getElementById("energy").value);
  const stress = Number(document.getElementById("stress").value);
  const fun = Number(document.getElementById("fun").value);
  const memo = document.getElementById("memo").value;

  if (!date || !energy || !stress || !fun) {
    alert("すべての必須項目を入力してください。");
    return;
  }

  if (
    energy < 1 || energy > 5 ||
    stress < 1 || stress > 5 ||
    fun < 1 || fun > 5
  ) {
    alert("感情の数値は1〜5で入力してください。");
    return;
  }

  const records = getRecords();
  records.push({ date, energy, stress, fun, memo });
  saveRecords(records);

  form.reset();
  renderAll();
});

function renderAll() {
  renderRecords();
  updateCoreFromLatestRecord();
}

renderAll();
drawCore();