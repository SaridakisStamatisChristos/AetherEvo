# v1.0 release qualification

Scope: stable local research laboratory for seven bounded domains. No unrestricted algorithm invention, physical-plant safety guarantee, remote multi-user service, distributed workers, or novel/SOTA result is asserted.

Gates:
- Historical evidence replay and full existing tests on Node 22 Ubuntu and Windows.
- Release campaign: all seven domains and negative control; serial/parallel byte-identical persisted job records; pause/resume; export correctness and rejection of forged qualified flags and out-of-scope contracts.
- Local HTTP integration: token/origin/size validation, restart and pause/resume.
- Real Chromium browser workflow: create, run, monitor, offline workstation download, filter, lineage, executable export and report. Playwright pinned for CI qualification only.
- Public SDK root import and documentation.
- Maintain existing archive schemas; preserve failed experiments; do not overwrite immutable records.

Release status is determined by CI on the exact candidate commit, not by this checklist. Browser automation covers Chromium on Ubuntu 24.04, not every browser or operating system. SDK input is trusted local JavaScript; JSON archives are validated, not authenticated. Resource reservations are logical, not physical quotas. Runtime benchmarks are smoke measurements with mixed all-in results. The project is MIT-licensed. The npm package remains private (not published to npm).

## Qualified release candidate

Commit `7f401185b87342da353ffee3f7b19072f6cb865b` passed all three jobs in [push run 49404945573](https://github.com/SaridakisStamatisChristos/AetherEvo/actions/runs/49404945573) and [PR run 49404956749](https://github.com/SaridakisStamatisChristos/AetherEvo/actions/runs/49404956749): Ubuntu, Windows, and Chromium on Ubuntu 24.04. The stable-version promotion changes license and release metadata/documentation only; the stable head is independently subject to the same CI gates.
