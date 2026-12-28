# StreamReady Privacy Policy

This is the same policy the app shows on its Privacy Policy screen. Its history is in this file's git log.

Last updated: 29 December 2026.

## 01. In short

StreamReady has no accounts or ads, and it doesn't track you. To test your connection, the app talks to three outside services: M-Lab runs the speed test, and ipinfo.io and GeoJS look up your connection details. All three see your public IP address. M-Lab publishes it with your test results, permanently. On TVs set to a US time zone, the app also sends me anonymous usage counts, which you can turn off. Nothing leaves your TV until you accept.

## 02. Who I am

StreamReady is a free, open-source app (Apache-2.0) made by me, Oleksandr Voronkov. I decide what the app does with your data.

Email: help@voronkov.dev

Issues: github.com/dev-oleksandrv/streamready-vega-app/issues

Each outside service named here is responsible for how it handles the data it receives.

## 03. What a speed test sends to M-Lab

When you press Start, the app asks Measurement Lab (M-Lab) for a nearby test server, then measures download, upload and latency against it. M-Lab receives:

- your public IP address
- the date and time of the test
- the app name and version
- the test measurements: speed, latency, connection statistics, and the network route between your TV and the server

The test traffic is random data, not anything from your TV. It travels unencrypted.

## 04. M-Lab publishes test data

M-Lab is an open internet research project of Superbloom (New York, USA). It publishes every test, including your IP address and the test time, as public open data, and keeps it indefinitely. Anyone can download it. M-Lab stores data on Google Cloud, possibly in several countries, including the USA.

To have past results anonymized, email privacy@measurementlab.net. M-Lab asks for proof, such as a letter from your internet provider, that the IP address was yours at the time.

Full policy: measurementlab.net/privacy

## 05. Connection lookup

After you accept, each time the app starts, and when you return to it after a VPN was switched on or off, it asks ipinfo.io where your public IP address is located. If that fails, it asks GeoJS (geojs.io) instead. The service receives your IP address and standard request details. It returns your country, city and internet provider, which the app shows on screen. This location is approximate, at city level, not your address.

IPinfo Inc. (USA) and GeoJS handle requests under their own policies: ipinfo.io/privacy-policy and geojs.io/privacy

## 06. Anonymous usage counts

They show me whether people want a monthly report. They work only on TVs set to a US time zone, and they are on unless you turn them off. The app reads the time zone on your TV and doesn't send it.

The app counts three steps, each once:

- you saw the line about the report and its price
- you opened the example
- you chose "I'm interested"

With each step it sends the app name and version, the date, the version and the week the counts started on your TV, whether the step came in the first seven days, and whether it is a test version. If a step doesn't get through, the app sends it again later, for up to 60 days, so in rare cases a step is counted twice. Saying no is not counted.

It doesn't send your name, your test results, or any number that stands for you or your TV. I keep only totals, so I can't tell which steps were yours. Totals older than 25 months are deleted when the next count arrives, and stay in the database's change history for 7 more days.

The counts go to my counting service, hosted by Cloudflare. Like any website host, Cloudflare sees your IP address during each request and can tell your approximate location from it, such as the city. My service doesn't read or save either.

Cloudflare's policy: cloudflare.com/privacypolicy

## 07. What stays on your TV

- Your consent choice, saved so you are not asked again.
- Device model, OS version and Wi‑Fi band, read to show on the Device screen. The app does not put them in its requests, but the Fire TV system may add basic device details to standard request headers. The app does not read your network name.
- Whether a VPN is connected, read from the Fire TV system to show a VPN badge and to measure latency on your TV instead. It is never sent anywhere.
- Your test history, while it is on: for each of your last 50 tests, the date and time, the results (download, upload, ping, ping under load and grade), whether a VPN was on, and the public IP address and country the app showed at the time. It is saved on your TV, so it survives a restart, and it is never sent anywhere. History is on by default. Turn it off or clear it under Home → History.
- The date of your last speed test and how many you ran that day, saved to keep to the daily limit of 20 tests, even while history is off. It is never sent anywhere.
- Your sound setting (on or off), saved so the app remembers it.
- Your answer about the monthly report, saved so you are not asked again.
- On TVs set to a US time zone: whether the usage counts are on, the day and app version they started with, which steps were counted, and any steps still waiting to be sent.
- The latest result and connection details, kept in memory and cleared when you close the app.

The usage counts are the only thing the app sends to me.

## 08. What I don't do

No accounts, ads, crash reports or cross-app tracking. No record of what any one person does: the usage counts are only totals. I don't sell or share data. No automated decisions about you: the 4K verdict is calculated on your TV from your own results.

Amazon, as the Fire TV platform, may collect data such as app usage and crash reports under its own privacy notice.

## 09. Why, and on what basis

Purpose: measure your connection, tell you whether it can stream 4K, show your connection details, keep a history of your results on your TV, limit the number of tests per day, and, on TVs set to a US time zone, learn whether people want a monthly report.

Legal basis: for tests and lookups, your consent (GDPR Art. 6(1)(a)). For the usage counts, my legitimate interest in learning what to build next (GDPR Art. 6(1)(f)); you can object at any time by turning them off. Without consent, the app can't run tests or lookups, and it sends no usage counts. Nothing else changes.

## 10. Your choices and rights

- Withdraw consent at any time: Home → Privacy Policy → Withdraw consent. The app stops sending data immediately, usage counts included. Data already sent stays with those services. Your saved test history stays on your TV until you clear it.
- Turn off or clear your test history at any time: Home → History. Turning it off stops saving new results; Clear history deletes the saved ones. Neither resets the daily test count.
- Turn off the usage counts at any time: Home → Anonymous usage counts. Steps still waiting on your TV are deleted. Steps already in the totals stay there.
- Uninstalling the app deletes everything it stored on your TV.
- Depending on where you live (GDPR, UK GDPR, CCPA and others), you may have the right to access, correct, delete or restrict your data, or to object to its use. I hold only totals that I can't tie to you, so send those requests to M-Lab, IPinfo or GeoJS directly.
- You can complain to your local data protection authority.

## 11. Children

StreamReady is not directed at children under 16, and I don't knowingly process children's data.

## 12. Changes

If what the app does with data changes, I will update this policy in the app. Every version is public in the source code.

Last updated: 29 December 2026.
