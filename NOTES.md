# Italy Christmas 2026: Notes for the build

Everything gathered in Claude chat up to Sat 5 Dec 2026, plus the 6 Dec update from the Google Maps list (section 6), so the app can be built without asking again. PRD.md says what to build; this file says where things stand.

NOTES.md goes into a public repo: no confirmation codes, PINs, seat numbers or ticket links here.

## 1. Where the plan stands

**Booked**
- Flight out: Wizz Air W4 6404, TLV 18:55 to MXP T1 22:20, Wed 16 Dec.
- Car: Sicily by Car at MXP T1, pick up Wed 16 at 23:00, return Tue 22 by 11:00 at T1 car park B. Seat Arona or similar, manual.
- Night 1, Wed 16: Villa dei Ricordi, Mozzate. Self check-in about midnight.
- Night 2, Thu 17: Kaiserkrone Chalet & Spa, Dimaro. Late check-in 21:00 to 22:00, no breakfast.
- Sled ride, Thu 17 at 16:00: Agritur Bontempelli, Pellizzano.
- Night 3, Fri 18: Gruberhof Burgstall, a farm stay at Via Stazione 8, Postal (+39 333 821 2933, gruberhof-burgstall.it). Booked on Booking.com, €144 paid, breakfast included, city tax €4.20 at the farm. Check-in is 14:00-18:00, so tell the farm you arrive about 21:15.
- Night 4, Sat 19: Vital Hotel Flora, Località Maso da Pont 1, Stenico (Comano Terme), +39 0465 701549. Booked on Booking.com, €87.42 paid, breakfast included, city tax €5 at the hotel by card only (no cash). Check-in 14:00-19:00, so check in on the way to Riva at about 17:05. Check-out Sun 08:00-10:00.
- Night 5, Sun 20: Active Living Residence, Via Strappazocche 14, Arco, +39 0464 517799. A self check-in studio, booked on Booking.com, €54.48 paid, no breakfast, city tax €4 at the residence. Check-in 15:00-00:00, check-out Mon by 10:00. Parking is limited, so tell them you arrive about 16:45 and ask for a space. They ask for ID and a card at check-in.
- Night 6, Mon 21: c-hotels Rubens, Via Rubens 21, Milan, 02 40302. Booked on Traveloka, €54.97 paid, breakfast for 2 included. Check-in from 15:00, check-out Tue by 11:00. Everyone shows a passport at check-in. The car goes in the Gambara car park (APCOA, Via Pasquale Fornari 15/a), 7 min on foot.
- Flight back: Wizz Air W4 6403, MXP T1 13:05 to TLV 18:00, Tue 22 Dec.

**Not booked yet**
- All nights are booked.

