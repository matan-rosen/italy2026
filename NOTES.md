# Italy Christmas 2026: Notes for the build

Everything gathered in Claude chat up to Sat 5 Dec 2026, so the app can be built without asking again. PRD.md says what to build; this file says where things stand.

NOTES.md goes into a public repo: no confirmation codes, PINs, seat numbers or ticket links here.

## 1. Where the plan stands

**Booked**
- Flight out: Wizz Air W4 6404, TLV 18:55 to MXP T1 22:20, Wed 16 Dec.
- Car: Sicily by Car at MXP T1, pick up Wed 16 at 23:00, return Tue 22 by 11:00 at T1 car park B. Seat Arona or similar, manual.
- Night 1, Wed 16: Villa dei Ricordi, Mozzate. Self check-in about midnight.
- Night 2, Thu 17: Kaiserkrone Chalet & Spa, Dimaro. Late check-in 21:00 to 22:00, no breakfast.
- Sled ride, Thu 17 at 16:00: Agritur Bontempelli, Pellizzano.
- Flight back: Wizz Air W4 6403, MXP T1 13:05 to TLV 18:00, Tue 22 Dec.

**Not booked yet** (candidates in `data/options.csv`)
- Night 3, Fri 18: Gasthof Falkenstein in Naturno (about €145, price seen for Sat 19), or Merano.
- Night 4, Sat 19: Hotel Venezia, Trento (about €134, price seen for Sun 20).
- Night 5, Sun 20: Casa Alla Lega, Arco (€144).
- Night 6, Mon 21: a Milan hotel with parking, outside Area C, ideally on the north-west side toward MXP. Nothing picked yet.

**To book or check before going**
- LUMAGICA (Fri 18): book a time slot online.
- Terme Merano (Fri 18): book online.
- Naquane (Thu 17): winter hours Tue to Sun 8:30 to 14:00, last entry 13:30.
- Sled ride (Thu 17): call +39 348 487 6411 to check it runs.
- Ossana (Thu 17): is the Castel San Michele market open that day?
- Cercen dairy (Fri 18): mornings 8:00 to 12:00 in December.
- Alpin Bob (Fri 18): the winter schedule seen was for 2025/26, Fri to Sun 11:00 to 16:30.
- Ötzi museum (Sat 19): Saturday hours.
- Road status the day before: Passo del Tonale (Thu 17), Passo Palade (Fri 18).
- Car: winter tyres or chains in the boot.

## 2. Where else the plan lives

The CSV files in `data/` are the master copy. These copies were kept in sync by hand from Claude chat. After the hand-off they will drift unless someone updates them.

