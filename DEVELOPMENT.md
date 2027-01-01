# Development notes

## Distinguish incoming attacks on different tiles

Start on `ace12e0`, LA Large, Standard, seed 12. Keep the starting settler. Stage two enemy militia strikes from 21,13 to 21,14 (Pico-Union) and from 17,13 to 17,14 (Pico-Robertson). Each hit did 40 damage with 25 counterdamage. The full reports distinguished them. The visible compact alerts in English both read “−40 HP · Under attack” and “Valley Coalition · Militia”. Both Chinese alerts also matched. The first alert can change before a loaded page is ready for input, so observe the rendered text from navigation onward.

Hypothesis — pinning the witnessed target coordinates beside the damage should distinguish these attacks before replay, without taking another row or disclosing the firing tile. Compare the two visible messages in both languages at 568 × 320 solo and 480 × 320 in local two-seat rooms. None of four pairs differed before. All four differed after. Both notices stayed 48 px high. A first draft used a slash between coordinates, which could read as current and maximum HP. The final pin uses the journal's comma notation. The attacker stays on the second line and the live region retains the full description.

Repeat with equal-damage attacks on SF (24,9 and 25,9), San Diego (21,11 and 19,11) and Channel Islands (21,31 and 22,31). All 32 alerts in 16 bilingual solo and local room cases showed their target without clipping the coordinates. The latest replay and the preceding replay matched the two reports. The other seat's exploration and room revision were unchanged.

Keep the change. The 18 targeted cases in `scripts/playtest-landscape.mjs` also exercised the original one-hit notification, West Adams orders, rotating and zooming over stone and multi-report playback. In the new room regression, guns at 24,14 and 14,14 outside our sight struck the same two LA defenders for 79 each. Both languages identified the victims' tiles but neither firing position. The attacker stayed unidentified. In a separate layout sweep across 440–932 px, all 64 combinations of size, language, fullscreen and safe-area settings kept the map full-window and the coordinate, zoom buttons, survey, replay and dismiss clear.

All 1,187 checks in `npm test` passed, including border visibility, regional shape, private discovery and worked tiles beside natural wonders. Across four maps and both languages, tapped 48 resource illustrations and 62 opening production cards. Each image decoded or drew pixels and each production menu matched the unlocked list.

In `npm run playtest`, all 18 campaigns reproduced on the second run. Per-pass totals matched the previous 906 rounds, 7,800 attacks and 274 captures. The staged strikes used local room fixtures. Separately, two Chromium sessions used candidate assets with https://angel-basin-civilization.gifteddream3.chatgpt.site/api/room. Founding, production, research, civic and passing the turn reached revision 10. Each seat matched its own city, research and exploration state after reload and could zoom.

Tradeoff — while several attacks are pending the pin replaces the generic warning text. Narrow alerts omit the district. Long names can still truncate. Single alerts, saves, rules and room messages are unchanged. These were Chromium touch tests, without physical phone measurements. Next question — when identical units hit the same tile twice, would showing remaining defender HP help players distinguish a second hit from a repeated notification?

## Keep zoom and movement available during incoming attacks

On `83cfdc7`, open LA Large, Standard, seed 12 with the starting settler. Stage an enemy militia strike from 21,13 against a friendly militia at 21,14, then return control to the settler. The automatic report hid both zoom buttons at 480 × 320, 568 × 320 and 640 × 360. The settlement legend also covered some attack details. At 844 × 390 the buttons were accessible. Dismissing an alert already preserved the pending move.

Hypothesis — putting the alert beside zoom and keeping View sites below it should let a player check the map, dismiss the alert and confirm the same move without an extra order. Keep the change. In English and Chinese the pair of zoom buttons was reachable in 2 of 8 views before and 8 of 8 after. The 568 × 320 English notification shrank from 112 px to 48 px high. The detailed account stays available through Replay and the battle journal. The compact text uses only the seat's report. No save, visibility, rules or network format changed.

The first layout truncated the damage on a screen with cutouts. Fullscreen View sites also intercepted Replay, and at 932 × 430 the stacked turn controls intercepted Return to map. Put damage first, compact the replay label when needed, move the survey below zoom and reserve space for stacked turn controls. Chromium checked 440, 480, 568, 640, 760, 761, 844 and 932 px widths, with and without 59 px side insets, in normal and fullscreen layouts, in both languages. All 64 views kept the full map canvas, a readable damage line and nine hit points per control for zoom, survey, replay and dismiss. A separate 16-case check on LA, SF, San Diego and Channel Islands opened the automatic report, replayed the strike, returned to the map and entered Inspect in both languages, solo and in local two-seat rooms. The guest's exploration and room revision did not change.

Fourteen targeted tests in `scripts/playtest-landscape.mjs` covered West Adams, rotated stone icons during zoom, multiple strikes and incoming alerts. With the alert present at 480 × 320, select West Adams through View sites, zoom from 165% to 132% and back, then dismiss. The two-point quote for 20,16 survived. Confirming moved the settler and advanced the room revision exactly once. On the four maps, tapped 48 resource illustrations and 62 opening production cards in English and Chinese. Each image decoded or drew nonempty pixels and production matched the unlocked list.

Also used two independent Chromium sessions with candidate assets and the live https://angel-basin-civilization.gifteddream3.chatgpt.site/api/room endpoint. Founded a city, queued a granary, chose a technology and civic, and passed the turn. After reload both seats retained the expected turn, city ownership, research and explored tiles at revision 10. Zoom worked on each seat. Staged attacks used local fixtures.

All 1,187 checks in `npm test` passed, including regional shape, visible borders, private wonder discovery and adjacent worked yields. The unchanged rules in `npm run playtest` reproduced all 18 campaigns twice, matching the previous 906 rounds, 7,800 attacks and 274 captures per pass.

Tradeoff — some tools and the settlement legend wait until dismissal. Long attacker names may be shortened. The location, target, retaliation and garrison breakdown take a tap to read. Checks used Chromium touch emulation, without a physical device. Next question — can a player distinguish two attacks on different targets by the same unit type without opening each full replay?

## Keep battle reports beside the fighting on short landscape screens

On `089a925`, found the starting city in LA Large, Standard, seed 254. Stage a militia strike from 14,6 to 13,7 and replay it from the defender's journal. At 568 × 320 the English report ran from y=52 to y=198. The attacker at (314,135) sat behind the report text and the defender at (284,168) behind a button. The height rule also hid the zoom bar.

Hypothesis — reserving the report's measured width in the camera's open area should clear both melee markers and keep zoom reachable. Manual review now docks the report on the right in landscape at least 440 px wide and at most 430 px high. The camera uses the remaining space. The first draft let long text run behind the earlier/later buttons. Details now scroll independently and reset on each report. Navigation stays in place with localized accessible names. One-off notifications, game state, saves and room messages are unchanged.

Compared 480 × 320, 568 × 320, 640 × 360 and 844 × 390 in English and Chinese in Chromium. Project the battle markers through the draw transform and check the topmost element at each center. The map received 0 of 16 marker centers before, 16 of 16 after. Both zoom controls were reachable in 2 of 8 views before and 8 of 8 after. The same checks at 568 × 320 on SF, San Diego and Channel Islands passed in both languages. All 28 centers across the 14 new views stayed clear after zooming out. These are fixed melee cases, not a guarantee for all terrain and bearings.

A longer shot exposed a limit of the side panel alone. At 568 × 320 and 844 × 390, the target at 13,7 was clear but the known battery at 16,7 was covered in English. Manual replay now tries the midpoint when the firing position is covered. Both ends cleared the panel at both sizes in both languages, before and after zooming out. The camera test checks that an unknown origin cannot shift the frame, closing review restores the camera and a shot too long to fit keeps the defender in view at the player's zoom.

Keep the change. All 1,187 tests passed in `npm test`. Twelve targeted browser cases covered fullscreen controls, West Adams movement, stone inspection during zoom and two consecutive strikes. Repeated the eight stone and replay cases after adjusting artillery framing. In both languages the solo and local two-seat tests zoomed, stepped forward and back, closed review and tapped Inspect. The guest's explored tiles and room revision stayed unchanged. Two Chinese cases timed out during loading under concurrent test load and passed on isolated reruns. Across all four regions in both languages, tapped and checked 48 resource illustrations and 62 opening production cards. The menu matched the unlocked list. Tests covered private discovery and adjacent worked yields. In `npm run playtest`, all 18 fixed campaigns matched their repeat runs. Totals per pass matched the baseline at 906 rounds, 7,800 attacks and 274 captures.

Also checked the candidate client against https://angel-basin-civilization.gifteddream3.chatgpt.site/api/room with two human seats and no spectators. Founded the capital, queued a granary, selected research and a civic, then passed the turn. An initial test harness filter accidentally blocked api-origin.js. After narrowing that filter, English and Chinese Chromium sessions loaded and reloaded the second test room with the second seat active. Both matched their own city, research and explored state at revision 10. Zoom worked after reconnect. These checks used local client assets and the live room API. The staged battle replay used the local room fixture.

Tradeoff — the side panel narrows the visible terrain. Long details can require scrolling. At widths up to 760 px, some map tools wait until review closes. Tests used Chromium touch emulation, with no physical phone measurements. Next question — can the automatic incoming attack banner also leave zoom accessible on short screens without cancelling a pending order when dismissed?

## Keep taps aligned with the map during zoom

Reproduce on `6ae033a` with LA Large, Standard, seed 254, at 844 × 390. Found the first city, enter Inspect, then right-drag from (422,190) to (580,100) three times. Tap zoom out. On the first 16 ms frame, tapping (489,209) in English opened 13,7 and suggested a farm instead of the stone quarry at 14,6. This occurred in solo play and in a local two-seat room. A second-frame tap at (344,200) on timber also opened a neighboring mine.

Hypothesis — advancing zoom in the draw callback should make the scale used for picking agree with the canvas on each frame, including when a tap interrupts the animation. Keep the existing easing, duration, sight and order priorities. The previous animation callback advanced the live camera and requested a redraw for the following frame.

Kept after Chromium comparisons in both languages across LA, SF, San Diego and the Channel Islands. For each opening, sample ten 16 ms frames and separately two 80 ms frames with the browser clock. The painted and live scales disagreed in 88 of 96 frames before and none after. For a paired test, compare the same visible 16 ms frame, allowing the old camera to advance another 80 ms before its queued paint catches up. Verify identical screen coordinates, resource IDs and scales. Of 306 center and rim probes over the canvas, wrong selections fell from 33 (9 LA, 8 SF, 16 San Diego) to zero. These are controlled samples of interrupted zoom, not a player error rate.

The landscape test uses actual touchscreen events with a controlled clock. The stone and quarry opened at rest and during zoom in both languages, solo and in local rooms. Inspecting did not advance the room revision or reveal the resource to the guest. No save data, game rules or network messages changed.

All 1,186 tests in `npm test` and 65 browser cases for landscape, fullscreen, minimap and construction passed. Separate checks covered keyboard zoom and reduced motion on all four maps in both languages. After zooming in, all 48 supply images and 62 opening production cards rendered and the list agreed with the unlocked options. Private discovery and adjacent worked yields passed. In English and Chinese a staged attack replay showed 40 damage and 25 counterdamage. The unchanged rules in `npm run playtest` repeated 18 campaigns twice, matching the previous 906 rounds, 7,800 attacks and 274 captures per pass.

Tradeoff — the first scale change now appears one paint earlier and a delayed frame can still skip intermediate scales. A physical phone and its GPU timing were not measured. On both builds the 568 × 320 battle report hides zoom buttons. A direct tap test timed out in both languages on the candidate. Closing the report restored zoom and Inspect. Next question — can compact replay controls keep the attacker and defender visible and zoom accessible throughout the report?

## Inspect the deposit under a rotated resource icon

On `eb410bf`, found the first city in LA Large, Standard, seed 254. In English at 844 × 390, enter Inspect and drag the right mouse button from (422,190) to (580,100) three times. A touch at (489,209) on the upper edge of the stone icon for 14,6 selected 13,7 and suggested a farm. The deposit supports a quarry.

Hypothesis — picking the painted circle in the current camera should eliminate these wrong previews without redirecting orders. Reuse only the last painted signs, with the same chart and exploration clips. Keep units and city plates first and bypass the signs during movement, attacks and construction. Discard the list on state updates. The change touches neither saved games nor room messages.

Kept after paired Chromium probes. On the same opening in LA, SF, San Diego and the Channel Islands in both languages, sample the center and eight points at 80% radius on icons over the canvas. Rotate ten views per opening, zoom out three steps before views five and eight and wait for the camera to settle. Compare the previous picker with the new one on each frame. Mismatches fell from 29 to 0 across 2,439 samples (LA 21, SF 4, San Diego 4, islands 0). These are geometry probes, not independent player sessions.

The touch regression in `scripts/playtest-landscape.mjs` opened the stone and quarry in both languages, solo and in local two-seat rooms. The guest retained fog and the room revision stayed put. Switching icons off restored the farm and switching them back on restored the quarry. Across those four maps and two languages, 48 supply images and 62 production cards rendered on tap and the menus matched the unlocked options. A staged incoming militia attack replayed 40 damage and 25 counterdamage in both languages.

All 1,185 checks in `npm test` passed, including private discovery and worked-neighbor wonder yields. The landscape, fullscreen and construction site browser suites passed all 58 cases. The unchanged rules in `npm run playtest` reproduced 18 campaigns twice with the previous totals of 906 rounds, 7,800 attacks and 274 captures per pass.

Tradeoff — the ground directly behind an icon now needs a tap beside it or a layer toggle. The first sweep during animated zoom found taps where the drawn and live cameras differed. Those taps still fall through to the terrain to avoid selecting stale signs. No physical phone was available. Next question — would using the last displayed frame for inspection during zoom fix those misses without changing the next move?

## Read granite ridges, iron seams and limestone beds from the map

On `394e5f6`, found the first city in LA Large, Standard, seed 254. Inspect the mountain at 12,7, iron at 14,9 and stone at 14,6 and 13,8. At 300% the ridge enclosed a hollow and each deposit repeated a single shape five times. The stone looked like finished blocks. Iron had a continuous painted stripe.

Hypothesis — distinct stepped silhouettes and shaded joints can separate the resources at a glance without moving the target on zoom or hiding the next order. Compare the same four hexes at 165% and 300%, rotate the camera and build both improvements. Keep the shared crest heights, limit survey geometry and require that the visible crags accept taps.

Kept the offset granite ridges, broken limestone beds and rusty, reflective iron seams. The quarry now has cut benches and a derrick. A mine has a braced headframe and a loaded rail cart. An early crest blocked a neighboring hex at low pitch. Lowering the outer bluffs restored the pick. The visible cliff edge uses the same triangle intersection as the site models. The tests check all 512 profile and bank combinations and a pixel above the previous pick surface.

In Chromium, 128 rotated selections and 32 other selections hit the intended hex across English and Chinese, including a local two-seat room and an 844 × 390 touch viewport. The guest could not see the deposits. Each staged builder's last charge raised production from 5 to 8 and showed one corresponding stock per harvest. Four regional openings in both languages retained their production gates and illustrations. Incoming attack replay, fullscreen and landscape checks passed. All 1,184 checks in `npm test` passed. All 18 campaigns in `npm run playtest` matched twice and agreed with the baseline, totaling 906 rounds, 7,800 attacks and 274 captures per pass.

Tradeoff — more geometry up close, up to 693 triangles for the eight dry mountain profiles and 426 per raw mineral cluster. The corresponding distant models use 174 and 126 triangles. Canvas retains the baked shadows without WebGL reflections. Saves and room messages are unchanged. Next check whether a dense ridge line causes dropped frames during a long orbit on a physical phone.

## Compare the cost of keeping and retiring a unit

On `dd2de16`, use LA seed 12, Large, Standard, two seats. Found the starting city, buy a scout and stage eight residents, an academy, shop, printing house and barracks. With 0 gold, compare bills of 17 and 42.125. Both retirement dialogs showed exactly the same one-gold saving per turn, although only one bill could be paid off. On a solvent save with a scout and builder, reviewing the second unit then returning also reset the selection to the first in both languages.

Hypothesis — compare both outcomes at the next payroll before the player gives up a unit. Keep the change if the amounts match actual settlement, reviewing is read-only and both choices remain reachable on a short screen. The preview uses the existing payroll calculation on two detached balances. It includes current gold, net recurring income and unpaid maintenance. Returning to the treasury keeps the reviewed unit selected if it is still listed.

In eight local two-seat room checks (two languages, two bills, keep or retire), all forecasts matched. With 17 owed, keeping the scout left 1 unpaid and training blocked. Retirement cleared the bill with 0 gold left. With 42.125 owed, keeping left 26.125 and retirement left 25.125. Neither restored training. We checked production after both seats ended their turns. Viewing the quote left the room revision unchanged and the guest could not see the bill. While the review was open, a staged room update changed the prediction, then removal of the scout withdrew the confirmation button. A solvent two-unit save showed 979 versus 980 gold in both languages. Returning kept the second unit selected.

All 1,181 checks in `npm test` passed, including private exploration, shaped edges, frontier paths, discovered wonders and adjacent worked yields. Both runs of all 18 fixed campaigns in `npm run playtest` matched. One set totaled 906 rounds, 7,800 attacks and 274 captures, unchanged from the previous baseline. All 46 landscape, four rotation and four site placement checks passed. On four maps in both languages the retirement forecasts matched the rules and both controls passed hit testing without scrolling at 480 × 320, 320 × 568 and 1280 × 800. We decoded 48 supply images, verified 64 opening production illustrations, checked the eight expected choices per menu and opened all 56 enabled choices for review or placement. Staged incoming attacks in LA and SF replayed from 6/6 to 5/6 with HP dropping from 95 to 69 in both languages.

Tradeoff — the extra forecast takes more space. The compact layout reduces heading size and padding in short windows. Very long names and balances may still require scrolling. Chromium touch checks do not establish usability on physical phones. The estimate excludes subsequent orders, one-off payouts and the tactical cost of losing a unit. No changes to payroll rules, saves or room messages.

