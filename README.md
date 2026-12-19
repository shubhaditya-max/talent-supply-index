# Talent Supply Index — hiring feasibility prototype

A browser-based product prototype for exploring how salary budget, location and job function could affect the difficulty of filling a role. It combines supply, salary and demand inputs into a transparent weighted score.

## Scoring approach

`Score = 0.40 × Supply Score + 0.40 × Salary Score + 0.20 × Demand Score`

- Supply: candidate-pool assumptions relative to a hiring threshold.
- Salary: offered budget relative to the assumed market range.
- Demand: competing hiring activity for the role and location.

The interface uses the label `P(Hire)`, but this is a heuristic score, **not a calibrated probability or a validated prediction of hiring success**. It should support exploration, not automate decisions about candidates.

## Evaluation material

`TSI_Backtest_Extended.xlsx` contains five reported historical examples and ten simulated scenarios. The examples are illustrative: a five-case directional match is not evidence of general accuracy, and simulated cases are not independent validation. The underlying outcome claims and source data were not independently verified during the publication review.

Workbook inspection found six visible sheets and no workbook external links, comments or macros. The repository owner confirmed permission to publish the included material. This confirmation does not validate the dataset's accuracy or the model's predictive performance.

## Run the demo

Open `index.html` in a browser. No backend credentials are required. Fonts or other external assets referenced by the page may require internet access.

## Project scope

Built as an unsolicited product demonstration for Talent Supply Index. This repository presents the prototype and its assumptions; it does not claim an endorsed partnership, production deployment, or measured hiring improvement.

See PUBLICATION-REVIEW.md for the review scope and remaining limitations.
