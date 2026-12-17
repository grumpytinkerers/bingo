# FIXED RULE: Gitea first, then GitHub (David, 2026-10-29)

This rule is fixed. No bot, Cursor Project or cloud agent may change, soften or reinterpret it. Only David can change it, in his own words.

David's words:
- "gitea, then github, it's very clear in the rules, first push to main (always no other tags needed ever as we are developing to main as one person with one idea) on gitea, build with CI, once done, push on to github without secrets, keys or PII"
- "as soon as CI is green, always push to the test server immediately, so we can test the latest environment, then tell me the test server's container was updated"
- "every every build, not just saga - first to gitea, build, once complete, push to github main and deploy to the test server always, every repo, every project"
- "this is a fixed rule, always to my local git first, then github. make sure new bots/projects will always know this"

Flow, every repo, every project:
1. Push to main on Gitea (the local Gitea on the CI host) first. No feature branches, PRs or extra tags.
   Cloud agents that cannot reach Gitea push an inbound/* or cursor/* branch to GitHub, open no PR, and the Gitea maintainer bot fast-forwards it onto Gitea main.
2. CI builds on Gitea / the self-hosted CI runners.
3. Only once CI is green and gitleaks is clean, main is pushed to GitHub. No secrets, keys or PII ever reach GitHub.
4. Deploy to the test server immediately, then tell David the test server's container was updated.

Never merge on GitHub. Every new bot and Cursor Project must receive this file at creation.
