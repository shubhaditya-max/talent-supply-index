# Talent Supply Index — P(Hire) Prediction Model

A working demo built for TSI: predicts the probability of successfully filling a role
given its salary budget, city, and function — before the role is ever posted.

## How it works

`P(Hire) = 0.40 × Supply Score + 0.40 × Salary Score + 0.20 × Demand Score`

- **Supply Score** — matching candidate pool vs. the historical minimum needed to fill the role
- **Salary Score** — where the offered budget sits relative to market floor/median pay
- **Demand Score** — how much active competition exists for the same role + city

## Validation

Backtested against 5 real hiring outcomes using public salary and job-posting data
(Glassdoor, AmbitionBox, Naukri, Scaler/upGrad — 2025), achieving 5/5 directional accuracy.
See the accompanying `TSI_Backtest_Extended.xlsx` for the full breakdown, including 10
additional simulated scenarios that stress-test the formula across a wider input range
(clearly labeled as not outcome-verified).

## Live demo

Open `index.html` directly, or visit the deployed link (see repo description / Vercel deployment).

## Status

Unsolicited product demo — built and pitched directly to TSI.


## Interpretation and sharing limits
This weighted score is a prototype heuristic, not a calibrated probability of hire. Five directional outcomes are too few to establish reliability; simulations are not independent validation. Before publishing the workbook, confirm sharing rights and inspect hidden sheets, comments, external links and metadata. A structural workbook check found six visible sheets, no external workbook links, comments or macros, and no obvious credential/email strings. This does not verify ownership or accuracy of its underlying data.

