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

app.post("/api/wallet/reset", (req, res) => {
    wallet.balance = 10000;
    res.json(wallet);
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(
        `DrexDemo Betting running at http://localhost:${PORT}`
    );
});
