/**
 * 残差プロットと移動平均の気象観測所 (main.js)
 * 過去問DB根拠：2026追試験(移動平均と幅・相関係数)・2026進研9月(残差プロット水平線＆3σ外れ値)・2025プレ共テ(残差箱ひげ図)・試作問題
 */

const PASSCODE = '移動平均で波をならし残差ゼロの水平線で外れ値を捕まえるペン';
const sound = new LegoSoundEngine();
let scratchpad = null;
let toraModal = null;
let examModal = null;

const stageDone = { 1: false, 2: false, 3: false, 4: false };

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startObs() {
    sound.playSuccess();
    showScreen('screen-play');
    goStage(1);
}

function restartAll() {
    sound.playClick();
    stageDone[1] = stageDone[2] = stageDone[3] = stageDone[4] = false;
    updateStepper();
    showScreen('screen-title');
}

function goStage(n) {
    sound.playClick();
    document.querySelectorAll('.stage-panel').forEach(p => p.classList.remove('active'));
    const target = document.getElementById(`stage-${n}`);
    if (target) target.classList.add('active');
    document.querySelectorAll('.step-pill').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.st) === n);
    });
    if (n === 1) drawMaCanvas();
    if (n === 2) drawRegCanvas();
    if (n === 3) updateStage3();
    if (n === 4) drawBoxCanvas();
    updateStepper();
}

function updateStepper() {
    document.querySelectorAll('.step-pill').forEach(b => {
        const s = Number(b.dataset.st);
        b.classList.toggle('done', Boolean(stageDone[s]));
    });
}

function toggleAudio() {
    const btn = document.getElementById('btn-audio');
    sound.toggleMute(btn, 'main');
}

// ==================== STAGE 1: 移動平均 Canvas ====================
const MA_DAYS = [
    { d: '6/1', v: 11 }, { d: '6/2', v: 19 }, { d: '6/3', v: 8 },
    { d: '6/4', v: 10 }, { d: '6/5', v: 14 }, { d: '6/6', v: 18 },
    { d: '6/7', v: 12 }, { d: '6/8', v: 22 }, { d: '6/9', v: 15 },
    { d: '6/10', v: 19 }, { d: '6/11', v: 25 }, { d: '6/12', v: 16 },
    { d: '6/13', v: 24 }, { d: '6/14', v: 28 }, { d: '6/15', v: 21 }
];
let maHalfWidth = 0;

function computeMA(data, halfW) {
    if (halfW <= 0) return data.map(item => item.v);
    return data.map((_, i) => {
        if (i - halfW < 0 || i + halfW >= data.length) return null;
        let sum = 0;
        for (let k = i - halfW; k <= i + halfW; k++) sum += data[k].v;
        return sum / (2 * halfW + 1);
    });
}

function setMaWindow(w) {
    sound.playClick();
    maHalfWidth = w;
    document.querySelectorAll('#stage-1 .ma-btn').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.w) === w);
    });
    drawMaCanvas();
}

