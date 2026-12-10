# Security Policy

Karvi stores business records, prices and contact details on the device. We take reports about anything that could expose or corrupt that data seriously.

## Supported Versions

Karvi has not published a stable release yet. Until it does, security fixes are made on the `main` branch and shipped in the next release.

After the first stable release, fixes target the latest stable release. Older releases do not receive fixes.

| Version                     | Supported |
| --------------------------- | --------- |
| Latest stable release       | Yes       |
| Latest `staging` pre-release | Best effort |
| Older releases              | No        |

## Reporting a Vulnerability

**Please do not report security vulnerabilities in public issues, pull requests or discussions.**

Report them privately through GitHub:

1. Open the [Security tab](https://github.com/BrixtonLabs/karvi-pos/security) of this repository.
2. Choose **Report a vulnerability**.
3. Fill in the form. Only the maintainers can see it.

If the **Report a vulnerability** button is not shown, private vulnerability reporting has not been enabled yet. In that case, open an issue that only says you have a security report and asks a maintainer to contact you. Do not include any details of the vulnerability in that issue.

## What to Include

- A description of the vulnerability and its impact, for example which data could be read, changed or lost.
- Steps to reproduce it, or a proof of concept.
- The Karvi version, release tag or commit you tested.
- The device, operating system and version.
- Any suggested fix, if you have one.

## What Happens Next

1. A maintainer acknowledges the report and may ask follow-up questions in the private advisory.
2. The maintainers confirm whether it is a vulnerability and how severe it is.
3. A fix is prepared privately and released.
4. A GitHub security advisory is published after the fix is available. You are credited unless you ask not to be.

Karvi is maintained by a small team, so there is no guaranteed response time. We aim to respond as quickly as we can.

## Responsible Disclosure

- Give the maintainers a reasonable amount of time to fix the issue before sharing it publicly.
- Only test against your own devices and data.
- Do not access, change or delete other people's data.
