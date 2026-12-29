# Running a match
Last verified: 2026-12-29

The details behind a match: the two ways to run one, what happens during and after it, and what to do when
something goes wrong. If you host for the first time, start with [Host a game day](/docs/host/). It has the
steps, from naming your taggers to the final score.

## The two ways to run a game

**A laptop on its own.** Your laptop holds a Bluetooth link to every tagger and runs the whole game.
Everyone has to stay within Bluetooth range of it, which is a room or a small yard. This is the
simplest thing that works and it is proven on hardware: on 2026-08-25 one command ran a full scored
Team Deathmatch on two real taggers, with spawn, hits, deaths, host-driven respawn, a frag limit and
the correct winner. A three-tagger synced start is proven too. The command is:

```
python -m brx_mcp play tdm <addr1> <addr2>
```

Get the addresses from `python -m brx_mcp scan`. Add `outdoor=1 volume=90` outdoors: the default
volume of 80 is set for indoors.

**Mission Control plus a phone on every tagger.** Each player carries a phone running the BRX
Companion, which holds the Bluetooth link to that player's tagger and runs that player's game. Mission
Control on a laptop writes the game, starts it and adds up the results over the field Wi-Fi. This
is what scales to a real field, because the Bluetooth link rides the player instead of sitting on
the laptop. It has run whole matches: a 300 second free-for-all on 2026-08-30 with two iPhones and
a MacBook host, and an outdoor Team Deathmatch on 2026-09-01 with two Android phones. On 2026-10-17 a
field session played four matches (Free-for-all, Team Deathmatch and two King of the Hill) with four
player phones and two station phones. It is also unfinished and changes week to week, and the
published Android build can be behind the current game rules. Three things have never been run: a
dispersed start with players out of Wi-Fi range before T-0, a recovery after a real loss of the field Wi-Fi with no mobile data, and
a 20 minute soak. The 2026-10-17 field day does not count as that recovery, because all four player phones stayed on the Wi-Fi and kept sending status all day. It did lead to fixes in how Mission Control waits for results, which were then measured and tested. On 2026-12-06 a field session played eight 5-minute matches with four player phones. Phones dropped off the Wi-Fi mid-match, and between matches Android kept them off it. That led to the OFF THE FIELD WI-FI line and CONNECT AND SYNC (see *When something goes wrong*).

## The laptop-only way

You need:

- A laptop with a Bluetooth radio (Windows or macOS; Linux through BlueZ is untested).
- The software: clone the repository and run `./start.sh --setup-only` (`start.cmd --setup-only` on Windows). See
  [Install](/docs/install/).
