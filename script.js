const STARTING_BALANCE = 10000;
const money = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 2 });

let balance = STARTING_BALANCE;
let selected = null;
let aviatorState = { status: "ready", multiplier: 1, elapsed: 0 };
let aviatorPoll = null;
let chartAnimation = 0;

const balanceElement = document.getElementById("balance");
const matchContainer = document.getElementById("matches");
const flightCanvas = document.getElementById("flight-chart");
const flightContext = flightCanvas.getContext("2d");

async function requestJson(url, options = {}) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) {
        const error = new Error(result.error || "Something went wrong.");
        error.status = response.status;
        throw error;
    }
    return result;
}

function updateBalance() {
    balanceElement.textContent = `KSh ${money.format(balance)}`;
    updateSportsReturn();
    updateFlightReturn();
}

function showMessage(text, isError = false) {
    const message = document.getElementById("message");
    message.textContent = text;
    message.className = `sports-message${text ? (isError ? " error" : " success") : ""}`;
}

async function loadWallet() {
    try {
        const wallet = await requestJson("/api/wallet");
        balance = wallet.balance;
        updateBalance();
    } catch (error) {
        showMessage(error.message, true);
    }
}

async function loadMatches() {
    matchContainer.setAttribute("aria-busy", "true");
    try {
        const matches = await requestJson("/api/matches");
        matchContainer.replaceChildren();

        matches.forEach((match, index) => {
            const card = document.createElement("article");
            card.className = "match";

            const header = document.createElement("div");
            header.className = "match-header";
            header.innerHTML = `<span class="match-league"><i class="league-dot"></i> DEMO PREMIER LEAGUE</span><span class="match-time">TODAY · ${18 + index}:30</span>`;
            card.appendChild(header);

            const teams = document.createElement("div");
            teams.className = "teams";
            teams.innerHTML = `<span class="team"><span class="team-badge">${escapeHtml(match.home.slice(0, 2).toUpperCase())}</span>${escapeHtml(match.home)}</span><span class="versus">VS</span><span class="team">${escapeHtml(match.away)}<span class="team-badge">${escapeHtml(match.away.slice(0, 2).toUpperCase())}</span></span>`;
            card.appendChild(teams);

            const odds = document.createElement("div");
            odds.className = "odds";
            [
                ["Home", match.odds.home],
                ["Draw", match.odds.draw],
                ["Away", match.odds.away]
            ].forEach(([outcome, value]) => {
                const button = document.createElement("button");
                button.type = "button";
                button.innerHTML = `${outcome}<span>${Number(value).toFixed(2)}</span>`;
                button.addEventListener("click", () => selectBet(match, outcome, Number(value), button));
                odds.appendChild(button);
            });
            card.appendChild(odds);
            matchContainer.appendChild(card);
        });
    } catch {
        matchContainer.innerHTML = '<p class="empty-matches">Matches could not be loaded. Please refresh.</p>';
    } finally {
        matchContainer.removeAttribute("aria-busy");
    }
}

function escapeHtml(text) {
    const element = document.createElement("span");
    element.textContent = text;
    return element.innerHTML;
}

function selectBet(match, outcome, odds, button) {
    selected = { match: `${match.home} vs ${match.away}`, outcome, odds };
    document.querySelectorAll(".odds button").forEach(item => item.classList.remove("selected"));
    button.classList.add("selected");
    document.getElementById("selection").innerHTML =
        `<strong>${escapeHtml(selected.match)}</strong><span>${outcome} @ ${odds.toFixed(2)}</span>`;
    showMessage("");
    updateSportsReturn();
}

function getSportsStake() {
    return Number(document.getElementById("stake").value);
}

function updateSportsReturn() {
    const stake = getSportsStake();
    document.getElementById("sports-return").textContent =
        selected && Number.isInteger(stake) && stake > 0
            ? `KSh ${money.format(stake * selected.odds)}`
            : "KSh 0";
}

async function placeBet() {
    const stake = getSportsStake();
    if (!selected) return showMessage("Choose a match outcome first.", true);
    if (!Number.isInteger(stake) || stake <= 0) return showMessage("Enter a whole-number virtual stake.", true);
    if (stake > balance) return showMessage("Not enough virtual credits. Reset your balance to keep playing.", true);

    const button = document.getElementById("place-bet");
    button.disabled = true;
    try {
        const result = await requestJson("/api/bet", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...selected, stake })
        });
        balance = result.balance;
        updateBalance();
        showMessage(`Demo pick placed. Potential return: KSh ${money.format(result.potentialReturn)}. No real money involved.`);
        document.getElementById("stake").value = "";
        document.getElementById("sports-return").textContent = "KSh 0";
        document.getElementById("selection").textContent = "Choose another outcome to make a demo pick.";
        document.querySelectorAll(".odds button").forEach(item => item.classList.remove("selected"));
        selected = null;
    } catch (error) {
        showMessage(error.message, true);
    } finally {
        button.disabled = false;
    }
}

function getFlightStake() {
    return Number(document.getElementById("aviator-stake").value);
}

