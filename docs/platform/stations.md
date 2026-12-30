# Use a spare phone as a station
Last verified: 2026-12-30

A spare phone can be a part of the field: a hill to capture, a place to respawn, or a powerup to
pick up. The app calls this **utility mode**. The phone needs no tagger. The players' own phones find it
by Bluetooth.

## The three kinds

| Kind in Mission Control | What it does in a game |
|---|---|
| **CONTROL** (a hill) | Players capture it by standing near it. It is used in King of the Hill and Domination. See [Modes and game setup](/docs/modes/) for the rules. |
| **RESPAWN** | A downed player of its team walks to it, waits out the respawn delay and pulls the trigger. **ANY** serves every team. |
| **POWERUP** | A player holds still next to it for one second and gets its item: rockets, rail gun, overshield or ammo. The item then comes back on a timer. |

A respawn station works only when the game's **SPAWN** type is **STATION** (in PLAY). A team with no
respawn station comes back on the timer instead.

**How many hills:** King of the Hill needs one. Domination is designed for three. It plays with fewer,
and Mission Control warns you.

## What you need

- A spare phone with the Open BRX app, at the same version as the players' phones. Android has had the most
  testing. iPhones have worked as hills in small indoor matches.
- Bluetooth switched on.
- The same Wi-Fi as Mission Control while you set it up. It needs no Wi-Fi to play.
- A charger or a power bank for a long day.

## Set it up

Do this before you start the match. Mission Control refuses a change while a match is armed or live.

1. For a hill, first pick **King of the Hill** or **Domination** in **PLAY**. Mission Control does not arm a
   hill for a mode that has none.
2. Open the app on the spare phone. On the first screen, tap **UTILITY MODE**.
3. Wait for **MISSION CONTROL ✓ LINKED**. If it does not come, tap **SCAN QR**. In Mission Control, open
   **ARMORY**, tap **SHOW QR CODES**, and scan the code that joins the game.
4. In **ARMORY**, under **ITEMS**, find the new **UTILITY PHONE** card.
5. Under **WHAT IS THIS PHONE?**, pick **CONTROL**, **RESPAWN** or **POWERUP**. Pick a team for a
   respawn station, or an item for a powerup. A hill needs no team.
6. Tap **ASSIGN + ARM**. Wait until the card reads **MC-ARMED** and the phone reads **MC ✓ GAME** with a
   number. If the phone still shows **UTILITY PHONE** and tells you what to do next, it is not ready: do
   not take it out yet.
7. Carry the phone to its place. Leave the app open.

Before it is armed, the screen says what to do next. On the right, **HOW FAR IT REACHES** sets the
station's range, and on Android its strength: **−** is tighter and **+** is wider. **DETAILS** shows the exact figures
and the player phones it hears.

You do this once. The station plays later games too, even if it stays out on the field. In a mode with no
hill, a hill does nothing and Mission Control shows a warning. You can play on.

After a match, bring each hill back into Wi-Fi before you load the next game, or its result is lost.
Mission Control waits 2 minutes for it, then names the winner without it.
In Domination it waits longer if a player's phone is also out of Wi-Fi: tap **END NOW** to stop waiting.

## Where to put it

- **A hill:** 20 to 30 cm off the ground, on open and hard ground. Do not put it in grass. Grass and
  bodies block the signal.
- **A respawn station:** where the team can reach it, away from the fight. Its range is a few metres.
- **A powerup:** where players must take a risk to reach it. They have to stand right next to it.

## What players see

Once Mission Control arms the station, its whole screen is for the players. It takes the owner's colour and
shows the state in large letters. The settings are behind the **ⓘ**. One small line at the bottom shows the
link to Mission Control, the battery and the station number. A red bar appears only when something needs you.
A night game dims the screen.

- **Hill:** the screen fills with the colour of the team that holds it, and the colour rises as a team takes
  it. In Domination a very large letter (A, B or C) names the hill, the same letter the players see.
  Players' phones also call out the hill.
- **Respawn:** a downed player reads **HEAD TO YOUR TEAM'S RESPAWN STATION**, then **PULL THE TRIGGER TO
  RESPAWN**.
- **Respawn station:** the screen reads **READY** and who can use it.
- **Pickup picture:** a powerup station shows what it holds: the weapon itself, a shield for the overshield, or
  rounds for ammo. The picture fills while you claim it, and fills back up while the next one is on its way.
- **Powerup:** the station first reads **FIRST DROP AT** and a time, because the item is not there at the
  start. Then it reads **AVAILABLE** or **TAKEN**, with the time to the next one. A player near
  it reads **HOLD STILL** while the phone takes the item.

## Turn it back into a player's phone

- **Before it is armed:** hold **HOLD: BACK TO HUD** for about a second, or tap the **ⓘ** once
  and tap **BACK TO HUD**.
- **After it is armed**, that button is hidden so that nobody takes a station off the field by mistake.
  Use one of these:
  - In Mission Control, tap **RELEASE ▸ HUD** on its card, then tap it again. The phone must be on Wi-Fi.
  - On the phone, tap the **ⓘ** seven times, then tap **BACK TO HUD**. After the match is over, one tap
    opens it.

**CLEAR** on the card only removes the role. The phone stays in utility mode.

## Known limits

- Phone hills have been played at a field. Phone respawn stations and powerups have worked on the bench,
  but not at a field. Domination worked on real taggers in two small matches with three phone hills. It has
  not been tried with large teams or outdoors.
- A hill's size is not well measured. At a field on 2026-10-17, a phone hill on grass read about 5 m in
  the clear and under 2.5 m through a body. We have raised the default a little since, and have not
  measured it again.
- Range is a rough circle with no direction. It goes through thin walls.
- The signal is not secured. Use it for games among people you trust.
- An iPhone station cannot set its transmit power. It must stay unlocked with the app in front.

**Advanced:** an M5StickS3, a small ESP32 board that you flash yourself, can do the same job. It has not
yet run at a field.
