// Shown in the widget. The release build replaces it with the version of the Git tag.
const VERSION = '1.10';
// Author: Ape42
// Description: xMETAR widget for Flow Pro - displays METAR information for a given ICAO code including wind and cloud diagram.
// Usage: Type "xmetar &lt;ICAO&gt;" in Flow Pro search to get METAR information for the given ICAO code.
//        Type "xmetar -" to clear the widget display.
// Note: Copies the METAR string to clipboard when executed.
// Note: METAR parsing adapted from https://github.com/fboes/metar-parser Copyright (c) 2019 Frank Boës

// Global variables
const debug_on = false;
let xmetar_result = null;
let guid = 'df8f1874-245e-44b6-b017-0a69eeb5c231'
let xmetar_result_uid = 'xmetar_result_uid';
const prefixes = ['xmetar', 'xm'];

// Widget data
const metar_mode = { airport: 0, position: 1 };
this.airport = null;
this.metar = null;
this.metar_string = null;
this.mode = metar_mode.airport;

// Wheel data
this.icao = null;
this.metar_icao = null;
this.airport_name = null;

// Widget elements
this.host_el = null;
this.canvas = null;
this.ctx = null;
this.metar_line = null;
this.metar_el = null;
this.details_el = null;
this.frequencies_el = null;

// Persistent storage for widget settings
this.widgetStore = {
    active: false,
    isLiveWeather: true,
    tempInCelsius: true,
    qnhInHpa: true,
    showDA: true,
    minRwyLengthFt: 0,
    maxAirportCount: 10,
    copyMetarToClipboard: true,
    keepOpen: true,
    showWidgetAfterMetarFetch: true,
    metarOpen: false,
    detailsOpen: true,
    frequenciesOpen: false,
    hud: false,
    english: false,
};
this.$api.datastore.import(this.widgetStore);
this.widgetStore.active = false; // Always start hidden — METAR data is not persisted between sessions

