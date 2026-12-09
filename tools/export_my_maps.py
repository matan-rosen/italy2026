# Export the plan for Google My Maps: python3 tools/export_my_maps.py data google-my-maps.csv
# Then in My Maps: spots layer menu > Reimport and merge > Reimport > Replace all items.
import csv, sys
data, out = sys.argv[1], sys.argv[2]
rd = lambda f: list(csv.DictReader(open(f'{data}/{f}', encoding='utf-8')))
places = {p['id']: p for p in rd('places.csv')}
bk = {b['key']: b for b in rd('bookings.csv')}
ST = {'booked': 'Booked', 'list': 'Your list', 'sugg': 'Suggested', 'opt': 'Optional'}
DL = {1: 'Wed 16 Dec', 2: 'Thu 17 Dec', 3: 'Fri 18 Dec', 4: 'Sat 19 Dec', 5: 'Sun 20 Dec', 6: 'Mon 21 Dec', 7: 'Tue 22 Dec'}
rows = []
for s in rd('stops.csv'):
    if s['status'] == 'skip' or not s['day']:  # dropped, or not on a day yet
        continue
    d = s['more']
    if s['price']:
        d = (d + ' ' if d else '') + 'Price: ' + s['price'] + ('' if s['price'].endswith('.') else '.')
    b = bk.get(s['booking'])
    if b and b['email']:
        d = (d + ' ' if d else '') + 'Confirmation email: ' + b['email']
    rows.append([s['title'], ST[s['status']], f"Day {s['day']}, {DL[int(s['day'])]}", s['time'], places[s['place']]['name'], s['note'], d, s['lat'], s['lng']])
with open(out, 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(['Name', 'Status', 'Day', 'Time', 'Place', 'Note', 'Details', 'Latitude', 'Longitude']); w.writerows(rows)
print(len(rows))