**To book or check before going**
- LUMAGICA (Fri 18): book a time slot online.
- Terme Merano (Fri 18): book online.
- Naquane (Thu 17): winter hours Tue to Sun 8:30 to 14:00, last entry 13:30.
- Sled ride (Thu 17): call +39 348 487 6411 to check it runs.
- Gruberhof (Fri 18): check-in is 14:00-18:00 and the request approved on 7 Dec says 14:00-15:00, but you arrive about 21:15. Message the farm through Booking.com to agree a late arrival.
- Ossana (Thu 17): is the Castel San Michele market open that day?
- Cercen dairy (Fri 18): mornings 8:00 to 12:00 in December.
- Alpin Bob (Fri 18): the winter schedule seen was for 2025/26, Fri to Sun 11:00 to 16:30. No 2026/27 hours found on 7 Dec. Merano 2000 itself opens for the season on 4 Dec 2026.
- Ötzi museum (Sat 19): Google lists Tue-Sun 10:00 to 18:00. Adults €13.
- Soprabolzano car park (Sat 19): whether it costs anything. No source found on 7 Dec.
- Vital Hotel Flora (Sat 19): tell the hotel you arrive about 17:05 and come back about 21:20, as the confirmation asks. Check the parking.
- Passo del Ballino (Sat 19 night): Google's way back from Riva to Flora goes over it. If it is icy, take the valley road via Dro and Sarche, 44 min.
- Piazza Fiera car park, Trento (Sun 20): the price.
- Renon cable car (Sat 19): €8 single, €13 return (2025 fares). Check the 2026 fare at the station.
- Krampus parade in Riva del Garda (Sat 19, 18:00): the exact square. Ask the Riva tourist office.
- Sat 19 afternoon: with the distillery and Castel Toblino, Riva is reached about 17:55, just before the parade. If the drive from Bolzano runs late, skip the distillery first.
- Ponte Balandin, Limarò canyon (Sun 20, optional): parking. Visitors park by the Stenico water treatment plant, about 300 m before the bridge. It is not a public car park. Google's walking route from there is 20 min along the SS237, but reviews say a few minutes.
- Castel Toblino (Sat 19): where to park. Google lists no car park within 600 m, so look on arrival.
- Casa Depero (Sun 20): the price of a Casa Depero only ticket. The joint Mart, Casa Depero and Civica Trento ticket is €15.
- Parcheggio Municipio, Rovereto (Sun 20): the price.
- Active Living Residence, Arco (Sun 20): the residence has a garage (their message of 9 Dec). Ask them to keep a space for about 16:45.
- Gruberhof (Sat 19): breakfast time, since you leave about 8:20.
- Fontanèl farm dairy, Fiavè (Sun 20, optional): Sunday hours. Google gives 10:00-17:30, other listings give none.
- Di Gusto in Gusto, Riva (Sat 19, optional): the 2026 hours. Last year 10:30-21:00.
- Neapolitan nativity scenes, Riva (Sat 19, optional): the 2026 dates and hours, and whether it is still open at 18:00.
- Sardagna cable car (Sun 20): the single fare. Trentino Trasporti lists it, but no search result gave the price.
- San Romedio (Fri 18): open daily 9:00 to 17:30 from October to April, and the path through the rock is closed in winter. Still unclear whether the road from Sanzeno to the car park below the sanctuary is open to cars in winter.
- Road status the day before: Passo del Tonale (Thu 17), Passo Palade (Fri 18).
- Car: winter tyres or chains in the boot.

## 2. Where else the plan lives

The CSV files in `data/` are the master copy. These copies were kept in sync by hand from Claude chat. After the hand-off they will drift unless someone updates them.