// All texts. Keys and words are those of the EFB app xMetarEFB, except for "widget", "search", "summary" and "setting".
// English is the template: it defines all keys and stands in for missing translations.
const TEXTS = {
    en: {
        'button.densityAltitudeOn': 'DA on',
        'button.densityAltitudeOff': 'DA off',
        'status.noAirport': 'No airport found for ICAO code {ident}.',
        'status.otherStation': 'No METAR for {ident}, using {station}.',
        'status.positionStation': 'METAR for current position, using {station}.',
        'status.noNearby': 'No nearby airports with runways of at least {length} ft.',
        'title.near': 'Near {airport}',
        'heading.current': 'Current weather',
        'heading.supplementary': 'Supplementary information',
        'heading.remarks': 'Remarks',
        'heading.frequencies': 'Frequencies',
        'details.none': 'No weather or clouds reported',
        'label.observed': 'Observed',
        'label.wind': 'Wind',
        'label.visibility': 'Visibility',
        'label.clouds': 'Clouds',
        'label.temperature': 'Temp / Dew',
        'label.humidity': 'Humidity',
        'label.qnh': 'QNH',
        'label.elevation': 'Elevation',
        'label.densityAltitude': 'Density alt.',
        'value.observed': '{time} (day {day})',
        'wind.calm': 'calm',
        'wind.variable': 'variable',
        'wind.gusts': 'gusts {speed} kt',
        'diagram.noWind': 'No Wind',
        'diagram.cloudsAbove': 'Clouds above {height} ft',
        'list.and': '{list} and {last}',
        'weather.light': 'light {weather}',
        'weather.heavy': 'heavy {weather}',
        'weather.vicinity': '{weather} in the vicinity',
        'weather.recent': 'recent {weather}',
        'weather.thunderstormWith': 'thunderstorm with {weather}',
        'weather.showersOf': '{showers} of {weather}',
        'weather.DZ': 'drizzle',
        'weather.RA': 'rain',
        'weather.SN': 'snow',
        'weather.SG': 'snow grains',
        'weather.IC': 'ice crystals',
        'weather.PL': 'ice pellets',
        'weather.GR': 'hail',
        'weather.GS': 'small hail or snow pellets',
        'weather.UP': 'unknown precipitation',
        'weather.BR': 'mist',
        'weather.FG': 'fog',
        'weather.FU': 'smoke',
        'weather.VA': 'volcanic ash',
        'weather.DU': 'widespread dust',
        'weather.SA': 'sand',
        'weather.HZ': 'haze',
        'weather.PY': 'spray',
        'weather.PO': 'dust or sand whirls',
        'weather.SQ': 'squalls',
        'weather.FC': 'funnel cloud or tornado',
        'weather.SS': 'sandstorm',
        'weather.DS': 'duststorm',
        'weather.SH': 'showers',
        'weather.TS': 'thunderstorm',
        'weather.MIFG': 'shallow fog',
        'weather.PRFG': 'partial fog',
        'weather.BCFG': 'patches of fog',
        'weather.FZFG': 'freezing fog',
        'weather.FZDZ': 'freezing drizzle',
        'weather.FZRA': 'freezing rain',
        'weather.FZUP': 'unknown freezing precipitation',
        'weather.DRSN': 'low drifting snow',
        'weather.DRSA': 'low drifting sand',
        'weather.DRDU': 'low drifting dust',
        'weather.BLSN': 'blowing snow',
        'weather.BLSA': 'blowing sand',
        'weather.BLDU': 'blowing dust',
        'weather.BLPY': 'blowing spray',
        'weather.light.DZ': 'light drizzle',
        'weather.moderate.DZ': 'moderate drizzle',
        'weather.heavy.DZ': 'heavy drizzle',
        'weather.light.RA': 'light rain',
        'weather.moderate.RA': 'moderate rain',
        'weather.heavy.RA': 'heavy rain',
        'weather.light.SN': 'light snow',
        'weather.moderate.SN': 'moderate snow',
        'weather.heavy.SN': 'heavy snow',
        'weather.light.SG': 'light snow grains',
        'weather.moderate.SG': 'moderate snow grains',
        'weather.heavy.SG': 'heavy snow grains',
        'weather.light.PL': 'light ice pellets',
        'weather.moderate.PL': 'moderate ice pellets',
        'weather.heavy.PL': 'heavy ice pellets',
        'weather.light.GR': 'light hail',
        'weather.moderate.GR': 'moderate hail',
        'weather.heavy.GR': 'heavy hail',
        'weather.light.GS': 'light small hail or snow pellets',
        'weather.moderate.GS': 'moderate small hail or snow pellets',
        'weather.heavy.GS': 'heavy small hail or snow pellets',
        'weather.moderate.SS': 'moderate sandstorm',
        'weather.heavy.SS': 'heavy sandstorm',
        'weather.moderate.DS': 'moderate duststorm',
        'weather.heavy.DS': 'heavy duststorm',
        'weather.heavy.FC': 'tornado or waterspout',
        'weather.light.FZDZ': 'light freezing drizzle',
        'weather.moderate.FZDZ': 'moderate freezing drizzle',
        'weather.heavy.FZDZ': 'heavy freezing drizzle',
        'weather.light.FZRA': 'light freezing rain',
        'weather.moderate.FZRA': 'moderate freezing rain',
        'weather.heavy.FZRA': 'heavy freezing rain',
        'weather.light.SH': 'light showers',
        'weather.moderate.SH': 'moderate showers',
        'weather.heavy.SH': 'heavy showers',
        'weather.light.SHRA': 'light showers of rain',
        'weather.moderate.SHRA': 'moderate showers of rain',
        'weather.heavy.SHRA': 'heavy showers of rain',
        'weather.light.SHSN': 'light showers of snow',
        'weather.moderate.SHSN': 'moderate showers of snow',
        'weather.heavy.SHSN': 'heavy showers of snow',
        'weather.light.SHGR': 'light showers of hail',
        'weather.moderate.SHGR': 'moderate showers of hail',
        'weather.heavy.SHGR': 'heavy showers of hail',
        'weather.light.SHGS': 'light showers of small hail or snow pellets',
        'weather.moderate.SHGS': 'moderate showers of small hail or snow pellets',
        'weather.heavy.SHGS': 'heavy showers of small hail or snow pellets',
        'cloud.FEW': 'few clouds (1-2/8)',
        'cloud.SCT': 'scattered clouds (3-4/8)',
        'cloud.BKN': 'broken clouds (5-7/8)',
        'cloud.OVC': 'overcast (8/8)',
        'cloud.unknownAmount': 'clouds of unknown amount',
        'cloud.CB': 'cumulonimbus (thundercloud)',
        'cloud.TCU': 'towering cumulus',
        'cloud.at': '{clouds} at {height} ft above airfield',
        'cloud.atUnknown': '{clouds} at unknown height',
        'cloud.VV': 'sky obscured, vertical visibility {height} ft above airfield',
        'cloud.noHeight': '{clouds}, height not reported or below the airfield',
        'cloud.heightUnknown': '(height unknown)',
        'rvr.range': 'runway visual range on runway {runway}: {range}',
        'rvr.variable': '{from} to {to} {unit}, varying',
        'rvr.U': 'increasing',
        'rvr.D': 'decreasing',
        'rvr.N': 'no change',
        'fixed.CAVOK': 'visibility 10 km or more, no significant clouds or weather',
        'fixed.NSW': 'no significant weather',
        'fixed.NSC': 'no significant clouds',
        'fixed.NCD': 'no clouds detected',
        'fixed.SKC': 'sky clear',
        'fixed.CLR': 'no clouds detected by the automatic station (USA: up to 12000 ft)',
        'trend.TEMPO': 'Forecast (next 2 h), temporarily: {groups}',
        'trend.BECMG': 'Forecast (next 2 h), becoming: {groups}',
        'trend.NOSIG': 'Forecast (next 2 h): no significant changes',
        'trend.FM': 'from {time}',
        'trend.TL': 'until {time}',
        'trend.AT': 'at {time}',
        'trend.wind': 'wind {wind}',
        'trend.visibility': 'visibility {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'began {time}',
        'remark.ended': 'ended {time}',
        'remark.timeUnknown': 'at unknown time',
        'remark.to': 'to',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'moving {direction}',
        'remark.movingLittle': 'hardly moving',
        'remark.direction.N': 'north',
        'remark.direction.NE': 'northeast',
        'remark.direction.E': 'east',
        'remark.direction.SE': 'southeast',
        'remark.direction.S': 'south',
        'remark.direction.SW': 'southwest',
        'remark.direction.W': 'west',
        'remark.direction.NW': 'northwest',
        'remark.place.OHD': 'overhead',
        'remark.place.VC': 'in the vicinity',
        'remark.place.DSNT': 'distant (more than 10 mi)',
        'remark.place.ALQDS': 'in all directions',
        'remark.runway': 'runway {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'funnel cloud',
        'remark.WATERSPOUT': 'waterspout',
        'remark.DUSTDEVIL': 'dust or sand whirl',
        'remark.station1': 'automatic station, cannot tell rain from snow',
        'remark.station2': 'automatic station, can tell rain from snow',
        'remark.augmented': 'supplemented by an observer',
        'remark.peakWind': 'peak wind {wind} at {time}',
        'remark.windShift': 'wind shift at {time}',
        'remark.windShiftFront': 'wind shift at {time}, front passage',
        'remark.visibilityTWR': 'visibility from the tower {visibility}',
        'remark.visibilitySFC': 'visibility at the surface {visibility}',
        'remark.visibilityVariable': 'visibility varying between {from} and {to}',
        'remark.visibilityAt': 'visibility {place}: {visibility}',
        'remark.lightning': 'lightning',
        'remark.lightning.OCNL': 'occasional',
        'remark.lightning.FRQ': 'frequent',
        'remark.lightning.CONS': 'continuous',
        'remark.lightning.CG': 'cloud to ground',
        'remark.lightning.IC': 'in cloud',
        'remark.lightning.CC': 'cloud to cloud',
        'remark.lightning.CA': 'cloud to air',
        'remark.cloud.CB': 'cumulonimbus (thundercloud)',
        'remark.cloud.TCU': 'towering cumulus',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'standing lenticular altocumulus (mountain waves)',
        'remark.cloud.SCSL': 'standing lenticular stratocumulus (mountain waves)',
        'remark.cloud.CCSL': 'standing lenticular cirrocumulus (mountain waves)',
        'remark.cloud.VIRGA': 'virga (precipitation not reaching the ground)',
        'remark.hail': 'hailstones up to {size}',
        'remark.hailSmaller': 'hailstones smaller than {size}',
        'remark.ceilingVariable': 'ceiling varying between {from} and {to} ft above airfield',
        'remark.ceilingAt': 'ceiling {place}: {height} ft above airfield',
        'remark.obscuration': '{weather} at the surface, hides {eighths} of the sky',
        'remark.obscurationAloft': '{weather} at {height} ft above airfield, hides {eighths} of the sky',
        'remark.skyVariable': 'cloud cover varying: {from} to {to}',
        'remark.skyVariableAt': 'cloud cover at {height} ft above airfield varying: {from} to {to}',
        'remark.pressureRising': 'pressure rising rapidly',
        'remark.pressureFalling': 'pressure falling rapidly',
        'remark.seaLevelPressure': 'sea level pressure {pressure} hPa',
        'remark.seaLevelPressureMissing': 'sea level pressure not available',
        'remark.mishap': 'aircraft mishap',
        'remark.noSpeci': 'no special reports between the regular ones',
        'remark.snowIncreasing': 'snow increasing rapidly: {increase} in the last hour, {depth} on the ground',
        'remark.temperature': 'temperature {temperature}, dew point missing',
        'remark.temperatureDew': 'temperature {temperature}, dew point {dew}',
        'remark.sensor.RVRNO': 'runway visual range not available',
        'remark.sensor.PWINO': 'weather sensor not working',
        'remark.sensor.PNO': 'rain gauge not working',
        'remark.sensor.FZRANO': 'freezing rain sensor not working',
        'remark.sensor.TSNO': 'lightning detection not working',
        'remark.sensor.VISNO': 'second visibility sensor not working',
        'remark.sensor.CHINO': 'second ceiling sensor not working',
        'remark.maintenance': 'station needs maintenance',
        'remark.pressureChange': 'pressure change in the last 3 h: {change} hPa',
        'remark.cloudTypes': 'cloud types (WMO codes): low {low}, middle {middle}, high {high}',
        'remark.amountUnknown': 'amount unknown',
        'remark.trace': 'trace, not measurable',
        'remark.precipitationHour': 'precipitation in the last hour: {amount}',
        'remark.precipitation': 'precipitation in the last {hours} h: {amount}',
        'remark.ice': 'ice accretion in the last {hours} h: {amount}',
        'remark.snowDepth': 'snow depth {depth}',
        'remark.snowWater': 'water content of the snow on the ground: {amount}',
        'remark.sunshine': 'sunshine: {minutes} min',
        'remark.temperatureDay': 'last 24 h: highest {max}, lowest {min}',
        'remark.temperatureMax': 'highest temperature in the last 6 h: {temperature}',
        'remark.temperatureMin': 'lowest temperature in the last 6 h: {temperature}',
        'widget.noMetar': 'No METAR loaded',
        'widget.preset': 'Weather preset is active, the METAR shows real weather.',
        'widget.inAir': 'In Air',
        'search.icao': 'Enter ICAO code to get METAR information',
        'search.position': 'Get METAR close to current aircraft position',
        'search.nearby': 'List nearby airports with distance and bearing',
        'search.showHide': 'Shows, hides or toggles the xMETAR widget',
        'search.airport': 'Distance: {distance} mi, Bearing: {bearing}, RWY {runway}: {length} ft',
        'summary.station': 'Station: {station}',
        'summary.time': 'Time: Day {day}, {time}Z ({local} local)',
        'summary.wind': 'Wind: {wind}',
        'summary.calm': 'Calm',
        'summary.variable': 'Variable at {speed}kt',
        'summary.direction': '{degrees}° at {speed}kt',
        'summary.gusts': 'gusting {speed}kt',
        'summary.visibility': 'Visibility: {visibility}',
        'summary.height': 'Height',
        'summary.percentage': 'Percentage',
        'summary.unknown': 'unknown',
        'summary.FEW': 'Few',
        'summary.SCT': 'Scattered',
        'summary.BKN': 'Broken',
        'summary.OVC': 'Overcast',
        'summary.VV': 'Vert. Visibility',
        'summary.unknownAmount': 'Unknown amount',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Dew: {dew} / RH: {humidity}%',
        'summary.elevation': 'Elev: {elevation} ft',
        'summary.type': 'Type',
        'summary.frequency': 'Frequency',
        'setting.english.label': 'Always in English',
        'setting.english.description': 'If enabled, the widget is in English, whatever the language of the simulator is.',
        'setting.tempInCelsius.label': 'Temperature in °C',
        'setting.tempInCelsius.description': 'Choose temperature units: C or F',
        'setting.qnhInHpa.label': 'QNH in hPa',
        'setting.qnhInHpa.description': 'Choose QNH units: hPa or inHg',
        'setting.showDA.label': 'Show Density Altitude',
        'setting.showDA.description': 'Show density altitude on the widget',
        'setting.minRwyLengthFt.label': 'Minimum Runway Length (ft)',
        'setting.minRwyLengthFt.description': 'Minimum length of runways to consider when listing nearby airports (in feet). Set to 0 to disable filtering. Accepts 0 to 5000 ft.',
        'setting.maxAirportCount.label': 'Maximum Airport Count',
        'setting.maxAirportCount.description': 'Maximum number of nearby airports to list when searching for nearby airports. Accepts 2 to 10.',
        'setting.copyMetarToClipboard.label': 'Copy METAR',
        'setting.copyMetarToClipboard.description': 'If enabled, the METAR string will be copied to clipboard when the widget is executed.',
        'setting.keepOpen.label': 'Keep Otto',
        'setting.keepOpen.description': 'If enabled, the search bar remain open after executing a search, displaying the METAR information.',
        'setting.showWidgetAfterMetarFetch.label': 'Show widget',
        'setting.showWidgetAfterMetarFetch.description': 'If enabled, the widget will be shown automatically after fetching METAR data.',
    },
    de: {
        'button.densityAltitudeOn': 'DA ein',
        'button.densityAltitudeOff': 'DA aus',
        'status.noAirport': 'Kein Flughafen mit dem ICAO-Code {ident} gefunden.',
        'status.otherStation': 'Kein METAR für {ident}, verwende {station}.',
        'status.positionStation': 'METAR für die aktuelle Position, verwende {station}.',
        'status.noNearby': 'Keine Flughäfen in der Umgebung mit Pisten ab {length} ft.',
        'title.near': 'Nahe {airport}',
        'heading.current': 'Aktuelles Wetter',
        'heading.supplementary': 'Zusätzliche Informationen',
        'heading.remarks': 'Anmerkungen',
        'heading.frequencies': 'Frequenzen',
        'details.none': 'Kein Wetter und keine Wolken gemeldet',
        'label.observed': 'Beobachtet',
        'label.wind': 'Wind',
        'label.visibility': 'Sicht',
        'label.clouds': 'Wolken',
        'label.temperature': 'Temp / Tau',
        'label.humidity': 'Feuchte',
        'label.qnh': 'QNH',
        'label.elevation': 'Platzhöhe',
        'label.densityAltitude': 'Dichtehöhe',
        'value.observed': '{time} (am {day}.)',
        'wind.calm': 'windstill',
        'wind.variable': 'variabel',
        'wind.gusts': 'Böen {speed} kt',
        'diagram.noWind': 'Windstill',
        'diagram.cloudsAbove': 'Wolken über {height} ft',
        'list.and': '{list} und {last}',
        'weather.light': '{weather} (leicht)',
        'weather.heavy': '{weather} (stark)',
        'weather.vicinity': '{weather} in der Umgebung',
        'weather.recent': 'kürzlich: {weather}',
        'weather.thunderstormWith': 'Gewitter, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'Sprühregen',
        'weather.RA': 'Regen',
        'weather.SN': 'Schnee',
        'weather.SG': 'Schneegriesel',
        'weather.IC': 'Eisnadeln',
        'weather.PL': 'Eiskörner',
        'weather.GR': 'Hagel',
        'weather.GS': 'Frost- oder Reifgraupel',
        'weather.UP': 'unbekannter Niederschlag',
        'weather.BR': 'feuchter Dunst',
        'weather.FG': 'Nebel',
        'weather.FU': 'Rauch',
        'weather.VA': 'Vulkanasche',
        'weather.DU': 'verbreitet Staub',
        'weather.SA': 'Sand',
        'weather.HZ': 'trockener Dunst',
        'weather.PY': 'Gischt',
        'weather.PO': 'Staub- oder Sandwirbel',
        'weather.SQ': 'markante Böen',
        'weather.FC': 'Trichterwolke oder Tornado',
        'weather.SS': 'Sandsturm',
        'weather.DS': 'Staubsturm',
        'weather.SH': 'Schauer',
        'weather.TS': 'Gewitter',
        'weather.MIFG': 'flacher Nebel',
        'weather.PRFG': 'Nebel auf Teilen des Platzes',
        'weather.BCFG': 'Nebelschwaden',
        'weather.FZFG': 'gefrierender Nebel',
        'weather.FZDZ': 'gefrierender Sprühregen',
        'weather.FZRA': 'gefrierender Regen',
        'weather.FZUP': 'unbekannter gefrierender Niederschlag',
        'weather.DRSN': 'Schneefegen',
        'weather.DRSA': 'Sandfegen',
        'weather.DRDU': 'Staubfegen',
        'weather.BLSN': 'Schneetreiben',
        'weather.BLSA': 'Sandtreiben',
        'weather.BLDU': 'Staubtreiben',
        'weather.BLPY': 'verwehte Gischt',
        'weather.light.DZ': 'leichter Sprühregen',
        'weather.moderate.DZ': 'mäßiger Sprühregen',
        'weather.heavy.DZ': 'starker Sprühregen',
        'weather.light.RA': 'leichter Regen',
        'weather.moderate.RA': 'mäßiger Regen',
        'weather.heavy.RA': 'starker Regen',
        'weather.light.SN': 'leichter Schneefall',
        'weather.moderate.SN': 'mäßiger Schneefall',
        'weather.heavy.SN': 'starker Schneefall',
        'weather.light.SG': 'leichter Schneegriesel',
        'weather.moderate.SG': 'mäßiger Schneegriesel',
        'weather.heavy.SG': 'starker Schneegriesel',
        'weather.light.PL': 'Eiskörner (leicht)',
        'weather.moderate.PL': 'Eiskörner (mäßig)',
        'weather.heavy.PL': 'Eiskörner (stark)',
        'weather.light.GR': 'leichter Hagel',
        'weather.moderate.GR': 'mäßiger Hagel',
        'weather.heavy.GR': 'starker Hagel',
        'weather.light.GS': 'leichter Frost- oder Reifgraupel',
        'weather.moderate.GS': 'mäßiger Frost- oder Reifgraupel',
        'weather.heavy.GS': 'starker Frost- oder Reifgraupel',
        'weather.moderate.SS': 'mäßiger Sandsturm',
        'weather.heavy.SS': 'starker Sandsturm',
        'weather.moderate.DS': 'mäßiger Staubsturm',
        'weather.heavy.DS': 'starker Staubsturm',
        'weather.heavy.FC': 'Tornado oder Wasserhose',
        'weather.light.FZDZ': 'leichter gefrierender Sprühregen',
        'weather.moderate.FZDZ': 'mäßiger gefrierender Sprühregen',
        'weather.heavy.FZDZ': 'starker gefrierender Sprühregen',
        'weather.light.FZRA': 'leichter gefrierender Regen',
        'weather.moderate.FZRA': 'mäßiger gefrierender Regen',
        'weather.heavy.FZRA': 'starker gefrierender Regen',
        'weather.light.SH': 'leichte Schauer',
        'weather.moderate.SH': 'mäßige Schauer',
        'weather.heavy.SH': 'starke Schauer',
        'weather.light.SHRA': 'leichte Regenschauer',
        'weather.moderate.SHRA': 'mäßige Regenschauer',
        'weather.heavy.SHRA': 'starke Regenschauer',
        'weather.light.SHSN': 'leichte Schneeschauer',
        'weather.moderate.SHSN': 'mäßige Schneeschauer',
        'weather.heavy.SHSN': 'starke Schneeschauer',
        'weather.light.SHGR': 'leichte Hagelschauer',
        'weather.moderate.SHGR': 'mäßige Hagelschauer',
        'weather.heavy.SHGR': 'starke Hagelschauer',
        'weather.light.SHGS': 'leichte Graupelschauer',
        'weather.moderate.SHGS': 'mäßige Graupelschauer',
        'weather.heavy.SHGS': 'starke Graupelschauer',
        'cloud.FEW': 'geringe Bewölkung (1-2/8)',
        'cloud.SCT': 'aufgelockerte Bewölkung (3-4/8)',
        'cloud.BKN': 'durchbrochene Bewölkung (5-7/8)',
        'cloud.OVC': 'geschlossene Wolkendecke (8/8)',
        'cloud.unknownAmount': 'Wolken unbekannter Menge',
        'cloud.CB': 'Cumulonimbus (Gewitterwolke)',
        'cloud.TCU': 'hoch aufgetürmter Cumulus',
        'cloud.at': '{clouds} in {height} ft über dem Platz',
        'cloud.atUnknown': '{clouds} in unbekannter Höhe',
        'cloud.VV': 'Himmel nicht erkennbar, Vertikalsicht {height} ft über dem Platz',
        'cloud.noHeight': '{clouds}, Höhe nicht gemeldet oder unterhalb des Platzes',
        'cloud.heightUnknown': '(Höhe unbekannt)',
        'rvr.range': 'Pistensichtweite Piste {runway}: {range}',
        'rvr.variable': '{from} bis {to} {unit}, schwankend',
        'rvr.U': 'zunehmend',
        'rvr.D': 'abnehmend',
        'rvr.N': 'unverändert',
        'fixed.CAVOK': 'Sicht 10 km oder mehr, keine signifikanten Wolken, kein signifikantes Wetter',
        'fixed.NSW': 'kein signifikantes Wetter',
        'fixed.NSC': 'keine signifikanten Wolken',
        'fixed.NCD': 'keine Wolken erkannt',
        'fixed.SKC': 'wolkenlos',
        'fixed.CLR': 'keine Wolken von der automatischen Station erkannt (USA: bis 12000 ft)',
        'trend.TEMPO': 'Vorhersage (nächste 2 h), zeitweise: {groups}',
        'trend.BECMG': 'Vorhersage (nächste 2 h), Übergang zu: {groups}',
        'trend.NOSIG': 'Vorhersage (nächste 2 h): keine signifikanten Änderungen',
        'trend.FM': 'ab {time}',
        'trend.TL': 'bis {time}',
        'trend.AT': 'um {time}',
        'trend.wind': 'Wind {wind}',
        'trend.visibility': 'Sicht {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'Beginn {time}',
        'remark.ended': 'Ende {time}',
        'remark.timeUnknown': 'unbekannt',
        'remark.to': 'bis',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'zieht nach {direction}',
        'remark.movingLittle': 'zieht kaum',
        'remark.direction.N': 'Norden',
        'remark.direction.NE': 'Nordosten',
        'remark.direction.E': 'Osten',
        'remark.direction.SE': 'Südosten',
        'remark.direction.S': 'Süden',
        'remark.direction.SW': 'Südwesten',
        'remark.direction.W': 'Westen',
        'remark.direction.NW': 'Nordwesten',
        'remark.place.OHD': 'über dem Platz',
        'remark.place.VC': 'in der Umgebung',
        'remark.place.DSNT': 'entfernt (über 10 mi)',
        'remark.place.ALQDS': 'in allen Richtungen',
        'remark.runway': 'Piste {runway}',
        'remark.TORNADO': 'Tornado',
        'remark.FUNNELCLOUD': 'Trichterwolke',
        'remark.WATERSPOUT': 'Wasserhose',
        'remark.DUSTDEVIL': 'Staub- oder Sandwirbel',
        'remark.station1': 'automatische Station, kann Regen und Schnee nicht unterscheiden',
        'remark.station2': 'automatische Station, kann Regen und Schnee unterscheiden',
        'remark.augmented': 'durch Beobachter ergänzt',
        'remark.peakWind': 'Spitzenwind {wind} um {time}',
        'remark.windShift': 'Windsprung um {time}',
        'remark.windShiftFront': 'Windsprung um {time}, Frontdurchgang',
        'remark.visibilityTWR': 'Sicht vom Tower {visibility}',
        'remark.visibilitySFC': 'Bodensicht {visibility}',
        'remark.visibilityVariable': 'Sicht schwankt zwischen {from} und {to}',
        'remark.visibilityAt': 'Sicht {place}: {visibility}',
        'remark.lightning': 'Blitze',
        'remark.lightning.OCNL': 'gelegentlich',
        'remark.lightning.FRQ': 'häufig',
        'remark.lightning.CONS': 'ständig',
        'remark.lightning.CG': 'Wolke-Boden',
        'remark.lightning.IC': 'in der Wolke',
        'remark.lightning.CC': 'Wolke-Wolke',
        'remark.lightning.CA': 'Wolke-Luft',
        'remark.cloud.CB': 'Cumulonimbus (Gewitterwolke)',
        'remark.cloud.TCU': 'hoch aufgetürmter Cumulus',
        'remark.cloud.CBMAM': 'Cumulonimbus mammatus',
        'remark.cloud.ACSL': 'stehende Altocumulus-Linsenwolken (Leewellen)',
        'remark.cloud.SCSL': 'stehende Stratocumulus-Linsenwolken (Leewellen)',
        'remark.cloud.CCSL': 'stehende Cirrocumulus-Linsenwolken (Leewellen)',
        'remark.cloud.VIRGA': 'Virga (Niederschlag, der den Boden nicht erreicht)',
        'remark.hail': 'Hagelkörner bis {size}',
        'remark.hailSmaller': 'Hagelkörner kleiner als {size}',
        'remark.ceilingVariable': 'Hauptwolkenuntergrenze schwankt zwischen {from} und {to} ft über dem Platz',
        'remark.ceilingAt': 'Hauptwolkenuntergrenze {place}: {height} ft über dem Platz',
        'remark.obscuration': '{weather} am Boden, verdeckt {eighths} des Himmels',
        'remark.obscurationAloft': '{weather} in {height} ft über dem Platz, verdeckt {eighths} des Himmels',
        'remark.skyVariable': 'Bedeckung schwankt: {from} bis {to}',
        'remark.skyVariableAt': 'Bedeckung in {height} ft über dem Platz schwankt: {from} bis {to}',
        'remark.pressureRising': 'Luftdruck steigt schnell',
        'remark.pressureFalling': 'Luftdruck fällt schnell',
        'remark.seaLevelPressure': 'Luftdruck auf Meereshöhe {pressure} hPa',
        'remark.seaLevelPressureMissing': 'Luftdruck auf Meereshöhe nicht verfügbar',
        'remark.mishap': 'Flugunfall',
        'remark.noSpeci': 'keine Sondermeldungen zwischen den regulären Meldungen',
        'remark.snowIncreasing': 'Schneehöhe nimmt schnell zu: {increase} in der letzten Stunde, {depth} am Boden',
        'remark.temperature': 'Temperatur {temperature}, Taupunkt fehlt',
        'remark.temperatureDew': 'Temperatur {temperature}, Taupunkt {dew}',
        'remark.sensor.RVRNO': 'Pistensichtweite nicht verfügbar',
        'remark.sensor.PWINO': 'Wettersensor außer Betrieb',
        'remark.sensor.PNO': 'Regenmesser außer Betrieb',
        'remark.sensor.FZRANO': 'Sensor für gefrierenden Regen außer Betrieb',
        'remark.sensor.TSNO': 'Blitzerkennung außer Betrieb',
        'remark.sensor.VISNO': 'zweiter Sichtsensor außer Betrieb',
        'remark.sensor.CHINO': 'zweiter Wolkenhöhensensor außer Betrieb',
        'remark.maintenance': 'Station muss gewartet werden',
        'remark.pressureChange': 'Luftdruckänderung in den letzten 3 h: {change} hPa',
        'remark.cloudTypes': 'Wolkenarten (WMO-Codes): tief {low}, mittelhoch {middle}, hoch {high}',
        'remark.amountUnknown': 'Menge unbekannt',
        'remark.trace': 'Spuren, nicht messbar',
        'remark.precipitationHour': 'Niederschlag in der letzten Stunde: {amount}',
        'remark.precipitation': 'Niederschlag in den letzten {hours} h: {amount}',
        'remark.ice': 'Eisansatz in den letzten {hours} h: {amount}',
        'remark.snowDepth': 'Schneehöhe {depth}',
        'remark.snowWater': 'Wassergehalt der Schneedecke: {amount}',
        'remark.sunshine': 'Sonnenschein: {minutes} min',
        'remark.temperatureDay': 'Letzte 24 h: höchstens {max}, mindestens {min}',
        'remark.temperatureMax': 'Höchste Temperatur der letzten 6 h: {temperature}',
        'remark.temperatureMin': 'Tiefste Temperatur der letzten 6 h: {temperature}',
        'widget.noMetar': 'Kein METAR geladen',
        'widget.preset': 'Wetter-Preset aktiv, METAR zeigt echtes Wetter.',
        'widget.inAir': 'In der Luft',
        'search.icao': 'ICAO-Code eingeben, um das METAR abzurufen',
        'search.position': 'METAR nahe der aktuellen Flugzeugposition abrufen',
        'search.nearby': 'Flughäfen in der Umgebung mit Entfernung und Richtung auflisten',
        'search.showHide': 'Blendet das xMETAR-Widget ein, aus oder schaltet es um',
        'search.airport': 'Entfernung: {distance} mi, Richtung: {bearing}, Piste {runway}: {length} ft',
        'summary.station': 'Station: {station}',
        'summary.time': 'Zeit: Tag {day}, {time}Z ({local} lokal)',
        'summary.wind': 'Wind: {wind}',
        'summary.calm': 'Windstill',
        'summary.variable': 'Variabel mit {speed}kt',
        'summary.direction': '{degrees}° mit {speed}kt',
        'summary.gusts': 'Böen {speed}kt',
        'summary.visibility': 'Sicht: {visibility}',
        'summary.height': 'Höhe',
        'summary.percentage': 'Bedeckung',
        'summary.unknown': 'unbekannt',
        'summary.FEW': 'Gering',
        'summary.SCT': 'Aufgelockert',
        'summary.BKN': 'Durchbrochen',
        'summary.OVC': 'Geschlossen',
        'summary.VV': 'Vertikalsicht',
        'summary.unknownAmount': 'Menge unbekannt',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Taupunkt: {dew} / Feuchte: {humidity}%',
        'summary.elevation': 'Platzhöhe: {elevation} ft',
        'summary.type': 'Typ',
        'summary.frequency': 'Frequenz',
        'setting.english.label': 'Immer auf Englisch',
        'setting.english.description': 'Wenn aktiv, ist das Widget auf Englisch, unabhängig von der Sprache des Simulators.',
        'setting.tempInCelsius.label': 'Temperatur in °C',
        'setting.tempInCelsius.description': 'Einheit der Temperatur: °C oder °F',
        'setting.qnhInHpa.label': 'QNH in hPa',
        'setting.qnhInHpa.description': 'Einheit des QNH: hPa oder inHg',
        'setting.showDA.label': 'Dichtehöhe anzeigen',
        'setting.showDA.description': 'Zeigt die Dichtehöhe im Widget an',
        'setting.minRwyLengthFt.label': 'Minimale Pistenlänge (ft)',
        'setting.minRwyLengthFt.description': 'Mindestlänge der Pisten für die Liste der Flughäfen in der Umgebung (in Fuß). 0 schaltet den Filter aus. Erlaubt sind 0 bis 5000 ft.',
        'setting.maxAirportCount.label': 'Maximale Anzahl Flughäfen',
        'setting.maxAirportCount.description': 'Höchstzahl der Flughäfen in der Liste der Umgebung. Erlaubt sind 2 bis 10.',
        'setting.copyMetarToClipboard.label': 'METAR kopieren',
        'setting.copyMetarToClipboard.description': 'Wenn aktiv, wird das METAR beim Abrufen in die Zwischenablage kopiert.',
        'setting.keepOpen.label': 'Otto offen lassen',
        'setting.keepOpen.description': 'Wenn aktiv, bleibt die Suchleiste nach dem Abrufen offen und zeigt die METAR-Informationen.',
        'setting.showWidgetAfterMetarFetch.label': 'Widget anzeigen',
        'setting.showWidgetAfterMetarFetch.description': 'Wenn aktiv, wird das Widget nach dem Abrufen eines METAR automatisch eingeblendet.',
    },
};