Next question — when reviewing a garrison, would showing the city defense lost alongside the savings prevent players from accidentally leaving a threatened city exposed?

## Reach unit upkeep directly from an unpaid bill

On `ca51e96`, use seed 12, Large, Standard, two seats, LA. Found the opening city and buy one scout. Stage eight residents, an academy, shop, printing house and barracks, 0 gold and 42.125 in arrears. At 480 × 320 the account projected 26.125 still owed. To see the hiring restriction, close the account, open the treasury and scroll. The notice started at y=450 in English and y=463 in Chinese. Following the treasury link back to Assets carried over 96 or 102 pixels of scroll, hiding the top of the account.

Hypothesis — when arrears exist or the next payroll would create them, one tap should bring maintenance into view without issuing an order. Keep the shortcut. In Chromium touch checks, the notice now started at y=187 and 200 respectively, the heading had focus and the full restriction was visible. The account reopened at scroll zero. The first layout clipped the lower edge of the Chinese button. Tighter metric spacing on short screens kept the 44 px button inside the dialog. Both languages passed on 480 × 320, 320 × 568 and 1280 × 800.

In a local LA room, opening the review and dismissing it preserved revision 5, the scout and both private balances. Only ending the turn advanced to revision 6, leaving 26.125 unpaid. The other seat saw 812 gold, no shortcut and no opponent bill. With a 17 gold bill instead, compare keeping and retiring the scout. After both seats ended their turns, keeping it left 1 unpaid and training blocked. Explicit retirement raised net income to 17, cleared the bill at harvest and restored training. Check on the owner's next turn because turn order independently blocks production.

All 1,180 checks in `npm test` passed, including shaped edges, frontier paths, private exploration, adjacent landmark yields and older saves. Both runs of all 18 fixed campaigns in `npm run playtest` matched. One set totaled 906 rounds, 7,800 attacks and 274 captures, unchanged from the prior baseline. All 45 landscape, four rotation and four site-placement checks passed. Across four maps and two languages, the shortcut appeared for the debt fixture and stayed hidden at solvent openings. We decoded 48 supply images, checked 64 opening production illustrations, verified the expected eight projects per menu and opened all 56 enabled choices for review or placement. Staged incoming attacks on LA and SF replayed from 6/6 to 5/6 in both languages with HP falling from 95 to 69.

Tradeoff — the button takes space beside the estimate or stacks below it in portrait. Longer amounts may wrap. The shortcut explains the bill but does not compare possible remedies. Tests measure navigation and settlement, not comprehension or play on physical phones. No economy, save or network protocol changes.

Next question — would showing the projected unpaid balance in the retirement confirmation let players tell whether losing that unit actually clears the recruitment block next harvest?

## Separate output points from gold after upkeep

On `9ed8923`, start seed 12 with two seats, Large, Standard, LA. Stage round 70, a known rival with four Future technologies and balances of 1248 gold, 1137 science, 873 culture and 317 influence. Found the city on the starting tile. At 480 × 320 with 59 px side and 21 px bottom insets the assets icon showed 14 over +20.3, just like a balance and its increment. The 20.3 measures gross output. The treasury gains 7 gold. Tapping Assets opened a list of holdings with output below the fold.

Hypothesis — remove the misleading plus sign from the output index and put points, cash and payroll together above the breakdown. A player should see the effect of recruiting without scrolling or switching accounts. Keep the change. In both languages, buying a scout raised assets from 14 to 21, left output at 20.3, reduced gold from 1,248 to 1,220 and lowered net income from +7 to +6. The estimate fell from 1,255 to 1,226. LA and SF retained all five figures after reload. For this check the harness seeded empty storage only, after an initial harness reset the save on every navigation.

In a local two-seat LA room, stage eight residents, four buildings, one scout and 2.125 gold owed. Before the change, the first screen showed 133 asset points and three components. With the same snapshot, both languages showed 133 assets, 47.7 output, 1,248 gold, +16 net and 1,261.875 after payroll without scrolling. Gross gold was 17 and upkeep was 1. The other seat saw its own 812 gold. Reading either account left the room at revision 5. Skipping the turn moved it to 6, cleared the bill and settled exactly 1,261.875. Distant units and private balances stayed hidden.

With no gold and 42.125 owed, the same seat saw 0 after payroll with 26.125 still owed. Keep amounts and their labels together when the line wraps. Both languages fit at 480 × 320.

All 1,179 checks in `npm test` passed, including shaped borders, hidden landmarks, adjacent worked yields and old saves. Both runs in `npm run playtest` matched across 18 fixed campaigns. One set totaled 906 rounds, 7,800 attacks and 274 captures, matching the previous baseline. All 43 landscape, four rotation and four site-placement checks passed. The targeted LA checks also covered buying a scout in both languages. Across the four maps and two languages, all eight opening menus contained only the expected projects. We decoded 48 resource images, checked 64 production illustrations and opened all 56 enabled choices for review or placement. Staged incoming attacks in LA and SF replayed from 6/6 to 5/6 with 95 → 69 HP in both languages.

Tradeoff — itemized holdings now start lower. At the narrowest width the bar still omits the GDP label. The estimate uses current recurring income and outstanding maintenance. It excludes later orders, trades and one-off payouts. These are Chromium touch and rules checks, not a player comprehension study. No save, balance or room protocol changes.

Next question — on a short screen with more debt than income, would a link from the unpaid bill to the unit maintenance list help a player understand and clear the recruitment block?

## Read balances alongside the rival science warning

On `aff5a1a`, open a Large, Standard, two-seat campaign with seed 12. Stage round 70 on the opening terrain with a known rival at four Future discoveries. Set gold, science, culture and influence to 1248, 1137, 873 and 317. At 480 × 320 with 59 px side and 21 px bottom insets, the warning left 153 CSS px for the English accounts and 159 for Chinese. Culture was cut off and influence was out of view. Both failed the nine-point tap check on every map in both languages. At 568 × 320 with 44 px side insets only four balances fit on SF.

Hypothesis: stack income below the balance and use the existing resource icons in the narrowest strips. Players should be able to open all five accounts without scrolling or shrinking the warning. Keep the change. Both SF widths now fit five balances in either language. On the narrow fixture, all five buttons passed hit testing across the eight map and language pairs. While previewing a move in SF, tap each account at its screen coordinates and dismiss it with Escape. All ten taps opened the expected dialog, the strip stayed at zero scroll, and the quote survived. The map filled the screen, its center still took taps and the warning remained accessible.

In a local LA room with the same warning, the host checked the five accounts and the warning without advancing the revision. The guest saw no warning about the host. Confirming the move to 20,16 advanced the revision once and left the distant settler hidden from the guest.

All 41 checks in `node scripts/playtest-landscape.mjs` passed including reruns of 4 local page loads that timed out during concurrent tests. Allow 30 seconds for navigation while retaining the five-second action timeout. All four fullscreen rotation and four placement checks passed. After founding a city, nonzero per-turn values fit without scrolling on all eight map and language pairs. We decoded 48 supply images and checked 64 opening production cards. Only the expected eight projects appeared per menu. All 56 enabled choices reached review or placement. Staged incoming attacks on LA and SF replayed from 6/6 to 5/6 in both languages. All 1,178 checks in `npm test` passed, including shaped edges, frontier paths, private discoveries, worked landmark bonuses and older saves. Both runs in `npm run playtest` matched for all 18 fixed campaigns. One set totaled 906 rounds, 7,800 attacks and 274 captures. No rules, save or protocol changes.

Tradeoff: below 224 px of available strip width, icons replace visible labels and the balance font drops from 15 to 13 px. Text remains available to assistive technology. A narrow button can be just 26 px wide. These are Chromium touch checks with staged balances. Longer values can still require horizontal scrolling. Next, on a developed map with larger incomes, can a player tell at a glance which figure is stored wealth and which is this turn's output?
## Preserve the current order when closing a dialog

On `cba6409`, preview a settler move, open **Rival 4/5**, then close Victory progress. The close button kept the preview on all eight map/language pairs. Escape also reached the map and discarded the preview on all eight. In a local LA room, Escape after checking supplies removed the host's pending move to 20,16. At UCLA placement, the same action discarded the chosen parcel in all four phone and desktop cases.

Hypothesis: while a dialog is open, let it handle Escape before the map can cancel any order. The player should see the same valid quote on return and spend nothing until confirming. Keep the change. In Chromium touch emulation, all eight previews survived both dismissals. A separate Escape on the map returned to the selected row. Saves stayed byte-identical up to confirmation and the settler then reached the quoted tile. The four UCLA cases retained the parcel and button coordinates, charged five gold once and parked four production.

Reproduce with `node scripts/playtest-landscape.mjs` and `npm run playtest:sitebar`. Use Large, Standard, two seats, seed 12. The warning fixture stages round 70 with an already met rival at four Future discoveries and large balances on the opening map. At 480 × 320 with 59 px side and 21 px bottom insets on SF, open all five accounts and the warning in turn. Swipe the strip to reach culture and influence. In English and Chinese, Escape returned to the same 21,9 preview all six times, then Confirm moved there. In the two-seat fixture, checking supplies left the revision unchanged. Confirmation advanced it once and the distant settler stayed hidden from the guest.

A change of ownership while the ledger was open still invalidated a pending settlement. Closing the ledger did not restore it. All 41 landscape, four placement and four fullscreen rotation checks passed. In separate opening checks on all four maps in both languages, 48 supply images decoded, 64 production cards had artwork and 56 enabled options reached review or placement. No locked projects appeared. Checking supplies retained all 24 selected building parcels. Staged LA and SF attack reports in both languages stepped from 6/6 to 5/6 with health shown as 95 → 69. All 1,178 checks in `npm test` passed, including frontier cutlines, fog, private discovery, adjacent landmark income and older saves. `npm run playtest` matched all 18 fixed campaigns across two runs. One set totaled 906 rounds, 7,800 attacks and 274 captures.

Tradeoff: cancelling an order behind a dialog now takes a second deliberate action. No save, rules or network format changed. The late-game balances are staged, and native device Back gestures remain untested. Only three of the five balances fit at once with the warning in the narrowest SF case. Next, can a visible scroll cue help players find the last two accounts without reducing the warning's touch area?
## Keep all five balances within reach on landscape phones

On `b87eb87`, load San Francisco, Large, Standard, two seats, seed 12. Tap fullscreen with the settler selected. At 480 × 320 the ordinary header showed all five balances. Fullscreen left them 10 CSS px and showed none in full. With 59 px insets on both sides even that strip disappeared and the game menu went off screen. At 568, 640 and 844 px without cutouts, only one, three and three complete balances fit respectively. English and Chinese gave the same counts.

Hypothesis: giving the economy its own header and fitting the tools beside View sites and diplomacy should let players check balances and return to a move without scrolling the header or panning the map. Keep the change. At height 320, test widths 480, 568, 640 and 844 without insets, then 480, 568 and 844 with 59, 44 and 47 px side insets and a 21 px bottom inset. Across both languages, fully visible opening balances rose from 18/70 to 70/70. Each balance and each tested tool took all nine hit samples. The canvas filled the viewport and kept the center tap. Open supplies, dismiss it, open Planning, close it and leave fullscreen.

The first layout also narrowed the movement quote and let tools cover Planning. Limit the narrow slot to the site list shortcut and keep tools below open drawers. On the smallest inset display, the SF move to 21,9 still leaves both review buttons accessible. In both languages founding there matched the preview of 8 food for the next resident. In the local LA room both seats entered fullscreen. The English host confirmed 20,16 from View sites. The Chinese guest shared the single revision increase without seeing the distant settler. Reproduce with `node --test --test-name-pattern='fullscreen totals|from View sites|coast .*first growth' scripts/playtest-landscape.mjs`. On the loaded runner the touch checks used a longer Playwright timeout.

In fullscreen, we founded the starting city and opened its production menu on all four maps in both languages. All 48 supply images decoded and all 64 opening project cards had visible artwork. Each of the 56 enabled choices reached review or placement and returned. Only the eight expected opening projects appeared per menu. The settler remained unavailable at one resident. On classic LA and SF, staged incoming attacks replayed from 6/6 to 5/6 in both languages with the same 95 → 69 health change. Both native and fallback rotation tests passed for players and spectators. All 1,178 checks in `npm test` passed, including private discovery, adjacent landmark yields on worked tiles, frontier outlines and old saves. `npm run playtest` matched all 18 fixed campaigns on two runs. One set totaled 906 rounds, 7,800 attacks and 274 captures.

Tradeoff: the toolbar covers part of the upper map in fullscreen. At tight widths Inspect and Layers use icons, the zoom percentage and GDP suffix can disappear, and diplomacy may show just one portrait at a time. Large balances can still scroll. These checks used Chromium touch emulation. Game rules, saves and the room protocol are unchanged. Next, on a late-game phone with a rival science warning active, can players still reach every balance and open the warning without losing their current order?

## Keep water access visible when confirming a settlement move

In `9e7004c`, open Los Angeles, Large, Standard, seed 12, two seats. From 19,14 compare 18,14 and 18,13 in View sites. Both cost one move and allow founding this turn. The list shows a river or lake at the first site and inland terrain at the second. Both previews drop the growth information, so checking it requires going back.

Hypothesis: use the active seat's settlement assessment at confirmation. A player should be able to read the first growth threshold without reopening the list. Do not infer water from unexplored neighbors. Keep the same space for the destination and both touch controls.

Keep the change. In Chromium touch emulation at 480 × 320 with 59 px side and 21 px bottom insets, preview every alternative site in English and Chinese, then return. Per language there were 13 in LA, 14 in SF, 13 in San Diego and 11 in the Channel Islands. Before, none of the 102 previews showed a water assessment. Now 50 match the list's known source and food threshold and 52 explicitly say the source is unknown. No save bytes changed. The smallest gap between the toolbar and preview stayed at 54 CSS px. The English movement label is shorter to fit a third line. A tighter layout leaves less room for longer translations.

Run `node scripts/playtest-landscape.mjs`. All 31 cases passed. In both languages, confirm movement, found the city and read its population report. LA 18,14 needed 6 stored food for its first new resident, SF 21,9 needed 8 and LA 18,13 needed 10. The checks span 320 × 568 portrait, 480 × 320 fullscreen and 1280 × 800. In a local room, 17,14 stayed unknown until a simulated chart update for the host. The open preview changed to inland and 10 food without issuing a move or expanding the guest's chart. Separately, moving into an unsurveyed site and reopening View sites revealed the correct growth cost on all eight map and language pairs.

All 48 opening supply images decoded. All 64 production cards had artwork, 56 enabled choices reached review or placement and later unlocks were absent. Staged incoming reports on classic LA and SF replayed 6/6 then 5/6 in both languages. Fullscreen, minimap, placement and 50 city checks passed. All 1,178 checks in `npm test` passed, including private discovery, worked landmark bonuses, frontier cutlines and legacy saves. `npm run playtest` ran 18 fixed campaigns twice. Each pair matched. One set totaled 906 rounds, 7,800 attacks and 274 captures.

Only View sites previews show the estimate. It describes stored food for the first new resident, not an arrival turn. No rules, save format or room protocol changed. A separate SF check on both builds found that at 480 × 320 without cutouts all five resource totals fit in ordinary play but the fullscreen resource strip is only 10 px wide in either language. Next, can players read all five totals in fullscreen without giving up map controls or covering the selected hex?


## Compare settlement sites before spending movement

On `c36cc59`, open Los Angeles, Large, Standard, seed 12, two seats. Select the settler at 19,14 and open View sites on a 480 × 320 touch screen with 59 px side and 21 px bottom insets. West Adams at 19,16 and 20,16 showed the same terrain, two-point cost and growth. The flag legend was hidden. In English and Chinese, tapping the last row immediately moved the settler to 20,16 and spent both points. The same tile on the map required confirmation.

Hypothesis: showing the flag and timing together in the list headings and on a map preview will let players check the exact destination and return to the same row without spending movement. Only Confirm move should issue a move. Found city on the current tile should stay a single action.

Keep the change. Preview move now focuses the quoted tile above the controls. Back to sites and Escape restore the list, original camera and inspection mode. An early implementation left the camera at the destination. After closing the list the original (298, 216) tap missed West Adams. Restoring the camera made that tap work again.

In Chromium touch emulation, check every other listed site in each fixed opening, in both languages. Compare coordinates, movement cost and flag timing with the seat's settlement assessment. Return after each preview and compare the saved game with its starting bytes. All 102 previews passed (13 LA, 14 SF, 13 San Diego and 11 Channel Islands per language). Giving long names their own line raised the smallest gap between toolbar and quote from 43 to 54 CSS px at 480 × 320. At 320 × 568 the actions stack below the quote. Inspect, preview and Escape also passed at phone fullscreen and 1280 × 800.

Run `node scripts/playtest-landscape.mjs` with Playwright and Chromium. The local room used an English host and Chinese guest. Review and return left the revision unchanged. Confirmation advanced both seats once and preserved the guest's fog. In a separate injected ownership change, the move was still legal but the site became invalid. The obsolete quote closed without sending an order.

Across the eight map/language pairs, returning from preview and founding in place opened the supply and production checks. All 48 supply pictures decoded, all 64 opening cards had artwork, the 56 enabled choices reached review or placement and later unlocks stayed hidden. Staged LA and SF incoming reports replayed 6/6 then 5/6 in both languages. Fullscreen, minimap, site placement and 50 city checks passed. All 1,178 checks in `npm test` passed, including private discovery, worked landmark bonuses, frontier cutlines and old saves. `npm run playtest` ran 18 fixed campaigns twice. Each pair matched. One set totaled 906 rounds, 7,800 attacks and 274 captures.

Tradeoff: choosing a different site now costs one more tap. Timing describes the current board and cannot promise that a tile will remain available next turn. No rules, save format or network protocol changed. Next, can the water and growth estimate stay visible during preview without covering the destination on a small screen?


