# DevSecOps / Release evidence gate

A focused, dependency-free policy evaluator for supplied npm dependency audit and GitHub CI evidence. This replaces the original enterprise-platform concept with a useful defensive release-review tool. It does not scan code, targets, containers or networks, and never performs a release.

## Browser workspace
Run `python -m http.server 8000` from the repository root and open http://localhost:8000. Import the two JSON reports, set a full expected Git commit SHA, high/critical severity limits, and exact required job names. Evaluate and export an aggregate decision. The synthetic example is explicitly labeled and discarded when real evidence is imported. Files are processed locally; no account, storage, backend or network calls.

## CLI workflow
With Node 22+ in your own authorized workspace, obtain a complete npm audit version 2 JSON report from `npm audit --json` (npm can exit nonzero when findings exist). Review the report before using it. Obtain the completed workflow run report using GitHub CLI, for example `gh run view RUN_ID --json headSha,status,conclusion,jobs`. Use the actual run ID for the expected commit and replace the placeholder SHA and job names in policy.example.json; save your policy separately as policy.json. Do not commit private report files or credentials.

```sh
node gate-cli.cjs npm-audit.json ci-run.json policy.json
```

Use `-` in place of an absent audit or CI report. The CLI prints JSON; exit 0 = meets selected criteria, 1 = policy failed, 2 = insufficient or invalid evidence. Malformed JSON is an input error, not a successful zero-vulnerability scan.

## Interpretation
- Validate npm audit version 2, its severity counts and agreement between metadata and package entries. Count affected package entries, not individual advisories. Compare only high and critical severities to explicit limits; other severities remain in the summary.
- Validate CI run evidence against the expected commit. Require completed, successful overall run and exact required job names, each uniquely matched and successful. Missing, ambiguous or unfinished jobs are unknown; unsuccessful completed jobs fail.
- Failure takes precedence over unknown; neither is a pass. Default policy values are suggestions, not a security standard.
- Reports are not authenticated. The gate cannot prove that an npm report is fresh, covers all dependencies, originated from the expected commit, or was not modified. A pass is not a certification of release safety. Use independently trusted CI evidence and additional reviews as appropriate.
- Export includes policy values (including expected commit and required job names) and aggregate findings, not package names or original report payloads. Treat these summaries as potentially sensitive.

## Tests
```sh
node --test tests/*.test.cjs
npm install --no-save --ignore-scripts playwright@1.64.0
npx playwright install chromium
node tests/browser.cjs
```
CI runs unit and Chromium tests with synthetic fixtures. Browser tests cover input errors, no synthetic/real mixing, policy changes, exports, clear/reset, keyboard interaction, five viewport widths, and network isolation. Hosted and rendered visual QA are separate release requirements.

## Design
Approved signal-red editorial concept: black #111111, concrete #E7E5DF, signal red #DE432E for display emphasis on dark surfaces, accessible action red #A82C1C on light surfaces, paper #F8F7F3, ink #151515. Use bold system sans and monospace labels, hard-edge panels and architectural layers. Hero evidence board is an isolated synthetic scenario driven by the same policy evaluator; it never populates user evidence. Outcome colors and labels reflect real pass/fail/unknown checks. Finite entrance animations, bounded pointer tilt on fine pointers, no continuous animation, and reduced-motion support. No invented uptime, performance, compliance, signed commit, or scanner metrics. Navigation opens real workspace sections; no sign-in or pricing placeholders. CI captures desktop and mobile screenshots for visual review.

## Scope
The earlier description of a Next.js, Go and Kubernetes enterprise SAST/DAST platform was conceptual and is not implemented. Future extensions should use documented report formats and explicit evidence checks rather than unsupported scanner claims.