function updateFlightReturn() {
    const stake = getFlightStake();
    const multiplier = aviatorState.multiplier || 1;
    const amount = aviatorState.status === "active" && Number.isInteger(stake) && stake > 0
        ? Math.floor(stake * multiplier)
        : 0;
    document.getElementById("flight-return").textContent = `KSh ${money.format(amount)}`;
}

function setFlightMessage(text, type = "") {
    const message = document.getElementById("flight-message");
    message.textContent = text;
    message.className = `flight-message${type ? ` ${type}` : ""}`;
}

function renderFlight(state, announce = false) {
    const wasActive = aviatorState.status === "active";
    aviatorState = { ...aviatorState, ...state };
    const { status, multiplier = 1, elapsed = 0 } = aviatorState;
    const stage = document.getElementById("flight-stage");
    const roundInfo = document.querySelector(".round-info");
    const button = document.getElementById("flight-button");
    const caption = document.getElementById("flight-caption");

    document.getElementById("flight-multiplier").innerHTML =
        `${Number(multiplier).toFixed(2)}<span>x</span>`;
    document.getElementById("round-status").textContent =
        status === "active" ? "FLIGHT IN PROGRESS" :
            status === "crashed" ? `FLIGHT ENDED · ${Number(state.crashMultiplier || multiplier).toFixed(2)}x` :
                "READY FOR TAKEOFF";
    roundInfo.classList.toggle("active", status === "active");
    roundInfo.classList.toggle("crashed", status === "crashed");
    stage.classList.toggle("crashed", status === "crashed");
    caption.textContent = status === "active" ? "CASH OUT BEFORE THE FLIGHT ENDS" :
        status === "crashed" ? "BETTER LUCK ON THE NEXT FLIGHT" : "PLACE A VIRTUAL STAKE TO START";

    button.classList.toggle("cashing", status === "active");
    button.textContent = status === "active"
        ? `CASH OUT · ${Number(multiplier).toFixed(2)}x`
        : status === "starting" ? "TAKING OFF…" : "START FLIGHT";
    button.disabled = status === "starting";
    document.getElementById("aviator-stake").disabled = status === "active" || status === "starting";
    document.querySelectorAll(".stake-adjust, .stake-presets button").forEach(control => {
        control.disabled = status === "active" || status === "starting";
    });

    if (status === "active") {
        aviatorState.syncedAt = Date.now();
        if (!wasActive) setFlightMessage("Flight is live. Cash out whenever you like.", "");
        startChart();
        startPolling();
    } else {
        stopPolling();
        drawChart(status === "crashed" ? 1 : 0, status === "crashed");
        if (status === "crashed" && announce) {
            setFlightMessage(`Flight ended at ${Number(state.crashMultiplier || multiplier).toFixed(2)}x. Your virtual stake was used.`, "error");
            addHistory(Number(state.crashMultiplier || multiplier), false);
        }
    }

    if (status === "cashed_out" && announce) {
        setFlightMessage(`Nice flight! KSh ${money.format(state.payout)} virtual credits returned.`, "success");
        addHistory(Number(multiplier), true);
    }

    updateFlightReturn();
}

function startPolling() {
    if (aviatorPoll) return;
    aviatorPoll = window.setInterval(async () => {
        try {
            const state = await requestJson("/api/aviator/state");
            renderFlight(state, state.status === "crashed" && aviatorState.status === "active");
        } catch (error) {
            setFlightMessage(error.message, "error");
            stopPolling();
        }
    }, 180);
}

function stopPolling() {
    if (aviatorPoll) window.clearInterval(aviatorPoll);
    aviatorPoll = null;
}

async function flightAction() {
    if (aviatorState.status === "active") {
        const button = document.getElementById("flight-button");
        button.disabled = true;
        try {
            const result = await requestJson("/api/aviator/cashout", { method: "POST" });
            balance = result.balance;
            updateBalance();
            renderFlight(result, true);
        } catch (error) {
            if (error.status === 409) {
                // Refresh game status after a late cash-out request.
                const state = await requestJson("/api/aviator/state");
                renderFlight(state, true);
            } else {
                setFlightMessage(error.message, "error");
            }
        } finally {
            button.disabled = false;
        }
        return;
    }

    const stake = getFlightStake();
    if (!Number.isInteger(stake) || stake <= 0) return setFlightMessage("Enter a whole-number virtual stake.", "error");
    if (stake > balance) return setFlightMessage("Not enough virtual credits. Reset your balance to play again.", "error");

    renderFlight({ status: "starting" });
    try {
        const result = await requestJson("/api/aviator/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stake })
        });
        balance = result.balance;
        updateBalance();
        renderFlight(result);
    } catch (error) {
        const state = await requestJson("/api/aviator/state").catch(() => null);
        if (state?.status === "active") renderFlight(state);
        else renderFlight({ status: "ready" });
        setFlightMessage(error.message, "error");
    }
}