// The simulator's language if there is a translation, else English. Flow keeps the language tag, e.g. "de-DE", in its page.
function simLanguage() {
    const tag = document.documentElement.lang || '';
    return [tag, tag.split('-')[0]].find((language) => TEXTS[language]) || 'en';
}

const currentLanguage = () => this.widgetStore.english ? 'en' : simLanguage();

const hasText = (key) => TEXTS.en[key] !== undefined;

// The text in the current language, with placeholders such as {ident} replaced
function t(key, values = {}) {
    const text = TEXTS[currentLanguage()][key] || TEXTS.en[key];
    return text.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all));
}

// Settings definition. Flow copies the values, so it is repeated when a button of the widget changes one.
const defineSettings = () => settings_define(Object.assign(simLanguage() === 'en' ? {} : {
    // Without a translation for the simulator's language there is nothing to choose
    english: {
        label: t('setting.english.label'),
        type: 'checkbox',
        description: t('setting.english.description'),
        value: this.widgetStore.english,
        changed: (value) => {
            this.widgetStore.english = value; // the loop below changes the texts
            this.$api.datastore.export(this.widgetStore);
        }
    }
}, {
    tempInCelsius: {
        label: t('setting.tempInCelsius.label'),
        type: 'checkbox',
        description: t('setting.tempInCelsius.description'),
        value: this.widgetStore.tempInCelsius,
        changed: (value) => {
            applySetting.call(this, 'tempInCelsius', value);
        }
    },
    qnhInHpa: {
        label: t('setting.qnhInHpa.label'),
        type: 'checkbox',
        description: t('setting.qnhInHpa.description'),
        value: this.widgetStore.qnhInHpa,
        changed: (value) => {
            applySetting.call(this, 'qnhInHpa', value);
        }
    },
    showDA: {
        label: t('setting.showDA.label'),
        type: 'checkbox',
        description: t('setting.showDA.description'),
        value: this.widgetStore.showDA,
        changed: (value) => {
            applySetting.call(this, 'showDA', value);
        }
    },
    minRwyLengthFt: {
        label: t('setting.minRwyLengthFt.label'),
        type: 'text',
        description: t('setting.minRwyLengthFt.description'),
        value: this.widgetStore.minRwyLengthFt,
        changed: (value) => {
            // Clamp value between 0 and 5000
            this.widgetStore.minRwyLengthFt = isNaN(parseInt(value)) ? 0 : Math.max(0, Math.min(parseInt(value, 10), 5000));
            this.$api.datastore.export(this.widgetStore);
            debug_on && console.log('Setting minRwyLengthFt to ' + this.widgetStore.minRwyLengthFt);
        }
    },
    maxAirportCount: {
        label: t('setting.maxAirportCount.label'),
        type: 'text',
        description: t('setting.maxAirportCount.description'),
        value: this.widgetStore.maxAirportCount,
        changed: (value) => {
            // Clamp value between 2 and 10
            this.widgetStore.maxAirportCount = isNaN(parseInt(value)) ? 10 : Math.max(2, Math.min(parseInt(value, 10), 10));
            this.$api.datastore.export(this.widgetStore);
            debug_on && console.log('Setting maxAirportCount to ' + this.widgetStore.maxAirportCount);
        }
    },
    copyMetarToClipboard: {
        label: t('setting.copyMetarToClipboard.label'),
        type: 'checkbox',
        description: t('setting.copyMetarToClipboard.description'),
        value: this.widgetStore.copyMetarToClipboard,
        changed: (value) => {
            this.widgetStore.copyMetarToClipboard = value;
            this.$api.datastore.export(this.widgetStore);
        }
    },
    keepOpen: {
        label: t('setting.keepOpen.label'),
        type: 'checkbox',
        description: t('setting.keepOpen.description'),
        value: this.widgetStore.keepOpen,
        changed: (value) => {
            this.widgetStore.keepOpen = value;
            this.$api.datastore.export(this.widgetStore);
        }
    },
    showWidgetAfterMetarFetch: {
        label: t('setting.showWidgetAfterMetarFetch.label'),
        type: 'checkbox',
        description: t('setting.showWidgetAfterMetarFetch.description'),
        value: this.widgetStore.showWidgetAfterMetarFetch,
        changed: (value) => {
            this.widgetStore.showWidgetAfterMetarFetch = value;
            this.$api.datastore.export(this.widgetStore);
        }
    }
}));
defineSettings();

let shownLanguage = currentLanguage() + simLanguage();

// Shows all texts in the current language
function applyLanguage() {
    if (!this.host_el) return;
    this.host_el.querySelector('.xmetar-preset-warning').textContent = t('widget.preset');
    this.host_el.querySelector('#Ape42_xmetar_frequencies .xmetar-title').textContent = t('heading.frequencies');
    if (!this.metar) this.metar_line.textContent = t('widget.noMetar');
    if (this.ctx) doRender.call(this);
}

// Saves a setting of the details table and shows the result
function applySetting(setting, value) {
    this.widgetStore[setting] = value;
    this.$api.datastore.export(this.widgetStore);
    if (this.metar && this.details_el) renderDetails.call(this);
}

// Follow the language of the simulator and the setting for it.
// Check for live Weather and add/remove class for metar bar in widget.
loop_1hz(() => {
    const language = currentLanguage() + simLanguage();
    if (language !== shownLanguage) {
        shownLanguage = language;
        defineSettings();
        applyLanguage.call(this);
    }

    const weather = this.$api.weather.get_weather();
    const live = weather.sPresetName == 'TT:MENU.WEATHERTYPE_0DYNAMIC';
    if (live != this.widgetStore.isLiveWeather) {
        showLiveWeather.call(this, live);
        this.widgetStore.isLiveWeather = live;
    }
});

// Marks the METAR line if a weather preset is active
function showLiveWeather(live) {
    if (!this.metar_el) return;
    const header = this.metar_el.querySelector('.xmetar-header');
    if (live) {
        header.classList.remove('no_live_weather');
    } else {
        header.classList.add('no_live_weather');
    }
}

// Helper conversion functions

function mps2kt(mps) { return mps * 0.868976; }
function miles2meters(miles) { return miles * 1609.344; }
function meters2miles(meter) { return meter / 1609.344; }
function meters2feet(meter) { return meter * 3.28084; }
function celsius2fahrenheit(celsius) { return celsius * 1.8 + 32; }
function inhg2hpa(inhg) { return inhg * 33.863889532611; }
function hpa2inhg(hpa) { return hpa * 0.02952998057228; }

const knotsPerUnit = { KT: 1, MPS: 1.943844, KMH: 0.539957 };
function toKnots(value, unit) { return Math.round(Number(value) * knotsPerUnit[unit]); }

// METAR parsing function. Every group is recognised by its form, so missing groups don't matter.
// See FAA-H-8083-28A, chapter 24.4, for the US format.
function parse_metar(metar) {
    // Example METAR: KJFK 121651Z 18015G25KT 10SM FEW020 SCT250 30/22 A2992 RMK AO2 SLP134 T03000217
    const metar_data = { clouds: [], conditions: [] };
    const groups = metar.trim()
        .replace(/^(METAR|SPECI)\s+/, '')
        .replace(/^COR\s+/, '')
        // "1 3/4SM" -> "7/4SM"
        .replace(/(\s)(\d+)\s(\d)\/(\d+)SM/, (all, space, whole, num, den) => space + (Number(whole) * Number(den) + Number(num)) + '/' + den + 'SM')
        .split(/\s+/);
    metar_data.icao = groups.shift();

    for (const group of groups) {
        // Everything after these is a trend forecast or a remark, not the observation
        if (/^(TEMPO|BECMG|NOSIG|RMK)$/.test(group)) break;

        let match;
        if (!metar_data.time && (match = group.match(/^(\d\d)(\d\d)(\d\d)Z$/))) {
            // The report has no month, it is the current one or, after its end, the one before
            const now = new Date();
            const inMonth = (month) => new Date(Date.UTC(now.getUTCFullYear(), month, Number(match[1]), Number(match[2]), Number(match[3])));
            metar_data.time = inMonth(now.getUTCMonth());
            if (metar_data.time - now > 24 * 3600 * 1000) metar_data.time = inMonth(now.getUTCMonth() - 1);
        } else if (!metar_data.wind && (match = group.match(/^(\d{3}|VRB)P?(\d+)(?:GP?(\d+))?(KT|MPS|KMH)$/))) {
            metar_data.wind = {
                degrees: match[1] === 'VRB' ? 'VRB' : Number(match[1]),
                speed: toKnots(match[2], match[4]),
                gusts: match[3] ? toKnots(match[3], match[4]) : null,
            };
        } else if (metar_data.wind && (match = group.match(/^(\d{3})V(\d{3})$/))) {
            metar_data.wind.from = Number(match[1]);
            metar_data.wind.to = Number(match[2]);
        } else if (group === 'CAVOK') {
            metar_data.visibility = { source: 'CAVOK', m: 9999, sm: 10 };
        } else if (!metar_data.visibility && (match = group.match(/^([MP])?(\d+)(?:\/(\d+))?SM$/))) {
            // "M1/4SM" is less than 1/4 SM, "P6SM" more than 6 SM
            const num = Number(match[2]);
            const den = Number(match[3] || 1);
            const sm = num / den;
            metar_data.visibility = { source: 'SM', m: Math.ceil(miles2meters(sm)), sm: sm, limit: match[1] || null };
            if (num % den) metar_data.visibility.sm_original = (num > den ? Math.floor(sm) + ' ' : '') + (num % den) + '/' + den;
        } else if (!metar_data.visibility && (match = group.match(/^(\d{4})(NDV)?$/))) {
            const m = Number(match[1]);
            metar_data.visibility = { source: 'm', m: m, sm: m === 9999 ? 10 : meters2miles(m) };
        } else if ((match = group.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?/) || group.match(/^(FEW|SCT|BKN|OVC|\/{3})(\d{3}|\/{3})(CB|TCU)$/))) {
            // Amount or height may be missing ("BKN///CB", "//////CB"), which only matters for these cloud types
            const layer = { code: match[1], height: match[2] === '///' ? null : Number(match[2]) * 100 };
            if (match[3]) layer.type = match[3];
            metar_data.clouds.push(layer);
        } else if (!metar_data.temp && (match = group.match(/^(M?\d+)\/(M?\d+)?$/))) {
            // The dew point may be missing ("02/")
            const degrees = (value) => {
                const c = Number(value.replace('M', '-'));
                return { c: c, f: celsius2fahrenheit(c) };
            };
            metar_data.temp = { temp: degrees(match[1]), dew: match[2] ? degrees(match[2]) : null };
        } else if (!metar_data.press && (match = group.match(/^(Q|A)(\d{4})/))) {
            const value = Number(match[2]);
            metar_data.press = match[1] === 'Q'
                ? { hpa: value, inhg: Math.round(hpa2inhg(value) * 100) / 100 }
                : { hpa: Math.round(inhg2hpa(value / 100)), inhg: value / 100 };
        } else if (group !== 'AUTO' && /^(\+|-|VC)?(?!RE)([A-Z]{2}){1,4}$/.test(group)) {
            metar_data.conditions.push(group);
            if (/^[+-]?TS/.test(group)) metar_data.thunderstorm = true;
        }
    }

    return metar_data;
}

// Shows or hides the widget. This must not wait for style(), which Flow does not always call.
function setActive(active) {
    this.widgetStore.active = active;
    if (!this.host_el) return;
    if (active) {
        this.host_el.classList.add('visible');
    } else {
        this.host_el.classList.remove('visible');
    }
}

// Widget toggle function
// Hides and shows the widget on each run() call
run(() => {
    if (this.widgetStore.active) {
        setActive.call(this, false);
    } else {
        if (!this.icao) {
            // Center the search bar instead of opening it at the mouse cursor,
            // which gets cut off when the mouse is outside the MSFS window.
            this.$api.variables.set('L:P42_FLOW_SET_OTTO_CENTERED', 'number', 1);
            // this.$api.command.open_search();
        } else {
            setActive.call(this, true);
        }
    }
});

function rad2Deg(rad) {
    return rad * (180 / Math.PI);
}

function getAircraftPosition() {
    const longitude = this.$api.variables.get('A:PLANE LONGITUDE', 'Radians');
    const latitude = this.$api.variables.get('A:PLANE LATITUDE', 'Radians');
    return [rad2Deg(latitude), rad2Deg(longitude)];
}

const italic = (text) => '<i>' + text + '</i>';

