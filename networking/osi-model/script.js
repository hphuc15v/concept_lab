// script.js
// ── Packet structures per layer (sender encapsulation) ──
const structures = {
    7: {
        segments: [{ label: "📄 DATA: 'Hello OSI'", type: "data", size: 40 }],
        totalSize: 40, details: "Raw application data"
    },
    6: {
        segments: [
            { label: "🔐 PRES (Encrypt)", type: "pres", size: 18 },
            { label: "📄 DATA", type: "data", size: 40 }
        ],
        totalSize: 58, details: "+ Presentation header"
    },
    5: {
        segments: [
            { label: "🎛️ SESSION ID", type: "session", size: 16 },
            { label: "🔐 PRES", type: "pres", size: 18 },
            { label: "📄 DATA", type: "data", size: 40 }
        ],
        totalSize: 74, details: "+ Session header"
    },
    4: {
        segments: [
            { label: "🔌 TCP (49152→80)", type: "transport", size: 32 },
            { label: "🎛️ SESSION", type: "session", size: 16 },
            { label: "🔐 PRES", type: "pres", size: 18 },
            { label: "📄 DATA", type: "data", size: 40 }
        ],
        totalSize: 106, details: "+ TCP header"
    },
    3: {
        segments: [
            { label: "🌐 IP (192.168.1.10→8.8.8.8)", type: "network", size: 40 },
            { label: "🔌 TCP", type: "transport", size: 32 },
            { label: "🎛️ SESSION", type: "session", size: 16 },
            { label: "🔐 PRES", type: "pres", size: 18 },
            { label: "📄 DATA", type: "data", size: 40 }
        ],
        totalSize: 146, details: "+ IP header"
    },
    2: {
        segments: [
            { label: "🔗 MAC (AA:BB:CC→11:22:33)", type: "datalink", size: 48 },
            { label: "🌐 IP", type: "network", size: 40 },
            { label: "🔌 TCP", type: "transport", size: 32 },
            { label: "🎛️ SESSION", type: "session", size: 16 },
            { label: "🔐 PRES", type: "pres", size: 18 },
            { label: "📄 DATA", type: "data", size: 40 },
            { label: "🔏 FCS", type: "trailer", size: 8 }
        ],
        totalSize: 202, details: "+ MAC header + FCS"
    },
    1: {
        segments: [
            { label: "⚡ BITS (preamble+bits)", type: "physical", size: 30 },
            { label: "🔗 MAC Frame", type: "datalink", size: 172 }
        ],
        totalSize: 202, details: "Bit stream on medium"
    }
};

// ── Receiver de-encapsulation structures ──
const receiverStructures = {
    1: structures[1],  // physical: full frame as bits
    2: {
        segments: [
            { label: "🔗 MAC (AA:BB:CC→11:22:33)", type: "datalink", size: 48 },
            { label: "🌐 IP", type: "network", size: 40 },
            { label: "🔌 TCP", type: "transport", size: 32 },
            { label: "🎛️ SESSION", type: "session", size: 16 },
            { label: "🔐 PRES", type: "pres", size: 18 },
            { label: "📄 DATA", type: "data", size: 40 },
            { label: "🔏 FCS ✅", type: "trailer", size: 8 }
        ],
        totalSize: 202, details: "L2: kiểm tra MAC + FCS"
    },
    3: {
        segments: structures[3].segments,
        totalSize: structures[3].totalSize, details: "L3: bỏ MAC header → IP packet"
    },
    4: {
        segments: structures[4].segments,
        totalSize: structures[4].totalSize, details: "L4: bỏ IP header → TCP segment"
    },
    5: {
        segments: structures[5].segments,
        totalSize: structures[5].totalSize, details: "L5: bỏ TCP header"
    },
    6: {
        segments: structures[6].segments,
        totalSize: structures[6].totalSize, details: "L6: giải mã"
    },
    7: {
        segments: structures[7].segments,
        totalSize: structures[7].totalSize, details: "L7: dữ liệu gốc ✅"
    }
};

// ── State ──
let currentSide = "sender";
let currentLayer = 7;
let isPlaying = false;
let stepTimer = null;
let loopPauseTimer = null;

const ball = document.getElementById('animBall');
const panel = document.getElementById('layersPanel');
const packetShape = document.getElementById('packetShape');
const layerHint = document.getElementById('layerHint');
const packetSizeDesc = document.getElementById('packetSizeDesc');
const packetAction = document.getElementById('packetAction');

// ── Move ball to a layer node ──
function moveBall(side, layer) {
    const node = document.querySelector(`.layer-node[data-side="${side}"][data-layer="${layer}"]`);
    if (!node) return;
    const nodeRect = node.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const cy = nodeRect.top  - panelRect.top  + nodeRect.height / 2;
    const cx = nodeRect.left - panelRect.left + nodeRect.width  / 2;
    ball.style.top  = cy + 'px';
    ball.style.left = cx + 'px';
}