function addHistory(multiplier, won) {
    const list = document.getElementById("flight-history");
    const empty = list.querySelector(".history-empty");
    if (empty) empty.remove();
    const pill = document.createElement("span");
    pill.className = `history-pill${won ? "" : " low"}`;
    pill.textContent = `${multiplier.toFixed(2)}x`;
    list.prepend(pill);
    while (list.children.length > 10) list.lastElementChild.remove();
}

function drawChart(elapsed = 0, crashed = false) {
    const rect = flightCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = window.devicePixelRatio || 1;
    const canvasWidth = Math.round(rect.width * ratio);
    const canvasHeight = Math.round(rect.height * ratio);
    if (flightCanvas.width !== canvasWidth || flightCanvas.height !== canvasHeight) {
        flightCanvas.width = canvasWidth;
        flightCanvas.height = canvasHeight;
    }
    const ctx = flightContext;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const width = rect.width;
    const height = rect.height;
    const pad = { left: 18, right: 28, top: 24, bottom: 18 };
    const chartWidth = width - pad.left - pad.right;
    const chartHeight = height - pad.top - pad.bottom;
    const progress = elapsed === 0 ? 1 : Math.min(1, Math.max(0, elapsed / 8));
    const endX = pad.left + chartWidth * (.12 + progress * .86);
    const points = [];
    const samples = 44;
    for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        if (t > progress) break;
        const x = pad.left + chartWidth * (.12 + t * .86);
        const curve = Math.pow(t, 1.65);
        const y = pad.top + chartHeight * (.88 - curve * .82);
        points.push({ x, y });
    }
    if (!points.length) points.push({ x: pad.left + chartWidth * .12, y: pad.top + chartHeight * .88 });
    const color = crashed ? "#ff6e79" : "#b9f66b";
    const gradient = ctx.createLinearGradient(0, pad.top, 0, height);
    gradient.addColorStop(0, crashed ? "rgba(255,110,121,.16)" : "rgba(185,246,107,.17)");
    gradient.addColorStop(1, "rgba(185,246,107,0)");
    ctx.beginPath();
    ctx.moveTo(points[0].x, height);
    points.forEach(point => ctx.lineTo(point.x, point.y));
    ctx.lineTo(points[points.length - 1].x, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    const endpoint = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(endpoint.x, endpoint.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (aviatorState.status === "active" || aviatorState.status === "starting") {
        ctx.font = "19px sans-serif";
        ctx.fillText("✈", Math.min(endX + 5, width - 34), Math.max(endpoint.y - 6, 24));
    }
}

function startChart() {
    if (chartAnimation) return;
    const animate = () => {
        if (aviatorState.status !== "active") {
            chartAnimation = 0;
            return;
        }
        const elapsed = aviatorState.elapsed + (Date.now() - (aviatorState.syncedAt || Date.now())) / 1000;
        const multiplier = Math.exp(elapsed * 0.18);
        aviatorState.multiplier = multiplier;
        aviatorState.elapsed = elapsed;
        aviatorState.syncedAt = Date.now();
        document.getElementById("flight-multiplier").innerHTML =
            `${multiplier.toFixed(2)}<span>x</span>`;
        document.getElementById("flight-button").textContent = `CASH OUT · ${multiplier.toFixed(2)}x`;
        updateFlightReturn();
        drawChart(elapsed);
        chartAnimation = window.requestAnimationFrame(animate);
    };
    aviatorState.syncedAt = Date.now();
    chartAnimation = window.requestAnimationFrame(animate);
}

document.getElementById("flight-button").addEventListener("click", flightAction);
document.getElementById("place-bet").addEventListener("click", placeBet);
document.getElementById("stake").addEventListener("input", updateSportsReturn);
document.getElementById("aviator-stake").addEventListener("input", updateFlightReturn);

document.querySelectorAll("[data-stake]").forEach(button => {
    button.addEventListener("click", () => {
        document.getElementById("aviator-stake").value = button.dataset.stake;
        updateFlightReturn();
    });
});
document.querySelectorAll("[data-adjust]").forEach(button => {
    button.addEventListener("click", () => {
        const input = document.getElementById("aviator-stake");
        input.value = Math.max(1, getFlightStake() + Number(button.dataset.adjust));
        updateFlightReturn();
    });
});

document.getElementById("reset-wallet").addEventListener("click", async () => {
    try {
        const wallet = await requestJson("/api/wallet/reset", { method: "POST" });
        balance = wallet.balance;
        updateBalance();
        showMessage("Virtual credits reset to KSh 10,000.");
        setFlightMessage("Virtual credits reset. Ready for another flight.");
    } catch (error) {
        showMessage(error.message, true);
    }
});

window.addEventListener("resize", () => {
    if (aviatorState.status === "active") drawChart(aviatorState.elapsed);
    else drawChart(0, aviatorState.status === "crashed");
});

async function initialize() {
    updateBalance();
    drawChart();
    await Promise.all([loadWallet(), loadMatches()]);
    try {
        const state = await requestJson("/api/aviator/state");
        renderFlight(state, state.status === "crashed");
    } catch (error) {
        setFlightMessage(error.message, "error");
    }
}

initialize();