function drawMaCanvas() {
    const canvas = document.getElementById('canvas-ma');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const padL = 56, padR = 24, padT = 26, padB = 40;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070F1B';
    ctx.fillRect(0, 0, W, H);

    const xOf = (i) => padL + (i / (MA_DAYS.length - 1)) * plotW;
    const yOf = (v) => padT + plotH - (v / 32) * plotH;

    // 端欠損エリアを可視化
    if (maHalfWidth > 0) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.14)';
        const leftEnd = xOf(maHalfWidth);
        const rightStart = xOf(MA_DAYS.length - 1 - maHalfWidth);
        ctx.fillRect(padL, padT, leftEnd - padL, plotH);
        ctx.fillRect(rightStart, padT, (padL + plotW) - rightStart, plotH);

        ctx.fillStyle = '#FDA4AF';
        ctx.font = 'bold 12px "M PLUS Rounded 1c", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`端欠損(${maHalfWidth}日)`, (padL + leftEnd) / 2, padT + 18);
        ctx.fillText(`端欠損(${maHalfWidth}日)`, (rightStart + padL + plotW) / 2, padT + 18);
    }

    // グリッド＆Y軸
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#94A3B8';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    [0, 8, 16, 24, 32].forEach(val => {
        const y = yOf(val);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
        ctx.fillText(String(val), padL - 8, y + 4);
    });

    // X軸ラベル
    ctx.textAlign = 'center';
    MA_DAYS.forEach((item, i) => {
        if (i % 2 === 0 || i === 4) {
            ctx.fillStyle = i === 4 ? '#FDE047' : '#94A3B8';
            ctx.fillText(item.d, xOf(i), H - 14);
        }
    });

    // 生データ（アンバー破線）
    ctx.strokeStyle = maHalfWidth === 0 ? '#F59E0B' : 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = maHalfWidth === 0 ? 3 : 2;
    ctx.setLineDash(maHalfWidth === 0 ? [] : [5, 5]);
    ctx.beginPath();
    MA_DAYS.forEach((item, i) => {
        const x = xOf(i), y = yOf(item.v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // 移動平均線（エメラルド太線）
    const maVals = computeMA(MA_DAYS, maHalfWidth);
    if (maHalfWidth > 0) {
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 4;
        ctx.beginPath();
        let started = false;
        maVals.forEach((v, i) => {
            if (v === null) return;
            const x = xOf(i), y = yOf(v);
            if (!started) { ctx.moveTo(x, y); started = true; }
            else ctx.lineTo(x, y);
        });
        ctx.stroke();

        maVals.forEach((v, i) => {
            if (v === null) return;
            ctx.fillStyle = i === 4 ? '#FACC15' : '#10B981';
            ctx.beginPath();
            ctx.arc(xOf(i), yOf(v), i === 4 ? 6.5 : 4.5, 0, Math.PI * 2);
            ctx.fill();
        });
    } else {
        MA_DAYS.forEach((item, i) => {
            ctx.fillStyle = i === 4 ? '#FACC15' : '#F59E0B';
            ctx.beginPath();
            ctx.arc(xOf(i), yOf(item.v), i === 4 ? 6 : 4, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // 凡例
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "M PLUS Rounded 1c", sans-serif';
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('● 生データ（日別日射量）', padL + 8, 18);
    if (maHalfWidth > 0) {
        ctx.fillStyle = '#10B981';
        ctx.fillText(`━ ${2 * maHalfWidth + 1}日移動平均（幅±${maHalfWidth}日）`, padL + 190, 18);
    }

    const metrics = document.getElementById('ma-metrics');
    if (metrics) {
        const span = 2 * maHalfWidth + 1;
        const missing = 2 * maHalfWidth;
        const v65 = maVals[4] !== null ? maVals[4].toFixed(1) : '欠損';
        metrics.innerHTML = maHalfWidth === 0
            ? '📊 <strong>生データ表示中</strong>：日々の天気でギザギザ激しく上下しています。上の「3日 / 5日 / 7日移動平均」ボタンを押して平滑化しよう！'
            : `🌊 <strong>${span}日移動平均（幅±${maHalfWidth}日）</strong>：6/5の移動平均 ＝ <strong class="mono" style="color:#FDE047;">${v65}</strong> ／ 両端の欠損日数 ＝ <strong class="mono" style="color:#FB7185;">計 ${missing}日</strong>（前後${maHalfWidth}日ずつ）。幅が広いほど滑らかになり上昇トレンドがクッキリ！`;
    }
}

function answerStage1(isOk, btnEl) {
    const fb = document.getElementById('st1-fb');
    if (isOk) {
        sound.playSuccess();
        if (btnEl) btnEl.classList.add('ok');
        if (fb) fb.innerHTML = '<span style="color:#10B981;">✅ 大正解！(10 + 14 + 18) ÷ 3 ＝ 14.0！3日移動平均（幅±1日）では最初と最後の2日が前後データ不足で欠損するぞ！</span>';
        stageDone[1] = true;
        updateStepper();
        const st = document.getElementById('st1-status');
        if (st) st.textContent = 'クリア済 ✅';
        const bar = document.getElementById('st1-clear-bar');
        if (bar) bar.style.display = 'flex';
    } else {
        sound.playHarisen();
        if (btnEl) btnEl.classList.add('ng');
        if (fb) fb.innerHTML = '<span style="color:#FB7185;">❌ 惜しいペン！3日移動平均は前後1日＋当日の3個を足して3で割り、最初の日と最後の日は前後が足りないから欠損するぞ！</span>';
    }
}

// ==================== STAGE 2: 回帰直線と残差 ====================
// y_hat = 10x - 80
const REG_POINTS = [
    { id: 'A', x: 16, y: 92 },   // est=80, res=+12
    { id: 'B', x: 19, y: 102 },  // est=110, res=-8
    { id: 'C', x: 22, y: 158 },  // est=140, res=+18
    { id: 'D', x: 25, y: 156 },  // est=170, res=-14
    { id: 'E', x: 28, y: 204 },  // est=200, res=+4
    { id: 'F', x: 31, y: 218 }   // est=230, res=-12
];
let selectedRegIdx = 3; // 点Dを初期選択

function estSales(x) { return 10 * x - 80; }

function initStage2Buttons() {
    const wrap = document.getElementById('s2-point-btns');
    if (!wrap) return;
    wrap.innerHTML = '';
    REG_POINTS.forEach((pt, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pt-btn' + (idx === selectedRegIdx ? ' active' : '');
        b.textContent = `点${pt.id} (${pt.x}℃)`;
        b.addEventListener('click', () => {
            sound.playClick();
            selectedRegIdx = idx;
            initStage2Buttons();
            drawRegCanvas();
        });
        wrap.appendChild(b);
    });
    updateStage2Detail();
}

function updateStage2Detail() {
    const box = document.getElementById('s2-point-detail');
    if (!box) return;
    const pt = REG_POINTS[selectedRegIdx];
    const est = estSales(pt.x);
    const res = pt.y - est;
    const signStr = res >= 0 ? `+${res}` : `${res}`;
    const col = res >= 0 ? '#10B981' : '#FB7185';
    box.innerHTML = `
        <div><strong>観測点 ${pt.id}</strong>（最高気温 <span class="mono">${pt.x}℃</span>）</div>
        <div>・実測値（実際の売上）：<strong class="mono">${pt.y} 個</strong></div>
        <div>・推定値（10×${pt.x} − 80）：<strong class="mono">${est} 個</strong></div>
        <div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#0F1E33; color:${col}; font-weight:900;">
            残差 ＝ 実測(${pt.y}) − 推定(${est}) ＝ <span class="mono">${signStr} 個</span>
        </div>
        <div style="font-size:0.76rem; color:#94A3B8; margin-top:4px;">
            ${res >= 0 ? '▲ 回帰直線より上にあるので残差は「プラス」' : '▼ 回帰直線より下にあるので残差は「マイナス」'}
        </div>
    `;
}

function drawRegCanvas() {
    const canvas = document.getElementById('canvas-reg');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const padL = 52, padR = 20, padT = 22, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xOf = (x) => padL + ((x - 14) / 20) * plotW;
    const yOf = (y) => padT + plotH - ((y - 50) / 210) * plotH;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070F1B';
    ctx.fillRect(0, 0, W, H);

    // グリッド
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    [50, 100, 150, 200, 250].forEach(v => {
        const y = yOf(v);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
        ctx.fillText(String(v), padL - 6, y + 4);
    });
    ctx.textAlign = 'center';
    [15, 20, 25, 30].forEach(v => {
        ctx.fillText(`${v}℃`, xOf(v), H - 14);
    });

    // 回帰直線 y = 10x - 80
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xOf(14), yOf(estSales(14)));
    ctx.lineTo(xOf(33), yOf(estSales(33)));
    ctx.stroke();

    // 残差垂線とデータ点
    REG_POINTS.forEach((pt, idx) => {
        const px = xOf(pt.x);
        const py = yOf(pt.y);
        const ey = yOf(estSales(pt.x));
        const res = pt.y - estSales(pt.x);
        const isSel = idx === selectedRegIdx;

        ctx.strokeStyle = res >= 0 ? '#10B981' : '#FB7185';
        ctx.lineWidth = isSel ? 4.5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, ey);
        ctx.stroke();

        ctx.fillStyle = isSel ? '#FACC15' : (res >= 0 ? '#10B981' : '#FB7185');
        ctx.beginPath();
        ctx.arc(px, py, isSel ? 7.5 : 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isSel ? '#FDE047' : '#E2E8F0';
        ctx.font = isSel ? 'bold 13px "M PLUS Rounded 1c", sans-serif' : '11px "M PLUS Rounded 1c", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pt.id, px, py - 10);
    });

    updateStage2Detail();
}

function answerStage2(isOk, btnEl) {
    const fb = document.getElementById('st2-fb');
    if (isOk) {
        sound.playSuccess();
        if (btnEl) btnEl.classList.add('ok');
        if (fb) fb.innerHTML = '<span style="color:#10B981;">✅ 大正解！残差は「実測値 − 推定値」なので 156 − 170 ＝ －14個！回帰直線より下に点があるときは必ずマイナスになるバナ！</span>';
        stageDone[2] = true;
        updateStepper();
        const st = document.getElementById('st2-status');
        if (st) st.textContent = 'クリア済 ✅';
        const bar = document.getElementById('st2-clear-bar');
        if (bar) bar.style.display = 'flex';
    } else {
        sound.playHarisen();
        if (btnEl) btnEl.classList.add('ng');
        if (fb) fb.innerHTML = '<span style="color:#FB7185;">❌ 符号が逆バナ！残差 ＝ 実測値(156) − 推定値(170) だぞ！「点Dは直線より下」→ マイナスになる！</span>';
    }
}

// ==================== STAGE 3: 残差プロット ＆ 相関スライダー ＆ 3σ ====================
let s3Mode = 'linear';
const S3_BASE = [
    { x: 10, e: 4 }, { x: 14, e: -6 }, { x: 18, e: 7 }, { x: 22, e: -5 },
    { x: 26, e: 3 }, { x: 30, e: -8 }, { x: 34, e: 6 }, { x: 38, e: -4 },
    { x: 42, e: 5 }, { x: 46, e: -6 }, { x: 50, e: 4 }, { x: 54, e: -5 },
    { x: 58, e: 7 }, { x: 62, e: -3 }, { x: 66, e: 26, outlier: true },
    { x: 70, e: -6 }, { x: 74, e: 5 }, { x: 78, e: -4 }, { x: 82, e: 3 }
];

function setS3Mode(m) {
    sound.playClick();
    s3Mode = m;
    const b1 = document.getElementById('s3-m-linear');
    const b2 = document.getElementById('s3-m-curve');
    if (b1) b1.classList.toggle('active', m === 'linear');
    if (b2) b2.classList.toggle('active', m === 'curve');
    updateStage3();
}

function updateStage3() {
    const rng = document.getElementById('rng-corr');
    const rVal = rng ? Number(rng.value) / 100 : 0.72;
    const lbl = document.getElementById('lbl-corr');
    if (lbl) lbl.textContent = `r = ${rVal.toFixed(2)}`;

    // スライダーに応じて残差の散らばりスケールを縮小（r=0.99でほぼ0水平線へ！）
    const spread = Math.max(0.06, (1 - rVal) * 3.4);

    const pts = S3_BASE.map(p => {
        const est = 10 + 0.9 * p.x;
        let resid;
        if (s3Mode === 'curve') {
            // 2次曲線的なU字残差
            const dx = (p.x - 46) / 36;
            resid = (dx * dx - 0.38) * 32 * Math.max(0.5, spread);
        } else {
            resid = p.outlier ? 25 : p.e * spread * 1.45;
        }
        return { x: p.x, est, y: est + resid, resid, outlier: Boolean(p.outlier && s3Mode === 'linear') };
    });

    drawS3Scatter(pts);
    drawS3Resid(pts);

    const ins = document.getElementById('s3-insight');
    if (ins) {
        if (s3Mode === 'curve') {
            ins.innerHTML = '🌙 <strong>U字カーブ残差を検知！</strong> 残差プロットに明らかな曲線パターンが出るときは、元のデータに<strong>直線（1次式）モデルが合っていない</strong>証拠だペン！';
        } else if (rVal >= 0.94) {
            ins.innerHTML = '⚡ <strong>注目！！r が 1 に近づくと残差はすべて 0 付近に集まり、残差プロットは『水平な一直線』に潰れる！</strong>（右上がり一直線じゃないぞ！）';
        } else {
            ins.innerHTML = '🛰️ <strong>3σ（標準偏差の3倍）警戒ライン</strong>：右グラフの赤帯（±21）を飛び出している★点が外れ値候補！スライダーを右端 0.99 まで動かして水平線現象も確認しよう！';
        }
    }
}

function drawS3Scatter(pts) {
    const canvas = document.getElementById('canvas-s3-scatter');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const pad = 38;
    const xOf = (x) => pad + (x / 90) * (W - pad * 1.5);
    const yOf = (y) => H - pad - ((y + 10) / 120) * (H - pad * 1.6);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070F1B';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.strokeRect(pad, 18, W - pad * 1.5, H - pad - 18);

    // 回帰直線
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(xOf(5), yOf(10 + 0.9 * 5));
    ctx.lineTo(xOf(86), yOf(10 + 0.9 * 86));
    ctx.stroke();

    pts.forEach(p => {
        ctx.fillStyle = p.outlier ? '#FB7185' : '#10B981';
        ctx.beginPath();
        ctx.arc(xOf(p.x), yOf(p.y), p.outlier ? 6.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px "M PLUS Rounded 1c", sans-serif';
    ctx.fillText('説明変数 x →', W - 96, H - 12);
}

function drawS3Resid(pts) {
    const canvas = document.getElementById('canvas-s3-resid');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const pad = 42;
    const xOf = (est) => pad + ((est - 10) / 80) * (W - pad * 1.4);
    const yOf = (r) => (H / 2) - (r / 34) * (H / 2 - 22);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070F1B';
    ctx.fillRect(0, 0, W, H);

    // ±3σ 警戒帯（±21）
    const yTop3 = yOf(21);
    const yBot3 = yOf(-21);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.14)';
    ctx.fillRect(pad, 14, W - pad * 1.4, Math.max(0, yTop3 - 14));
    ctx.fillRect(pad, yBot3, W - pad * 1.4, Math.max(0, H - 24 - yBot3));

    ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(pad, yTop3); ctx.lineTo(W - 16, yTop3);
    ctx.moveTo(pad, yBot3); ctx.lineTo(W - 16, yBot3);
    ctx.stroke();
    ctx.setLineDash([]);

    // 残差 = 0 水平基準線
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, yOf(0));
    ctx.lineTo(W - 16, yOf(0));
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText('0', 22, yOf(0) + 4);
    ctx.fillStyle = '#FDA4AF';
    ctx.fillText('+3σ', 10, yTop3 + 4);
    ctx.fillText('-3σ', 10, yBot3 + 4);

    pts.forEach(p => {
        const px = xOf(p.est);
        const py = yOf(p.resid);
        ctx.fillStyle = Math.abs(p.resid) > 21 ? '#FB7185' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(px, py, Math.abs(p.resid) > 21 ? 6.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        if (Math.abs(p.resid) > 21) {
            ctx.fillStyle = '#FECDD3';
            ctx.font = 'bold 11px "M PLUS Rounded 1c", sans-serif';
            ctx.fillText('★外れ値', px - 24, py - 9);
        }
    });

    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px "M PLUS Rounded 1c", sans-serif';
    ctx.fillText('推定値 →', W - 74, H - 8);
}

function answerStage3(isOk, btnEl) {
    const fb = document.getElementById('st3-fb');
    if (isOk) {
        sound.playSuccess();
        if (btnEl) btnEl.classList.add('ok');
        if (fb) fb.innerHTML = '<span style="color:#10B981;">✅ 完璧！！相関が強くなると全点の残差が 0 に近づくため<strong>水平に一直線</strong>になる！また 3σ ＝ 7.0 × 3 ＝ 21 を超える点が外れ値候補だペン！</span>';
        stageDone[3] = true;
        updateStepper();
        const st = document.getElementById('st3-status');
        if (st) st.textContent = 'クリア済 ✅';
        const bar = document.getElementById('st3-clear-bar');
        if (bar) bar.style.display = 'flex';
    } else {
        sound.playHarisen();
        if (btnEl) btnEl.classList.add('ng');
        if (fb) fb.innerHTML = '<span style="color:#FB7185;">❌ ひっかかったペン！散布図は右上がりでも、残差プロットの縦軸は「ズレ（0付近）」なので水平に一直線になるぞ！標準偏差7.0の3倍は21！</span>';
    }
}

// ==================== STAGE 4: 残差の層別箱ひげ図 Canvas ====================
let boxGroup = 'day';
const BOX_DATA = {
    day: [
        { label: '平日（残差）', min: -18, q1: -10, med: -4, q3: 2, max: 9, color: '#38BDF8' },
        { label: '休日（残差）', min: 1, q1: 6, med: 12, q3: 18, max: 24, color: '#10B981' }
    ],
    weather: [
        { label: '晴れ（残差）', min: -12, q1: -3, med: 3, q3: 10, max: 20, color: '#F59E0B' },
        { label: '雨（残差）', min: -19, q1: -11, med: -5, q3: 1, max: 11, color: '#A78BFA' }
    ]
};

function setBoxGroup(g) {
    sound.playClick();
    boxGroup = g;
    const b1 = document.getElementById('s4-b-day');
    const b2 = document.getElementById('s4-b-weather');
    if (b1) b1.classList.toggle('active', g === 'day');
    if (b2) b2.classList.toggle('active', g === 'weather');
    drawBoxCanvas();
}

function drawBoxCanvas() {
    const canvas = document.getElementById('canvas-box');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const padL = 138, padR = 32, padT = 26, padB = 40;
    const xOf = (v) => padL + ((v + 25) / 55) * (W - padL - padR);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070F1B';
    ctx.fillRect(0, 0, W, H);

    // 縦グリッド（-20 〜 +25）
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    [-20, -10, 0, 10, 20].forEach(v => {
        const x = xOf(v);
        ctx.strokeStyle = v === 0 ? '#FACC15' : 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = v === 0 ? 2.5 : 1;
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, H - padB); ctx.stroke();
        ctx.fillStyle = v === 0 ? '#FDE047' : '#94A3B8';
        ctx.fillText(v > 0 ? `+${v}` : String(v), x, H - 16);
    });
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('← 予測より売れなかった（－残差）　　　残差（実測 − 推定）　　　予測より売れた（＋残差） →', (padL + W - padR) / 2, 18);

    const rows = BOX_DATA[boxGroup];
    rows.forEach((r, idx) => {
        const cy = idx === 0 ? 96 : 182;
        const bh = 38;
        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 14px "M PLUS Rounded 1c", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(r.label, padL - 14, cy + 5);

        // ひげ線
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(xOf(r.min), cy); ctx.lineTo(xOf(r.q1), cy);
        ctx.moveTo(xOf(r.q3), cy); ctx.lineTo(xOf(r.max), cy);
        ctx.moveTo(xOf(r.min), cy - 12); ctx.lineTo(xOf(r.min), cy + 12);
        ctx.moveTo(xOf(r.max), cy - 12); ctx.lineTo(xOf(r.max), cy + 12);
        ctx.stroke();

        // 箱
        ctx.fillStyle = r.color + '44';
        ctx.fillRect(xOf(r.q1), cy - bh / 2, xOf(r.q3) - xOf(r.q1), bh);
        ctx.strokeRect(xOf(r.q1), cy - bh / 2, xOf(r.q3) - xOf(r.q1), bh);

        // 中央値
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(xOf(r.med), cy - bh / 2);
        ctx.lineTo(xOf(r.med), cy + bh / 2);
        ctx.stroke();

        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`中央値:${r.med > 0 ? `+${r.med}` : r.med}`, xOf(r.med), cy - bh / 2 - 7);
    });
}

function answerStage4(isOk, btnEl) {
    const fb = document.getElementById('st4-fb');
    if (isOk) {
        sound.playSuccess();
        if (btnEl) btnEl.classList.add('ok');
        if (fb) fb.innerHTML = '<span style="color:#10B981;">✅ 神洞察！！残差の箱ひげ図は「気温による予測とのズレ」を比較するもの！販売数そのものを直接比べる選択肢②の罠を見事に回避したペン！</span>';
        stageDone[4] = true;
        updateStepper();
        const st = document.getElementById('st4-status');
        if (st) st.textContent = 'クリア済 ✅';
        const bar = document.getElementById('st4-clear-bar');
        if (bar) bar.style.display = 'flex';
    } else {
        sound.playHarisen();
        if (btnEl) btnEl.classList.add('ng');
        if (fb) fb.innerHTML = '<span style="color:#FB7185;">❌ 定番の罠バナ！このグラフは「販売数」ではなく「残差（実測−気温予測）」だぞ！寒い休日と猛暑の平日では絶対販売数は逆転しうるんだ！</span>';
    }
}

function showClearScreen() {
    sound.playFanfare();
    showScreen('screen-clear');
    const allCleared = stageDone[1] && stageDone[2] && stageDone[3] && stageDone[4];
    LegoUI.mountPasscodeBox('passcode-slot', PASSCODE, sound, {
        badges: allCleared ? ['★'] : [],
        badgeDefs: [
            { icon: '★', label: '全4ステージ完全制覇', earned: allCleared }
        ]
    });
}

function openCramPoster() {
    LegoUI.openCramCardModal({
        unitTitle: '残差プロット ＆ 移動平均',
        subtitle: '第6章 2027本試大穴直前カンペ',
        mascotSrc: './hero_residual.jpg',
        mascotQuote: '移動平均は端欠損！残差は「実測 − 推定」、相関1で水平一直線だペン！',
        passcode: PASSCODE,
        rank: 'SSS',
        soundEngine: sound,
        formulas: [
            { head: '① 移動平均と端欠損', body: '幅±k日なら (2k+1)日分の平均で波を平滑化。両端のk日ずつ（計2k日）は計算できず欠損する！' },
            { head: '② 残差の定義と最小二乗法', body: '残差 ＝ 実測値 − 推定値（順番逆厳禁！）。全データの残差平均はほぼ0、残差2乗和最小が回帰直線！' },
            { head: '③ 残差プロットの読み方', body: '相関 r→1 で残差プロットは「水平な一直線（y=0）」へ収束！U字曲線が出るなら直線モデル不適！' },
            { head: '④ 2σ/3σ外れ値 ＆ 層別箱ひげ図', body: '残差の絶対値が標準偏差の2倍・3倍超で外れ値候補！残差箱ひげ図で「元の値そのもの」は直接比較不可！' }
        ]
    });
}

// ==================== 図表・グラフ読み取り型 共通テスト実戦演習（全6問すべて図表付き！） ====================
const EXAM_QUESTIONS = [
    {
        title: '問1：日射量表からの移動平均＆端欠損の読み取り（2026追試験型）',
        text: `下表は7日間の日射量（MJ/m²）と、幅±2日（計5日分）の移動平均をまとめた表である。空欄 <strong>【 ア 】</strong> に入る数値と、この7日間で「—（計算不可・欠損）」となる日数の組はどれか？
               <table style="width:100%; border-collapse:collapse; margin:8px 0; font-size:0.78rem; text-align:center;">
                 <tr style="background:#13253D; color:#6EE7B7;"><th style="border:1px solid #335073; padding:4px;">日付</th><th style="border:1px solid #335073;">7/1</th><th style="border:1px solid #335073;">7/2</th><th style="border:1px solid #335073;">7/3</th><th style="border:1px solid #335073;">7/4</th><th style="border:1px solid #335073;">7/5</th><th style="border:1px solid #335073;">7/6</th><th style="border:1px solid #335073;">7/7</th></tr>
                 <tr><td style="border:1px solid #335073; padding:4px;">日射量</td><td style="border:1px solid #335073;">12</td><td style="border:1px solid #335073;">20</td><td style="border:1px solid #335073;">14</td><td style="border:1px solid #335073;">24</td><td style="border:1px solid #335073;">15</td><td style="border:1px solid #335073;">22</td><td style="border:1px solid #335073;">19</td></tr>
                 <tr><td style="border:1px solid #335073; padding:4px; color:#FDE047;">幅±2日平均</td><td style="border:1px solid #335073; color:#FB7185;">—</td><td style="border:1px solid #335073; color:#FB7185;">—</td><td style="border:1px solid #335073; color:#FACC15; font-weight:900;">【ア】</td><td style="border:1px solid #335073;">19.0</td><td style="border:1px solid #335073;">18.8</td><td style="border:1px solid #335073; color:#FB7185;">—</td><td style="border:1px solid #335073; color:#FB7185;">—</td></tr>
               </table>`,
        opts: ['【ア】17.0 ／ 欠損 4日', '【ア】17.0 ／ 欠損 2日', '【ア】18.0 ／ 欠損 4日', '【ア】14.0 ／ 欠損 2日'],
        ans: 0,
        exp: '7/3中心の幅±2日は 7/1〜7/5 の5日間：(12+20+14+24+15) ÷ 5 ＝ 85 ÷ 5 ＝ 17.0！表のとおり両端2日ずつ（7/1, 7/2, 7/6, 7/7）の計4日が欠損する！'
    },
    {
        title: '問2：移動平均の幅比較＆相関係数推移グラフの読み取り（2026追試験p.33型）',
        text: `下図は、ある時期の日射量の移動平均（幅±10日・±15日・±20日）と翌年花粉飛散数の<strong>相関係数 r の推移</strong>である。グラフから読み取れる最も適切な記述はどれか？
               <svg viewBox="0 0 320 132" style="width:100%; max-width:340px; display:block; margin:8px auto; background:#070F1B; border:1px solid #335073; border-radius:8px;">
                 <line x1="38" y1="18" x2="38" y2="104" stroke="#475569"/>
                 <line x1="38" y1="104" x2="306" y2="104" stroke="#475569"/>
                 <line x1="38" y1="30" x2="306" y2="30" stroke="#1E293B" stroke-dasharray="3 3"/>
                 <line x1="38" y1="67" x2="306" y2="67" stroke="#1E293B" stroke-dasharray="3 3"/>
                 <text x="33" y="34" text-anchor="end" fill="#94A3B8" font-size="9">0.9</text>
                 <text x="33" y="70" text-anchor="end" fill="#94A3B8" font-size="9">0.6</text>
                 <text x="33" y="106" text-anchor="end" fill="#94A3B8" font-size="9">0.3</text>
                 <text x="62" y="118" text-anchor="middle" fill="#94A3B8" font-size="9">6/20</text>
                 <text x="135" y="118" text-anchor="middle" fill="#94A3B8" font-size="9">7/5</text>
                 <text x="208" y="118" text-anchor="middle" fill="#FDE047" font-size="9">7/20</text>
                 <text x="282" y="118" text-anchor="middle" fill="#94A3B8" font-size="9">8/5</text>
                 <!-- 幅±10日(破線・細かな上下) -->
                 <polyline points="55,86 95,62 135,74 175,46 208,52 245,68 285,82" fill="none" stroke="#F59E0B" stroke-width="1.8" stroke-dasharray="4 2"/>
                 <!-- 幅±15日(実線・7/20に最大ピーク0.85) -->
                 <polyline points="55,78 95,60 135,50 175,38 208,32 245,48 285,68" fill="none" stroke="#10B981" stroke-width="2.6"/>
                 <circle cx="208" cy="32" r="4" fill="#FACC15"/>
                 <!-- 幅±20日(点線・一番滑らか) -->
                 <polyline points="55,74 95,64 135,56 175,48 208,45 245,54 285,64" fill="none" stroke="#A78BFA" stroke-width="2" stroke-dasharray="2 2"/>
                 <text x="46" y="14" fill="#F59E0B" font-size="9">--- ±10日</text>
                 <text x="112" y="14" fill="#10B981" font-size="9">━ ±15日</text>
                 <text x="176" y="14" fill="#A78BFA" font-size="9">··· ±20日</text>
               </svg>`,
        opts: [
            '7月20日を中心とする「幅±15日」の移動平均で相関係数が最大（約0.85超）となる',
            '幅が狭い「±10日」ほど曲線が滑らかになり、すべての期間で相関が最も高い',
            '幅を広げるほど相関係数は際限なく1.0へ近づくため、±20日が最大である',
            '6月20日頃の相関係数がどの幅でも最も高い'
        ],
        ans: 0,
        exp: 'グラフのピーク（黄丸）を見ると、7/20中心・幅±15日（緑実線）が約0.88で最大！幅±10日はブレが大きく、±20日はならしすぎてピークが少し下がっている点もグラフから読み取れる！'
    },
    {
        title: '問3：散布図＆回帰直線から点A・点Bの残差を読み取る（2026進研9月p.43型）',
        text: `下図は自己評価と充実度の散布図と回帰直線である。図中の <strong>点B</strong> について、グラフから読み取れる「実測値」「回帰直線による推定値」をもとに求めた<strong>残差（実測値 − 推定値）</strong>に最も近いものはどれか？
               <svg viewBox="0 0 320 148" style="width:100%; max-width:340px; display:block; margin:8px auto; background:#070F1B; border:1px solid #335073; border-radius:8px;">
                 <line x1="42" y1="16" x2="42" y2="122" stroke="#475569"/>
                 <line x1="42" y1="122" x2="304" y2="122" stroke="#475569"/>
                 <line x1="42" y1="30" x2="304" y2="30" stroke="#1E293B"/>
                 <line x1="42" y1="53" x2="304" y2="53" stroke="#1E293B"/>
                 <line x1="42" y1="76" x2="304" y2="76" stroke="#1E293B"/>
                 <line x1="42" y1="99" x2="304" y2="99" stroke="#1E293B"/>
                 <text x="36" y="34" text-anchor="end" fill="#94A3B8" font-size="9">90</text>
                 <text x="36" y="57" text-anchor="end" fill="#94A3B8" font-size="9">80</text>
                 <text x="36" y="80" text-anchor="end" fill="#94A3B8" font-size="9">70</text>
                 <text x="36" y="103" text-anchor="end" fill="#94A3B8" font-size="9">60</text>
                 <text x="36" y="124" text-anchor="end" fill="#94A3B8" font-size="9">50</text>
                 <text x="172" y="140" text-anchor="middle" fill="#94A3B8" font-size="9">自己評価（点） →</text>
                 <!-- 回帰直線: x=60→y=55(110), x=290→y=87(37) -->
                 <line x1="56" y1="112" x2="294" y2="36" stroke="#38BDF8" stroke-width="2.2"/>
                 <!-- 一般点 -->
                 <circle cx="88" cy="100" r="3" fill="#64748B"/><circle cx="118" cy="88" r="3" fill="#64748B"/>
                 <circle cx="152" cy="84" r="3" fill="#64748B"/><circle cx="205" cy="60" r="3" fill="#64748B"/>
                 <circle cx="268" cy="48" r="3" fill="#64748B"/>
                 <!-- 点A: x=240, 直線上y=80(53), 実測y=71(74) → 残差-9 -->
                 <line x1="240" y1="53" x2="240" y2="74" stroke="#FB7185" stroke-width="2" stroke-dasharray="3 2"/>
                 <circle cx="240" cy="74" r="4.5" fill="#FB7185"/>
                 <text x="248" y="78" fill="#FDA4AF" font-size="10" font-weight="bold">点A</text>
                 <!-- 点B: x=175, 直線上y=71(74), 実測y=85(41) → 残差+14 -->
                 <line x1="175" y1="74" x2="175" y2="41" stroke="#10B981" stroke-width="2.4" stroke-dasharray="3 2"/>
                 <circle cx="175" cy="41" r="5" fill="#FACC15" stroke="#10B981" stroke-width="2"/>
                 <text x="184" y="42" fill="#FDE047" font-size="10" font-weight="bold">点B(実測85)</text>
                 <circle cx="175" cy="74" r="3" fill="#38BDF8"/>
                 <text x="182" y="77" fill="#38BDF8" font-size="8.5">推定71</text>
               </svg>`,
        opts: ['約 ＋14 点', '約 －14 点', '約 ＋9 点', '約 －9 点'],
        ans: 0,
        exp: 'グラフより点Bは回帰直線（推定71点）より<strong>上</strong>の85点に位置する！よって残差 ＝ 実測85 − 推定71 ＝ ＋14点（ちなみに直線より下にある点Aは約 −9点だ！）。'
    },
    {
        title: '問4：散布図の点P・Q ⇄ 残差プロットの対応点を見抜く（2026進研9月＆試作型）',
        text: `左の散布図にある <strong>点P</strong> は、右の残差プロット（横軸：推定値、縦軸：残差）の <strong>①〜④</strong> のどれに対応しているか？
               <svg viewBox="0 0 340 138" style="width:100%; max-width:360px; display:block; margin:8px auto; background:#070F1B; border:1px solid #335073; border-radius:8px;">
                 <!-- 左:散布図 -->
                 <text x="82" y="14" text-anchor="middle" fill="#38BDF8" font-size="9.5" font-weight="bold">散布図＆回帰直線</text>
                 <rect x="18" y="20" width="130" height="96" fill="none" stroke="#334155"/>
                 <line x1="24" y1="108" x2="142" y2="30" stroke="#38BDF8" stroke-width="2"/>
                 <!-- 点P: 右側(推定値大・80付近)で直線よりかなり下(残差マイナス大) -->
                 <line x1="126" y1="40" x2="126" y2="76" stroke="#FB7185" stroke-width="2" stroke-dasharray="3 2"/>
                 <circle cx="126" cy="76" r="5" fill="#FACC15" stroke="#FB7185" stroke-width="2"/>
                 <text x="115" y="90" fill="#FDE047" font-size="10" font-weight="bold">点P</text>
                 <text x="82" y="130" text-anchor="middle" fill="#94A3B8" font-size="8.5">説明変数 x（右ほど推定値大）</text>
                 <!-- 右:残差プロット -->
                 <text x="256" y="14" text-anchor="middle" fill="#6EE7B7" font-size="9.5" font-weight="bold">残差プロット(推定値×残差)</text>
                 <rect x="184" y="20" width="142" height="96" fill="none" stroke="#334155"/>
                 <line x1="184" y1="68" x2="326" y2="68" stroke="#FACC15" stroke-dasharray="4 3"/>
                 <text x="179" y="71" text-anchor="end" fill="#FDE047" font-size="9">0</text>
                 <text x="179" y="34" text-anchor="end" fill="#6EE7B7" font-size="8.5">＋</text>
                 <text x="179" y="106" text-anchor="end" fill="#FDA4AF" font-size="8.5">－</text>
                 <!-- ①左上(推定小・残差＋) ②右上(推定大・残差＋) ③左下(推定小・残差－) ④右下(推定大・残差－) -->
                 <circle cx="212" cy="36" r="4.5" fill="#38BDF8"/><text x="220" y="40" fill="#E2E8F0" font-size="10">①</text>
                 <circle cx="300" cy="36" r="4.5" fill="#38BDF8"/><text x="308" y="40" fill="#E2E8F0" font-size="10">②</text>
                 <circle cx="212" cy="100" r="4.5" fill="#38BDF8"/><text x="220" y="104" fill="#E2E8F0" font-size="10">③</text>
                 <circle cx="300" cy="100" r="4.5" fill="#38BDF8"/><text x="308" y="104" fill="#E2E8F0" font-size="10">④</text>
                 <text x="256" y="130" text-anchor="middle" fill="#94A3B8" font-size="8.5">推定値（小 → 大）</text>
               </svg>`,
        opts: ['④（推定値が大きく、残差がマイナス）', '②（推定値が大きく、残差がプラス）', '③（推定値が小さく、残差がマイナス）', '①（推定値が小さく、残差がプラス）'],
        ans: 0,
        exp: '左の散布図で点Pは「右側（＝回帰直線の推定値が大きい）」かつ「回帰直線より大きく下（＝残差がマイナス）」！よって右の残差プロットでは右下の <strong>④</strong> が正解！（※なお相関が+1に近づくと全点が黄色い0の水平線へ一直線に並ぶぞ！）'
    },
    {
        title: '問5：±3σ警戒ライン付き残差プロットから外れ値個数を数える（試作＆26進研型）',
        text: `下図は全12データの残差プロット（標準偏差 <code>σ = 7.0</code>）である。「平均値0から標準偏差の<strong>3倍（±21点）を超える点</strong>」を外れ値とするとき、グラフ上の外れ値は<strong>合計何個</strong>あるか？
               <svg viewBox="0 0 320 138" style="width:100%; max-width:340px; display:block; margin:8px auto; background:#070F1B; border:1px solid #335073; border-radius:8px;">
                 <rect x="42" y="10" width="264" height="26" fill="rgba(251,113,133,0.16)"/>
                 <rect x="42" y="96" width="264" height="26" fill="rgba(251,113,133,0.16)"/>
                 <line x1="42" y1="36" x2="306" y2="36" stroke="#FB7185" stroke-dasharray="4 3"/>
                 <line x1="42" y1="96" x2="306" y2="96" stroke="#FB7185" stroke-dasharray="4 3"/>
                 <line x1="42" y1="66" x2="306" y2="66" stroke="#FACC15" stroke-width="1.5"/>
                 <text x="37" y="39" text-anchor="end" fill="#FDA4AF" font-size="9">+21</text>
                 <text x="37" y="69" text-anchor="end" fill="#FDE047" font-size="9">0</text>
                 <text x="37" y="99" text-anchor="end" fill="#FDA4AF" font-size="9">-21</text>
                 <!-- 帯内の通常点9個 -->
                 <circle cx="62" cy="58" r="3.5" fill="#38BDF8"/><circle cx="84" cy="74" r="3.5" fill="#38BDF8"/>
                 <circle cx="110" cy="52" r="3.5" fill="#38BDF8"/><circle cx="136" cy="82" r="3.5" fill="#38BDF8"/>
                 <circle cx="164" cy="61" r="3.5" fill="#38BDF8"/><circle cx="192" cy="76" r="3.5" fill="#38BDF8"/>
                 <circle cx="220" cy="48" r="3.5" fill="#38BDF8"/><circle cx="250" cy="70" r="3.5" fill="#38BDF8"/>
                 <circle cx="282" cy="59" r="3.5" fill="#38BDF8"/>
                 <!-- 外れ値3個(上2個・下1個) -->
                 <circle cx="122" cy="21" r="4.8" fill="#FB7185"/>
                 <circle cx="238" cy="18" r="4.8" fill="#FB7185"/>
                 <circle cx="268" cy="110" r="4.8" fill="#FB7185"/>
                 <text x="174" y="133" text-anchor="middle" fill="#94A3B8" font-size="8.5">推定値 →（赤帯：|残差| > 21）</text>
               </svg>`,
        opts: ['3個（＋側に2個、－側に1個）', '2個（＋側の2個のみ）', '1個（－側の1個のみ）', '4個'],
        ans: 0,
        exp: '「3σ（±21）を超える」はプラス側だけでなく<strong>マイナス側（－21未満）も含む</strong>！赤帯に飛び出している点は上側2個＋下側1個＝合計 <strong>3個</strong> だ！'
    },
    {
        title: '問6：4群の「残差の箱ひげ図」を読み取って考察する（2025プレ共テp.42型）',
        text: `下図は最高気温から予測したプリン販売数の<strong>残差（実測 − 予測）</strong>を層別した箱ひげ図である。図から正しく読み取れる考察はどれか？
               <svg viewBox="0 0 330 140" style="width:100%; max-width:350px; display:block; margin:8px auto; background:#070F1B; border:1px solid #335073; border-radius:8px;">
                 <line x1="180" y1="14" x2="180" y2="118" stroke="#FACC15" stroke-width="1.6" stroke-dasharray="3 2"/>
                 <text x="180" y="132" text-anchor="middle" fill="#FDE047" font-size="9">0</text>
                 <text x="108" y="132" text-anchor="middle" fill="#94A3B8" font-size="8.5">-20</text>
                 <text x="252" y="132" text-anchor="middle" fill="#94A3B8" font-size="8.5">+20</text>
                 <!-- 平日: min=-18(115), q1=-10(144), med=-4(165), q3=2(187), max=9(212) -->
                 <text x="58" y="34" text-anchor="end" fill="#E2E8F0" font-size="9.5">平日</text>
                 <line x1="115" y1="30" x2="212" y2="30" stroke="#38BDF8" stroke-width="1.8"/>
                 <rect x="144" y="22" width="43" height="16" fill="rgba(56,189,248,0.28)" stroke="#38BDF8"/>
                 <line x1="165" y1="22" x2="165" y2="38" stroke="#FFFFFF" stroke-width="2.5"/>
                 <!-- 休日: min=2(187), q1=7(205), med=13(227), q3=19(248), max=26(274) -->
                 <text x="58" y="60" text-anchor="end" fill="#6EE7B7" font-size="9.5" font-weight="bold">休日</text>
                 <line x1="187" y1="56" x2="274" y2="56" stroke="#10B981" stroke-width="1.8"/>
                 <rect x="205" y="48" width="43" height="16" fill="rgba(16,185,129,0.3)" stroke="#10B981"/>
                 <line x1="227" y1="48" x2="227" y2="64" stroke="#FFFFFF" stroke-width="2.5"/>
                 <!-- 晴れ: min=-12(137), q1=-3(169), med=3(191), q3=10(216), max=22(259) -->
                 <text x="58" y="86" text-anchor="end" fill="#E2E8F0" font-size="9.5">晴れ</text>
                 <line x1="137" y1="82" x2="259" y2="82" stroke="#F59E0B" stroke-width="1.8"/>
                 <rect x="169" y="74" width="47" height="16" fill="rgba(245,158,11,0.28)" stroke="#F59E0B"/>
                 <line x1="191" y1="74" x2="191" y2="90" stroke="#FFFFFF" stroke-width="2.5"/>
                 <!-- 雨: min=-19(112), q1=-11(140), med=-5(162), q3=1(184), max=11(220) -->
                 <text x="58" y="112" text-anchor="end" fill="#E2E8F0" font-size="9.5">雨</text>
                 <line x1="112" y1="108" x2="220" y2="108" stroke="#A78BFA" stroke-width="1.8"/>
                 <rect x="140" y="100" width="44" height="16" fill="rgba(167,139,250,0.28)" stroke="#A78BFA"/>
                 <line x1="162" y1="100" x2="162" y2="116" stroke="#FFFFFF" stroke-width="2.5"/>
               </svg>`,
        opts: [
            '休日は最小値まで含めてすべてのデータが＋側にあるため、同じ気温なら予測より常に多く売れている',
            '休日の箱が最も右にあるため、気温に関係なく休日の絶対販売数は平日より常に多いと断定できる',
            '平日の箱と雨の箱は中央値が負なので、平日と雨の日はプリンが1個も売れなかった',
            '晴れの日と雨の日の四分位範囲（箱の長さ）には全く重なりが存在しない'
        ],
        ans: 0,
        exp: '箱ひげ図を見ると「休日」の左ひげ（最小値）まで含めてすべて 0 より右（＋側）！ただし縦横軸は販売数そのものではなく<strong>残差（気温予測との差）</strong>なので、絶対販売数の直接比較（選択肢2）はNGだ！'
    }
];

document.addEventListener('DOMContentLoaded', () => {
    scratchpad = LegoUI.createScratchpad({ soundEngine: sound });
    toraModal = LegoUI.createToraModal({
        modalId: 'tora-modal',
        title: '📘 残差プロット ＆ 移動平均 虎の巻',
        soundEngine: sound,
        tabs: [
            {
                label: '📈 移動平均',
                html: `
                    <ul style="line-height:1.8; padding-left:18px;">
                        <li><strong>定義</strong>：各日とその前後 k 日（計 2k+1 日分）の平均をとり、時系列の短期ノイズを平滑化する手法。</li>
                        <li><strong>端の欠損</strong>：幅 ±k 日なら、最初と最後の k 日ずつ（<strong>計 2k 日</strong>）は前後が揃わず欠損する。</li>
                        <li><strong>幅の選び方</strong>：幅を広げすぎると変化のタイミングが鈍る。曜日周期を消すなら <strong>7日移動平均</strong> が定番！</li>
                    </ul>`
            },
            {
                label: '🎯 残差プロット',
                html: `
                    <ul style="line-height:1.8; padding-left:18px;">
                        <li><strong>残差の式</strong>：<code>残差 ＝ 実測値 − 推定値</code>（直線より上なら＋、下なら−）。</li>
                        <li><strong>最小二乗法</strong>：各点の残差の<strong>2乗の総和</strong>を最小にする直線が回帰直線！全点の残差平均は 0。</li>
                        <li><strong>相関 r→1 の形</strong>：残差プロットは <strong>y=0 の水平な一直線</strong> になる（右上がりではない！）。</li>
                        <li><strong>異常値＆非線形</strong>：<code>|残差| > 2σ または 3σ</code> は外れ値候補。U字カーブが出たら直線モデル不適！</li>
                    </ul>`
            }
        ]
    });
    examModal = LegoUI.createMiniExamModal({
        modalId: 'exam-modal',
        title: '📝 残差プロット＆移動平均 共通テスト実戦演習（図表付き6問）',
        questions: EXAM_QUESTIONS,
        soundEngine: sound
    });

    initStage2Buttons();
    drawMaCanvas();
    drawRegCanvas();
    updateStage3();
    drawBoxCanvas();
});
