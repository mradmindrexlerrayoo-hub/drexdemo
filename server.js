const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

app.use(express.static(
    path.join(__dirname, "../public")
));

let wallet = {
    balance: 10000
};

// Homepage
app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "../public/index.html")
    );
});

// Demo wallet
app.get("/api/wallet", (req, res) => {
    res.json(wallet);
});

// Demo matches
app.get("/api/matches", (req, res) => {
    res.json([
        {
            id: 1,
            home: "Manchester City",
            away: "Arsenal",
            odds: {
                home: 1.85,
                draw: 3.40,
                away: 4.20
            }
        },
        {
            id: 2,
            home: "Liverpool",
            away: "Chelsea",
            odds: {
                home: 2.00,
                draw: 3.20,
                away: 3.50
            }
        }
    ]);
});

app.listen(PORT, () => {
    console.log(
        `DrexDemo Betting running at http://localhost:${PORT}`
    );
});
