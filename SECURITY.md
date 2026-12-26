# Security

## What matters most here

- Reading a sealed call before its opening time.
- Changing a call, a question or a rule after closing without the check page noticing.
- Taking someone else's seat, or seeing a room without its link.
- Getting a program other than the ones in `runners/` onto Daytona or Instabox.

## Reporting

Please don't open a public issue for any of these. Use **Security**, then **Report a vulnerability** in this repo. If that button isn't there, open an issue that says only that you have something to report, with no details.

## Known limits

These are choices, not holes. The [README](README.md#what-the-proof-covers) lists them with reasons.

- Enough drand operators acting together could open envelopes early.
- A seat is a secret kept in one browser. Whoever has that browser has the seat.
- We serve the page, so a tampered page could leak a call before sealing it. The command-line check runs without the page, and finds changes made after closing.

Only the latest version on `main` gets fixes.
