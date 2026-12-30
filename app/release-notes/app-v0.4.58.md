## Open BRX Laser Tag 0.4.58

This build installs over 0.4.6 or later. It includes everything in 0.4.50. There is no public 0.4.51 to 0.4.57: those numbers were test builds. Update Mission Control from the same `main` commit.

### Changed

- **The app is now called Open BRX Laser Tag.** The icon label is Open BRX, and the start screen shows the same name. It is the same app: it keeps your settings and updates over the old one.
- **Open-source licences.** The info panel (ⓘ) has a page with the licences of the open-source parts in the app.
- **Your data stays on the phone.** Android no longer copies the app's data to a cloud backup or to a new phone.
- **WebView debugging is off on a new install.** You can turn it on in the info panel. A phone that already stored a choice keeps it.

- **New screens for a phone that works as a station.** One setup screen on Android and iPhone, and a full-screen view in play: the hill's letter with who holds it, or the weapon, overshield or ammo that waits there.
- **Domination says every capture and loss**, also when several hills change together. The scoring tick is gone in Domination. King of the Hill keeps it.
- **A stopped tagger shows sooner.** If a tagger does not answer when a player spawns, the phone says so in about 2 seconds. While the app restores a tagger that you turned off and on, it now tells you to keep the power on.
- **iPhone finds Mission Control by itself.** The app asks for Local Network access and joins, with no address to type. It also lists a tagger by its own name.
- **Android finds Mission Control by itself.** Android now lets the app hear Mission Control on the Wi-Fi, and the backup search covers the whole network, with no address to type.
- **A new Mission Control is one tap away.** When the app finds a laptop that it does not know, the start screen and the join screen show NEW MISSION CONTROL, TAP TO JOIN.
- **A phone finds the next game** after its first laptop goes away. Before, a new phone could ignore every laptop until you restarted the app.
- **A station phone finds Mission Control again** when the laptop's address changes, and it says why when it cannot join.
- **A station phone waits for the next game correctly.** It no longer says MATCH OVER for the last game while the next one counts down.
- **A station phone finds a new laptop faster.** It searches its own Wi-Fi first in every round, so the search takes about 40 seconds and not minutes.
- **The demo has an exit.** The button on the start screen says DEMO, and EXIT DEMO is on every demo screen.
- **A calm gun check after a restart.** The lobby says CHECKING GUN until the tagger answers. It turns red only for a real problem.
- **Hill screens tell the truth.** A hill that joins between two games says WAITING. The Domination end screen shows how long each team owned the point.
- **The lead message fades out.** It shows for 4 seconds after the lead changes, and it is not left on the screen.
- **The tagger battery sits beside GUN**, so nobody reads it as the phone's battery.
- **New weapon pictures.** The Assault Rifle has a new picture, and eight others are cleaned up.

### Mission Control changes

- **Print a Wi-Fi join sheet.** Players scan one code to get the app and one to join the game Wi-Fi. The codes stay the same while the Wi-Fi name and password do.

- **The lead message is right after a gap.** When Mission Control loses contact with a player and holds a lead change back, it sends the change once it is sure of the score.
- **A Mac on 6 GHz Wi-Fi gets a warning at start**, because some phones cannot join on that band.
- **The Breacher is off** until it is tested on real taggers. A saved game that used it gets another weapon or a player's pick.
- **A player who joins late, or after a Mission Control restart, gets into the running match** more reliably.