function getMETAR(metar_raw, result, callback) {
    // console.log('METAR: ' + JSON.stringify(metar_raw));
    // Test METAR strings
    // metar_raw.metarString = "EDDB 211420Z AUTO 10010KT 9000 OVC006 BKN016 SCT026 FEW050 07/06 Q1018 NOSIG";
    // metar_raw.metarString = "EDDB 211420Z AUTO 10001KT 060V140 9000 OVC006 BKN016 SCT026 FEW050 07/06 Q1018 NOSIG";
    // metar_raw.metarString = "EDDB 211420Z AUTO VRB21KT 9000 OVC006 BKN016 SCT026 FEW050 07/06 Q1018 NOSIG";
    // metar_raw.metarString = "EDDB 211420Z AUTO 10021KT 9000 CAVOK 07/06 Q1018 NOSIG";
    // metar_raw.metarString = "ENDU 220920Z VRB01KT 9999 1800W BCFG FEW001 SCT004 BKN045 OVC5100 M01/M01 Q1026 TEMPO 1200 PRFG BKN004 RMK WIND 1374FT 24003KT WIND 2165FT 27008KT";
    // metar_raw.metarString = "ENDU 220920Z VRB01KT 9999 1800W BCFG OVC5100 M01/M01 Q1026 TEMPO 1200 PRFG BKN004 RMK WIND 1374FT 24003KT WIND 2165FT 27008KT";
    // metar_raw.metarString = "KLAX 220853Z 00000KT 6SM BR FEW003 FEW008 SCT250 13/13 A3004 RMK AO2 SLP172 T01330128 57006 $";
    // metar_raw.metarString = "KLAX 221436Z 10006KT 1 3/4SM R25L/4500VP6000FT BCFG BR BKN270 11/10 A3001 RMK AO2 VIS SE-S 1 FG SCT000 T01060100 $";
    // metar_raw.metarString = "ETMN 281320Z 25006KT 0050 FZFG VV000 M00/M00 Q1030 RED"; // For VV testing
    // metar_raw.metarString = "EDWE 281420Z AUTO 24003KT 210V270 0600 R25/0800N FG VV/// 02/02 Q1031"; // For VV/// tesing
    // metar_raw.metarString = "LOWS 281420Z 35004KT 0900 R15/1400D R33/1500U FZFG VV002 M03/M03 Q1028 TEMPO 0600 FZFG"; // For runway visual range testing:
    
    // Testing colour codes
    // metar_raw.metarString = "LOWS 281420Z 35004KT 0700 OVC002 M03/M03 Q1028 TEMPO 0600 FZFG"; // For runway visual range testing:
    
    
    this.metar = parse_metar(metar_raw.metarString);
    this.metar_string = metar_raw.metarString;
    console.log('Parsed METAR: ' + JSON.stringify(this.metar));
    // Check for live weather
    result.subtext = this.widgetStore.isLiveWeather ? '' : '<p>' + t('widget.preset') + '</p>';
    
    if (this.airport) {
        console.log(`Requested ICAO: ${this.airport.icao}, METAR ICAO: ${metar_raw.icao}`);
        if (this.mode == metar_mode.airport && this.airport.icao != metar_raw.icao) {
            result.subtext += '<p>' + t('status.otherStation', { ident: italic(this.airport.icao), station: italic(metar_raw.icao) }) + '</p>';
        } else if (this.airport.icao != metar_raw.icao) {
            result.subtext += '<p>' + t('status.positionStation', { station: italic(metar_raw.icao) }) + '</p>';
        }
    }
    if (!this.airport) {
        result.subtext = '<p>' + t('status.positionStation', { station: italic(metar_raw.icao) }) + '</p>';
    }
    result.is_note = true;
    if (this.widgetStore.copyMetarToClipboard) {
        this.$api.command.copy_text(metar_raw.metarString);
    }
    
    this.metar_line.innerHTML = metar_raw.metarString;
    
    // Store current ICAO and airport name for info()
    this.icao = this.airport ? this.airport.icao : 'Pos.';
    this.airport_name = this.airport ? this.airport.name : '';
    this.metar_icao =  this.metar.icao;

    result.subtext += '<p>' + metar_raw.metarString + '</p>';
    result.subtext += buildMetarSubtext(this.metar, this.airport, this.widgetStore);

    try {
        if (this.widgetStore.showWidgetAfterMetarFetch) {
            setActive.call(this, true);
        }
        doRender.call(this, this.metar);
    } catch (e) {
        console.error('xMETAR: Error during rendering: ' + e);
    }

    if (this.widgetStore.keepOpen) {
        debug_on && console.log('xMETAR: Keeping widget open after search');
        callback([result]);
    }
}

const pad2 = (n) => String(n).padStart(2, '0');
const pad3 = (n) => String(n).padStart(3, '0');
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function buildMetarSubtext(metar, airport, widgetStore) {
    let html = '';
    const tdStyle = 'style="padding-right:16px"';
    const thStyle = 'style="padding-right:16px;border-bottom:1px solid currentColor"';
    const thStyleLast = 'style="border-bottom:1px solid currentColor"';

    const airportName = airport ? airport.name : '';
    html += '<p>' + t('summary.station', { station: metar.icao + (airportName ? ' – ' + airportName : '') }) + '</p>';

    if (metar.time) {
        const day        = pad2(metar.time.getUTCDate());
        const hours      = pad2(metar.time.getUTCHours());
        const mins       = pad2(metar.time.getUTCMinutes());
        const localHours = pad2(metar.time.getHours());
        const localMins  = pad2(metar.time.getMinutes());
        html += '<p>' + t('summary.time', { day, time: hours + ':' + mins, local: localHours + ':' + localMins }) + '</p>';
    }

    if (metar.wind) {
        const w = metar.wind;
        let windStr;
        if (w.speed === 0 && !w.gusts) {
            windStr = t('summary.calm');
        } else if (w.degrees === 'VRB') {
            windStr = t('summary.variable', { speed: w.speed });
        } else {
            windStr = t('summary.direction', { degrees: w.degrees, speed: w.speed });
        }
        if (w.gusts) windStr += ', ' + t('summary.gusts', { speed: w.gusts });
        if (w.from && w.to) windStr += ' (' + w.from + '°–' + w.to + '°)';
        html += '<p>' + t('summary.wind', { wind: windStr }) + '</p>';
    }

    if (metar.visibility) {
        const v = metar.visibility;
        if (v.source === 'CAVOK') {
            html += '<p>' + t('summary.visibility', { visibility: 'CAVOK' }) + '</p>';
        } else {
            const mStr  = v.m === 9999 ? '9999m' : v.m + 'm';
            const smVal = v.sm_original ? v.sm_original : (Number.isInteger(v.sm) ? v.sm : v.sm.toFixed(1));
            const smStr = v.m === 9999 ? '10+SM' : (v.limit === 'M' ? '&lt; ' : v.limit === 'P' ? '&gt;= ' : '') + smVal + 'SM';
            html += '<p>' + t('summary.visibility', { visibility: mStr + ' (' + smStr + ')' }) + '</p>';
        }
    }

    if (metar.clouds && metar.clouds.length > 0) {
        const coveragePct  = { FEW: '25%', SCT: '50%', BKN: '75%', OVC: '100%', VV: '—' };
        const sorted = [...metar.clouds].sort((a, b) => b.height - a.height);
        let table = '<table><tr><th ' + thStyle + '>' + t('label.clouds') + '</th><th ' + thStyle + '>' + t('summary.height') + '</th><th ' + thStyleLast + '>' + t('summary.percentage') + '</th></tr>';
        for (const layer of sorted) {
            table += '<tr><td ' + tdStyle + '>' + t(layer.code === '///' ? 'summary.unknownAmount' : 'summary.' + layer.code) + (layer.type ? ' ' + layer.type : '') + '</td><td ' + tdStyle + '>' + (layer.height === null ? t('summary.unknown') : layer.height + 'ft') + '</td><td>' + (coveragePct[layer.code] || '—') + '</td></tr>';
        }
        table += '</table>';
        html += table;
    }

    if (metar.temp) {
        const temperature = metar.temp;
        const useCelsius = widgetStore.tempInCelsius;
        const unit = useCelsius ? '°C' : '°F';
        const temp = useCelsius ? temperature.temp.c : Math.round(temperature.temp.f);
        html += '<p>' + t('summary.temperature', { temperature: temp + unit });
        if (temperature.dew) {
            const dew = useCelsius ? temperature.dew.c : Math.round(temperature.dew.f);
            html += ' / ' + t('summary.dew', { dew: dew + unit, humidity: calcRelativeHumidity(temperature.temp.c, temperature.dew.c) });
        }
        html += '</p>';
    }

    if (metar.press) {
        const p = metar.press;
        const qnhStr = widgetStore.qnhInHpa
            ? p.hpa + ' hPa (' + p.inhg + ' inHg)'
            : p.inhg + ' inHg (' + p.hpa + ' hPa)';
        html += '<p>QNH: ' + qnhStr + '</p>';
    }

    if (airport && airport.altitude != null) {
        const elevFt = Math.round(meters2feet(airport.altitude));
        let elevLine = t('summary.elevation', { elevation: elevFt });
        if (widgetStore.showDA && metar.press && metar.temp) {
            const da = Math.round(calculateDensityAltitude(elevFt, metar.press.hpa, metar.temp.temp.c));
            const daStr = da > elevFt
                ? ' / DA: <span style="font-size:1.3em">' + da + ' ft</span>'
                : ' / DA: ' + da + ' ft';
            elevLine += daStr;
        }
        html += '<p>' + elevLine + '</p>';
    }

    const frequencies = getFrequencies(airport);
    if (frequencies.length > 0) {
        let table = '<table><tr><th ' + thStyle + '>' + t('summary.type') + '</th><th ' + thStyleLast + '>' + t('summary.frequency') + '</th></tr>';
        for (const [label, value] of frequencies) {
            table += '<tr><td ' + tdStyle + '>' + label + '</td><td>' + value + '</td></tr>';
        }
        table += '</table>';
        html += table;
    }

    return html;
}

// Types of the simulator in display order, see FacilityFrequencyType in the MSFS SDK. Type 0 are the ILS.
const frequencyTypes = [
    [1, 'ATIS'],
    [12, 'AWOS'],
    [13, 'ASOS'],
    [14, 'Pre-taxi'],
    [7, 'Clearance'],
    [15, 'GCO'],
    [5, 'Ground'],
    [6, 'Tower'],
    [4, 'CTAF'],
    [3, 'Unicom'],
    [2, 'Multicom'],
    [8, 'Approach'],
    [9, 'Departure'],
    [10, 'Center'],
    [11, 'FSS'],
];

// Returns the airport's frequencies as [type, 'frequency, frequency, ...'], each frequency once per type
function getFrequencies(airport) {
    const rows = [];
    for (const [type, label] of frequencyTypes) {
        const found = ((airport && airport.frequencies) || []).filter(f => f.type === type).map(f => f.freqMHz.toFixed(3));
        if (found.length > 0) rows.push([label, [...new Set(found)].join(', ')]);
    }
    return rows;
}

function getDistance(lat1, lon1, lat2, lon2) {

    // Convert degrees to radians
    function toRad(deg) {
        return deg * Math.PI / 180;
    }

    lat1 = toRad(lat1);
    lon1 = toRad(lon1);
    lat2 = toRad(lat2);
    lon2 = toRad(lon2);

    var dLat = lat2 - lat1;
    var dLon = lon2 - lon1;

    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);

    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    // Earth radii
    var km = 6371.0088 * c;
    var miles = 3958.7613 * c;
    var nautical = 3440.065 * c;

    return {
        kilometers: km,
        miles: miles,
        nauticalMiles: nautical
    };
}

function getBearing(lat1, lon1, lat2, lon2) {

    function toRad(deg) {
        return deg * Math.PI / 180;
    }

    function toDeg(rad) {
        return rad * 180 / Math.PI;
    }

    lat1 = toRad(lat1);
    lat2 = toRad(lat2);
    lon1 = toRad(lon1);
    lon2 = toRad(lon2);

    var dLon = lon2 - lon1;

    var y = Math.sin(dLon) * Math.cos(lat2);
    var x = Math.cos(lat1) * Math.sin(lat2) -
            Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

    var brng = toDeg(Math.atan2(y, x));

    // Normalize to 0–360
    brng = (brng + 360) % 360;

    return brng;
}

function bearingToCompass(bearing) {

    var directions = [
        "N", "NNE", "NE", "ENE",
        "E", "ESE", "SE", "SSE",
        "S", "SSW", "SW", "WSW",
        "W", "WNW", "NW", "NNW"
    ];

    var index = Math.round(bearing / 22.5) % 16;
    return directions[index];
}

// Main search function for Flow Pro
search(prefixes, (query, callback) => {
    let xmetar_result = {
        uid: xmetar_result_uid,
        label: 'XMETAR &lt;ICAO&gt;',
        subtext: t('search.icao'),
        execute: null
    };
    let xmetar_result_current_position = {
        uid: xmetar_result_uid + "_current_position",
        label: 'XMETAR .',
        subtext: t('search.position'),
        execute: null
    };
    let xmetar_result_airports = {
        uid: xmetar_result_uid + "_airports",
        label: 'XMETAR ?',
        subtext: t('search.nearby'),
        execute: null
    };
    let xmetar_result_show_hide = {
        uid: xmetar_result_uid + "_show_hide",
        label: 'xMETAR +|-|*',
        subtext: t('search.showHide'),
        execute: null
    };
    
    // test if any query is given
    if (!query) { 
        return; 
    }

    // test if query has sufficient parameters
    let data = query.toLowerCase().split(' ');
    if (data.length == 1 || !data[1] ) {
        callback([xmetar_result, xmetar_result_current_position, xmetar_result_airports, xmetar_result_show_hide]);
        return;
    }
    
    if (['-', '+', '*'].indexOf(data[1]) > -1) {
        xmetar_result_show_hide.execute = () => {
            setActive.call(this, data[1] === '*' ? !this.widgetStore.active : data[1] === '+');
            this.$api.datastore.export(this.widgetStore);
        }
        callback([xmetar_result_show_hide]);
        return true;
    }

    if (data[1] == '?') {
        this.$api.airports.find_airports_by_coords(guid, ...getAircraftPosition.call(this).reverse(), 1000000, 1000,
        (airports) => {
            let results = [];
            console.log('Found ' + airports.length + ' nearby airports');
            const filtered_airports =  airports
                .filter(a => a.runways.length > 0)
                .filter(a => a.runways.some(rwy => meters2feet(rwy.length) >= this.widgetStore.minRwyLengthFt))
                .slice(0, this.widgetStore.maxAirportCount);
            if (filtered_airports.length == 0) {
                xmetar_result_airports.subtext = '<p>' + t('status.noNearby', { length: this.widgetStore.minRwyLengthFt }) + '</p>';
                results.push(xmetar_result_airports);
                callback(results);
                return;
            }
            filtered_airports.forEach((airport) => {
                let distance_m = getDistance(
                    airport.lat, airport.lon,
                    ...getAircraftPosition.call(this)
                );
                let bearing_deg = getBearing(
                    ...getAircraftPosition.call(this),
                    airport.lat, airport.lon
                );
                let longest_runway = airport.runways.reduce((max, runway) => runway.length > max.length ? runway : max);
                let bearing_compass = bearingToCompass(bearing_deg);
                // console.log(distance_m, bearing_deg, bearing_compass);
                results.push({
                    uid: xmetar_result_uid + '_airport_' + airport.icao,
                    label: airport.icao + ' (' + airport.name + ')',
                    subtext: t('search.airport', {
                        distance: Math.round(distance_m.nauticalMiles),
                        bearing: Math.round(bearing_deg) + '° ' + bearing_compass,
                        runway: longest_runway.primaryName + '-' + longest_runway.secondaryName,
                        length: Math.round(meters2feet(longest_runway.length)),
                    }),
                    execute: () => {
                        this.mode = metar_mode.airport;
                        this.airport = airport;
                        this.$api.weather.find_metar_from_coords(airport.lat, airport.lon, (metar_callback) => {
                            this.debug_on && console.log('METAR from airport ' + airport.icao + ': ' + JSON.stringify(metar_callback));
                            getMETAR.call(this, metar_callback, xmetar_result_airports, callback);
                            return true;
                        });
                    }
                });
            });
            callback(results);
        }, (callback_removed) => {
        }, (callback_failed) => {
            console.error('Failed finding nearby airports: ' + JSON.stringify(callback_failed));
        },
        true);
        callback([xmetar_result_airports]);
        return true;
    }

    if (data[1] == '.') {
        xmetar_result_current_position = {
            uid: xmetar_result_uid,
            label: 'XMETAR .',
            subtext: t('search.position'),
            execute: () => {
                const [lat, lon] = getAircraftPosition.call(this);
                // find nearest airports within 100km, limit 1
                this.$api.airports.find_airports_by_coords(guid, lon, lat, 100000, 1,
                    (callback_added) => {
                        this.mode = metar_mode.position;
                        this.airport = callback_added[0];
                        this.$api.weather.find_metar_from_coords(lat, lon, (metar_callback) => {
                            this.debug_on && console.log('METAR from aircraft position: ' + JSON.stringify(metar_callback));
                            getMETAR.call(this, metar_callback, xmetar_result_current_position, callback);
                            return true;
                        });
                    }, (callback_removed) => {
                    }, (callback_failed) => {
                        console.error('Failed from aircraft position: ' + JSON.stringify(callback_failed));
                    },
                    true);
            }
        }
        callback([xmetar_result_current_position]);
        return true;
    }
    
    let icao = data[1].toUpperCase();
    if (icao == '' || icao.length < 3) {
        xmetar_result.label = 'XMETAR ' + data[1];
        is_note = false;
        callback([xmetar_result]);
        return;
    }

    // Try to find airport name for given ICAO code and append to label
    this.$api.airports.find_airport_by_icao(guid, data[1], (airports) => {
        if (airports && airports.length > 0) {
            xmetar_result.label += ` (${airports[0].name}${airports[0].iata? ' / '+airports[0].iata : ''})`;
            callback([xmetar_result]);
        }
    });
    
    xmetar_result = {
        uid: xmetar_result_uid,
        label: 'XMETAR ' + data[1],
        subtext: t('search.icao'),
        execute: () => {
            console.log('Executing XMETAR for ' + icao);
            this.mode = metar_mode.airport;
            this.$api.airports.find_airport_by_icao(guid, icao, (airports) => {
                if (!airports || airports.length == 0) {
                    debug_on && console.log('No airport found for ICAO code ' + icao);
                    xmetar_result.subtext = '<p>' + t('status.noAirport', { ident: italic(icao) }) + '</p>';
                    xmetar_result.is_note = true;
                    callback([xmetar_result]);
                    return;
                }
                debug_on && console.log('Airport found: ' + airports[0].lat + ' - ' + airports[0].lon);
                // debug_on && console.log(JSON.stringify(airports[0], null, 2));
                console.log('Weather: ' + JSON.stringify(this.$api.weather.get_weather()));

                this.airport = airports[0];
                this.$api.weather.find_metar_from_coords(this.airport.lat, this.airport.lon, (metar_callback) => {
                    getMETAR.call(this, metar_callback, xmetar_result, callback);
                    return true;
                })
            })
            return true;
        }
    };
    
    callback([xmetar_result]);
    return true;
});

