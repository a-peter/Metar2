# Metar2 for Flow Pro

This is an addon for Flow Pro by //42 (Parallel 42). It adds the commands _metar2_ and _m2_ to the _Otto Search Bar_ of Flow Pro.
With this command you can get METAR information for any airport in the sim. If the airport does not have a METAR message, the
widget takes the one nearest to the airport.

All data will be visualized inside a window of Flow Pro. There are Otto commands to show, hide and toggle the window.

The window has three tabs: _METAR_ shows the current weather, _TAF_ the forecast in plain language. If the airport does not have a
valid TAF, the widget takes the nearest one. The airport and its frequencies are shown on both tabs.

_SimBrief_ shows the latest flight plan of a [SimBrief](https://www.simbrief.com) user in short form, with buttons for the weather at
departure, destination and alternate. Enter your Pilot ID once with `m2 id 123456` or in the settings; `m2 sb` loads the latest
flight plan. The other tabs mark the planned runway on the map and the time of arrival in the TAF of the destination. The tab warns
if the planned departure was more than two hours ago.

All weather data comes from the simulator. The only internet service is SimBrief: the widget sends it the Pilot ID, and only if one
was entered. The Pilot ID is stored on this computer only and can be deleted with "Change Pilot ID".

This widget is not made, endorsed or supported by Navigraph. SimBrief is a registered trademark of Navigraph. The flight plans are
Copyright © SimBrief / Navigraph.

All functions are described in the [manual](docs/MANUAL.md). The package contains it as a PDF in the folder `Documentation`.

Planned or possible improvements are listed in [IDEAS.md](IDEAS.md).

## License

[MIT](LICENSE.md). METAR parsing is adapted from [metar-parser](https://github.com/fboes/metar-parser),
Copyright (c) 2019 Frank Boës, which is published under the same license.