- Your taggers, each with a charged headset **switched on**. It helps to
  [name them first](/docs/host/#set-up-your-taggers-once).

Every `python -m brx_mcp` command on this page runs through the virtual environment the install step
created: `.venv/bin/python` on macOS and Linux, `.venv\Scripts\python.exe` on Windows, or activate the
venv first and drop the `.venv/bin/` part.

Look at every headset first. A headset slow-blinks rainbow when it is disconnected or unpaired, and a tagger
with a dark or unpaired headset **silently refuses to join**, with no error and no voice line. A settled headset
shows its team colour before the game and goes dark once play begins, which is normal. Then run the one `play`
command. It configures every tagger first and then spawns them together.

## Before each match day

- Charge everything. Use taggers that have been powered off since the last session, because a tagger left
  powered all day starts refusing links.
- Host from the same laptop each time, or copy `armory.json`, `mc-install-secret` and `mc-trust-enrolled.txt` from
  `~/.brx-mcp/` to the new one. Without the first, Mission Control does not know your taggers by name. The other two go
  together: without them, the phones do not trust the new laptop and do not join by themselves. All three are private.
- Open the exact link that Mission Control prints, including the `#tok=` part. That is the operator token, and it is
  new every launch.
- Every launch saves its own log under `~/.brx-mcp/sessions/<launch-id>/mc.log`, so there is nothing to
  redirect by hand.

**The join sheet, once.** Do this again only when the Wi-Fi name or password changes:

1. In Mission Control, open **☰**, then **Field Wi-Fi**. Type the name and password, and press **SAVE**.
2. Press **PRINT JOIN SHEET**, then **PRINT**.
3. Put the sheet on the table.

Tell the players: **scan code 1 if you need the app, scan code 2 to join the Wi-Fi, then open the app.**

## During the match

Mission Control is setup, start and recap only. It is **not** Bluetooth-connected to any tagger while
you play. Each phone runs its own tagger's game loop and reports over the Wi-Fi when it can.

You can watch the live board, end the match early, recall a running game, and (with an explicit
confirmation) panic-stop the reachable taggers. A panic leaves a tagger unable to register hits until it
is re-armed or power-cycled, so it is a stop, not a pause. You cannot change loadouts, add players
or re-push a game once it is live.

A player who walks out of Wi-Fi range is **stale, not gone**. Their row shows the last known values
and how old they are, their events queue on their own phone, and everything flushes and is credited
exactly once when they walk back into coverage. So a scoreboard can be behind while the final result
is still correct. Tell players not to press the power button and not to take calls: a locked or
backgrounded phone pauses the HUD's timers until it is back in front.

## The internet backup in detail

[Host a game day](/docs/host/#the-internet-backup-backhaul) has the steps. These are the finer rules:

- It starts by itself in two cases: when you push a game while at least one player's phone is connected, and when a
  player's phone reports mobile data between **KIT** and the end of the match. It does not do that while you
  still choose a game, or after the match. The step of the match counts, not the screen that you have open. If you turned
  it off, it stays off.
- Each of the two cases gets one try per match. If the backup fails or stops, look at the banner and turn it on yourself.
- Mission Control counts a connected phone as covered when the phone reports mobile data, and it either uses the backup
  or is on the Wi-Fi with the backup address already saved. A phone that reports Wi-Fi is not covered, also when its
  tag reads **INTERNET**: it can be on another Wi-Fi.
- When every phone is covered, a score limit reaches every phone that keeps its signal.

## After

At the time limit, or when you end the match, Mission Control works out per-player kills, deaths,
accuracy and medals. It names the winner only after every player phone and every control point has
sent its last results, or until the operator taps FINALISE, or until 2 minutes pass after the whistle. Domination has one exception: when the
match ends on its score target or its time limit and a phone has been silent for more than 10 seconds, there is no
2-minute limit and no FINAL IN line, and the button reads END NOW. A kill lives in the victim's report, so a phone that is still out of range
can change the winner.

While Mission Control waits, the recap shows the wait:

- The header reads MATCH OVER · WAITING FOR RESULTS. The panel reads **RESULTS PENDING**, with no
  winner and no team score.
- WAITING FOR names the phones and hills that are still missing, for example WAITING FOR ECHO,
  CONTROL POINT 1. A long list becomes a count, for example WAITING FOR 5 PHONES · 1 HILL.
- FINAL IN m:ss counts down to the automatic release, 2 minutes after the whistle.
- **FINALISE** releases the result at once. It takes two taps. After the first tap the button reads
  TAP AGAIN: FINAL WITHOUT 2 PHONES (or whatever is missing). The second tap confirms.
- In the Domination exception above, the panel reads **FINAL SCORE PENDING** and waits for the phones only. **END NOW**
  takes the place of FINALISE. It takes two taps too: after the first, it reads TAP AGAIN: END NOW WITHOUT 1 PHONE.

After the release the panel names the winner. A line under it names what the result left out: FINAL
WITHOUT after FINALISE, or FINAL AFTER 2 MIN WITHOUT after the automatic release. A phone that syncs
later still merges in. If it changes the result, the recap shows RESULT CHANGED.

On the player's phone the results screen reads RESULT PENDING until the result arrives. It reads MC NOT
REACHED · SEE MISSION CONTROL only when two things are true: the phone has not reached Mission Control since the whistle,
and 30 seconds have passed. Walk that phone back into Wi-Fi range. A phone that reached Mission Control
after the whistle and then dropped stays on RESULT PENDING. A phone that still holds unsent results gets no result until it has sent them. A result
released without every phone shows PROVISIONAL · SCORES STILL ARRIVING. If a late phone then changes
the winner or the outcome, the phone shows RESULT UPDATED.

The kill medals (First Blood, Double Kill up to Killionaire, Killing Spree, Unstoppable) are named after the
voice lines built into the Battle Company tagger's own sound bank, except Beat Down (Halo's name, over the gun's
"Fatality" line) and Killjoy (text only, no line). Open BRX ships no audio. If a rights holder objects to a name,
we will rename it.

After a match, each phone sends its log and its recent raw Bluetooth frames to Mission Control by
itself, when it is back in range and no game is running. This needs **Log sync** on the **Armory** screen
set to **AUTO**, the default. The HUD keeps the log and the frames in memory only, so closing
the app first loses anything not yet sent. If a phone cannot reach Mission Control, have the player
press **SHARE LOG** on the HUD's diagnostics panel before closing the app. The launch folder
`~/.brx-mcp/sessions/<launch-id>/` already holds the session database (`session.sqlite`) and the
Mission Control log (`mc.log`); copy it off if you want to keep it. Results export as CSV,
and every finished match of the session stays available. Starting the next game is one action, and
you can keep or clear the roster. Power the taggers off between sessions.

## Reporting a problem

Found a bug? Make a report and file it on GitHub:

```
./start.sh --report
```

(`start.cmd --report` on Windows, or press **Report a problem** in the console.)

The command finds your newest Mission Control session and writes a zip file,
`open-brx-report-<launch-id>.zip`, in that session's folder under `~/.brx-mcp/sessions/`. It prints
the full path. It replaces player names, tagger ids, PINs, IP addresses, your
home folder and tokens first. It does not change names shorter than 3 letters, bare numbers, or
text you typed (team and game names). So **open the zip and check it before you post**: the issue
you file is public.
It then opens a prefilled GitHub issue in your browser and shows the zip in your file manager.
Drag the zip into the issue form, describe what happened, and submit it.

## When something goes wrong

**Only some of the taggers joined.** A headset that is off, unpaired or flat makes its tagger refuse to
join, silently. Look for the rainbow blink, fix the headset, power-cycle that tagger and push again.

**A phone shows as on the wrong Wi-Fi, or Mission Control unreachable.** The field router has no
internet, so Android decides the network is dead and sends new connections over mobile data, where the
game network cannot be reached. After a range drop mid-match, Android also blocks the router for a while
(5 minutes, then 10, then 20). The app's held Wi-Fi request does not stop Android from dropping the game
Wi-Fi or from blocking it. Mission Control shows an amber OFF THE FIELD WI-FI line when a phone is on another
network. To join a phone to the field Wi-Fi without typing the password, press **SHOW WI-FI CODE** on the **ARMORY**
screen and scan it with the phone's camera. If the phone asks whether to stay on a network with no internet, answer
**yes**. After the match, the player taps **CONNECT AND SYNC** on the phone's result screen. It needs the
[Field Wi-Fi password](/docs/host/#set-up-the-wi-fi) that the host saved before the phone joined. Mission Control
gives the password only to a phone in the laptop's own address range (the first three numbers of the address
match). On a larger network, Android's Wi-Fi panel opens in its place: tap the field network there, which also clears
Android's block. CONNECT AND SYNC is not yet proven on real phones. Mission Control also turns the
[internet backup](/docs/host/#the-internet-backup-backhaul) on by itself when it hears that a phone is on mobile
data, but not after the match. If it is off, turn it on. A phone that got the new address while it was on the Wi-Fi then
reaches Mission Control over mobile data by itself, and its row reads INTERNET. A phone that was already cut off must come
back to the Wi-Fi or scan the QR code again. A phone with no mobile data at all has no internet route to lose, but it can
still drop off the game Wi-Fi: use the steps above.

**No phone finds Mission Control on a home router.** The laptop and the phones are probably on different Wi-Fi
bands, or on a guest network. [Set up the Wi-Fi](/docs/host/#set-up-the-wi-fi) has the fix.

**The internet backup stopped.** A banner says so on every screen, and the phones fall back to the Wi-Fi by
themselves. When you turn it back on, it gets a new address. A phone that never comes back into Wi-Fi range must scan
the QR code again.

**A tagger will not connect, or connects and drops straight away.** A tagger left powered all day
starts doing this: power-rest the taggers between sessions. Establishing a Bluetooth link succeeds
roughly one attempt in three anyway, and the automatic retry is the fix, so give it a moment. If a
tagger never appears at all, a forgotten `brx_mcp` process from an earlier session may still be holding
it: a held tagger stops advertising and looks broken. Kill the old process and it comes straight back.

**A tagger is called Tactix2 again.** Someone opened the Callsign app on it, which wipes the name you
enrolled. Re-stamp it with `python -m brx_mcp rename <address> <name>`, and do not open Callsign on
an enrolled tagger.

**The console says the operator token is required, or shows Mission Control offline while the server
is plainly running.** That is nearly always a stale token: a bookmark without the `#tok=` part, or a
restart, which mints a new one. Open the link the server printed this time.