// Executed when the tile in the wheel is hovered or selected
// Shows the ICAO and airport name in the tile info area
info(() => {
    if (!this.icao) { return "xMETAR"; }
    result = this.icao;
    if (this.icao != this.metar_icao) { result += `/${this.metar_icao}`; }
    result += `<br/>${this.airport_name && this.airport_name.substring(0,20) + (this.airport_name.length > 20 ? '...' : '')}`;
    return result;
});

style(() => { 
    setActive.call(this, this.widgetStore.active);
    if (this.widgetStore.active) {
        return 'active';
    } else {
        if (this.icao) {
            return 'armed';
        } else {
            return null;
        }
    }
})

// Size of the canvas in CSS pixels, see code.css
const canvasWidth = 500;
const canvasHeight = 260;

// Cloud layers, taken over from the EFB app xMetarEFB
const MAX_CLOUD_FT = 5000;
/** Where clouds without a reported height are drawn, marked with '?'. */
const UNKNOWN_BASE_FT = 2000;

/** The covered width roughly matches the reported eighths; denser layers are also darker. */
const CLOUD_STYLES = {
    FEW: { clouds: [[0.12, 0.16, 14], [0.64, 0.18, 16]], top: '#ffffff', bottom: '#c3ccd9' },
    SCT: { clouds: [[0.02, 0.19, 16], [0.36, 0.24, 19], [0.78, 0.18, 15]], top: '#ffffff', bottom: '#aab5c5' },
    BKN: { clouds: [[0, 0.3, 18], [0.34, 0.36, 21], [0.75, 0.25, 18]], top: '#e8ecf2', bottom: '#8490a2' },
    OVC: { clouds: [[0, 1, 21]], top: '#bcc4d0', bottom: '#566171' },
    VV: null,
    '///': null,
};

/** Relative heights of the lobes, so that a cloud looks irregular but the same on every drawing. */
const LOBE_HEIGHTS = [0.8, 1, 0.86, 0.96, 0.76, 0.92];

function fillCircle(ctx, cx, cy, radius) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.fill();
}

/** A cloud with a flat base and a billowy top. */
function drawCloud(ctx, x, base, width, height, style) {
    const count = Math.max(3, Math.round(width / (height * 0.6)));
    const endRadius = height * 0.3;
    const lobes = []; // x and radius; every lobe stands on the base
    for (let i = 0; i < count; i++) {
        const isEnd = i === 0 || i === count - 1;
        const radius = isEnd ? endRadius : (height / 2) * LOBE_HEIGHTS[i % LOBE_HEIGHTS.length];
        lobes.push([x + endRadius + ((width - 2 * endRadius) * i) / (count - 1), radius]);
    }
    // Every shape is filled on its own, because Coherent GT leaves holes where shapes of one path overlap.
    // They share one gradient and therefore blend into a single cloud.
    const body = ctx.createLinearGradient(0, base - height, 0, base);
    body.addColorStop(0, style.top);
    body.addColorStop(1, style.bottom);
    ctx.fillStyle = body;
    ctx.fillRect(x + endRadius, base - height * 0.5, width - 2 * endRadius, height * 0.5);
    for (const [cx, radius] of lobes)
        fillCircle(ctx, cx, base - radius, radius);
    // Light from the upper left makes the lobes stand out.
    for (const [cx, radius] of lobes) {
        const lx = cx - radius * 0.25;
        const ly = base - radius * 1.3;
        const light = ctx.createRadialGradient(lx, ly, 0, lx, ly, radius * 0.7);
        light.addColorStop(0, 'rgba(255,255,255,0.6)');
        light.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = light;
        fillCircle(ctx, lx, ly, radius * 0.7);
    }
}

/** Start and width of the towers of cumulonimbus and towering cumulus, as fractions of the diagram width. */
const TOWERS = {
    FEW: [[0.29, 0.42]],
    SCT: [[0.04, 0.38], [0.58, 0.38]],
    BKN: [[0, 0.32], [0.34, 0.32], [0.68, 0.32]],
    OVC: [[0, 0.4], [0.3, 0.4], [0.6, 0.4]],
    VV: [],
    '///': [[0.29, 0.42]],
};

const TYPE_COLORS = { CB: '#ff6b6b', TCU: '#ffa040' };

/** A cloud much higher than wide, built from rows of lobes that get narrower towards the top. */
function drawTower(ctx, x, base, width, height, top, bottom) {
    const body = ctx.createLinearGradient(0, base - height, 0, base);
    body.addColorStop(0, top);
    body.addColorStop(1, bottom);
    const radius = Math.min(width * 0.21, height * 0.3);
    const rows = Math.max(1, Math.round((height - 2 * radius) / (radius * 0.9)) + 1);
    // From top to bottom, so that lower lobes stand in front of the higher ones.
    for (let row = rows - 1; row >= 0; row--) {
        const level = rows === 1 ? 0 : row / (rows - 1);
        const cy = base - radius - level * (height - 2 * radius);
        // Wide base, narrower above, with bulges on alternating sides.
        const reach = (width / 2 - radius) * (1 - 0.5 * Math.sqrt(level));
        const sway = row === 0 ? 0 : Math.sin(row * 2.1) * radius * 0.35;
        const lobes = [-1, 1, -0.35, 0.35].map((side, i) => {
            const size = radius * LOBE_HEIGHTS[(row * 2 + i) % LOBE_HEIGHTS.length];
            return [x + width / 2 + side * reach + sway, row === 0 ? base - size : cy, size];
        });
        for (const [lx, ly, size] of lobes) {
            ctx.fillStyle = body;
            fillCircle(ctx, lx, ly, size);
            const hx = lx - size * 0.25;
            const hy = ly - size * 0.3;
            const light = ctx.createRadialGradient(hx, hy, 0, hx, hy, size * 0.7);
            light.addColorStop(0, 'rgba(255,255,255,0.3)');
            light.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = light;
            fillCircle(ctx, hx, hy, size * 0.7);
        }
    }
    ctx.fillStyle = bottom;
    ctx.fillRect(x + radius * 0.8, base - radius * 0.5, width - radius * 1.6, radius * 0.5);
}

/** The flat, spread top of a cumulonimbus. */
function drawAnvil(ctx, cx, top, width, height) {
    const half = width / 2;
    const fill = ctx.createLinearGradient(0, top, 0, top + height);
    fill.addColorStop(0, '#f2f5f9');
    fill.addColorStop(1, '#aab4c3');
    ctx.beginPath();
    ctx.moveTo(cx - half, top + height * 0.15);
    ctx.quadraticCurveTo(cx, top - height * 0.15, cx + half, top + height * 0.15);
    ctx.quadraticCurveTo(cx + half * 0.5, top + height * 0.45, cx + half * 0.3, top + height);
    ctx.lineTo(cx - half * 0.3, top + height);
    ctx.quadraticCurveTo(cx - half * 0.5, top + height * 0.45, cx - half, top + height * 0.15);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
}

function drawLightning(ctx, cx, top, bottom) {
    const h = bottom - top;
    ctx.beginPath();
    ctx.moveTo(cx + 3, top);
    ctx.lineTo(cx - 5, top + h * 0.55);
    ctx.lineTo(cx, top + h * 0.55);
    ctx.lineTo(cx - 4, bottom);
    ctx.lineTo(cx + 7, top + h * 0.4);
    ctx.lineTo(cx + 2, top + h * 0.4);
    ctx.lineTo(cx + 9, top);
    ctx.closePath();
    ctx.fillStyle = '#ffe14d';
    ctx.fill();
}

/** The report does not contain the tops: a cumulonimbus always reaches the upper edge, a towering cumulus less. */
function drawTowers(ctx, x, base, width, layer, ground, lightning) {
    const highest = base - 3;
    for (const [start, w] of TOWERS[layer.code]) {
        const left = x + start * width;
        const towerWidth = w * width;
        const cx = left + towerWidth / 2;
        if (layer.type === 'TCU') {
            drawTower(ctx, left, base, towerWidth * 0.8, Math.min(65, highest), '#ffffff', '#8f9bae');
            continue;
        }
        const anvil = Math.min(38, highest * 0.45);
        const room = 2 * Math.min(cx - x, x + width - cx) + 12;
        drawTower(ctx, left, base, towerWidth, highest - anvil * 0.5, '#cdd4df', '#3f4858');
        drawAnvil(ctx, cx, base - highest, Math.min(towerWidth * 1.75, room), anvil);
        if (lightning)
            drawLightning(ctx, cx, base - 6, Math.min(ground, base + 26));
    }
}

/** With `outlined`, black edges keep scale and labels readable without a background. */
function drawClouds(ctx, x, bottom, width, height, metar, outlined) {
    const drawLabel = (value, labelX, y, size, color, align = 'center') => {
        if (outlined) {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
                drawText(ctx, value, labelX + dx, y + dy, size, '#000', align);
            }
        }
        drawText(ctx, value, labelX, y, size, color, align);
    };
    for (let ft = 0; ft <= MAX_CLOUD_FT; ft += 1000) {
        const y = bottom - (ft / MAX_CLOUD_FT) * height;
        if (outlined) drawLine(ctx, x - 1, y, x + width + 1, y, '#000', 3);
        drawLine(ctx, x, y, x + width, y, outlined ? '#fff' : '#aaa', 1);
        drawLabel(String(ft), x - 6, y, 11, outlined ? '#fff' : '#ddd', 'right');
    }
    const visible = metar.clouds.filter((c) => c.height === null || c.height <= MAX_CLOUD_FT);
    const baseOf = (layer) => bottom - ((layer.height === null ? UNKNOWN_BASE_FT : layer.height) / MAX_CLOUD_FT) * height;
    if (visible.length === 0) {
        const label = metar.clouds.length === 0 ? 'CAVOK / NSC' : t('diagram.cloudsAbove', { height: MAX_CLOUD_FT });
        drawLabel(label, x + width / 2, bottom - height / 2, 14);
        return;
    }
    // Towers first, so that they do not hide the other layers.
    const lightning = metar.thunderstorm;
    for (const type of ['CB', 'TCU']) {
        for (const layer of visible.filter((c) => c.type === type)) {
            drawTowers(ctx, x, baseOf(layer), width, layer, bottom, lightning);
        }
    }
    for (const layer of visible) {
        const base = baseOf(layer);
        if (layer.type) {
            const label = [layer.code === '///' ? '' : layer.code, layer.type, layer.height === null ? '?' : ''];
            drawLabel(label.filter(Boolean).join(' '), x + width + 6, base - 9, 12, TYPE_COLORS[layer.type], 'left');
            continue;
        }
        if (layer.code === 'VV') {
            ctx.save();
            ctx.setLineDash([5, 3]);
            drawLine(ctx, x, base, x + width, base, '#ff4040', 2);
            ctx.restore();
        }
        const style = CLOUD_STYLES[layer.code];
        if (style) {
            style.clouds.forEach(([start, w, h]) => drawCloud(ctx, x + start * width, base, w * width, h, style));
        }
        drawLabel(layer.code, x + width + 6, base - (layer.code === 'VV' ? 0 : 9), 12, '#fff', 'left');
    }
}

// Map of the runways, taken over from the EFB app xMetarEFB: true positions, directions and lengths,
// scaled to fit into a square with north up.
const mapSize = 240; // edge length of the square
const fontFamily = 'Roboto-Regular, Arial, sans-serif'; // Flow has no "Roboto-Bold"

const RUNWAY_LABEL_SIZE = 13;
const METERS_PER_DEGREE = 111195;
/** Space around the runways for the labels beyond their ends. */
const MARGIN = 30;
/** True widths would hardly be visible at large airports. */
const MIN_WIDTH = 6;
const MAX_WIDTH = 12;
/** Close parallel runways are drawn narrower, so that a gap remains between them. */
const MIN_PARALLEL_WIDTH = 3;
const MAX_SHARE_OF_SPACING = 0.6;
/** Worse than some overlap. */
const MISLEADING_COST = 150;
const DESIGNATORS = ['', 'L', 'R', 'C', 'W', 'A', 'B'];

/** Designations of both ends, e.g. '06L' and '24R'. */
function designations(runway) {
    const [first = '', second = ''] = runway.designation
        .split('-')
        .map((n) => n.replace(/[LRCWAB]$/, '').replace(/^\d$/, '0$&'));
    return [
        first + (DESIGNATORS[runway.designatorCharPrimary] || ''),
        second + (DESIGNATORS[runway.designatorCharSecondary] || ''),
    ];
}

/** Half the size of a label's box, with a small gap around the text. */
const halfWidth = (label) => label.length * RUNWAY_LABEL_SIZE * 0.31 + 1;

const HALF_HEIGHT = RUNWAY_LABEL_SIZE / 2;

const labelBox = ({ text, x, y }) => ({ x, y, w: halfWidth(text), h: HALF_HEIGHT });

function boxOverlap(a, b) {
    const x = a.w + b.w - Math.abs(a.x - b.x);
    const y = a.h + b.h - Math.abs(a.y - b.y);
    return x > 0 && y > 0 ? x * y : 0;
}

/** Approximate area of a runway inside a box: its center line is cut off at the edges of the box. */
function stripOverlap(box, { start, end, width }) {
    let from = 0;
    let to = 1;
    for (const [position, delta, half] of [
        [start.x - box.x, end.x - start.x, box.w + width / 2],
        [start.y - box.y, end.y - start.y, box.h + width / 2],
    ]) {
        if (Math.abs(delta) < 1e-9) {
            if (Math.abs(position) > half)
                return 0;
            continue;
        }
        const a = (-half - position) / delta;
        const b = (half - position) / delta;
        from = Math.max(from, Math.min(a, b));
        to = Math.min(to, Math.max(a, b));
    }
    return to > from ? (to - from) * Math.hypot(end.x - start.x, end.y - start.y) * width : 0;
}

