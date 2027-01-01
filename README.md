# Automatio for PRTG

[![CI](https://github.com/automatio-co/automatio-prtg/actions/workflows/ci.yml/badge.svg)](https://github.com/automatio-co/automatio-prtg/actions/workflows/ci.yml)

A custom notification for [PRTG Network Monitor](https://www.paessler.com/prtg). When a sensor goes down, it hands the problem to an AI agent at [automatio.ai](https://automatio.ai), a large language model with a web search. The agent looks through documentation, release notes and the knowledge base of Paessler, and its answer, the likely cause and the steps to check, appears in the **Comments** of the sensor a few minutes later.

![Comments of a sensor with the answer](docs/comments.png)

The picture comes from the test below: PRTG is real, and the answer is one the agent wrote, played back.

One PowerShell script, nothing else to install.

**What leaves your server:** name, type, state and message of the sensor, its last values and the time it was last up, sent to automatio.ai. The name of the device is left out. IP addresses, host names, user names, passwords and tokens are replaced in the usual places. That does not find every secret: put your own names in `hiddenNames`. The answer comes from a language model and can be wrong: check a command before you run it.

## Setup

You need PRTG Network Monitor on your own server (not PRTG Hosted Monitor, which runs no programs) and Windows PowerShell 5.1, which is part of Windows Server since 2016.

1. Save [Automatio-Answer.ps1](https://github.com/automatio-co/automatio-prtg/releases/latest/download/Automatio-Answer.ps1) in the folder `Notifications\EXE` of PRTG, usually `C:\Program Files (x86)\PRTG Network Monitor\Notifications\EXE`.
2. Make a key in PRTG: **Setup, Account Settings, API Keys**, with write access.
3. Make a key at [automatio.ai](https://automatio.ai): **Settings, API keys**, with "Agent runs" ticked. It is free to start, with 1,000 credits and no card; paid plans start at $18 a month.
4. Open PowerShell **as administrator** in that folder and run

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\Automatio-Answer.ps1 -Setup
   ```

   It asks for the address of PRTG and for both keys, and stores them in `C:\ProgramData\Automatio\PRTG`, which only administrators and Windows itself can read.
5. In PRTG, **Setup, Account Settings, Notification Templates**, add a template, switch on **Execute Program**, pick `Automatio-Answer.ps1` and enter these parameters:

   ```
   -SensorId %sensorid
   ```
6. Use the template in a notification trigger, for example "when sensor state is Down for at least 300 seconds". Start with one group.

If PRTG says that scripts are not allowed, set the execution policy as [Paessler describes](https://helpdesk.paessler.com/en/support/solutions/articles/76000041700).

## Settings

They are in `C:\ProgramData\Automatio\PRTG\settings.json`:

| Name | Default | |
|---|---|---|
| `question` | cause, checks and fix, at most 200 words | What the agent is asked. Write it in your language to get the answer in it. |
| `hiddenNames` | `[]` | Words to replace, for example `["acme", "srv-db-01"]` |
| `sendDeviceName` | `false` | Sends the name of the device too, when it says something useful such as "Exchange 2019" |
| `repeatAfterDays` | `7` | How long the same message of the same sensor starts no new question |
| `maxQuestionsPerDay` | `5` | Questions in a day (UTC) at most; each one spends credits |
| `waitMinutes` | `60` | How long to wait for an answer |

## Good to know

- **Comments of people stay.** The script replaces only its own block, which starts with `--- Automatio:`.
- **PRTG changes some characters in comments:** it drops straight quotes and turns `<` and `>` into `{` and `}`. The link below the answer shows it as it was written.
- **A sensor that is up again, paused or acknowledged** starts no question.
- **PRTG is not held up.** The script returns after a few seconds and leaves a hidden process behind that waits for the answer.
- **When nothing happens,** look into `C:\ProgramData\Automatio\PRTG\log.txt`: each start writes one line there, with the reason when nothing was asked.
- **A certificate of PRTG** that no computer trusts is accepted only for an address on the same computer (`127.0.0.1`, `localhost`).
- **To remove it,** delete the template, the script and the folder `C:\ProgramData\Automatio\PRTG`.

## Development

Each change is tried on a throwaway Windows Server with a real PRTG: the script is set up, a sensor fails, PRTG runs the notification, and the answer of a stand-in for automatio.ai has to arrive in the comments. See [test/e2e.mjs](test/e2e.mjs).

## Licence

MIT. Made by [Automatio](https://automatio.ai), support@automatio.ai. PRTG is a trademark of Paessler GmbH, which is not involved in this script.
