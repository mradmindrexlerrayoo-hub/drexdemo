const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use(express.static(__dirname));

let wallet = {
    balance: 10000
};

let aviatorRound = {
    id: null,
    status: "ready"
};

const matches = [
    {
        id: 1,
        home: "Manchester City",
        away: "Arsenal",
        odds: { home: 1.85, draw: 3.40, away: 4.20 }
    },
    {
        id: 2,
        home: "Liverpool",
        away: "Chelsea",
        odds: { home: 2.00, draw: 3.20, away: 3.50 }
    }
];

function currentMultiplier(round, now = Date.now()) {
    const elapsed = Math.max(0, (now - round.startedAt) / 1000);
    return {
        elapsed,
        multiplier: Number(Math.exp(elapsed * 0.18).toFixed(2))
    };
}

function getAviatorState(now = Date.now()) {
    if (aviatorRound.status === "active") {
        const current = currentMultiplier(aviatorRound, now);
        if (current.multiplier >= aviatorRound.crashMultiplier) {
            aviatorRound.status = "crashed";
        } else {
            return {
                id: aviatorRound.id,
                status: "active",
                stake: aviatorRound.stake,
                startedAt: aviatorRound.startedAt,
                ...current
            };
        }
    }

    if (aviatorRound.status === "crashed") {
        return {
            id: aviatorRound.id,
            status: "crashed",
            stake: aviatorRound.stake,
            crashMultiplier: aviatorRound.crashMultiplier,
            multiplier: aviatorRound.crashMultiplier
        };
    }

    if (aviatorRound.status === "cashed_out") {
        return {
            id: aviatorRound.id,
            status: "cashed_out",
            stake: aviatorRound.stake,
            multiplier: aviatorRound.multiplier,
            payout: aviatorRound.payout
        };
    }

    return { status: "ready", multiplier: 1, elapsed: 0 };
}

// Homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// Demo wallet
app.get("/api/wallet", (req, res) => {
    res.json(wallet);
});

// Demo matches
app.get("/api/matches", (req, res) => {
    res.json(matches);
});

app.post("/api/bet", (req, res) => {
    const stake = Number(req.body?.stake);
    const odds = Number(req.body?.odds);
    const match = typeof req.body?.match === "string" ? req.body.match : "";
    const outcome = typeof req.body?.outcome === "string" ? req.body.outcome : "";

    if (!match || !outcome) {
        return res.status(400).json({ error: "Select a match outcome." });
    }

    if (!Number.isFinite(stake) || !Number.isInteger(stake) || stake <= 0) {
        return res.status(400).json({ error: "Enter a valid whole-number stake." });
    }

    const selectedMatch = matches.find(item =>
        `${item.home} vs ${item.away}` === match
    );
    const outcomeKey = outcome.toLowerCase();
    const validOdds = selectedMatch?.odds?.[outcomeKey];

    if (!selectedMatch || !validOdds || odds !== validOdds) {
        return res.status(400).json({ error: "Invalid match selection." });
    }

    if (stake > wallet.balance) {
        return res.status(400).json({ error: "Insufficient demo balance." });
    }

    wallet.balance -= stake;

    return res.json({
        balance: wallet.balance,
        potentialReturn: Number((stake * odds).toFixed(2)),
        bet: { match, outcome, odds, stake }
    });
});

app.get("/api/aviator/state", (req, res) => {
    res.json(getAviatorState());
});

app.post("/api/aviator/start", (req, res) => {
    const stake = Number(req.body?.stake);

    if (!Number.isInteger(stake) || stake <= 0) {
        return res.status(400).json({ error: "Enter a whole-number virtual stake." });
    }

    if (aviatorRound.status === "active") {
        const state = getAviatorState();
        if (state.status === "active") {
            return res.status(409).json({ error: "A flight is already in progress." });
        }
    }

    if (stake > wallet.balance) {
        return res.status(400).json({ error: "Insufficient virtual credits." });
    }

    wallet.balance -= stake;
    aviatorRound = {
        id: Date.now(),
        status: "active",
        stake,
        startedAt: Date.now(),
        crashMultiplier: Number((1.1 + Math.random() * 5.9).toFixed(2))
    };

    return res.json({
        ...getAviatorState(),
        balance: wallet.balance
    });
});

app.post("/api/aviator/cashout", (req, res) => {
    if (aviatorRound.status !== "active") {
        return res.status(409).json({ error: "There is no active flight to cash out." });
    }

    const state = getAviatorState();
    if (state.status !== "active") {
        return res.status(409).json({ error: "The flight ended before cash out." });
    }

    const payout = Math.floor(aviatorRound.stake * state.multiplier);
    wallet.balance += payout;
    aviatorRound = {
        ...aviatorRound,
        status: "cashed_out",
        multiplier: state.multiplier,
        payout
    };

    return res.json({
        ...getAviatorState(),
        balance: wallet.balance
    });
});

app.post("/api/wallet/reset", (req, res) => {
    if (aviatorRound.status === "active" && getAviatorState().status === "active") {
        return res.status(409).json({ error: "Finish the active flight before resetting credits." });
    }
    wallet.balance = 10000;
    res.json(wallet);
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(
        `DrexDemo Betting running at http://localhost:${PORT}`
    );
});
