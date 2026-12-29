# SAN practice lab

**Try it: https://san-practice.vercel.app**

Learn storage networking by doing it, in your browser. Type commands on a simulated Brocade-style switch, zone servers to their storage, find a bad port and check a switch after a migration. No equipment and no account needed.

It starts from zero: the first lesson, "From NAS to SAN", explains every part in plain words.

## Labs

1. Your first switch commands
2. Read a switch
3. Zone a host to its storage
4. Give a server a new disk
5. Plan zoning, then configure it
6. Find the port with a problem
7. Check a switch after a migration

Each lab has a three-minute lesson, hints, solutions and a Check button that looks at the result, not at the commands you typed.

## Your progress

Progress is saved in your own browser and is never sent anywhere. It does not follow you to another browser or device, and clearing the site's data removes it.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173.

To run all the tests, install the test browser once with `npx playwright install chromium`, then run `npm run gate`.

## How it is built

- `src/engine`: how the SAN behaves, in plain TypeScript
- `src/cli`: the switch and server commands
- `src/labs` and `src/lessons`: the content, in YAML and Markdown
- `src/ui`: the screens, in React

## Good to know

This is a learning simulator, not a copy of any vendor's software. Check commands against your vendor's guide before you use them on real equipment. All names and addresses in the labs are invented. The project is not connected to Brocade, Broadcom, Cisco, HPE, Synology or PuTTY.

## License

[MIT](LICENSE): you may use, change and share this, also commercially, as long as you keep the license text. To help improve it, read [CONTRIBUTING.md](CONTRIBUTING.md).

[NOTICES.md](NOTICES.md) lists the sources of the command output, and what could not be confirmed.