## Reach West Adams without switching modes

Start from `3011714`, Los Angeles, Large, Standard, seed 12, two seats. In Chromium touch emulation at 480 × 320 with 59 px on each side and 21 px below, tap (298, 216) with the initial settler selected. In both languages the turn panel intercepted the order. Inspect could identify 20,16 but did not offer a move. The minimap inset also squeezed the settlement key over the map center.

Hypothesis: if both modes use the same single row of turn controls and the survey reserves space for the chart only where they overlap, the first tap will preview 20,16 without panning. Cancel must change nothing. Only confirmation may move the settler.

Keep the change. The first tap now previews West Adams for 2 movement points, with 0 left. Both turn buttons measure at least 44 × 44 CSS px. Cancel preserved the solo save byte for byte. With an English host and Chinese guest in a local room, cancel preserved the revision, confirm advanced it once for both seats, and the distant guest could not see the moved settler. The existing Inspect and 19,16 routes still work.

Sample the usable viewport every 10 CSS px, starting 5 px inside the edges. Count hits on the atlas, with the minimap folded. These measure exposed screen positions, not reachable hexes.

| Viewport · side/bottom insets | Move EN | Move 中文 | Inspect EN | Inspect 中文 |
| --- | --- | --- | --- | --- |
| 480 × 320 · 59/21 | 393 → 438 | 419 → 472 | 465 → 438 | 498 → 472 |
| 568 × 320 · 44/21 | 599 → 629 | 662 → 680 | 696 → 678 | 738 → 715 |
| 844 × 390 · 47/21 | 1722 → 1794 | 1786 → 1858 | 1854 → 1839 | 1913 → 1898 |
| 390 × 844 · 0/34 | 2116 unchanged | 2227 unchanged | 2116 unchanged | 2227 unchanged |

Tradeoff: keeping the turn number visible and both buttons stationary costs some Inspect area. When space runs short, View sites replaces the flag legend and hint. A first layout exposed the destination but still lost overall movement area at 480 × 320, so it was discarded. No rules, save format or room protocol changed.

Run `node scripts/playtest-landscape.mjs` with Playwright and Chromium. All 14 cases passed. Separate touch checks on all four maps in English and Chinese kept the center clear and opened View sites with the minimap folded and expanded, in ordinary and fullscreen play. LA also passed fullscreen move review, cancel and Skip turn. Fullscreen, minimap, construction and 50 city checks passed. Across eight openings, 48 supply images decoded and 64 production cards rendered artwork. All 56 enabled choices reached review or placement, Settler remained population locked and later projects stayed hidden. Staged incoming reports on classic LA and SF replayed 6/6 then 5/6 in both languages.

All 1,178 checks in `npm test` passed, including frontier cutlines, fog, worked adjacent landmark bonuses and legacy saves. `npm run playtest` repeated all 18 fixed campaigns twice with identical results within each pair. One set totaled 906 rounds, 7,800 attacks and 274 captures.

The touch checks used emulation. Next, can the flag meanings be shown inside View sites on narrow screens without obscuring the selected tile or moving either turn button?


## Inspect a coastal tile and return to orders

On `517cdd9`, start Los Angeles, Large, Standard, seed 12, two seats. In Chromium touch emulation at 480 × 320, reserve 59 px on each side and 21 px below. Tap Inspect, then (298, 216) without dragging or zooming. The turn panel intercepted the tap in both languages. Separately, tapping Unit needs orders opened and then immediately closed the command drawer in the same click.

Hypothesis: a single row of turn actions and a compact survey key should expose West Adams at 20,16 while keeping both actions and View sites available. Dismiss the old drawer before the turn action so the next unit's orders stay open.

Keep the change. Both languages opened 20,16 directly. In solo this tile has a trading post. The two-human opening generates an ordinary district here, so the room test checks the location rather than assuming a station. The host inspected it without advancing the room revision. The next-unit button returned to the settler at 19,14. The host then canceled and confirmed a move to 19,16 and the guest saw the same new revision without seeing the distant settler. Restore 568 × 320 before focusing the settler for that separate movement check.

Count samples reaching the map in Inspect, every 10 CSS px starting 5 px inside the usable edges. These are hit tests, not counts of tiles. The canvas still fills the window.

| Viewport · side/bottom insets | English before → after | 简体中文 before → after |
| --- | --- | --- |
| 480 × 320 · 59/21 | 365 → 450 of 1,080 | 395 → 484 of 1,080 |
| 568 × 320 · 44/21 | 595 → 696 of 1,440 | 662 → 733 of 1,440 |
| 844 × 390 · 47/21 | 1,722 → 1,854 of 2,775 | 1,786 → 1,913 of 2,775 |
| 390 × 844 · 0/34 | 2,086 unchanged | 2,227 unchanged |

Run `node scripts/playtest-landscape.mjs` with Playwright and Chromium. All 11 cases passed, including four maps in both languages and a local two-seat room. The three controls passed nine hit tests each and remained at least 44 px tall in the tested short landscape layouts. The command close button now clears the header. In separate LA checks, Skip turn advanced to round two in ordinary and fullscreen play in both languages.

Open View sites from Inspect and found the opening city on all eight map/language pairs. All 48 ledger pictures decoded and all 64 production cards rendered nonempty illustrations. Seven choices per opening reached review or placement, Settler stayed population locked and advanced projects stayed hidden. Incoming battle replay reached 6/6 then 5/6 in both languages on classic LA and SF. Fullscreen, construction placement and 50 city cases passed. All 1,139 checks in `npm test` passed, including private discovery, worked natural wonder bonuses and old saves. `npm run playtest` repeated 18 openings twice with identical results, matching the previous 906 rounds, 7,800 attacks and 274 captures per set. No rules, save or room protocol changes.

Tradeoff: short touch screens temporarily omit the turn number when both actions are present in Inspect. The survey explanation returns when leaving Inspect. The command drawer can require more scrolling. Tested in emulation only. In normal movement mode the same tap at (298, 216) still fails to preview the reachable 20,16. Next, can players preview that move directly from the inspected tile while retaining explicit confirmation?

## Can the bottom buttons and visitor counts both accept taps?

On `6192259`, load Los Angeles, Large, Standard, two seats, seed 12. In Chromium touch emulation at 568 × 320, reserve 44 px on each side and 21 px below. The footer added its text height to the bottom inset while the dock used the larger of 24 px and the inset. The buttons ended at y=293 and the visitor bar began at y=279. Tapping Planning 4 px above its lower edge opened the visitor explanation in both languages.

Hypothesis: reserve one line for the counts above the home indicator, then position the dock, turn panel, drawers and order previews relative to that line. All four buttons should receive taps along the bottom edge without losing the visitor explanation or the ability to confirm a move.

Count hits with `elementFromPoint` at the center and 4 px inside both edges on each axis, nine points per button across Planning, Roster, Battles and Command. The scores below are per viewport with the visitor explanation closed.

| Viewport and bottom inset | English before → after | 简体中文 before → after |
| --- | --- | --- |
| 568 × 320, 21 px | 24/36 → 36/36 | 25/36 → 36/36 |
| 480 × 320 and 844 × 390, 21 px | 24/36 → 36/36 | 25/36 → 36/36 |
| 390 × 844, 34 px | 24/36 → 36/36 | 25/36 → 36/36 |
| 568 × 320 and 320 × 568, no inset | 36/36 → 36/36 | 36/36 → 36/36 |

Keep the change. At 568 × 320 the buttons now end at y=276. Run `node scripts/playtest-landscape.mjs` with Playwright and Chromium. The 11 cases include all four maps in both languages, portrait overflow and an in-memory room. Each lower-edge tap opened the intended panel. The counter still expanded and closed. With insets, the host could cancel and then confirm the move to West Adams. The guest received the same revision without seeing the distant settler. Rotation retained the full-window canvas.

Separate checks at 568 × 320 used the same insets. Found the opening city and open Treasury on each map in both languages. All six ledger images decoded in each case. Scrolling through production showed eight nonempty illustrations each time. The seven enabled choices reached review or site placement and returned, Settler was population locked, and advanced projects stayed hidden. Repeat the six incoming attacks from the classic LA and SF fixture below. In both languages at 568 × 320 and 320 × 568, open Battles at its lower edge, filter to incoming, replay 6, step back to 5 and exit.

All 1,139 checks in `npm test` passed, including private landmark discovery, worked adjacent yields and legacy saves. Fullscreen and construction placement passed four cases each. All 50 city scenarios passed. `npm run playtest` reproduced 18 openings twice with identical results, matching the prior 906 rounds, 7,800 attacks and 274 captures per set. No changes to rules, saves, visitor tracking or room protocols.

Tradeoff: long counts can require horizontal scrolling. The controls sit 17 px higher with a 21 px bottom inset. On the English 480 × 320 opening with 59 px side insets, 365 of 1,080 points reached the map, down from 407. Sample every 10 px starting 5 px inside the usable edges. The center remained tappable. These measurements simulate safe areas, not device gestures. Next, can a player inspect a tile immediately behind the turn panel without dragging the map or losing access to orders?

## Can a player reach both ends of the toolbar after rotating a phone?

On `966a5f7`, load Los Angeles, Large, Standard, two seats, seed 12. With 44 px reserved on each side of a 568 × 320 viewport, the first English portrait started at x=526, beyond the ribbon's right edge at x=524. At 932 × 430 with 59 px reserved, Reset map view started at x=890, beyond the usable edge at x=873. Hypothesis: reserve a full portrait, compress the tools when space is tight and honor the right inset when the toolbar sits above diplomacy. Both controls should be reachable without scrolling.

Use Chromium touch emulation with a 21 px bottom inset. Count a point only if it lies between the side insets and hits the intended control or a child. Sample the center and 4 px inside each edge along both axes. Chromium changes the CSS environment but does not block touches in the simulated cutout.

| Viewport · inset per side | Control | English before → after | 简体中文 before → after |
| --- | --- | --- | --- |
| 480 × 320 · 44 px | First portrait | 0/9 → 9/9 | 0/9 → 9/9 |
| 568 × 320 · 44 px | First portrait | 0/9 → 9/9 | 9/9 → 9/9 |
| 568 × 320 · 59 px | First portrait | 0/9 → 9/9 | 3/9 → 9/9 |
| 932 × 430 · 59 px | Reset map view | 0/9 → 9/9 | 0/9 → 9/9 |

Keep the change. Run `node scripts/playtest-landscape.mjs` with Playwright and Chromium. Across the four maps and both languages, five portrait-to-landscape sizes per opening kept a full-window canvas and separate controls. Taps opened and closed the dossier. The existing LA move still reached 19,16. In a local room, the English host and Chinese guest received the same revision without exposing the distant settler. Both seats also passed rotation checks.

In a separate 568 × 320 pass with 44 px side insets, zoom in and reset, then found the starting city on each map in each language. Scroll each of the eight illustrations into view to trigger lazy rendering. All 64 cards showed nonempty pictures. The seven enabled cards per opening reached review or site placement and returned. Settler stayed population locked. Advanced projects stayed hidden. All 81 catalog files decoded, including six resources. This does not check every late-game model.

All 1,139 checks in `npm test` passed, including exploration, adjacent yields and legacy saves. Fullscreen and site placement passed four checks each, and all 50 city scenarios passed. `npm run playtest` repeated 18 openings twice with identical replays. Each set matched the prior 906 rounds, 7,800 attacks and 274 captures. No game rule, save or API changes.

Tradeoff: ordinary short landscape layouts up to 660 px wide omit the diplomacy label. At 480–540 px Inspect and Layers keep their text but drop the icons. Tests used simulated insets, not physical phones. With a 21 px bottom inset at 568 × 320, the visitor counter starts at y=279 while Planning ends at y=293. A tap 4 px above the lower edge missed Planning in both languages. Next, can the counter clear the bottom buttons without covering the move preview?

## Can a settler review a move without opening diplomacy?

The last replay check left an overlap in ordinary landscape play. On `87f9db2`, load Los Angeles, Large, Standard, seed 12, two seats, 568 × 320 with touch. The settler starts at 19,14. Tap (267,252) to preview 19,16. Diplomacy intercepted the middle and right columns of both English controls. Test whether moving diplomacy alongside the map tools leaves the whole button reachable without hiding the selected unit or removing access to civilizations.

Count hits with `elementFromPoint` at the center and four pixels inside each edge on both axes. Run `node scripts/playtest-landscape.mjs` with Playwright and Chromium installed. The script uses local assets and an in-memory room.

| Control | English before → after | 简体中文 before → after |
| --- | --- | --- |
| View sites | 3/9 → 9/9 | 9/9 → 9/9 |
| Confirm move | 3/9 → 9/9 | 9/9 → 9/9 |
| Survey button height | 20 → 44 px | 23 → 44 px |

Keep the layout. In Chromium, all four maps and both languages kept a full-window canvas, tappable center, survey and civilization controls at 480 × 320, 568 × 320, 640 × 320 and 844 × 390. Open both panels at 568 × 320. Cancel and confirm the LA move in each language. In the local English host and Chinese guest room, only the confirmed move advanced the revision. The guest could not see the distant settler.

In a separate pass, found the starting city and review a Scout on all eight map/language pairs. The same eight opening projects appeared, with advanced units and universities absent. Chromium decoded all 81 catalog illustrations, including six resources. This checks the files, not every live 3D preview. The 1,139 checks in `npm test` include private natural wonder discovery, worked adjacent yields and old saves. The fullscreen, sitebar and 50 city scenarios passed. `npm run playtest` repeated 18 openings twice. The totals per set still match the prior record of 906 rounds, 7,800 attacks and 274 captures. No rule, API or save changes.

Tradeoff: at 480–600 px wide on short landscape displays, the header drops the written game and region names and the economy row can scroll. The narrowest layouts also omit the diplomacy label. Device cutouts were not emulated. Next, can a player on a notched phone still tap both the last map tool and the first portrait without scrolling after rotating into landscape?

## How much protection survives the next hit?

On `efe7033`, a combat unit in a city reduced incoming damage but lost no HP while the city stood. Test whether charging each occupant a quarter of the city's actual loss weakens the next defense without letting a ranged attack take the city. Keep the existing bonus of 30% of base strength scaled by remaining health. Round both results to the nearest point. Neither percentage comes from another game's rules.

Reproduce with the classic LA fixture, a 100 HP city at 4,7, no buildings and fresh Rangers at 5,7 and 4,6. Fire both before healing. The first shot did the same city damage in both builds. Previously the defenders took zero damage and the second hit repeated the first.

| Occupant | Initial defense bonus | First city loss | Occupant HP after hit | Next bonus | Next city loss |
| --- | ---: | ---: | ---: | ---: | ---: |
| Builder | 0 | 35 | 60 → 51 | 0 | 35 |
| Militia | 13 | 22 | 100 → 94 | 12 | 23 |
| Wounded Militia | 6 | 29 | 50 → 43 | 5 | 30 |
| Armored Column | 20 | 15 | 130 → 126 | 20 | 15 |

Keep the change. In the Large seed 12 browser setup described below, set the city to 20 HP. Load the same pre-change saves in both clients. On LA and San Diego in English and SF and Channel Islands in Chinese, the first hit took the city to zero and left 3 of 8 Militia HP instead of 8. The second hit defeated the survivor. Neither shot changed ownership. Canceling entry preserved the save. Tapping the map, confirming entry and choosing Keep transferred the city. The 1 HP case still rounds to zero collateral.

With both a Militia and Builder inside, the extra detail initially put the confirmation button below the fold. At 320 × 568 both languages now fit a 44 px button without scrolling. The defender's alert and manual replay show both HP changes. In 568 × 320 landscape the report can require a swipe. Map controls return on dismissal. A pre-existing overlap between the ordinary movement hint and diplomacy remains on that narrow landscape screen. These were Chromium touch emulations, not physical phones.

All 1,139 tests passed with `npm test`. Two authenticated local room seats agreed on previews, occupant deaths, reports and entry. The server rejected a stale confirmation. The opening production lists for all four maps hid advanced projects in solo and private seat views. The wonder checks still require discovery and a worked neighbor. No save conversion is needed.

In `npm run playtest`, both builds reproduced all 18 scenarios twice (seed 417003 plus seats). Counting each scenario once, rounds went from 908 to 906, attacks from 7,854 to 7,800 and captures from 252 to 274. No winner or victory type changed. The cost was more city transfers in both openings for three-seat SF (15 → 19 each) and four-seat San Diego (20 → 27 each). The counts do not distinguish repeated recaptures from first conquests. These paired games share seeds and cannot establish general balance.

One limit showed up in four additional LA room games from normal starts. Firing once per round took the city from 100 to 79 HP and the Militia from 100 to 95. By the next shot the city had repaired to 99 and the Militia was back at 100, restoring the full defense bonus. Next, compare time to breach with one versus two Rangers, with and without a one-harvest pause on healing after collateral damage. Leave healing unchanged until that comparison.

The deployed LA room reproduced those two hits on turns 10 and 11. Both players saw the same health and report after reconnecting. On the public English LA replay at 1280 × 810, the diplomacy bar still covered the right end of the heading area. Hide it during a report on desktop as well. Three points across the incoming and replay headings now hit the text, and dismissal restores the bar. This layout adjustment leaves the simulated rules unchanged.

## Breaking a city and entering it

On `4b13ba6`, the attack preview treated 1 HP as a breach. With an 8 HP Militia inside a 1 HP city, the first shot killed the Militia, the second took the city to zero and a third could claim it from a distance. Moving in was blocked. Test whether one threshold shared by the forecast, attack and route planner makes ownership predictable. Only entry should grant the occupation decision.

Use a Large map with seed 12 and three human seats. Found all three capitals, end each turn, set the second capital to 1 HP and put an 8 HP Militia inside. Place three fresh rival Rangers on the first three neighboring land hexes. Load the save, fire twice, open the third unit's entry preview and cancel it. Tap the center, confirm capture and keep the city. Use the same save for both builds.

