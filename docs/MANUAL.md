# Metar2 for Flow Pro

Metar2 is a widget for Flow Pro by //42 (Parallel 42). It shows the weather of any airport in the simulator: the current report (METAR) as a picture and in plain text, the forecast (TAF), and your latest SimBrief flight plan.

**For simulator use only, not for real-world flight planning.**

## Contents

- [Installation](#installation)
- [First steps](#first-steps)
- [Commands](#commands)
- [The widget](#the-widget)
- [METAR and TAF](#metar-and-taf)
- [METAR tab](#metar-tab)
- [Reading the picture](#reading-the-picture)
- [TAF tab](#taf-tab)
- [SimBrief tab](#simbrief-tab)
- [Settings](#settings)
- [Good to know](#good-to-know)
- [Help and license](#help-and-license)

## Installation

You need Flow Pro, which is a separate product by //42.

1. Close the simulator.
2. If you have an older version, delete its folder from your Community folder. Versions before 2.0.1 were called xMetar and have the folder `p42-util-flow-ape42_3060-xmetar`.
3. Unzip the download into the Community folder.
4. Start the simulator and open the edit mode of Flow. You find Metar2 in the COMMUNITY directory. Place it onto your wheel.

## First steps

1. Open the Otto search bar of Flow.
2. Type `m2 EDDH`, or the ICAO code of another airport, and select the result.
3. The widget opens and shows the weather.

The tile in the wheel shows and hides the widget. As long as nothing is loaded, it opens the search bar instead. The middle of the wheel shows the airport and, if it is a different one, the station of the METAR.

## Commands

Type these commands into the Otto search bar. Instead of `m2`, you can also type `metar2`.

| Command | Function |
| --- | --- |
| `m2 EDDH` | Weather of an airport |
| `m2 .` | Weather at your current position |
| `m2 ?` | List of nearby airports with distance, bearing and longest runway. Select one to see its weather. |
| `m2 sb` | Load your latest SimBrief flight plan |
| `m2 id 123456` | Enter your SimBrief Pilot ID (once) |
| `m2 +` | Show the widget |
| `m2 -` | Hide the widget |
| `m2 *` | Show or hide the widget |

## The widget

- **Move:** drag the free area of the title bar or the text of the METAR.
- **Tabs:** METAR, TAF and SimBrief.
- **HUD:** switches to a transparent background that hides less of the cockpit.
- **×** closes the widget.
- **Headings with an arrow** open and close their section. The widget remembers this.

![HUD mode](images/hud.png)

The name of the airport is below the tabs. A click on this line shows the radio frequencies:

![Radio frequencies](images/frequencies.png)

## METAR and TAF

The two reports answer different questions: the METAR tells you how the weather **is**, the TAF how it **will be**.

| | METAR | TAF |
| --- | --- | --- |
| Stands for | Meteorological Aerodrome Report | Terminal Aerodrome Forecast |
| Content | Weather observed at the airport at one moment | Expected weather at the airport and how it will develop |
| Made by | Usually measured by instruments. The word `AUTO` marks a report without any human check; others are checked or completed by an observer. | Usually written by a meteorologist, based on weather models and observations |
| Issued | Every 30 or 60 minutes, and in between if the weather changes a lot (then often called SPECI) | Usually every 3 to 6 hours, for the next 9 to 30 hours |
| Use it for | Takeoff now, or landing soon | Planning a flight, above all the weather at the time of arrival |

Some METARs end with a short forecast for the next two hours, the trend, for example `NOSIG` (no significant change) or `TEMPO` (temporary changes).

Many small airports have neither of them, and there are more airports with a METAR than with a TAF.

## METAR tab

![Weather of an airport in the METAR tab](images/metar.png)

From top to bottom, you see the original METAR, the map of the runways with the wind, the clouds, and the details. The details contain the values of the report and some calculated ones, such as humidity and density altitude. If the airport is part of your flight plan, the planned runway is there, too.

The buttons on the right side of the details switch between °C and °F and between hPa and inHg, and show or hide the density altitude.

### Explanation of the METAR

Click on the arrow next to the METAR to see an explanation of its codes, including the trend and the remarks of US reports:

![Explanation of a METAR](images/explained.png)

If the airport has no METAR of its own, the widget uses the nearest station and tells you which one.

## Reading the picture

### Runway map

The map shows all runways of the airport with their real position, direction and length. North is up. The colour of a runway stands for its surface, for example dark grey for asphalt, light grey for concrete and green for grass. A heliport without runways has a circle with an "H".

The arrow shows where the wind blows to, with its speed in knots below it. "G" stands for gusts. If the METAR reports a variable direction, a sector shows its range; "VRB" means that there is no main direction. The colour of the arrow depends on the wind speed, including gusts:

| Wind speed | Colour |
| --- | --- |
| up to 10 kt | Green |
| 11 to 20 kt | Yellow |
| 21 to 30 kt | Orange |
| more than 30 kt | Red |

With a [flight plan](#simbrief-tab), the planned runway has a white frame, and its designation is in a white box.

### Clouds

The diagram shows the reported clouds up to 5000 ft above the airfield. The width of the clouds matches the reported amount:

| Code | Meaning |
| --- | --- |
| FEW | Few clouds, 1 to 2 eighths of the sky |
| SCT | Scattered clouds, 3 to 4 eighths |
| BKN | Broken clouds, 5 to 7 eighths |
| OVC | Overcast, 8 eighths |
| VV | Sky not visible, for example in fog. A dashed red line shows the vertical visibility. |
| TCU | Towering cumulus |
| CB | Cumulonimbus (thundercloud) |

A question mark means that the METAR does not contain the height of the cloud. Tops of clouds are never reported, so the height of a drawn cloud has no meaning.

### Flight category and colour state

Two labels sum up the weather. Both depend on the visibility and the ceiling, which is the lowest broken or overcast layer or the vertical visibility.

| Flight category | Ceiling | | Visibility |
| --- | --- | --- | --- |
| VFR | above 3000 ft | and | more than 5 SM (8 km) |
| MVFR | 1000 to 3000 ft | or | 3 to 5 SM (4.8 to 8 km) |
| IFR | 500 to below 1000 ft | or | 1 to below 3 SM (1.6 to 4.8 km) |
| LIFR | below 500 ft | or | below 1 SM (1.6 km) |

The second label is the military colour state. Both values must be reached:

| Colour state | Ceiling at least | Visibility at least |
| --- | --- | --- |
| BLU+ | 20000 ft | 8 km |
| BLU | 2500 ft | 8 km |
| WHT | 1500 ft | 5 km |
| GRN | 700 ft | 3.7 km |
| YLO | 300 ft | 1.6 km |
| AMB | 200 ft | 800 m |
| RED | less than for AMB | |

## TAF tab

The TAF is the forecast for the airport. The widget divides it into periods and translates each of them into plain text. All times are in UTC.

![Forecast in the TAF tab](images/taf.png)

- **Main periods** use the full width. They describe the prevailing weather.
- **Indented periods** are deviations from it. A note such as "Temporarily" or "40 % probability" says how likely or how long they are.
- **Now** marks all periods that apply at the moment.
- **Arrival** marks the periods at the planned time of arrival, if the airport is the destination of your [flight plan](#simbrief-tab).
- The label on the right is the flight category of the period.
- The original TAF is above the periods. Scroll with the mouse wheel or the scroll bar.

If the airport has no valid TAF, the widget uses the nearest one and tells you which one.

## SimBrief tab

This tab is optional. It shows your latest flight plan from [SimBrief](https://www.simbrief.com) in short form.

![Flight plan in the SimBrief tab](images/simbrief.png)

### Entering your Pilot ID

You find your Pilot ID on simbrief.com in the account settings. It consists of digits only and has to be entered once.

Type `m2 id` and your number into the Otto search bar, for example `m2 id 123456`. Or enter it in the settings of the widget in Flow, and then open the SimBrief tab.

### Using the flight plan

- Click on the ICAO code of the departure, destination or alternate to see its METAR and TAF.
- The label on the right is the current flight category. If the airport has no METAR of its own, the station used is next to it.
- **Load flight plan** gets your latest flight plan from SimBrief.

The widget loads the flight plan when you open the tab for the first time after the start of the simulator. After that, it keeps this plan until you click on **Load flight plan**. So you can already plan another flight in SimBrief without losing the current one.

### Warning about an old flight plan

A warning appears if the planned departure was more than two hours ago. The runways, the weather and the alternate of the plan may then be outdated, so you should update the flight in SimBrief. In the air, the warning only appears two hours after the planned arrival. The widget compares the plan with the real time, not with the time in the simulator.

### Privacy

To delete your Pilot ID, click on **Change Pilot ID** and then on **Delete**. The Pilot ID is stored on your computer only and sent to simbrief.com to load the flight plan. Without a Pilot ID, the widget does not connect to the internet.

## Settings

You find these settings on the configuration page of the widget in Flow:

| Setting | Meaning |
| --- | --- |
| Always in English | Only there if the simulator runs in another supported language. Otherwise, the widget uses the language of the simulator. |
| Temperature in °C | On: °C, off: °F |
| QNH in hPa | On: hPa, off: inHg |
| Show Density Altitude | Shows the density altitude in the details |
| Minimum Runway Length (ft) | Hides airports with shorter runways from the list of nearby airports, 0 to 5000 ft |
| Maximum Airport Count | Length of this list, 2 to 10 airports |
| Copy METAR | Copies each METAR to the clipboard |
| Keep Otto | The search bar stays open after a search and shows the METAR |
| SimBrief Pilot ID | See [SimBrief tab](#simbrief-tab) |
| Show widget | The widget opens by itself after a search |

## Good to know

- **Real weather:** METAR and TAF always describe the real weather. If a weather preset is active in the simulator, they do not match the weather you see. The widget then shows a notice.
- **Times** are in UTC ("Z").
- **Density altitude** is an approximation and can be negative in cold weather. This is not an error.
- **Tablet:** the same functions are available as an app for the default tablet (EFB) of MSFS 2024, named METAR. It does not need Flow Pro.

## Help and license

Questions, errors and ideas are welcome at [github.com/a-peter/Metar2](https://github.com/a-peter/Metar2/issues). Please include the ICAO code and the METAR. The translations have not been checked by native speakers in every language, so corrections are welcome, too.

Metar2 is free and open source (MIT license). METAR parsing is adapted from [metar-parser](https://github.com/fboes/metar-parser) by Frank Boës (MIT license).

This widget is not made, endorsed or supported by //42 (Parallel 42) or Navigraph. SimBrief is a registered trademark of Navigraph. Flight plans: Copyright © SimBrief / Navigraph.