| Where | What is in it | How it was updated |
|---|---|---|
| Google Maps list "Italy Christmas" (shared, 45 places): https://maps.app.goo.gl/jibnMhSAL7UY1fxb8 | Every place, with a note per place: "Plan: Fri 18, about 11:05 ..." | By hand in Google Maps. There is no API for list notes. Two notes start with Matan's own text ("cheese" on Presanella, a Hebrew note on Rifugio Friedrich August): keep it. |
| Google My Map "Italy Christmas 2026" | A spots layer imported from `google-my-maps.csv` (made locally by `tools/export_my_maps.py`, not committed: it holds the Gmail links), plus one directions layer per day ("Day 3 route, Fri 18 Dec") | Spots: layer menu > Reimport and merge > Reimport > Replace all items, with a new CSV from `tools/export_my_maps.py`. Day routes: edited by hand. The map is at the 10-layer limit and has one empty "Untitled layer". |
| Google Calendar (Matan's account) | The bookings: flights, car, nights 1 to 4, the sled ride, in Europe/Rome time | By hand. |
| Gmail | Booking confirmations; `bookings.csv` links to each thread | Not changed. |
| Google Drive folder "Italy Christmas 2026, confirmations" (Matan's Drive, Amit can view) | A PDF of each confirmation email, plus the Wizz invoice. `bookings.csv` links each booking to its PDF (the Confirmation button). | By hand: add a PDF for each new booking, then a row in `bookings.csv`. |
| The app's Table and Add stop (P2) | Rows changed or added on one phone, marked "Edited here". Saved on that phone only. | Settings > Export stops.csv, then on GitHub: data/ > Add file > Upload files, with the exported stops.csv. The next load on every phone shows it. Settings > Discard edits on the phone afterwards. New rows take the next free id. |
| The app's checklists | `data/checklists.csv`: Before the flight, After landing, Every day, Driving in Italy. Ticks are saved per phone. | Edit the CSV like the others. |
| Claude artifact "Italy trip spots" (public): https://claude.ai/artifact/MayrFqRBnAj4WQWrbkY9PN | The static page in `reference/spots-page.html` | Frozen at the 5 Dec plan. Retire it or leave it once the app is live. |

## 3. Decisions Matan made in chat

- The list is day by day, with collapsible days titled "Fri 18 Dec - Day 3". On a trip day only today is open.
- No header, filters or map buttons above the list. No "Night in ..." line. Day headers darker than the rows.
- Rows show the kind icon, not a coloured dot. Status shows only in the chip.
- Go lines show only time and distance, in grey, with no background, quieter than the rows.
- Prices show in each row after the note.
- Check-in times do not constrain the plan: Matan checks in late (21:00 to 22:00).
- Booked items go everywhere (calendar, both maps, data) with a link to the confirmation email. Ticket links never go on a public page.
- Friday 18: the waterfall at Tret and its car park were added. To fit it, Terme Merano went from 3 h to 2 h. If the day runs late, drop the Lana market first.
- Skip wine tastings.
- Trauttmansdorff Gardens are closed by day in December, so the plan uses the LUMAGICA evening light park there.
- All copy: plain and short, no em dashes.
- 6 Dec: the Krampus parade in Riva del Garda on Sat 19 at 18:00 is a must. Saturday now goes Renon, Bolzano, Riva, and the night stays in Trento, 50 min away. The Trento market moves to Sunday lunch.
- 7 Dec: night 3 is Gruberhof Burgstall in Postal, not Naturno. Landhaus Am Gries in Lana was the first pick, but it asks for two nights minimum. Gruberhof is 11 min from LUMAGICA, and Saturday leaves at 8:40 for the earth pyramids (about 50 min). Booked the same day on Booking.com, €144 paid, breakfast included. Lana at 13:20 stays optional, and there is no breakfast stop.
- 7 Dec: Sat 19 goes by cable car. After the earth pyramids, park at Soprabolzano, ride the Renon cable car down to Bolzano for Ötzi, the market and Loacker, ride back up at about 14:25, then drive to Riva (1 h 55). A. Loacker AG is closed on Saturdays, so the Loacker Café on Waltherplatz stands in for it. Riva is reached about 16:50, after sunset.
- 8 Dec: night 4 is Vital Hotel Flora in Comano Terme, not Trento. Check in on the way to Riva (1 h 40 from Soprabolzano, then 39 min to Riva), because check-in closes at 19:00. Back about 21:00 after the Krampus and dinner. Sunday starts with the Rango market, 13 min from the hotel, then MUSE and lunch in Trento, the Mart and Casa Depero, and Arco about 18:00. MUSE and the Mart get 1 h 30 each instead of 2 h. If Sunday feels too full, drop MUSE.
- 8 Dec: Sat 19 stops on the way to Flora at the Giovanni Poli grappa distillery in Santa Massenza (16:15, 15 min) and Castel Toblino at sunset (16:35, 10 min). Flora check-in moves to 17:05, Riva is reached about 17:55, and the lakefront walk moves to after dinner (20:15). Back at Flora about 21:20. Ronzo-Chienis no longer fits.
- 9 Dec: MUSE is dropped. Trento on Sun 20 is Piazza Duomo, the cathedral and Via Belenzani at 11:35, the Sardagna cable car up for the view at 12:15, then lunch at the market at 13:10. Ponte Balandin over the Limarò canyon is an optional stop after Rango.
- 9 Dec: the Mart is dropped and Casa Depero stays, at 14:55, parking at Parcheggio Municipio. Arco is reached about 16:45, so the market there gets about 2 h on its last day.
- 9 Dec: night 5 is Active Living Residence in Arco, booked instead of Casa Alla Lega. It's 7 min on foot from the market and 23 min from Canale di Tenno.
- 9 Dec: three food stops. The Renon Christmas market on the Soprabolzano station square before the cable car, so Sat 19 leaves Postal at 8:20 instead of 8:40. Optional: Di Gusto in Gusto in Riva after the parade, and the Fontanèl farm dairy in Fiavè after the Rango market.
- 9 Dec: the Neapolitan nativity scenes in Riva (from the Google Maps list) are an optional Sat 19 stop. The Bressanone and Ortisei markets and Ronzo-Chienis are dropped, since none fits on Sat 19. The Google Maps list drops the places the plan no longer has.
- 12 Dec: Tue 22 is only the drive from the Milan hotel to MXP. Pinacoteca di Brera is dropped.
- 12 Dec: Verona is a loop on foot that Matan drew, from the Cittadella underground car park: La Figaccia, Castelvecchio, up the river to the Duomo and Ponte Pietra, the market in Piazza dei Signori and the Cortile Mercato Vecchio, All'antico Vinaio, the Arena, back to the car. Leave Verona about 15:35, so Fondazione Prada is about 17:25. The Milan evening is not re-planned yet.
- 12 Dec: Night 6 is booked at c-hotels Rubens, on the west side outside Area C. After Prada the car goes in the Gambara car park until Tuesday. The evening is on foot and by metro: the M1 to the Duomo and the Galleria, then dinner at Trattoria La Pesa near the hotel. The app gets a metro go mode, routed by Google as public transport and drawn dashed like walks, and cable car rides are drawn dashed too.
- 12 Dec: Sat 19 at Soprabolzano now has a car park row in the morning (r96) and an upper station row (r95) for the ride back up, then 6 min on foot to the car. Car park rows use a parking kind with a P pin. Each place's car park from places.csv is a pin you can tap; its line in the list opens the card instead of Google Maps. Days open one at a time. Travel lines have white edges and run side by side where a road is used both ways. The details show photos from Google Maps.
- 12 Dec: the map has one menu button at its top right: search, Map, Satellite or Terrain, my location, traffic, Google places, tilt and rotate, Street View, and on desktop zoom buttons and a scale bar.
- 13 Dec: Sat 19 from Soprabolzano takes the A22 from Bolzano Nord to Trento Nord (Google, 54 km), so that toll is on the day, about €4 to check at the booth (Bolzano Sud to Trento Nord is €3.90 in 2026). The Bolzano Sud to Verona Nord toll is dropped, since no day drives it. On Tue 22 both go to the Wizz Air desk at MXP T1 first: non-EU passports need a document check before security.

## 4. Drive times

`data/drive-times.csv` has every drive checked in Google Maps on 5 Dec 2026: distance and time without traffic (the "Leave now" result at night), and Google's typical range at the planned departure where it gave one. These are the values in `legs.csv` and `stops.csv`.

Drives where traffic matters most:
- Thu 17, 9:00, Mozzate to Lovere: 1 h 33 without traffic, typically 1 h 40 to 2 h 50. If it is slow, skip the coffee: Naquane's last entry is 13:30.
- Mon 21, 15:35, Verona to Milan: 1 h 47 without traffic, Google gives about 1 h 55 on 12 Dec (it was 1 h 40 to 2 h 40 for 14:30).
- Mon 21, 18:45, Fondazione Prada to the Gambara car park: 26 min, 7.7 km (Google, 12 Dec).
- Mon 21 evening, metro M1 from Gambara to Duomo: 8 stops, 21 min door to door. Duomo back to Trattoria La Pesa: 29 min, the M1 to Gambara then on foot.
- Tue 22, 9:15, the Gambara car park to MXP: 41 min without traffic, Google gives 43 min (12 Dec). The car is due by 11:00.

## 5. Facts and sources

Hours and prices as set in `stops.csv`. The `url` column links the source page where there is one.

| Day | Time | Stop | Hours | Price | Source |
|---|---|---|---|---|---|
| Wed 16 | 22:20 | Land at MXP T1 |  |  |  |
| Wed 16 | 23:00 | Pick up the car, Sicily by Car | Listed 07:00-23:59 | Paid |  |
| Wed 16 | 23:50 | Villa dei Ricordi, Mozzate | Check-in 15:00 on | Paid | https://www.booking.com/hotel/it/il-risveglio-del-ciliegio.html |
| Thu 17 | 10:35 | Coffee at Bar Centrale, Lovere | Daily from 7:00 |  |  |
| Thu 17 | 11:45 | Rock art park, Naquane | Tue-Sun 8:30-14:00 | €6 | https://museilombardia.cultura.gov.it |
| Thu 17 | 14:45 | Snow at Passo del Tonale |  |  |  |
| Thu 17 | 16:00 | Horse-drawn sled ride, Agritur Bontempelli |  | €100, paid | https://agriturbontempelli.com |
| Thu 17 | 17:30 | Ossana nativity scenes |  | Free | https://visitvaldisole.it/en/events/ossana-nativity-scenes |
| Thu 17 | 21:00 | Kaiserkrone Chalet & Spa, Dimaro | Check-in 21:00-22:00 | Paid | https://www.booking.com/hotel/it/chalet-kaiserkrone.html |
| Fri 18 | 08:30 | Caseificio Sociale Presanella | Mon-Sat 8:30-12:00, 15:30-19:00 | Free to visit the shop | https://visitvaldisole.it/en/info/presanella-dairy |
| Fri 18 | 09:15 | Caseificio Cercen | Mornings 8:00-12:00 | Free | https://visitvaldisole.it/it/info/caseificio-cercen |
| Fri 18 | 10:05 | Lake view terrace, Cles | Open all hours | Free |  |
| Fri 18 | 10:45 | Santuario di San Romedio | Daily 9:00-17:30 | Free | https://www.sanromedio.org/ |
| Fri 18 | 12:05 | Parkplatz Wasserfall von St. Felix | Open 24 hours |  |  |
| Fri 18 | 12:10 | Cascata di Tret | Open all hours | Free |  |
| Fri 18 | 13:20 | Polvere di Stelle | Fri-Sun 10:00-19:30 | Free |  |
| Fri 18 | 13:40 | Merano 2000 cable car and Alpin Bob | Season from 4 Dec 2026. Cable car 9:00-17:30, Alpin Bob Fri-Sun 11:00-16:30 (2025/26) | Cable car €27 return, Alpin Bob €6 a ride (2025/26 prices) | https://meran2000.com |
| Fri 18 | 16:00 | Terme Merano | Daily 9:00-21:00 | €19 for 2 h, €30 with sauna (weekday price) | https://www.termemerano.it |
| Fri 18 |  | Walk the Tappeinerweg | Open all hours | Free |  |
| Fri 18 |  | Waalweg Lagundo | Open all hours | Free |  |
| Fri 18 | 18:00 | Walk Via Portici |  | Free |  |
| Fri 18 | 18:30 | Merano Christmas market | 26 Nov to 6 Jan. Fri 10:00-20:00, food stalls to 22:30 | Free | https://www.sudtirol.com/en/christmas-markets/merano.htm |
| Fri 18 | 19:30 | LUMAGICA light park, Trauttmansdorff Gardens | Daily 16:30-21:00 | €19.90 online | https://lumagica.com |
| Fri 18 | 21:15 | Gruberhof Burgstall, Postal | Check-in 14:00-18:00 | Paid | http://www.gruberhof-burgstall.it/ |
| Sat 19 | 09:20 | Earth pyramids of Longomoso | Open all hours | Free | https://erdpyramiden.it/ |
| Sat 19 | 10:15 | Renon Christmas market (Rittner Christbahnl), Soprabolzano station square | Sat 19 Dec 10:00-18:00 | Free | https://www.ritten.com/en/3900-christbahnl |
| Sat 19 | 10:40 | Renon cable car down, Soprabolzano | Sat 6:30-22:45 at the top, 7:02-21:48 at the bottom | €13 return, €8 single (2025 fares) | https://www.ritten.com/en/1203-cablecar |
| Sat 19 | 11:15 | Ötzi museum | Tue-Sun 10:00-18:00 | €13 | https://www.iceman.it |
| Sat 19 | 12:40 | Bolzano Christmas market | Daily 10:00-19:00 | Free |  |
| Sat 19 | 13:30 | Loacker Café, Waltherplatz | Sat 7:30-19:00 |  | https://www.loacker.com/int/en/experience-loacker/loacker-cafe/loacker-cafes/loacker-cafe-bolzano-piazza-walther |
| Sat 19 | 14:00 | Chocolate & more by Loacker | Sat 9:00-12:30, 14:00-17:00 |  | http://www.loacker.com/ |
| Sat 19 | 14:25 | Renon cable car back up | Cars every 4 min, 12 min | Return ticket |  |
| Sat 19 |  | Bressanone market (dropped) | Fri-Sun 10:00-19:00 | Free |  |
| Sat 19 |  | Ortisei market (dropped) |  | Free |  |
| Sat 19 |  | Reinbach waterfalls, Campo Tures | Open all hours | Free | https://www.ahrntal.com/reinbach-waterfalls |
| Sat 19 | 16:15 | Giovanni Poli distillery, Santa Massenza | Sat 8:30-12:00, 14:00-18:00, closed Sun |  | http://www.giovannipolisantamassenza.it/ |
| Sat 19 | 16:35 | Castel Toblino | Daily 11:00-17:00 | Free (outside) | http://www.casteltoblino.it/ |
| Sat 19 | 17:05 | Vital Hotel Flora, Comano Terme, check in | Check-in 14:00-19:00 | €87.42, paid | http://www.hotelfloracomano.it/ |
| Sat 19 |  | Ronzo-Chienis, Aspettando il Natale (dropped) | Sat 19 Dec 16:30-20:30 | Free | https://www.gardatrentino.it/en/events/aspettando-il-natale_63457 |
| Sat 19 | 18:00 | Krampus parade, Riva del Garda | Sat 19 Dec, 18:00 | Free | https://trentinoyouthsailing.com/en/events/the-krampus-are-coming_104775 |
| Sat 19 |  | Di Gusto in Gusto food market, Riva (optional) | Fri-Sun until 20 Dec, 10:30-21:00 last year | Free | https://www.gardatrentino.it/en/events/di-gusto-in-gusto_9213 |
| Sat 19 |  | Neapolitan nativity scenes, Via Andrea Maffei 6, Riva (optional) | Fri-Sun, last season 10:30-12:30 or 15:30-18:00 (sources differ) | To check | https://www.gardatrentino.it/en/events/esposizione-presepi-napoletani_12479 |
| Sat 19 | 19:00 | Dinner in Riva |  |  |  |
| Sat 19 | 20:15 | Riva del Garda lakefront and the Rocca |  |  |  |
| Sat 19 | 21:20 | Back at Vital Hotel Flora |  |  |  |
| Sun 20 | 09:30 | Rango market | Sat-Sun 9:30-18:30 | Free |  |
| Sun 20 |  | Fontanèl farm dairy, Fiavè (optional) | Sat-Sun 10:00-17:30 (Google) | Free entry | https://www.fontanel.it/ |
| Sun 20 | 11:25 | Car park, Piazza Fiera, Trento | Open 24 hours | Price to check |  |
| Sun 20 | 11:35 | Piazza Duomo and the cathedral | Cathedral Sun 9:00-12:00, 14:30-18:00 | Free | http://www.cattedralesanvigilio.it/ |
| Sun 20 | 12:15 | Sardagna cable car | Sun 7:00-22:30 | To check | https://www.trentinotrasporti.it/viaggia-con-noi/funivia |
| Sun 20 | 13:10 | Trento Christmas market | Daily 10:00-20:00 | Free |  |
| Sun 20 | 14:55 | Casa d'Arte Futurista Depero | Tue-Sun 10:00-18:00 | To check (joint Mart ticket €15) | https://www.mart.trento.it/casadepero |
| Sun 20 |  | Rovereto, Palazzo Todeschi | Weekends | Free |  |
| Sun 20 | 16:45 | Active Living Residence | Check-in 15:00-00:00 | €54.48, paid | http://activelivingresidence.it/ |
| Sun 20 | 17:00 | Arco Christmas market | 10:00-19:00 | Free |  |
| Mon 21 | 09:10 | Canale di Tenno | Open all hours | Free |  |
| Mon 21 | 10:00 | Varone waterfall cave park | Daily 10:00-17:00 | About €7 (check) | https://www.cascata-varone.com |
| Mon 21 | 12:20 | Cittadella underground car park, APCOA | Open 24 hours | About €1 for 20 min, €3.50 an hour, €23 a day (check) | https://www.apcoa.it/parcheggi-in/verona/cittadella-piano-3/ |
| Mon 21 | 12:30 | Focacceria La Figaccia | Mon 11:30-21:30 |  |  |
| Mon 21 | 12:50 | Castelvecchio and its bridge | Museum closed on Mondays | Free |  |
| Mon 21 | 13:25 | Verona Cathedral (Duomo) | Mon 10:00-17:30 (Google) | About €2.50 (check) | https://chieseverona.it/en/our-churches/the-cathedral-complex |
| Mon 21 | 13:55 | Ponte Pietra | Open all hours | Free |  |
| Mon 21 | 14:10 | Verona Christmas market | Daily | Free |  |
| Mon 21 | 14:55 | All'antico Vinaio | Mon 10:00-22:00 |  |  |
| Mon 21 | 15:10 | Arena di Verona |  |  |  |
| Mon 21 | 15:30 | Back at the car, Cittadella |  |  |  |
| Mon 21 |  | Bardolino |  |  |  |
| Mon 21 |  | Il Villaggio di Natale Flover |  |  |  |
| Mon 21 | 17:30 | Fondazione Prada | Wed-Mon 10:00-19:00 |  | https://www.fondazioneprada.org |
| Mon 21 | 19:10 | Gambara car park, APCOA | Open 24 hours | Price to check | https://www.apcoa.it/parcheggi-in/milano/gambara/ |
| Mon 21 | 19:20 | c-hotels Rubens | Check-in from 15:00 | €54.97, paid | https://www.hotelrubensmilano.com/ |
| Mon 21 | 20:05 | Duomo and the Galleria at night | Open all hours | Free |  |
| Mon 21 | 21:30 | Trattoria La Pesa dal 1902 | Mon 19:00-24:00 (Google) | Book a table | http://www.trattorialapesa1902.it/ |
| Mon 21 | 23:00 | Back at the hotel |  |  |  |
| Tue 22 | 09:05 | Back at the car, Gambara | Open 24 hours |  |  |
| Tue 22 | 10:30 | Return the car, T1 car park B |  |  |  |
| Tue 22 | 13:05 | Fly to TLV |  |  |  |

Checked in chat on 5 Dec 2026:
- LUMAGICA Merano 2026: 19 Nov 2026 to 10 Jan 2027, 16:30 to 21:00, closed 24 Dec, adults €19.90 online. https://www.trauttmansdorff.it/en/index.php/detail/475764e2bdb64d1394f78ff08d57b3a9
- Terme Merano winter weekday prices (Mon to Fri, 16 Sep to 14 May): pools 2 h €19, 3 h €21; pools and sauna 2 h €30, 3 h €33. Christmas prices apply 5 to 8 Dec and 26 Dec to 5 Jan, not on Fri 18. https://www.termemerano.it/en/prices-and-information/prices/
- Waterfall path at Tret: about 1 h, 4.3 km, 192 m up and down, easy. https://www.meranerland.org/en/leisure-activities/mountains-and-hiking/walking-paths/to-the-tret-waterfalls/
- Cascata di Tret: 151 steps down to the foot of the falls (visitor reviews). https://wanderlog.com/place/details/663231/cascata-di-tret
- Car park: Parkplatz Wasserfall von St. Felix, Via Holz 9, Senale-San Felice, 46.4861402, 11.1313998. Google Maps gives 5 min, 400 m on foot to the falls (46.482791, 11.132185).

## 6. Update of 6 Dec from the Google Maps list

Matan added places to the list. Each is now in `stops.csv`:

| Place on the list | Row | Where it went |
|---|---|---|
| Riva del Garda, "The Krampus are coming" | r56, r25 | Sat 19: the parade at 18:00, dinner, the lakefront at 20:15, then back to Comano Terme |
| Ronzo-Chienis, Aspettando il Natale | r57 | Sat 19, optional: Sat 19 only, 16:30 to 20:30, lantern walk 17:30. Does not fit with the distillery and Castel Toblino (8 Dec) |
| Santuario di San Romedio | r49 | Fri 18 at 10:45, after Cles. Lana becomes optional to make room |
| Tappeinerweg, Waalweg di Lagundo | r50, r51 | Fri 18, optional walks: dark by 16:40 |
| Piramidi di Terra di Longomoso | r52 | Sat 19 at 9:20, by car from Postal (moved from 9:40 on 9 Dec for the Renon market) |
| A. Loacker AG, Auna di Sotto | r54 | Closed on Saturdays and no visits, so the Loacker Café on Waltherplatz instead, Sat 19 at 13:30 (asked again 7 Dec) |
| Chocolate & more by Loacker, Bolzano (asked for on 6 Dec) | r63 | Sat 19 at 14:00, when it opens after lunch, then the cable car back up at 14:25 |
| Funivia Renon, stazione a valle | r53, r65 | Sat 19: the cable car arrives at 10:55 and goes back up at 14:25 |
| Soprabolzano, stazione a monte (added 7 Dec) | r64 | Sat 19 at 10:40: the cable car down to Bolzano |
| Parkplatz by the Soprabolzano station (added 7 Dec) | r66, place sop | Sat 19: park here 10:34 to 14:45 |
| Mercatino di Natale, Bolzano | r15 | Same market, now pinned on Waltherplatz |
| Riva's Waterfall (Reinbach, Campo Tures) | r55 | Sat 19, optional: 1 h 30 from Bolzano, does not fit |
| MUSE | r59 | Dropped on 9 Dec for Piazza Duomo and the Sardagna cable car |
| Castel Toblino (added 8 Dec) | r70 | Sat 19 at 16:35, at sunset, after the Santa Massenza distillery (r69) |
| Ponte Balandin - Canyon del Limarò (asked for 9 Dec) | r71 | Sun 20, optional, after the Rango market on the way to Trento. Adds about 20 min |
| Mercatini di Natale di Rango | r20 | Sun 20 at 9:30, 13 min from Vital Hotel Flora (8 Dec) |
| Casa d'arte futurista Depero | r60 | Sun 20 at 14:55. The Mart is dropped (9 Dec) |
| Borgo medievale Canale di Tenno | r61 | Mon 21 at 9:10 |
| Varone Waterfall Cave Park | r62 | Mon 21 at 10:00, then Verona at 12:20 |
| Focacceria La Figaccia (added 12 Dec) | r85 | Mon 21 at 12:30, lunch at the start of the Verona walk |
| All'antico Vinaio, Verona (added 12 Dec) | r89 | Mon 21 at 14:55, after the market |
| Courtyard Of The Old Market | r26 | Mon 21 at 14:10, with Piazza dei Signori |
| Arena di Verona | r27 | Mon 21 at 15:10, last stop of the walk |

Not added, still notes on the list: Karersee, Kronplatz, Rifugio Friedrich August.

Times come from the Routes API with traffic at the planned departure, checked 6 Dec. Hours come from Google Maps, checked 6 Dec. Event dates:
- Krampus in Riva, Sat 19 Dec 2026 at 18:00, town centre: Garda Trentino events (https://www.garda-outdoors.com/en/the-krampus-are-coming/) and the 2026 list at https://www.iltrentinodeibambini.it/krampus-trentino-alto-adige/. In 2025 it was a Sunday at 18:00.
- Ronzo-Chienis, Sat 19 Dec 2026, 16:30 to 20:30: https://www.gardatrentino.it/en/events/aspettando-il-natale_63457
- Canale di Tenno market: weekends 28 Nov to 20 Dec 2026, 9:30 to 18:00: https://www.visittrentino.info/en/christmas-market-in-canale-di-tenno_e_109513991

The Google Maps list notes still describe the 5 Dec plan. Update them by hand (no API).