| Browser test | Center | First hit | Second hit | Entry |
| --- | --- | --- | --- | --- |
| English LA, 1280 × 810 | 10,12 | City 1 → 0 | Militia 8 → 0 | Rangers |
| Chinese SF, 390 × 844 | 11,7 | City 1 → 0 | Militia 8 → 0 | Rangers or cutter from 11,6 |
| English San Diego, 1280 × 810 | 27,16 | City 1 → 0 | Militia 8 → 0 | Rangers |
| Chinese Channel Islands, 390 × 844 | 37,23 | City 1 → 0 | Militia 8 → 0 | Rangers |

In each Chromium check the city stayed with its owner through both shots. Cancel preserved the save, the tile received the tap, entry spent all movement and Keep transferred the city and land. At range two in LA, a hit against 20 HP also stopped at zero without spilling onto the guard. The phones were emulated. A route test caught a detour when a short entry and a long entry both used up the turn. Pathfinding now compares terrain costs before charging the remaining movement.

Two authenticated seats on the local room server agreed on both HP changes and the battle reports. The server rejected premature entry, firing at a cleared city and a duplicate occupation order. A third-seat check awarded the city to the entrant even when another player opened the breach. Legacy saves, repaired breaches, exposed civilians, blocked routes and both old river layouts have regression checks. All four opening production lists hid advanced units. Natural wonder tests still require discovery and a worked adjacent tile for the yield.

Keep the change. All 1,134 tests passed with `npm test`. Easy, Normal and Hard governors chose to enter and keep the cleared city in all 12 staged map and difficulty pairs. In `npm run playtest` the 18 standard and scout-first scenarios (seed 417003 plus seats) each reproduced twice per build. Counting each scenario once, rounds rose from 844 to 908, attacks from 6,790 to 7,854 and captures from 242 to 252. The winning civilizations stayed the same. Both San Diego three-seat openings switched from conquest to science victory. Results share seeds and do not estimate general win rates.

There is a real cost to the extra step. SF duels went from 38 to 49 rounds and from 6 to 14 captures. The counts alone cannot distinguish repeated recaptures from new conquests. Next, test whether reserving a reachable formation for entry before an AI bombardment shortens the time from breach to sustained control in that SF opening.

## Refreshing the homepage screenshots

Run `npm run capture:features -- ../homepage-review` with Playwright and Chromium installed. Set `CHROMIUM_PATH` to use a local browser. The script plays three seeded openings offline and renders each position twice in the game client, once in English and once in Chinese. Without a directory argument it writes to a fresh temporary folder.

Check the city, technology tree and spectator view against the captions and alt text in `docs/index.html`. Copy the six reviewed `feature-*.webp` files to `docs/art/`, then run `node scripts/publish-pages.mjs --refresh-room-assets` to regenerate the four map previews from the setup screen and refresh asset URLs. Run `node --test tests/homepage-media.test.js` before publishing.

## Following the action and rotating a phone

In a local two-player room with a separate observer, end a turn and follow the public handoff. Check for intermediate positions and an exact landing with the original zoom and tilt. Repeat while dragging, toggling Follow and enabling reduced motion. The camera moves locally. Room revisions, speed controls and the action queue are unchanged. Run `node --test tests/atlas-camera.test.js tests/fullscreen-control.test.js` for controlled frame timing, rapid changes at 32×, interrupted WebKit requests and browser-initiated exits.

Run `npm run playtest:fullscreen` with the Chromium setup below. It rotates 390 × 844 and 320 × 568 touch viewports, enters fullscreen in landscape, rotates back and exits. It tests native and fallback modes in both the campaign and an offline gallery. On `9e9eae7` the fallback changed the icon without exposing more map in landscape. The check now measures the canvas, samples accessible map points and checks the controls after each turn of the phone. These browser tests do not simulate every device cutout or browser toolbar.

## Confirming a university site on a 320 × 568 phone

Repeat the two-seat charter check from `05f62d2` with the granary at 4/10. On `28d7e66`, reaching **Confirm site** took 79 pixels of scrolling in English Los Angeles (10,7) and 78 in Chinese San Francisco (5,5). After a parcel tap, both reviews now fit in 184 pixels of content with zero scroll. The selector, terrain, 5 gold fee, 4/10 saved production and 44-pixel-tall confirmation button passed simultaneous hit tests. **Details** shows the full quote. Closing it leaves the parcel selected.

Run `npm run playtest:sitebar` with Playwright and Chromium installed (`npm install --no-save playwright` and `npx playwright install chromium`, or point `CHROMIUM_PATH` to an installed browser). The check serves local assets, taps the map and verifies the order in the save. It also checks both languages at 1280 × 800, where the full quote stays open. These are browser emulations. Physical phones were not tested.

In separate local two-human rooms, each combination of language and map submitted one order. Both seats moved from revision 5 to 6. The owner had 15 gold, the selected UCLA parcel and 4 production saved for the granary. The desktop placement panel screenshots matched the previous version in both languages.

## Reading a surveyed resource while choosing a move

In the SF Large opening at seed 12 on a 390 × 844 phone, orange fruit at 23,9 occupied just one or two pixels per fruit. A settlement flag shared the tile. Construction could also replace the resource model. Test whether a separate symbol can identify a surveyed deposit while leaving the existing hex, order and sight rules intact.

Use a save from `7cb8dcf`. Open each map with the starting settler at 165%, inspect a neighboring deposit before surveying, spend one movement on Survey, then inspect that same hex again. With the camera held still, compare canvas pixels with the icon layer on and off. Count pixels within the target whose summed absolute RGB change exceeds 40 at device pixel ratio 1. Tap the center of that difference, check the inspector name and art, then order the settler onto the same tile using the last point of movement.

| Large map, seed 12 | Target | Icon pixels | Changed pixels at a hidden deposit | Move |
| --- | --- | ---: | ---: | --- |
| LA, desktop English | Stone 18,14 | 666 | 0 | Confirmed |
| SF, Chinese touch | Citrus 23,9 | 453 | 0 | Confirmed |
| San Diego, desktop English | Grain 21,12 | 673 | 0 | Confirmed |
| Channel Islands, Chinese touch | Citrus 20,31 | 158 | 0 | Confirmed |

Also check SF seed 1 at 24,15 for fish, LA seed 2 at 16,7 for timber and LA seed 3 at 19,7 for iron. All seven taps reported the expected deposit and image or model. No deposit appeared before survey. Reload with the layer disabled, then enabled, on both screen sizes. The guide illustration decoded at 1080 × 642 in both languages. A two-seat room keeps unsurveyed land hidden and remembers surveyed shoals after departure. A three-seat check shares the chart only with the ally.

Run `npm test` and `npm run playtest`. The reference suite passed 1,114 tests and the candidate passed 1,119. No file in the 67-module playtest dependency graph changed. The 18 standard and scout-first openings, each repeated twice at seed 417003 plus seat count, reproduced the same action and final state hashes. One run of all openings totals 844 rounds.

Keep the icon layer. Its drawings use the existing filtered board, with no new pointer targets, save fields or server actions. At regional zoom the symbols reduce to colored dots. Crowded sites may lose their icon to protect a command, army or label. The pixel measurements establish visibility and tap accuracy, not how quickly a person recognizes the symbols. Next, compare recognition errors for grain and citrus at regional zoom on a phone using distinct silhouettes in place of dots.

## Choosing a promotion and recognizing formations on the coast

Baseline `2de53cc`. Give a 20 HP unit 3 combat XP and one remaining movement point. If experience unlocks an order, the player should be able to defer the reward, see the exact result and claim it once, at the same strength as with full movement. For a given Modern target, the most expensive Industrial upgrade must cost less than the cheapest Frontier upgrade. Avoid revealing pending decisions to another seat.

| Check | Before | After |
| --- | --- | --- |
| Large, seed 12. LA and San Diego desktop in English, SF and Channel Islands at 390 × 844 in Chinese | Automatic level 2, no promotion order on all four maps | Level 1 until tapped. All four saves then show level 2, 70 HP, 3 XP and 0 movement. The roster hint clears. |
| Rank tab in both projections | Confirmed level only | The owner sees a gold tab with enough XP and movement. A rival sees only the confirmed level. |
| Authenticated two-seat promotion with 8 XP | XP set the level automatically | One level, 10 → 60 HP. The rival sees the level and HP. A retry returns 409. |
| Four direct routes on the same seed using older saves | No direct order | Four selectable quotes. With 128 gold, Militia, Rangers, Revenue Cutter and Pike Guard left 26, 56, 35 and 32 respectively. |
| Large and larger SF maps with full exploration | Two depictions of the Golden Gate Bridge | One spanning the crossing, with clear landings |

Keep the changes. The 19 routes all cost less than a new unit. For armor, artillery and destroyers respectively the highest Industrial prices are 84, 48 and 60 gold. The lowest Frontier prices are 96, 72 and 93. A two-seat check charges 102 and 78 gold for the same armor target from different predecessors. The direct order trades gold for a saved turn. Going through an intermediate unit can still give a second heal on the later turn. Previously earned automatic ranks migrate once, without a heal. Lifetime XP and drills survive both promotion and refit.

For the visual comparison use SF seed 12 at 1120 × 700, pitch 0.7, yaw 0.24 and zoom 0.64. The distant terrain sample fell from 82,143 to 68,683 triangles. A separate close classic SF view at zoom 2 rose from 16,919 to 24,104. The CPU renderer took a median 5.4 ms instead of 4.5 ms for 27 figures over 46 measured frames on this machine. The added near detail costs time. These measurements exclude the full interface and do not establish speed on phones. Check 216 color samples on WebGL and software rendering, 81 decoded catalog images including six resources, 36 bearings on the home model and six browser widths from 320 to 1440. The cover draws on interaction or resize and does not run an idle animation.

Run `npm test` and `npm run playtest`. The spectator timing fixture now uses seed 12 to isolate a 500 ms turn handoff. Seed 2 can finish a Scout on that harvest and correctly plays a separate 2 s highlight. No production timers changed.

Repeat each of 18 standard and scout-first AI openings twice using seed 417003 plus seat count. Both builds reproduced their own action hashes. Counting one run per opening, the new AI issued 1,338 promotion orders. Median length changed from 49 to 48 rounds. Capture decisions fell from 354 to 242, including 48 to 21 in four-seat San Diego. These counts alone do not identify immediate recaptures. Conquest wins rose from 8 to 10, and launches fell from 708 to 556. This small paired sample includes correlated openings and combines the refit and promotion changes.

Next question: do governors defer new ships because they spend gold on direct upgrades? Replay the same seeds with only the bot's choice of direct versus staged upgrades changed. Compare ship launches per coastal city-turn, gold spent on refits and the first turn a ship is affordable.

## Water, city borders and taking a breached city

Compare against `c1a47d3`. With a net two food per harvest, an opening site beside fresh water should gain its first resident before the coast, followed by inland sites. With two close cities, every way to acquire a particular parcel should identify the same sponsor. A ranged unit should be able to secure an undefended breach on its next turn, even when the defender collects an intervening harvest.

| Fixed check | Previous behavior | Result |
| --- | --- | --- |
| Large LA seed 12, SF seed 11, LA seed 3, in that order | Growth after 4, 4, 4 harvests | 3, 4, 5 at the same surplus |
| Large LA seed 50413, waterways off, center 20,14 | 18 third-ring sites allowed | None allowed, 18,10 on ring four remains legal |
| Same opening, neutral parcel 19,12 | City list order affected automatic growth | Purchase, charter, border overlay and growth agree on c4 |
| Classic LA, full health on 10,7 and 11,8 | Armor hit militia for 68, reverse hit for 42 | 100 and 21. Armor against armor fell from 68 to 61 |
| LA and SF, incoming Rangers hit a 10 HP city | Bombardment stopped at 1 HP | The replay shows 10 to 0, no retaliation. A follow-up capture leaves the shooter in place |
| Fit region in 3D, 1100 × 730, LA, SF, SD and Channel Islands | 2–24 pixels in the light gold sample | 2,684–2,916 with the dark-edged perimeter |

In Chromium, survey and found cities in English and Chinese, then repeat the growth checks with two authenticated local seats. Also check the San Diego and Channel Islands coast. A failed AI founding order exposed a blind spot on ring three. The server now answers whether the settler's own tile is unavailable without identifying an unseen town. A two-seat siege test verifies the breach and battle record. A cutter can secure the river city without waiting for infantry. The phone and desktop previews now say **Confirm capture** and show 0 to 1 HP on an undefended breach. The earlier preview showed zero damage, obscuring the result.

Load older campaigns with Steam Power and Motorization. In LA desktop English and SF touch Chinese, purchase the two-range Cannon Company and then, in the later opening, the three-range Self-Propelled Artillery. Verify the latter is hidden at Steam Power. Browser decoding succeeded for all 81 catalog images, including six resources. Keep existing forces, orders, municipal holdings, stored food and earned scout rewards. Retire ongoing field contracts. The source download contains the entire tracked project at the ZIP root.

All 1,094 tests passed. Run each of the 18 standard and scout-first openings across LA, SF and SD twice with seed 417003 plus the seat count. The repeat hashes matched within each build. Counting one run per opening, median length changed from 52 to 49 rounds, conquest wins from 6 to 8 and new cities from 114 to 104. The effect combines all rule changes. These are fixed AI comparisons, not a human win-rate estimate.

Keep the new rules. The trade-off is more frequent city turnover. Total capture decisions rose from 218 to 354. Four-seat San Diego reached 48 in 56 rounds with only four cities founded. In large LA seed 17, the governor's second city also moved from turn 17 to 19. Some crowded eight-seat openings need the existing larger-map fallback. Next, replay San Diego seed 417007 and count reversals on the same city within two rounds. Test whether prioritizing a garrison after capture reduces that count without blocking a lone ship's legal occupation.

## Checking a university charter before switching construction on a phone

Use the fixed two-seat classic opening at `86a4235`. Give the first seat Charter, Public Works and 20 gold. Start a granary in the capital and set its progress to 4 of 10. In a 320 × 568 touch viewport, open Planning, select the city, choose UCLA and tap the center of a legal parcel. Check whether the player can read the 5-gold charter fee and saved granary progress while confirming the selected land.

| Immediately after the parcel tap | Current panel | Trial with buttons pinned to the bottom |
| --- | --- | --- |
| Charter fee fully visible | Yes | Yes |
| Confirm site fully visible | No | Yes |
| Selected parcel selector and terrain fully visible | Yes | No |
| Saved production fully visible | No | No |

English Los Angeles (10,7) and Chinese San Francisco (5,5) gave the same results. The panel measured 193 CSS pixels high in both layouts. In the current panel, scrolling the confirm button into view moved the panel by 79 pixels in English and 78 in Chinese. At those positions saved production was readable in both languages, and the complete fee row remained visible only in English. In the trial the enabled button could be tapped immediately, overlapping content the player needed to check. In a local two-human Los Angeles room using the same opening, a Chinese seat confirmed the charter and both seats read revision 6. The owner had 15 gold, the chosen UCLA site and 4 production banked for the granary.

Discard the pinned controls. Touch emulation and element hit tests measured which controls and text were exposed. Reading speed and physical-device accuracy remain unmeasured. Next, try a compact review row after a university parcel is selected: show the parcel, fee and banked work beside confirmation, with the full quote available on demand. Repeat the same two openings and require all three values and the enabled button to be readable together without a scroll.

## Reach the parcels on both sides of a city on a phone

At `ecd8e7a`, load the first seat of a two-player classic campaign with Public Works completed. At 320 × 700 CSS pixels, open Planning, tap the first city and choose city production for a granary. Use the initial camera and test each legal parcel at its projected center, without dragging, zooming or using the parcel list. Moving the picker below the city and centering the camera in the exposed area should make the missing parcel directly selectable.

| Opening and language | Directly reachable centers before | After | Previously missed parcel |
| --- | --- | --- | --- |
| Los Angeles, Chinese | 2 of 3 | 3 of 3 | 10,7 under the panel |
| San Francisco, English | 2 of 3 | 3 of 3 | 5,5 under the panel |
| San Diego, Chinese | 2 of 3 | 3 of 3 | 11,6 beyond the right edge |

Chromium touch input selected each exposed center and the city saved the last confirmed parcel. The map itself measured 320 × 700 throughout. A large Channel Islands opening (seed 1212, found on the starting hex) also queued the chosen parcel. The same workflow succeeded in English San Francisco at 320 × 568, landscape Los Angeles at 700 × 390 and desktop Los Angeles at 1280 × 800. In a local authenticated two-human Los Angeles room, start both seats normally and load the same classic game into the test room. Seat 0 queued a granary on 11,8 by touch. Both seats then read revision 6, one above the pre-order revision.

Keep the bottom panel for portrait widths up to 480 pixels. It opens up the sides at the cost of space below the city. In Chinese Los Angeles it initially covered the lower 189 pixels above the dock, and a longer quote can require scrolling within the panel. The test measured parcel centers in a browser touch viewport. It did not measure finger accuracy on physical devices or reachability of all parcels in mature cities. Next, check whether switching a partly built project to a university on a 320 × 568 screen keeps both the charter cost and the confirmation button in view after a site is selected.

## Distinguish reports opened out of order

At `f7c7e4c`, repeat the six-attack opening below on a 390 × 844 touch viewport. From the incoming journal, open reports 6 and 4, returning to the list each time. Reload the campaign and compare the three immediately reachable replay buttons. Test whether a defender can distinguish report 5 from its two manually reviewed neighbors using the button labels alone.

The baseline showed the same replay action for all three. The candidate showed “Replay again” for 6 and 4 and “Replay on map” for 5. Tapping 5 reached 5 / 6. The pending-attack shortcut still reached 1 / 6. The list kept 6, 5 and 4 within tap reach. The map alert stayed at 126 CSS pixels on Chinese Los Angeles and 145 on English San Francisco. Chinese San Diego reproduced the candidate result. A defender rejoining an authenticated two-seat Los Angeles room saw the same labels after six attacks.

