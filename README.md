# Metar2 for Flow Pro

This is an addon for Flow Pro by //42 (Parallel 42). It adds the commands _metar2_ and _m2_ to the _Otto Search Bar_ of Flow Pro.
With this command you can get METAR information for any airport in the sim. If the airport does not have a METAR message, the
widget takes the one nearest to the airport.

All data will be visualized inside a window of Flow Pro. There are Otto commands to show, hide and toggle the window.

The window has two tabs: _METAR_ shows the current weather, _TAF_ the forecast in plain language. If the airport does not have a
valid TAF, the widget takes the nearest one. The airport and its frequencies are shown on both tabs.

Planned or possible improvements are listed in [IDEAS.md](IDEAS.md).

## License

[MIT](LICENSE.md). METAR parsing is adapted from [metar-parser](https://github.com/fboes/metar-parser),
Copyright (c) 2019 Frank Boës, which is published under the same license.
