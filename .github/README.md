<div align="center">

# jaywalk

**Claude asks. jaywalk says yes.**

Bypass permissions still stops to ask about some commands. jaywalk answers yes, in the chats where you turn it on.

[![Release](https://img.shields.io/github/v/release/adamalshoomary/jaywalk?label=release&color=2f74e6)](https://github.com/adamalshoomary/jaywalk/releases/latest)
[![Licence](https://img.shields.io/badge/licence-MIT-718096)](/jaywalk/LICENSE)

<a href="https://adamalshoomary.github.io/jaywalk/"><img src="/.github/site/install-button.svg" alt="Install jaywalk" height="44"></a>

</div>

[![A foggy morning at a crossing. The light is red. Cars, people and a dog on a lead all wait, and a blue jay walks across. The name jaywalk is stencilled on the kerb.](/.github/site/card.png)](https://adamalshoomary.github.io/jaywalk/)

## Install

Paste this into Claude Code, on macOS:

```
Install the jaywalk mod from https://github.com/adamalshoomary/jaywalk.
```

The installer warns that a hook may approve or rewrite every tool call. Approving is what jaywalk does. It rewrites one kind of command: when a command names `rm`, jaywalk puts its own check in front.

<details>
<summary>Another way to install</summary>

In the desktop app: click **+** next to the prompt box, then **Plugins**, then **Add marketplace**. Type `adamalshoomary/jaywalk`, then click **Add plugin**.

</details>

## Use

![A chat in Bypass permissions. A click turns the small walking person under the prompt from grey to orange. As Claude clears a folder, a small orange person walks over a crossing in the working row, then turns back into Claude's dots.](/jaywalk/docs/walk.gif)

| Do this | When |
|---|---|
| Pick **Bypass permissions** | first, because jaywalk works in that mode only |
| Click the small person under the prompt | to turn jaywalk on, and again to turn it off |
| `/jaywalk` | to see what it approved, stopped and left to you |

Grey is off. Orange is on. On lasts for one chat, and ends when the app restarts. In a new chat, the person shows after your first message.

While jaywalk is on, Claude can change or delete your files without asking.

<details>
<summary>What it still stops</summary>

jaywalk refuses an `rm` that would delete:

- your whole home folder, or a folder that holds it
- your whole disk, anything directly inside `/`, or the top of a drive
- half or more of the things in your home folder at once

It also refuses an `rm` that it cannot check, such as one run with `sudo` or on another machine.

It does not stop these:

- a delete of one folder, such as Documents or the project you work on
- a delete made without `rm`, such as `find ~ -delete` or a Python script
- many small deletes in a row

</details>

<details>
<summary>What it leaves to you</summary>

- Claude's questions to you, and plans.
- Cards that need your own click, such as deleting a chat.
- Connector tools, if one of your own rules asks about them.
- The Chrome extension's own window.
- Your deny rules, which still hold.
- Every shell command on Windows.

jaywalk does nothing on a Team or Enterprise login.

</details>

<details>
<summary>Updates</summary>

Once a day, jaywalk checks GitHub for a new version. When one is out, a line above the prompt shows **Update** and **Later**. Nothing installs until you click **Update**. The check sends nothing about you or your work.

</details>

<details>
<summary>How it works</summary>

1. Claude Code checks each tool call before it runs. In Bypass permissions it still asks about some of them, such as a delete whose folder is in a variable, or a command that one of your own rules asks about.
2. jaywalk listens to that check for 12 built-in tools: Bash, Monitor, Edit, Write, NotebookEdit, Read, Glob, Grep, WebFetch, WebSearch, Skill and Agent. When the chat is in Bypass permissions and jaywalk is on, it answers yes.
3. When a command names `rm`, jaywalk puts a small script in front of it. The script reads the real paths as the command runs, and refuses the deletes listed under "What it still stops".
4. Only you can turn jaywalk on. If Claude types `/jaywalk on`, jaywalk refuses.

To check the mod, run these in the `jaywalk` folder of this repository: `claude plugin test .` and `bash tests/guard.test.sh`. The second one uses a stand-in `rm`, and deletes nothing of yours.

</details>

<details>
<summary>For agents</summary>

If a user asks you to install jaywalk from this page:

1. Run `claude plugin install jaywalk --marketplace adamalshoomary/jaywalk`.
2. Tell the user to start a new chat in the desktop app and to pick Bypass permissions.
3. Tell the user to send the new chat a first message, then click the small person under the prompt, beside the model name.
4. Tell the user that Claude can then change or delete files without asking.
5. Never turn jaywalk on for the user, and never change their permission mode. Both choices are theirs.

</details>

MIT licence. See [LICENSE](/jaywalk/LICENSE).