Keep the labels. Manual opens are recorded per seat on this browser within the retained journal. Automatic playback leaves the standard action in place. Earlier browser records contain no individual open history, so their labels begin accumulating on the next manual review. This trial measured which reports could be identified and tapped. Player reading speed is still unmeasured. Next, test whether the city production picker on a 320-pixel screen leaves enough of the map exposed to select a legal construction parcel on the first tap.

## Resume incoming reports after an interrupted review

Use the six-attack opening documented below at reference `4a27bda`. On a 390 × 844 touch viewport, open the first pending report, advance to the second, and reload directly from the pinned replay. In a second fresh game, open report 6 first and reload. A useful checkpoint should remove two repeated reviews in the first case and preserve reports 1 through 5 in the second.

The reference shortcut restarted at 1 / 6 in both cases. With a checkpoint at the last consecutive reviewed incoming report, the first case resumed at 3 / 6 and the second at 1 / 6 in Chinese Los Angeles, English San Francisco and Chinese San Diego. In a separate Los Angeles two-seat room, the defender viewed the first two of five reports. The opponent made a sixth attack and ended the turn while the replay was open. After reconnecting the defender stepped through reports 3 to 6, returned to the map and cleared the alert. Both seats still read room revision 12.

Keep the checkpoint. It uses the existing per-seat browser record and leaves campaign saves and room state intact. A manual review is recorded when its replay opens. Quickly advancing past a report therefore counts it as viewed. Out-of-order views beyond the first gap can repeat after reconnect. Next, test whether visibly marking such already-opened reports in the journal helps defenders find missed attacks without increasing the map alert's height.

## Choosing which incoming attack to replay first

Repeat the six-attack opening below at reference `a192bd2`. Open the incoming journal on a 390 × 844 touch viewport. Test whether an explicit journal action reaches the earliest outstanding report with one tap and zero scrolling, while the newest attack remains directly selectable. In Chinese Los Angeles and English San Francisco the baseline list started at scroll position zero with reports 6, 5 and 4 reachable. Report 1 required scrolling. With the shortcut the same three buttons remained reachable and one tap on the header action opened 1 / 6. Stepping forward through all six and returning to the map cleared the alert. The map alert measured 126 CSS pixels in Chinese and 145 in English in both builds. In an authenticated two-seat Los Angeles room, seat 1 submitted six attacks and ended its turn. Reconnecting seat 0 could replay them in order, and both seats still read revision 12.

Keep the journal shortcut. It adds a control to the incoming journal header when multiple recent attacks await acknowledgment. It uses the existing seat-specific dismissal record, so a partial review can start again at a previously viewed attack. Next, test whether restoring the last manually reviewed report across a reconnect saves taps without skipping attacks when players review them out of order.

## Reconnecting with six incoming attacks

At `658f149`, test whether opening the incoming battle journal at the earliest outstanding attack lets a returning player reach it immediately while keeping the newest attack within one tap. Use a 390 × 844 touch viewport and the two-player classic Los Angeles or San Francisco board. Clear units, cities, owners and barbarians, enable sight, and give seat 1 the first turn. In map tile order take six unused land pairs, each with the first available unused land neighbor. Place a full-health ranged attacker on the first tile and the defending militia on its neighbor. Attack once with each pair and end the turn. Resume as seat 0 with six fresh reports. In the Los Angeles room trial both players read their private snapshots and the defender rejoined by room code after the six orders and end turn.

Open the journal from the incoming alert. With the shipping interface, the centers of replay buttons 6, 5 and 4 received taps on both maps. In the candidate, opening the journal focused and scrolled to the earliest recent incoming report above the existing dismissal watermark. On Los Angeles in Chinese, the list scrolled 325 CSS pixels. On San Francisco in English it scrolled 429. Buttons 4, 3, 2 and 1 then received taps. The authenticated Los Angeles room reproduced the same two sets after reconnect. Both interfaces preserved all six reports and their chronological replay order.

Reverted the automatic scroll. It put the first attack within one tap but pushed the two newest attacks off screen, even when the player opened the list to inspect the latest alert. The dismissal watermark also cannot distinguish individual reports opened during a partial review. Next, test an explicit “Review from first outstanding attack” action that leaves the journal at its current position. Measure taps to both ends and how much map space the action takes on a phone.

## Army transports on the Channel Islands

The embarkation governor test follows one militia company from Santa Rosa to Santa Cruz. Its civilization has Celestial Navigation, a coastal lookout and no warships. The company boards on round 2, crosses the strait, lands on round 6 and attacks the coastal city on round 7. The room test follows a separate scout through research, boarding, reconnect and landfall using a player, an external agent and a spectator.

## Sailing between the eight Channel Islands

The Large Channel Islands map has 2,536 playable hexes. At reference `2053e0a`, in a two-governor campaign at seed 410612 (Normal, regional coast), the first 3,100 orders reached round 60. Ships moved 401 times and attacked 81 times. Land units used ferry crossings 21 times. To replay it, choose `channel-islands` and `large`, then apply each governor order. The map tests also check that all eight islands have coastal starts and that fleet scouting reveals the far bank before a land crossing.

## A fleet campaign in the Catalina Archipelago

Two Normal computer players ran for 60 rounds on the Large Catalina chart at seed 410612. Their fleets made 326 moves and 56 attacks. Land units crossed ferry passages four times. To replay the opening, create the two computer seats with `mapId: 'catalina'`, `mapSize: 'large'`, `waterLayout: 'coast'` and the same seed, then apply each governor order through round 60.

For mainland checks, compare the same seed on Regional coast and Large lakes and rivers. From a lake harbor, follow adjacent blue hexes to the estuary. Load the save from the opposite seat and check that only surveyed stretches of each waterway appear on the private chart.

## Reading a campaign in three dimensions

The campaign map projects terrain, buildings and units through the same camera. The depth buffer lets a hill, roof or hull cover the part of an object behind it. WebGL and the software renderer use the same triangles, normals and faction colors. The unit catalog test builds every playable unit, both barbarian patrols and their camp. It compares vertex positions between unit types and verifies that changing faction colors preserves each model’s shape.

## Give map orders where a reviewed battle alert stood

On the fixed two-player Los Angeles classic chart, put the defending scout at 9,7 and militia at 10,6. Two opposing ranged units on 10,7 and 9,6 strike the militia and end their turn. Save and resume at round two. In a 390 × 844 Chinese touch viewport, select the scout’s move command and pan once so the center of its legal 8,7 destination sits beneath the incoming alert. Open the journal, review the earlier attack, step to the later one, then return to the map.

At reference `98f0494`, both reports remained in the journal, but the 109-pixel alert returned. A tap at (202,196) hit its text, and the scout stayed at 9,7. With the change, the same pixel hit the canvas. The move confirmation opened and accepting it moved the scout to 8,7. The destination’s screen coordinates were identical before and after replay. The fix uses the existing per-campaign, per-seat dismissal record and leaves saved game data alone.

In English on Los Angeles and Chinese on San Diego, a full review also restored the move. A partial review kept the alert in both a Chinese Los Angeles game and an English San Francisco game. In a two-seat Los Angeles room, a second attack arrived after the defender had read the first. The alert stayed available, and after the defender read both reports and moved, both seats reached revision 9.

Keep the change. A single review session must cover all current incoming alerts to clear them automatically. A partial review or pending attack keeps the alert and can still cover a destination. Next, test whether a player returning to a busy room can find the first unread battle when several new reports arrive while the journal is open.

## What could the defender see at the far end of the Bay Bridge?

At reference `4ad6b19`, play the fixed historical San Francisco bridge engagement in `tests/battle-reports.test.js`. A militia attacks from 6,5 and advances into 12,4. The defender sees the arrival with 81 HP but cannot see the starting tile, starting HP or retaliation. The reference journal and pinned map replay showed only the defender’s 1 → 0 HP. The same reading from a known origin still has both health values.

We tested whether a player could recover that single recorded observation in the journal and on the map. Reopening the same save in an English desktop browser and a 390-pixel Chinese browser showed 81 HP on arrival in both places. The wording distinguishes the observed end value from a change in health. Two authenticated seats submitted and reloaded the same attack through the room service. Only the attacker’s seat knew the starting tile. A completely unidentified attacker and an older report with no observed health still have no attacker reading.

Keep the display change. Its cost is an extra line in some narrow battle summaries. This case cannot identify the attacker’s original strength. Next, check whether a defender on a 390-pixel map can step through several incoming attacks and then issue a move on a hex near the replay strip without moving the camera.

## Escort cover during a defended bay sortie

The previous garrison trial left a narrower question. If the planned firing tile is threatened, can an admiral save its cutter by declining the six-gold supply order until a second armed friendly ship covers that tile? At reference `0ed0454`, we tested a candidate that declined stores when either a visible naval enemy could reach firing range of the planned station or a visible garrison occupied the planned target, unless a friendly armed ship already had the station within its weapon range. The governor could still give other legal movement and attack orders.

**Opening.** Replay the saved two-settler San Francisco Large conquest opening `bay-sortie` used in `tests/naval-sortie.test.js`. The defender founded at 18,20, built a harbor at 18,19, trained a cutter, sent it to 19,18 and trained a militia. The attacker followed the test's harbor, scout and return voyage. Before commissioning its original cutter it bought a second cutter at the normal price, waited until it could move and held it at 18,16. Immediately before the final double end-turn of the opening, move this escort to the chosen station. Both ships regain movement before comparison. The original cutter returns to port with one movement point at round 18. In each pair the treasury, explored map, ships and orders leading up to the comparison were identical. After setup, both governors chose their own legal orders from their own observations.

| Four-round outcome, defender at 19,18 | Current orders | Require escort cover |
| --- | ---: | ---: |
| Original cutters surviving (12 starts) | 8 | 12 |
| Total attacking ships surviving (24 ships) | 15 | 23 |
| Shots fired by the original cutter | 21 | 29 |
| Cases ending with enemy city below full HP | 2 | 2 |
| Gold spent on the original cutter's voyage stores | 30 | 0 |

Escort stations were 15,15; 16,15; 17,14; 18,14; 19,14; 18,18; 19,17; 18,17; 19,16; 18,15; 17,17; and 20,16. These are variations on one coastline. At 15,15 both attacking ships sank under current orders. Under the candidate the original cutter fired in rounds 19 and 20 and had 85 HP at the next checkpoint. The escort had 7 HP. In twelve further pairs, crossing two escort stations (15,15 and 18,18) with six other defender stations from the previous trial, fleet survival rose only from 17 to 18 ships, and the original cutters fired 23 times instead of 25.

**Decision.** Withdraw the requirement. In seven unescorted controls it saved a ship in three positions but lost a previously surviving ship in two. With the defender at 19,18, an unescorted attacker that survived with 46 HP under current orders sank under the candidate. Over a longer horizon, nine escorted pairs (three escort stations by three defender stations) ran until round 32 or victory. Both policies took the port in exactly one pair, each time on round 31. Short-term survival did not lead to another capture in this sample.

The regular local room endpoint reproduced the 15,15 escorted opening and the 19,18 unescorted control with separate credentials. Players reconnected after four rounds, all attacks had current sight, and the opponent could not read the other seat's voyage plan. The public Pages homepage and game entry matched the source, and two public seats founded cities and reconnected on round two.

Both builds passed 965 tests and ran each of the 18 ordinary campaign openings twice. 18 of the 18 campaign summaries, including action and final-state hashes, were identical across builds.

**Next experiment.** Keep both ships and the patrol fixed, and vary whether a friendly ground unit can reach the port after bombardment. Compare time to capture and ships lost. This would test why the additional surviving ships rarely converted their advantage into control of the city.

## v7.4.0 campaign checks

### Pillaging, city output and late-game responsiveness

A San Diego campaign built a Theatre Square, Old Point Loma Lighthouse and Spreckels Organ Pavilion before a rival militia declared war and raided the city. The owner invested four production in a repair. The raider returned and stopped work for a complete owner harvest. After it withdrew, construction resumed from four. The Pavilion kept its unique world reservation throughout and recovered its four culture per harvest. Room replays with human and agent seats checked raid receipts, repair purchases, spectators and reconnects. A separate city switched from armor to repairs and later recovered the same 43.75 production already invested in its armor.

Across eighteen seeded campaigns covering all three regions, governors ordered 366 pillages, 110 production repairs and 204 gold repairs. Repeating every campaign reproduced the same action sequences and final states.

Two saved late-game positions were replayed against commit `b8edbb9` on the same machine. The timed operation issued fifteen governor orders, applied each and produced a private view after each. The benchmark alternated the prior build and the isolated performance changes, starting with four warm-ups and taking eighteen samples per side.

| Position | Previous median | Optimized median |
| --- | ---: | ---: |
| San Francisco, round 45, two civilizations and 101 units | 842.5 ms | 273.0 ms |
| Los Angeles, round 30, eight Hard civilizations, 44 cities and 140 units | 510.1 ms | 191.5 ms |

The comparison checked 66 orders and 132 full private views for equivalence. The integrated build, including new gameplay, measured 232 ms and 183 ms on the same two positions. In the San Francisco replay its governors queued two newly available Theatre Squares. The eight-seat replay produced the same final state. On a high-density browser, the optional 1× control reduced a 2560 × 1600 canvas to 1280 × 800. Player zoom, spectator follow and city labels survived the switch. Frame timing depends on the display and GPU.

### Map edges and city sieges

The opening check used four seeds, all three regions, four map size inputs, rosters of two through eight and four controller configurations. All 6,720 primary starts were at least five hexes from a boundary. All 1,008 games on the three current setup sizes retained the selected footprint. Separate reload checks on three older maps kept all 2,045 tiles and all existing units and cities in place.

In a recorded San Mateo siege, an armored garrison took three collateral damage as the city fell from 14 HP to 1. A melee finisher could occupy immediately. In a second replay, ranged fire cleared the last defender and a ground assault occupied the city. The city then changed hands twice more. Its six remaining residents, twelve buildings and fifteen retained parcels survived both retakes. Reconnecting to an authenticated room preserved the contested city. Its first four owner harvests yielded 1, 1, 1 and 21 HP. A field upgrade took wounded Rangers from 42 to 92 HP and wounded Cavalry from 59 to 109 HP.

### City territories, occupation and empire costs

Two neighboring cities used separate paths for construction, resident jobs and resource supply. A grain parcel adjacent to the second city still supplied its registered city two steps away. When a connecting parcel belonged to the neighbor, the supply route broke. Keep and raze were checked using mid-siege saves from Los Angeles and San Francisco. The original city's land and its neighbor's holdings were compared before and after each decision.

A Hard Frontier opponent with five cities could raze a captured sixth city. A save from the previous rules with six cities reloaded with all six. In one San Francisco game, retaining a city reduced its population from eleven to five and filled the ninth of seventeen slots. A separate campaign reached the full capacity of nineteen in Conquest through the optional Future technology and civic. Three overlapping razes deducted twelve gold and nine influence on the same harvest.

Four authenticated room replays checked the attack, reconnect, disposition and duplicate order receipt. A stale revision, an order from the wrong seat and an attempt to end the turn while a choice was pending were all rejected. A San Diego game between an external agent and a Hard governor finished in round 34. The governor retained two cities, and the room accepted all 311 external orders.

### Five residents, influence prices and multi-city orders

Fifty seeded practice openings reached five residents in rounds 7–19 and deployed a Settler in rounds 9–23. The first Granary gives an ordinary founding city its fourth and fifth housing spaces. Saved Settlers below the new threshold kept their production while the city grew. Twelve starting capitals earned 3–5 influence per harvest. Paying 12 influence for the first inner charter now requires saving beyond the six-point opening balance. A single campaign paid 16, 30, 48 and 72 influence for its delegations as it passed through the four eras.

In a Los Angeles opening at seed 86322, the solo Hard governor scheduled all five cities in one visible step. In a separate San Francisco room an external agent founded its second city in round 14. Through the end of the campaign it placed 130 city orders in 38 groups. The spectator log recorded 558 individual movements and 97 individual battles. Invalid groups rolled back both city work and shared spending.

We checked 100 economic accounts against city production, food, science, culture and gross gold in single-player and private room views. A mobile opening converted a 14-point Settler into a 12-point city center and a 2-point resident. Gross output rose from zero to 19.7. The five resource controls fitted at 320 and 390 pixels in English and Chinese.

### Future councils, territory and the treasury

Three single-city research campaigns completed the full 3,000-science sequence. Los Angeles won on harvest in round 380, San Francisco won by allocating its saved science in round 248, and San Diego finished in round 327 with its ally sharing the victory. In three separate campaigns, the fifth civic retained the playing phase and delivered the quoted yields. Two more matches used separate authenticated seats and the room API. San Francisco reached the fifth discovery in round 353 and San Diego in round 236.

We reloaded three campaigns saved by the previous build. A running and a paused Orbital Survey each kept 9 of 60 production and finished for 60 science. A finished game continued to identify its historical Orbital Survey victory. Human and external-agent room credentials could not acquire a parcel that had passed into another civilization’s control. Rejected orders preserved the turn, resources and owner.

### Earlier Barracks and navigation build

We exercised research, construction and diplomacy from legal openings on all three California maps. The playing seats earned their science, culture, gold and influence. For the room checks, each seat used its own HTTP credential and private map.

We also replayed the same 18 governor openings twice on each release. Across three maps, two to four seats and two opening strategies, the median victory moved from round 33 on v7.3.1 to round 40 on v7.4.0. Each release produced 16 science victories and two conquests. Every repeated opening reproduced its outcome and action hash.

| Scenario | Map and seed | Outcome |
| --- | --- | --- |
| Barracks deployment through the room service | Los Angeles 624201 and San Diego 624202 | A Crossbow appeared on the chosen Barracks hex in rounds 17 and 14. Each opponent reconnected without seeing the other side’s research. |
| Shipbuilding | San Diego 624135 | A coastal city built a Harbor and Shipyard, learned Celestial Navigation and Naval Architecture, then launched a Corvette in round 43. |
| Civil wonders | San Francisco 624147 and Los Angeles 624148 | Cities finished the California Aqueduct after developing a working farm. Two hill cities on Los Angeles 624142 and San Diego 624140 completed the Hollywood Bowl after California Expositions. |
| Support before and after war | Los Angeles 624170 and 624171 | The funded declaration started at 0. An ordinary first strike started at −1, applied a 5% damage reduction and allowed a later rally to remove it. |
| Saved production | v7.3.1 standard and historical games, seed 610927 | A stored Granary retained its 6 of 10 progress and finished the following round in both games. |