/** Moves each label to the best place near its end of the runway: straight beyond it if possible, else beside it. */
function placeLabels(strips, size) {
    const all = strips.reduce((list, s) => list.concat(s.labels), []);
    const ends = strips.reduce((list, s) => list.concat(s.start, s.end), []);
    // A label closer to the end of another runway would be mistaken for that one's, e.g. 28L and 28R.
    const isMisleading = (label, own) => {
        const distance = Math.hypot(label.x - own.x, label.y - own.y);
        return ends.some((end) => end !== own && Math.hypot(label.x - end.x, label.y - end.y) < distance + 1);
    };
    const place = (label, from, to, overlapCost) => {
        const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const dx = (to.x - from.x) / length;
        const dy = (to.y - from.y) / length;
        // Distance at which the box of the label just touches the end of the runway.
        const reach = Math.min(halfWidth(label.text) / (Math.abs(dx) || 1e-6), HALF_HEIGHT / (Math.abs(dy) || 1e-6)) + 3;
        let best = { x: label.x, y: label.y };
        let bestCost = Infinity;
        for (const along of [0, 4, 8, 12, -10, -20, -30]) {
            for (const side of [0, 3.5, -3.5, 7, -7, 10.5, -10.5, 14, -14, 17.5, -17.5, 21, -21]) {
                const x = to.x + dx * (reach + along) - dy * side;
                const y = to.y + dy * (reach + along) + dx * side;
                const candidate = labelBox({ text: label.text, x, y });
                if (x < halfWidth(label.text) || x > size - halfWidth(label.text) || y < HALF_HEIGHT + 1 || y > size - HALF_HEIGHT - 1)
                    continue;
                const cost = (along * along + side * side) / 10 + // squared, so that two neighbours rather share a shift
                    (isMisleading(candidate, to) ? MISLEADING_COST : 0) +
                    all.reduce((sum, other) => sum + (other === label ? 0 : boxOverlap(candidate, labelBox(other)) * overlapCost), 0) +
                    strips.reduce((sum, strip) => sum + stripOverlap(candidate, strip), 0);
                if (cost < bestCost) {
                    bestCost = cost;
                    best = { x, y };
                }
            }
        }
        label.x = best.x;
        label.y = best.y;
    };
    // Overlaps are cheap at first and become expensive, so that crowded labels move apart step by step.
    for (const overlapCost of [0, 0.05, 0.1, 0.2, 0.4, 1, 3, 3]) {
        for (const { start, end, labels } of strips) {
            place(labels[0], end, start, overlapCost);
            place(labels[1], start, end, overlapCost);
        }
    }
}

/** Distance to the closest parallel runway beside this one, or Infinity. */
function parallelSpacing(strip, strips) {
    const length = Math.hypot(strip.end.x - strip.start.x, strip.end.y - strip.start.y) || 1;
    const dx = (strip.end.x - strip.start.x) / length;
    const dy = (strip.end.y - strip.start.y) / length;
    return strips.reduce((min, other) => {
        if (other === strip)
            return min;
        // Both ends of the other runway, along and across this one.
        const [a, b] = [other.start, other.end].map((p) => ({
            along: (p.x - strip.start.x) * dx + (p.y - strip.start.y) * dy,
            across: (p.y - strip.start.y) * dx - (p.x - strip.start.x) * dy,
        }));
        const isParallel = Math.abs(a.across - b.across) < 0.1 * Math.abs(a.along - b.along);
        const isBeside = Math.max(a.along, b.along) > 0 && Math.min(a.along, b.along) < length;
        return isParallel && isBeside ? Math.min(min, Math.abs(a.across + b.across) / 2) : min;
    }, Infinity);
}

/** Center of the emptiest place for a box along the edge of the square, if possible in the upper right corner. */
function findFreePlace(strips, size, width, height) {
    const w = width / 2;
    const h = height / 2;
    const right = size - w;
    const bottom = size - h;
    const middle = size / 2;
    let best = { x: right, y: h };
    let bestCost = Infinity;
    for (const [x, y] of [[right, h], [w, h], [right, bottom], [w, bottom], [right, middle], [w, middle], [middle, h], [middle, bottom]]) {
        const box = { x, y, w, h };
        const cost = strips.reduce((sum, strip) => sum + stripOverlap(box, strip) + strip.labels.reduce((s, label) => s + boxOverlap(box, labelBox(label)) * 2, 0), 0);
        if (cost < bestCost) {
            bestCost = cost;
            best = { x, y };
        }
    }
    return best;
}

/** Coordinates are 0 to `size`, from the upper left corner of the square. */
function layoutRunways(runways, size) {
    if (!runways.length)
        return [];
    // Metres east and south of the first runway; an airport is small enough to ignore the curvature of the earth.
    const origin = runways[0];
    const perLongitude = METERS_PER_DEGREE * Math.cos((origin.latitude * Math.PI) / 180);
    const ends = runways.map((runway) => {
        const x = (((runway.longitude - origin.longitude + 540) % 360) - 180) * perLongitude;
        const y = (origin.latitude - runway.latitude) * METERS_PER_DEGREE;
        const direction = (runway.direction * Math.PI) / 180;
        const dx = (Math.sin(direction) * runway.length) / 2;
        const dy = (-Math.cos(direction) * runway.length) / 2;
        return { start: { x: x - dx, y: y - dy }, end: { x: x + dx, y: y + dy } };
    });
    const points = ends.reduce((list, e) => list.concat(e.start, e.end), []);
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const scale = (size - 2 * MARGIN) / Math.max(right - left, bottom - top, 1);
    const toSquare = (p) => ({
        x: size / 2 + (p.x - (left + right) / 2) * scale,
        y: size / 2 + (p.y - (top + bottom) / 2) * scale,
    });
    const strips = runways.map((runway, i) => {
        const start = toSquare(ends[i].start);
        const end = toSquare(ends[i].end);
        const [first, second] = designations(runway);
        return {
            start,
            end,
            width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, runway.width * scale)),
            surface: runway.surface,
            labels: [
                Object.assign({ text: first }, start),
                Object.assign({ text: second }, end),
            ],
        };
    });
    for (const strip of strips) {
        const limit = Math.max(MIN_PARALLEL_WIDTH, parallelSpacing(strip, strips) * MAX_SHARE_OF_SPACING);
        strip.width = Math.min(strip.width, limit);
    }
    placeLabels(strips, size);
    return strips;
}

