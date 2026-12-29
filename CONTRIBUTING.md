# Contributing

Fixes, new labs and better explanations are welcome.

1. Fork the repository and make a branch.
2. Make one change at a time.
3. Run `npm run gate`. It must pass.
4. Open a pull request that says what changed and why.

## Rules for labs and lessons

- Invent every name, address and WWN. Never use data from a real company or a real switch.
- Do not invent command output. Name your source in [NOTICES.md](NOTICES.md), or say there that it is not confirmed.
- Checks look at the result, not at the commands. A failed check says what is wrong, without giving the command away.
- Keep a step to one idea and at most 80 words, and a lesson to at most 400.

## Rules for code

- Ask in an issue before you add a package. Every package is code that runs on the site.
- Do not load anything from another website. The security headers in `vercel.json` block it.
- Do not add tracking, or send what a visitor types anywhere.

## Security problems

Do not open a public issue. Use **Report a vulnerability** on the repository's Security tab.