// ── Render packet bar ──
function renderPacket(side, layer) {
    const struct = side === 'sender'
        ? structures[layer]
        : (receiverStructures[layer] || structures[layer]);
    if (!struct) return;

    packetShape.innerHTML = struct.segments.map(seg => {
        const cls = (seg.type === 'data') ? 'data-label' : 'header-label';
        return `<div class="packet-segment ${cls}">${seg.label}</div>`;
    }).join('');

    packetSizeDesc.innerText = `📏 ${struct.totalSize} bytes — ${struct.details}`;
    layerHint.innerText = `📍 ${side === 'sender' ? 'Sender' : 'Receiver'} · L${layer} · ${side === 'sender' ? 'Encap ⬇️' : 'De-encap ⬆️'}`;

    // highlight active node
    document.querySelectorAll('.layer-node').forEach(n => {
        n.classList.remove('active');
        if (parseInt(n.dataset.layer) === layer && n.dataset.side === side) {
            n.classList.add('active');
        }
    });
}

// ── Step messages ──
const senderMsgs = {
    7: "📤 Bắt đầu: dữ liệu người dùng",
    6: "🔐 L6: Mã hóa + định dạng",
    5: "🎛️ L5: Thêm Session ID",
    4: "🔌 L4: Thêm TCP header (port, seq)",
    3: "🌐 L3: Thêm IP header (routing)",
    2: "🔗 L2: Thêm MAC header + FCS → Frame",
    1: "⚡ L1: Chuyển thành bits → truyền đi"
};
const receiverMsgs = {
    1: "📡 L1: Nhận bits từ medium",
    2: "🔍 L2: Kiểm tra MAC + FCS",
    3: "🌐 L3: Bỏ MAC → IP packet",
    4: "🔌 L4: Bỏ IP → TCP segment",
    5: "🎛️ L5: Bỏ TCP → session data",
    6: "🔓 L6: Giải mã presentation",
    7: "📄 L7: Dữ liệu gốc — hoàn tất! ✅"
};

// ── Build full step sequence ──
function buildSteps() {
    const steps = [];
    for (let l = 7; l >= 1; l--) steps.push({ side: 'sender', layer: l });
    for (let l = 1; l <= 7; l++) steps.push({ side: 'receiver', layer: l });
    return steps;
}

let steps = [];
let stepIndex = 0;

function applyStep(index) {
    const s = steps[index];
    currentSide  = s.side;
    currentLayer = s.layer;
    renderPacket(s.side, s.layer);
    moveBall(s.side, s.layer);
    const msg = s.side === 'sender' ? senderMsgs[s.layer] : receiverMsgs[s.layer];
    packetAction.innerText = msg || '';
}

function scheduleNextStep() {
    stepTimer = setTimeout(() => {
        stepIndex++;
        if (stepIndex >= steps.length) {
            // Loop: pause a bit then restart
            loopPauseTimer = setTimeout(() => {
                if (isPlaying) {
                    stepIndex = 0;
                    applyStep(0);
                    scheduleNextStep();
                }
            }, 1800);
        } else {
            applyStep(stepIndex);
            scheduleNextStep();
        }
    }, 1300);
}

function startPlay() {
    clearTimers();
    isPlaying = true;
    steps = buildSteps();
    stepIndex = 0;
    applyStep(0);
    scheduleNextStep();
}

function pausePlay() {
    clearTimers();
    isPlaying = false;
    packetAction.innerText = "⏸️ Đã dừng. Nhấn ▶️ để tiếp tục.";
}

function clearTimers() {
    if (stepTimer) { clearTimeout(stepTimer); stepTimer = null; }
    if (loopPauseTimer) { clearTimeout(loopPauseTimer); loopPauseTimer = null; }
}

function resetAll() {
    clearTimers();
    isPlaying = false;
    currentSide = 'sender'; currentLayer = 7;
    renderPacket('sender', 7);
    requestAnimationFrame(() => moveBall('sender', 7));
    packetAction.innerText = "⚡ Nhấn ▶️ để bắt đầu mô phỏng.";
    layerHint.innerText = "👉 Sender · L7 · Application";
}

// ── Controls ──
document.getElementById('btnPlay').addEventListener('click', startPlay);
document.getElementById('btnPause').addEventListener('click', pausePlay);
document.getElementById('btnReset').addEventListener('click', resetAll);

// Click on a layer node to jump there
document.querySelectorAll('.layer-node').forEach(node => {
    node.addEventListener('click', () => {
        pausePlay();
        const layer = parseInt(node.dataset.layer);
        const side  = node.dataset.side;
        renderPacket(side, layer);
        moveBall(side, layer);
        packetAction.innerText = `👆 Manual: L${layer} (${side})`;
    });
});

// ── Init ──
// Wait for layout then place ball
window.addEventListener('load', () => {
    requestAnimationFrame(() => {
        resetAll();
        // Auto-start
        setTimeout(startPlay, 600);
    });
});