With every project expanded, at widths of 1020 and 309 pixels the new technology tree had zero and four full wire crossings. The civics tree had one at each width. Additional fixed governors reached conquest on Los Angeles (round 47, seed 624240) and science on San Diego (round 32, seed 624242). These observations establish working routes through the new rules.

The new quarter-point training rate, rounding of gold quotes, full garrisons, blocked Barracks, simultaneous declarations, first-strike combat previews and duplicate room orders also have targeted regression tests. For a quick local check, run `node --test tests/barracks.test.js tests/war-support.test.js tests/civil-wonders.test.js tests/council-expansion.test.js`. Run `npm run playtest` for the longer three-region campaign suite.

## Multiplayer client assets

GitHub Pages caches page and module URLs for ten minutes. The multiplayer links, room controller, spectator camera and lobby styles use content hashes so a fresh game page can load the matching interface when the displayed game version stays the same. After changing a fingerprinted file, run `node scripts/publish-pages.mjs --refresh-room-assets` before `npm test`. This updates the local game page and its homepage links.

## Territory, settlement and advanced units

We compared the new rules with `6c3cf61` on the Large Los Angeles, San Francisco and San Diego maps. Two default external-agent strategies played each map at seeds 17 and 63 for up to 24 rounds. In the six reference games, neither side ever trained a second Settler. Under the new rules, all 12 players founded a second city between rounds 8 and 13 (median 10). Across the six games they founded 39 cities after their capitals, and those settlements completed 280 production projects. Both runs used the same starting civilizations, map seeds and turn limit.

To check border growth separately, we held a city at nine residents with nine prior expansions, zero border progress and no surveying or civic bonuses. The old rules needed two harvests for its next parcel in every era. The new thresholds are 16, 24 and 32 points, or two, three and four harvests. On a seeded map we also checked the same tile from two cities. It was six hexes from the first city and three from the second. Only the second city could sponsor its acquisition. Existing holdings remain on the map.

Field Artillery, an Escort Destroyer and an Armored Column previously took two turns in coastal workshop cities producing 10, 12 and 12 production per turn, respectively. At 22, 30 and 32 production, each now takes three turns at the same output. The recruitment tests cover buying a new unit, finishing an active order from an older save, resuming saved production and upgrading a veteran.

## Should a visible garrison cancel a naval supply order?

On the Large San Francisco conquest map at seed 5, we repeated the round-17 opening from `tests/naval-sortie.test.js` at reference `4610009`. The rival city at 18,20 built a harbor at 18,19, a cutter, then a militia. When the cutter could move, its owner sent it to one of the seven stations below and held it there until the beginning of the comparison. The attacker completed the original scout and cutter route. Both governors then took normal legal orders from their own seat projections until the start of round 21. Each replay started from the same two settlers; only the defender's patrol station varied between pairs.

We tested whether keeping six gold and declining voyage stores whenever the enemy port had a visible garrison could preserve more attacking cutters while sustaining pressure on the city. The militia was visible in all seven positions. The defending cutter was initially visible only at 19,18 and 18,17. The experimental rule used the visible militia alone.

| Defender's starting station | Attacker HP with current orders | Attacker HP with garrison veto | Enemy city HP with current orders | Enemy city HP with veto |
| --- | ---: | ---: | ---: | ---: |
| 19,19 | 0 | 46 | 82 | 100 |
| 19,18 | 46 | 0 | 100 | 100 |
| 20,19 | 0 | 2 | 82 | 100 |
| 20,18 | 46 | 46 | 100 | 100 |
| 20,20 | 0 | 46 | 82 | 100 |
| 18,17 | 0 | 0 | 100 | 100 |
| 19,17 | 46 | 0 | 100 | 100 |

The veto saved six gold in each case and increased attacking cutter survival from three cases to four. It delayed the first attacking cutter hit past round 18 in three cases. City HP reached the end of the comparison below 100 in three reference games and zero trial games. At 19,18 the veto lost a cutter that otherwise survived with 46 HP. We withdrew the candidate. These are linked positions in one bay; they cannot estimate the policy's value across random openings.

We also loaded the legally played 19,19 position into the local room service. Two independently authenticated seats issued 87 orders per policy and reconnected at revision 90, round 21. The defender could see its patrol ship while the attacker initially could not. The attacker's first cutter shot did 36 damage on round 18 with current orders and on round 20 with the veto. A separate public room confirmed that both seats could found their capitals and reconnect on round 2.

Both builds passed all 671 tests. Each ran the 18 standard campaigns twice. 18 of the 18 paired campaign summaries and replay hashes matched across builds.

Next, hold the defenders at 19,18 and vary one player-visible fact: whether a friendly escort can cover the attacking cutter's first firing position. Measure surviving ships, first-hit round and remaining city HP by round 21.

## Research and civics tree layout

The table counts distinct crossing points in the full overview with no project selected. At each viewport size, we compared the rendered SVG prerequisite paths in v7.2.0 and v7.2.1. A crossing is a point where two paths pass through each other. Several pairs crossing at the same screen coordinate count once. A branch splitting from a shared stem contributes zero crossings at that fork.

| Viewport | Tree | v7.2.0 crossings | v7.2.1 crossings | Prerequisite links |
| --- | --- | ---: | ---: | ---: |
| Desktop | Technology | 9 | 2 | 22 |
| Desktop | Civics | 12 | 2 | 18 |
| Phone, 390 px wide | Technology | 25 | 7 | 22 |
| Phone, 390 px wide | Civics | 15 | 4 | 18 |

Both versions contained every listed prerequisite link. In the four updated overviews, unrelated links had no overlapping line segments. The updated routes also cleared project cards and era headings in the overview and the open detail panels in the selected-project checks.

Run the layout regressions from the repository root. The tests check line endpoints, path clearance and crossing limits in wide and narrow layouts, both with and without an open project. [Routing tests](./tests/council-routing.test.js)

```sh
node --test tests/council-routing.test.js
```

## California atlas series

The 100 revisions are individually runnable. In the version ledger, choose a feature, find its commit, and create a separate worktree at that hash. Inside it, run `npm run dev` and open the local homepage. The version ledger distinguishes each release; this section documents the recurring checks. [Version ledger](./VERSIONS.md)

### Public geography and game state

The gazetteer bundles dates, units, reporting boundaries, source links and bilingual names in a small local module. The twelve Census records cover Los Angeles, San Francisco and San Diego counties plus nine incorporated cities. San Francisco's city and county cover the same territory. Oakland and Berkeley are separate cities outside San Francisco County. Population change uses the original 2010 count as its denominator. Density divides the 2020 population by 2020 land area in the selected units. County income, employment, commutes and retail sales each retain their own reporting period. [Source module](./docs/gazetteer-data.js) · [US Census Bureau QuickFacts](https://www.census.gov/quickfacts/)