| Where | What is in it | How it was updated |
|---|---|---|
| Google Maps list "Italy Christmas" (shared, 45 places): https://maps.app.goo.gl/jibnMhSAL7UY1fxb8 | Every place, with a note per place: "Plan: Fri 18, about 11:05 ..." | By hand in Google Maps. There is no API for list notes. Two notes start with Matan's own text ("cheese" on Presanella, a Hebrew note on Rifugio Friedrich August): keep it. |
| Google My Map "Italy Christmas 2026" | A spots layer imported from `google-my-maps.csv` (made locally by `tools/export_my_maps.py`, not committed: it holds the Gmail links), plus one directions layer per day ("Day 3 route, Fri 18 Dec") | Spots: layer menu > Reimport and merge > Reimport > Replace all items, with a new CSV from `tools/export_my_maps.py`. Day routes: edited by hand. The map is at the 10-layer limit and has one empty "Untitled layer". |
| Google Calendar (Matan's account) | The bookings: flights, car, nights 1 and 2, the sled ride, in Europe/Rome time | By hand. |
| Gmail | Booking confirmations; `bookings.csv` links to each thread | Not changed. |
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

## 4. Drive times

`data/drive-times.csv` has every drive checked in Google Maps on 5 Dec 2026: distance and time without traffic (the "Leave now" result at night), and Google's typical range at the planned departure where it gave one. These are the values in `legs.csv` and `stops.csv`.

Drives where traffic matters most:
- Thu 17, 9:00, Mozzate to Lovere: 1 h 33 without traffic, typically 1 h 40 to 2 h 50. If it is slow, skip the coffee: Naquane's last entry is 13:30.
- Mon 21, 14:30, Verona to Milan: 1 h 47 without traffic, typically 1 h 40 to 2 h 40.
- Tue 22, 9:15, Milan to MXP: 53 min without traffic, typically 45 min to 1 h 20. The car is due by 11:00.

## 5. Facts and sources

Hours and prices as set in `stops.csv`. The `url` column links the source page where there is one.

| Day | Time | Stop | Hours | Price | Source |
|---|---|---|---|---|---|
| Wed 16 | 23:00 | Pick up the car, Sicily by Car | Listed 07:00-23:59 | Paid |  |
| Wed 16 | 23:50 | Villa dei Ricordi, Mozzate | Check-in 15:00 on | Paid | https://www.booking.com/hotel/it/il-risveglio-del-ciliegio.html |
| Thu 17 | 10:35 | Coffee at Bar Centrale, Lovere | Daily from 7:00 |  |  |
| Thu 17 | 11:45 | Rock art park, Naquane | Tue-Sun 8:30-14:00 | €6 | https://museilombardia.cultura.gov.it |
| Thu 17 | 16:00 | Horse-drawn sled ride, Agritur Bontempelli |  | €100, paid | https://agriturbontempelli.com |
| Thu 17 | 17:30 | Ossana nativity scenes |  | Free | https://visitvaldisole.it/en/events/ossana-nativity-scenes |
| Thu 17 | 21:00 | Kaiserkrone Chalet & Spa, Dimaro | Check-in 21:00-22:00 | Paid | https://www.booking.com/hotel/it/chalet-kaiserkrone.html |
| Fri 18 | 08:30 | Caseificio Sociale Presanella | Mon-Sat 8:30-12:00, 15:30-19:00 | Free to visit the shop | https://visitvaldisole.it/en/info/presanella-dairy |
| Fri 18 | 09:15 | Caseificio Cercen | Mornings 8:00-12:00 | Free | https://visitvaldisole.it/it/info/caseificio-cercen |
| Fri 18 | 10:05 | Lake view terrace, Cles | Open all hours | Free |  |
| Fri 18 | 11:00 | Parkplatz Wasserfall von St. Felix | Open 24 hours |  |  |
| Fri 18 | 11:05 | Cascata di Tret | Open all hours | Free |  |
| Fri 18 | 12:25 | Polvere di Stelle | Fri-Sun 10:00-19:30 | Free |  |
| Fri 18 | 13:15 | Merano 2000 cable car and Alpin Bob | Cable car 9:00-17:30, Alpin Bob Fri-Sun 11:00-16:30 | Cable car €27 return, Alpin Bob €6 a ride (2025/26 prices) | https://meran2000.com |
| Fri 18 | 16:00 | Terme Merano | Daily 9:00-21:00 | €19 for 2 h, €30 with sauna (weekday price) | https://www.termemerano.it |
| Fri 18 | 18:00 | Walk Via Portici |  | Free |  |
| Fri 18 | 18:30 | Merano Christmas market | Daily | Free |  |
| Fri 18 | 19:30 | LUMAGICA light park, Trauttmansdorff Gardens | Daily 16:30-21:00 | €19.90 online | https://lumagica.com |
| Fri 18 | 21:30 | Gasthof Falkenstein, Naturno |  | about €145 | https://www.booking.com/hotel/it/gasthof-falkenstein.html |
| Sat 19 | 11:00 | Ötzi museum | Check hours |  | https://www.iceman.it |
| Sat 19 | 12:30 | Bolzano Christmas market | Daily 10:00-19:00 | Free |  |
| Sat 19 |  | Bressanone market | Fri-Sun 10:00-19:00 | Free |  |
| Sat 19 |  | Ortisei market |  | Free |  |
| Sat 19 | 16:30 | Hotel Venezia, Trento |  | about €134 | https://www.booking.com/hotel/it/venezia-trento.html |
| Sat 19 | 17:00 | Trento Christmas market | Daily 10:00-20:00 | Free |  |
| Sun 20 | 09:30 | Rango market | Sat-Sun 9:30-18:30 | Free |  |
| Sun 20 | 10:00 | Mart | Tue-Sun 10:00-18:00 | €15 | https://www.mart.trento.it |
| Sun 20 | 13:00 | Rovereto, Palazzo Todeschi | Weekends | Free |  |
| Sun 20 | 14:45 | Casa Alla Lega |  | €144 | https://www.booking.com/hotel/it/casa-alla-lega.html |
| Sun 20 | 15:15 | Arco Christmas market | 10:00-19:00 | Free |  |
| Mon 21 | 11:30 | Verona Christmas market | Daily | Free |  |
| Mon 21 | 16:45 | Fondazione Prada | Wed-Mon 10:00-19:00 |  | https://www.fondazioneprada.org |
| Tue 22 | 08:30 | Pinacoteca di Brera | Tue-Sun 8:30-19:20 | €15-20 | https://www.brerabooking.org |

Checked in chat on 5 Dec 2026:
- LUMAGICA Merano 2026: 19 Nov 2026 to 10 Jan 2027, 16:30 to 21:00, closed 24 Dec, adults €19.90 online. https://www.trauttmansdorff.it/en/index.php/detail/475764e2bdb64d1394f78ff08d57b3a9
- Terme Merano winter weekday prices (Mon to Fri, 16 Sep to 14 May): pools 2 h €19, 3 h €21; pools and sauna 2 h €30, 3 h €33. Christmas prices apply 5 to 8 Dec and 26 Dec to 5 Jan, not on Fri 18. https://www.termemerano.it/en/prices-and-information/prices/
- Waterfall path at Tret: about 1 h, 4.3 km, 192 m up and down, easy. https://www.meranerland.org/en/leisure-activities/mountains-and-hiking/walking-paths/to-the-tret-waterfalls/
- Cascata di Tret: 151 steps down to the foot of the falls (visitor reviews). https://wanderlog.com/place/details/663231/cascata-di-tret
- Car park: Parkplatz Wasserfall von St. Felix, Via Holz 9, Senale-San Felice, 46.4861402, 11.1313998. Google Maps gives 5 min, 400 m on foot to the falls (46.482791, 11.132185).
