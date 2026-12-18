let balance = 10000;
let selected = null;

async function loadWallet() {
    const response = await fetch("/api/wallet");
    const wallet = await response.json();

    balance = wallet.balance;
    updateBalance();
}

async function loadMatches() {
    const response = await fetch("/api/matches");
    const matches = await response.json();

    const container = document.getElementById("matches");

    container.innerHTML = "";

    matches.forEach(match => {
        container.innerHTML += `
            <div class="match">

                <div class="teams">
                    ${match.home} vs ${match.away}
                </div>

                <div class="odds">

                    <button onclick="selectBet(
                        '${match.home} vs ${match.away}',
                        'Home',
                        ${match.odds.home}
                    )">
                        HOME ${match.odds.home}
                    </button>

                    <button onclick="selectBet(
                        '${match.home} vs ${match.away}',
                        'Draw',
                        ${match.odds.draw}
                    )">
                        DRAW ${match.odds.draw}
                    </button>

                    <button onclick="selectBet(
                        '${match.home} vs ${match.away}',
                        'Away',
                        ${match.odds.away}
                    )">
                        AWAY ${match.odds.away}
                    </button>

                </div>

            </div>
        `;
    });
}

function selectBet(match, outcome, odds) {
    selected = { match, outcome, odds };

    document.getElementById("selection").innerHTML =
        `${match}<br>${outcome} @ ${odds}`;
}

function updateBalance() {
    document.getElementById("balance").innerText =
        "KSh " + balance.toLocaleString();
}

function placeBet() {
    const stake = Number(
        document.getElementById("stake").value
    );

    const message = document.getElementById("message");

    if (!selected) {
        message.innerText = "Select a match first.";
        return;
    }

    if (!Number.isFinite(stake) || stake <= 0 ||
        !Number.isInteger(stake)) {
        message.innerText = "Enter a valid whole-number stake.";
        return;
    }

    if (stake > balance) {
        message.innerText = "Insufficient demo balance.";
        return;
    }

    balance -= stake;

    const potentialReturn = stake * selected.odds;

    updateBalance();

    message.innerText =
        `Demo bet placed! Potential return: KSh ${
            potentialReturn.toFixed(2)
        }. No real money involved.`;

    selected = null;

    document.getElementById("selection").innerText =
        "Select another match outcome.";
}

loadWallet();
loadMatches();