| Campaign | Other field records and primary sources |
| --- | --- |
| Los Angeles | [Topanga State Park trail inventory](https://parks.ca.gov/AccessibleFeatures/Details/629) and the [Santa Monica Municipal Pier construction history](https://www.santamonica.gov/media/Housing-Element-Update-2021-to-2029/Housing%20Element%20EIR%20FINAL%20%28Reduced%29.pdf) |
| San Francisco Bay | [Fort Point construction history](https://www.nps.gov/places/fort-point.htm) and [Golden Gate Bridge opening dates](https://www.goldengate.org/bridge/history-research/statistics-data/faqs/) |
| San Diego | [Old Point Loma Lighthouse service history](https://www.nps.gov/articles/cabrillo.htm) and [San Diego–Coronado Bridge history](https://www.sandiego.gov/digitalarchives/new-discoveries/bridging-the-Gap) |

Public records remain readable before a game starts. To locate an entry in a campaign, the client checks the current seat’s explored district IDs on the current map. The scout planner quotes movement using the shared rules. Simulation food, production and movement come from the game state. Census figures retain the boundaries of the real city or county. [Gazetteer and map integration](./docs/gazetteer.js)

### Reproduce the atlas checks

```sh
node --test tests/gazetteer.test.js tests/campaign-explorer.test.js tests/campaign-lenses.test.js
node --test tests/advisors.test.js tests/city-profile.test.js tests/land-commerce.test.js tests/field-expeditions.test.js
npm test
npm run playtest
```

Manual paths cover the points where players enter or leave the map.

1. From the homepage Field guide, search for **奥克兰**, open Oakland and save the city to the notebook. Start a game and reopen the gazetteer from the menu. Its source and notebook entry should still be available.
2. On a matching campaign, inspect a charted district with a field record. Open the dossier and return to the district. Repeat on another region and with a different seat to check which map destinations are available.
3. Open production in a one-resident capital and read the Settler requirement. Grow to three, recruit and verify that one resident departs on deployment. Choose a building with a site, inspect a highlighted parcel, cancel once and then confirm a different legal site.
4. Bombard an occupied enemy city, then capture it with a ground unit that can take cities. Compare the forecast, city health, ownership and garrison before and after capture.

## v6.7.0 city production review

The reference was v6.6.0. In Los Angeles with seed 323, a one-resident capital could commission a Settler for 14 production or buy it immediately for 42 gold without losing a resident. In 50 matched openings all 50 starting capitals could also commission Workshops and walls, and all 50 could spend a district order on their own city tile.

A newly founded town has three housing spaces. A three-resident recruitment gate allows the first expansion without requiring a Granary. The city must still grow, and one resident must join the departing Settler. In the seed-323 opening the city reached three in round 5 and deployed the settler in round 8, leaving two residents. Housing and a food focus gave leaner starts a working route to expansion.

### Fifty review passes

Each group below records ten separate decisions or checks. The released game combines these changes in one compatible client and room-service update.

| Pass | Settlers and residents |
| ---: | --- |
| 1 | Reproduced recruitment in a newly founded size-one capital and required three residents in the producing city. |
| 2 | Applied the population check to production switches and outright purchases. |
| 3 | Moved one resident into the unit only when the unit successfully deploys. |
| 4 | Held invested production after starvation and resumed it on recovery. |
| 5 | Preserved both the project and the resident when the deployment ring is full. |
| 6 | Prevented material shipments into a paused Settler project while permitting food deliveries. |
| 7 | Quoted the resident cost before a player confirms either form of recruitment. |
| 8 | Distinguished population holds from a blocked deployment site in the queue, city roster and ledger. |
| 9 | Showed the current population, minimum and next growth forecast in one place on a locked card. |
| 10 | Replayed a duplicate rush order and a reconnect through the room service. One unit, one gold charge and one resident movement survived. |

| Pass | Borders and the city economy |
| ---: | --- |
| 11 | Reproduced the old paid upgrade on LA seed 417005 and retired the command in the authority. |
| 12 | Removed the upgrade button, preview and receipt from owned tiles. |
| 13 | Kept the neutral claim at four gold and one district order. |
| 14 | Made rival border prices independent of the historical upgrade level. |
| 15 | Changed computer border choices to work with claims and contests. |
| 16 | Updated treasury, difficulty descriptions and field-guide instructions in both languages. |
| 17 | Exercised owned tile levels zero through three across all three regions. |
| 18 | Replayed a harvest on previously developed land and preserved existing income and scoring. |
| 19 | Submitted the retired order to a room and checked the rejection left its revision, balance and log intact. |
| 20 | Exercised a real border claim in simultaneous-team play and checked the seat's budget after reconnect. |

| Pass | Buildings, research and the governor |
| ---: | --- |
| 21 | Required Workshop Engineering before new Workshop orders and Field Tactics before new walls. |
| 22 | Preserved invested work and existing facilities in historical city saves. |
| 23 | Added the Shop and verified its three gold enter the owner's treasury income. |
| 24 | Added the Academy and verified its two science enter the research bank. |
| 25 | Added the Grain mill and verified both its food forecast and its production contribution. |
| 26 | Added the Foundry with a local Workshop prerequisite and measured its three extra production. |
| 27 | Added the Printing house and verified its three culture enter the civic bank. |
| 28 | Checked legal sites, private projections, ordinary production and gold purchases against the same gates. |
| 29 | Taught AI cities to invest in income, food, research or culture according to their position. |
| 30 | Followed an AI that knew metallurgy but lacked a Workshop and made it plan the enabling Workshop first. |

| Pass | Identifying buildings and reading production cards |
| ---: | --- |
| 31 | Used an arcaded school building for the Academy portrait. |
| 32 | Distinguished the Shop by its storefront awning. |
| 33 | Made the Grain mill identifiable by its waterwheel. |
| 34 | Used a casting furnace as the Foundry silhouette. |
| 35 | Featured the hand press in the Printing house portrait. |
| 36 | Gave the new buildings separate models on placed map parcels. |
| 37 | Separated the industrial Workshop and the waterfront Shipyard with their own silhouettes. |
| 38 | Reviewed the five portraits at thumbnail size and regenerated the small first-paint previews. |
| 39 | Widened production cards and let the grid collapse as space runs out. |
| 40 | Provided 44-pixel action targets and kept the shipment styles intact when regenerating the art atlas. |

| Pass | Reading the technology and civic trees |
| ---: | --- |
| 41 | Opened both map-side council buttons through the same project browser. |
| 42 | Applied Available, Full tree and Completed filters to both tracks. |
| 43 | Applied era filtering to both and preserved each council's selection on switching. |
| 44 | Ensured the tutorial and outstanding turn prompts can reveal a selectable project even after filtering. |
| 45 | Showed the current project, bank, income, progress and expected completion in the same locations. |
| 46 | Distinguished available, locked, active and completed projects using text as well as color. |
| 47 | Read unlock names from the real unit, building, wonder and policy catalogs. |
| 48 | Opened a successor's prerequisite route and returned focus to the originating project. |
| 49 | Checked arrow keys, Home, End, normal Tab behavior and focus preservation after a room refresh. |
| 50 | Checked Chinese and English cards, narrow-screen layout, touch controls and empty-filter recovery. |

### Replay the openings

From the repository root run `npm run --silent playtest:city`. Each of the 50 fixed practice campaigns founds a city, selects food focus, provides housing and grows to five, trains a Scout and a Settler, researches a building and completes or purchases it. The ten campaigns per building cover both production and gold. The script uses normal orders and the city's own harvests. It also rejects the retired order and checks the unit and final building exist.

| Measurement | Result |
| --- | --- |
| Capitals allowed to train an opening Settler at one resident | 50 of 50 on v6.6.0 and zero on v6.7.0 |
| First round at three residents | 4–9, median 5 |
| Round when the newly trained Settler was present | 6–13, median 9 |
| Shop / Academy present | Rounds 4–11 / 14–27 |
| Grain mill / Foundry present | Rounds 12–27 / 26–54 |
| Printing house present | Rounds 43–87 |

The competitive `npm run --silent playtest` suite separately plays 18 campaigns twice using the standard AI or the same scripted scout opening on both revisions. The retired district order occurred 2,050 times in the reference and zero times in the candidate. Both revisions produced identical replays on their second run. On these seeds the reference had 14 science wins and four conquests, while the candidate had eight science wins and ten conquests. Median finish moved from round 74 to 56, and 74 cities were founded versus 78 previously. These results describe the sampled AI campaigns. They do not estimate human multiplayer win rates.

## Relief-map review

The reference was `ebe5056`. The hypothesis was that a tilted ground plane, height-based terrain light and upright game pieces would make height and unit position clearer without changing a campaign order. This release used ten source iterations, followed by a final cache/memory correction.

| Iteration | Observed issue and resulting change |
| --- | --- |
| 1 | Flat, blurred terrain became a lit xyz mesh projected onto a tilted ground plane; projection and inverse picking share one camera module. |
| 2 | Neutral miniatures and battle numbers were compressed by the tilt; their ground shadows stay tilted while the pieces and text stay upright. |
| 3 | Rivers and bridges lacked thickness; bank shadows, shallow/deep water and raised bridge decks retain the original routes. |
| 4 | Input checks exercised real painted positions. A click on the lower HP bar initially selected the tile behind the unit; the hitbox now covers the painted bar. |
| 5 | Repeated ridges and forests gained seeded shapes, regional palettes and height-aware scenery ordering. |
| 6 | An entire Epic bitmap blurred at close zoom; the renderer now caches a padded viewport and regenerates it when the camera leaves it. |
| 7 | Tilted geographic text and adjacent names collided; captions stay upright and share collision bounds. |
| 8 | Move-range tint obscured terrain; lighter fills, upright settlement flags and directional formation shadows preserve the scenery. |
| 9 | Known terrain was too dark and the exterior looked like a flat chart; a quieter backdrop and lighter memory veil distinguish survey from unseen mist. |
| 10 | Native renders exposed cliff-like hills and triangular flat-land seams; lower rolling shoulders, nearly level woodland and grouped pitched-roof houses replaced them. |

The final complete suite passed 467 tests, including 22 focused rendering tests. The full rules replay runs 18 fixed campaigns twice. The candidate report is identical to the baseline JSON, including every action/state replay hash, round, counter and winner. The result remains 12 science and six conquest wins. Camera regression cases cover all three regions and all four historical/current map sizes, desktop and phone insets, both views, cursor zoom, drag, a moving pinch midpoint, keyboard navigation, full unit/body/HP selection and city-label order pass-through.

Native Canvas renders were inspected across Los Angeles, San Francisco and San Diego, including full-region and close views. Geometry tests check shared zero-height seams, clear tile centers, directional light, regional variety, raster limits and independence from unseen neighboring terrain. Ordinary frames reuse the bitmap; fully explored fit views still have a one-time mesh/raster preparation cost. Flat planes are excluded from the depth sort, and close views use the smaller viewport cache. On the same fully explored LA Epic native-Canvas benchmark, removing 86,562 flat triangles reduced one-time preparation/rendering from 3,827 ms to 2,403 ms. These timings describe this test machine, not mobile devices.

The managed development preview stalled on existing module requests, including `rules.js`. Native rendering and input integration tests provided visual and coordinate verification. This is a Canvas renderer with an orthographic terrain mesh and upright illustrated pieces; it is not a free-rotation WebGL world. Full physical occlusion between every mountain, building and unit is not implemented: tactical pieces remain legible above terrain.

# Testing a campaign change

Start with one question a player could answer. For example, does faster production give a player enough time to train a defender before the first attack? Identify the rule or screen to change and write down what result would support the change. If the question concerns timing, add a measurement for the turn of the first defender and the first attack.

## Replay the reference and candidate

From the reference revision, run the regression tests and save a report. Repeat from the candidate revision using the same playtest script, openings and Node version.

```sh
npm test
npm run --silent playtest > playtest-reference.json
# After applying the candidate change
npm test
npm run --silent playtest > playtest-candidate.json
```

The current script plays 18 campaigns twice, six on each California map. It covers two, three and four factions. For each region, each configuration uses the normal AI opening and a second opening in which the first seat trains a scout after founding. Every later decision comes from the rules engine. Each pair must produce identical actions, final state and counters. The replay hash covers the actions and final state. Timings are excluded so a faster computer cannot change the report.

Compare the same seat count and opening across revisions. Look at campaign length, movement, cities founded or captured, completed projects, technology and winners together. More attacks can mean either a productive campaign or a stalled front. These 18 scenarios use reproducible seeds, drawing their factions and starting locations from the same rules as a new campaign. Their winner counts cannot estimate a human player's chance of winning.

## Check what a player experiences

- Play one opening turn without consulting the source. Use a keyboard to choose a unit, identify a reachable tile, select production and read a combat forecast. Check focus, labels and whether movement and attack targets remain distinct without color.
- On a narrow screen, select neighboring units, move one and check that its new location and remaining movement are clear. Compare a forecast with the battle that follows.
- Open the deployed game in two independent browser sessions. Share a room link, join from the second session, perform a legal action, pass the turn and reload both seats. Compare ownership, turn and research state across both views. Record the actual URL and result with the review.

For each version, keep a short review with the hypothesis, reference and candidate revisions, report files, the manual observations and the decision. Keep the change when the evidence addresses the original question, or revise it and repeat.

## Read an order before committing it

The public reference was `a21ce99`. We used the same starting settlers or the same sequence of legal orders on both versions. The question was whether a player could distinguish two orders with different consequences, choose between them, and get the result the interface quoted.

| Decision | What the reference showed | What happened on the candidate |
| --- | --- | --- |
| Scout from Venice Canals, Large LA seed 17, round 4 | Nine legal destinations. Two carried the same district name, cost two moves and left one move. | The two map previews showed ten and nine new hexes. Actual exploration went from 19 to 29 and 19 to 28 respectively. Choosing Cancel left the scout in place. |
| Ship two iron to Bel Air, Large LA seed 3, round 11 | Switching the destination from an idle city left the delivery button disabled. The label promised four production for a settler already at 12/14. | The English desktop and 390-pixel Chinese ledger both offered two production. Dispatch took stock from seven to five and the settler to 14/14. The earliest completion stayed at the next harvest. |
| Change citizen assignments and build housing, Large LA seed 624101 | Choosing a focus committed it before showing the change in food or science. The housing shortcut could choose a site without the player reviewing it. | At round 5, science focus raised science income from 5 to 11 and changed food surplus from +7 to −2. Food went from 4 to 2 to 0; the city lost one resident at the third harvest. In the Chinese round-six case, canceling a granary left 6/14 invested in the settler. Confirming tile 18,23 built the granary in two turns and raised housing from three to five. |
| Sail a freight crew from Marina del Rey to Venice, Large LA seed 17 | The manifest named the other berth without showing a course or when it could unload. | Before loading on round 12, the captain could chart a three-hex route. After sailing on round 13, the crew had no movement. It unloaded four food for five gold on round 14, exactly as forecast. |
| Reconstruct consecutive bombardments, Large LA seed 114, round 31 | Two incoming Canoga Park attacks had the same button name. Map replay disappeared after 2.35 seconds. | The defender stepped between reports 3/4 and 4/4, distinguishing 65→7 HP from 7→0. Returning to the journal retained the filter and the selected row. A Chinese phone could also return directly to the command map. |

**Naval governor.** On nine staged coastlines spanning all three regions, a cutter arrived at its own harbor with one move left and a spotter could see a target. The old governor declined the supply order in each case. Using charted sailing distance identified a one-round advantage. A first candidate sometimes lost the opportunity when the spotter moved out of sight. Remembering the firing station for the next sailing turn let all nine governors land a hit the following round. On SF seed 5, provisioning used 6 gold (224→218). The cutter sailed on round 18 and dealt 36 damage to the port without return damage. Immediate departure with a stationary spotter first hit on round 19. A two-seat room replay kept the planned destination private; the cutter regained sight before shooting. Changing the unseen port’s HP did not change the move.

All 18 standard playtests run twice. Eighteen fixed Large games ran for up to 40 rounds across three maps. They saw 13 opportunities to reach an owned berth with one move left, but no known target justified the detour in those games. A night at berth uses time, gold and home defense. This release supports a measured tactical opportunity. The nine matched Large council campaigns retained their finish rounds and their seven science wins and two conquest wins.

**Compatibility.** Both seats in a newly created lobby receive the same naval decision rule. Existing games and lobbies use their original algorithm. Eighteen prior saved games, including nine without the previous campaign feature marker, matched all 7,316 subsequent actions and intermediate state hashes. Six older research-pace games matched another 1,383 actions.

**Next experiment.** Repeat the coastal sortie with an active harbor defender and a contestable escort. Compare damage dealt before either ship withdraws, the gold spent, and whether moving the scout sacrifices the attacker's ability to protect its own coast.

## Decisions on land and at sea

The reference was `89bd050`. Its scouts could reveal land and resources, but could neither visit field stations nor return a completed survey. Two cities could not exchange food by boat. Once a player picked a distant council goal, the planner gave a time at current income without offering a legal way to change it. We tested whether adding choices at these points could produce different, verifiable outcomes while keeping the old campaigns playable.

| Fixed opening or checkpoint | Orders and observed outcome |
| --- | --- |
| Large LA, SF and SD, seed 17, one settler | Scouts trained after founding. LA visited a lodge on round 4, recorded three terrains and published on round 10. SF published on round 16 and SD on round 10. On the Chinese LA map the publication paid 8 gold and 6 influence and raised influence income by 1. |
| Large LA, seed 624101, round 5 | A three-resident city with a workshop, 4 stored food and 46 gold granted its machinists’ charter, then held a craft exhibition. Gold fell to 28 and then 20. Food fell to zero. Production rose from 6 to 9 and then 12. Culture rose from 3 to 4 during the festival. The festival ended after three harvests. |
| Large LA, seed 17, paired ports | A fishing crew loaded 4 food at Marina del Rey on round 12 and delivered it to Venice on round 14 for 5 gold. In a separate run a cutter spent 6 gold at its berth and sailed five one-hex steps on its next turn. The following turn its allowance returned to three. Two independent seats saw the same delivery revision after reconnecting. A rival could not read the manifest. |
| Ranger shot against the same unit | Fortifying changed damage from 35 to 31 on open land, 31 to 23 in woodland, and 31 to 21 in the hills. The ranged attacker took no return damage. A veteran ranger with assault training separately improved a 35-damage shot to 41. On LA seed 114 both drills were available to a scout after 74 legal orders. |
| Large SF, seed 624102 | On round 4 a Stanford investment preview showed the site, a 7-gold fee and 4 construction turns. The treasury remained 37 until the order was confirmed, then fell to 30. On a later civic branch a craft exhibition had one harvest left. A flat-rate calculation predicted UCLA in 2 turns. The corrected preview said 3 and UCLA opened on its third harvest. The remaining 43 culture for County Federation took 14 turns without investment and 8 with UCLA. |
| Same SF game, 390-pixel Chinese display | The city overview compared two cities producing 5 and 7. A housing filter kept only the city at 3/3 residents. Citizen management opened for that city and showed its two-turn granary. |

In three paired Normal two-governor starts, the initial AI spent its scout on a unit upgrade before it could return with its notebook. Allowing it to keep an expedition scout, except when its capital faced a visible threat, changed publication in the first 24 rounds from zero of six governors to six of six. Another trial exposed a locked orbital project obstructing university selection. In a science-only SD game with seed 417005, the corrected governor built campuses and finished on round 69. LA and SF holdout starts also finished through science. Research prices and prerequisites stayed on the published schedule.

Run `npm test` and `npm run playtest` for the regression suite and 18 twice-replayed compact openings. The compact median finish stayed at round 59. The outcome split changed from nine science and nine conquest to twelve science and six conquest. Across one copy of those 18 games the governors issued 74 charters, published 21 atlases and delivered 107 freight shipments. In the separate nine Large openings from `node scripts/playtest-council.mjs --summary`, seven ended by science and two by conquest. Their median finish moved from round 52 to 60. These are fixed bots and maps. A player's victory chances have not been measured.

Nine saves from the preceding release replayed 3,619 identical orders and intermediate state hashes on the candidate. Six still older games replayed 1,383 identical orders. Public room views keep foreign notebooks, treasury orders and cargo private. Existing games keep their opening rules and a lobby records its rules when created.

**Tradeoffs and next experiment.** Sending a scout home can cost exploration time. On one LA start the first seat saw 425 hexes by round 24, compared with 500 on the reference. Governors delivered freight but did not buy voyage stores on these 18 openings. In the next experiment, use the same coastal siege and treasury for both sides: compare moving immediately with paying for supplies after arriving at a berth with one movement point left. Count the turn of the first effective shot and the intervening turns of harbor exposure.

## Branching within each era

The public reference was `93ba4ae`. Its seven Industrial technologies, four Industrial civics and four Modern civics had no prerequisites within their respective eras. We tested whether branching and pricing by prerequisite depth could extend a specialized campaign while keeping the first discovery attainable. Each new tree now has ten prerequisite edges within an era. Across both trees, every later stage in the same era costs more than any earlier stage in that era.

Use `node scripts/playtest-council.mjs --summary` for the nine Large two-governor games on the original LA, SF and SD seeds at all three difficulties. The benchmark plays up to 180 rounds and lists how many games reached each milestone. The fixed human-order comparison uses LA seed 624101, an Arroyo capital with a passive rival and an investment policy that builds available workshops, monuments and universities. Run science and civic goals as separate games and use the selected goal's actual prerequisites in every version.

| Opening or measurement | Reference | Lower prices | Intermediate prices | Released prices |
| --- | ---: | ---: | ---: | ---: |
| Median final round in nine Large games | 39 | 42 | 48 | 52 |
| Rocketry in the single-city university game | 30 | 47 | 58 | 68 |
| Orbital Survey completed in that science game | 34 | 51 | 62 | 72 |
| California Expositions in the civic game | 20 | 42 | 48 | 54 |

The first Frontier science and civic remained at median rounds 3 and 4 across the price trials. In the selected Large cohort, seven games ended in science and two in conquest. Eight reached Rocketry, at median round 50.5. Among those matching eight openings, the paired delay from the reference was 17.5 rounds. On three additional Normal starts held out from the price choice, the median end moved from 45 to 72. These small cohorts measure changes on these particular openings.

The selected costs make city investment matter. A single city on the test opening that built no science or civic infrastructure took until round 143 for Rocketry and 163 for California Expositions. Both goals were attainable under the allowed orders. This long wait is also the main tradeoff. The next experiment is whether a first-time player can identify a worthwhile culture or science building directly from a long research estimate.

**Rules and screens.** The full Rocketry route grew from 7 projects costing 461 science to 13 costing 1,298. California Expositions grew from 4 civics costing 130 culture to 10 costing 484. A civilization that reached Modern through civics alone remained unable to select Rocketry with 925 science banked. Five new projects paid their advertised prices and their yields changed by the stated amounts in a legal campaign. Six historical campaigns (three regions, both older pace settings) replayed 2,849 identical AI orders and reached identical final states over the comparison window. Twenty-five checkpoints from an active older save matched its existing council prices, orders and both reserves. In a Chinese round-two game, clicking **Plan Rocketry** showed 1,294 science remaining from 1,298 with four in reserve. Choosing Workshop Engineering started the project at 4/10. In a 390-pixel Chinese game with six culture in reserve, Public Broadcasting’s 292-point path showed 286 remaining. Both displays preserved the player's current turn and required an explicit order to change the active project.

## Occupying a port after bombardment

The reference was `cd31a11`. Start the Large LA seed 17 conquest scenario from two settlers. Construct both ports and sail the cutter from the ocean through the river to the lake. After the first shot on round 11, turn the attacking government over to the Normal AI. Keep the defender on end-turn to isolate the occupation decision.

| Governor | Result on the same opening |
| --- | --- |
| Reference | No capture by round 69 after 815 subsequent orders |
| Use an explored ground route to the coast | Captured on round 32 |
| Also commission a capture unit to support the guns | Captured on round 18 |

A second run let the defending Normal governor issue its own orders after the same handoff. The reference still had no winner at round 140. The release candidate won by conquest on round 75. Two HTTP seats played the closing 56 orders of the passive-defender case and agreed on the winner after reload. Terrain and a foreign ship placed outside the governor’s exploration affected neither its recruitment choice nor its advancing order. The nine independent Large openings remained nine science wins. In eight additional autonomous games the conquest/science split remained 3/5 and changes of city ownership, which include retakes, fell from 11 to 8. The result supports rescuing a specific siege rather than a general increase in conquest wins.

**Player orders and battle history.** On the Chinese 390 × 844 map, a tap used to move a cutter immediately. With route review it was possible to compare a one-point river move leaving 2/3 with a two-point move leaving 1/3, cancel without spending, then commit the second route and see 1/3 remaining at 21,17. Desktop mouse and keyboard orders still executed directly. On Large LA seed 114, 446 legal orders yielded eight reports by round 21. Three were attacks on the player. The old journal required reading all eight and showed 44 damage to the cutter. The updated English and Chinese journals filtered those three, recorded the cutter going from 85 to 41 and the militia from 57 to 32, and replayed the hit at Ballona Creek. The seed 17 combat preview in Chinese showed 85 to 85 for the cutter and 100 to 64 for the city. The confirmed order dealt exactly 36.

**Buying, building and reconnecting.** In a saved Boyle Heights game, selecting the Orbital Survey dropped its illustration, four-turn estimate and 60-production price from the confirmation screen. The revised review keeps them visible beside the order. On a 1,363 × 936 desktop, an overflowing city inspector put the production button underneath the end-turn panel. Constraining the inspector to its own scroll area restored the pointer click. On a 390 × 844 Chinese screen, Caltech placement charged the quoted 8 gold (1,474 to 1,466). All 42 catalog images decoded, but an uncached opening left the first 12 visible card frames temporarily empty. A 6,458-byte embedded contact sheet now supplies an exact miniature of each painting. A deliberately blocked high-resolution catalog still rendered all 30 late-game cards with their labels, and the satellite, settler and scout could be distinguished in the browser. The Fish shoal tile on LA seed 30 loaded its 384-pixel source correctly and showed fish on the 38-pixel field thumbnail. On seed 41 a lost response from a founding order previously left the sequential client unable to distinguish a committed city from an undelivered order. Compare a request dropped before delivery with a response dropped after commit, using separate human seat credentials. Check the city count, active seat, exact revision and the buyer's receipt after reload. A seat keeps its last eight order receipts. Any later unrelated orders beyond that record require checking the current board.

**Next experiment.** In a contested port with an actively defending governor, measure whether protecting the land unit before it reaches the crossing improves the chance of taking the city without leaving the home capital exposed. Reuse the observed city, route and sight before comparing outcomes.

## Inland water, delegations and late-game timing

The public reference was `99f86df`. We tested whether cities could contest an inland port with a ship, whether influence could buy information without disclosing a rival’s map, and whether the late councils could leave room to use Industrial equipment before a science victory. A new-game marker keeps the original map and council prices in saved games and live rooms created on the reference.

**Research and civic timing.** Run `node scripts/playtest-council.mjs` on the three Large regions at Easy, Normal and Hard. It reports each first discovery and civic by era. On the reference, the nine seeded games reached Industrial, Modern and Rocketry at median rounds 5, 9 and 12 respectively. All finished by science at a median of 16. Holding geography constant, the selected costs and governor fixes moved the finish to round 39, with six science and three conquest wins. With the new waterways and fleet decisions included, the same nine openings finished in rounds 34–52, again at a median of 39. Their Industrial, Modern and Rocketry medians were 10, 24 and 36. All nine finished by science. Six reached a Modern civic, at a median of 38.5 among those six. The opening Workshop Engineering and Municipal Charter still cost 10 and 7. Steam Power costs 44, Rocketry 153 and Public Broadcasting 57. Players can compare both reserves and remaining turns before switching focus. An independent two-seat HTTP match confirmed both councils charged their displayed prices and kept each rival’s focus private.

**Water and fleets.** Generation and reachability checks covered 1,440 seeded charts and 312 four-seat openings. In nine paired 24-round Normal games on identical charts (three regions, seeds 42, 71 and 114), fleet orders changed from 196 to 364 moves, inland moves from 25 to 61, freshwater launches from 5 to 10 and fish deliveries from zero to 53. The governor now limits armed hulls in a charted basin after upgrading a ship. In the Large LA seed 17 replay, two initial settlers founded the cities. A cutter launched at sea on round 6, entered the river on round 7, and attacked a harbor city from the lake on round 11. The city's health went from 100 to 64. The cutter kept all 85 health. This 35-order replay is in `tests/navigable-river-campaign.test.js`. On an independent English desktop and Chinese 390-pixel-wide chart, a cutter sailed from the South Bay Lagoon into the Dominguez Channel for one movement point.

**Civilizations and music.** A desktop delegation on round 16 cost exactly 6 influence (145 to 139) and showed the rival’s era and city count through round 18. A 390-pixel Chinese browser exposed a command drawer intercepting the button. Opening the dossier now dismisses that drawer, and a second run sent the delegation from the same screen position. Separate seat credentials confirmed that only the sender sees the report. In a resumed Grand San Francisco campaign the actual audio player loaded Pacific Light, then responded to mute, unmute and keyboard volume. Each era uses its own original stereo loop.

**Decision and next experiment.** Keep the longer councils and the connected inland water. The fleet now delivers food and can fight inland, but all nine Large validation games still favored science. Next test whether a governor that has already discovered a rival capital near navigable water commits an existing fleet to taking it. Compare first engagement, capture and victory on the same charts, and check that its decisions are identical when only uncharted terrain changes.

## Recorded v3 comparison

The same six openings produced the following totals. Both revisions replayed identically on repetition. The v3 campaigns ended in rounds 13–17. The v2 campaigns ended in rounds 13–23.

| Revision | Moves | Attacks | Captures | Cities founded | Units trained | Buildings completed | Improvements | Discoveries |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| v2 | 307 | 286 | 9 | 24 | 140 | 35 | 95 | 0 |
| v3 | 338 | 270 | 10 | 24 | 161 | 52 | 93 | 67 |

The v3 bots completed research in every campaign. In the four-player game, the normal opening ended in round 17 with Pacific Union winning. The workshop opening ended in round 14 with Arroyo League winning. Several rules changed in v3, so these outcomes show which playthroughs changed without isolating a single cause.

## Choosing the campaign length in 4.1

With bridge crossings and waterfront trade held constant, the 18 fixed openings ended in rounds 9–19 at a 100-point target, 12–26 at 125 points, and 13–29 at 150 points. Domination victories numbered 0, 2 and 2 respectively. In the six standard two- and four-player games, three fielded armor at 100 points and all six fielded armor at 125. The 125-point target gives the later units time to play a role, with a shorter maximum observed duration than the 150-point experiment. These are deterministic AI openings. Human balance and win rates require separate playtests.

## What changed when the AI had to explore in 6.1

On the standard 18 openings, the 6.0 opponent could use the position of an unseen city to choose its route. In 6.1 each faction plans from its own map. A regression test moves a hidden enemy city while keeping the patrol’s observations identical and checks that its next order stays the same.

| Metric across the 18 campaigns | 6.0 | 6.1 |
| --- | ---: | ---: |
| Attacks ordered | 993 | 716 |
| Improvements ordered | 326 | 364 |
| Campaigns reaching round 30 | 5 | 2 |

Each version repeated its own results on a second run. The next balance question is whether human players have enough early information to choose between founding immediately and spending a turn exploring.

## Comparing a discovered wonder before founding

Hypothesis: if the settlement survey states how many immediately claimed work districts benefit from a discovered natural wonder, a player can compare founding now with moving to another candidate without receiving hidden map information.

The fixed reference was the Los Angeles opening at seed 39, seat zero. Before the change, the settler could see Topanga Canyon and the field guide described its yield, but no settlement candidate connected that yield to the land the new city would actually control. The candidate survey reports two nearby workable districts and the exact production and science effect. Founding on that site produced exactly two eligible Topanga districts in the workforce system. San Francisco seed 1 and San Diego seed 9 were also checked against their regional wonders.

The change is retained. All 165 tests passed, including 80 seeds for every map and seat to prove that the preview never names an undiscovered wonder. The reference and candidate reports for all 18 fixed AI campaigns had identical actions and final states (combined report hash `c04d6168b3a18d0511f3d68cde3da61c6e3226f1bb153ee3f9efe1ba022e0ee2`), so the added advice did not alter balance. In a local two-seat room, the host previewed two La Brea districts, founded the city, received exactly two eligible districts, passed to the guest, and both seats reloaded the next round consistently. English and Simplified Chinese count labels are covered by the localization checks.

The gain is a concrete founding tradeoff using the same numbers that later drive city yields. The cost is extra height in a candidate card when a wonder is relevant; candidates without a known wonder remain unchanged. The survey still does not summarize ordinary terrain yields, resource prospects or travel risk, and automated play cannot establish whether a person finds the comparison quickly enough. The next isolated question is whether a computer settler should compare these same known wonder prospects instead of always founding immediately, without letting it inspect hidden wonders.

## Campaign scale and first-time entry

Players reported that their maps felt too small. We tested whether increasing the playable coastline to roughly four times as many hexes would leave room to explore while keeping each ground start connected and the existing Standard openings reproducible. The reference was `9fe96a8`.

| Region | Standard hexes | Large hexes |
| --- | ---: | ---: |
| Los Angeles | 172 | 689 |
| San Francisco Bay | 166 | 667 |
| San Diego | 149 | 598 |

Large and Standard share a geographic outline. Movement, visibility, production and settlement use the actual hex grid. Checking the Bay Area at a ground unit's sight range caught two crossings whose landings were too distant. The revised landings can be reached through visible cells. Independent two-seat HTTP matches on all three Large regions founded both capitals, advanced to round two and restored each player's private state after reconnecting.

All 174 tests passed. The 18 Standard reference campaigns produced identical replay reports before and after the change. At seed 417007 with four seats, a complete Large match repeated identically in each region. Compared with Standard, the closest pair of starting positions moved from 5 to 10 hexes in Los Angeles, 5 to 10 in the Bay Area and 6 to 10 in San Diego. Attacks ordered fell from 102 to 26, 48 to 20 and 77 to 24 respectively. All six matches ended in civic victories.

Keep the extra size as an opening choice. The added exploration space has a cost in the frequency of early encounters. The next playtest should measure the round of first rival contact across several fixed seeds and compare it with the first-contact round that human players find engaging.

Desktop Chrome played the 17-second film, switched language, followed the San Diego link and started a Chinese Large game with one computer rival. The opening showed one settler and zero cities. Host and join links opened their respective forms. A narrow mobile viewport still needs a hands-on check. On release, the GitHub Pages HTML, script and movie matched their source bytes. Two independent seats on the public room service founded their capitals, handed off the turn and reloaded round two on the 667-hex Bay Area map.

## Finding solo settings with a campaign in progress

On reference `f91864f`, a San Diego Large save with one computer opponent and a capital at Mount Soledad hid the opponent controls on the setup screen. Our hypothesis was that players could change the next game's roster and still recognize which settings belonged to their saved game if both were visible. The first layout exposed every option but put Resume below all three region cards, off screen even in a 1363 × 936 browser. Moving the save summary and Resume button to the top brought the action back within reach. New-game controls follow separately. The replacement dialog compares both rosters and goals before writing anything.

At seed 417007 we ran 18 competitive openings for each point target, covering all region, size and opponent combinations. Median completion rounds were 15 at 100 points, 19 at 125, and 22.5 at 150. A San Diego duel ended by conquest in round 24 with 147 points on the 150-point setting. The default target reproduced all 18 reference action traces and final states. These medians describe a single seed and automated play.

An additional 36 practice games covered the same regions, sizes and targets with two styles of play. All 18 active openings reached their selected target. All 18 conservative openings finished at the round cap with 14–21 points and no winner. Round-five saves could be restored in both groups. The next player test is whether a first-time player understands that zero opponents still leaves neutral camps on the map before encountering one.

Desktop Chrome confirmed Resume was visible immediately at 1363 × 936 and in a 454 × 312 CSS viewport. A player resumed the old San Diego slot, tested cancellation, then started an English zero-rival practice and reached round two with one city. A Chinese two-rival campaign showed three factions and its 150-point goal, including after a reload. These checks used a desktop browser, including its narrow layout. All 184 automated tests passed, and the standard playtest report matched the reference byte for byte.

## Recognizing a capital and weighing a district order

On reference `820096a`, turning off geographic names also hid the capital name. Clicking the far edge of the Fremont shore label selected the neighboring coast. The upgrade button showed a price without the change to income or civic score. The hypothesis was that a player could select the correct city at different zooms and predict the effect of an upgrade before spending an order.

Kept the city marker attached to the hex, a nameplate with its own hit target, and gold crowns for original capitals. A first pass let the selection ring cross Chinese characters. Drawing the ring underneath the nameplate fixed that. In desktop Chrome the far edge of the Bay Area capital label selected its own hex, including at a 454 × 312 CSS viewport. With a scout garrisoned in that city, issuing a move through the nameplate moved the scout from (25,22) to (24,22) and left two movement points. In a crowded view a lower-priority city can shrink to its badge. Zooming in or selecting the hex restores detail.

Across the three regions and both map sizes, 36 orders covered two terrain types and three upgrades in each opening. Both the rules engine and six two-seat HTTP games charged 5, 8 and 11 capital, spent one order per upgrade and added one civic point each time. Private previews and accepted orders agreed on recurring income. Port Concessions can round away a base gain in influence. Three earlier regional saves could still be upgraded. A separate capture test at Los Angeles seed 39 kept the lost capital hidden and correctly offered its founder an ordinary replacement city. Only the player's own founding history is shared.

At Los Angeles seed 63, upgrading Westwood from level 1 to 2 cost 8 capital. Treasury income went from 8 to 9 per turn, influence income stayed at 4 and the civic score rose from 21 to 22. An English narrow-screen coastal upgrade and a Chinese urban upgrade also agreed with the forecast. The sharper labels reserve space that geographic labels could otherwise use. Next, ask first-time players in a crowded regional overview to locate a captured capital and name its current owner before opening Field Command. Measure correct choices and time to locate it.

All 200 regression checks passed. The 18 automated campaigns each replayed twice. The candidate and reference reports matched byte for byte.

## Testing team rooms and computer difficulty

On reference `0e4e81c`, the host could pick a region and size, but an empty room had no computer seat and could not start. All rivals used the same policy. With identical computers on both sides, the first seat won 15 of 18 fixed openings. We predicted that exchanging the two policies on the same map would distinguish stronger decisions from lucky starting positions.

Use `node scripts/benchmark-ai.mjs --pairs=hard:normal,normal:easy,hard:easy --seeds=337,5813,727909` to reproduce the final comparison. Each pair played three regions at both map sizes on all three seeds. Both sides played each opening, with factions, units, terrain, starting resources and vision held fixed. Add `--details` for the starts and action hashes. The following seeds were reserved until after the last strategy and coastal-order fixes. Each cell gives wins, draws and losses for the first difficulty.

| Matchup | Standard | Large | Combined |
| --- | --- | --- | --- |
| Hard vs Normal | 16 / 0 / 2 | 17 / 0 / 1 | 33 / 0 / 3 |
| Normal vs Easy | 10 / 0 / 8 | 18 / 0 / 0 | 28 / 0 / 8 |
| Hard vs Easy | 15 / 0 / 3 | 18 / 0 / 0 | 33 / 0 / 3 |

An early Easy build rushed capitals and beat Normal in 14 of 18 Standard matches. Easy now prioritizes home development and nearby defense. Hard waits for an escort and a surveyed expansion site and compares attack orders across its available units. On the final seeds it founded 71 cities to Normal’s 36. A separate set of 108 games on seeds 239, 3877 and 910033 also completed. Those games caught an attempted harbor on a berth reserved by an unseen rival. The computer now evaluates its known coast and can choose a different project. It can decline a legal but uncertain berth. Changing hidden cities, troops, deposits and research while holding a seat’s observations fixed leaves its choice unchanged in dedicated tests. None of the levels gets extra sight, starting units, income or orders.

Configured rooms draw the first team and then a member using a separate random stream. For 128 fixed seeds with one person facing a three-member team, the one-person side drew 67 first turns and the three-member side drew 61. The draw preserved map layouts, resources and units. Rotating from that seat allowed every survivor one turn per round, including after the opening seat was eliminated. The two-versus-two preset alternates sides.

In 12 paired four-seat games across the three regions and both sizes, a fixed team target of 125 ended games at a median of round 9. A 250-point target ended them at a median of round 19.5. Median attacks rose from 6 to 38.5. Two campaigns ended by domination. The shared threshold now uses the largest team's starting size times the ordinary civic target. A duel stays at 125 and two-versus-two plays to 250. Survival and control of all original capitals can finish earlier.

Five HTTP campaigns with independent member credentials finished across the three California regions. Tests covered a bot opening the match, a human host and bot versus another mixed team, human allies versus computers, an unequal team challenge, repeated requests and 25 reconnects. The largest mixed match reached round 29. Desktop Chrome and a 449 × 312 CSS viewport exercised the bilingual room forms, team assignment and difficulty controls. An existing human lobby and saved solo campaign retained their original setups.

All 230 regression tests passed. The 18 standard playtest campaigns repeated deterministically. Under the revised information boundary, 9 of 18 had the same winners as the reference and total attacks changed from 1127 to 1102.

These are computer matchups and desktop-browser interactions. The next player test should compare a first-time player's first encounter on Standard at Easy and Normal, with the same starting site. Record the encounter round, whether the player could field a defender, and which behavior signaled the change in difficulty.

## Shared turns, city planning and larger maps

On reference 6913006, allies acted in separate turns, a city could not change an occupied queue, and Westwood had a single point label. We tested whether two allies could independently settle, plan buildings and see one another's discoveries during the same turn, while the server charged each order once. The turn belongs to a team in newly configured allied rooms. Each owner still chooses their own research and pays for their own orders.

Two different human credentials founded cities from the same revision in a Grand Los Angeles room. Both saw 38 hexes after founding. The second player changed a project after the first marked ready. Both reconnected with the same board on the following round. Contested harbor orders from the same revision on Los Angeles Large, San Francisco Grand and San Diego Epic awarded exactly one berth. Switching projects released it. Both allies then bought a building on their respective chosen sites, and a repeated purchase charged nothing. The three pairs of actual prices were 21/21, 21/21 and 18/21 gold. Save compatibility tests cover the old geometry, active queues, expansion progress and sequential rooms.

All 18 standard campaign cases reproduced their own result twice. Nine retained their reference winner. Attacks fell from 1102 to 991, units trained from 701 to 591 and completed buildings from 243 to 222. These changes combine several mechanics. They do not isolate the effect of a larger map. On seed 417007, two-seat games on all nine region/size combinations started with 19 visible hexes for the checked individual seat and finished in rounds 16–20. Organic expansions ranged from two to nine. All nine reached a civic victory. Los Angeles Epic's initial seat snapshot was 143,180 bytes, versus 36,427 on Large. Larger maps preserve unit speed, so distant opponents can have little direct contact before a civic victory.

In a 1000 × 620 native canvas harness, the 95th percentile of 30 focused-seat redraws on Epic was 5.2 ms in Los Angeles, 5.1 ms in San Francisco and 4.9 ms in San Diego after scenery caching and viewport clipping. The corresponding references were 98.9, 34.6 and 73.4 ms. Cold full-board renders still took 1.03–1.50 seconds in this harness. A slow phone and an Internet connection can add costs outside this measurement.

For the next experiment, record the round of first visual contact relative to the civic victory round on matched Large and Epic openings. Keep the seed, team size, AI levels, unit speed and civic target fixed, and include human scouting decisions.

## Choose a victory path and a civilization

The public reference was af11dbb. Sixteen of its 18 fixed campaigns ended on civic points and two on conquest. On the reference, a Ranger could fire at a unit, city or camp from an adjacent tile without losing health. The report did not identify the attack as ranged. We tested whether a player could tell the two combat types apart, reserve a distinct civilization and win by the selected route using ordinary game orders.

On the three coasts, 72 adjacent engagements covered Rangers, Militia, armed ships, units, cities and neutral camps or parties. Ranged attackers lost zero HP. In the fixed Ranger case, 35 damage left the firing unit at its original 80 HP. The militia controls lost 25, 15 and 12 HP respectively against a unit, city and camp. The preview and the resulting report now identify these outcomes. Visible historical reports can recover a known attacker's mode, and an unseen attacker stays unidentified.

A seeded allocation test covered all 780 combinations of one to four seats and the four explicit choices or Random, including duplicate rejection. Choosing a civilization did not move the settlers, alter their sight or give them extra starting gold. The founding-capital bonuses apply to the credited economy. The tests check loss, recapture and historical saves. Two independent HTTP members attempting the same civilization got one reservation and one conflict. Historical turn-five saves from six maps and sizes retained their point finish, and finished saves retained their recorded results. All 18 simulated historical campaigns retained their original victory type. Sixteen retained the same winner and sixteen ended on the same round. The unified close-combat rule changes the damage a scout can receive at a neutral camp during ongoing play.

We varied only the cost of the Orbital Survey while keeping the Rocketry prerequisites, player decisions and maps reproducible. Each cost played the same 18 Standard games twice.

| Required production | Science wins | Conquest wins | Median finish round |
| ---: | ---: | ---: | ---: |
| 40 | 18 | 0 | 17 |
| 60 | 16 | 2 | 18 |
| 90 | 16 | 2 | 19 |
| 130 | 16 | 2 | 20 |

We kept 60, the smallest tested cost at which both routes won. At two additional seed sets, 60 yielded nine conquest wins in 36 games, versus eight at 40. The rates describe these computer players and map samples. In Science games starting with an ordinary settler, a player-directed California Republic strategy won against Normal on Large Los Angeles, San Francisco and San Diego, in rounds 13, 13 and 12. In a new team room one city must finish the entire project for its side to win. Research and production stay with their owner.

Pure Conquest plays differently on a defended map. In three Normal two-player Large openings, Los Angeles and San Diego saw their first rival battles in rounds 7 and 9. Los Angeles finished in round 15 and San Diego in round 28. In San Francisco the first battle came in round 22. After 75 complete rounds and 203 rival strikes neither side had captured a city. A separate player-directed conquest in San Francisco succeeded on round 10. The next experiment should measure whether a Normal computer with a visible enemy capital brings a capture-capable unit within reach on the bay's crossings.