function drawText(ctx, value, x, y, size, color = '#fff', align = 'center') {
    ctx.font = `bold ${size}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
}

function drawLine(ctx, x1, y1, x2, y2, color, width) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
}

// All values of RunwaySurfaceType in the MSFS SDK. Anything else is drawn in gray.
const SURFACE_COLORS = {
    0: '#9e9e9e', // concrete
    1: '#4f7f4f', // grass
    2: '#2f6f9f', // water (FSX)
    3: '#4f7f4f', // bumpy grass
    4: '#4a4a4a', // asphalt
    5: '#4f7f4f', // short grass
    6: '#4f7f4f', // long grass
    7: '#4f7f4f', // hard turf
    8: '#eef3f7', // snow
    9: '#b5dcee', // ice
    10: '#777777', // urban
    11: '#4f7f4f', // forest
    12: '#8b6b4f', // dirt
    13: '#dcbfa6', // coral
    14: '#b5a27a', // gravel
    15: '#5e4a3a', // oil-treated earth
    16: '#7d8894', // steel mats
    17: '#5f6f7f', // bituminous
    18: '#a0553f', // brick
    19: '#6b6b6b', // macadam
    20: '#a9804f', // planks
    21: '#d8c48a', // sand
    22: '#7a7068', // shale
    23: '#4a4a4a', // tarmac
    24: '#a9804f', // Wright Flyer track (wooden rail)
    26: '#2f6f9f', // ocean
    27: '#2f6f9f', // water
    28: '#2f6f9f', // pond
    29: '#2f6f9f', // lake
    30: '#2f6f9f', // river
    31: '#2f6f9f', // waste water
    32: '#777777', // paint
};

/** `x` and `y` are the upper left corner of the square. */
function drawRunways(ctx, x, y, strips) {
    ctx.save();
    ctx.translate(x, y);
    // A thin edge sets the dark surfaces off from the background.
    for (const { start, end, width } of strips)
        drawLine(ctx, start.x, start.y, end.x, end.y, '#a5b5a5', width + 1.5);
    for (const { start, end, width, surface } of strips) {
        drawLine(ctx, start.x, start.y, end.x, end.y, SURFACE_COLORS[surface] || '#777', width);
    }
    for (const { labels } of strips) {
        for (const label of labels)
            drawText(ctx, label.text, label.x, label.y, RUNWAY_LABEL_SIZE);
    }
    ctx.restore();
}

function drawHelipad(ctx, x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, 2 * Math.PI);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawText(ctx, 'H', x, y, 22);
}

// Wind, taken over from the EFB app xMetarEFB
const WIND_WIDTH = 78;
const WIND_HEIGHT = 72;

/** Compass degrees to canvas angle. */
const rad = (deg) => ((deg - 90) * Math.PI) / 180;

function windColors(speed) {
    if (speed <= 10)
        return ['#00ff00', 'rgba(90,255,90,0.3)'];
    if (speed <= 20)
        return ['#ffff00', 'rgba(255,255,90,0.35)'];
    if (speed <= 30)
        return ['#ff8c00', 'rgba(255,165,0,0.4)'];
    return ['#ff6060', 'rgba(255,90,90,0.4)'];
}

/** Arrow with the speed below it, in a box of WIND_WIDTH x WIND_HEIGHT around the given center. */
function drawWind(ctx, cx, cy, wind) {
    const [color, fill] = windColors(Math.max(wind.speed, wind.gusts || 0));
    if (wind.speed === 0 && !wind.gusts) {
        drawText(ctx, t('diagram.noWind'), cx, cy, 13, color);
        return;
    }
    const speed = `${wind.speed}${wind.gusts ? ` G ${wind.gusts}` : ''} kt`;
    drawText(ctx, speed, cx, cy + WIND_HEIGHT / 2 - 10, 14, color);
    const y = cy - 9;
    if (wind.degrees === 'VRB') {
        drawText(ctx, 'VRB', cx, y + 8, 18, color);
        return;
    }
    // Arrow and sector begin where the wind comes from and point to where it blows.
    const arrow = rad(wind.degrees + 180);
    const angles = [arrow];
    if (wind.from != null && wind.to != null) {
        const spread = (wind.to - wind.from + 360) % 360;
        for (let i = 0; i <= 20; i++)
            angles.push(rad(wind.from + 180 + (spread * i) / 20));
    }
    // Fit both into the space above the text, however wide the sector is.
    const xs = [0, ...angles.map(Math.cos)];
    const ys = [0, ...angles.map(Math.sin)];
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const length = Math.min(46, (WIND_WIDTH - 8) / (maxX - minX), 48 / (maxY - minY));
    ctx.save();
    ctx.translate(cx - ((minX + maxX) / 2) * length, y - ((minY + maxY) / 2) * length);
    if (angles.length > 1) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        angles.slice(1).forEach((angle) => ctx.lineTo(Math.cos(angle) * length, Math.sin(angle) * length));
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        for (const angle of [angles[1], angles[angles.length - 1]]) {
            drawLine(ctx, 0, 0, Math.cos(angle) * length, Math.sin(angle) * length, color, 1);
        }
    }
    ctx.rotate(arrow);
    drawLine(ctx, 0, 0, length, 0, color, 2.5);
    drawLine(ctx, length, 0, length - 10, 6, color, 2.5);
    drawLine(ctx, length, 0, length - 10, -6, color, 2.5);
    ctx.restore();
}

function formatVisibility(visibility) {
    // visibility = {m: Number, sm: Number, source: String, sm_original: String, limit: 'M' | 'P'};

    if (!visibility) return null;

    if (visibility.source == "m") {
        if (visibility.m >= 9999) return ">= 10 km";
        return `${visibility.m} m`;
    } else if (visibility.source == "SM") {
        const prefix = visibility.limit === "M" ? "< " : visibility.limit === "P" || visibility.sm >= 10 ? ">= " : "";
        return `${prefix}${visibility.sm_original || visibility.sm} SM`;
    } else {
        return ">= 10 km";
    }
}

function calcRelativeHumidity(tempC, dewpointC) {
  const a = 17.625;
  const b = 243.04;

  const alphaT = (a * tempC) / (b + tempC);
  const alphaTd = (a * dewpointC) / (b + dewpointC);

  return Math.round(100 * Math.exp(alphaTd - alphaT));
}

function calculateDensityAltitude(elevationFt, pressureHpa, tempC) {
    // NWS formula:
    // DA = PA + [120 x (OAT - ISA Temp)]
    // See https://en.wikipedia.org/wiki/Density_altitude#Approximation_formula_for_calculating_the_density_altitude_from_the_pressure_altitude
    // See https://www.weather.gov/media/epz/wxcalc/densityAltitude.pdf
    let pa = elevationFt + 27.3 * (1013.25 - pressureHpa); // Pressure Altitude
    let isaTemp = 15 - (0.00198 * pa); // ISA Temperature at elevation
    return pa + 118.8 * (tempC - isaTemp);
}

const flightCategoryColors = {
    VFR: ["#00c853", "#FFFFFF"],
    MVFR: ["#2979ff", "#FFFFFF"],
    IFR: ["#d50000", "#FFFFFF"],
    LIFR: ["#aa00ff", "#FFFFFF"],
};

// Limits as in FAA-H-8083-28A, 3.4.2.14: exactly 3000 ft or 5 SM still are MVFR
function getFlightCategory(metar) {
    const allowedCloudCodes = ['BKN', 'OVC', 'VV'];
    const first = (metar.clouds || []).find(cloud => allowedCloudCodes.includes(cloud.code) && cloud.height !== null) || null;
    const ceilingFt = first ? first.height : 99999;
    const visibilitySm = metar.visibility ? metar.visibility.sm : 10;

    if (ceilingFt < 500 || visibilitySm < 1) return ["LIFR", flightCategoryColors["LIFR"]];
    if (ceilingFt < 1000 || visibilitySm < 3) return ["IFR", flightCategoryColors["IFR"]];
    if (ceilingFt <= 3000 || visibilitySm <= 5) return ["MVFR", flightCategoryColors["MVFR"]];
    return ["VFR", flightCategoryColors["VFR"]];
}

const colourStateColors = {
    "BLU+": ["#0000ff", "#FFFFFF"],
    "BLU": ["#2979ff", "#FFFFFF"],
    "WHT": ["#ffffff", "#000000"],
    "GRN": ["#00c853", "#FFFFFF"],
    "YLO": ["#ffea00", "#000000"],
    "AMB": ["#ff9100", "#000000"],
    "RED": ["#d50000", "#FFFFFF"],
};

// See https://en.wikipedia.org/wiki/Colour_state
function getColourState(metar) {
    const allowedCloudCodes = ['BKN', 'OVC', 'VV'];
    const first = (metar.clouds || []).find(cloud => allowedCloudCodes.includes(cloud.code) && cloud.height !== null) || null;
    const ceilingFt = first ? first.height : 99999;
    const visibilityMeter = metar.visibility ? metar.visibility.m : 10000;
    
    debug_on && console.log(`Ceiling: ${ceilingFt} ft, Visibility: ${visibilityMeter} m`);
    if (ceilingFt >= 20000 && visibilityMeter >= 8000) return ["BLU+", colourStateColors["BLU+"]];
    if (ceilingFt >= 2500 && visibilityMeter >= 8000) return ["BLU", colourStateColors["BLU"]];
    if (ceilingFt >= 1500 && visibilityMeter >= 5000) return ["WHT", colourStateColors["WHT"]];
    if (ceilingFt >= 700 && visibilityMeter >= 3700) return ["GRN", colourStateColors["GRN"]];
    if (ceilingFt >= 300 && visibilityMeter >= 1600) return ["YLO", colourStateColors["YLO"]];
    if (ceilingFt >= 200 && visibilityMeter >= 800) return ["AMB", colourStateColors["AMB"]];
    return ["RED", colourStateColors["RED"]];
}

// Plain text for the coded groups of a METAR, taken over from the EFB app xMetarEFB.
// The words follow the table "Present or forecast weather" of the DWD brochure METAR / TREND / TAF.
function joinWords(words) {
    return words.length < 2 ? words.join('') : t('list.and', { list: words.slice(0, -1).join(', '), last: words[words.length - 1] });
}

// Weather group such as "-DZRA", or null if it contains an unknown code.
// Remarks have no intensity, so "RA" isn't "moderate rain" there.
function describeCondition(group, showModerate = true) {
    const match = group.match(/^(\+|-|VC|RE)?((?:[A-Z]{2})+)$/);
    if (!match) return null;
    const prefix = match[1] || '';

    // Phenomena, where necessary with their descriptor, e.g. "RA" or "FZRA"
    const phenomena = [];
    let descriptor = '';
    let showers = false;
    let thunderstorm = false;
    for (const code of match[2].match(/../g)) {
        if (code === 'SH') showers = true;
        else if (code === 'TS') thunderstorm = true;
        else if (/^(MI|PR|BC|DR|BL|FZ)$/.test(code)) descriptor = code;
        else if (hasText('weather.' + descriptor + code)) {
            phenomena.push(descriptor + code);
            descriptor = '';
        } else return null;
    }
    if (descriptor) return null;

    // Without a sign, precipitation is moderate; fog, for example, has no intensity
    const isModerate = showModerate && !prefix && phenomena.some((code) => hasText('weather.moderate.' + code));
    const level = prefix === '-' ? 'light' : prefix === '+' ? 'heavy' : isModerate ? 'moderate' : null;
    const name = (code) => t('weather.' + code);
    // Many languages inflect the intensity, so most combinations are texts of their own
    const withIntensity = (code) => {
        const key = 'weather.' + level + '.' + code;
        if (hasText(key)) return t(key);
        return level === 'light' || level === 'heavy' ? t('weather.' + level, { weather: name(code) }) : name(code);
    };

    let text = '';
    if (showers && phenomena.length) {
        const key = 'weather.' + level + '.SH' + phenomena.join('');
        text = hasText(key) ? t(key) : t('weather.showersOf', { showers: withIntensity('SH'), weather: joinWords(phenomena.map(name)) });
    } else if (showers) {
        text = withIntensity('SH');
    } else if (phenomena.length) {
        text = joinWords([withIntensity(phenomena[0]), ...phenomena.slice(1).map(name)]);
    }
    // The intensity belongs to the precipitation, not to the thunderstorm
    if (thunderstorm) text = text ? t('weather.thunderstormWith', { weather: text }) : withIntensity('TS');
    if (prefix === 'VC') text = t('weather.vicinity', { weather: text });
    if (prefix === 'RE') text = t('weather.recent', { weather: text });
    return text;
}

// Cloud group such as "BKN014CB", or null for all other groups
function describeClouds(group) {
    // Amount or height may be missing ("BKN///CB", "//////CB"), which only matters for these cloud types
    const match = group.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?/) || group.match(/^(FEW|SCT|BKN|OVC|\/{3})(\d{3}|\/{3})(CB|TCU)$/);
    if (!match) return null;
    if (match[1] === 'VV') return t('cloud.VV', { height: Number(match[2]) * 100 });
    const clouds = t(match[1] === '///' ? 'cloud.unknownAmount' : 'cloud.' + match[1]);
    const text = match[2] === '///' ? t('cloud.atUnknown', { clouds }) : t('cloud.at', { clouds, height: Number(match[2]) * 100 });
    return match[3] ? text + ', ' + t('cloud.' + match[3]) : text;
}

// Runway visual range such as "R17L/2600FT", "R01L/0600V1000FT" or "R25/M0300N", or null for all other groups
function describeRunwayVisualRange(group) {
    const match = group.match(/^R(\d\d[LCR]?)\/([MP]?)(\d{4})(?:V([MP]?)(\d{4}))?(FT)?(?:\/?([UDN]))?$/);
    if (!match) return null;
    const limit = (prefix, value) => (prefix === 'M' ? '< ' : prefix === 'P' ? '> ' : '') + Number(value);
    const unit = match[6] ? 'ft' : 'm';
    const range = match[5]
        ? t('rvr.variable', { from: limit(match[2], match[3]), to: limit(match[4], match[5]), unit })
        : limit(match[2], match[3]) + ' ' + unit;
    const text = t('rvr.range', { runway: match[1], range });
    return match[7] ? text + ', ' + t('rvr.' + match[7]) : text;
}

// Weather, clouds, runway visual range and fixed codes, or null for all other groups
function describeWeather(group) {
    // At mountain stations, "///" is a layer below the station
    const noHeight = group.match(/^(FEW|SCT|BKN|OVC)\/\/\/$/);
    if (noHeight) return t('cloud.noHeight', { clouds: t('cloud.' + noHeight[1]) });
    if (hasText('fixed.' + group)) return t('fixed.' + group);
    return describeClouds(group) || describeRunwayVisualRange(group) || describeCondition(group);
}

// A group of a trend forecast; unknown ones are shown as they are
function describeTrendGroup(group) {
    const time = group.match(/^(FM|TL|AT)(\d\d)(\d\d)$/);
    if (time) return t('trend.' + time[1], { time: time[2] + ':' + time[3] + 'Z' });
    const weather = describeWeather(group);
    if (weather) return weather;
    const wind = group.match(/^(\d{3}|VRB)P?(\d+)(?:GP?(\d+))?(KT|MPS|KMH)$/);
    if (wind) {
        return t('trend.wind', { wind: formatWind({
            degrees: wind[1] === 'VRB' ? 'VRB' : Number(wind[1]),
            speed: toKnots(wind[2], wind[4]),
            gusts: wind[3] ? toKnots(wind[3], wind[4]) : null,
        }) });
    }
    if (/^\d{4}$/.test(group)) return t('trend.visibility', { visibility: group === '9999' ? '>= 10 km' : Number(group) + ' m' });
    if (/^\d+(\/\d+)?SM$/.test(group)) return t('trend.visibility', { visibility: group.replace('SM', ' SM') });
    return group;
}

// Returns pairs of code and meaning. "observed" is the current weather in the order of the report,
// "supplementary" are recent weather and trend forecast. For the remarks see describeRemarks().
function describeMetar(metarString) {
    const observed = [];
    const supplementary = [];
    let trend = null;
    const endTrend = () => {
        if (trend) supplementary.push([trend.code, t('trend.' + trend.code, { groups: trend.groups.map(describeTrendGroup).join('; ') })]);
        trend = null;
    };

    const [report] = metarString.trim().split(/\s+RMK(?:\s+|$)/);
    for (const group of report.replace(/^(METAR|SPECI)\s+/, '').replace(/^COR\s+/, '').split(/\s+/).slice(1)) {
        if (group === 'TEMPO' || group === 'BECMG') {
            endTrend();
            trend = { code: group, groups: [] };
        } else if (group === 'NOSIG') {
            endTrend();
            supplementary.push([group, t('trend.NOSIG')]);
        } else if (trend) {
            trend.groups.push(group);
        } else {
            const text = describeWeather(group);
            if (text) (/^RE/.test(group) ? supplementary : observed).push([group, capitalize(text)]);
        }
    }
    endTrend();
    return { observed, supplementary };
}

// Plain text for the remarks (everything after "RMK"), e.g. "PK WND 28045/15" -> "Peak wind 280° / 45 kt at 19:15Z",
// taken over from the EFB app xMetarEFB. Source: FAA-H-8083-28A, Aviation Weather Handbook, 24.4.3.12 to 24.4.3.14.
// The additive data, which the handbook only lists, follow the Federal Meteorological Handbook No. 1.
const DIRECTION = '(?:NE|NW|SE|SW|N|E|S|W)';
const PLACE = `(?:OHD|VC|DSNT|ALQDS|(?:\\d+ )?${DIRECTION}(?:-${DIRECTION})*)(?![A-Z0-9])`;
// One or more places, e.g. "DSNT NE AND S-W"
const PLACES = `${PLACE}(?: (?:AND )?${PLACE})*`;
const MOVEMENT = `(?: MOV (${DIRECTION}(?:-${DIRECTION})*|LTL))?`;
const MILES = "M?(?:\\d+ \\d+/\\d+|\\d+/\\d+|\\d+)";
const RUNWAY = "RWY ?\\d\\d[LCR]?";
const COVER = 'FEW|SCT|BKN|OVC';
const EIGHTHS = { FEW: '1-2/8', SCT: '3-4/8', BKN: '5-7/8', OVC: '8/8' };

const remarkText = (key, values) => t('remark.' + key, values);

// "NE-S" -> "northeast to south"
const describeDirection = (code) => code.split('-').map((d) => remarkText(`direction.${d}`)).join(` ${remarkText('to')} `);

function describePlaces(places) {
    const parts = [];
    let directions = [];
    const endDirections = () => {
        if (directions.length)
            parts.push(joinWords(directions));
        directions = [];
    };
    for (const place of places.match(new RegExp(PLACE, 'g')) || []) {
        const [, miles, direction] = place.match(/^(?:(\d+) )?([NESW]+(?:-[NESW]+)*)$/) || [];
        if (direction) {
            directions.push(miles ? remarkText('miles', { miles, direction: describeDirection(direction) }) : describeDirection(direction));
        }
        else {
            endDirections();
            parts.push(remarkText(`place.${place}`));
        }
    }
    endDirections();
    return parts.join(', ');
}

const describeMovement = (direction) => direction === 'LTL' ? remarkText('movingLittle') : remarkText('moving', { direction: describeDirection(direction) });

// Minutes past the hour of the observation, or hours and minutes
function describeTime(time, { hour }) {
    if (time === 'MM')
        return remarkText('timeUnknown');
    return time.length === 4 ? `${time.slice(0, 2)}:${time.slice(2)}Z` : `${hour}:${time}Z`;
}

// "B05E30" -> "began 19:05Z, ended 19:30Z". An event without a time has the one of the next event, here given as fallback
const describeEvents = (events, station, fallback = 'MM') => (events.match(/[BE](?:\d{4}|\d\d|MM)?/g) || [])
    .map((event) => remarkText(event.charAt(0) === 'B' ? 'began' : 'ended', { time: describeTime(event.slice(1) || fallback, station) }))
    .join(', ');

// "RAB05E30SNB20" -> one row each for rain and snow, or null if it is something else
function describeBeginEnd(code, station) {
    const rows = [];
    let rest = code;
    while (rest) {
        const match = rest.match(/^((?:[A-Z]{2})+?)((?:[BE](?:\d{4}|\d\d|MM)?)+)/);
        const weather = match && describeCondition(match[1], false);
        if (!match || !weather)
            return null;
        rest = rest.slice(match[0].length);
        const next = rest.match(/\d{4}|\d\d/);
        rows.push([match[0], remarkText('weather', { weather, details: describeEvents(match[2], station, next ? next[0] : 'MM') })]);
    }
    return rows;
}

const tenths = (sign, digits) => ((sign === '1' ? -1 : 1) * Number(digits)) / 10;

function describeTemperature(sign, digits) {
    const celsius = tenths(sign, digits);
    return `${celsius.toFixed(1)}°C (${Math.round(celsius * 1.8 + 32)}°F)`;
}

// Hundredths of an inch, as in "P0009"
function describeAmount(digits) {
    if (/\//.test(digits))
        return remarkText('amountUnknown');
    const inches = Number(digits) / 100;
    return inches ? `${inches.toFixed(2)} in (${(inches * 25.4).toFixed(1)} mm)` : remarkText('trace');
}

const describeInches = (inches) => `${inches} in (${Math.round(inches * 2.54)} cm)`;

// "1 3/4" -> 1.75
const parseFraction = (value) => value.split(' ').reduce((sum, part) => sum + Number(part.split('/')[0]) / Number(part.split('/')[1] || 1), 0);

const describeMiles = (miles) => `${miles.replace('M', '< ')} SM`;

const describeSite = (site) => (/^RWY/.test(site) ? remarkText('runway', { runway: site.replace(/^RWY ?/, '') }) : describePlaces(site));

const describeCover = (code) => t('cloud.' + code);

// The first digits are missing, so take the pressure that is nearer to the QNH
function describeSeaLevelPressure(digits, { qnhHpa }) {
    const low = 900 + Number(digits) / 10;
    const isHigh = qnhHpa === null ? low < 950 : Math.abs(low + 100 - qnhHpa) < Math.abs(low - qnhHpa);
    return remarkText('seaLevelPressure', { pressure: (isHigh ? low + 100 : low).toFixed(1) });
}

const simple = (key) => () => remarkText(key);

// In the order of the handbook. Patterns must match whole groups from the start of the remaining remarks
const RULES = [
    [new RegExp(`^(TORNADO|FUNNEL CLOUD|WATERSPOUT|DUST DEVIL)(?: ((?:[BE](?:\\d{4}|\\d\\d))+))?(?: (${PLACES}))?${MOVEMENT}`), (m, station) => {
            const details = [m[2] && describeEvents(m[2], station), m[3] && describePlaces(m[3]), m[4] && describeMovement(m[4])].filter(Boolean);
            const weather = remarkText(m[1].replace(' ', ''));
            return details.length ? remarkText('weather', { weather, details: details.join(', ') }) : weather;
        }],
    // Some stations write a zero instead of the letter O; "AO2A" is augmented by an observer.
    [/^A[O0]([12])(A?)/, (m) => remarkText(`station${m[1]}`) + (m[2] ? `, ${remarkText('augmented')}` : '')],
    [/^PK WND (\d{3})(\d{2,3})\/(\d{4}|\d\d)/, (m, station) => remarkText('peakWind', {
            wind: formatWind({ degrees: Number(m[1]), speed: Number(m[2]), gusts: null, from: null, to: null }),
            time: describeTime(m[3], station),
        })],
    [/^WSHFT (\d{4}|\d\d)( FROPA)?/, (m, station) => remarkText(m[2] ? 'windShiftFront' : 'windShift', { time: describeTime(m[1], station) })],
    [new RegExp(`^(TWR|SFC) VIS (${MILES})`), (m) => remarkText(`visibility${m[1]}`, { visibility: describeMiles(m[2]) })],
    [new RegExp(`^VIS (${MILES})V(${MILES})`), (m) => remarkText('visibilityVariable', { from: describeMiles(m[1]), to: describeMiles(m[2]) })],
    [new RegExp(`^VIS (${DIRECTION}(?:-${DIRECTION})*) (${MILES})`), (m) => remarkText('visibilityAt', { place: describeDirection(m[1]), visibility: describeMiles(m[2]) })],
    [new RegExp(`^VIS (${MILES}) (${RUNWAY})`), (m) => remarkText('visibilityAt', { place: describeSite(m[2]), visibility: describeMiles(m[1]) })],
    [new RegExp(`^(?:(OCNL|FRQ|CONS) )?LTG((?:CG|IC|CC|CA)*)(?: (${PLACES}))?${MOVEMENT}`), (m) => {
            const details = [m[1] && remarkText(`lightning.${m[1]}`), ...(m[2].match(/../g) || []).map((type) => remarkText(`lightning.${type}`)),
                m[3] && describePlaces(m[3]), m[4] && describeMovement(m[4])].filter(Boolean);
            return details.length ? remarkText('weather', { weather: remarkText('lightning'), details: details.join(', ') }) : remarkText('lightning');
        }],
    [/^\S+/, (m, station) => describeBeginEnd(m[0], station)],
    [new RegExp(`^(TS|CB|TCU|CBMAM|ACSL|SCSL|CCSL|VIRGA|(?:VC)?(?:SH|TS|FG|PO|BL..|SS|DS))(?: (${PLACES}))?${MOVEMENT}`), (m) => {
            const isCloud = hasText(`remark.cloud.${m[1]}`);
            const weather = isCloud ? remarkText(`cloud.${m[1]}`) : describeCondition(m[1], false);
            const details = [m[2] && describePlaces(m[2]), m[3] && describeMovement(m[3])].filter(Boolean);
            if (!weather || (!details.length && m[1] !== 'VIRGA'))
                return null;
            return details.length ? remarkText('weather', { weather, details: details.join(', ') }) : weather;
        }],
    [new RegExp(`^GR (LESS THAN )?(${MILES})(?: IN)?`), (m) => remarkText(m[1] ? 'hailSmaller' : 'hail', { size: `${m[2]} in (${(parseFraction(m[2]) * 2.54).toFixed(1)} cm)` })],
    [/^CIG (\d{3})V(\d{3})/, (m) => remarkText('ceilingVariable', { from: Number(m[1]) * 100, to: Number(m[2]) * 100 })],
    [new RegExp(`^CIG (\\d{3}) (${RUNWAY}|${PLACES})`), (m) => remarkText('ceilingAt', { place: describeSite(m[2]), height: Number(m[1]) * 100 })],
    [new RegExp(`^([A-Z]{2}|[A-Z]{4}) (${COVER})(\\d{3})`), (m) => {
            const weather = describeCondition(m[1], false);
            if (!weather)
                return null;
            const height = Number(m[3]) * 100;
            return remarkText(height ? 'obscurationAloft' : 'obscuration', { weather, eighths: EIGHTHS[m[2]], height });
        }],
    [new RegExp(`^(${COVER})(\\d{3})? V (${COVER})(?:\\d{3})?`), (m) => {
            const clouds = { from: describeCover(m[1]), to: describeCover(m[3]) };
            return m[2] ? remarkText('skyVariableAt', Object.assign(Object.assign({}, clouds), { height: Number(m[2]) * 100 })) : remarkText('skyVariable', clouds);
        }],
    [/^PRESRR/, simple('pressureRising')],
    [/^PRESFR/, simple('pressureFalling')],
    [/^SLP(\d{3})/, (m, station) => describeSeaLevelPressure(m[1], station)],
    [/^SLP(?:NO|\/\/\/)/, simple('seaLevelPressureMissing')],
    [/^ACFT MSHP/, simple('mishap')],
    [/^NOSPECI/, simple('noSpeci')],
    [/^SNINCR (\d+)\/(\d+)/, (m) => remarkText('snowIncreasing', { increase: describeInches(Number(m[1])), depth: describeInches(Number(m[2])) })],
    [/^T([01])(\d{3})(?:([01])(\d{3})|\/{4})?/, (m) => m[4]
            ? remarkText('temperatureDew', { temperature: describeTemperature(m[1], m[2]), dew: describeTemperature(m[3], m[4]) })
            : remarkText('temperature', { temperature: describeTemperature(m[1], m[2]) })],
    [/^(RVRNO|PWINO|PNO|FZRANO|TSNO)/, (m) => remarkText(`sensor.${m[1]}`)],
    [new RegExp(`^(VISNO|CHINO)(?: (${RUNWAY}|${PLACES}))?`), (m) => remarkText(`sensor.${m[1]}`) + (m[2] ? ` (${describeSite(m[2])})` : '')],
    [/^\$/, simple('maintenance')],
];

// Pressure tendency and cloud types: groups that North American stations have in common
const NORTH_AMERICAN_RULES = [
    [/^5([0-8])(\d{3})/, (m) => {
            if (m[2] === '999')
                return null;
            const change = Number(m[2]) / 10;
            return remarkText('pressureChange', { change: `${change && m[1] !== '4' ? (Number(m[1]) < 4 ? '+' : '-') : ''}${change.toFixed(1)}` });
        }],
    [/^8\/([\d/])([\d/])([\d/])/, (m) => remarkText('cloudTypes', { low: m[1], middle: m[2], high: m[3] })],
];

// Additive data in inches and degrees, as only US stations report them
const US_RULES = [
    [/^P(\d{4}|\/{4})/, (m) => remarkText('precipitationHour', { amount: describeAmount(m[1]) })],
    [/^6(\d{4}|\/{4})/, (m, { hour, minute }) => {
            // Six hours at 00, 06, 12 and 18 UTC, else three. The report is made some minutes before the hour.
            const reportHour = Number(hour) + (minute >= 40 ? 1 : 0);
            return remarkText('precipitation', { hours: reportHour % 6 === 0 ? 6 : 3, amount: describeAmount(m[1]) });
        }],
    [/^7(\d{4}|\/{4})/, (m) => remarkText('precipitation', { hours: 24, amount: describeAmount(m[1]) })],
    [/^I([136])(\d{3}|\/{3})/, (m) => remarkText('ice', { hours: m[1], amount: describeAmount(m[2]) })],
    [/^4\/(\d{3})/, (m) => remarkText('snowDepth', { depth: describeInches(Number(m[1])) })],
    [/^933(\d{3})/, (m) => remarkText('snowWater', { amount: `${(Number(m[1]) / 10).toFixed(1)} in (${Math.round(Number(m[1]) * 2.54)} mm)` })],
    [/^98(\d{3})/, (m) => remarkText('sunshine', { minutes: Number(m[1]) })],
    [/^4([01])(\d{3})([01])(\d{3})/, (m) => remarkText('temperatureDay', { max: describeTemperature(m[1], m[2]), min: describeTemperature(m[3], m[4]) })],
    [/^1([01])(\d{3})/, (m) => remarkText('temperatureMax', { temperature: describeTemperature(m[1], m[2]) })],
    [/^2([01])(\d{3})/, (m) => remarkText('temperatureMin', { temperature: describeTemperature(m[1], m[2]) })],
];

// Pairs of code and meaning, in the order of the report. Unknown remarks have the code "RMK" and their own text
function describeRemarks(raw) {
    const [report, ...remarks] = raw.trim().split(/\s+RMK(?:\s+|$)/);
    let rest = remarks.join(' ').replace(/[;=]+(?=\s|$)/g, '').replace(/\s+/g, ' ').trim();
    const { icao, time, press } = parse_metar(report);
    const station = { hour: time ? pad2(time.getUTCHours()) : '--', minute: time ? time.getUTCMinutes() : 0, qnhHpa: press ? press.hpa : null };
    const rules = [
        ...RULES,
        ...(/^[KPTCM]/.test(icao) ? NORTH_AMERICAN_RULES : []),
        ...(/^(?:K|P|T[IJ])/.test(icao) ? US_RULES : []),
    ];
    const rows = [];
    let unknown = [];
    const endUnknown = () => {
        if (unknown.length)
            rows.push(['RMK', unknown.join(' ')]);
        unknown = [];
    };
    const describeNext = () => {
        for (const [pattern, describe] of rules) {
            const match = rest.match(pattern);
            if (!match || !/^(?: |$)/.test(rest.slice(match[0].length)))
                continue;
            const result = describe(match, station);
            if (result)
                return { length: match[0].length, rows: typeof result === 'string' ? [[match[0], result]] : result };
        }
        return null;
    };
    while (rest) {
        const found = describeNext();
        if (found) {
            endUnknown();
            found.rows.forEach(([code, meaning]) => rows.push([code, capitalize(meaning)]));
            rest = rest.slice(found.length).trim();
        }
        else {
            const [word] = rest.split(' ');
            unknown.push(word);
            rest = rest.slice(word.length).trim();
        }
    }
    endUnknown();
    return rows;
}

function formatWind(wind) {
    if (wind.speed === 0 && !wind.gusts) return t('wind.calm');
    let text = (wind.degrees === 'VRB' ? t('wind.variable') : pad3(wind.degrees) + '°') + ' / ' + wind.speed + ' kt';
    if (wind.gusts) text += ', ' + t('wind.gusts', { speed: wind.gusts });
    if (wind.from != null && wind.to != null) text += ' (' + pad3(wind.from) + '°–' + pad3(wind.to) + '°)';
    return text;
}

function formatCloud(layer) {
    return [layer.code === '///' ? '' : layer.code, layer.type, layer.height === null ? t('cloud.heightUnknown') : layer.height + ' ft']
        .filter(Boolean).join(' ');
}

// Returns the rows of the details table as [label, value]
function getDetails(metar, airport, widgetStore) {
    const rows = [];
    if (metar.time) {
        rows.push([t('label.observed'), t('value.observed', {
            time: pad2(metar.time.getUTCHours()) + ':' + pad2(metar.time.getUTCMinutes()) + 'Z',
            day: metar.time.getUTCDate(),
        })]);
    }
    if (metar.wind) rows.push([t('label.wind'), capitalize(formatWind(metar.wind))]);
    if (metar.visibility) rows.push([t('label.visibility'), formatVisibility(metar.visibility)]);
    if (metar.clouds.length > 0) rows.push([t('label.clouds'), metar.clouds.map(formatCloud).join(', ')]);
    if (metar.temp) {
        const unit = widgetStore.tempInCelsius ? 'c' : 'f';
        const degrees = (value) => Math.round(value[unit]) + '°' + unit.toUpperCase();
        const { temp, dew } = metar.temp;
        rows.push([t('label.temperature'), degrees(temp) + (dew ? ' / ' + degrees(dew) : '')]);
        if (dew) rows.push([t('label.humidity'), calcRelativeHumidity(temp.c, dew.c) + ' %']);
    }
    if (metar.press) {
        rows.push([t('label.qnh'), widgetStore.qnhInHpa ? Math.round(metar.press.hpa) + ' hPa' : metar.press.inhg.toFixed(2) + ' inHg']);
    }
    if (airport && airport.altitude != null) {
        const elevationFt = meters2feet(airport.altitude);
        rows.push([t('label.elevation'), Math.round(elevationFt) + ' ft']);
        if (widgetStore.showDA && metar.press && metar.temp) {
            rows.push([t('label.densityAltitude'), Math.round(calculateDensityAltitude(elevationFt, metar.press.hpa, metar.temp.temp.c)) + ' ft']);
        }
    }
    return rows;
}

// Appends [label, value] rows to the content of a section
function appendRows(content, rows) {
    for (const row of rows) {
        const row_el = document.createElement('div');
        row_el.className = 'xmetar-row';
        ['xmetar-label', 'xmetar-value'].forEach((className, index) => {
            const cell = document.createElement('div');
            cell.className = className;
            cell.textContent = row[index];
            row_el.appendChild(cell);
        });
        content.appendChild(row_el);
    }
}

// Fills an element with [label, value] rows
function fillTable(table, rows) {
    table.innerHTML = '';
    appendRows(table, rows);
}

// Fills the details table. Its buttons show the current setting and switch to the other one.
function renderDetails() {
    const { tempInCelsius, qnhInHpa, showDA } = this.widgetStore;
    fillTable(this.details_el.querySelector('.xmetar-table'), getDetails(this.metar, this.airport, this.widgetStore));
    this.details_el.querySelector('#Ape42_xmetar_temp_unit').textContent = tempInCelsius ? '°C' : '°F';
    this.details_el.querySelector('#Ape42_xmetar_qnh_unit').textContent = qnhInHpa ? 'hPa' : 'inHg';
    this.details_el.querySelector('#Ape42_xmetar_da').textContent = t(showDA ? 'button.densityAltitudeOn' : 'button.densityAltitudeOff');
}

// Fills the METAR section with the explanation of the report
function fillMetarSection(section, metarString) {
    const { observed, supplementary } = describeMetar(metarString);
    const content = section.querySelector('.xmetar-content');
    content.innerHTML = '';
    const appendGroup = (title, rows) => {
        if (rows.length === 0) return;
        const heading = document.createElement('div');
        heading.className = 'xmetar-heading';
        heading.textContent = title;
        content.appendChild(heading);
        appendRows(content, rows);
    };
    appendGroup(t('heading.current'), observed.length > 0 ? observed : [['', t('details.none')]]);
    appendGroup(t('heading.supplementary'), supplementary);
    appendGroup(t('heading.remarks'), describeRemarks(metarString));
}

// HUD mode: the content of the sections has no background, so that the widget hides less of the view
function setHud(hud) {
    this.widgetStore.hud = hud;
    if (hud) {
        this.host_el.classList.add('hud');
    } else {
        this.host_el.classList.remove('hud');
    }
    if (this.ctx) doRender.call(this); // the diagram has outlines in HUD mode
}

function setSectionOpen(section, open) {
    if (open) {
        section.classList.add('open');
    } else {
        section.classList.remove('open');
    }
}

function showBadge(badge, category) {
    badge.textContent = category[0];
    badge.style.backgroundColor = category[1][0];
    badge.style.color = category[1][1];
}

// Fills everything outside the canvas
function renderHtml() {
    const airport = this.airport;
    const title = airport ? `${airport.icao} ${airport.name}` : t('widget.inAir');
    const name = airport && this.mode == metar_mode.position ? t('title.near', { airport: title }) : title;
    this.host_el.querySelector('#Ape42_xmetar_airport_name').textContent = name;
    showBadge(this.host_el.querySelector('#Ape42_xmetar_flight_category'), getFlightCategory(this.metar));
    showBadge(this.host_el.querySelector('#Ape42_xmetar_colour_state'), getColourState(this.metar));

    fillMetarSection(this.metar_el, this.metar_string);
    renderDetails.call(this);
    const frequencies = getFrequencies(airport);
    fillTable(this.frequencies_el.querySelector('.xmetar-content'), frequencies);
    this.frequencies_el.style.display = frequencies.length > 0 ? '' : 'none';
}

function doRender() {
    if (!this.ctx) {
        console.error('xMETAR: No canvas context for rendering');
        return;
    }

    // Clear canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (this.metar) renderHtml.call(this);

    const left = 5;
    const top = (canvasHeight - mapSize) / 2;
    this.ctx.fillStyle = '#004000';
    this.ctx.fillRect(left, top, mapSize, mapSize);

    if (this.metar) {
        const strips = this.airport ? layoutRunways(this.airport.runways, mapSize) : [];
        drawRunways(this.ctx, left, top, strips);
        if (this.airport && this.airport.airportClass === 4) { // heliport only
            drawHelipad(this.ctx, left + mapSize / 2, top + mapSize / 2);
        }
        if (this.metar.wind) {
            const place = findFreePlace(strips, mapSize, WIND_WIDTH, WIND_HEIGHT);
            drawWind(this.ctx, left + place.x, top + place.y, this.metar.wind);
        }
        drawClouds(this.ctx, 288, 240, 150, 215, this.metar, this.widgetStore.hud);
    }
}

// Handles clicks on the buttons and on the headers, which show or hide their section.
// The widget is moved with the METAR text only (data-dragarea), so a click here can't move it by accident.
function initClicks() {
    const toggleSection = (section, setting) => {
        this.widgetStore[setting] = !this.widgetStore[setting];
        setSectionOpen(section, this.widgetStore[setting]);
    };
    const switchSetting = (setting) => {
        applySetting.call(this, setting, !this.widgetStore[setting]);
        defineSettings();
    };

    const controls = [
        ['#Ape42_xmetar_close', () => setActive.call(this, false)],
        ['#Ape42_xmetar_hud', () => setHud.call(this, !this.widgetStore.hud)],
        ['#Ape42_xmetar_temp_unit', () => switchSetting('tempInCelsius')],
        ['#Ape42_xmetar_qnh_unit', () => switchSetting('qnhInHpa')],
        ['#Ape42_xmetar_da', () => switchSetting('showDA')],
        ['#Ape42_xmetar_metar_toggle', () => toggleSection(this.metar_el, 'metarOpen')],
        ['#Ape42_xmetar_details .xmetar-header', () => toggleSection(this.details_el, 'detailsOpen')],
        ['#Ape42_xmetar_frequencies .xmetar-header', () => toggleSection(this.frequencies_el, 'frequenciesOpen')],
    ].map(([selector, action]) => ({ element: this.host_el.querySelector(selector), action }));

    // Flow doesn't always deliver the clicked element as e.target, so find it by coordinates
    const findControl = (e) => controls.find(({ element }) => {
        const r = element.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });

    // The mouse must go down and up on the same control, so moving the widget never triggers one
    let pressed;
    this.host_el.addEventListener('mousedown', (e) => {
        pressed = findControl(e);
    }, true);

    this.host_el.addEventListener('click', (e) => {
        if (!pressed || findControl(e) !== pressed) return;
        pressed.action();
        this.$api.datastore.export(this.widgetStore);
    });
}

html_created(el => {
    this.host_el = el.querySelector('#Ape42_xmetar');
    this.canvas = el.querySelector('#Ape42_xmetar_canvas');
    this.metar_line = el.querySelector('#Ape42_xmetar_container');
    this.metar_el = el.querySelector('#Ape42_xmetar_metar');
    this.details_el = el.querySelector('#Ape42_xmetar_details');
    this.frequencies_el = el.querySelector('#Ape42_xmetar_frequencies');
    el.querySelector('#Ape42_xmetar_version').textContent = 'v' + VERSION;

    showLiveWeather.call(this, this.widgetStore.isLiveWeather);
    setSectionOpen(this.metar_el, this.widgetStore.metarOpen);
    setSectionOpen(this.details_el, this.widgetStore.detailsOpen);
    setSectionOpen(this.frequencies_el, this.widgetStore.frequenciesOpen);
    this.frequencies_el.style.display = 'none'; // until an airport with frequencies is loaded
    applyLanguage.call(this);
    setHud.call(this, this.widgetStore.hud);
    initClicks.call(this);

    if (!this.canvas) {
        console.error('xMETAR: Canvas not found');
        return;
    }
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
        console.error('xMETAR: Canvas context not found');
        return;
    }

    // HiDPI scaling
    try {
        const dpr = this.host_el.devicePixelRatio || 1;
        this.canvas.width = Math.round(canvasWidth * dpr);
        this.canvas.height = Math.round(canvasHeight * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        debug_on && console.log(`xMETAR: Set HiDPI scaling with DPR=${dpr}`);
    } catch (e) {
        debug_on && console.error('xMETAR: Error setting HiDPI scaling: ' + e);
    }

    debug_on && console.log('xMETAR: Canvas context initialized');
    doRender.call(this);
});