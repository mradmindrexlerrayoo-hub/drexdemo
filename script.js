let balance = 10000;
let selected = null;
let betting = false;

async function loadWallet() {
    try {
        const response = await fetch("/api/wallet");
        if (!response.ok) throw new Error("Could not load wallet");
        const wallet = await response.json();
        balance = wallet.balance;
        updateBalance();
    } catch (error) {
        showMessage(error.message, true);
    }
}

async function loadMatches() {
    const container = document.getElementById("matches");
    container.setAttribute("aria-busy", "true");

    try {
        const response = await fetch("/api/matches");
        if (!response.ok) throw new Error("Could not load matches");
        const matches = await response.json();
        container.replaceChildren();

        matches.forEach(match => {
            const card = document.createElement("article");
            card.className = "match";

            const teams = document.createElement("div");
            teams.className = "teams";
            teams.textContent = `${match.home} vs ${match.away}`;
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
                button.textContent = `${outcome.toUpperCase()} ${value.toFixed(2)}`;
                button.addEventListener("click", () => selectBet(
                    `${match.home} vs ${match.away}`,
                    outcome,
                    value,
                    button
                ));
                odds.appendChild(button);
            });

            card.appendChild(odds);
            container.appendChild(card);
        });
    } catch (error) {
        container.innerHTML = '<p class="error">Matches could not be loaded. Please refresh.</p>';
    } finally {
        container.removeAttribute("aria-busy");
    }
}

function selectBet(match, outcome, odds, button) {
    selected = { match, outcome, odds };
    document.querySelectorAll(".odds button").forEach(item => item.classList.remove("selected"));
    button.classList.add("selected");
    document.getElementById("selection").innerHTML =
        `<strong>${match}</strong><span>${outcome} @ ${odds.toFixed(2)}</span>`;
    showMessage("");
}

function updateBalance() {
    document.getElementById("balance").innerText =
        "KSh " + balance.toLocaleString("en-KE");
}

async function placeBet() {
    const stake = Number(
        document.getElementById("stake").value
    );

    if (!selected) {
        showMessage("Select a match first.", true);
        return;
    }

    if (!Number.isFinite(stake) || stake <= 0 ||
        !Number.isInteger(stake)) {
        showMessage("Enter a valid whole-number stake.", true);
        return;
    }

    if (stake > balance) {
        showMessage("Insufficient demo balance.", true);
        return;
    }

    betting = true;
    document.getElementById("place-bet").disabled = true;

    try {
        const response = await fetch("/api/bet", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...selected, stake })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);

        balance = result.balance;
        updateBalance();
        showMessage(
            `Demo bet placed! Potential return: KSh ${result.potentialReturn.toLocaleString("en-KE", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            })}. No real money involved.`,
            false
        );
        document.getElementById("stake").value = "";
        selected = null;
        document.querySelectorAll(".odds button").forEach(item => item.classList.remove("selected"));
        document.getElementById("selection").innerText = "Select another match outcome.";
    } catch (error) {
        showMessage(error.message, true);
    } finally {
        betting = false;
        document.getElementById("place-bet").disabled = false;
    }
}

function showMessage(text, isError = false) {
    const message = document.getElementById("message");
    message.textContent = text;
    message.className = isError ? "error" : "success";
}

document.getElementById("reset-wallet").addEventListener("click", async () => {
    try {
        const response = await fetch("/api/wallet/reset", { method: "POST" });
        if (!response.ok) throw new Error("Could not reset balance");
        const wallet = await response.json();
        balance = wallet.balance;
        updateBalance();
        showMessage("Virtual balance reset to KSh 10,000.");
    } catch (error) {
        showMessage(error.message, true);
    }
});

loadWallet();
loadMatches();
