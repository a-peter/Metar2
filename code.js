// Shown in the widget. The release build replaces it with the version of the Git tag.
const VERSION = '2.1.0';
// Author: Ape42
// Description: Metar2 widget for Flow Pro - displays METAR information for a given ICAO code including wind and cloud diagram.
// Usage: Type "metar2 &lt;ICAO&gt;" in Flow Pro search to get METAR information for the given ICAO code.
//        Type "metar2 id <Pilot ID>" once and "metar2 sb" to load the latest SimBrief flight plan.
//        Type "metar2 -" to clear the widget display.
// Note: Copies the METAR string to clipboard when executed.
// Note: METAR parsing adapted from https://github.com/fboes/metar-parser Copyright (c) 2019 Frank Boës

// Global variables
const debug_on = false;
let metar2_result = null;
let guid = 'df8f1874-245e-44b6-b017-0a69eeb5c231'
let metar2_result_uid = 'metar2_result_uid';
const prefixes = ['metar2', 'm2'];

// Widget data
const metar_mode = { airport: 0, position: 1 };
this.airport = null;
this.metar = null;
this.metar_string = null;
this.mode = metar_mode.airport;
this.taf = null;
this.taf_request = 0;
this.flight = null; // the flight plan stays the same until the user loads another one
this.flight_request = 0;
this.flight_loading = false;
this.flight_notice = null;
this.flight_weather_request = 0;
this.flight_weather_time = 0; // when the flight categories were determined
this.entering_pilot_id = false;
this.weather_tab = 'metar'; // where the weather of an airport of the flight plan is shown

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
this.taf_el = null;
this.flight_el = null;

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
    tab: 'metar', // or 'taf' or 'flight'
    pilotId: '', // SimBrief's number of the user
    english: false,
};
this.$api.datastore.import(this.widgetStore);
this.widgetStore.active = false; // Always start hidden — METAR data is not persisted between sessions

// All texts. Keys and words are those of the EFB app METAR, except for "widget", "search", "summary" and "setting".
// English is the template: it defines all keys and stands in for missing translations.
const TEXTS = {
    en: {
        'button.densityAltitudeOn': 'DA on',
        'button.densityAltitudeOff': 'DA off',
        'button.loadPlan': 'Load flight plan',
        'button.changePilotId': 'Change Pilot ID',
        'button.deletePilotId': 'Delete',
        'status.noAirport': 'No airport found for ICAO code {ident}.',
        'status.otherStation': 'No METAR for {ident}, using {station}.',
        'status.positionStation': 'METAR for current position, using {station}.',
        'status.noNearby': 'No nearby airports with runways of at least {length} ft.',
        'status.loadingPlan': 'Loading flight plan ...',
        'status.invalidPilotId': 'The Pilot ID consists of digits only.',
        'status.unknownPilotId': 'SimBrief does not know this Pilot ID.',
        'status.noFlightPlan': 'No flight plan found at SimBrief.',
        'status.noConnection': 'SimBrief cannot be reached.',
        'status.loadingTaf': 'Loading TAF ...',
        'status.noTaf': 'No valid TAF available.',
        'status.otherTafStation': 'No valid TAF for {ident}, using {station}.',
        'status.positionTafStation': 'TAF for current position, using {station}.',
        'title.near': 'Near {airport}',
        'heading.current': 'Current weather',
        'heading.supplementary': 'Supplementary information',
        'heading.remarks': 'Remarks',
        'heading.frequencies': 'Frequencies',
        'heading.details': 'Details',
        'details.none': 'No weather or clouds reported',
        'flight.enterPilotId': 'Enter your SimBrief Pilot ID once. You find it on simbrief.com in the account settings.',
        'label.observed': 'Observed',
        'label.wind': 'Wind',
        'label.visibility': 'Visibility',
        'label.clouds': 'Clouds',
        'label.temperature': 'Temp / Dew',
        'label.humidity': 'Humidity',
        'label.qnh': 'QNH',
        'label.elevation': 'Elevation',
        'label.densityAltitude': 'Density alt.',
        'label.conditions': 'Conditions',
        'label.issued': 'Issued',
        'label.valid': 'Valid until',
        'label.tempMax': 'Max. temp.',
        'label.tempMin': 'Min. temp.',
        'label.windShear': 'Wind shear',
        'label.origin': 'Departure',
        'label.destination': 'Destination',
        'label.alternate': 'Alternate',
        'label.flight': 'Flight',
        'label.aircraft': 'Aircraft',
        'label.distance': 'Distance',
        'label.flightTime': 'Flight time',
        'label.cruise': 'Cruise alt.',
        'label.blockFuel': 'Block fuel',
        'label.created': 'Created',
        'label.route': 'Route',
        'label.plannedRunway': 'Planned runway',
        'value.observed': '{time} (day {day})',
        'value.windShear': '{wind} at {height} ft',
        'taf.today': 'Today (day {day}, UTC)',
        'taf.tomorrow': 'Tomorrow (day {day}, UTC)',
        'taf.day': 'Day {day} (UTC)',
        'taf.now': 'Now',
        'taf.arrival': 'Arrival {time}',
        'taf.changing': 'gradually until {time}',
        'taf.temporary': 'temporarily',
        'taf.probability': '{probability} % probability',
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
        'warning.preset': 'Preset "{name}" is active, the METAR shows real weather.',
        'warning.presetTaf': 'Preset "{name}" is active, the TAF forecasts real weather.',
        'warning.oldPlan': 'Planned departure was {departure}. Runways, weather and alternate may be outdated. Please update the flight in SimBrief.',
        'widget.inAir': 'In Air',
        'search.icao': 'Enter ICAO code to get METAR information',
        'search.position': 'Get METAR close to current aircraft position',
        'search.nearby': 'List nearby airports with distance and bearing',
        'search.showHide': 'Shows, hides or toggles the Metar2 widget',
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
        'button.loadPlan': 'Flugplan laden',
        'button.changePilotId': 'Pilot ID ändern',
        'button.deletePilotId': 'Löschen',
        'status.noAirport': 'Kein Flughafen mit dem ICAO-Code {ident} gefunden.',
        'status.otherStation': 'Kein METAR für {ident}, verwende {station}.',
        'status.positionStation': 'METAR für die aktuelle Position, verwende {station}.',
        'status.noNearby': 'Keine Flughäfen in der Umgebung mit Pisten ab {length} ft.',
        'status.loadingPlan': 'Flugplan wird geladen ...',
        'status.invalidPilotId': 'Die Pilot ID besteht nur aus Ziffern.',
        'status.unknownPilotId': 'SimBrief kennt diese Pilot ID nicht.',
        'status.noFlightPlan': 'Kein Flugplan bei SimBrief gefunden.',
        'status.noConnection': 'SimBrief ist nicht erreichbar.',
        'status.loadingTaf': 'TAF wird geladen ...',
        'status.noTaf': 'Kein gültiger TAF verfügbar.',
        'status.otherTafStation': 'Kein gültiger TAF für {ident}, verwende {station}.',
        'status.positionTafStation': 'TAF für aktuelle Position, verwende {station}.',
        'title.near': 'Nahe {airport}',
        'heading.current': 'Aktuelles Wetter',
        'heading.supplementary': 'Zusätzliche Informationen',
        'heading.remarks': 'Anmerkungen',
        'heading.frequencies': 'Frequenzen',
        'heading.details': 'Details',
        'details.none': 'Kein Wetter und keine Wolken gemeldet',
        'flight.enterPilotId': 'Bitte einmalig Deine SimBrief Pilot ID eingeben. Du findest sie auf simbrief.com in den Kontoeinstellungen.',
        'label.observed': 'Beobachtet',
        'label.wind': 'Wind',
        'label.visibility': 'Sicht',
        'label.clouds': 'Wolken',
        'label.temperature': 'Temp / Tau',
        'label.humidity': 'Feuchte',
        'label.qnh': 'QNH',
        'label.elevation': 'Platzhöhe',
        'label.densityAltitude': 'Dichtehöhe',
        'label.conditions': 'Wetter',
        'label.issued': 'Ausgegeben',
        'label.valid': 'Gültig bis',
        'label.tempMax': 'Höchsttemp.',
        'label.tempMin': 'Tiefsttemp.',
        'label.windShear': 'Windscherung',
        'label.origin': 'Start',
        'label.destination': 'Ziel',
        'label.alternate': 'Alternate',
        'label.flight': 'Flug',
        'label.aircraft': 'Flugzeug',
        'label.distance': 'Strecke',
        'label.flightTime': 'Flugzeit',
        'label.cruise': 'Reisehöhe',
        'label.blockFuel': 'Block Fuel',
        'label.created': 'Erstellt',
        'label.route': 'Route',
        'label.plannedRunway': 'Geplante Piste',
        'value.observed': '{time} (am {day}.)',
        'value.windShear': '{wind} in {height} ft',
        'taf.today': 'Heute (Tag {day}, UTC)',
        'taf.tomorrow': 'Morgen (Tag {day}, UTC)',
        'taf.day': 'Tag {day} (UTC)',
        'taf.now': 'Jetzt',
        'taf.arrival': 'Ankunft {time}',
        'taf.changing': 'allmählich bis {time}',
        'taf.temporary': 'zeitweise',
        'taf.probability': '{probability} % Wahrscheinlichkeit',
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
        'warning.preset': 'Preset „{name}“ aktiv, METAR zeigt echtes Wetter.',
        'warning.presetTaf': 'Preset „{name}“ aktiv, TAF sagt echtes Wetter voraus.',
        'warning.oldPlan': 'Geplanter Abflug war {departure}. Pisten, Wetter und Alternate können veraltet sein. Bitte den Flug in SimBrief aktualisieren.',
        'widget.inAir': 'In der Luft',
        'search.icao': 'ICAO-Code eingeben, um das METAR abzurufen',
        'search.position': 'METAR nahe der aktuellen Flugzeugposition abrufen',
        'search.nearby': 'Flughäfen in der Umgebung mit Entfernung und Richtung auflisten',
        'search.showHide': 'Blendet das Metar2-Widget ein, aus oder schaltet es um',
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
    es: {
        'button.densityAltitudeOn': 'DA sí',
        'button.densityAltitudeOff': 'DA no',
        'button.loadPlan': 'Cargar plan de vuelo',
        'button.changePilotId': 'Cambiar Pilot ID',
        'button.deletePilotId': 'Eliminar',
        'status.noAirport': 'No se encontró ningún aeropuerto con el código OACI {ident}.',
        'status.otherStation': 'No hay METAR para {ident}, se usa {station}.',
        'status.positionStation': 'METAR de la posición actual, se usa {station}.',
        'status.noNearby': 'No hay aeropuertos cercanos con pistas de al menos {length} ft.',
        'status.loadingPlan': 'Cargando plan de vuelo ...',
        'status.invalidPilotId': 'El Pilot ID solo contiene cifras.',
        'status.unknownPilotId': 'SimBrief no conoce este Pilot ID.',
        'status.noFlightPlan': 'No se encontró ningún plan de vuelo en SimBrief.',
        'status.noConnection': 'No se puede acceder a SimBrief.',
        'status.loadingTaf': 'Cargando TAF ...',
        'status.noTaf': 'No hay ningún TAF válido disponible.',
        'status.otherTafStation': 'No hay TAF válido para {ident}, se usa {station}.',
        'status.positionTafStation': 'TAF para la posición actual, se usa {station}.',
        'title.near': 'Cerca de {airport}',
        'heading.current': 'Tiempo actual',
        'heading.supplementary': 'Información adicional',
        'heading.remarks': 'Observaciones',
        'heading.frequencies': 'Frecuencias',
        'heading.details': 'Detalles',
        'details.none': 'Sin fenómenos ni nubes notificados',
        'flight.enterPilotId': 'Introduce una vez tu Pilot ID de SimBrief. Lo encontrarás en simbrief.com, en los ajustes de la cuenta.',
        'label.observed': 'Observado',
        'label.wind': 'Viento',
        'label.visibility': 'Visibilidad',
        'label.clouds': 'Nubes',
        'label.temperature': 'T / Rocío',
        'label.humidity': 'Humedad',
        'label.qnh': 'QNH',
        'label.elevation': 'Elevación',
        'label.densityAltitude': 'Alt. dens.',
        'label.conditions': 'Tiempo',
        'label.issued': 'Emitido',
        'label.valid': 'Válido hasta',
        'label.tempMax': 'Temp. máx.',
        'label.tempMin': 'Temp. mín.',
        'label.windShear': 'Cizalladura',
        'label.origin': 'Salida',
        'label.destination': 'Destino',
        'label.alternate': 'Alternativo',
        'label.flight': 'Vuelo',
        'label.aircraft': 'Avión',
        'label.distance': 'Distancia',
        'label.flightTime': 'Tiempo de vuelo',
        'label.cruise': 'Alt. crucero',
        'label.blockFuel': 'Comb. bloque',
        'label.created': 'Creado',
        'label.route': 'Ruta',
        'label.plannedRunway': 'Pista prevista',
        'value.observed': '{time} (día {day})',
        'value.windShear': '{wind} a {height} ft',
        'taf.today': 'Hoy (día {day}, UTC)',
        'taf.tomorrow': 'Mañana (día {day}, UTC)',
        'taf.day': 'Día {day} (UTC)',
        'taf.now': 'Ahora',
        'taf.arrival': 'Llegada {time}',
        'taf.changing': 'gradualmente hasta las {time}',
        'taf.temporary': 'temporalmente',
        'taf.probability': 'probabilidad del {probability} %',
        'wind.calm': 'en calma',
        'wind.variable': 'variable',
        'wind.gusts': 'ráfagas {speed} kt',
        'diagram.noWind': 'En calma',
        'diagram.cloudsAbove': 'Nubes sobre {height} ft',
        'list.and': '{list} y {last}',
        'weather.light': '{weather} (débil)',
        'weather.heavy': '{weather} (fuerte)',
        'weather.vicinity': '{weather} en las proximidades',
        'weather.recent': 'reciente: {weather}',
        'weather.thunderstormWith': 'tormenta, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'llovizna',
        'weather.RA': 'lluvia',
        'weather.SN': 'nieve',
        'weather.SG': 'cinarra',
        'weather.IC': 'cristales de hielo',
        'weather.PL': 'hielo granulado',
        'weather.GR': 'granizo',
        'weather.GS': 'granizo pequeño o nieve granulada',
        'weather.UP': 'precipitación desconocida',
        'weather.BR': 'neblina',
        'weather.FG': 'niebla',
        'weather.FU': 'humo',
        'weather.VA': 'ceniza volcánica',
        'weather.DU': 'polvo extendido',
        'weather.SA': 'arena',
        'weather.HZ': 'calima',
        'weather.PY': 'rociones',
        'weather.PO': 'remolinos de polvo o arena',
        'weather.SQ': 'turbonadas',
        'weather.FC': 'nube embudo o tornado',
        'weather.SS': 'tempestad de arena',
        'weather.DS': 'tempestad de polvo',
        'weather.SH': 'chubascos',
        'weather.TS': 'tormenta',
        'weather.MIFG': 'niebla baja',
        'weather.PRFG': 'niebla parcial',
        'weather.BCFG': 'bancos de niebla',
        'weather.FZFG': 'niebla engelante',
        'weather.FZDZ': 'llovizna engelante',
        'weather.FZRA': 'lluvia engelante',
        'weather.FZUP': 'precipitación engelante desconocida',
        'weather.DRSN': 'ventisca baja de nieve',
        'weather.DRSA': 'ventisca baja de arena',
        'weather.DRDU': 'ventisca baja de polvo',
        'weather.BLSN': 'ventisca alta de nieve',
        'weather.BLSA': 'ventisca alta de arena',
        'weather.BLDU': 'ventisca alta de polvo',
        'weather.BLPY': 'rociones levantados por el viento',
        'weather.light.DZ': 'llovizna débil',
        'weather.moderate.DZ': 'llovizna moderada',
        'weather.heavy.DZ': 'llovizna fuerte',
        'weather.light.RA': 'lluvia débil',
        'weather.moderate.RA': 'lluvia moderada',
        'weather.heavy.RA': 'lluvia fuerte',
        'weather.light.SN': 'nieve débil',
        'weather.moderate.SN': 'nieve moderada',
        'weather.heavy.SN': 'nieve fuerte',
        'weather.light.SG': 'cinarra débil',
        'weather.moderate.SG': 'cinarra moderada',
        'weather.heavy.SG': 'cinarra fuerte',
        'weather.light.PL': 'hielo granulado débil',
        'weather.moderate.PL': 'hielo granulado moderado',
        'weather.heavy.PL': 'hielo granulado fuerte',
        'weather.light.GR': 'granizo débil',
        'weather.moderate.GR': 'granizo moderado',
        'weather.heavy.GR': 'granizo fuerte',
        'weather.light.GS': 'granizo pequeño o nieve granulada débil',
        'weather.moderate.GS': 'granizo pequeño o nieve granulada moderado',
        'weather.heavy.GS': 'granizo pequeño o nieve granulada fuerte',
        'weather.moderate.SS': 'tempestad de arena moderada',
        'weather.heavy.SS': 'tempestad de arena fuerte',
        'weather.moderate.DS': 'tempestad de polvo moderada',
        'weather.heavy.DS': 'tempestad de polvo fuerte',
        'weather.heavy.FC': 'tornado o tromba marina',
        'weather.light.FZDZ': 'llovizna engelante débil',
        'weather.moderate.FZDZ': 'llovizna engelante moderada',
        'weather.heavy.FZDZ': 'llovizna engelante fuerte',
        'weather.light.FZRA': 'lluvia engelante débil',
        'weather.moderate.FZRA': 'lluvia engelante moderada',
        'weather.heavy.FZRA': 'lluvia engelante fuerte',
        'weather.light.SH': 'chubascos débiles',
        'weather.moderate.SH': 'chubascos moderados',
        'weather.heavy.SH': 'chubascos fuertes',
        'weather.light.SHRA': 'chubascos de lluvia débiles',
        'weather.moderate.SHRA': 'chubascos de lluvia moderados',
        'weather.heavy.SHRA': 'chubascos de lluvia fuertes',
        'weather.light.SHSN': 'chubascos de nieve débiles',
        'weather.moderate.SHSN': 'chubascos de nieve moderados',
        'weather.heavy.SHSN': 'chubascos de nieve fuertes',
        'weather.light.SHGR': 'chubascos de granizo débiles',
        'weather.moderate.SHGR': 'chubascos de granizo moderados',
        'weather.heavy.SHGR': 'chubascos de granizo fuertes',
        'weather.light.SHGS': 'chubascos de granizo pequeño o nieve granulada débiles',
        'weather.moderate.SHGS': 'chubascos de granizo pequeño o nieve granulada moderados',
        'weather.heavy.SHGS': 'chubascos de granizo pequeño o nieve granulada fuertes',
        'cloud.FEW': 'nubes escasas (1-2/8)',
        'cloud.SCT': 'nubes dispersas (3-4/8)',
        'cloud.BKN': 'nubosidad fragmentada (5-7/8)',
        'cloud.OVC': 'cielo cubierto (8/8)',
        'cloud.unknownAmount': 'nubes en cantidad desconocida',
        'cloud.CB': 'cumulonimbo (nube de tormenta)',
        'cloud.TCU': 'cúmulo en forma de torre',
        'cloud.at': '{clouds} a {height} ft sobre el aeródromo',
        'cloud.atUnknown': '{clouds} a altura desconocida',
        'cloud.VV': 'cielo no visible, visibilidad vertical {height} ft sobre el aeródromo',
        'cloud.noHeight': '{clouds}, altura no notificada o por debajo del aeródromo',
        'cloud.heightUnknown': '(altura desconocida)',
        'rvr.range': 'alcance visual en pista, pista {runway}: {range}',
        'rvr.variable': 'de {from} a {to} {unit}, variable',
        'rvr.U': 'en aumento',
        'rvr.D': 'en descenso',
        'rvr.N': 'sin cambios',
        'fixed.CAVOK': 'visibilidad de 10 km o más, sin nubes ni tiempo significativos',
        'fixed.NSW': 'sin tiempo significativo',
        'fixed.NSC': 'sin nubes significativas',
        'fixed.NCD': 'no se detectan nubes',
        'fixed.SKC': 'cielo despejado',
        'fixed.CLR': 'la estación automática no detecta nubes (EE. UU.: hasta 12000 ft)',
        'trend.TEMPO': 'Pronóstico (próximas 2 h), temporalmente: {groups}',
        'trend.BECMG': 'Pronóstico (próximas 2 h), cambiando a: {groups}',
        'trend.NOSIG': 'Pronóstico (próximas 2 h): sin cambios significativos',
        'trend.FM': 'desde las {time}',
        'trend.TL': 'hasta las {time}',
        'trend.AT': 'a las {time}',
        'trend.wind': 'viento {wind}',
        'trend.visibility': 'visibilidad {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'inicio {time}',
        'remark.ended': 'fin {time}',
        'remark.timeUnknown': 'a hora desconocida',
        'remark.to': 'a',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'en movimiento hacia el {direction}',
        'remark.movingLittle': 'casi estacionario',
        'remark.direction.N': 'norte',
        'remark.direction.NE': 'nordeste',
        'remark.direction.E': 'este',
        'remark.direction.SE': 'sudeste',
        'remark.direction.S': 'sur',
        'remark.direction.SW': 'sudoeste',
        'remark.direction.W': 'oeste',
        'remark.direction.NW': 'noroeste',
        'remark.place.OHD': 'sobre el aeródromo',
        'remark.place.VC': 'en las proximidades',
        'remark.place.DSNT': 'distante (más de 10 mi)',
        'remark.place.ALQDS': 'en todas direcciones',
        'remark.runway': 'pista {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'nube embudo',
        'remark.WATERSPOUT': 'tromba marina',
        'remark.DUSTDEVIL': 'remolino de polvo o arena',
        'remark.station1': 'estación automática, no distingue la lluvia de la nieve',
        'remark.station2': 'estación automática, distingue la lluvia de la nieve',
        'remark.augmented': 'complementada por un observador',
        'remark.peakWind': 'viento máximo {wind} a las {time}',
        'remark.windShift': 'cambio de viento a las {time}',
        'remark.windShiftFront': 'cambio de viento a las {time}, paso de un frente',
        'remark.visibilityTWR': 'visibilidad desde la torre {visibility}',
        'remark.visibilitySFC': 'visibilidad en superficie {visibility}',
        'remark.visibilityVariable': 'visibilidad variable entre {from} y {to}',
        'remark.visibilityAt': 'visibilidad, {place}: {visibility}',
        'remark.lightning': 'relámpagos',
        'remark.lightning.OCNL': 'ocasionales',
        'remark.lightning.FRQ': 'frecuentes',
        'remark.lightning.CONS': 'continuos',
        'remark.lightning.CG': 'nube a tierra',
        'remark.lightning.IC': 'dentro de la nube',
        'remark.lightning.CC': 'nube a nube',
        'remark.lightning.CA': 'nube a aire',
        'remark.cloud.CB': 'cumulonimbo (nube de tormenta)',
        'remark.cloud.TCU': 'cúmulo en forma de torre',
        'remark.cloud.CBMAM': 'cumulonimbo con mammatus',
        'remark.cloud.ACSL': 'altocúmulos lenticulares estacionarios (ondas de montaña)',
        'remark.cloud.SCSL': 'estratocúmulos lenticulares estacionarios (ondas de montaña)',
        'remark.cloud.CCSL': 'cirrocúmulos lenticulares estacionarios (ondas de montaña)',
        'remark.cloud.VIRGA': 'virga (precipitación que no llega al suelo)',
        'remark.hail': 'granizo de hasta {size}',
        'remark.hailSmaller': 'granizo de menos de {size}',
        'remark.ceilingVariable': 'techo de nubes variable entre {from} y {to} ft sobre el aeródromo',
        'remark.ceilingAt': 'techo de nubes, {place}: {height} ft sobre el aeródromo',
        'remark.obscuration': '{weather} en superficie, oculta {eighths} del cielo',
        'remark.obscurationAloft': '{weather} a {height} ft sobre el aeródromo, oculta {eighths} del cielo',
        'remark.skyVariable': 'nubosidad variable: de {from} a {to}',
        'remark.skyVariableAt': 'nubosidad a {height} ft sobre el aeródromo variable: de {from} a {to}',
        'remark.pressureRising': 'presión en rápido ascenso',
        'remark.pressureFalling': 'presión en rápido descenso',
        'remark.seaLevelPressure': 'presión al nivel del mar {pressure} hPa',
        'remark.seaLevelPressureMissing': 'presión al nivel del mar no disponible',
        'remark.mishap': 'accidente de aeronave',
        'remark.noSpeci': 'sin informes especiales entre los regulares',
        'remark.snowIncreasing': 'la nieve aumenta rápidamente: {increase} en la última hora, {depth} en el suelo',
        'remark.temperature': 'temperatura {temperature}, falta el punto de rocío',
        'remark.temperatureDew': 'temperatura {temperature}, punto de rocío {dew}',
        'remark.sensor.RVRNO': 'alcance visual en pista no disponible',
        'remark.sensor.PWINO': 'sensor de tiempo presente fuera de servicio',
        'remark.sensor.PNO': 'pluviómetro fuera de servicio',
        'remark.sensor.FZRANO': 'sensor de lluvia engelante fuera de servicio',
        'remark.sensor.TSNO': 'detección de rayos fuera de servicio',
        'remark.sensor.VISNO': 'segundo sensor de visibilidad fuera de servicio',
        'remark.sensor.CHINO': 'segundo sensor de techo de nubes fuera de servicio',
        'remark.maintenance': 'la estación necesita mantenimiento',
        'remark.pressureChange': 'cambio de presión en las últimas 3 h: {change} hPa',
        'remark.cloudTypes': 'tipos de nubes (códigos OMM): bajas {low}, medias {middle}, altas {high}',
        'remark.amountUnknown': 'cantidad desconocida',
        'remark.trace': 'trazas, no medible',
        'remark.precipitationHour': 'precipitación en la última hora: {amount}',
        'remark.precipitation': 'precipitación en las últimas {hours} h: {amount}',
        'remark.ice': 'acumulación de hielo en {hours} h: {amount}',
        'remark.snowDepth': 'espesor de la nieve {depth}',
        'remark.snowWater': 'equivalente en agua de la nieve en el suelo: {amount}',
        'remark.sunshine': 'insolación: {minutes} min',
        'remark.temperatureDay': 'últimas 24 h: máxima {max}, mínima {min}',
        'remark.temperatureMax': 'temperatura máxima de las últimas 6 h: {temperature}',
        'remark.temperatureMin': 'temperatura mínima de las últimas 6 h: {temperature}',
        'widget.noMetar': 'Ningún METAR cargado',
        'warning.preset': 'Preajuste «{name}» activo, el METAR muestra el tiempo real.',
        'warning.presetTaf': 'Preajuste «{name}» activo, el TAF pronostica el tiempo real.',
        'warning.oldPlan': 'La salida prevista era {departure}. Las pistas, el tiempo y el alternativo pueden estar desactualizados. Actualiza el vuelo en SimBrief.',
        'widget.inAir': 'En vuelo',
        'search.icao': 'Introduzca un código OACI para obtener el METAR',
        'search.position': 'Obtener el METAR cercano a la posición actual del avión',
        'search.nearby': 'Mostrar aeropuertos cercanos con distancia y rumbo',
        'search.showHide': 'Muestra, oculta o alterna el widget Metar2',
        'search.airport': 'Distancia: {distance} mi, rumbo: {bearing}, pista {runway}: {length} ft',
        'summary.station': 'Estación: {station}',
        'summary.time': 'Hora: día {day}, {time}Z ({local} local)',
        'summary.wind': 'Viento: {wind}',
        'summary.calm': 'En calma',
        'summary.variable': 'Variable a {speed}kt',
        'summary.direction': '{degrees}° a {speed}kt',
        'summary.gusts': 'ráfagas {speed}kt',
        'summary.visibility': 'Visibilidad: {visibility}',
        'summary.height': 'Altura',
        'summary.percentage': 'Cobertura',
        'summary.unknown': 'desconocida',
        'summary.FEW': 'Escasas',
        'summary.SCT': 'Dispersas',
        'summary.BKN': 'Fragmentada',
        'summary.OVC': 'Cubierto',
        'summary.VV': 'Visibilidad vert.',
        'summary.unknownAmount': 'Cantidad desconocida',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Rocío: {dew} / Humedad: {humidity}%',
        'summary.elevation': 'Elevación: {elevation} ft',
        'summary.type': 'Tipo',
        'summary.frequency': 'Frecuencia',
        'setting.english.label': 'Siempre en inglés',
        'setting.english.description': 'Si se activa, el widget está en inglés, sea cual sea el idioma del simulador.',
        'setting.tempInCelsius.label': 'Temperatura en °C',
        'setting.tempInCelsius.description': 'Unidad de temperatura: °C o °F',
        'setting.qnhInHpa.label': 'QNH en hPa',
        'setting.qnhInHpa.description': 'Unidad del QNH: hPa o inHg',
        'setting.showDA.label': 'Mostrar altitud de densidad',
        'setting.showDA.description': 'Muestra la altitud de densidad en el widget',
        'setting.minRwyLengthFt.label': 'Longitud mínima de pista (ft)',
        'setting.minRwyLengthFt.description': 'Longitud mínima de las pistas para la lista de aeropuertos cercanos (en pies). 0 desactiva el filtro. Valores de 0 a 5000 ft.',
        'setting.maxAirportCount.label': 'Número máximo de aeropuertos',
        'setting.maxAirportCount.description': 'Número máximo de aeropuertos en la lista de cercanos. Valores de 2 a 10.',
        'setting.copyMetarToClipboard.label': 'Copiar METAR',
        'setting.copyMetarToClipboard.description': 'Si se activa, el METAR se copia al portapapeles al obtenerlo.',
        'setting.keepOpen.label': 'Mantener Otto abierto',
        'setting.keepOpen.description': 'Si se activa, la barra de búsqueda sigue abierta tras la búsqueda y muestra la información del METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Mostrar widget',
        'setting.showWidgetAfterMetarFetch.description': 'Si se activa, el widget se muestra automáticamente tras obtener un METAR.',
    },
    fi: {
        'button.densityAltitudeOn': 'DA on',
        'button.densityAltitudeOff': 'DA ei',
        'button.loadPlan': 'Lataa lentosuunnitelma',
        'button.changePilotId': 'Vaihda Pilot ID',
        'button.deletePilotId': 'Poista',
        'status.noAirport': 'ICAO-koodilla {ident} ei löytynyt lentoasemaa.',
        'status.otherStation': 'Ei METARia: {ident}, käytetään: {station}.',
        'status.positionStation': 'Nykyisen sijainnin METAR, käytetään: {station}.',
        'status.noNearby': 'Lähistöllä ei ole lentoasemia, joiden kiitotie on vähintään {length} ft.',
        'status.loadingPlan': 'Ladataan lentosuunnitelmaa ...',
        'status.invalidPilotId': 'Pilot ID sisältää vain numeroita.',
        'status.unknownPilotId': 'SimBrief ei tunne tätä Pilot ID:tä.',
        'status.noFlightPlan': 'SimBriefistä ei löytynyt lentosuunnitelmaa.',
        'status.noConnection': 'SimBriefiin ei saada yhteyttä.',
        'status.loadingTaf': 'Ladataan TAF-ennustetta ...',
        'status.noTaf': 'Voimassa olevaa TAF-ennustetta ei ole saatavilla.',
        'status.otherTafStation': 'Ei voimassa olevaa TAF-ennustetta: {ident}, käytetään {station}.',
        'status.positionTafStation': 'TAF nykyiselle sijainnille, käytetään {station}.',
        'title.near': 'Lähellä: {airport}',
        'heading.current': 'Nykyinen sää',
        'heading.supplementary': 'Lisätiedot',
        'heading.remarks': 'Huomautukset',
        'heading.frequencies': 'Taajuudet',
        'heading.details': 'Tiedot',
        'details.none': 'Ei ilmoitettua säätä eikä pilviä',
        'flight.enterPilotId': 'Anna SimBrief Pilot ID kerran. Löydät sen osoitteesta simbrief.com tilin asetuksista.',
        'label.observed': 'Havaittu',
        'label.wind': 'Tuuli',
        'label.visibility': 'Näkyvyys',
        'label.clouds': 'Pilvet',
        'label.temperature': 'T / Kastep.',
        'label.humidity': 'Kosteus',
        'label.qnh': 'QNH',
        'label.elevation': 'Korkeus',
        'label.densityAltitude': 'Tiheyskork.',
        'label.conditions': 'Sää',
        'label.issued': 'Annettu',
        'label.valid': 'Voimassa',
        'label.tempMax': 'Ylin lämpö',
        'label.tempMin': 'Alin lämpö',
        'label.windShear': 'Tuuliväänne',
        'label.origin': 'Lähtö',
        'label.destination': 'Määränpää',
        'label.alternate': 'Varakenttä',
        'label.flight': 'Lento',
        'label.aircraft': 'Lentokone',
        'label.distance': 'Matka',
        'label.flightTime': 'Lentoaika',
        'label.cruise': 'Matkakorkeus',
        'label.blockFuel': 'Block-polttoaine',
        'label.created': 'Luotu',
        'label.route': 'Reitti',
        'label.plannedRunway': 'Suunniteltu kiitotie',
        'value.observed': '{time} (päivä {day})',
        'value.windShear': '{wind}, korkeus {height} ft',
        'taf.today': 'Tänään (päivä {day}, UTC)',
        'taf.tomorrow': 'Huomenna (päivä {day}, UTC)',
        'taf.day': 'Päivä {day} (UTC)',
        'taf.now': 'Nyt',
        'taf.arrival': 'Saapuminen {time}',
        'taf.changing': 'vähitellen, {time} mennessä',
        'taf.temporary': 'ajoittain',
        'taf.probability': 'todennäköisyys {probability} %',
        'wind.calm': 'tyyntä',
        'wind.variable': 'vaihteleva',
        'wind.gusts': 'puuskat {speed} kt',
        'diagram.noWind': 'Tyyntä',
        'diagram.cloudsAbove': 'Pilviä yli {height} ft',
        'list.and': '{list} ja {last}',
        'weather.light': '{weather} (heikko)',
        'weather.heavy': '{weather} (voimakas)',
        'weather.vicinity': '{weather} lähistöllä',
        'weather.recent': 'äskettäin: {weather}',
        'weather.thunderstormWith': 'ukkonen, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'tihkusade',
        'weather.RA': 'vesisade',
        'weather.SN': 'lumisade',
        'weather.SG': 'lumijyväset',
        'weather.IC': 'jääneulaset',
        'weather.PL': 'jääjyväset',
        'weather.GR': 'rakeet',
        'weather.GS': 'pienet rakeet tai lumirakeet',
        'weather.UP': 'tuntematon sade',
        'weather.BR': 'utu',
        'weather.FG': 'sumu',
        'weather.FU': 'savu',
        'weather.VA': 'vulkaaninen tuhka',
        'weather.DU': 'laajalle levinnyt pöly',
        'weather.SA': 'hiekka',
        'weather.HZ': 'auer',
        'weather.PY': 'vesipärske',
        'weather.PO': 'pöly- tai hiekkapyörteet',
        'weather.SQ': 'rajut puuskat',
        'weather.FC': 'suppilopilvi tai tornado',
        'weather.SS': 'hiekkamyrsky',
        'weather.DS': 'pölymyrsky',
        'weather.SH': 'kuurot',
        'weather.TS': 'ukkonen',
        'weather.MIFG': 'matala sumu',
        'weather.PRFG': 'osittainen sumu',
        'weather.BCFG': 'sumuhattarat',
        'weather.FZFG': 'jäätävä sumu',
        'weather.FZDZ': 'jäätävä tihkusade',
        'weather.FZRA': 'jäätävä vesisade',
        'weather.FZUP': 'tuntematon jäätävä sade',
        'weather.DRSN': 'matala ajolumi',
        'weather.DRSA': 'matala ajohiekka',
        'weather.DRDU': 'matala ajopöly',
        'weather.BLSN': 'korkea ajolumi',
        'weather.BLSA': 'korkea ajohiekka',
        'weather.BLDU': 'korkea ajopöly',
        'weather.BLPY': 'tuulen nostattama vesipärske',
        'weather.light.DZ': 'heikko tihkusade',
        'weather.moderate.DZ': 'kohtalainen tihkusade',
        'weather.heavy.DZ': 'voimakas tihkusade',
        'weather.light.RA': 'heikko vesisade',
        'weather.moderate.RA': 'kohtalainen vesisade',
        'weather.heavy.RA': 'voimakas vesisade',
        'weather.light.SN': 'heikko lumisade',
        'weather.moderate.SN': 'kohtalainen lumisade',
        'weather.heavy.SN': 'voimakas lumisade',
        'weather.light.SG': 'heikot lumijyväset',
        'weather.moderate.SG': 'kohtalaiset lumijyväset',
        'weather.heavy.SG': 'voimakkaat lumijyväset',
        'weather.light.PL': 'heikot jääjyväset',
        'weather.moderate.PL': 'kohtalaiset jääjyväset',
        'weather.heavy.PL': 'voimakkaat jääjyväset',
        'weather.light.GR': 'heikot rakeet',
        'weather.moderate.GR': 'kohtalaiset rakeet',
        'weather.heavy.GR': 'voimakkaat rakeet',
        'weather.light.GS': 'heikot pienet rakeet tai lumirakeet',
        'weather.moderate.GS': 'kohtalaiset pienet rakeet tai lumirakeet',
        'weather.heavy.GS': 'voimakkaat pienet rakeet tai lumirakeet',
        'weather.moderate.SS': 'kohtalainen hiekkamyrsky',
        'weather.heavy.SS': 'voimakas hiekkamyrsky',
        'weather.moderate.DS': 'kohtalainen pölymyrsky',
        'weather.heavy.DS': 'voimakas pölymyrsky',
        'weather.heavy.FC': 'tornado tai vesipatsas',
        'weather.light.FZDZ': 'heikko jäätävä tihkusade',
        'weather.moderate.FZDZ': 'kohtalainen jäätävä tihkusade',
        'weather.heavy.FZDZ': 'voimakas jäätävä tihkusade',
        'weather.light.FZRA': 'heikko jäätävä vesisade',
        'weather.moderate.FZRA': 'kohtalainen jäätävä vesisade',
        'weather.heavy.FZRA': 'voimakas jäätävä vesisade',
        'weather.light.SH': 'heikot kuurot',
        'weather.moderate.SH': 'kohtalaiset kuurot',
        'weather.heavy.SH': 'voimakkaat kuurot',
        'weather.light.SHRA': 'heikot sadekuurot',
        'weather.moderate.SHRA': 'kohtalaiset sadekuurot',
        'weather.heavy.SHRA': 'voimakkaat sadekuurot',
        'weather.light.SHSN': 'heikot lumikuurot',
        'weather.moderate.SHSN': 'kohtalaiset lumikuurot',
        'weather.heavy.SHSN': 'voimakkaat lumikuurot',
        'weather.light.SHGR': 'heikot raekuurot',
        'weather.moderate.SHGR': 'kohtalaiset raekuurot',
        'weather.heavy.SHGR': 'voimakkaat raekuurot',
        'weather.light.SHGS': 'heikot pienten rakeiden tai lumirakeiden kuurot',
        'weather.moderate.SHGS': 'kohtalaiset pienten rakeiden tai lumirakeiden kuurot',
        'weather.heavy.SHGS': 'voimakkaat pienten rakeiden tai lumirakeiden kuurot',
        'cloud.FEW': 'vähän pilviä (1-2/8)',
        'cloud.SCT': 'hajanaisia pilviä (3-4/8)',
        'cloud.BKN': 'rakoileva pilvipeite (5-7/8)',
        'cloud.OVC': 'täysin pilvinen (8/8)',
        'cloud.unknownAmount': 'pilvien määrä tuntematon',
        'cloud.CB': 'cumulonimbus (ukkospilvi)',
        'cloud.TCU': 'torniutuva cumulus',
        'cloud.at': '{clouds}, {height} ft lentopaikan yläpuolella',
        'cloud.atUnknown': '{clouds}, korkeus tuntematon',
        'cloud.VV': 'taivas ei näkyvissä, pystynäkyvyys {height} ft lentopaikan yläpuolelle',
        'cloud.noHeight': '{clouds}, korkeutta ei ilmoitettu tai lentopaikan alapuolella',
        'cloud.heightUnknown': '(korkeus tuntematon)',
        'rvr.range': 'kiitotienäkyvyys, kiitotie {runway}: {range}',
        'rvr.variable': '{from}-{to} {unit}, vaihteleva',
        'rvr.U': 'kasvava',
        'rvr.D': 'heikkenevä',
        'rvr.N': 'ennallaan',
        'fixed.CAVOK': 'näkyvyys 10 km tai enemmän, ei merkittäviä pilviä eikä säätä',
        'fixed.NSW': 'ei merkittävää säätä',
        'fixed.NSC': 'ei merkittäviä pilviä',
        'fixed.NCD': 'pilviä ei havaittu',
        'fixed.SKC': 'selkeää',
        'fixed.CLR': 'automaattiasema ei havainnut pilviä (USA: enintään 12000 ft)',
        'trend.TEMPO': 'Ennuste (seuraavat 2 h), ajoittain: {groups}',
        'trend.BECMG': 'Ennuste (seuraavat 2 h), muuttuu: {groups}',
        'trend.NOSIG': 'Ennuste (seuraavat 2 h): ei merkittäviä muutoksia',
        'trend.FM': 'alkaen {time}',
        'trend.TL': '{time} asti',
        'trend.AT': 'kello {time}',
        'trend.wind': 'tuuli {wind}',
        'trend.visibility': 'näkyvyys {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'alkoi {time}',
        'remark.ended': 'päättyi {time}',
        'remark.timeUnknown': 'tuntemattomaan aikaan',
        'remark.to': '-',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'liikkuu, suunta: {direction}',
        'remark.movingLittle': 'lähes paikallaan',
        'remark.direction.N': 'pohjoinen',
        'remark.direction.NE': 'koillinen',
        'remark.direction.E': 'itä',
        'remark.direction.SE': 'kaakko',
        'remark.direction.S': 'etelä',
        'remark.direction.SW': 'lounas',
        'remark.direction.W': 'länsi',
        'remark.direction.NW': 'luode',
        'remark.place.OHD': 'lentopaikan yllä',
        'remark.place.VC': 'lähistöllä',
        'remark.place.DSNT': 'kaukana (yli 10 mi)',
        'remark.place.ALQDS': 'kaikissa suunnissa',
        'remark.runway': 'kiitotie {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'suppilopilvi',
        'remark.WATERSPOUT': 'vesipatsas',
        'remark.DUSTDEVIL': 'pöly- tai hiekkapyörre',
        'remark.station1': 'automaattiasema, ei erota sadetta lumesta',
        'remark.station2': 'automaattiasema, erottaa sateen lumesta',
        'remark.augmented': 'havainnoijan täydentämä',
        'remark.peakWind': 'kovin tuuli {wind} kello {time}',
        'remark.windShift': 'tuulen kääntyminen kello {time}',
        'remark.windShiftFront': 'tuulen kääntyminen kello {time}, rintaman ylitys',
        'remark.visibilityTWR': 'näkyvyys tornista {visibility}',
        'remark.visibilitySFC': 'näkyvyys maanpinnalla {visibility}',
        'remark.visibilityVariable': 'näkyvyys vaihtelee välillä {from} ja {to}',
        'remark.visibilityAt': 'näkyvyys, {place}: {visibility}',
        'remark.lightning': 'salamointi',
        'remark.lightning.OCNL': 'ajoittaista',
        'remark.lightning.FRQ': 'tiheää',
        'remark.lightning.CONS': 'jatkuvaa',
        'remark.lightning.CG': 'pilvestä maahan',
        'remark.lightning.IC': 'pilven sisällä',
        'remark.lightning.CC': 'pilvestä pilveen',
        'remark.lightning.CA': 'pilvestä ilmaan',
        'remark.cloud.CB': 'cumulonimbus (ukkospilvi)',
        'remark.cloud.TCU': 'torniutuva cumulus',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'paikallaan pysyvä linssimäinen altocumulus (vuoristoaallot)',
        'remark.cloud.SCSL': 'paikallaan pysyvä linssimäinen stratocumulus (vuoristoaallot)',
        'remark.cloud.CCSL': 'paikallaan pysyvä linssimäinen cirrocumulus (vuoristoaallot)',
        'remark.cloud.VIRGA': 'virga (sade, joka ei yllä maahan)',
        'remark.hail': 'rakeiden koko enintään {size}',
        'remark.hailSmaller': 'rakeiden koko alle {size}',
        'remark.ceilingVariable': 'pilvikorkeus vaihtelee {from}-{to} ft lentopaikan yläpuolella',
        'remark.ceilingAt': 'pilvikorkeus, {place}: {height} ft lentopaikan yläpuolella',
        'remark.obscuration': '{weather} maanpinnalla, peittää {eighths} taivaasta',
        'remark.obscurationAloft': '{weather}, {height} ft lentopaikan yläpuolella, peittää {eighths} taivaasta',
        'remark.skyVariable': 'pilvisyys vaihtelee: {from} - {to}',
        'remark.skyVariableAt': 'pilvisyys {height} ft lentopaikan yläpuolella vaihtelee: {from} - {to}',
        'remark.pressureRising': 'ilmanpaine nousee nopeasti',
        'remark.pressureFalling': 'ilmanpaine laskee nopeasti',
        'remark.seaLevelPressure': 'ilmanpaine merenpinnan tasolla {pressure} hPa',
        'remark.seaLevelPressureMissing': 'ilmanpaine merenpinnan tasolla ei saatavilla',
        'remark.mishap': 'lento-onnettomuus',
        'remark.noSpeci': 'ei erikoissanomia säännöllisten välillä',
        'remark.snowIncreasing': 'lumi lisääntyy nopeasti: {increase} viime tunnin aikana, {depth} maassa',
        'remark.temperature': 'lämpötila {temperature}, kastepiste puuttuu',
        'remark.temperatureDew': 'lämpötila {temperature}, kastepiste {dew}',
        'remark.sensor.RVRNO': 'kiitotienäkyvyys ei saatavilla',
        'remark.sensor.PWINO': 'sääanturi epäkunnossa',
        'remark.sensor.PNO': 'sademittari epäkunnossa',
        'remark.sensor.FZRANO': 'jäätävän sateen anturi epäkunnossa',
        'remark.sensor.TSNO': 'salamanhavaitsin epäkunnossa',
        'remark.sensor.VISNO': 'toinen näkyvyysanturi epäkunnossa',
        'remark.sensor.CHINO': 'toinen pilvikorkeusanturi epäkunnossa',
        'remark.maintenance': 'asema tarvitsee huoltoa',
        'remark.pressureChange': 'paineen muutos viimeisten 3 h aikana: {change} hPa',
        'remark.cloudTypes': 'pilvityypit (WMO-koodit): matalat {low}, keskitason {middle}, korkeat {high}',
        'remark.amountUnknown': 'määrä tuntematon',
        'remark.trace': 'jälkiä, ei mitattavissa',
        'remark.precipitationHour': 'sademäärä viimeisen tunnin aikana: {amount}',
        'remark.precipitation': 'sademäärä viimeisten {hours} h aikana: {amount}',
        'remark.ice': 'jään kertymä, {hours} h: {amount}',
        'remark.snowDepth': 'lumen syvyys {depth}',
        'remark.snowWater': 'maassa olevan lumen vesiarvo: {amount}',
        'remark.sunshine': 'auringonpaiste: {minutes} min',
        'remark.temperatureDay': 'viimeiset 24 h: ylin {max}, alin {min}',
        'remark.temperatureMax': 'viimeisten 6 h ylin lämpötila: {temperature}',
        'remark.temperatureMin': 'viimeisten 6 h alin lämpötila: {temperature}',
        'widget.noMetar': 'METARia ei ole ladattu',
        'warning.preset': 'Esiasetus ”{name}” käytössä, METAR näyttää todellisen sään.',
        'warning.presetTaf': 'Esiasetus ”{name}” käytössä, TAF ennustaa todellista säätä.',
        'warning.oldPlan': 'Suunniteltu lähtö oli {departure}. Kiitotiet, sää ja varakenttä voivat olla vanhentuneita. Päivitä lento SimBriefissä.',
        'widget.inAir': 'Ilmassa',
        'search.icao': 'Hae METAR antamalla ICAO-koodi',
        'search.position': 'Hae METAR koneen nykyisen sijainnin läheltä',
        'search.nearby': 'Luettele lähistön lentoasemat, etäisyys ja suunta',
        'search.showHide': 'Näyttää, piilottaa tai vaihtaa Metar2-widgetin tilan',
        'search.airport': 'Etäisyys: {distance} mi, suunta: {bearing}, kiitotie {runway}: {length} ft',
        'summary.station': 'Asema: {station}',
        'summary.time': 'Aika: päivä {day}, {time}Z ({local} paikallista)',
        'summary.wind': 'Tuuli: {wind}',
        'summary.calm': 'Tyyntä',
        'summary.variable': 'Vaihteleva, {speed}kt',
        'summary.direction': '{degrees}°, {speed}kt',
        'summary.gusts': 'puuskat {speed}kt',
        'summary.visibility': 'Näkyvyys: {visibility}',
        'summary.height': 'Korkeus',
        'summary.percentage': 'Peitto',
        'summary.unknown': 'tuntematon',
        'summary.FEW': 'Vähän',
        'summary.SCT': 'Hajanaisia',
        'summary.BKN': 'Rakoileva',
        'summary.OVC': 'Täysin pilvinen',
        'summary.VV': 'Pystynäkyvyys',
        'summary.unknownAmount': 'Määrä tuntematon',
        'summary.temperature': 'Lämpö: {temperature}',
        'summary.dew': 'Kastepiste: {dew} / Kosteus: {humidity}%',
        'summary.elevation': 'Korkeus: {elevation} ft',
        'summary.type': 'Tyyppi',
        'summary.frequency': 'Taajuus',
        'setting.english.label': 'Aina englanniksi',
        'setting.english.description': 'Jos käytössä, widget on englanniksi simulaattorin kielestä riippumatta.',
        'setting.tempInCelsius.label': 'Lämpötila °C',
        'setting.tempInCelsius.description': 'Lämpötilan yksikkö: °C tai °F',
        'setting.qnhInHpa.label': 'QNH hPa',
        'setting.qnhInHpa.description': 'QNH:n yksikkö: hPa tai inHg',
        'setting.showDA.label': 'Näytä tiheyskorkeus',
        'setting.showDA.description': 'Näyttää tiheyskorkeuden widgetissä',
        'setting.minRwyLengthFt.label': 'Kiitotien vähimmäispituus (ft)',
        'setting.minRwyLengthFt.description': 'Kiitoteiden vähimmäispituus lähistön lentoasemien luettelossa (jalkoina). 0 poistaa suodattimen käytöstä. Sallitut arvot 0-5000 ft.',
        'setting.maxAirportCount.label': 'Lentoasemien enimmäismäärä',
        'setting.maxAirportCount.description': 'Lentoasemien enimmäismäärä lähistön luettelossa. Sallitut arvot 2-10.',
        'setting.copyMetarToClipboard.label': 'Kopioi METAR',
        'setting.copyMetarToClipboard.description': 'Jos käytössä, METAR kopioidaan leikepöydälle haettaessa.',
        'setting.keepOpen.label': 'Pidä Otto auki',
        'setting.keepOpen.description': 'Jos käytössä, hakupalkki jää haun jälkeen auki ja näyttää METAR-tiedot.',
        'setting.showWidgetAfterMetarFetch.label': 'Näytä widget',
        'setting.showWidgetAfterMetarFetch.description': 'Jos käytössä, widget näytetään automaattisesti METARin haun jälkeen.',
    },
    fr: {
        'button.densityAltitudeOn': 'DA oui',
        'button.densityAltitudeOff': 'DA non',
        'button.loadPlan': 'Charger le plan de vol',
        'button.changePilotId': 'Changer le Pilot ID',
        'button.deletePilotId': 'Supprimer',
        'status.noAirport': 'Aucun aéroport trouvé pour le code OACI {ident}.',
        'status.otherStation': 'Pas de METAR pour {ident}, utilisation de {station}.',
        'status.positionStation': 'METAR pour la position actuelle, utilisation de {station}.',
        'status.noNearby': 'Aucun aéroport à proximité avec des pistes d\'au moins {length} ft.',
        'status.loadingPlan': 'Chargement du plan de vol ...',
        'status.invalidPilotId': 'Le Pilot ID ne contient que des chiffres.',
        'status.unknownPilotId': 'SimBrief ne connaît pas ce Pilot ID.',
        'status.noFlightPlan': 'Aucun plan de vol trouvé sur SimBrief.',
        'status.noConnection': 'SimBrief est injoignable.',
        'status.loadingTaf': 'Chargement du TAF ...',
        'status.noTaf': 'Aucun TAF valide disponible.',
        'status.otherTafStation': 'Pas de TAF valide pour {ident}, utilisation de {station}.',
        'status.positionTafStation': 'TAF pour la position actuelle, utilisation de {station}.',
        'title.near': 'Près de {airport}',
        'heading.current': 'Temps actuel',
        'heading.supplementary': 'Informations supplémentaires',
        'heading.remarks': 'Remarques',
        'heading.frequencies': 'Fréquences',
        'heading.details': 'Détails',
        'details.none': 'Ni phénomène météo ni nuages signalés',
        'flight.enterPilotId': 'Saisissez une fois votre Pilot ID SimBrief. Vous le trouverez sur simbrief.com dans les paramètres du compte.',
        'label.observed': 'Observé',
        'label.wind': 'Vent',
        'label.visibility': 'Visibilité',
        'label.clouds': 'Nuages',
        'label.temperature': 'T / Rosée',
        'label.humidity': 'Humidité',
        'label.qnh': 'QNH',
        'label.elevation': 'Altitude',
        'label.densityAltitude': 'Alt. densité',
        'label.conditions': 'Temps',
        'label.issued': 'Émis',
        'label.valid': 'Valable jusqu’au',
        'label.tempMax': 'Temp. max.',
        'label.tempMin': 'Temp. min.',
        'label.windShear': 'Cisaillement',
        'label.origin': 'Départ',
        'label.destination': 'Destination',
        'label.alternate': 'Dégagement',
        'label.flight': 'Vol',
        'label.aircraft': 'Avion',
        'label.distance': 'Distance',
        'label.flightTime': 'Temps de vol',
        'label.cruise': 'Alt. croisière',
        'label.blockFuel': 'Carburant bloc',
        'label.created': 'Créé',
        'label.route': 'Route',
        'label.plannedRunway': 'Piste prévue',
        'value.observed': '{time} (le {day})',
        'value.windShear': '{wind} à {height} ft',
        'taf.today': 'Aujourd’hui (jour {day}, UTC)',
        'taf.tomorrow': 'Demain (jour {day}, UTC)',
        'taf.day': 'Jour {day} (UTC)',
        'taf.now': 'Maintenant',
        'taf.arrival': 'Arrivée {time}',
        'taf.changing': 'progressivement jusqu’à {time}',
        'taf.temporary': 'temporairement',
        'taf.probability': 'probabilité de {probability} %',
        'wind.calm': 'calme',
        'wind.variable': 'variable',
        'wind.gusts': 'rafales {speed} kt',
        'diagram.noWind': 'Vent calme',
        'diagram.cloudsAbove': 'Nuages > {height} ft',
        'list.and': '{list} et {last}',
        'weather.light': '{weather} (faible)',
        'weather.heavy': '{weather} (fort)',
        'weather.vicinity': '{weather} à proximité',
        'weather.recent': 'récemment : {weather}',
        'weather.thunderstormWith': 'orage, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'bruine',
        'weather.RA': 'pluie',
        'weather.SN': 'neige',
        'weather.SG': 'neige en grains',
        'weather.IC': 'cristaux de glace',
        'weather.PL': 'granules de glace',
        'weather.GR': 'grêle',
        'weather.GS': 'grésil ou neige roulée',
        'weather.UP': 'précipitations inconnues',
        'weather.BR': 'brume',
        'weather.FG': 'brouillard',
        'weather.FU': 'fumée',
        'weather.VA': 'cendres volcaniques',
        'weather.DU': 'poussière généralisée',
        'weather.SA': 'sable',
        'weather.HZ': 'brume sèche',
        'weather.PY': 'embruns',
        'weather.PO': 'tourbillons de poussière ou de sable',
        'weather.SQ': 'grains',
        'weather.FC': 'nuage en entonnoir ou tornade',
        'weather.SS': 'tempête de sable',
        'weather.DS': 'tempête de poussière',
        'weather.SH': 'averses',
        'weather.TS': 'orage',
        'weather.MIFG': 'mince couche de brouillard',
        'weather.PRFG': 'brouillard partiel',
        'weather.BCFG': 'bancs de brouillard',
        'weather.FZFG': 'brouillard givrant',
        'weather.FZDZ': 'bruine verglaçante',
        'weather.FZRA': 'pluie verglaçante',
        'weather.FZUP': 'précipitations verglaçantes inconnues',
        'weather.DRSN': 'chasse-neige basse',
        'weather.DRSA': 'chasse-sable basse',
        'weather.DRDU': 'chasse-poussière basse',
        'weather.BLSN': 'chasse-neige élevée',
        'weather.BLSA': 'chasse-sable élevée',
        'weather.BLDU': 'chasse-poussière élevée',
        'weather.BLPY': 'embruns soulevés par le vent',
        'weather.light.DZ': 'bruine faible',
        'weather.moderate.DZ': 'bruine modérée',
        'weather.heavy.DZ': 'bruine forte',
        'weather.light.RA': 'pluie faible',
        'weather.moderate.RA': 'pluie modérée',
        'weather.heavy.RA': 'pluie forte',
        'weather.light.SN': 'neige faible',
        'weather.moderate.SN': 'neige modérée',
        'weather.heavy.SN': 'neige forte',
        'weather.light.SG': 'neige en grains faible',
        'weather.moderate.SG': 'neige en grains modérée',
        'weather.heavy.SG': 'neige en grains forte',
        'weather.light.PL': 'granules de glace (faible)',
        'weather.moderate.PL': 'granules de glace (modéré)',
        'weather.heavy.PL': 'granules de glace (fort)',
        'weather.light.GR': 'grêle faible',
        'weather.moderate.GR': 'grêle modérée',
        'weather.heavy.GR': 'grêle forte',
        'weather.light.GS': 'grésil ou neige roulée (faible)',
        'weather.moderate.GS': 'grésil ou neige roulée (modéré)',
        'weather.heavy.GS': 'grésil ou neige roulée (fort)',
        'weather.moderate.SS': 'tempête de sable modérée',
        'weather.heavy.SS': 'forte tempête de sable',
        'weather.moderate.DS': 'tempête de poussière modérée',
        'weather.heavy.DS': 'forte tempête de poussière',
        'weather.heavy.FC': 'tornade ou trombe marine',
        'weather.light.FZDZ': 'bruine verglaçante faible',
        'weather.moderate.FZDZ': 'bruine verglaçante modérée',
        'weather.heavy.FZDZ': 'bruine verglaçante forte',
        'weather.light.FZRA': 'pluie verglaçante faible',
        'weather.moderate.FZRA': 'pluie verglaçante modérée',
        'weather.heavy.FZRA': 'pluie verglaçante forte',
        'weather.light.SH': 'averses faibles',
        'weather.moderate.SH': 'averses modérées',
        'weather.heavy.SH': 'fortes averses',
        'weather.light.SHRA': 'averses de pluie faibles',
        'weather.moderate.SHRA': 'averses de pluie modérées',
        'weather.heavy.SHRA': 'fortes averses de pluie',
        'weather.light.SHSN': 'averses de neige faibles',
        'weather.moderate.SHSN': 'averses de neige modérées',
        'weather.heavy.SHSN': 'fortes averses de neige',
        'weather.light.SHGR': 'averses de grêle faibles',
        'weather.moderate.SHGR': 'averses de grêle modérées',
        'weather.heavy.SHGR': 'fortes averses de grêle',
        'weather.light.SHGS': 'averses de grésil ou de neige roulée faibles',
        'weather.moderate.SHGS': 'averses de grésil ou de neige roulée modérées',
        'weather.heavy.SHGS': 'fortes averses de grésil ou de neige roulée',
        'cloud.FEW': 'quelques nuages (1-2/8)',
        'cloud.SCT': 'nuages épars (3-4/8)',
        'cloud.BKN': 'nuages fragmentés (5-7/8)',
        'cloud.OVC': 'ciel couvert (8/8)',
        'cloud.unknownAmount': 'nuages en quantité inconnue',
        'cloud.CB': 'cumulonimbus (nuage d\'orage)',
        'cloud.TCU': 'cumulus bourgeonnant',
        'cloud.at': '{clouds} à {height} ft au-dessus de l\'aérodrome',
        'cloud.atUnknown': '{clouds} à une hauteur inconnue',
        'cloud.VV': 'ciel invisible, visibilité verticale {height} ft au-dessus de l\'aérodrome',
        'cloud.noHeight': '{clouds}, hauteur non signalée ou sous l\'aérodrome',
        'cloud.heightUnknown': '(hauteur inconnue)',
        'rvr.range': 'portée visuelle de piste, piste {runway} : {range}',
        'rvr.variable': '{from} à {to} {unit}, variable',
        'rvr.U': 'en hausse',
        'rvr.D': 'en baisse',
        'rvr.N': 'sans changement',
        'fixed.CAVOK': 'visibilité de 10 km ou plus, pas de nuages ni de temps significatifs',
        'fixed.NSW': 'pas de temps significatif',
        'fixed.NSC': 'pas de nuages significatifs',
        'fixed.NCD': 'aucun nuage détecté',
        'fixed.SKC': 'ciel clair',
        'fixed.CLR': 'aucun nuage détecté par la station automatique (USA : jusqu\'à 12000 ft)',
        'trend.TEMPO': 'Prévision (2 h à venir), temporairement : {groups}',
        'trend.BECMG': 'Prévision (2 h à venir), évoluant vers : {groups}',
        'trend.NOSIG': 'Prévision (2 h à venir) : pas de changement significatif',
        'trend.FM': 'à partir de {time}',
        'trend.TL': 'jusqu\'à {time}',
        'trend.AT': 'à {time}',
        'trend.wind': 'vent {wind}',
        'trend.visibility': 'visibilité {visibility}',
        'remark.weather': '{weather} : {details}',
        'remark.began': 'début {time}',
        'remark.ended': 'fin {time}',
        'remark.timeUnknown': 'à une heure inconnue',
        'remark.to': 'à',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'déplacement vers : {direction}',
        'remark.movingLittle': 'presque stationnaire',
        'remark.direction.N': 'nord',
        'remark.direction.NE': 'nord-est',
        'remark.direction.E': 'est',
        'remark.direction.SE': 'sud-est',
        'remark.direction.S': 'sud',
        'remark.direction.SW': 'sud-ouest',
        'remark.direction.W': 'ouest',
        'remark.direction.NW': 'nord-ouest',
        'remark.place.OHD': 'au-dessus de l\'aérodrome',
        'remark.place.VC': 'à proximité',
        'remark.place.DSNT': 'éloigné (plus de 10 mi)',
        'remark.place.ALQDS': 'dans toutes les directions',
        'remark.runway': 'piste {runway}',
        'remark.TORNADO': 'tornade',
        'remark.FUNNELCLOUD': 'nuage en entonnoir',
        'remark.WATERSPOUT': 'trombe marine',
        'remark.DUSTDEVIL': 'tourbillon de poussière ou de sable',
        'remark.station1': 'station automatique, ne distingue pas la pluie de la neige',
        'remark.station2': 'station automatique, distingue la pluie de la neige',
        'remark.augmented': 'complétée par un observateur',
        'remark.peakWind': 'vent maximal {wind} à {time}',
        'remark.windShift': 'saute de vent à {time}',
        'remark.windShiftFront': 'saute de vent à {time}, passage d\'un front',
        'remark.visibilityTWR': 'visibilité depuis la tour {visibility}',
        'remark.visibilitySFC': 'visibilité au sol {visibility}',
        'remark.visibilityVariable': 'visibilité variant entre {from} et {to}',
        'remark.visibilityAt': 'visibilité, {place} : {visibility}',
        'remark.lightning': 'éclairs',
        'remark.lightning.OCNL': 'occasionnels',
        'remark.lightning.FRQ': 'fréquents',
        'remark.lightning.CONS': 'continus',
        'remark.lightning.CG': 'nuage-sol',
        'remark.lightning.IC': 'dans le nuage',
        'remark.lightning.CC': 'nuage-nuage',
        'remark.lightning.CA': 'nuage-air',
        'remark.cloud.CB': 'cumulonimbus (nuage d\'orage)',
        'remark.cloud.TCU': 'cumulus bourgeonnant',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'altocumulus lenticulaires stationnaires (ondes orographiques)',
        'remark.cloud.SCSL': 'stratocumulus lenticulaires stationnaires (ondes orographiques)',
        'remark.cloud.CCSL': 'cirrocumulus lenticulaires stationnaires (ondes orographiques)',
        'remark.cloud.VIRGA': 'virga (précipitations n\'atteignant pas le sol)',
        'remark.hail': 'grêlons jusqu\'à {size}',
        'remark.hailSmaller': 'grêlons de moins de {size}',
        'remark.ceilingVariable': 'plafond variant entre {from} et {to} ft au-dessus de l\'aérodrome',
        'remark.ceilingAt': 'plafond, {place} : {height} ft au-dessus de l\'aérodrome',
        'remark.obscuration': '{weather} au sol, cache {eighths} du ciel',
        'remark.obscurationAloft': '{weather} à {height} ft au-dessus de l\'aérodrome, cache {eighths} du ciel',
        'remark.skyVariable': 'nébulosité variable : {from} à {to}',
        'remark.skyVariableAt': 'nébulosité à {height} ft au-dessus de l\'aérodrome variable : {from} à {to}',
        'remark.pressureRising': 'pression en hausse rapide',
        'remark.pressureFalling': 'pression en baisse rapide',
        'remark.seaLevelPressure': 'pression au niveau de la mer {pressure} hPa',
        'remark.seaLevelPressureMissing': 'pression au niveau de la mer non disponible',
        'remark.mishap': 'accident d\'aéronef',
        'remark.noSpeci': 'pas de messages spéciaux entre les messages réguliers',
        'remark.snowIncreasing': 'neige augmentant rapidement : {increase} durant la dernière heure, {depth} au sol',
        'remark.temperature': 'température {temperature}, point de rosée manquant',
        'remark.temperatureDew': 'température {temperature}, point de rosée {dew}',
        'remark.sensor.RVRNO': 'portée visuelle de piste non disponible',
        'remark.sensor.PWINO': 'capteur de temps présent hors service',
        'remark.sensor.PNO': 'pluviomètre hors service',
        'remark.sensor.FZRANO': 'capteur de pluie verglaçante hors service',
        'remark.sensor.TSNO': 'détection de la foudre hors service',
        'remark.sensor.VISNO': 'second capteur de visibilité hors service',
        'remark.sensor.CHINO': 'second capteur de plafond hors service',
        'remark.maintenance': 'la station nécessite un entretien',
        'remark.pressureChange': 'variation de pression sur les 3 dernières heures : {change} hPa',
        'remark.cloudTypes': 'types de nuages (codes OMM) : bas {low}, moyens {middle}, élevés {high}',
        'remark.amountUnknown': 'quantité inconnue',
        'remark.trace': 'traces, non mesurables',
        'remark.precipitationHour': 'précipitations durant la dernière heure : {amount}',
        'remark.precipitation': 'précipitations sur les {hours} dernières heures : {amount}',
        'remark.ice': 'dépôt de glace en {hours} h : {amount}',
        'remark.snowDepth': 'épaisseur de neige {depth}',
        'remark.snowWater': 'équivalent en eau de la neige au sol : {amount}',
        'remark.sunshine': 'ensoleillement : {minutes} min',
        'remark.temperatureDay': 'dernières 24 h : maximum {max}, minimum {min}',
        'remark.temperatureMax': 'température maximale des 6 dernières heures : {temperature}',
        'remark.temperatureMin': 'température minimale des 6 dernières heures : {temperature}',
        'widget.noMetar': 'Aucun METAR chargé',
        'warning.preset': 'Préréglage « {name} » actif, le METAR indique la météo réelle.',
        'warning.presetTaf': 'Préréglage « {name} » actif, le TAF prévoit la météo réelle.',
        'warning.oldPlan': 'Le départ était prévu le {departure}. Les pistes, la météo et le dégagement peuvent être périmés. Veuillez actualiser le vol dans SimBrief.',
        'widget.inAir': 'En vol',
        'search.icao': 'Saisir un code OACI pour obtenir le METAR',
        'search.position': 'Obtenir le METAR proche de la position actuelle de l\'avion',
        'search.nearby': 'Lister les aéroports à proximité avec distance et relèvement',
        'search.showHide': 'Affiche, masque ou bascule le widget Metar2',
        'search.airport': 'Distance : {distance} mi, relèvement : {bearing}, piste {runway} : {length} ft',
        'summary.station': 'Station : {station}',
        'summary.time': 'Heure : jour {day}, {time}Z ({local} locale)',
        'summary.wind': 'Vent : {wind}',
        'summary.calm': 'Calme',
        'summary.variable': 'Variable à {speed}kt',
        'summary.direction': '{degrees}° à {speed}kt',
        'summary.gusts': 'rafales {speed}kt',
        'summary.visibility': 'Visibilité : {visibility}',
        'summary.height': 'Hauteur',
        'summary.percentage': 'Couverture',
        'summary.unknown': 'inconnue',
        'summary.FEW': 'Quelques',
        'summary.SCT': 'Épars',
        'summary.BKN': 'Fragmentés',
        'summary.OVC': 'Couvert',
        'summary.VV': 'Visibilité vert.',
        'summary.unknownAmount': 'Quantité inconnue',
        'summary.temperature': 'Temp : {temperature}',
        'summary.dew': 'Rosée : {dew} / Humidité : {humidity}%',
        'summary.elevation': 'Altitude : {elevation} ft',
        'summary.type': 'Type',
        'summary.frequency': 'Fréquence',
        'setting.english.label': 'Toujours en anglais',
        'setting.english.description': 'Si activé, le widget est en anglais, quelle que soit la langue du simulateur.',
        'setting.tempInCelsius.label': 'Température en °C',
        'setting.tempInCelsius.description': 'Unité de température : °C ou °F',
        'setting.qnhInHpa.label': 'QNH en hPa',
        'setting.qnhInHpa.description': 'Unité du QNH : hPa ou inHg',
        'setting.showDA.label': 'Afficher l\'altitude densité',
        'setting.showDA.description': 'Affiche l\'altitude densité dans le widget',
        'setting.minRwyLengthFt.label': 'Longueur de piste minimale (ft)',
        'setting.minRwyLengthFt.description': 'Longueur minimale des pistes pour la liste des aéroports à proximité (en pieds). 0 désactive le filtre. Valeurs de 0 à 5000 ft.',
        'setting.maxAirportCount.label': 'Nombre maximal d\'aéroports',
        'setting.maxAirportCount.description': 'Nombre maximal d\'aéroports dans la liste à proximité. Valeurs de 2 à 10.',
        'setting.copyMetarToClipboard.label': 'Copier le METAR',
        'setting.copyMetarToClipboard.description': 'Si activé, le METAR est copié dans le presse-papiers lors de sa récupération.',
        'setting.keepOpen.label': 'Garder Otto ouvert',
        'setting.keepOpen.description': 'Si activé, la barre de recherche reste ouverte après la recherche et affiche les informations du METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Afficher le widget',
        'setting.showWidgetAfterMetarFetch.description': 'Si activé, le widget s\'affiche automatiquement après la récupération d\'un METAR.',
    },
    it: {
        'button.densityAltitudeOn': 'DA sì',
        'button.densityAltitudeOff': 'DA no',
        'button.loadPlan': 'Carica piano di volo',
        'button.changePilotId': 'Cambia Pilot ID',
        'button.deletePilotId': 'Elimina',
        'status.noAirport': 'Nessun aeroporto trovato per il codice ICAO {ident}.',
        'status.otherStation': 'Nessun METAR per {ident}, si usa {station}.',
        'status.positionStation': 'METAR per la posizione attuale, si usa {station}.',
        'status.noNearby': 'Nessun aeroporto nei dintorni con piste di almeno {length} ft.',
        'status.loadingPlan': 'Caricamento piano di volo ...',
        'status.invalidPilotId': 'Il Pilot ID contiene solo cifre.',
        'status.unknownPilotId': 'SimBrief non conosce questo Pilot ID.',
        'status.noFlightPlan': 'Nessun piano di volo trovato su SimBrief.',
        'status.noConnection': 'SimBrief non è raggiungibile.',
        'status.loadingTaf': 'Caricamento TAF ...',
        'status.noTaf': 'Nessun TAF valido disponibile.',
        'status.otherTafStation': 'Nessun TAF valido per {ident}, uso {station}.',
        'status.positionTafStation': 'TAF per la posizione attuale, uso {station}.',
        'title.near': 'Vicino a {airport}',
        'heading.current': 'Tempo attuale',
        'heading.supplementary': 'Informazioni supplementari',
        'heading.remarks': 'Note',
        'heading.frequencies': 'Frequenze',
        'heading.details': 'Dettagli',
        'details.none': 'Nessun fenomeno e nessuna nube segnalati',
        'flight.enterPilotId': 'Inserisci una volta il tuo Pilot ID di SimBrief. Lo trovi su simbrief.com nelle impostazioni dell’account.',
        'label.observed': 'Osservato',
        'label.wind': 'Vento',
        'label.visibility': 'Visibilità',
        'label.clouds': 'Nubi',
        'label.temperature': 'T / Rugiada',
        'label.humidity': 'Umidità',
        'label.qnh': 'QNH',
        'label.elevation': 'Elevazione',
        'label.densityAltitude': 'Alt. densità',
        'label.conditions': 'Tempo',
        'label.issued': 'Emesso',
        'label.valid': 'Valido fino',
        'label.tempMax': 'Temp. max',
        'label.tempMin': 'Temp. min',
        'label.windShear': 'Wind shear',
        'label.origin': 'Partenza',
        'label.destination': 'Destinazione',
        'label.alternate': 'Alternato',
        'label.flight': 'Volo',
        'label.aircraft': 'Aereo',
        'label.distance': 'Distanza',
        'label.flightTime': 'Tempo di volo',
        'label.cruise': 'Quota crociera',
        'label.blockFuel': 'Carb. blocco',
        'label.created': 'Creato',
        'label.route': 'Rotta',
        'label.plannedRunway': 'Pista prevista',
        'value.observed': '{time} (giorno {day})',
        'value.windShear': '{wind} a {height} ft',
        'taf.today': 'Oggi (giorno {day}, UTC)',
        'taf.tomorrow': 'Domani (giorno {day}, UTC)',
        'taf.day': 'Giorno {day} (UTC)',
        'taf.now': 'Ora',
        'taf.arrival': 'Arrivo {time}',
        'taf.changing': 'gradualmente entro le {time}',
        'taf.temporary': 'temporaneamente',
        'taf.probability': 'probabilità {probability} %',
        'wind.calm': 'calmo',
        'wind.variable': 'variabile',
        'wind.gusts': 'raffiche {speed} kt',
        'diagram.noWind': 'Calma',
        'diagram.cloudsAbove': 'Nubi oltre {height} ft',
        'list.and': '{list} e {last}',
        'weather.light': '{weather} (debole)',
        'weather.heavy': '{weather} (forte)',
        'weather.vicinity': '{weather} nelle vicinanze',
        'weather.recent': 'di recente: {weather}',
        'weather.thunderstormWith': 'temporale, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'pioviggine',
        'weather.RA': 'pioggia',
        'weather.SN': 'neve',
        'weather.SG': 'neve granulosa',
        'weather.IC': 'cristalli di ghiaccio',
        'weather.PL': 'granuli di ghiaccio',
        'weather.GR': 'grandine',
        'weather.GS': 'grandine piccola o neve tonda',
        'weather.UP': 'precipitazione sconosciuta',
        'weather.BR': 'foschia',
        'weather.FG': 'nebbia',
        'weather.FU': 'fumo',
        'weather.VA': 'cenere vulcanica',
        'weather.DU': 'polvere diffusa',
        'weather.SA': 'sabbia',
        'weather.HZ': 'caligine',
        'weather.PY': 'spruzzi',
        'weather.PO': 'mulinelli di polvere o sabbia',
        'weather.SQ': 'groppi',
        'weather.FC': 'nube a imbuto o tornado',
        'weather.SS': 'tempesta di sabbia',
        'weather.DS': 'tempesta di polvere',
        'weather.SH': 'rovesci',
        'weather.TS': 'temporale',
        'weather.MIFG': 'nebbia bassa',
        'weather.PRFG': 'nebbia parziale',
        'weather.BCFG': 'banchi di nebbia',
        'weather.FZFG': 'nebbia congelantesi',
        'weather.FZDZ': 'pioviggine congelantesi',
        'weather.FZRA': 'pioggia congelantesi',
        'weather.FZUP': 'precipitazione congelantesi sconosciuta',
        'weather.DRSN': 'scaccianeve basso',
        'weather.DRSA': 'sabbia sollevata dal vento a bassa quota',
        'weather.DRDU': 'polvere sollevata dal vento a bassa quota',
        'weather.BLSN': 'scaccianeve alto',
        'weather.BLSA': 'sabbia sollevata dal vento',
        'weather.BLDU': 'polvere sollevata dal vento',
        'weather.BLPY': 'spruzzi sollevati dal vento',
        'weather.light.DZ': 'pioviggine debole',
        'weather.moderate.DZ': 'pioviggine moderata',
        'weather.heavy.DZ': 'pioviggine forte',
        'weather.light.RA': 'pioggia debole',
        'weather.moderate.RA': 'pioggia moderata',
        'weather.heavy.RA': 'pioggia forte',
        'weather.light.SN': 'neve debole',
        'weather.moderate.SN': 'neve moderata',
        'weather.heavy.SN': 'neve forte',
        'weather.light.SG': 'neve granulosa debole',
        'weather.moderate.SG': 'neve granulosa moderata',
        'weather.heavy.SG': 'neve granulosa forte',
        'weather.light.PL': 'granuli di ghiaccio (debole)',
        'weather.moderate.PL': 'granuli di ghiaccio (moderato)',
        'weather.heavy.PL': 'granuli di ghiaccio (forte)',
        'weather.light.GR': 'grandine debole',
        'weather.moderate.GR': 'grandine moderata',
        'weather.heavy.GR': 'grandine forte',
        'weather.light.GS': 'grandine piccola o neve tonda (debole)',
        'weather.moderate.GS': 'grandine piccola o neve tonda (moderata)',
        'weather.heavy.GS': 'grandine piccola o neve tonda (forte)',
        'weather.moderate.SS': 'tempesta di sabbia moderata',
        'weather.heavy.SS': 'forte tempesta di sabbia',
        'weather.moderate.DS': 'tempesta di polvere moderata',
        'weather.heavy.DS': 'forte tempesta di polvere',
        'weather.heavy.FC': 'tornado o tromba marina',
        'weather.light.FZDZ': 'pioviggine congelantesi debole',
        'weather.moderate.FZDZ': 'pioviggine congelantesi moderata',
        'weather.heavy.FZDZ': 'pioviggine congelantesi forte',
        'weather.light.FZRA': 'pioggia congelantesi debole',
        'weather.moderate.FZRA': 'pioggia congelantesi moderata',
        'weather.heavy.FZRA': 'pioggia congelantesi forte',
        'weather.light.SH': 'rovesci deboli',
        'weather.moderate.SH': 'rovesci moderati',
        'weather.heavy.SH': 'forti rovesci',
        'weather.light.SHRA': 'rovesci di pioggia deboli',
        'weather.moderate.SHRA': 'rovesci di pioggia moderati',
        'weather.heavy.SHRA': 'forti rovesci di pioggia',
        'weather.light.SHSN': 'rovesci di neve deboli',
        'weather.moderate.SHSN': 'rovesci di neve moderati',
        'weather.heavy.SHSN': 'forti rovesci di neve',
        'weather.light.SHGR': 'rovesci di grandine deboli',
        'weather.moderate.SHGR': 'rovesci di grandine moderati',
        'weather.heavy.SHGR': 'forti rovesci di grandine',
        'weather.light.SHGS': 'rovesci di grandine piccola o neve tonda deboli',
        'weather.moderate.SHGS': 'rovesci di grandine piccola o neve tonda moderati',
        'weather.heavy.SHGS': 'forti rovesci di grandine piccola o neve tonda',
        'cloud.FEW': 'poche nubi (1-2/8)',
        'cloud.SCT': 'nubi sparse (3-4/8)',
        'cloud.BKN': 'nubi frammentate (5-7/8)',
        'cloud.OVC': 'cielo coperto (8/8)',
        'cloud.unknownAmount': 'nubi in quantità sconosciuta',
        'cloud.CB': 'cumulonembo (nube temporalesca)',
        'cloud.TCU': 'cumulo torreggiante',
        'cloud.at': '{clouds} a {height} ft sopra l\'aeroporto',
        'cloud.atUnknown': '{clouds} ad altezza sconosciuta',
        'cloud.VV': 'cielo non visibile, visibilità verticale {height} ft sopra l\'aeroporto',
        'cloud.noHeight': '{clouds}, altezza non segnalata o sotto l\'aeroporto',
        'cloud.heightUnknown': '(altezza sconosciuta)',
        'rvr.range': 'portata visuale di pista, pista {runway}: {range}',
        'rvr.variable': 'da {from} a {to} {unit}, variabile',
        'rvr.U': 'in aumento',
        'rvr.D': 'in diminuzione',
        'rvr.N': 'invariata',
        'fixed.CAVOK': 'visibilità di 10 km o più, nessuna nube e nessun fenomeno significativi',
        'fixed.NSW': 'nessun fenomeno significativo',
        'fixed.NSC': 'nessuna nube significativa',
        'fixed.NCD': 'nessuna nube rilevata',
        'fixed.SKC': 'cielo sereno',
        'fixed.CLR': 'nessuna nube rilevata dalla stazione automatica (USA: fino a 12000 ft)',
        'trend.TEMPO': 'Previsione (prossime 2 h), temporaneamente: {groups}',
        'trend.BECMG': 'Previsione (prossime 2 h), in evoluzione verso: {groups}',
        'trend.NOSIG': 'Previsione (prossime 2 h): nessun cambiamento significativo',
        'trend.FM': 'dalle {time}',
        'trend.TL': 'fino alle {time}',
        'trend.AT': 'alle {time}',
        'trend.wind': 'vento {wind}',
        'trend.visibility': 'visibilità {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'inizio {time}',
        'remark.ended': 'fine {time}',
        'remark.timeUnknown': 'a ora sconosciuta',
        'remark.to': '-',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'in movimento verso {direction}',
        'remark.movingLittle': 'quasi stazionario',
        'remark.direction.N': 'nord',
        'remark.direction.NE': 'nord-est',
        'remark.direction.E': 'est',
        'remark.direction.SE': 'sud-est',
        'remark.direction.S': 'sud',
        'remark.direction.SW': 'sud-ovest',
        'remark.direction.W': 'ovest',
        'remark.direction.NW': 'nord-ovest',
        'remark.place.OHD': 'sopra l\'aeroporto',
        'remark.place.VC': 'nelle vicinanze',
        'remark.place.DSNT': 'distante (oltre 10 mi)',
        'remark.place.ALQDS': 'in tutte le direzioni',
        'remark.runway': 'pista {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'nube a imbuto',
        'remark.WATERSPOUT': 'tromba marina',
        'remark.DUSTDEVIL': 'mulinello di polvere o sabbia',
        'remark.station1': 'stazione automatica, non distingue la pioggia dalla neve',
        'remark.station2': 'stazione automatica, distingue la pioggia dalla neve',
        'remark.augmented': 'integrata da un osservatore',
        'remark.peakWind': 'vento massimo {wind} alle {time}',
        'remark.windShift': 'salto di vento alle {time}',
        'remark.windShiftFront': 'salto di vento alle {time}, passaggio di un fronte',
        'remark.visibilityTWR': 'visibilità dalla torre {visibility}',
        'remark.visibilitySFC': 'visibilità al suolo {visibility}',
        'remark.visibilityVariable': 'visibilità variabile tra {from} e {to}',
        'remark.visibilityAt': 'visibilità, {place}: {visibility}',
        'remark.lightning': 'fulmini',
        'remark.lightning.OCNL': 'occasionali',
        'remark.lightning.FRQ': 'frequenti',
        'remark.lightning.CONS': 'continui',
        'remark.lightning.CG': 'nube-suolo',
        'remark.lightning.IC': 'nella nube',
        'remark.lightning.CC': 'nube-nube',
        'remark.lightning.CA': 'nube-aria',
        'remark.cloud.CB': 'cumulonembo (nube temporalesca)',
        'remark.cloud.TCU': 'cumulo torreggiante',
        'remark.cloud.CBMAM': 'cumulonembo con mammatus',
        'remark.cloud.ACSL': 'altocumuli lenticolari stazionari (onde orografiche)',
        'remark.cloud.SCSL': 'stratocumuli lenticolari stazionari (onde orografiche)',
        'remark.cloud.CCSL': 'cirrocumuli lenticolari stazionari (onde orografiche)',
        'remark.cloud.VIRGA': 'virga (precipitazione che non raggiunge il suolo)',
        'remark.hail': 'chicchi di grandine fino a {size}',
        'remark.hailSmaller': 'chicchi di grandine inferiori a {size}',
        'remark.ceilingVariable': 'base delle nubi variabile tra {from} e {to} ft sopra l\'aeroporto',
        'remark.ceilingAt': 'base delle nubi, {place}: {height} ft sopra l\'aeroporto',
        'remark.obscuration': '{weather} al suolo, copre {eighths} del cielo',
        'remark.obscurationAloft': '{weather} a {height} ft sopra l\'aeroporto, copre {eighths} del cielo',
        'remark.skyVariable': 'copertura variabile: da {from} a {to}',
        'remark.skyVariableAt': 'copertura a {height} ft sopra l\'aeroporto variabile: da {from} a {to}',
        'remark.pressureRising': 'pressione in rapido aumento',
        'remark.pressureFalling': 'pressione in rapida diminuzione',
        'remark.seaLevelPressure': 'pressione al livello del mare {pressure} hPa',
        'remark.seaLevelPressureMissing': 'pressione al livello del mare non disponibile',
        'remark.mishap': 'incidente aereo',
        'remark.noSpeci': 'nessun bollettino speciale tra quelli regolari',
        'remark.snowIncreasing': 'neve in rapido aumento: {increase} nell\'ultima ora, {depth} al suolo',
        'remark.temperature': 'temperatura {temperature}, punto di rugiada mancante',
        'remark.temperatureDew': 'temperatura {temperature}, punto di rugiada {dew}',
        'remark.sensor.RVRNO': 'portata visuale di pista non disponibile',
        'remark.sensor.PWINO': 'sensore dei fenomeni meteo fuori servizio',
        'remark.sensor.PNO': 'pluviometro fuori servizio',
        'remark.sensor.FZRANO': 'sensore di pioggia congelantesi fuori servizio',
        'remark.sensor.TSNO': 'rilevamento dei fulmini fuori servizio',
        'remark.sensor.VISNO': 'secondo sensore di visibilità fuori servizio',
        'remark.sensor.CHINO': 'secondo sensore della base delle nubi fuori servizio',
        'remark.maintenance': 'la stazione richiede manutenzione',
        'remark.pressureChange': 'variazione di pressione nelle ultime 3 h: {change} hPa',
        'remark.cloudTypes': 'tipi di nubi (codici OMM): basse {low}, medie {middle}, alte {high}',
        'remark.amountUnknown': 'quantità sconosciuta',
        'remark.trace': 'tracce, non misurabili',
        'remark.precipitationHour': 'precipitazioni nell\'ultima ora: {amount}',
        'remark.precipitation': 'precipitazioni nelle ultime {hours} h: {amount}',
        'remark.ice': 'accumulo di ghiaccio in {hours} h: {amount}',
        'remark.snowDepth': 'altezza della neve {depth}',
        'remark.snowWater': 'equivalente in acqua della neve al suolo: {amount}',
        'remark.sunshine': 'soleggiamento: {minutes} min',
        'remark.temperatureDay': 'ultime 24 h: massima {max}, minima {min}',
        'remark.temperatureMax': 'temperatura massima delle ultime 6 h: {temperature}',
        'remark.temperatureMin': 'temperatura minima delle ultime 6 h: {temperature}',
        'widget.noMetar': 'Nessun METAR caricato',
        'warning.preset': 'Preset "{name}" attivo, il METAR indica il meteo reale.',
        'warning.presetTaf': 'Preset "{name}" attivo, il TAF prevede il meteo reale.',
        'warning.oldPlan': 'La partenza prevista era {departure}. Piste, meteo e alternato potrebbero non essere aggiornati. Aggiorna il volo in SimBrief.',
        'widget.inAir': 'In volo',
        'search.icao': 'Inserire un codice ICAO per ottenere il METAR',
        'search.position': 'Ottenere il METAR vicino alla posizione attuale dell\'aereo',
        'search.nearby': 'Elencare gli aeroporti nei dintorni con distanza e rilevamento',
        'search.showHide': 'Mostra, nasconde o alterna il widget Metar2',
        'search.airport': 'Distanza: {distance} mi, rilevamento: {bearing}, pista {runway}: {length} ft',
        'summary.station': 'Stazione: {station}',
        'summary.time': 'Ora: giorno {day}, {time}Z ({local} locale)',
        'summary.wind': 'Vento: {wind}',
        'summary.calm': 'Calmo',
        'summary.variable': 'Variabile a {speed}kt',
        'summary.direction': '{degrees}° a {speed}kt',
        'summary.gusts': 'raffiche {speed}kt',
        'summary.visibility': 'Visibilità: {visibility}',
        'summary.height': 'Altezza',
        'summary.percentage': 'Copertura',
        'summary.unknown': 'sconosciuta',
        'summary.FEW': 'Poche',
        'summary.SCT': 'Sparse',
        'summary.BKN': 'Frammentate',
        'summary.OVC': 'Coperto',
        'summary.VV': 'Visibilità vert.',
        'summary.unknownAmount': 'Quantità sconosciuta',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Rugiada: {dew} / Umidità: {humidity}%',
        'summary.elevation': 'Elevazione: {elevation} ft',
        'summary.type': 'Tipo',
        'summary.frequency': 'Frequenza',
        'setting.english.label': 'Sempre in inglese',
        'setting.english.description': 'Se attivo, il widget è in inglese, qualunque sia la lingua del simulatore.',
        'setting.tempInCelsius.label': 'Temperatura in °C',
        'setting.tempInCelsius.description': 'Unità della temperatura: °C o °F',
        'setting.qnhInHpa.label': 'QNH in hPa',
        'setting.qnhInHpa.description': 'Unità del QNH: hPa o inHg',
        'setting.showDA.label': 'Mostra altitudine di densità',
        'setting.showDA.description': 'Mostra l\'altitudine di densità nel widget',
        'setting.minRwyLengthFt.label': 'Lunghezza minima pista (ft)',
        'setting.minRwyLengthFt.description': 'Lunghezza minima delle piste per l\'elenco degli aeroporti nei dintorni (in piedi). 0 disattiva il filtro. Valori da 0 a 5000 ft.',
        'setting.maxAirportCount.label': 'Numero massimo di aeroporti',
        'setting.maxAirportCount.description': 'Numero massimo di aeroporti nell\'elenco dei dintorni. Valori da 2 a 10.',
        'setting.copyMetarToClipboard.label': 'Copia METAR',
        'setting.copyMetarToClipboard.description': 'Se attivo, il METAR viene copiato negli appunti quando viene richiesto.',
        'setting.keepOpen.label': 'Mantieni Otto aperto',
        'setting.keepOpen.description': 'Se attivo, la barra di ricerca resta aperta dopo la ricerca e mostra le informazioni del METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Mostra widget',
        'setting.showWidgetAfterMetarFetch.description': 'Se attivo, il widget viene mostrato automaticamente dopo aver ottenuto un METAR.',
    },
    ja: {
        'button.densityAltitudeOn': 'DA オン',
        'button.densityAltitudeOff': 'DA オフ',
        'button.loadPlan': '飛行計画を読み込む',
        'button.changePilotId': 'Pilot IDを変更',
        'button.deletePilotId': '削除',
        'status.noAirport': 'ICAOコード {ident} の空港が見つかりません。',
        'status.otherStation': '{ident} のMETARがないため、{station} を使用します。',
        'status.positionStation': '現在地のMETAR、{station} を使用します。',
        'status.noNearby': '{length} ft以上の滑走路がある空港は周辺にありません。',
        'status.loadingPlan': '飛行計画を読み込み中 ...',
        'status.invalidPilotId': 'Pilot IDは数字のみです。',
        'status.unknownPilotId': 'SimBriefにこのPilot IDはありません。',
        'status.noFlightPlan': 'SimBriefに飛行計画が見つかりません。',
        'status.noConnection': 'SimBriefに接続できません。',
        'status.loadingTaf': 'TAFを読み込み中 ...',
        'status.noTaf': '有効なTAFがありません。',
        'status.otherTafStation': '{ident}の有効なTAFがないため、{station}を使用します。',
        'status.positionTafStation': '現在位置のTAF、{station}を使用します。',
        'title.near': '{airport} 付近',
        'heading.current': '現在の天気',
        'heading.supplementary': '補足情報',
        'heading.remarks': '備考',
        'heading.frequencies': '周波数',
        'heading.details': '詳細',
        'details.none': '天気現象と雲の報告なし',
        'flight.enterPilotId': 'SimBriefのPilot IDを一度だけ入力してください。simbrief.comのアカウント設定で確認できます。',
        'label.observed': '観測',
        'label.wind': '風',
        'label.visibility': '視程',
        'label.clouds': '雲',
        'label.temperature': '気温 / 露点',
        'label.humidity': '湿度',
        'label.qnh': 'QNH',
        'label.elevation': '標高',
        'label.densityAltitude': '密度高度',
        'label.conditions': '天気',
        'label.issued': '発表',
        'label.valid': '有効期限',
        'label.tempMax': '最高気温',
        'label.tempMin': '最低気温',
        'label.windShear': 'ウインドシア',
        'label.origin': '出発地',
        'label.destination': '目的地',
        'label.alternate': '代替空港',
        'label.flight': '便名',
        'label.aircraft': '機体',
        'label.distance': '距離',
        'label.flightTime': '飛行時間',
        'label.cruise': '巡航高度',
        'label.blockFuel': 'ブロック燃料',
        'label.created': '作成日時',
        'label.route': '経路',
        'label.plannedRunway': '予定滑走路',
        'value.observed': '{time} ({day}日)',
        'value.windShear': '高度{height} ftで{wind}',
        'taf.today': '今日({day}日、UTC)',
        'taf.tomorrow': '明日({day}日、UTC)',
        'taf.day': '{day}日(UTC)',
        'taf.now': '現在',
        'taf.arrival': '到着 {time}',
        'taf.changing': '{time}までに徐々に変化',
        'taf.temporary': '一時的',
        'taf.probability': '確率{probability} %',
        'wind.calm': '静穏',
        'wind.variable': '風向不定',
        'wind.gusts': '最大瞬間 {speed} kt',
        'diagram.noWind': '静穏',
        'diagram.cloudsAbove': '{height} ftより上に雲',
        'list.and': '{list}、{last}',
        'weather.light': '{weather}(弱)',
        'weather.heavy': '{weather}(強)',
        'weather.vicinity': '周辺に{weather}',
        'weather.recent': '直前: {weather}',
        'weather.thunderstormWith': '雷電、{weather}',
        'weather.showersOf': '{showers}({weather})',
        'weather.DZ': '霧雨',
        'weather.RA': '雨',
        'weather.SN': '雪',
        'weather.SG': '霧雪',
        'weather.IC': '細氷',
        'weather.PL': '凍雨',
        'weather.GR': 'ひょう',
        'weather.GS': '氷あられまたは雪あられ',
        'weather.UP': '種類不明の降水',
        'weather.BR': 'もや',
        'weather.FG': '霧',
        'weather.FU': '煙',
        'weather.VA': '火山灰',
        'weather.DU': '広範囲のちり',
        'weather.SA': '砂',
        'weather.HZ': '煙霧',
        'weather.PY': 'しぶき',
        'weather.PO': 'じん旋風または砂旋風',
        'weather.SQ': 'スコール',
        'weather.FC': 'ろうと雲または竜巻',
        'weather.SS': '砂嵐',
        'weather.DS': 'ちり嵐',
        'weather.SH': 'しゅう雨性降水',
        'weather.TS': '雷電',
        'weather.MIFG': '地霧',
        'weather.PRFG': '部分的な霧',
        'weather.BCFG': '散在する霧',
        'weather.FZFG': '着氷性の霧',
        'weather.FZDZ': '着氷性の霧雨',
        'weather.FZRA': '着氷性の雨',
        'weather.FZUP': '種類不明の着氷性降水',
        'weather.DRSN': '低い地ふぶき',
        'weather.DRSA': '低い飛砂',
        'weather.DRDU': '低い風じん',
        'weather.BLSN': '高い地ふぶき',
        'weather.BLSA': '高い飛砂',
        'weather.BLDU': '高い風じん',
        'weather.BLPY': '高いしぶき',
        'weather.light.DZ': '弱い霧雨',
        'weather.moderate.DZ': '並の霧雨',
        'weather.heavy.DZ': '強い霧雨',
        'weather.light.RA': '弱い雨',
        'weather.moderate.RA': '並の雨',
        'weather.heavy.RA': '強い雨',
        'weather.light.SN': '弱い雪',
        'weather.moderate.SN': '並の雪',
        'weather.heavy.SN': '強い雪',
        'weather.light.SG': '弱い霧雪',
        'weather.moderate.SG': '並の霧雪',
        'weather.heavy.SG': '強い霧雪',
        'weather.light.PL': '弱い凍雨',
        'weather.moderate.PL': '並の凍雨',
        'weather.heavy.PL': '強い凍雨',
        'weather.light.GR': '弱いひょう',
        'weather.moderate.GR': '並のひょう',
        'weather.heavy.GR': '強いひょう',
        'weather.light.GS': '弱い氷あられまたは雪あられ',
        'weather.moderate.GS': '並の氷あられまたは雪あられ',
        'weather.heavy.GS': '強い氷あられまたは雪あられ',
        'weather.moderate.SS': '並の砂嵐',
        'weather.heavy.SS': '強い砂嵐',
        'weather.moderate.DS': '並のちり嵐',
        'weather.heavy.DS': '強いちり嵐',
        'weather.heavy.FC': '竜巻または水上竜巻',
        'weather.light.FZDZ': '弱い着氷性の霧雨',
        'weather.moderate.FZDZ': '並の着氷性の霧雨',
        'weather.heavy.FZDZ': '強い着氷性の霧雨',
        'weather.light.FZRA': '弱い着氷性の雨',
        'weather.moderate.FZRA': '並の着氷性の雨',
        'weather.heavy.FZRA': '強い着氷性の雨',
        'weather.light.SH': '弱いしゅう雨性降水',
        'weather.moderate.SH': '並のしゅう雨性降水',
        'weather.heavy.SH': '強いしゅう雨性降水',
        'weather.light.SHRA': '弱いしゅう雨',
        'weather.moderate.SHRA': '並のしゅう雨',
        'weather.heavy.SHRA': '強いしゅう雨',
        'weather.light.SHSN': '弱いしゅう雪',
        'weather.moderate.SHSN': '並のしゅう雪',
        'weather.heavy.SHSN': '強いしゅう雪',
        'weather.light.SHGR': '弱いしゅう雨性のひょう',
        'weather.moderate.SHGR': '並のしゅう雨性のひょう',
        'weather.heavy.SHGR': '強いしゅう雨性のひょう',
        'weather.light.SHGS': '弱いしゅう雨性の氷あられまたは雪あられ',
        'weather.moderate.SHGS': '並のしゅう雨性の氷あられまたは雪あられ',
        'weather.heavy.SHGS': '強いしゅう雨性の氷あられまたは雪あられ',
        'cloud.FEW': '少ない雲 (1-2/8)',
        'cloud.SCT': '散在する雲 (3-4/8)',
        'cloud.BKN': '切れ間のある雲 (5-7/8)',
        'cloud.OVC': '全天を覆う雲 (8/8)',
        'cloud.unknownAmount': '雲量不明の雲',
        'cloud.CB': '積乱雲 (雷雲)',
        'cloud.TCU': '塔状積雲',
        'cloud.at': '飛行場上空 {height} ftに{clouds}',
        'cloud.atUnknown': '{clouds}、高さ不明',
        'cloud.VV': '天空不明、鉛直視程 {height} ft',
        'cloud.noHeight': '{clouds}、高さの報告なしまたは飛行場より下',
        'cloud.heightUnknown': '(高さ不明)',
        'rvr.range': '滑走路視距離、滑走路 {runway}: {range}',
        'rvr.variable': '{from}から{to} {unit}、変動',
        'rvr.U': '増加中',
        'rvr.D': '減少中',
        'rvr.N': '変化なし',
        'fixed.CAVOK': '視程10 km以上、重要な雲と天気なし',
        'fixed.NSW': '重要な天気なし',
        'fixed.NSC': '重要な雲なし',
        'fixed.NCD': '雲は検出されず',
        'fixed.SKC': '快晴',
        'fixed.CLR': '自動観測所で雲は検出されず (米国: 12000 ftまで)',
        'trend.TEMPO': '予報 (今後2時間)、一時的に: {groups}',
        'trend.BECMG': '予報 (今後2時間)、次の状態へ変化: {groups}',
        'trend.NOSIG': '予報 (今後2時間): 重要な変化なし',
        'trend.FM': '{time}から',
        'trend.TL': '{time}まで',
        'trend.AT': '{time}に',
        'trend.wind': '風 {wind}',
        'trend.visibility': '視程 {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': '{time}に開始',
        'remark.ended': '{time}に終了',
        'remark.timeUnknown': '時刻不明',
        'remark.to': 'から',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': '{direction}へ移動',
        'remark.movingLittle': 'ほぼ停滞',
        'remark.direction.N': '北',
        'remark.direction.NE': '北東',
        'remark.direction.E': '東',
        'remark.direction.SE': '南東',
        'remark.direction.S': '南',
        'remark.direction.SW': '南西',
        'remark.direction.W': '西',
        'remark.direction.NW': '北西',
        'remark.place.OHD': '飛行場上空',
        'remark.place.VC': '周辺',
        'remark.place.DSNT': '遠方 (10 mi超)',
        'remark.place.ALQDS': '全方向',
        'remark.runway': '滑走路 {runway}',
        'remark.TORNADO': '竜巻',
        'remark.FUNNELCLOUD': 'ろうと雲',
        'remark.WATERSPOUT': '水上竜巻',
        'remark.DUSTDEVIL': 'じん旋風または砂旋風',
        'remark.station1': '自動観測所、雨と雪を区別できない',
        'remark.station2': '自動観測所、雨と雪を区別できる',
        'remark.augmented': '観測者による補足あり',
        'remark.peakWind': '最大風 {wind}、{time}',
        'remark.windShift': '風の急変、{time}',
        'remark.windShiftFront': '風の急変、{time}、前線通過',
        'remark.visibilityTWR': '管制塔からの視程 {visibility}',
        'remark.visibilitySFC': '地上の視程 {visibility}',
        'remark.visibilityVariable': '視程が{from}から{to}の間で変動',
        'remark.visibilityAt': '視程、{place}: {visibility}',
        'remark.lightning': '雷光',
        'remark.lightning.OCNL': '時々',
        'remark.lightning.FRQ': '頻繁',
        'remark.lightning.CONS': '連続',
        'remark.lightning.CG': '対地放電',
        'remark.lightning.IC': '雲内',
        'remark.lightning.CC': '雲間',
        'remark.lightning.CA': '雲と大気間',
        'remark.cloud.CB': '積乱雲 (雷雲)',
        'remark.cloud.TCU': '塔状積雲',
        'remark.cloud.CBMAM': '乳房雲を伴う積乱雲',
        'remark.cloud.ACSL': '停滞するレンズ状高積雲 (山岳波)',
        'remark.cloud.SCSL': '停滞するレンズ状層積雲 (山岳波)',
        'remark.cloud.CCSL': '停滞するレンズ状巻積雲 (山岳波)',
        'remark.cloud.VIRGA': '尾流雲 (地面に達しない降水)',
        'remark.hail': 'ひょうの大きさ {size}まで',
        'remark.hailSmaller': 'ひょうの大きさ {size}未満',
        'remark.ceilingVariable': '雲高が飛行場上空{from}から{to} ftの間で変動',
        'remark.ceilingAt': '雲高、{place}: 飛行場上空 {height} ft',
        'remark.obscuration': '地上に{weather}、空の{eighths}を覆う',
        'remark.obscurationAloft': '飛行場上空 {height} ftに{weather}、空の{eighths}を覆う',
        'remark.skyVariable': '雲量が変動: {from}から{to}',
        'remark.skyVariableAt': '飛行場上空 {height} ftの雲量が変動: {from}から{to}',
        'remark.pressureRising': '気圧が急上昇中',
        'remark.pressureFalling': '気圧が急降下中',
        'remark.seaLevelPressure': '海面気圧 {pressure} hPa',
        'remark.seaLevelPressureMissing': '海面気圧なし',
        'remark.mishap': '航空機事故',
        'remark.noSpeci': '定時通報の間に特別通報なし',
        'remark.snowIncreasing': '積雪が急増中: 過去1時間に{increase}、地上に{depth}',
        'remark.temperature': '気温 {temperature}、露点なし',
        'remark.temperatureDew': '気温 {temperature}、露点 {dew}',
        'remark.sensor.RVRNO': '滑走路視距離なし',
        'remark.sensor.PWINO': '天気センサー故障中',
        'remark.sensor.PNO': '雨量計故障中',
        'remark.sensor.FZRANO': '着氷性の雨センサー故障中',
        'remark.sensor.TSNO': '雷検知故障中',
        'remark.sensor.VISNO': '第2視程センサー故障中',
        'remark.sensor.CHINO': '第2雲高センサー故障中',
        'remark.maintenance': '観測所は整備が必要',
        'remark.pressureChange': '過去3時間の気圧変化: {change} hPa',
        'remark.cloudTypes': '雲の種類 (WMOコード): 下層 {low}、中層 {middle}、上層 {high}',
        'remark.amountUnknown': '量は不明',
        'remark.trace': '微量、測定不能',
        'remark.precipitationHour': '過去1時間の降水量: {amount}',
        'remark.precipitation': '過去{hours}時間の降水量: {amount}',
        'remark.ice': '{hours}時間の着氷量: {amount}',
        'remark.snowDepth': '積雪の深さ {depth}',
        'remark.snowWater': '積雪の水量: {amount}',
        'remark.sunshine': '日照: {minutes}分',
        'remark.temperatureDay': '過去24時間: 最高 {max}、最低 {min}',
        'remark.temperatureMax': '過去6時間の最高気温: {temperature}',
        'remark.temperatureMin': '過去6時間の最低気温: {temperature}',
        'widget.noMetar': 'METARが読み込まれていません',
        'warning.preset': 'プリセット「{name}」が有効です。METARは実際の天気を示します。',
        'warning.presetTaf': 'プリセット「{name}」が有効です。TAFは実際の天気を予報します。',
        'warning.oldPlan': '出発予定は{departure}でした。滑走路、気象、代替空港が古い可能性があります。SimBriefでフライトを更新してください。',
        'widget.inAir': '飛行中',
        'search.icao': 'ICAOコードを入力してMETARを取得',
        'search.position': '航空機の現在地に近いMETARを取得',
        'search.nearby': '周辺の空港を距離と方位付きで表示',
        'search.showHide': 'Metar2ウィジェットを表示、非表示、または切り替え',
        'search.airport': '距離: {distance} mi、方位: {bearing}、滑走路 {runway}: {length} ft',
        'summary.station': '観測所: {station}',
        'summary.time': '時刻: {day}日 {time}Z (現地 {local})',
        'summary.wind': '風: {wind}',
        'summary.calm': '静穏',
        'summary.variable': '風向不定 {speed}kt',
        'summary.direction': '{degrees}° {speed}kt',
        'summary.gusts': '最大瞬間 {speed}kt',
        'summary.visibility': '視程: {visibility}',
        'summary.height': '高さ',
        'summary.percentage': '雲量',
        'summary.unknown': '不明',
        'summary.FEW': '少ない',
        'summary.SCT': '散在',
        'summary.BKN': '切れ間あり',
        'summary.OVC': '全天',
        'summary.VV': '鉛直視程',
        'summary.unknownAmount': '雲量不明',
        'summary.temperature': '気温: {temperature}',
        'summary.dew': '露点: {dew} / 湿度: {humidity}%',
        'summary.elevation': '標高: {elevation} ft',
        'summary.type': '種類',
        'summary.frequency': '周波数',
        'setting.english.label': '常に英語',
        'setting.english.description': '有効にすると、シミュレーターの言語に関係なくウィジェットが英語になります。',
        'setting.tempInCelsius.label': '気温を°Cで表示',
        'setting.tempInCelsius.description': '気温の単位: °Cまたは°F',
        'setting.qnhInHpa.label': 'QNHをhPaで表示',
        'setting.qnhInHpa.description': 'QNHの単位: hPaまたはinHg',
        'setting.showDA.label': '密度高度を表示',
        'setting.showDA.description': 'ウィジェットに密度高度を表示します',
        'setting.minRwyLengthFt.label': '最小滑走路長 (ft)',
        'setting.minRwyLengthFt.description': '周辺空港の一覧に含める滑走路の最小の長さ (フィート)。0でフィルター無効。0から5000 ftまで。',
        'setting.maxAirportCount.label': '最大空港数',
        'setting.maxAirportCount.description': '周辺の一覧に表示する空港の最大数。2から10まで。',
        'setting.copyMetarToClipboard.label': 'METARをコピー',
        'setting.copyMetarToClipboard.description': '有効にすると、取得時にMETARをクリップボードにコピーします。',
        'setting.keepOpen.label': 'Ottoを開いたままにする',
        'setting.keepOpen.description': '有効にすると、検索後も検索バーを開いたままMETAR情報を表示します。',
        'setting.showWidgetAfterMetarFetch.label': 'ウィジェットを表示',
        'setting.showWidgetAfterMetarFetch.description': '有効にすると、METARの取得後にウィジェットを自動的に表示します。',
    },
    ko: {
        'button.densityAltitudeOn': 'DA 켬',
        'button.densityAltitudeOff': 'DA 끔',
        'button.loadPlan': '비행 계획 불러오기',
        'button.changePilotId': 'Pilot ID 변경',
        'button.deletePilotId': '삭제',
        'status.noAirport': 'ICAO 코드 {ident}에 해당하는 공항이 없습니다.',
        'status.otherStation': '{ident}의 METAR가 없어 {station} 사용.',
        'status.positionStation': '현재 위치의 METAR, {station} 사용.',
        'status.noNearby': '주변에 {length} ft 이상의 활주로가 있는 공항이 없습니다.',
        'status.loadingPlan': '비행 계획 불러오는 중 ...',
        'status.invalidPilotId': 'Pilot ID는 숫자로만 되어 있습니다.',
        'status.unknownPilotId': 'SimBrief에 없는 Pilot ID입니다.',
        'status.noFlightPlan': 'SimBrief에서 비행 계획을 찾을 수 없습니다.',
        'status.noConnection': 'SimBrief에 연결할 수 없습니다.',
        'status.loadingTaf': 'TAF 불러오는 중 ...',
        'status.noTaf': '유효한 TAF가 없습니다.',
        'status.otherTafStation': '{ident}의 유효한 TAF가 없어 {station}을(를) 사용합니다.',
        'status.positionTafStation': '현재 위치의 TAF, {station} 사용.',
        'title.near': '{airport} 부근',
        'heading.current': '현재 날씨',
        'heading.supplementary': '추가 정보',
        'heading.remarks': '비고',
        'heading.frequencies': '주파수',
        'heading.details': '세부 정보',
        'details.none': '보고된 날씨 현상과 구름 없음',
        'flight.enterPilotId': 'SimBrief Pilot ID를 한 번만 입력하세요. simbrief.com의 계정 설정에서 확인할 수 있습니다.',
        'label.observed': '관측',
        'label.wind': '바람',
        'label.visibility': '시정',
        'label.clouds': '구름',
        'label.temperature': '기온 / 이슬점',
        'label.humidity': '습도',
        'label.qnh': 'QNH',
        'label.elevation': '표고',
        'label.densityAltitude': '밀도고도',
        'label.conditions': '날씨',
        'label.issued': '발표',
        'label.valid': '유효 기한',
        'label.tempMax': '최고 기온',
        'label.tempMin': '최저 기온',
        'label.windShear': '윈드시어',
        'label.origin': '출발지',
        'label.destination': '목적지',
        'label.alternate': '교체 공항',
        'label.flight': '항공편',
        'label.aircraft': '항공기',
        'label.distance': '거리',
        'label.flightTime': '비행 시간',
        'label.cruise': '순항 고도',
        'label.blockFuel': '블록 연료',
        'label.created': '작성 시각',
        'label.route': '항로',
        'label.plannedRunway': '예정 활주로',
        'value.observed': '{time} ({day}일)',
        'value.windShear': '{height} ft에서 {wind}',
        'taf.today': '오늘 ({day}일, UTC)',
        'taf.tomorrow': '내일 ({day}일, UTC)',
        'taf.day': '{day}일 (UTC)',
        'taf.now': '현재',
        'taf.arrival': '도착 {time}',
        'taf.changing': '{time}까지 점차 변화',
        'taf.temporary': '일시적',
        'taf.probability': '확률 {probability} %',
        'wind.calm': '고요',
        'wind.variable': '풍향 변동',
        'wind.gusts': '돌풍 {speed} kt',
        'diagram.noWind': '바람 고요',
        'diagram.cloudsAbove': '{height} ft 위에 구름',
        'list.and': '{list}, {last}',
        'weather.light': '{weather} (약함)',
        'weather.heavy': '{weather} (강함)',
        'weather.vicinity': '주변에 {weather}',
        'weather.recent': '최근: {weather}',
        'weather.thunderstormWith': '뇌우, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': '이슬비',
        'weather.RA': '비',
        'weather.SN': '눈',
        'weather.SG': '쌀알눈',
        'weather.IC': '빙정',
        'weather.PL': '얼음싸라기',
        'weather.GR': '우박',
        'weather.GS': '작은 우박 또는 싸락눈',
        'weather.UP': '알 수 없는 강수',
        'weather.BR': '박무',
        'weather.FG': '안개',
        'weather.FU': '연기',
        'weather.VA': '화산재',
        'weather.DU': '널리 퍼진 먼지',
        'weather.SA': '모래',
        'weather.HZ': '연무',
        'weather.PY': '물보라',
        'weather.PO': '먼지 또는 모래 회오리',
        'weather.SQ': '스콜',
        'weather.FC': '깔때기구름 또는 토네이도',
        'weather.SS': '모래폭풍',
        'weather.DS': '먼지폭풍',
        'weather.SH': '소나기',
        'weather.TS': '뇌우',
        'weather.MIFG': '얕은 안개',
        'weather.PRFG': '부분 안개',
        'weather.BCFG': '조각 안개',
        'weather.FZFG': '어는 안개',
        'weather.FZDZ': '어는 이슬비',
        'weather.FZRA': '어는 비',
        'weather.FZUP': '알 수 없는 어는 강수',
        'weather.DRSN': '낮게 날리는 눈',
        'weather.DRSA': '낮게 날리는 모래',
        'weather.DRDU': '낮게 날리는 먼지',
        'weather.BLSN': '높게 날리는 눈',
        'weather.BLSA': '높게 날리는 모래',
        'weather.BLDU': '높게 날리는 먼지',
        'weather.BLPY': '높게 날리는 물보라',
        'weather.light.DZ': '약한 이슬비',
        'weather.moderate.DZ': '보통 이슬비',
        'weather.heavy.DZ': '강한 이슬비',
        'weather.light.RA': '약한 비',
        'weather.moderate.RA': '보통 비',
        'weather.heavy.RA': '강한 비',
        'weather.light.SN': '약한 눈',
        'weather.moderate.SN': '보통 눈',
        'weather.heavy.SN': '강한 눈',
        'weather.light.SG': '약한 쌀알눈',
        'weather.moderate.SG': '보통 쌀알눈',
        'weather.heavy.SG': '강한 쌀알눈',
        'weather.light.PL': '약한 얼음싸라기',
        'weather.moderate.PL': '보통 얼음싸라기',
        'weather.heavy.PL': '강한 얼음싸라기',
        'weather.light.GR': '약한 우박',
        'weather.moderate.GR': '보통 우박',
        'weather.heavy.GR': '강한 우박',
        'weather.light.GS': '약한 작은 우박 또는 싸락눈',
        'weather.moderate.GS': '보통 작은 우박 또는 싸락눈',
        'weather.heavy.GS': '강한 작은 우박 또는 싸락눈',
        'weather.moderate.SS': '보통 모래폭풍',
        'weather.heavy.SS': '강한 모래폭풍',
        'weather.moderate.DS': '보통 먼지폭풍',
        'weather.heavy.DS': '강한 먼지폭풍',
        'weather.heavy.FC': '토네이도 또는 용오름',
        'weather.light.FZDZ': '약한 어는 이슬비',
        'weather.moderate.FZDZ': '보통 어는 이슬비',
        'weather.heavy.FZDZ': '강한 어는 이슬비',
        'weather.light.FZRA': '약한 어는 비',
        'weather.moderate.FZRA': '보통 어는 비',
        'weather.heavy.FZRA': '강한 어는 비',
        'weather.light.SH': '약한 소나기',
        'weather.moderate.SH': '보통 소나기',
        'weather.heavy.SH': '강한 소나기',
        'weather.light.SHRA': '약한 소나기',
        'weather.moderate.SHRA': '보통 소나기',
        'weather.heavy.SHRA': '강한 소나기',
        'weather.light.SHSN': '약한 소낙눈',
        'weather.moderate.SHSN': '보통 소낙눈',
        'weather.heavy.SHSN': '강한 소낙눈',
        'weather.light.SHGR': '약한 소나기성 우박',
        'weather.moderate.SHGR': '보통 소나기성 우박',
        'weather.heavy.SHGR': '강한 소나기성 우박',
        'weather.light.SHGS': '약한 소나기성 작은 우박 또는 싸락눈',
        'weather.moderate.SHGS': '보통 소나기성 작은 우박 또는 싸락눈',
        'weather.heavy.SHGS': '강한 소나기성 작은 우박 또는 싸락눈',
        'cloud.FEW': '적은 구름 (1-2/8)',
        'cloud.SCT': '흩어진 구름 (3-4/8)',
        'cloud.BKN': '틈이 있는 구름 (5-7/8)',
        'cloud.OVC': '완전히 흐림 (8/8)',
        'cloud.unknownAmount': '양을 알 수 없는 구름',
        'cloud.CB': '적란운 (뇌운)',
        'cloud.TCU': '탑상 적운',
        'cloud.at': '비행장 위 {height} ft에 {clouds}',
        'cloud.atUnknown': '{clouds}, 높이 알 수 없음',
        'cloud.VV': '하늘이 보이지 않음, 수직시정 {height} ft',
        'cloud.noHeight': '{clouds}, 높이가 보고되지 않았거나 비행장보다 낮음',
        'cloud.heightUnknown': '(높이 알 수 없음)',
        'rvr.range': '활주로 가시거리, 활주로 {runway}: {range}',
        'rvr.variable': '{from}~{to} {unit}, 변동',
        'rvr.U': '증가 중',
        'rvr.D': '감소 중',
        'rvr.N': '변화 없음',
        'fixed.CAVOK': '시정 10 km 이상, 중요한 구름과 날씨 없음',
        'fixed.NSW': '중요한 날씨 없음',
        'fixed.NSC': '중요한 구름 없음',
        'fixed.NCD': '감지된 구름 없음',
        'fixed.SKC': '맑은 하늘',
        'fixed.CLR': '자동 관측소에서 감지된 구름 없음 (미국: 12000 ft까지)',
        'trend.TEMPO': '예보 (향후 2시간), 일시적으로: {groups}',
        'trend.BECMG': '예보 (향후 2시간), 다음으로 변화: {groups}',
        'trend.NOSIG': '예보 (향후 2시간): 중요한 변화 없음',
        'trend.FM': '{time}부터',
        'trend.TL': '{time}까지',
        'trend.AT': '{time}에',
        'trend.wind': '바람 {wind}',
        'trend.visibility': '시정 {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': '{time} 시작',
        'remark.ended': '{time} 종료',
        'remark.timeUnknown': '시각 알 수 없음',
        'remark.to': '~',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': '이동 방향: {direction}',
        'remark.movingLittle': '거의 정지',
        'remark.direction.N': '북쪽',
        'remark.direction.NE': '북동쪽',
        'remark.direction.E': '동쪽',
        'remark.direction.SE': '남동쪽',
        'remark.direction.S': '남쪽',
        'remark.direction.SW': '남서쪽',
        'remark.direction.W': '서쪽',
        'remark.direction.NW': '북서쪽',
        'remark.place.OHD': '비행장 상공',
        'remark.place.VC': '주변',
        'remark.place.DSNT': '먼 곳 (10 mi 초과)',
        'remark.place.ALQDS': '모든 방향',
        'remark.runway': '활주로 {runway}',
        'remark.TORNADO': '토네이도',
        'remark.FUNNELCLOUD': '깔때기구름',
        'remark.WATERSPOUT': '용오름',
        'remark.DUSTDEVIL': '먼지 또는 모래 회오리',
        'remark.station1': '자동 관측소, 비와 눈을 구별할 수 없음',
        'remark.station2': '자동 관측소, 비와 눈을 구별할 수 있음',
        'remark.augmented': '관측자가 보완함',
        'remark.peakWind': '최대 바람 {wind}, {time}',
        'remark.windShift': '풍향 급변, {time}',
        'remark.windShiftFront': '풍향 급변, {time}, 전선 통과',
        'remark.visibilityTWR': '관제탑 시정 {visibility}',
        'remark.visibilitySFC': '지상 시정 {visibility}',
        'remark.visibilityVariable': '시정이 {from}에서 {to} 사이로 변동',
        'remark.visibilityAt': '시정, {place}: {visibility}',
        'remark.lightning': '번개',
        'remark.lightning.OCNL': '가끔',
        'remark.lightning.FRQ': '자주',
        'remark.lightning.CONS': '계속',
        'remark.lightning.CG': '구름과 지면 사이',
        'remark.lightning.IC': '구름 속',
        'remark.lightning.CC': '구름과 구름 사이',
        'remark.lightning.CA': '구름과 대기 사이',
        'remark.cloud.CB': '적란운 (뇌운)',
        'remark.cloud.TCU': '탑상 적운',
        'remark.cloud.CBMAM': '유방운을 동반한 적란운',
        'remark.cloud.ACSL': '정체된 렌즈형 고적운 (산악파)',
        'remark.cloud.SCSL': '정체된 렌즈형 층적운 (산악파)',
        'remark.cloud.CCSL': '정체된 렌즈형 권적운 (산악파)',
        'remark.cloud.VIRGA': '미류운 (지면에 닿지 않는 강수)',
        'remark.hail': '우박 크기 최대 {size}',
        'remark.hailSmaller': '우박 크기 {size} 미만',
        'remark.ceilingVariable': '운고가 비행장 위 {from}에서 {to} ft 사이로 변동',
        'remark.ceilingAt': '운고, {place}: 비행장 위 {height} ft',
        'remark.obscuration': '지상에 {weather}, 하늘의 {eighths} 가림',
        'remark.obscurationAloft': '비행장 위 {height} ft에 {weather}, 하늘의 {eighths} 가림',
        'remark.skyVariable': '운량 변동: {from}에서 {to}',
        'remark.skyVariableAt': '비행장 위 {height} ft의 운량 변동: {from}에서 {to}',
        'remark.pressureRising': '기압이 빠르게 상승 중',
        'remark.pressureFalling': '기압이 빠르게 하강 중',
        'remark.seaLevelPressure': '해면기압 {pressure} hPa',
        'remark.seaLevelPressureMissing': '해면기압 정보 없음',
        'remark.mishap': '항공기 사고',
        'remark.noSpeci': '정시 보고 사이에 특별 보고 없음',
        'remark.snowIncreasing': '눈이 빠르게 쌓이는 중: 지난 1시간 {increase}, 지면 {depth}',
        'remark.temperature': '기온 {temperature}, 이슬점 없음',
        'remark.temperatureDew': '기온 {temperature}, 이슬점 {dew}',
        'remark.sensor.RVRNO': '활주로 가시거리 정보 없음',
        'remark.sensor.PWINO': '날씨 센서 고장',
        'remark.sensor.PNO': '우량계 고장',
        'remark.sensor.FZRANO': '어는 비 센서 고장',
        'remark.sensor.TSNO': '번개 감지 고장',
        'remark.sensor.VISNO': '보조 시정 센서 고장',
        'remark.sensor.CHINO': '보조 운고 센서 고장',
        'remark.maintenance': '관측소 정비 필요',
        'remark.pressureChange': '지난 3시간 기압 변화: {change} hPa',
        'remark.cloudTypes': '구름 종류 (WMO 코드): 하층 {low}, 중층 {middle}, 상층 {high}',
        'remark.amountUnknown': '양 알 수 없음',
        'remark.trace': '미량, 측정 불가',
        'remark.precipitationHour': '지난 1시간 강수량: {amount}',
        'remark.precipitation': '지난 {hours}시간 강수량: {amount}',
        'remark.ice': '{hours}시간 착빙량: {amount}',
        'remark.snowDepth': '적설 깊이 {depth}',
        'remark.snowWater': '쌓인 눈의 수분량: {amount}',
        'remark.sunshine': '일조: {minutes}분',
        'remark.temperatureDay': '지난 24시간: 최고 {max}, 최저 {min}',
        'remark.temperatureMax': '지난 6시간 최고 기온: {temperature}',
        'remark.temperatureMin': '지난 6시간 최저 기온: {temperature}',
        'widget.noMetar': '불러온 METAR 없음',
        'warning.preset': '날씨 프리셋 "{name}" 사용 중, METAR는 실제 날씨를 나타냅니다.',
        'warning.presetTaf': '날씨 프리셋 "{name}" 사용 중, TAF는 실제 날씨를 예보합니다.',
        'warning.oldPlan': '출발 예정 시각은 {departure}였습니다. 활주로, 날씨, 교체 공항 정보가 오래되었을 수 있습니다. SimBrief에서 비행을 업데이트하세요.',
        'widget.inAir': '비행 중',
        'search.icao': 'ICAO 코드를 입력하여 METAR 가져오기',
        'search.position': '항공기의 현재 위치와 가까운 METAR 가져오기',
        'search.nearby': '주변 공항을 거리와 방위와 함께 표시',
        'search.showHide': 'Metar2 위젯 표시, 숨기기 또는 전환',
        'search.airport': '거리: {distance} mi, 방위: {bearing}, 활주로 {runway}: {length} ft',
        'summary.station': '관측소: {station}',
        'summary.time': '시각: {day}일 {time}Z (현지 {local})',
        'summary.wind': '바람: {wind}',
        'summary.calm': '고요',
        'summary.variable': '풍향 변동 {speed}kt',
        'summary.direction': '{degrees}° {speed}kt',
        'summary.gusts': '돌풍 {speed}kt',
        'summary.visibility': '시정: {visibility}',
        'summary.height': '높이',
        'summary.percentage': '운량',
        'summary.unknown': '알 수 없음',
        'summary.FEW': '적음',
        'summary.SCT': '흩어짐',
        'summary.BKN': '틈 있음',
        'summary.OVC': '흐림',
        'summary.VV': '수직시정',
        'summary.unknownAmount': '양 알 수 없음',
        'summary.temperature': '기온: {temperature}',
        'summary.dew': '이슬점: {dew} / 습도: {humidity}%',
        'summary.elevation': '표고: {elevation} ft',
        'summary.type': '종류',
        'summary.frequency': '주파수',
        'setting.english.label': '항상 영어로 표시',
        'setting.english.description': '켜면 시뮬레이터 언어와 관계없이 위젯이 영어로 표시됩니다.',
        'setting.tempInCelsius.label': '기온을 °C로 표시',
        'setting.tempInCelsius.description': '기온 단위: °C 또는 °F',
        'setting.qnhInHpa.label': 'QNH를 hPa로 표시',
        'setting.qnhInHpa.description': 'QNH 단위: hPa 또는 inHg',
        'setting.showDA.label': '밀도고도 표시',
        'setting.showDA.description': '위젯에 밀도고도를 표시합니다',
        'setting.minRwyLengthFt.label': '최소 활주로 길이 (ft)',
        'setting.minRwyLengthFt.description': '주변 공항 목록에 포함할 활주로의 최소 길이(피트). 0이면 필터를 사용하지 않습니다. 0~5000 ft.',
        'setting.maxAirportCount.label': '최대 공항 수',
        'setting.maxAirportCount.description': '주변 목록에 표시할 공항의 최대 수. 2~10.',
        'setting.copyMetarToClipboard.label': 'METAR 복사',
        'setting.copyMetarToClipboard.description': '켜면 METAR를 가져올 때 클립보드에 복사합니다.',
        'setting.keepOpen.label': 'Otto 열어 두기',
        'setting.keepOpen.description': '켜면 검색 후에도 검색창을 열어 두고 METAR 정보를 표시합니다.',
        'setting.showWidgetAfterMetarFetch.label': '위젯 표시',
        'setting.showWidgetAfterMetarFetch.description': '켜면 METAR를 가져온 후 위젯을 자동으로 표시합니다.',
    },
    nb: {
        'button.densityAltitudeOn': 'DA på',
        'button.densityAltitudeOff': 'DA av',
        'button.loadPlan': 'Last inn flyplan',
        'button.changePilotId': 'Endre Pilot ID',
        'button.deletePilotId': 'Slett',
        'status.noAirport': 'Fant ingen flyplass med ICAO-koden {ident}.',
        'status.otherStation': 'Ingen METAR for {ident}, bruker {station}.',
        'status.positionStation': 'METAR for gjeldende posisjon, bruker {station}.',
        'status.noNearby': 'Ingen flyplasser i nærheten med baner på minst {length} ft.',
        'status.loadingPlan': 'Laster flyplan ...',
        'status.invalidPilotId': 'Pilot ID består bare av sifre.',
        'status.unknownPilotId': 'SimBrief kjenner ikke denne Pilot ID-en.',
        'status.noFlightPlan': 'Fant ingen flyplan hos SimBrief.',
        'status.noConnection': 'Får ikke kontakt med SimBrief.',
        'status.loadingTaf': 'Laster TAF ...',
        'status.noTaf': 'Ingen gyldig TAF tilgjengelig.',
        'status.otherTafStation': 'Ingen gyldig TAF for {ident}, bruker {station}.',
        'status.positionTafStation': 'TAF for nåværende posisjon, bruker {station}.',
        'title.near': 'Nær {airport}',
        'heading.current': 'Været nå',
        'heading.supplementary': 'Tilleggsinformasjon',
        'heading.remarks': 'Merknader',
        'heading.frequencies': 'Frekvenser',
        'heading.details': 'Detaljer',
        'details.none': 'Ingen værfenomener eller skyer rapportert',
        'flight.enterPilotId': 'Skriv inn din SimBrief Pilot ID én gang. Du finner den på simbrief.com under kontoinnstillingene.',
        'label.observed': 'Observert',
        'label.wind': 'Vind',
        'label.visibility': 'Sikt',
        'label.clouds': 'Skyer',
        'label.temperature': 'T / Duggp.',
        'label.humidity': 'Fuktighet',
        'label.qnh': 'QNH',
        'label.elevation': 'Høyde',
        'label.densityAltitude': 'Density alt.',
        'label.conditions': 'Vær',
        'label.issued': 'Utstedt',
        'label.valid': 'Gyldig til',
        'label.tempMax': 'Maks. temp.',
        'label.tempMin': 'Min. temp.',
        'label.windShear': 'Vindskjær',
        'label.origin': 'Avgang',
        'label.destination': 'Destinasjon',
        'label.alternate': 'Alternativ',
        'label.flight': 'Flyging',
        'label.aircraft': 'Fly',
        'label.distance': 'Distanse',
        'label.flightTime': 'Flytid',
        'label.cruise': 'Marsjhøyde',
        'label.blockFuel': 'Blokkdrivstoff',
        'label.created': 'Opprettet',
        'label.route': 'Rute',
        'label.plannedRunway': 'Planlagt bane',
        'value.observed': '{time} (dag {day})',
        'value.windShear': '{wind} i {height} ft',
        'taf.today': 'I dag (dag {day}, UTC)',
        'taf.tomorrow': 'I morgen (dag {day}, UTC)',
        'taf.day': 'Dag {day} (UTC)',
        'taf.now': 'Nå',
        'taf.arrival': 'Ankomst {time}',
        'taf.changing': 'gradvis innen {time}',
        'taf.temporary': 'tidvis',
        'taf.probability': '{probability} % sannsynlighet',
        'wind.calm': 'vindstille',
        'wind.variable': 'variabel',
        'wind.gusts': 'vindkast {speed} kt',
        'diagram.noWind': 'Vindstille',
        'diagram.cloudsAbove': 'Skyer over {height} ft',
        'list.and': '{list} og {last}',
        'weather.light': '{weather} (lett)',
        'weather.heavy': '{weather} (kraftig)',
        'weather.vicinity': '{weather} i nærheten',
        'weather.recent': 'nylig: {weather}',
        'weather.thunderstormWith': 'tordenvær, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'yr',
        'weather.RA': 'regn',
        'weather.SN': 'snø',
        'weather.SG': 'kornsnø',
        'weather.IC': 'isnåler',
        'weather.PL': 'iskorn',
        'weather.GR': 'hagl',
        'weather.GS': 'småhagl eller sprøhagl',
        'weather.UP': 'ukjent nedbør',
        'weather.BR': 'tåkedis',
        'weather.FG': 'tåke',
        'weather.FU': 'røyk',
        'weather.VA': 'vulkansk aske',
        'weather.DU': 'utbredt støv',
        'weather.SA': 'sand',
        'weather.HZ': 'tørrdis',
        'weather.PY': 'sjøsprøyt',
        'weather.PO': 'støv- eller sandvirvler',
        'weather.SQ': 'kraftige vindbyger',
        'weather.FC': 'traktsky eller tornado',
        'weather.SS': 'sandstorm',
        'weather.DS': 'støvstorm',
        'weather.SH': 'byger',
        'weather.TS': 'tordenvær',
        'weather.MIFG': 'lav tåke',
        'weather.PRFG': 'delvis tåke',
        'weather.BCFG': 'tåkebanker',
        'weather.FZFG': 'underkjølt tåke',
        'weather.FZDZ': 'underkjølt yr',
        'weather.FZRA': 'underkjølt regn',
        'weather.FZUP': 'ukjent underkjølt nedbør',
        'weather.DRSN': 'lavt snødrev',
        'weather.DRSA': 'lavt sanddrev',
        'weather.DRDU': 'lavt støvdrev',
        'weather.BLSN': 'høyt snødrev',
        'weather.BLSA': 'høyt sanddrev',
        'weather.BLDU': 'høyt støvdrev',
        'weather.BLPY': 'oppblåst sjøsprøyt',
        'weather.light.DZ': 'lett yr',
        'weather.moderate.DZ': 'moderat yr',
        'weather.heavy.DZ': 'kraftig yr',
        'weather.light.RA': 'lett regn',
        'weather.moderate.RA': 'moderat regn',
        'weather.heavy.RA': 'kraftig regn',
        'weather.light.SN': 'lett snø',
        'weather.moderate.SN': 'moderat snø',
        'weather.heavy.SN': 'kraftig snø',
        'weather.light.SG': 'lett kornsnø',
        'weather.moderate.SG': 'moderat kornsnø',
        'weather.heavy.SG': 'kraftig kornsnø',
        'weather.light.PL': 'lette iskorn',
        'weather.moderate.PL': 'moderate iskorn',
        'weather.heavy.PL': 'kraftige iskorn',
        'weather.light.GR': 'lett hagl',
        'weather.moderate.GR': 'moderat hagl',
        'weather.heavy.GR': 'kraftig hagl',
        'weather.light.GS': 'lett småhagl eller sprøhagl',
        'weather.moderate.GS': 'moderat småhagl eller sprøhagl',
        'weather.heavy.GS': 'kraftig småhagl eller sprøhagl',
        'weather.moderate.SS': 'moderat sandstorm',
        'weather.heavy.SS': 'kraftig sandstorm',
        'weather.moderate.DS': 'moderat støvstorm',
        'weather.heavy.DS': 'kraftig støvstorm',
        'weather.heavy.FC': 'tornado eller skypumpe over vann',
        'weather.light.FZDZ': 'lett underkjølt yr',
        'weather.moderate.FZDZ': 'moderat underkjølt yr',
        'weather.heavy.FZDZ': 'kraftig underkjølt yr',
        'weather.light.FZRA': 'lett underkjølt regn',
        'weather.moderate.FZRA': 'moderat underkjølt regn',
        'weather.heavy.FZRA': 'kraftig underkjølt regn',
        'weather.light.SH': 'lette byger',
        'weather.moderate.SH': 'moderate byger',
        'weather.heavy.SH': 'kraftige byger',
        'weather.light.SHRA': 'lette regnbyger',
        'weather.moderate.SHRA': 'moderate regnbyger',
        'weather.heavy.SHRA': 'kraftige regnbyger',
        'weather.light.SHSN': 'lette snøbyger',
        'weather.moderate.SHSN': 'moderate snøbyger',
        'weather.heavy.SHSN': 'kraftige snøbyger',
        'weather.light.SHGR': 'lette haglbyger',
        'weather.moderate.SHGR': 'moderate haglbyger',
        'weather.heavy.SHGR': 'kraftige haglbyger',
        'weather.light.SHGS': 'lette byger av småhagl eller sprøhagl',
        'weather.moderate.SHGS': 'moderate byger av småhagl eller sprøhagl',
        'weather.heavy.SHGS': 'kraftige byger av småhagl eller sprøhagl',
        'cloud.FEW': 'noen få skyer (1-2/8)',
        'cloud.SCT': 'spredte skyer (3-4/8)',
        'cloud.BKN': 'brutt skydekke (5-7/8)',
        'cloud.OVC': 'overskyet (8/8)',
        'cloud.unknownAmount': 'ukjent skymengde',
        'cloud.CB': 'cumulonimbus (tordensky)',
        'cloud.TCU': 'tårnformet cumulus',
        'cloud.at': '{clouds} i {height} ft over flyplassen',
        'cloud.atUnknown': '{clouds} i ukjent høyde',
        'cloud.VV': 'himmelen ikke synlig, vertikalsikt {height} ft over flyplassen',
        'cloud.noHeight': '{clouds}, høyde ikke rapportert eller under flyplassen',
        'cloud.heightUnknown': '(ukjent høyde)',
        'rvr.range': 'rullebanesikt bane {runway}: {range}',
        'rvr.variable': '{from} til {to} {unit}, varierende',
        'rvr.U': 'økende',
        'rvr.D': 'avtagende',
        'rvr.N': 'uendret',
        'fixed.CAVOK': 'sikt 10 km eller mer, ingen signifikante skyer og ikke noe signifikant vær',
        'fixed.NSW': 'ikke noe signifikant vær',
        'fixed.NSC': 'ingen signifikante skyer',
        'fixed.NCD': 'ingen skyer oppdaget',
        'fixed.SKC': 'klar himmel',
        'fixed.CLR': 'ingen skyer oppdaget av den automatiske stasjonen (USA: opptil 12000 ft)',
        'trend.TEMPO': 'Prognose (neste 2 t), midlertidig: {groups}',
        'trend.BECMG': 'Prognose (neste 2 t), går over til: {groups}',
        'trend.NOSIG': 'Prognose (neste 2 t): ingen signifikante endringer',
        'trend.FM': 'fra {time}',
        'trend.TL': 'til {time}',
        'trend.AT': 'kl. {time}',
        'trend.wind': 'vind {wind}',
        'trend.visibility': 'sikt {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'begynte {time}',
        'remark.ended': 'sluttet {time}',
        'remark.timeUnknown': 'på ukjent tidspunkt',
        'remark.to': 'til',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'beveger seg mot {direction}',
        'remark.movingLittle': 'nesten stillestående',
        'remark.direction.N': 'nord',
        'remark.direction.NE': 'nordøst',
        'remark.direction.E': 'øst',
        'remark.direction.SE': 'sørøst',
        'remark.direction.S': 'sør',
        'remark.direction.SW': 'sørvest',
        'remark.direction.W': 'vest',
        'remark.direction.NW': 'nordvest',
        'remark.place.OHD': 'over flyplassen',
        'remark.place.VC': 'i nærheten',
        'remark.place.DSNT': 'fjernt (mer enn 10 mi)',
        'remark.place.ALQDS': 'i alle retninger',
        'remark.runway': 'bane {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'traktsky',
        'remark.WATERSPOUT': 'skypumpe over vann',
        'remark.DUSTDEVIL': 'støv- eller sandvirvel',
        'remark.station1': 'automatisk stasjon, kan ikke skille regn fra snø',
        'remark.station2': 'automatisk stasjon, kan skille regn fra snø',
        'remark.augmented': 'supplert av en observatør',
        'remark.peakWind': 'sterkeste vind {wind} kl. {time}',
        'remark.windShift': 'vinddreining kl. {time}',
        'remark.windShiftFront': 'vinddreining kl. {time}, frontpassasje',
        'remark.visibilityTWR': 'sikt fra tårnet {visibility}',
        'remark.visibilitySFC': 'sikt ved bakken {visibility}',
        'remark.visibilityVariable': 'sikt varierer mellom {from} og {to}',
        'remark.visibilityAt': 'sikt {place}: {visibility}',
        'remark.lightning': 'lyn',
        'remark.lightning.OCNL': 'av og til',
        'remark.lightning.FRQ': 'hyppige',
        'remark.lightning.CONS': 'vedvarende',
        'remark.lightning.CG': 'sky til bakke',
        'remark.lightning.IC': 'inne i skyen',
        'remark.lightning.CC': 'sky til sky',
        'remark.lightning.CA': 'sky til luft',
        'remark.cloud.CB': 'cumulonimbus (tordensky)',
        'remark.cloud.TCU': 'tårnformet cumulus',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'stående linseformede altocumulus (fjellbølger)',
        'remark.cloud.SCSL': 'stående linseformede stratocumulus (fjellbølger)',
        'remark.cloud.CCSL': 'stående linseformede cirrocumulus (fjellbølger)',
        'remark.cloud.VIRGA': 'virga (nedbør som ikke når bakken)',
        'remark.hail': 'haglkorn opptil {size}',
        'remark.hailSmaller': 'haglkorn mindre enn {size}',
        'remark.ceilingVariable': 'skydekkehøyde varierer mellom {from} og {to} ft over flyplassen',
        'remark.ceilingAt': 'skydekkehøyde {place}: {height} ft over flyplassen',
        'remark.obscuration': '{weather} ved bakken, skjuler {eighths} av himmelen',
        'remark.obscurationAloft': '{weather} i {height} ft over flyplassen, skjuler {eighths} av himmelen',
        'remark.skyVariable': 'skymengde varierer: {from} til {to}',
        'remark.skyVariableAt': 'skymengde i {height} ft over flyplassen varierer: {from} til {to}',
        'remark.pressureRising': 'lufttrykket stiger raskt',
        'remark.pressureFalling': 'lufttrykket faller raskt',
        'remark.seaLevelPressure': 'lufttrykk ved havnivå {pressure} hPa',
        'remark.seaLevelPressureMissing': 'lufttrykk ved havnivå ikke tilgjengelig',
        'remark.mishap': 'flyulykke',
        'remark.noSpeci': 'ingen spesialrapporter mellom de vanlige',
        'remark.snowIncreasing': 'snøen øker raskt: {increase} den siste timen, {depth} på bakken',
        'remark.temperature': 'temperatur {temperature}, duggpunkt mangler',
        'remark.temperatureDew': 'temperatur {temperature}, duggpunkt {dew}',
        'remark.sensor.RVRNO': 'rullebanesikt ikke tilgjengelig',
        'remark.sensor.PWINO': 'værsensor ute av drift',
        'remark.sensor.PNO': 'regnmåler ute av drift',
        'remark.sensor.FZRANO': 'sensor for underkjølt regn ute av drift',
        'remark.sensor.TSNO': 'lyndeteksjon ute av drift',
        'remark.sensor.VISNO': 'andre siktsensor ute av drift',
        'remark.sensor.CHINO': 'andre skyhøydesensor ute av drift',
        'remark.maintenance': 'stasjonen trenger vedlikehold',
        'remark.pressureChange': 'trykkendring de siste 3 t: {change} hPa',
        'remark.cloudTypes': 'skytyper (WMO-koder): lave {low}, mellomhøye {middle}, høye {high}',
        'remark.amountUnknown': 'ukjent mengde',
        'remark.trace': 'spor, ikke målbart',
        'remark.precipitationHour': 'nedbør den siste timen: {amount}',
        'remark.precipitation': 'nedbør de siste {hours} t: {amount}',
        'remark.ice': 'isdannelse på {hours} t: {amount}',
        'remark.snowDepth': 'snødybde {depth}',
        'remark.snowWater': 'vanninnhold i snøen på bakken: {amount}',
        'remark.sunshine': 'solskinn: {minutes} min',
        'remark.temperatureDay': 'siste 24 t: høyeste {max}, laveste {min}',
        'remark.temperatureMax': 'høyeste temperatur de siste 6 t: {temperature}',
        'remark.temperatureMin': 'laveste temperatur de siste 6 t: {temperature}',
        'widget.noMetar': 'Ingen METAR lastet',
        'warning.preset': 'Forhåndsinnstillingen «{name}» er aktiv, METAR viser virkelig vær.',
        'warning.presetTaf': 'Forhåndsinnstillingen «{name}» er aktiv, TAF varsler virkelig vær.',
        'warning.oldPlan': 'Planlagt avgang var {departure}. Rullebaner, vær og alternativ kan være utdatert. Oppdater flygingen i SimBrief.',
        'widget.inAir': 'I luften',
        'search.icao': 'Skriv inn en ICAO-kode for å hente METAR',
        'search.position': 'Hent METAR nær flyets gjeldende posisjon',
        'search.nearby': 'Vis flyplasser i nærheten med avstand og retning',
        'search.showHide': 'Viser, skjuler eller veksler Metar2-widgeten',
        'search.airport': 'Avstand: {distance} mi, retning: {bearing}, bane {runway}: {length} ft',
        'summary.station': 'Stasjon: {station}',
        'summary.time': 'Tid: dag {day}, {time}Z ({local} lokal)',
        'summary.wind': 'Vind: {wind}',
        'summary.calm': 'Vindstille',
        'summary.variable': 'Variabel, {speed}kt',
        'summary.direction': '{degrees}°, {speed}kt',
        'summary.gusts': 'vindkast {speed}kt',
        'summary.visibility': 'Sikt: {visibility}',
        'summary.height': 'Høyde',
        'summary.percentage': 'Dekning',
        'summary.unknown': 'ukjent',
        'summary.FEW': 'Noen få',
        'summary.SCT': 'Spredte',
        'summary.BKN': 'Brutt',
        'summary.OVC': 'Overskyet',
        'summary.VV': 'Vertikalsikt',
        'summary.unknownAmount': 'Ukjent mengde',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Duggpunkt: {dew} / Fuktighet: {humidity}%',
        'summary.elevation': 'Høyde: {elevation} ft',
        'summary.type': 'Type',
        'summary.frequency': 'Frekvens',
        'setting.english.label': 'Alltid på engelsk',
        'setting.english.description': 'Hvis aktivert er widgeten på engelsk, uansett simulatorens språk.',
        'setting.tempInCelsius.label': 'Temperatur i °C',
        'setting.tempInCelsius.description': 'Temperaturenhet: °C eller °F',
        'setting.qnhInHpa.label': 'QNH i hPa',
        'setting.qnhInHpa.description': 'QNH-enhet: hPa eller inHg',
        'setting.showDA.label': 'Vis tetthetshøyde',
        'setting.showDA.description': 'Viser tetthetshøyden i widgeten',
        'setting.minRwyLengthFt.label': 'Minste banelengde (ft)',
        'setting.minRwyLengthFt.description': 'Minste banelengde for listen over flyplasser i nærheten (i fot). 0 slår av filteret. Tillatt er 0 til 5000 ft.',
        'setting.maxAirportCount.label': 'Maks. antall flyplasser',
        'setting.maxAirportCount.description': 'Maksimalt antall flyplasser i listen over nærheten. Tillatt er 2 til 10.',
        'setting.copyMetarToClipboard.label': 'Kopier METAR',
        'setting.copyMetarToClipboard.description': 'Hvis aktivert kopieres METAR til utklippstavlen når den hentes.',
        'setting.keepOpen.label': 'Hold Otto åpen',
        'setting.keepOpen.description': 'Hvis aktivert forblir søkefeltet åpent etter søket og viser METAR-informasjonen.',
        'setting.showWidgetAfterMetarFetch.label': 'Vis widget',
        'setting.showWidgetAfterMetarFetch.description': 'Hvis aktivert vises widgeten automatisk etter at en METAR er hentet.',
    },
    nl: {
        'button.densityAltitudeOn': 'DA aan',
        'button.densityAltitudeOff': 'DA uit',
        'button.loadPlan': 'Vliegplan laden',
        'button.changePilotId': 'Pilot ID wijzigen',
        'button.deletePilotId': 'Verwijderen',
        'status.noAirport': 'Geen vliegveld gevonden met ICAO-code {ident}.',
        'status.otherStation': 'Geen METAR voor {ident}, {station} wordt gebruikt.',
        'status.positionStation': 'METAR voor de huidige positie, {station} wordt gebruikt.',
        'status.noNearby': 'Geen vliegvelden in de omgeving met banen van minstens {length} ft.',
        'status.loadingPlan': 'Vliegplan laden ...',
        'status.invalidPilotId': 'De Pilot ID bestaat alleen uit cijfers.',
        'status.unknownPilotId': 'SimBrief kent deze Pilot ID niet.',
        'status.noFlightPlan': 'Geen vliegplan gevonden bij SimBrief.',
        'status.noConnection': 'SimBrief is niet bereikbaar.',
        'status.loadingTaf': 'TAF laden ...',
        'status.noTaf': 'Geen geldige TAF beschikbaar.',
        'status.otherTafStation': 'Geen geldige TAF voor {ident}, {station} wordt gebruikt.',
        'status.positionTafStation': 'TAF voor huidige positie, {station} wordt gebruikt.',
        'title.near': 'Nabij {airport}',
        'heading.current': 'Huidig weer',
        'heading.supplementary': 'Aanvullende informatie',
        'heading.remarks': 'Opmerkingen',
        'heading.frequencies': 'Frequenties',
        'heading.details': 'Details',
        'details.none': 'Geen weer en geen bewolking gemeld',
        'flight.enterPilotId': 'Voer eenmalig je SimBrief Pilot ID in. Je vindt die op simbrief.com bij de accountinstellingen.',
        'label.observed': 'Waarneming',
        'label.wind': 'Wind',
        'label.visibility': 'Zicht',
        'label.clouds': 'Bewolking',
        'label.temperature': 'T / Dauwp.',
        'label.humidity': 'Vochtigheid',
        'label.qnh': 'QNH',
        'label.elevation': 'Hoogte',
        'label.densityAltitude': 'Density alt.',
        'label.conditions': 'Weer',
        'label.issued': 'Uitgegeven',
        'label.valid': 'Geldig tot',
        'label.tempMax': 'Max. temp.',
        'label.tempMin': 'Min. temp.',
        'label.windShear': 'Windschering',
        'label.origin': 'Vertrek',
        'label.destination': 'Bestemming',
        'label.alternate': 'Uitwijkhaven',
        'label.flight': 'Vlucht',
        'label.aircraft': 'Vliegtuig',
        'label.distance': 'Afstand',
        'label.flightTime': 'Vliegtijd',
        'label.cruise': 'Kruishoogte',
        'label.blockFuel': 'Blokbrandstof',
        'label.created': 'Gemaakt',
        'label.route': 'Route',
        'label.plannedRunway': 'Geplande baan',
        'value.observed': '{time} (dag {day})',
        'value.windShear': '{wind} op {height} ft',
        'taf.today': 'Vandaag (dag {day}, UTC)',
        'taf.tomorrow': 'Morgen (dag {day}, UTC)',
        'taf.day': 'Dag {day} (UTC)',
        'taf.now': 'Nu',
        'taf.arrival': 'Aankomst {time}',
        'taf.changing': 'geleidelijk tot {time}',
        'taf.temporary': 'tijdelijk',
        'taf.probability': '{probability} % kans',
        'wind.calm': 'windstil',
        'wind.variable': 'variabel',
        'wind.gusts': 'windstoten {speed} kt',
        'diagram.noWind': 'Windstil',
        'diagram.cloudsAbove': 'Wolken boven {height} ft',
        'list.and': '{list} en {last}',
        'weather.light': '{weather} (licht)',
        'weather.heavy': '{weather} (zwaar)',
        'weather.vicinity': '{weather} in de omgeving',
        'weather.recent': 'recent: {weather}',
        'weather.thunderstormWith': 'onweer, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'motregen',
        'weather.RA': 'regen',
        'weather.SN': 'sneeuw',
        'weather.SG': 'motsneeuw',
        'weather.IC': 'ijskristallen',
        'weather.PL': 'ijskorrels',
        'weather.GR': 'hagel',
        'weather.GS': 'korrelhagel of korrelsneeuw',
        'weather.UP': 'onbekende neerslag',
        'weather.BR': 'nevel',
        'weather.FG': 'mist',
        'weather.FU': 'rook',
        'weather.VA': 'vulkanische as',
        'weather.DU': 'wijdverbreid stof',
        'weather.SA': 'zand',
        'weather.HZ': 'heiigheid',
        'weather.PY': 'buiswater',
        'weather.PO': 'stof- of zandhozen',
        'weather.SQ': 'rukwinden',
        'weather.FC': 'trechterwolk of tornado',
        'weather.SS': 'zandstorm',
        'weather.DS': 'stofstorm',
        'weather.SH': 'buien',
        'weather.TS': 'onweer',
        'weather.MIFG': 'lage mist',
        'weather.PRFG': 'gedeeltelijke mist',
        'weather.BCFG': 'mistbanken',
        'weather.FZFG': 'aanvriezende mist',
        'weather.FZDZ': 'onderkoelde motregen',
        'weather.FZRA': 'onderkoelde regen',
        'weather.FZUP': 'onbekende onderkoelde neerslag',
        'weather.DRSN': 'lage driftsneeuw',
        'weather.DRSA': 'laag opwaaiend zand',
        'weather.DRDU': 'laag opwaaiend stof',
        'weather.BLSN': 'hoge driftsneeuw',
        'weather.BLSA': 'opwaaiend zand',
        'weather.BLDU': 'opwaaiend stof',
        'weather.BLPY': 'opwaaiend buiswater',
        'weather.light.DZ': 'lichte motregen',
        'weather.moderate.DZ': 'matige motregen',
        'weather.heavy.DZ': 'zware motregen',
        'weather.light.RA': 'lichte regen',
        'weather.moderate.RA': 'matige regen',
        'weather.heavy.RA': 'zware regen',
        'weather.light.SN': 'lichte sneeuw',
        'weather.moderate.SN': 'matige sneeuw',
        'weather.heavy.SN': 'zware sneeuw',
        'weather.light.SG': 'lichte motsneeuw',
        'weather.moderate.SG': 'matige motsneeuw',
        'weather.heavy.SG': 'zware motsneeuw',
        'weather.light.PL': 'ijskorrels (licht)',
        'weather.moderate.PL': 'ijskorrels (matig)',
        'weather.heavy.PL': 'ijskorrels (zwaar)',
        'weather.light.GR': 'lichte hagel',
        'weather.moderate.GR': 'matige hagel',
        'weather.heavy.GR': 'zware hagel',
        'weather.light.GS': 'korrelhagel of korrelsneeuw (licht)',
        'weather.moderate.GS': 'korrelhagel of korrelsneeuw (matig)',
        'weather.heavy.GS': 'korrelhagel of korrelsneeuw (zwaar)',
        'weather.moderate.SS': 'matige zandstorm',
        'weather.heavy.SS': 'zware zandstorm',
        'weather.moderate.DS': 'matige stofstorm',
        'weather.heavy.DS': 'zware stofstorm',
        'weather.heavy.FC': 'tornado of waterhoos',
        'weather.light.FZDZ': 'lichte onderkoelde motregen',
        'weather.moderate.FZDZ': 'matige onderkoelde motregen',
        'weather.heavy.FZDZ': 'zware onderkoelde motregen',
        'weather.light.FZRA': 'lichte onderkoelde regen',
        'weather.moderate.FZRA': 'matige onderkoelde regen',
        'weather.heavy.FZRA': 'zware onderkoelde regen',
        'weather.light.SH': 'lichte buien',
        'weather.moderate.SH': 'matige buien',
        'weather.heavy.SH': 'zware buien',
        'weather.light.SHRA': 'lichte regenbuien',
        'weather.moderate.SHRA': 'matige regenbuien',
        'weather.heavy.SHRA': 'zware regenbuien',
        'weather.light.SHSN': 'lichte sneeuwbuien',
        'weather.moderate.SHSN': 'matige sneeuwbuien',
        'weather.heavy.SHSN': 'zware sneeuwbuien',
        'weather.light.SHGR': 'lichte hagelbuien',
        'weather.moderate.SHGR': 'matige hagelbuien',
        'weather.heavy.SHGR': 'zware hagelbuien',
        'weather.light.SHGS': 'buien van korrelhagel of korrelsneeuw (licht)',
        'weather.moderate.SHGS': 'buien van korrelhagel of korrelsneeuw (matig)',
        'weather.heavy.SHGS': 'buien van korrelhagel of korrelsneeuw (zwaar)',
        'cloud.FEW': 'weinig bewolking (1-2/8)',
        'cloud.SCT': 'verspreide bewolking (3-4/8)',
        'cloud.BKN': 'gebroken bewolking (5-7/8)',
        'cloud.OVC': 'geheel bewolkt (8/8)',
        'cloud.unknownAmount': 'bewolking van onbekende hoeveelheid',
        'cloud.CB': 'cumulonimbus (onweerswolk)',
        'cloud.TCU': 'torenende cumulus',
        'cloud.at': '{clouds} op {height} ft boven het vliegveld',
        'cloud.atUnknown': '{clouds} op onbekende hoogte',
        'cloud.VV': 'lucht niet zichtbaar, verticaal zicht {height} ft boven het vliegveld',
        'cloud.noHeight': '{clouds}, hoogte niet gemeld of onder het vliegveld',
        'cloud.heightUnknown': '(hoogte onbekend)',
        'rvr.range': 'zichtbare baanlengte baan {runway}: {range}',
        'rvr.variable': '{from} tot {to} {unit}, wisselend',
        'rvr.U': 'toenemend',
        'rvr.D': 'afnemend',
        'rvr.N': 'onveranderd',
        'fixed.CAVOK': 'zicht 10 km of meer, geen significante bewolking en geen significant weer',
        'fixed.NSW': 'geen significant weer',
        'fixed.NSC': 'geen significante bewolking',
        'fixed.NCD': 'geen bewolking waargenomen',
        'fixed.SKC': 'onbewolkt',
        'fixed.CLR': 'geen bewolking waargenomen door het automatische station (VS: tot 12000 ft)',
        'trend.TEMPO': 'Verwachting (komende 2 uur), tijdelijk: {groups}',
        'trend.BECMG': 'Verwachting (komende 2 uur), overgaand in: {groups}',
        'trend.NOSIG': 'Verwachting (komende 2 uur): geen significante veranderingen',
        'trend.FM': 'vanaf {time}',
        'trend.TL': 'tot {time}',
        'trend.AT': 'om {time}',
        'trend.wind': 'wind {wind}',
        'trend.visibility': 'zicht {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'begin {time}',
        'remark.ended': 'einde {time}',
        'remark.timeUnknown': 'op onbekend tijdstip',
        'remark.to': 'tot',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'trekt naar het {direction}',
        'remark.movingLittle': 'trekt nauwelijks',
        'remark.direction.N': 'noorden',
        'remark.direction.NE': 'noordoosten',
        'remark.direction.E': 'oosten',
        'remark.direction.SE': 'zuidoosten',
        'remark.direction.S': 'zuiden',
        'remark.direction.SW': 'zuidwesten',
        'remark.direction.W': 'westen',
        'remark.direction.NW': 'noordwesten',
        'remark.place.OHD': 'boven het vliegveld',
        'remark.place.VC': 'in de omgeving',
        'remark.place.DSNT': 'veraf (meer dan 10 mi)',
        'remark.place.ALQDS': 'in alle richtingen',
        'remark.runway': 'baan {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'trechterwolk',
        'remark.WATERSPOUT': 'waterhoos',
        'remark.DUSTDEVIL': 'stof- of zandhoos',
        'remark.station1': 'automatisch station, kan regen en sneeuw niet onderscheiden',
        'remark.station2': 'automatisch station, kan regen en sneeuw onderscheiden',
        'remark.augmented': 'aangevuld door een waarnemer',
        'remark.peakWind': 'hoogste wind {wind} om {time}',
        'remark.windShift': 'winddraaiing om {time}',
        'remark.windShiftFront': 'winddraaiing om {time}, frontpassage',
        'remark.visibilityTWR': 'zicht vanaf de toren {visibility}',
        'remark.visibilitySFC': 'zicht aan de grond {visibility}',
        'remark.visibilityVariable': 'zicht wisselend tussen {from} en {to}',
        'remark.visibilityAt': 'zicht {place}: {visibility}',
        'remark.lightning': 'bliksem',
        'remark.lightning.OCNL': 'af en toe',
        'remark.lightning.FRQ': 'vaak',
        'remark.lightning.CONS': 'voortdurend',
        'remark.lightning.CG': 'wolk-grond',
        'remark.lightning.IC': 'in de wolk',
        'remark.lightning.CC': 'wolk-wolk',
        'remark.lightning.CA': 'wolk-lucht',
        'remark.cloud.CB': 'cumulonimbus (onweerswolk)',
        'remark.cloud.TCU': 'torenende cumulus',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'staande lensvormige altocumulus (berggolven)',
        'remark.cloud.SCSL': 'staande lensvormige stratocumulus (berggolven)',
        'remark.cloud.CCSL': 'staande lensvormige cirrocumulus (berggolven)',
        'remark.cloud.VIRGA': 'virga (neerslag die de grond niet bereikt)',
        'remark.hail': 'hagelstenen tot {size}',
        'remark.hailSmaller': 'hagelstenen kleiner dan {size}',
        'remark.ceilingVariable': 'wolkenbasis wisselend tussen {from} en {to} ft boven het vliegveld',
        'remark.ceilingAt': 'wolkenbasis {place}: {height} ft boven het vliegveld',
        'remark.obscuration': '{weather} aan de grond, bedekt {eighths} van de hemel',
        'remark.obscurationAloft': '{weather} op {height} ft boven het vliegveld, bedekt {eighths} van de hemel',
        'remark.skyVariable': 'bedekking wisselend: {from} tot {to}',
        'remark.skyVariableAt': 'bedekking op {height} ft boven het vliegveld wisselend: {from} tot {to}',
        'remark.pressureRising': 'luchtdruk stijgt snel',
        'remark.pressureFalling': 'luchtdruk daalt snel',
        'remark.seaLevelPressure': 'luchtdruk op zeeniveau {pressure} hPa',
        'remark.seaLevelPressureMissing': 'luchtdruk op zeeniveau niet beschikbaar',
        'remark.mishap': 'vliegtuigongeval',
        'remark.noSpeci': 'geen speciale meldingen tussen de reguliere',
        'remark.snowIncreasing': 'sneeuw neemt snel toe: {increase} in het afgelopen uur, {depth} op de grond',
        'remark.temperature': 'temperatuur {temperature}, dauwpunt ontbreekt',
        'remark.temperatureDew': 'temperatuur {temperature}, dauwpunt {dew}',
        'remark.sensor.RVRNO': 'zichtbare baanlengte niet beschikbaar',
        'remark.sensor.PWINO': 'weersensor buiten werking',
        'remark.sensor.PNO': 'regenmeter buiten werking',
        'remark.sensor.FZRANO': 'sensor voor onderkoelde regen buiten werking',
        'remark.sensor.TSNO': 'bliksemdetectie buiten werking',
        'remark.sensor.VISNO': 'tweede zichtsensor buiten werking',
        'remark.sensor.CHINO': 'tweede wolkenbasissensor buiten werking',
        'remark.maintenance': 'station heeft onderhoud nodig',
        'remark.pressureChange': 'luchtdrukverandering in de afgelopen 3 uur: {change} hPa',
        'remark.cloudTypes': 'wolkensoorten (WMO-codes): laag {low}, middelbaar {middle}, hoog {high}',
        'remark.amountUnknown': 'hoeveelheid onbekend',
        'remark.trace': 'spoor, niet meetbaar',
        'remark.precipitationHour': 'neerslag in het afgelopen uur: {amount}',
        'remark.precipitation': 'neerslag in de afgelopen {hours} uur: {amount}',
        'remark.ice': 'ijsafzetting in {hours} uur: {amount}',
        'remark.snowDepth': 'sneeuwhoogte {depth}',
        'remark.snowWater': 'waterequivalent van de sneeuw op de grond: {amount}',
        'remark.sunshine': 'zonneschijn: {minutes} min',
        'remark.temperatureDay': 'afgelopen 24 uur: hoogste {max}, laagste {min}',
        'remark.temperatureMax': 'hoogste temperatuur in de afgelopen 6 uur: {temperature}',
        'remark.temperatureMin': 'laagste temperatuur in de afgelopen 6 uur: {temperature}',
        'widget.noMetar': 'Geen METAR geladen',
        'warning.preset': 'Weervoorinstelling "{name}" actief, de METAR toont het echte weer.',
        'warning.presetTaf': 'Weervoorinstelling "{name}" actief, de TAF voorspelt het echte weer.',
        'warning.oldPlan': 'Gepland vertrek was {departure}. Banen, weer en uitwijkhaven kunnen verouderd zijn. Werk de vlucht bij in SimBrief.',
        'widget.inAir': 'In de lucht',
        'search.icao': 'Voer een ICAO-code in om de METAR op te halen',
        'search.position': 'METAR nabij de huidige vliegtuigpositie ophalen',
        'search.nearby': 'Vliegvelden in de omgeving met afstand en richting tonen',
        'search.showHide': 'Toont, verbergt of wisselt de Metar2-widget',
        'search.airport': 'Afstand: {distance} mi, richting: {bearing}, baan {runway}: {length} ft',
        'summary.station': 'Station: {station}',
        'summary.time': 'Tijd: dag {day}, {time}Z ({local} lokaal)',
        'summary.wind': 'Wind: {wind}',
        'summary.calm': 'Windstil',
        'summary.variable': 'Variabel met {speed}kt',
        'summary.direction': '{degrees}° met {speed}kt',
        'summary.gusts': 'windstoten {speed}kt',
        'summary.visibility': 'Zicht: {visibility}',
        'summary.height': 'Hoogte',
        'summary.percentage': 'Bedekking',
        'summary.unknown': 'onbekend',
        'summary.FEW': 'Weinig',
        'summary.SCT': 'Verspreid',
        'summary.BKN': 'Gebroken',
        'summary.OVC': 'Geheel bewolkt',
        'summary.VV': 'Verticaal zicht',
        'summary.unknownAmount': 'Hoeveelheid onbekend',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Dauwpunt: {dew} / Vochtigheid: {humidity}%',
        'summary.elevation': 'Hoogte: {elevation} ft',
        'summary.type': 'Type',
        'summary.frequency': 'Frequentie',
        'setting.english.label': 'Altijd in het Engels',
        'setting.english.description': 'Indien ingeschakeld is de widget in het Engels, ongeacht de taal van de simulator.',
        'setting.tempInCelsius.label': 'Temperatuur in °C',
        'setting.tempInCelsius.description': 'Eenheid van de temperatuur: °C of °F',
        'setting.qnhInHpa.label': 'QNH in hPa',
        'setting.qnhInHpa.description': 'Eenheid van de QNH: hPa of inHg',
        'setting.showDA.label': 'Dichtheidshoogte tonen',
        'setting.showDA.description': 'Toont de dichtheidshoogte in de widget',
        'setting.minRwyLengthFt.label': 'Minimale baanlengte (ft)',
        'setting.minRwyLengthFt.description': 'Minimale lengte van de banen voor de lijst met vliegvelden in de omgeving (in voet). 0 schakelt het filter uit. Toegestaan: 0 tot 5000 ft.',
        'setting.maxAirportCount.label': 'Maximaal aantal vliegvelden',
        'setting.maxAirportCount.description': 'Maximaal aantal vliegvelden in de lijst van de omgeving. Toegestaan: 2 tot 10.',
        'setting.copyMetarToClipboard.label': 'METAR kopiëren',
        'setting.copyMetarToClipboard.description': 'Indien ingeschakeld wordt de METAR bij het ophalen naar het klembord gekopieerd.',
        'setting.keepOpen.label': 'Otto open houden',
        'setting.keepOpen.description': 'Indien ingeschakeld blijft de zoekbalk na het zoeken open en toont deze de METAR-informatie.',
        'setting.showWidgetAfterMetarFetch.label': 'Widget tonen',
        'setting.showWidgetAfterMetarFetch.description': 'Indien ingeschakeld wordt de widget na het ophalen van een METAR automatisch getoond.',
    },
    pl: {
        'button.densityAltitudeOn': 'DA wł.',
        'button.densityAltitudeOff': 'DA wył.',
        'button.loadPlan': 'Wczytaj plan lotu',
        'button.changePilotId': 'Zmień Pilot ID',
        'button.deletePilotId': 'Usuń',
        'status.noAirport': 'Nie znaleziono lotniska o kodzie ICAO {ident}.',
        'status.otherStation': 'Brak METAR dla {ident}, użyto {station}.',
        'status.positionStation': 'METAR dla bieżącej pozycji, użyto {station}.',
        'status.noNearby': 'Brak lotnisk w okolicy z pasami o długości co najmniej {length} ft.',
        'status.loadingPlan': 'Wczytywanie planu lotu ...',
        'status.invalidPilotId': 'Pilot ID składa się tylko z cyfr.',
        'status.unknownPilotId': 'SimBrief nie zna tego Pilot ID.',
        'status.noFlightPlan': 'Nie znaleziono planu lotu w SimBrief.',
        'status.noConnection': 'Brak połączenia z SimBrief.',
        'status.loadingTaf': 'Wczytywanie TAF ...',
        'status.noTaf': 'Brak ważnej depeszy TAF.',
        'status.otherTafStation': 'Brak ważnej depeszy TAF dla {ident}, użyto {station}.',
        'status.positionTafStation': 'TAF dla bieżącej pozycji, użyto {station}.',
        'title.near': 'W pobliżu {airport}',
        'heading.current': 'Aktualna pogoda',
        'heading.supplementary': 'Informacje dodatkowe',
        'heading.remarks': 'Uwagi',
        'heading.frequencies': 'Częstotliwości',
        'heading.details': 'Szczegóły',
        'details.none': 'Nie podano zjawisk ani chmur',
        'flight.enterPilotId': 'Wpisz jednorazowo swój Pilot ID z SimBrief. Znajdziesz go na simbrief.com w ustawieniach konta.',
        'label.observed': 'Obserwacja',
        'label.wind': 'Wiatr',
        'label.visibility': 'Widzialność',
        'label.clouds': 'Chmury',
        'label.temperature': 'T / Rosa',
        'label.humidity': 'Wilgotność',
        'label.qnh': 'QNH',
        'label.elevation': 'Wysokość',
        'label.densityAltitude': 'Wys. gęst.',
        'label.conditions': 'Pogoda',
        'label.issued': 'Wydano',
        'label.valid': 'Ważna do',
        'label.tempMax': 'Temp. maks.',
        'label.tempMin': 'Temp. min.',
        'label.windShear': 'Uskok wiatru',
        'label.origin': 'Odlot',
        'label.destination': 'Cel',
        'label.alternate': 'Zapasowe',
        'label.flight': 'Lot',
        'label.aircraft': 'Samolot',
        'label.distance': 'Odległość',
        'label.flightTime': 'Czas lotu',
        'label.cruise': 'Wys. przelotu',
        'label.blockFuel': 'Paliwo blokowe',
        'label.created': 'Utworzono',
        'label.route': 'Trasa',
        'label.plannedRunway': 'Pas planowany',
        'value.observed': '{time} (dzień {day})',
        'value.windShear': '{wind} na {height} ft',
        'taf.today': 'Dzisiaj (dzień {day}, UTC)',
        'taf.tomorrow': 'Jutro (dzień {day}, UTC)',
        'taf.day': 'Dzień {day} (UTC)',
        'taf.now': 'Teraz',
        'taf.arrival': 'Przylot {time}',
        'taf.changing': 'stopniowo do {time}',
        'taf.temporary': 'okresowo',
        'taf.probability': 'prawdopodobieństwo {probability} %',
        'wind.calm': 'cisza',
        'wind.variable': 'zmienny',
        'wind.gusts': 'porywy {speed} kt',
        'diagram.noWind': 'Cisza',
        'diagram.cloudsAbove': 'Chmury > {height} ft',
        'list.and': '{list} i {last}',
        'weather.light': '{weather} (słabe)',
        'weather.heavy': '{weather} (silne)',
        'weather.vicinity': '{weather} w pobliżu',
        'weather.recent': 'niedawno: {weather}',
        'weather.thunderstormWith': 'burza, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'mżawka',
        'weather.RA': 'deszcz',
        'weather.SN': 'śnieg',
        'weather.SG': 'śnieg ziarnisty',
        'weather.IC': 'kryształki lodu',
        'weather.PL': 'ziarna lodowe',
        'weather.GR': 'grad',
        'weather.GS': 'drobny grad lub krupa śnieżna',
        'weather.UP': 'nieznany opad',
        'weather.BR': 'zamglenie',
        'weather.FG': 'mgła',
        'weather.FU': 'dym',
        'weather.VA': 'pył wulkaniczny',
        'weather.DU': 'rozległy pył',
        'weather.SA': 'piasek',
        'weather.HZ': 'zmętnienie',
        'weather.PY': 'pył wodny',
        'weather.PO': 'wiry pyłowe lub piaskowe',
        'weather.SQ': 'szkwały',
        'weather.FC': 'chmura lejkowa lub tornado',
        'weather.SS': 'burza piaskowa',
        'weather.DS': 'burza pyłowa',
        'weather.SH': 'przelotne opady',
        'weather.TS': 'burza',
        'weather.MIFG': 'niska mgła',
        'weather.PRFG': 'częściowa mgła',
        'weather.BCFG': 'płaty mgły',
        'weather.FZFG': 'marznąca mgła',
        'weather.FZDZ': 'marznąca mżawka',
        'weather.FZRA': 'marznący deszcz',
        'weather.FZUP': 'nieznany marznący opad',
        'weather.DRSN': 'niska zamieć śnieżna',
        'weather.DRSA': 'niska zamieć piaskowa',
        'weather.DRDU': 'niska zamieć pyłowa',
        'weather.BLSN': 'wysoka zamieć śnieżna',
        'weather.BLSA': 'wysoka zamieć piaskowa',
        'weather.BLDU': 'wysoka zamieć pyłowa',
        'weather.BLPY': 'pył wodny unoszony przez wiatr',
        'weather.light.DZ': 'słaba mżawka',
        'weather.moderate.DZ': 'umiarkowana mżawka',
        'weather.heavy.DZ': 'silna mżawka',
        'weather.light.RA': 'słaby deszcz',
        'weather.moderate.RA': 'umiarkowany deszcz',
        'weather.heavy.RA': 'silny deszcz',
        'weather.light.SN': 'słaby śnieg',
        'weather.moderate.SN': 'umiarkowany śnieg',
        'weather.heavy.SN': 'silny śnieg',
        'weather.light.SG': 'słaby śnieg ziarnisty',
        'weather.moderate.SG': 'umiarkowany śnieg ziarnisty',
        'weather.heavy.SG': 'silny śnieg ziarnisty',
        'weather.light.PL': 'słabe ziarna lodowe',
        'weather.moderate.PL': 'umiarkowane ziarna lodowe',
        'weather.heavy.PL': 'silne ziarna lodowe',
        'weather.light.GR': 'słaby grad',
        'weather.moderate.GR': 'umiarkowany grad',
        'weather.heavy.GR': 'silny grad',
        'weather.light.GS': 'słaby drobny grad lub krupa śnieżna',
        'weather.moderate.GS': 'umiarkowany drobny grad lub krupa śnieżna',
        'weather.heavy.GS': 'silny drobny grad lub krupa śnieżna',
        'weather.moderate.SS': 'umiarkowana burza piaskowa',
        'weather.heavy.SS': 'silna burza piaskowa',
        'weather.moderate.DS': 'umiarkowana burza pyłowa',
        'weather.heavy.DS': 'silna burza pyłowa',
        'weather.heavy.FC': 'tornado lub trąba wodna',
        'weather.light.FZDZ': 'słaba marznąca mżawka',
        'weather.moderate.FZDZ': 'umiarkowana marznąca mżawka',
        'weather.heavy.FZDZ': 'silna marznąca mżawka',
        'weather.light.FZRA': 'słaby marznący deszcz',
        'weather.moderate.FZRA': 'umiarkowany marznący deszcz',
        'weather.heavy.FZRA': 'silny marznący deszcz',
        'weather.light.SH': 'słabe przelotne opady',
        'weather.moderate.SH': 'umiarkowane przelotne opady',
        'weather.heavy.SH': 'silne przelotne opady',
        'weather.light.SHRA': 'słabe przelotne opady deszczu',
        'weather.moderate.SHRA': 'umiarkowane przelotne opady deszczu',
        'weather.heavy.SHRA': 'silne przelotne opady deszczu',
        'weather.light.SHSN': 'słabe przelotne opady śniegu',
        'weather.moderate.SHSN': 'umiarkowane przelotne opady śniegu',
        'weather.heavy.SHSN': 'silne przelotne opady śniegu',
        'weather.light.SHGR': 'słabe przelotne opady gradu',
        'weather.moderate.SHGR': 'umiarkowane przelotne opady gradu',
        'weather.heavy.SHGR': 'silne przelotne opady gradu',
        'weather.light.SHGS': 'słabe przelotne opady drobnego gradu lub krupy śnieżnej',
        'weather.moderate.SHGS': 'umiarkowane przelotne opady drobnego gradu lub krupy śnieżnej',
        'weather.heavy.SHGS': 'silne przelotne opady drobnego gradu lub krupy śnieżnej',
        'cloud.FEW': 'nieliczne chmury (1-2/8)',
        'cloud.SCT': 'rozproszone chmury (3-4/8)',
        'cloud.BKN': 'chmury z przerwami (5-7/8)',
        'cloud.OVC': 'całkowite zachmurzenie (8/8)',
        'cloud.unknownAmount': 'chmury o nieznanej ilości',
        'cloud.CB': 'cumulonimbus (chmura burzowa)',
        'cloud.TCU': 'wypiętrzony cumulus',
        'cloud.at': '{clouds}, {height} ft nad lotniskiem',
        'cloud.atUnknown': '{clouds}, wysokość nieznana',
        'cloud.VV': 'niebo niewidoczne, widzialność pionowa {height} ft nad lotniskiem',
        'cloud.noHeight': '{clouds}, wysokość niepodana lub poniżej lotniska',
        'cloud.heightUnknown': '(wysokość nieznana)',
        'rvr.range': 'zasięg widzenia na pasie {runway}: {range}',
        'rvr.variable': '{from} do {to} {unit}, zmienny',
        'rvr.U': 'wzrasta',
        'rvr.D': 'maleje',
        'rvr.N': 'bez zmian',
        'fixed.CAVOK': 'widzialność 10 km lub więcej, brak istotnych chmur i zjawisk',
        'fixed.NSW': 'brak istotnych zjawisk',
        'fixed.NSC': 'brak istotnych chmur',
        'fixed.NCD': 'nie wykryto chmur',
        'fixed.SKC': 'bezchmurnie',
        'fixed.CLR': 'stacja automatyczna nie wykryła chmur (USA: do 12000 ft)',
        'trend.TEMPO': 'Prognoza (najbliższe 2 h), czasowo: {groups}',
        'trend.BECMG': 'Prognoza (najbliższe 2 h), przechodząc w: {groups}',
        'trend.NOSIG': 'Prognoza (najbliższe 2 h): bez istotnych zmian',
        'trend.FM': 'od {time}',
        'trend.TL': 'do {time}',
        'trend.AT': 'o {time}',
        'trend.wind': 'wiatr {wind}',
        'trend.visibility': 'widzialność {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'początek {time}',
        'remark.ended': 'koniec {time}',
        'remark.timeUnknown': 'o nieznanej porze',
        'remark.to': 'do',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'przemieszczanie, kierunek: {direction}',
        'remark.movingLittle': 'prawie nieruchomo',
        'remark.direction.N': 'północ',
        'remark.direction.NE': 'północny wschód',
        'remark.direction.E': 'wschód',
        'remark.direction.SE': 'południowy wschód',
        'remark.direction.S': 'południe',
        'remark.direction.SW': 'południowy zachód',
        'remark.direction.W': 'zachód',
        'remark.direction.NW': 'północny zachód',
        'remark.place.OHD': 'nad lotniskiem',
        'remark.place.VC': 'w pobliżu',
        'remark.place.DSNT': 'daleko (ponad 10 mi)',
        'remark.place.ALQDS': 'we wszystkich kierunkach',
        'remark.runway': 'pas {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'chmura lejkowa',
        'remark.WATERSPOUT': 'trąba wodna',
        'remark.DUSTDEVIL': 'wir pyłowy lub piaskowy',
        'remark.station1': 'stacja automatyczna, nie odróżnia deszczu od śniegu',
        'remark.station2': 'stacja automatyczna, odróżnia deszcz od śniegu',
        'remark.augmented': 'uzupełniona przez obserwatora',
        'remark.peakWind': 'najsilniejszy wiatr {wind} o {time}',
        'remark.windShift': 'zmiana wiatru o {time}',
        'remark.windShiftFront': 'zmiana wiatru o {time}, przejście frontu',
        'remark.visibilityTWR': 'widzialność z wieży {visibility}',
        'remark.visibilitySFC': 'widzialność przy ziemi {visibility}',
        'remark.visibilityVariable': 'widzialność zmienna od {from} do {to}',
        'remark.visibilityAt': 'widzialność, {place}: {visibility}',
        'remark.lightning': 'błyskawice',
        'remark.lightning.OCNL': 'sporadyczne',
        'remark.lightning.FRQ': 'częste',
        'remark.lightning.CONS': 'ciągłe',
        'remark.lightning.CG': 'chmura-ziemia',
        'remark.lightning.IC': 'wewnątrz chmury',
        'remark.lightning.CC': 'chmura-chmura',
        'remark.lightning.CA': 'chmura-powietrze',
        'remark.cloud.CB': 'cumulonimbus (chmura burzowa)',
        'remark.cloud.TCU': 'wypiętrzony cumulus',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'stojące altocumulusy soczewkowate (fale górskie)',
        'remark.cloud.SCSL': 'stojące stratocumulusy soczewkowate (fale górskie)',
        'remark.cloud.CCSL': 'stojące cirrocumulusy soczewkowate (fale górskie)',
        'remark.cloud.VIRGA': 'virga (opad niedocierający do ziemi)',
        'remark.hail': 'ziarna gradu do {size}',
        'remark.hailSmaller': 'ziarna gradu mniejsze niż {size}',
        'remark.ceilingVariable': 'pułap chmur zmienny od {from} do {to} ft nad lotniskiem',
        'remark.ceilingAt': 'pułap chmur, {place}: {height} ft nad lotniskiem',
        'remark.obscuration': '{weather} przy ziemi, zakrywa {eighths} nieba',
        'remark.obscurationAloft': '{weather}, {height} ft nad lotniskiem, zakrywa {eighths} nieba',
        'remark.skyVariable': 'zachmurzenie zmienne: {from} - {to}',
        'remark.skyVariableAt': 'zachmurzenie na {height} ft nad lotniskiem zmienne: {from} - {to}',
        'remark.pressureRising': 'ciśnienie szybko rośnie',
        'remark.pressureFalling': 'ciśnienie szybko spada',
        'remark.seaLevelPressure': 'ciśnienie na poziomie morza {pressure} hPa',
        'remark.seaLevelPressureMissing': 'ciśnienie na poziomie morza niedostępne',
        'remark.mishap': 'wypadek lotniczy',
        'remark.noSpeci': 'brak komunikatów specjalnych między regularnymi',
        'remark.snowIncreasing': 'śniegu szybko przybywa: {increase} w ostatniej godzinie, {depth} na ziemi',
        'remark.temperature': 'temperatura {temperature}, brak punktu rosy',
        'remark.temperatureDew': 'temperatura {temperature}, punkt rosy {dew}',
        'remark.sensor.RVRNO': 'zasięg widzenia na pasie niedostępny',
        'remark.sensor.PWINO': 'czujnik pogody nie działa',
        'remark.sensor.PNO': 'deszczomierz nie działa',
        'remark.sensor.FZRANO': 'czujnik marznącego deszczu nie działa',
        'remark.sensor.TSNO': 'wykrywanie wyładowań nie działa',
        'remark.sensor.VISNO': 'drugi czujnik widzialności nie działa',
        'remark.sensor.CHINO': 'drugi czujnik pułapu chmur nie działa',
        'remark.maintenance': 'stacja wymaga konserwacji',
        'remark.pressureChange': 'zmiana ciśnienia w ostatnich 3 h: {change} hPa',
        'remark.cloudTypes': 'rodzaje chmur (kody WMO): niskie {low}, średnie {middle}, wysokie {high}',
        'remark.amountUnknown': 'ilość nieznana',
        'remark.trace': 'ślad, niemierzalny',
        'remark.precipitationHour': 'opad w ostatniej godzinie: {amount}',
        'remark.precipitation': 'opad w ostatnich {hours} h: {amount}',
        'remark.ice': 'oblodzenie w ciągu {hours} h: {amount}',
        'remark.snowDepth': 'grubość pokrywy śnieżnej {depth}',
        'remark.snowWater': 'zawartość wody w śniegu na ziemi: {amount}',
        'remark.sunshine': 'usłonecznienie: {minutes} min',
        'remark.temperatureDay': 'ostatnie 24 h: najwyższa {max}, najniższa {min}',
        'remark.temperatureMax': 'najwyższa temperatura w ostatnich 6 h: {temperature}',
        'remark.temperatureMin': 'najniższa temperatura w ostatnich 6 h: {temperature}',
        'widget.noMetar': 'Nie załadowano METAR',
        'warning.preset': 'Ustawienie pogody „{name}” aktywne, METAR pokazuje rzeczywistą pogodę.',
        'warning.presetTaf': 'Ustawienie pogody „{name}” aktywne, TAF prognozuje rzeczywistą pogodę.',
        'warning.oldPlan': 'Planowany odlot: {departure}. Pasy, pogoda i lotnisko zapasowe mogą być nieaktualne. Zaktualizuj lot w SimBrief.',
        'widget.inAir': 'W powietrzu',
        'search.icao': 'Wpisz kod ICAO, aby pobrać METAR',
        'search.position': 'Pobierz METAR z okolic bieżącej pozycji samolotu',
        'search.nearby': 'Pokaż lotniska w okolicy z odległością i kierunkiem',
        'search.showHide': 'Pokazuje, ukrywa lub przełącza widżet Metar2',
        'search.airport': 'Odległość: {distance} mi, kierunek: {bearing}, pas {runway}: {length} ft',
        'summary.station': 'Stacja: {station}',
        'summary.time': 'Czas: dzień {day}, {time}Z ({local} lokalnie)',
        'summary.wind': 'Wiatr: {wind}',
        'summary.calm': 'Cisza',
        'summary.variable': 'Zmienny, {speed}kt',
        'summary.direction': '{degrees}°, {speed}kt',
        'summary.gusts': 'porywy {speed}kt',
        'summary.visibility': 'Widzialność: {visibility}',
        'summary.height': 'Wysokość',
        'summary.percentage': 'Pokrycie',
        'summary.unknown': 'nieznana',
        'summary.FEW': 'Nieliczne',
        'summary.SCT': 'Rozproszone',
        'summary.BKN': 'Z przerwami',
        'summary.OVC': 'Całkowite',
        'summary.VV': 'Widzialność pion.',
        'summary.unknownAmount': 'Ilość nieznana',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Punkt rosy: {dew} / Wilgotność: {humidity}%',
        'summary.elevation': 'Wysokość: {elevation} ft',
        'summary.type': 'Typ',
        'summary.frequency': 'Częstotliwość',
        'setting.english.label': 'Zawsze po angielsku',
        'setting.english.description': 'Jeśli włączone, widżet jest po angielsku niezależnie od języka symulatora.',
        'setting.tempInCelsius.label': 'Temperatura w °C',
        'setting.tempInCelsius.description': 'Jednostka temperatury: °C lub °F',
        'setting.qnhInHpa.label': 'QNH w hPa',
        'setting.qnhInHpa.description': 'Jednostka QNH: hPa lub inHg',
        'setting.showDA.label': 'Pokaż wysokość gęstościową',
        'setting.showDA.description': 'Pokazuje wysokość gęstościową w widżecie',
        'setting.minRwyLengthFt.label': 'Minimalna długość pasa (ft)',
        'setting.minRwyLengthFt.description': 'Minimalna długość pasów na liście lotnisk w okolicy (w stopach). 0 wyłącza filtr. Dozwolone od 0 do 5000 ft.',
        'setting.maxAirportCount.label': 'Maksymalna liczba lotnisk',
        'setting.maxAirportCount.description': 'Maksymalna liczba lotnisk na liście okolicy. Dozwolone od 2 do 10.',
        'setting.copyMetarToClipboard.label': 'Kopiuj METAR',
        'setting.copyMetarToClipboard.description': 'Jeśli włączone, METAR jest przy pobraniu kopiowany do schowka.',
        'setting.keepOpen.label': 'Pozostaw Otto otwarte',
        'setting.keepOpen.description': 'Jeśli włączone, pasek wyszukiwania pozostaje otwarty po wyszukaniu i pokazuje informacje METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Pokaż widżet',
        'setting.showWidgetAfterMetarFetch.description': 'Jeśli włączone, widżet pojawia się automatycznie po pobraniu METAR.',
    },
    pt: {
        'button.densityAltitudeOn': 'DA sim',
        'button.densityAltitudeOff': 'DA não',
        'button.loadPlan': 'Carregar plano de voo',
        'button.changePilotId': 'Alterar Pilot ID',
        'button.deletePilotId': 'Eliminar',
        'status.noAirport': 'Nenhum aeroporto encontrado com o código ICAO {ident}.',
        'status.otherStation': 'Sem METAR para {ident}, é usado {station}.',
        'status.positionStation': 'METAR da posição atual, é usado {station}.',
        'status.noNearby': 'Nenhum aeroporto próximo com pistas de pelo menos {length} ft.',
        'status.loadingPlan': 'A carregar plano de voo ...',
        'status.invalidPilotId': 'O Pilot ID só contém algarismos.',
        'status.unknownPilotId': 'O SimBrief não conhece este Pilot ID.',
        'status.noFlightPlan': 'Nenhum plano de voo encontrado no SimBrief.',
        'status.noConnection': 'Não é possível contactar o SimBrief.',
        'status.loadingTaf': 'A carregar TAF ...',
        'status.noTaf': 'Nenhum TAF válido disponível.',
        'status.otherTafStation': 'Sem TAF válido para {ident}, a usar {station}.',
        'status.positionTafStation': 'TAF para a posição atual, a usar {station}.',
        'title.near': 'Perto de {airport}',
        'heading.current': 'Tempo atual',
        'heading.supplementary': 'Informação adicional',
        'heading.remarks': 'Observações',
        'heading.frequencies': 'Frequências',
        'heading.details': 'Detalhes',
        'details.none': 'Sem fenómenos nem nuvens comunicados',
        'flight.enterPilotId': 'Introduza uma vez o seu Pilot ID do SimBrief. Encontra-o em simbrief.com, nas definições da conta.',
        'label.observed': 'Observado',
        'label.wind': 'Vento',
        'label.visibility': 'Visibilidade',
        'label.clouds': 'Nuvens',
        'label.temperature': 'T / Orvalho',
        'label.humidity': 'Humidade',
        'label.qnh': 'QNH',
        'label.elevation': 'Elevação',
        'label.densityAltitude': 'Alt. dens.',
        'label.conditions': 'Tempo',
        'label.issued': 'Emitido',
        'label.valid': 'Válido até',
        'label.tempMax': 'Temp. máx.',
        'label.tempMin': 'Temp. mín.',
        'label.windShear': 'Windshear',
        'label.origin': 'Partida',
        'label.destination': 'Destino',
        'label.alternate': 'Alternante',
        'label.flight': 'Voo',
        'label.aircraft': 'Avião',
        'label.distance': 'Distância',
        'label.flightTime': 'Tempo de voo',
        'label.cruise': 'Alt. cruzeiro',
        'label.blockFuel': 'Comb. bloco',
        'label.created': 'Criado',
        'label.route': 'Rota',
        'label.plannedRunway': 'Pista prevista',
        'value.observed': '{time} (dia {day})',
        'value.windShear': '{wind} a {height} ft',
        'taf.today': 'Hoje (dia {day}, UTC)',
        'taf.tomorrow': 'Amanhã (dia {day}, UTC)',
        'taf.day': 'Dia {day} (UTC)',
        'taf.now': 'Agora',
        'taf.arrival': 'Chegada {time}',
        'taf.changing': 'gradualmente até às {time}',
        'taf.temporary': 'temporariamente',
        'taf.probability': 'probabilidade de {probability} %',
        'wind.calm': 'calmo',
        'wind.variable': 'variável',
        'wind.gusts': 'rajadas {speed} kt',
        'diagram.noWind': 'Vento calmo',
        'diagram.cloudsAbove': 'Nuvens > {height} ft',
        'list.and': '{list} e {last}',
        'weather.light': '{weather} (fraco)',
        'weather.heavy': '{weather} (forte)',
        'weather.vicinity': '{weather} nas proximidades',
        'weather.recent': 'recente: {weather}',
        'weather.thunderstormWith': 'trovoada, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'chuvisco',
        'weather.RA': 'chuva',
        'weather.SN': 'neve',
        'weather.SG': 'grãos de neve',
        'weather.IC': 'cristais de gelo',
        'weather.PL': 'grânulos de gelo',
        'weather.GR': 'granizo',
        'weather.GS': 'granizo miúdo ou neve granulada',
        'weather.UP': 'precipitação desconhecida',
        'weather.BR': 'neblina',
        'weather.FG': 'nevoeiro',
        'weather.FU': 'fumo',
        'weather.VA': 'cinza vulcânica',
        'weather.DU': 'poeira generalizada',
        'weather.SA': 'areia',
        'weather.HZ': 'bruma seca',
        'weather.PY': 'borrifos',
        'weather.PO': 'remoinhos de poeira ou areia',
        'weather.SQ': 'borrascas',
        'weather.FC': 'nuvem funil ou tornado',
        'weather.SS': 'tempestade de areia',
        'weather.DS': 'tempestade de poeira',
        'weather.SH': 'aguaceiros',
        'weather.TS': 'trovoada',
        'weather.MIFG': 'nevoeiro baixo',
        'weather.PRFG': 'nevoeiro parcial',
        'weather.BCFG': 'bancos de nevoeiro',
        'weather.FZFG': 'nevoeiro gelado',
        'weather.FZDZ': 'chuvisco gelado',
        'weather.FZRA': 'chuva gelada',
        'weather.FZUP': 'precipitação gelada desconhecida',
        'weather.DRSN': 'neve levantada pelo vento a baixa altura',
        'weather.DRSA': 'areia levantada pelo vento a baixa altura',
        'weather.DRDU': 'poeira levantada pelo vento a baixa altura',
        'weather.BLSN': 'neve levantada pelo vento',
        'weather.BLSA': 'areia levantada pelo vento',
        'weather.BLDU': 'poeira levantada pelo vento',
        'weather.BLPY': 'borrifos levantados pelo vento',
        'weather.light.DZ': 'chuvisco fraco',
        'weather.moderate.DZ': 'chuvisco moderado',
        'weather.heavy.DZ': 'chuvisco forte',
        'weather.light.RA': 'chuva fraca',
        'weather.moderate.RA': 'chuva moderada',
        'weather.heavy.RA': 'chuva forte',
        'weather.light.SN': 'neve fraca',
        'weather.moderate.SN': 'neve moderada',
        'weather.heavy.SN': 'neve forte',
        'weather.light.SG': 'grãos de neve fracos',
        'weather.moderate.SG': 'grãos de neve moderados',
        'weather.heavy.SG': 'grãos de neve fortes',
        'weather.light.PL': 'grânulos de gelo fracos',
        'weather.moderate.PL': 'grânulos de gelo moderados',
        'weather.heavy.PL': 'grânulos de gelo fortes',
        'weather.light.GR': 'granizo fraco',
        'weather.moderate.GR': 'granizo moderado',
        'weather.heavy.GR': 'granizo forte',
        'weather.light.GS': 'granizo miúdo ou neve granulada fraco',
        'weather.moderate.GS': 'granizo miúdo ou neve granulada moderado',
        'weather.heavy.GS': 'granizo miúdo ou neve granulada forte',
        'weather.moderate.SS': 'tempestade de areia moderada',
        'weather.heavy.SS': 'tempestade de areia forte',
        'weather.moderate.DS': 'tempestade de poeira moderada',
        'weather.heavy.DS': 'tempestade de poeira forte',
        'weather.heavy.FC': 'tornado ou tromba de água',
        'weather.light.FZDZ': 'chuvisco gelado fraco',
        'weather.moderate.FZDZ': 'chuvisco gelado moderado',
        'weather.heavy.FZDZ': 'chuvisco gelado forte',
        'weather.light.FZRA': 'chuva gelada fraca',
        'weather.moderate.FZRA': 'chuva gelada moderada',
        'weather.heavy.FZRA': 'chuva gelada forte',
        'weather.light.SH': 'aguaceiros fracos',
        'weather.moderate.SH': 'aguaceiros moderados',
        'weather.heavy.SH': 'aguaceiros fortes',
        'weather.light.SHRA': 'aguaceiros de chuva fracos',
        'weather.moderate.SHRA': 'aguaceiros de chuva moderados',
        'weather.heavy.SHRA': 'aguaceiros de chuva fortes',
        'weather.light.SHSN': 'aguaceiros de neve fracos',
        'weather.moderate.SHSN': 'aguaceiros de neve moderados',
        'weather.heavy.SHSN': 'aguaceiros de neve fortes',
        'weather.light.SHGR': 'aguaceiros de granizo fracos',
        'weather.moderate.SHGR': 'aguaceiros de granizo moderados',
        'weather.heavy.SHGR': 'aguaceiros de granizo fortes',
        'weather.light.SHGS': 'aguaceiros de granizo miúdo ou neve granulada fracos',
        'weather.moderate.SHGS': 'aguaceiros de granizo miúdo ou neve granulada moderados',
        'weather.heavy.SHGS': 'aguaceiros de granizo miúdo ou neve granulada fortes',
        'cloud.FEW': 'poucas nuvens (1-2/8)',
        'cloud.SCT': 'nuvens dispersas (3-4/8)',
        'cloud.BKN': 'nuvens fragmentadas (5-7/8)',
        'cloud.OVC': 'céu encoberto (8/8)',
        'cloud.unknownAmount': 'nuvens em quantidade desconhecida',
        'cloud.CB': 'cumulonimbo (nuvem de trovoada)',
        'cloud.TCU': 'cúmulo em torre',
        'cloud.at': '{clouds} a {height} ft acima do aeródromo',
        'cloud.atUnknown': '{clouds} a altura desconhecida',
        'cloud.VV': 'céu não visível, visibilidade vertical {height} ft acima do aeródromo',
        'cloud.noHeight': '{clouds}, altura não comunicada ou abaixo do aeródromo',
        'cloud.heightUnknown': '(altura desconhecida)',
        'rvr.range': 'alcance visual de pista, pista {runway}: {range}',
        'rvr.variable': 'de {from} a {to} {unit}, variável',
        'rvr.U': 'a aumentar',
        'rvr.D': 'a diminuir',
        'rvr.N': 'sem alteração',
        'fixed.CAVOK': 'visibilidade de 10 km ou mais, sem nuvens nem tempo significativos',
        'fixed.NSW': 'sem tempo significativo',
        'fixed.NSC': 'sem nuvens significativas',
        'fixed.NCD': 'nenhuma nuvem detetada',
        'fixed.SKC': 'céu limpo',
        'fixed.CLR': 'nenhuma nuvem detetada pela estação automática (EUA: até 12000 ft)',
        'trend.TEMPO': 'Previsão (próximas 2 h), temporariamente: {groups}',
        'trend.BECMG': 'Previsão (próximas 2 h), a evoluir para: {groups}',
        'trend.NOSIG': 'Previsão (próximas 2 h): sem alterações significativas',
        'trend.FM': 'a partir das {time}',
        'trend.TL': 'até às {time}',
        'trend.AT': 'às {time}',
        'trend.wind': 'vento {wind}',
        'trend.visibility': 'visibilidade {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'início {time}',
        'remark.ended': 'fim {time}',
        'remark.timeUnknown': 'a hora desconhecida',
        'remark.to': 'a',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'em movimento para {direction}',
        'remark.movingLittle': 'quase estacionário',
        'remark.direction.N': 'norte',
        'remark.direction.NE': 'nordeste',
        'remark.direction.E': 'leste',
        'remark.direction.SE': 'sudeste',
        'remark.direction.S': 'sul',
        'remark.direction.SW': 'sudoeste',
        'remark.direction.W': 'oeste',
        'remark.direction.NW': 'noroeste',
        'remark.place.OHD': 'sobre o aeródromo',
        'remark.place.VC': 'nas proximidades',
        'remark.place.DSNT': 'distante (mais de 10 mi)',
        'remark.place.ALQDS': 'em todas as direções',
        'remark.runway': 'pista {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'nuvem funil',
        'remark.WATERSPOUT': 'tromba de água',
        'remark.DUSTDEVIL': 'remoinho de poeira ou areia',
        'remark.station1': 'estação automática, não distingue a chuva da neve',
        'remark.station2': 'estação automática, distingue a chuva da neve',
        'remark.augmented': 'complementada por um observador',
        'remark.peakWind': 'vento máximo {wind} às {time}',
        'remark.windShift': 'mudança do vento às {time}',
        'remark.windShiftFront': 'mudança do vento às {time}, passagem de uma frente',
        'remark.visibilityTWR': 'visibilidade a partir da torre {visibility}',
        'remark.visibilitySFC': 'visibilidade à superfície {visibility}',
        'remark.visibilityVariable': 'visibilidade variável entre {from} e {to}',
        'remark.visibilityAt': 'visibilidade, {place}: {visibility}',
        'remark.lightning': 'relâmpagos',
        'remark.lightning.OCNL': 'ocasionais',
        'remark.lightning.FRQ': 'frequentes',
        'remark.lightning.CONS': 'contínuos',
        'remark.lightning.CG': 'nuvem-solo',
        'remark.lightning.IC': 'dentro da nuvem',
        'remark.lightning.CC': 'nuvem-nuvem',
        'remark.lightning.CA': 'nuvem-ar',
        'remark.cloud.CB': 'cumulonimbo (nuvem de trovoada)',
        'remark.cloud.TCU': 'cúmulo em torre',
        'remark.cloud.CBMAM': 'cumulonimbo com mammatus',
        'remark.cloud.ACSL': 'altocúmulos lenticulares estacionários (ondas de montanha)',
        'remark.cloud.SCSL': 'estratocúmulos lenticulares estacionários (ondas de montanha)',
        'remark.cloud.CCSL': 'cirrocúmulos lenticulares estacionários (ondas de montanha)',
        'remark.cloud.VIRGA': 'virga (precipitação que não atinge o solo)',
        'remark.hail': 'pedras de granizo até {size}',
        'remark.hailSmaller': 'pedras de granizo com menos de {size}',
        'remark.ceilingVariable': 'teto de nuvens variável entre {from} e {to} ft acima do aeródromo',
        'remark.ceilingAt': 'teto de nuvens, {place}: {height} ft acima do aeródromo',
        'remark.obscuration': '{weather} à superfície, oculta {eighths} do céu',
        'remark.obscurationAloft': '{weather} a {height} ft acima do aeródromo, oculta {eighths} do céu',
        'remark.skyVariable': 'nebulosidade variável: de {from} a {to}',
        'remark.skyVariableAt': 'nebulosidade a {height} ft acima do aeródromo variável: de {from} a {to}',
        'remark.pressureRising': 'pressão a subir rapidamente',
        'remark.pressureFalling': 'pressão a descer rapidamente',
        'remark.seaLevelPressure': 'pressão ao nível do mar {pressure} hPa',
        'remark.seaLevelPressureMissing': 'pressão ao nível do mar não disponível',
        'remark.mishap': 'acidente com aeronave',
        'remark.noSpeci': 'sem informações especiais entre as regulares',
        'remark.snowIncreasing': 'neve a aumentar rapidamente: {increase} na última hora, {depth} no solo',
        'remark.temperature': 'temperatura {temperature}, ponto de orvalho em falta',
        'remark.temperatureDew': 'temperatura {temperature}, ponto de orvalho {dew}',
        'remark.sensor.RVRNO': 'alcance visual de pista não disponível',
        'remark.sensor.PWINO': 'sensor do tempo presente fora de serviço',
        'remark.sensor.PNO': 'pluviómetro fora de serviço',
        'remark.sensor.FZRANO': 'sensor de chuva gelada fora de serviço',
        'remark.sensor.TSNO': 'deteção de relâmpagos fora de serviço',
        'remark.sensor.VISNO': 'segundo sensor de visibilidade fora de serviço',
        'remark.sensor.CHINO': 'segundo sensor de teto de nuvens fora de serviço',
        'remark.maintenance': 'a estação necessita de manutenção',
        'remark.pressureChange': 'variação da pressão nas últimas 3 h: {change} hPa',
        'remark.cloudTypes': 'tipos de nuvens (códigos OMM): baixas {low}, médias {middle}, altas {high}',
        'remark.amountUnknown': 'quantidade desconhecida',
        'remark.trace': 'vestígios, não mensurável',
        'remark.precipitationHour': 'precipitação na última hora: {amount}',
        'remark.precipitation': 'precipitação nas últimas {hours} h: {amount}',
        'remark.ice': 'acumulação de gelo em {hours} h: {amount}',
        'remark.snowDepth': 'altura da neve {depth}',
        'remark.snowWater': 'equivalente em água da neve no solo: {amount}',
        'remark.sunshine': 'insolação: {minutes} min',
        'remark.temperatureDay': 'últimas 24 h: máxima {max}, mínima {min}',
        'remark.temperatureMax': 'temperatura máxima das últimas 6 h: {temperature}',
        'remark.temperatureMin': 'temperatura mínima das últimas 6 h: {temperature}',
        'widget.noMetar': 'Nenhum METAR carregado',
        'warning.preset': 'Predefinição «{name}» ativa, o METAR mostra o tempo real.',
        'warning.presetTaf': 'Predefinição «{name}» ativa, o TAF prevê o tempo real.',
        'warning.oldPlan': 'A partida prevista era {departure}. As pistas, a meteorologia e o alternante podem estar desatualizados. Atualize o voo no SimBrief.',
        'widget.inAir': 'Em voo',
        'search.icao': 'Introduza um código ICAO para obter o METAR',
        'search.position': 'Obter o METAR próximo da posição atual do avião',
        'search.nearby': 'Listar aeroportos próximos com distância e rumo',
        'search.showHide': 'Mostra, oculta ou alterna o widget Metar2',
        'search.airport': 'Distância: {distance} mi, rumo: {bearing}, pista {runway}: {length} ft',
        'summary.station': 'Estação: {station}',
        'summary.time': 'Hora: dia {day}, {time}Z ({local} local)',
        'summary.wind': 'Vento: {wind}',
        'summary.calm': 'Calmo',
        'summary.variable': 'Variável a {speed}kt',
        'summary.direction': '{degrees}° a {speed}kt',
        'summary.gusts': 'rajadas {speed}kt',
        'summary.visibility': 'Visibilidade: {visibility}',
        'summary.height': 'Altura',
        'summary.percentage': 'Cobertura',
        'summary.unknown': 'desconhecida',
        'summary.FEW': 'Poucas',
        'summary.SCT': 'Dispersas',
        'summary.BKN': 'Fragmentadas',
        'summary.OVC': 'Encoberto',
        'summary.VV': 'Visibilidade vert.',
        'summary.unknownAmount': 'Quantidade desconhecida',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Orvalho: {dew} / Humidade: {humidity}%',
        'summary.elevation': 'Elevação: {elevation} ft',
        'summary.type': 'Tipo',
        'summary.frequency': 'Frequência',
        'setting.english.label': 'Sempre em inglês',
        'setting.english.description': 'Se ativado, o widget está em inglês, seja qual for o idioma do simulador.',
        'setting.tempInCelsius.label': 'Temperatura em °C',
        'setting.tempInCelsius.description': 'Unidade da temperatura: °C ou °F',
        'setting.qnhInHpa.label': 'QNH em hPa',
        'setting.qnhInHpa.description': 'Unidade do QNH: hPa ou inHg',
        'setting.showDA.label': 'Mostrar altitude de densidade',
        'setting.showDA.description': 'Mostra a altitude de densidade no widget',
        'setting.minRwyLengthFt.label': 'Comprimento mínimo da pista (ft)',
        'setting.minRwyLengthFt.description': 'Comprimento mínimo das pistas para a lista de aeroportos próximos (em pés). 0 desativa o filtro. Valores de 0 a 5000 ft.',
        'setting.maxAirportCount.label': 'Número máximo de aeroportos',
        'setting.maxAirportCount.description': 'Número máximo de aeroportos na lista de próximos. Valores de 2 a 10.',
        'setting.copyMetarToClipboard.label': 'Copiar METAR',
        'setting.copyMetarToClipboard.description': 'Se ativado, o METAR é copiado para a área de transferência ao ser obtido.',
        'setting.keepOpen.label': 'Manter o Otto aberto',
        'setting.keepOpen.description': 'Se ativado, a barra de pesquisa fica aberta após a pesquisa e mostra a informação do METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Mostrar widget',
        'setting.showWidgetAfterMetarFetch.description': 'Se ativado, o widget é mostrado automaticamente após obter um METAR.',
    },
    'pt-BR': {
        'button.densityAltitudeOn': 'DA sim',
        'button.densityAltitudeOff': 'DA não',
        'button.loadPlan': 'Carregar plano de voo',
        'button.changePilotId': 'Alterar Pilot ID',
        'button.deletePilotId': 'Excluir',
        'status.noAirport': 'Nenhum aeroporto encontrado com o código ICAO {ident}.',
        'status.otherStation': 'Sem METAR para {ident}, usando {station}.',
        'status.positionStation': 'METAR da posição atual, usando {station}.',
        'status.noNearby': 'Nenhum aeroporto próximo com pistas de pelo menos {length} ft.',
        'status.loadingPlan': 'Carregando plano de voo ...',
        'status.invalidPilotId': 'O Pilot ID contém apenas números.',
        'status.unknownPilotId': 'O SimBrief não conhece este Pilot ID.',
        'status.noFlightPlan': 'Nenhum plano de voo encontrado no SimBrief.',
        'status.noConnection': 'Não foi possível acessar o SimBrief.',
        'status.loadingTaf': 'Carregando TAF ...',
        'status.noTaf': 'Nenhum TAF válido disponível.',
        'status.otherTafStation': 'Sem TAF válido para {ident}, usando {station}.',
        'status.positionTafStation': 'TAF para a posição atual, usando {station}.',
        'title.near': 'Perto de {airport}',
        'heading.current': 'Tempo atual',
        'heading.supplementary': 'Informações adicionais',
        'heading.remarks': 'Observações',
        'heading.frequencies': 'Frequências',
        'heading.details': 'Detalhes',
        'details.none': 'Sem fenômenos nem nuvens informados',
        'flight.enterPilotId': 'Digite uma vez o seu Pilot ID do SimBrief. Você o encontra em simbrief.com, nas configurações da conta.',
        'label.observed': 'Observado',
        'label.wind': 'Vento',
        'label.visibility': 'Visibilidade',
        'label.clouds': 'Nuvens',
        'label.temperature': 'T / Orvalho',
        'label.humidity': 'Umidade',
        'label.qnh': 'QNH',
        'label.elevation': 'Elevação',
        'label.densityAltitude': 'Alt. dens.',
        'label.conditions': 'Tempo',
        'label.issued': 'Emitido',
        'label.valid': 'Válido até',
        'label.tempMax': 'Temp. máx.',
        'label.tempMin': 'Temp. mín.',
        'label.windShear': 'Windshear',
        'label.origin': 'Partida',
        'label.destination': 'Destino',
        'label.alternate': 'Alternativa',
        'label.flight': 'Voo',
        'label.aircraft': 'Aeronave',
        'label.distance': 'Distância',
        'label.flightTime': 'Tempo de voo',
        'label.cruise': 'Alt. cruzeiro',
        'label.blockFuel': 'Comb. bloco',
        'label.created': 'Criado',
        'label.route': 'Rota',
        'label.plannedRunway': 'Pista prevista',
        'value.observed': '{time} (dia {day})',
        'value.windShear': '{wind} a {height} ft',
        'taf.today': 'Hoje (dia {day}, UTC)',
        'taf.tomorrow': 'Amanhã (dia {day}, UTC)',
        'taf.day': 'Dia {day} (UTC)',
        'taf.now': 'Agora',
        'taf.arrival': 'Chegada {time}',
        'taf.changing': 'gradualmente até {time}',
        'taf.temporary': 'temporariamente',
        'taf.probability': 'probabilidade de {probability} %',
        'wind.calm': 'calmo',
        'wind.variable': 'variável',
        'wind.gusts': 'rajadas {speed} kt',
        'diagram.noWind': 'Vento calmo',
        'diagram.cloudsAbove': 'Nuvens > {height} ft',
        'list.and': '{list} e {last}',
        'weather.light': '{weather} (fraco)',
        'weather.heavy': '{weather} (forte)',
        'weather.vicinity': '{weather} nas proximidades',
        'weather.recent': 'recente: {weather}',
        'weather.thunderstormWith': 'trovoada, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'chuvisco',
        'weather.RA': 'chuva',
        'weather.SN': 'neve',
        'weather.SG': 'neve granular',
        'weather.IC': 'cristais de gelo',
        'weather.PL': 'pelotas de gelo',
        'weather.GR': 'granizo',
        'weather.GS': 'granizo pequeno ou pelotas de neve',
        'weather.UP': 'precipitação desconhecida',
        'weather.BR': 'névoa úmida',
        'weather.FG': 'nevoeiro',
        'weather.FU': 'fumaça',
        'weather.VA': 'cinzas vulcânicas',
        'weather.DU': 'poeira extensa',
        'weather.SA': 'areia',
        'weather.HZ': 'névoa seca',
        'weather.PY': 'borrifos',
        'weather.PO': 'redemoinhos de poeira ou areia',
        'weather.SQ': 'rajadas súbitas fortes',
        'weather.FC': 'nuvem funil ou tornado',
        'weather.SS': 'tempestade de areia',
        'weather.DS': 'tempestade de poeira',
        'weather.SH': 'pancadas',
        'weather.TS': 'trovoada',
        'weather.MIFG': 'nevoeiro baixo',
        'weather.PRFG': 'nevoeiro parcial',
        'weather.BCFG': 'bancos de nevoeiro',
        'weather.FZFG': 'nevoeiro congelante',
        'weather.FZDZ': 'chuvisco congelante',
        'weather.FZRA': 'chuva congelante',
        'weather.FZUP': 'precipitação congelante desconhecida',
        'weather.DRSN': 'neve levantada pelo vento a baixa altura',
        'weather.DRSA': 'areia levantada pelo vento a baixa altura',
        'weather.DRDU': 'poeira levantada pelo vento a baixa altura',
        'weather.BLSN': 'neve levantada pelo vento',
        'weather.BLSA': 'areia levantada pelo vento',
        'weather.BLDU': 'poeira levantada pelo vento',
        'weather.BLPY': 'borrifos levantados pelo vento',
        'weather.light.DZ': 'chuvisco fraco',
        'weather.moderate.DZ': 'chuvisco moderado',
        'weather.heavy.DZ': 'chuvisco forte',
        'weather.light.RA': 'chuva fraca',
        'weather.moderate.RA': 'chuva moderada',
        'weather.heavy.RA': 'chuva forte',
        'weather.light.SN': 'neve fraca',
        'weather.moderate.SN': 'neve moderada',
        'weather.heavy.SN': 'neve forte',
        'weather.light.SG': 'neve granular fraca',
        'weather.moderate.SG': 'neve granular moderada',
        'weather.heavy.SG': 'neve granular forte',
        'weather.light.PL': 'pelotas de gelo fracas',
        'weather.moderate.PL': 'pelotas de gelo moderadas',
        'weather.heavy.PL': 'pelotas de gelo fortes',
        'weather.light.GR': 'granizo fraco',
        'weather.moderate.GR': 'granizo moderado',
        'weather.heavy.GR': 'granizo forte',
        'weather.light.GS': 'granizo pequeno ou pelotas de neve fraco',
        'weather.moderate.GS': 'granizo pequeno ou pelotas de neve moderado',
        'weather.heavy.GS': 'granizo pequeno ou pelotas de neve forte',
        'weather.moderate.SS': 'tempestade de areia moderada',
        'weather.heavy.SS': 'tempestade de areia forte',
        'weather.moderate.DS': 'tempestade de poeira moderada',
        'weather.heavy.DS': 'tempestade de poeira forte',
        'weather.heavy.FC': 'tornado ou tromba d\'água',
        'weather.light.FZDZ': 'chuvisco congelante fraco',
        'weather.moderate.FZDZ': 'chuvisco congelante moderado',
        'weather.heavy.FZDZ': 'chuvisco congelante forte',
        'weather.light.FZRA': 'chuva congelante fraca',
        'weather.moderate.FZRA': 'chuva congelante moderada',
        'weather.heavy.FZRA': 'chuva congelante forte',
        'weather.light.SH': 'pancadas fracas',
        'weather.moderate.SH': 'pancadas moderadas',
        'weather.heavy.SH': 'pancadas fortes',
        'weather.light.SHRA': 'pancadas de chuva fracas',
        'weather.moderate.SHRA': 'pancadas de chuva moderadas',
        'weather.heavy.SHRA': 'pancadas de chuva fortes',
        'weather.light.SHSN': 'pancadas de neve fracas',
        'weather.moderate.SHSN': 'pancadas de neve moderadas',
        'weather.heavy.SHSN': 'pancadas de neve fortes',
        'weather.light.SHGR': 'pancadas de granizo fracas',
        'weather.moderate.SHGR': 'pancadas de granizo moderadas',
        'weather.heavy.SHGR': 'pancadas de granizo fortes',
        'weather.light.SHGS': 'pancadas de granizo pequeno ou pelotas de neve fracas',
        'weather.moderate.SHGS': 'pancadas de granizo pequeno ou pelotas de neve moderadas',
        'weather.heavy.SHGS': 'pancadas de granizo pequeno ou pelotas de neve fortes',
        'cloud.FEW': 'poucas nuvens (1-2/8)',
        'cloud.SCT': 'nuvens esparsas (3-4/8)',
        'cloud.BKN': 'céu nublado (5-7/8)',
        'cloud.OVC': 'céu encoberto (8/8)',
        'cloud.unknownAmount': 'nuvens em quantidade desconhecida',
        'cloud.CB': 'cumulonimbo (nuvem de trovoada)',
        'cloud.TCU': 'cúmulo castelo (torre)',
        'cloud.at': '{clouds} a {height} ft acima do aeródromo',
        'cloud.atUnknown': '{clouds} a altura desconhecida',
        'cloud.VV': 'céu não visível, visibilidade vertical {height} ft acima do aeródromo',
        'cloud.noHeight': '{clouds}, altura não informada ou abaixo do aeródromo',
        'cloud.heightUnknown': '(altura desconhecida)',
        'rvr.range': 'alcance visual de pista, pista {runway}: {range}',
        'rvr.variable': 'de {from} a {to} {unit}, variável',
        'rvr.U': 'aumentando',
        'rvr.D': 'diminuindo',
        'rvr.N': 'sem mudança',
        'fixed.CAVOK': 'visibilidade de 10 km ou mais, sem nuvens nem tempo significativos',
        'fixed.NSW': 'sem tempo significativo',
        'fixed.NSC': 'sem nuvens significativas',
        'fixed.NCD': 'nenhuma nuvem detectada',
        'fixed.SKC': 'céu limpo',
        'fixed.CLR': 'nenhuma nuvem detectada pela estação automática (EUA: até 12000 ft)',
        'trend.TEMPO': 'Previsão (próximas 2 h), temporariamente: {groups}',
        'trend.BECMG': 'Previsão (próximas 2 h), evoluindo para: {groups}',
        'trend.NOSIG': 'Previsão (próximas 2 h): sem mudanças significativas',
        'trend.FM': 'a partir das {time}',
        'trend.TL': 'até as {time}',
        'trend.AT': 'às {time}',
        'trend.wind': 'vento {wind}',
        'trend.visibility': 'visibilidade {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'início {time}',
        'remark.ended': 'fim {time}',
        'remark.timeUnknown': 'a hora desconhecida',
        'remark.to': 'a',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'em movimento para {direction}',
        'remark.movingLittle': 'quase estacionário',
        'remark.direction.N': 'norte',
        'remark.direction.NE': 'nordeste',
        'remark.direction.E': 'leste',
        'remark.direction.SE': 'sudeste',
        'remark.direction.S': 'sul',
        'remark.direction.SW': 'sudoeste',
        'remark.direction.W': 'oeste',
        'remark.direction.NW': 'noroeste',
        'remark.place.OHD': 'sobre o aeródromo',
        'remark.place.VC': 'nas proximidades',
        'remark.place.DSNT': 'distante (mais de 10 mi)',
        'remark.place.ALQDS': 'em todas as direções',
        'remark.runway': 'pista {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'nuvem funil',
        'remark.WATERSPOUT': 'tromba d\'água',
        'remark.DUSTDEVIL': 'redemoinho de poeira ou areia',
        'remark.station1': 'estação automática, não distingue a chuva da neve',
        'remark.station2': 'estação automática, distingue a chuva da neve',
        'remark.augmented': 'complementada por um observador',
        'remark.peakWind': 'vento máximo {wind} às {time}',
        'remark.windShift': 'mudança do vento às {time}',
        'remark.windShiftFront': 'mudança do vento às {time}, passagem de uma frente',
        'remark.visibilityTWR': 'visibilidade a partir da torre {visibility}',
        'remark.visibilitySFC': 'visibilidade à superfície {visibility}',
        'remark.visibilityVariable': 'visibilidade variável entre {from} e {to}',
        'remark.visibilityAt': 'visibilidade, {place}: {visibility}',
        'remark.lightning': 'relâmpagos',
        'remark.lightning.OCNL': 'ocasionais',
        'remark.lightning.FRQ': 'frequentes',
        'remark.lightning.CONS': 'contínuos',
        'remark.lightning.CG': 'nuvem-solo',
        'remark.lightning.IC': 'dentro da nuvem',
        'remark.lightning.CC': 'nuvem-nuvem',
        'remark.lightning.CA': 'nuvem-ar',
        'remark.cloud.CB': 'cumulonimbo (nuvem de trovoada)',
        'remark.cloud.TCU': 'cúmulo castelo (torre)',
        'remark.cloud.CBMAM': 'cumulonimbo com mammatus',
        'remark.cloud.ACSL': 'altocúmulos lenticulares estacionários (ondas de montanha)',
        'remark.cloud.SCSL': 'estratocúmulos lenticulares estacionários (ondas de montanha)',
        'remark.cloud.CCSL': 'cirrocúmulos lenticulares estacionários (ondas de montanha)',
        'remark.cloud.VIRGA': 'virga (precipitação que não atinge o solo)',
        'remark.hail': 'pedras de granizo até {size}',
        'remark.hailSmaller': 'pedras de granizo com menos de {size}',
        'remark.ceilingVariable': 'teto de nuvens variável entre {from} e {to} ft acima do aeródromo',
        'remark.ceilingAt': 'teto de nuvens, {place}: {height} ft acima do aeródromo',
        'remark.obscuration': '{weather} à superfície, oculta {eighths} do céu',
        'remark.obscurationAloft': '{weather} a {height} ft acima do aeródromo, oculta {eighths} do céu',
        'remark.skyVariable': 'nebulosidade variável: de {from} a {to}',
        'remark.skyVariableAt': 'nebulosidade a {height} ft acima do aeródromo variável: de {from} a {to}',
        'remark.pressureRising': 'pressão subindo rapidamente',
        'remark.pressureFalling': 'pressão caindo rapidamente',
        'remark.seaLevelPressure': 'pressão ao nível do mar {pressure} hPa',
        'remark.seaLevelPressureMissing': 'pressão ao nível do mar não disponível',
        'remark.mishap': 'acidente com aeronave',
        'remark.noSpeci': 'sem informes especiais entre os regulares',
        'remark.snowIncreasing': 'neve aumentando rapidamente: {increase} na última hora, {depth} no solo',
        'remark.temperature': 'temperatura {temperature}, ponto de orvalho ausente',
        'remark.temperatureDew': 'temperatura {temperature}, ponto de orvalho {dew}',
        'remark.sensor.RVRNO': 'alcance visual de pista não disponível',
        'remark.sensor.PWINO': 'sensor do tempo presente fora de serviço',
        'remark.sensor.PNO': 'pluviômetro fora de serviço',
        'remark.sensor.FZRANO': 'sensor de chuva congelante fora de serviço',
        'remark.sensor.TSNO': 'detecção de relâmpagos fora de serviço',
        'remark.sensor.VISNO': 'segundo sensor de visibilidade fora de serviço',
        'remark.sensor.CHINO': 'segundo sensor de teto de nuvens fora de serviço',
        'remark.maintenance': 'a estação precisa de manutenção',
        'remark.pressureChange': 'variação da pressão nas últimas 3 h: {change} hPa',
        'remark.cloudTypes': 'tipos de nuvens (códigos OMM): baixas {low}, médias {middle}, altas {high}',
        'remark.amountUnknown': 'quantidade desconhecida',
        'remark.trace': 'traços, não mensurável',
        'remark.precipitationHour': 'precipitação na última hora: {amount}',
        'remark.precipitation': 'precipitação nas últimas {hours} h: {amount}',
        'remark.ice': 'acumulação de gelo em {hours} h: {amount}',
        'remark.snowDepth': 'altura da neve {depth}',
        'remark.snowWater': 'equivalente em água da neve no solo: {amount}',
        'remark.sunshine': 'insolação: {minutes} min',
        'remark.temperatureDay': 'últimas 24 h: máxima {max}, mínima {min}',
        'remark.temperatureMax': 'temperatura máxima das últimas 6 h: {temperature}',
        'remark.temperatureMin': 'temperatura mínima das últimas 6 h: {temperature}',
        'widget.noMetar': 'Nenhum METAR carregado',
        'warning.preset': 'Predefinição "{name}" ativa, o METAR mostra o tempo real.',
        'warning.presetTaf': 'Predefinição "{name}" ativa, o TAF prevê o tempo real.',
        'warning.oldPlan': 'A partida prevista era {departure}. Pistas, meteorologia e alternativa podem estar desatualizadas. Atualize o voo no SimBrief.',
        'widget.inAir': 'Em voo',
        'search.icao': 'Digite um código ICAO para obter o METAR',
        'search.position': 'Obter o METAR próximo da posição atual do avião',
        'search.nearby': 'Listar aeroportos próximos com distância e rumo',
        'search.showHide': 'Mostra, oculta ou alterna o widget Metar2',
        'search.airport': 'Distância: {distance} mi, rumo: {bearing}, pista {runway}: {length} ft',
        'summary.station': 'Estação: {station}',
        'summary.time': 'Hora: dia {day}, {time}Z ({local} local)',
        'summary.wind': 'Vento: {wind}',
        'summary.calm': 'Calmo',
        'summary.variable': 'Variável a {speed}kt',
        'summary.direction': '{degrees}° a {speed}kt',
        'summary.gusts': 'rajadas {speed}kt',
        'summary.visibility': 'Visibilidade: {visibility}',
        'summary.height': 'Altura',
        'summary.percentage': 'Cobertura',
        'summary.unknown': 'desconhecida',
        'summary.FEW': 'Poucas',
        'summary.SCT': 'Esparsas',
        'summary.BKN': 'Nublado',
        'summary.OVC': 'Encoberto',
        'summary.VV': 'Visibilidade vert.',
        'summary.unknownAmount': 'Quantidade desconhecida',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Orvalho: {dew} / Umidade: {humidity}%',
        'summary.elevation': 'Elevação: {elevation} ft',
        'summary.type': 'Tipo',
        'summary.frequency': 'Frequência',
        'setting.english.label': 'Sempre em inglês',
        'setting.english.description': 'Se ativado, o widget está em inglês, seja qual for o idioma do simulador.',
        'setting.tempInCelsius.label': 'Temperatura em °C',
        'setting.tempInCelsius.description': 'Unidade da temperatura: °C ou °F',
        'setting.qnhInHpa.label': 'QNH em hPa',
        'setting.qnhInHpa.description': 'Unidade do QNH: hPa ou inHg',
        'setting.showDA.label': 'Mostrar altitude de densidade',
        'setting.showDA.description': 'Mostra a altitude de densidade no widget',
        'setting.minRwyLengthFt.label': 'Comprimento mínimo da pista (ft)',
        'setting.minRwyLengthFt.description': 'Comprimento mínimo das pistas para a lista de aeroportos próximos (em pés). 0 desativa o filtro. Valores de 0 a 5000 ft.',
        'setting.maxAirportCount.label': 'Número máximo de aeroportos',
        'setting.maxAirportCount.description': 'Número máximo de aeroportos na lista de próximos. Valores de 2 a 10.',
        'setting.copyMetarToClipboard.label': 'Copiar METAR',
        'setting.copyMetarToClipboard.description': 'Se ativado, o METAR é copiado para a área de transferência ao ser obtido.',
        'setting.keepOpen.label': 'Manter o Otto aberto',
        'setting.keepOpen.description': 'Se ativado, a barra de busca fica aberta após a busca e mostra as informações do METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Mostrar widget',
        'setting.showWidgetAfterMetarFetch.description': 'Se ativado, o widget é mostrado automaticamente após obter um METAR.',
    },
    ru: {
        'button.densityAltitudeOn': 'DA вкл',
        'button.densityAltitudeOff': 'DA выкл',
        'button.loadPlan': 'Загрузить план полёта',
        'button.changePilotId': 'Изменить Pilot ID',
        'button.deletePilotId': 'Удалить',
        'status.noAirport': 'Аэропорт с кодом ICAO {ident} не найден.',
        'status.otherStation': 'Для {ident} нет METAR, используется {station}.',
        'status.positionStation': 'METAR для текущей позиции, используется {station}.',
        'status.noNearby': 'Поблизости нет аэропортов с ВПП длиной не менее {length} ft.',
        'status.loadingPlan': 'Загрузка плана полёта ...',
        'status.invalidPilotId': 'Pilot ID состоит только из цифр.',
        'status.unknownPilotId': 'SimBrief не знает этот Pilot ID.',
        'status.noFlightPlan': 'В SimBrief нет плана полёта.',
        'status.noConnection': 'SimBrief недоступен.',
        'status.loadingTaf': 'Загрузка TAF ...',
        'status.noTaf': 'Нет действующего TAF.',
        'status.otherTafStation': 'Нет действующего TAF для {ident}, используется {station}.',
        'status.positionTafStation': 'TAF для текущей позиции, используется {station}.',
        'title.near': 'Рядом: {airport}',
        'heading.current': 'Текущая погода',
        'heading.supplementary': 'Дополнительная информация',
        'heading.remarks': 'Примечания',
        'heading.frequencies': 'Частоты',
        'heading.details': 'Подробности',
        'details.none': 'Явления и облака не сообщаются',
        'flight.enterPilotId': 'Введите один раз свой Pilot ID SimBrief. Он указан на simbrief.com в настройках аккаунта.',
        'label.observed': 'Время',
        'label.wind': 'Ветер',
        'label.visibility': 'Видимость',
        'label.clouds': 'Облака',
        'label.temperature': 'T / Роса',
        'label.humidity': 'Влажность',
        'label.qnh': 'QNH',
        'label.elevation': 'Высота',
        'label.densityAltitude': 'Выс. плотн.',
        'label.conditions': 'Погода',
        'label.issued': 'Выпущен',
        'label.valid': 'Действует до',
        'label.tempMax': 'Макс. темп.',
        'label.tempMin': 'Мин. темп.',
        'label.windShear': 'Сдвиг ветра',
        'label.origin': 'Вылет',
        'label.destination': 'Назначение',
        'label.alternate': 'Запасной',
        'label.flight': 'Рейс',
        'label.aircraft': 'Самолёт',
        'label.distance': 'Расстояние',
        'label.flightTime': 'Время полёта',
        'label.cruise': 'Крейс. высота',
        'label.blockFuel': 'Топливо (блок)',
        'label.created': 'Создан',
        'label.route': 'Маршрут',
        'label.plannedRunway': 'ВПП по плану',
        'value.observed': '{time} ({day}-е число)',
        'value.windShear': '{wind} на высоте {height} ft',
        'taf.today': 'Сегодня (день {day}, UTC)',
        'taf.tomorrow': 'Завтра (день {day}, UTC)',
        'taf.day': 'День {day} (UTC)',
        'taf.now': 'Сейчас',
        'taf.arrival': 'Прибытие {time}',
        'taf.changing': 'постепенно до {time}',
        'taf.temporary': 'временами',
        'taf.probability': 'вероятность {probability} %',
        'wind.calm': 'штиль',
        'wind.variable': 'переменный',
        'wind.gusts': 'порывы {speed} kt',
        'diagram.noWind': 'Штиль',
        'diagram.cloudsAbove': 'Облака > {height} ft',
        'list.and': '{list} и {last}',
        'weather.light': '{weather} (слабая интенсивность)',
        'weather.heavy': '{weather} (сильная интенсивность)',
        'weather.vicinity': '{weather} в окрестностях',
        'weather.recent': 'недавно: {weather}',
        'weather.thunderstormWith': 'гроза, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'морось',
        'weather.RA': 'дождь',
        'weather.SN': 'снег',
        'weather.SG': 'снежные зёрна',
        'weather.IC': 'ледяные кристаллы',
        'weather.PL': 'ледяная крупа',
        'weather.GR': 'град',
        'weather.GS': 'мелкий град или снежная крупа',
        'weather.UP': 'неизвестные осадки',
        'weather.BR': 'дымка',
        'weather.FG': 'туман',
        'weather.FU': 'дым',
        'weather.VA': 'вулканический пепел',
        'weather.DU': 'обложная пыль',
        'weather.SA': 'песок',
        'weather.HZ': 'мгла',
        'weather.PY': 'водяная пыль',
        'weather.PO': 'пыльные или песчаные вихри',
        'weather.SQ': 'шквалы',
        'weather.FC': 'воронкообразное облако или торнадо',
        'weather.SS': 'песчаная буря',
        'weather.DS': 'пыльная буря',
        'weather.SH': 'ливни',
        'weather.TS': 'гроза',
        'weather.MIFG': 'низкий туман',
        'weather.PRFG': 'частичный туман',
        'weather.BCFG': 'туман клочьями',
        'weather.FZFG': 'переохлаждённый туман',
        'weather.FZDZ': 'переохлаждённая морось',
        'weather.FZRA': 'переохлаждённый дождь',
        'weather.FZUP': 'неизвестные переохлаждённые осадки',
        'weather.DRSN': 'снежный позёмок',
        'weather.DRSA': 'песчаный позёмок',
        'weather.DRDU': 'пыльный позёмок',
        'weather.BLSN': 'снежная низовая метель',
        'weather.BLSA': 'песок, поднятый ветром',
        'weather.BLDU': 'пыль, поднятая ветром',
        'weather.BLPY': 'водяная пыль, поднятая ветром',
        'weather.light.DZ': 'слабая морось',
        'weather.moderate.DZ': 'умеренная морось',
        'weather.heavy.DZ': 'сильная морось',
        'weather.light.RA': 'слабый дождь',
        'weather.moderate.RA': 'умеренный дождь',
        'weather.heavy.RA': 'сильный дождь',
        'weather.light.SN': 'слабый снег',
        'weather.moderate.SN': 'умеренный снег',
        'weather.heavy.SN': 'сильный снег',
        'weather.light.SG': 'слабые снежные зёрна',
        'weather.moderate.SG': 'умеренные снежные зёрна',
        'weather.heavy.SG': 'сильные снежные зёрна',
        'weather.light.PL': 'слабая ледяная крупа',
        'weather.moderate.PL': 'умеренная ледяная крупа',
        'weather.heavy.PL': 'сильная ледяная крупа',
        'weather.light.GR': 'слабый град',
        'weather.moderate.GR': 'умеренный град',
        'weather.heavy.GR': 'сильный град',
        'weather.light.GS': 'слабый мелкий град или снежная крупа',
        'weather.moderate.GS': 'умеренный мелкий град или снежная крупа',
        'weather.heavy.GS': 'сильный мелкий град или снежная крупа',
        'weather.moderate.SS': 'умеренная песчаная буря',
        'weather.heavy.SS': 'сильная песчаная буря',
        'weather.moderate.DS': 'умеренная пыльная буря',
        'weather.heavy.DS': 'сильная пыльная буря',
        'weather.heavy.FC': 'торнадо или водяной смерч',
        'weather.light.FZDZ': 'слабая переохлаждённая морось',
        'weather.moderate.FZDZ': 'умеренная переохлаждённая морось',
        'weather.heavy.FZDZ': 'сильная переохлаждённая морось',
        'weather.light.FZRA': 'слабый переохлаждённый дождь',
        'weather.moderate.FZRA': 'умеренный переохлаждённый дождь',
        'weather.heavy.FZRA': 'сильный переохлаждённый дождь',
        'weather.light.SH': 'слабые ливни',
        'weather.moderate.SH': 'умеренные ливни',
        'weather.heavy.SH': 'сильные ливни',
        'weather.light.SHRA': 'слабые ливневые дожди',
        'weather.moderate.SHRA': 'умеренные ливневые дожди',
        'weather.heavy.SHRA': 'сильные ливневые дожди',
        'weather.light.SHSN': 'слабые ливневые снегопады',
        'weather.moderate.SHSN': 'умеренные ливневые снегопады',
        'weather.heavy.SHSN': 'сильные ливневые снегопады',
        'weather.light.SHGR': 'слабые ливни с градом',
        'weather.moderate.SHGR': 'умеренные ливни с градом',
        'weather.heavy.SHGR': 'сильные ливни с градом',
        'weather.light.SHGS': 'слабые ливни с мелким градом или снежной крупой',
        'weather.moderate.SHGS': 'умеренные ливни с мелким градом или снежной крупой',
        'weather.heavy.SHGS': 'сильные ливни с мелким градом или снежной крупой',
        'cloud.FEW': 'незначительная облачность (1-2/8)',
        'cloud.SCT': 'рассеянная облачность (3-4/8)',
        'cloud.BKN': 'разорванная облачность (5-7/8)',
        'cloud.OVC': 'сплошная облачность (8/8)',
        'cloud.unknownAmount': 'облачность неизвестного количества',
        'cloud.CB': 'кучево-дождевые облака (грозовые)',
        'cloud.TCU': 'мощно-кучевые облака',
        'cloud.at': '{clouds}, {height} ft над аэродромом',
        'cloud.atUnknown': '{clouds}, высота неизвестна',
        'cloud.VV': 'небо не видно, вертикальная видимость {height} ft над аэродромом',
        'cloud.noHeight': '{clouds}, высота не сообщается или ниже аэродрома',
        'cloud.heightUnknown': '(высота неизвестна)',
        'rvr.range': 'дальность видимости на ВПП {runway}: {range}',
        'rvr.variable': 'от {from} до {to} {unit}, переменная',
        'rvr.U': 'увеличивается',
        'rvr.D': 'уменьшается',
        'rvr.N': 'без изменений',
        'fixed.CAVOK': 'видимость 10 км и более, нет значительной облачности и особых явлений',
        'fixed.NSW': 'нет особых явлений',
        'fixed.NSC': 'нет значительной облачности',
        'fixed.NCD': 'облака не обнаружены',
        'fixed.SKC': 'ясно',
        'fixed.CLR': 'автоматическая станция не обнаружила облаков (США: до 12000 ft)',
        'trend.TEMPO': 'Прогноз (ближайшие 2 ч), временами: {groups}',
        'trend.BECMG': 'Прогноз (ближайшие 2 ч), переход к: {groups}',
        'trend.NOSIG': 'Прогноз (ближайшие 2 ч): без существенных изменений',
        'trend.FM': 'с {time}',
        'trend.TL': 'до {time}',
        'trend.AT': 'в {time}',
        'trend.wind': 'ветер {wind}',
        'trend.visibility': 'видимость {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'начало {time}',
        'remark.ended': 'конец {time}',
        'remark.timeUnknown': 'в неизвестное время',
        'remark.to': '-',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'смещение, направление: {direction}',
        'remark.movingLittle': 'почти неподвижно',
        'remark.direction.N': 'север',
        'remark.direction.NE': 'северо-восток',
        'remark.direction.E': 'восток',
        'remark.direction.SE': 'юго-восток',
        'remark.direction.S': 'юг',
        'remark.direction.SW': 'юго-запад',
        'remark.direction.W': 'запад',
        'remark.direction.NW': 'северо-запад',
        'remark.place.OHD': 'над аэродромом',
        'remark.place.VC': 'в окрестностях',
        'remark.place.DSNT': 'вдали (более 10 mi)',
        'remark.place.ALQDS': 'во всех направлениях',
        'remark.runway': 'ВПП {runway}',
        'remark.TORNADO': 'торнадо',
        'remark.FUNNELCLOUD': 'воронкообразное облако',
        'remark.WATERSPOUT': 'водяной смерч',
        'remark.DUSTDEVIL': 'пыльный или песчаный вихрь',
        'remark.station1': 'автоматическая станция, не отличает дождь от снега',
        'remark.station2': 'автоматическая станция, отличает дождь от снега',
        'remark.augmented': 'дополнено наблюдателем',
        'remark.peakWind': 'максимальный ветер {wind} в {time}',
        'remark.windShift': 'изменение ветра в {time}',
        'remark.windShiftFront': 'изменение ветра в {time}, прохождение фронта',
        'remark.visibilityTWR': 'видимость с вышки {visibility}',
        'remark.visibilitySFC': 'видимость у земли {visibility}',
        'remark.visibilityVariable': 'видимость меняется от {from} до {to}',
        'remark.visibilityAt': 'видимость, {place}: {visibility}',
        'remark.lightning': 'молнии',
        'remark.lightning.OCNL': 'редкие',
        'remark.lightning.FRQ': 'частые',
        'remark.lightning.CONS': 'непрерывные',
        'remark.lightning.CG': 'облако-земля',
        'remark.lightning.IC': 'внутри облака',
        'remark.lightning.CC': 'облако-облако',
        'remark.lightning.CA': 'облако-воздух',
        'remark.cloud.CB': 'кучево-дождевые облака (грозовые)',
        'remark.cloud.TCU': 'мощно-кучевые облака',
        'remark.cloud.CBMAM': 'кучево-дождевые вымеобразные облака',
        'remark.cloud.ACSL': 'стоячие высококучевые чечевицеобразные облака (горные волны)',
        'remark.cloud.SCSL': 'стоячие слоисто-кучевые чечевицеобразные облака (горные волны)',
        'remark.cloud.CCSL': 'стоячие перисто-кучевые чечевицеобразные облака (горные волны)',
        'remark.cloud.VIRGA': 'вирга (осадки, не достигающие земли)',
        'remark.hail': 'градины до {size}',
        'remark.hailSmaller': 'градины менее {size}',
        'remark.ceilingVariable': 'нижняя граница облаков меняется от {from} до {to} ft над аэродромом',
        'remark.ceilingAt': 'нижняя граница облаков, {place}: {height} ft над аэродромом',
        'remark.obscuration': '{weather} у земли, закрывает {eighths} неба',
        'remark.obscurationAloft': '{weather}, {height} ft над аэродромом, закрывает {eighths} неба',
        'remark.skyVariable': 'облачность меняется: {from} - {to}',
        'remark.skyVariableAt': 'облачность на {height} ft над аэродромом меняется: {from} - {to}',
        'remark.pressureRising': 'давление быстро растёт',
        'remark.pressureFalling': 'давление быстро падает',
        'remark.seaLevelPressure': 'давление на уровне моря {pressure} hPa',
        'remark.seaLevelPressureMissing': 'давление на уровне моря недоступно',
        'remark.mishap': 'авиационное происшествие',
        'remark.noSpeci': 'нет специальных сводок между регулярными',
        'remark.snowIncreasing': 'снег быстро прибывает: {increase} за последний час, {depth} на земле',
        'remark.temperature': 'температура {temperature}, точка росы отсутствует',
        'remark.temperatureDew': 'температура {temperature}, точка росы {dew}',
        'remark.sensor.RVRNO': 'дальность видимости на ВПП недоступна',
        'remark.sensor.PWINO': 'датчик погоды не работает',
        'remark.sensor.PNO': 'осадкомер не работает',
        'remark.sensor.FZRANO': 'датчик переохлаждённого дождя не работает',
        'remark.sensor.TSNO': 'обнаружение молний не работает',
        'remark.sensor.VISNO': 'второй датчик видимости не работает',
        'remark.sensor.CHINO': 'второй датчик высоты облаков не работает',
        'remark.maintenance': 'станция требует обслуживания',
        'remark.pressureChange': 'изменение давления за последние 3 ч: {change} hPa',
        'remark.cloudTypes': 'типы облаков (коды ВМО): нижние {low}, средние {middle}, верхние {high}',
        'remark.amountUnknown': 'количество неизвестно',
        'remark.trace': 'следы, не измеримо',
        'remark.precipitationHour': 'осадки за последний час: {amount}',
        'remark.precipitation': 'осадки за последние {hours} ч: {amount}',
        'remark.ice': 'отложение льда за {hours} ч: {amount}',
        'remark.snowDepth': 'высота снега {depth}',
        'remark.snowWater': 'содержание воды в снеге на земле: {amount}',
        'remark.sunshine': 'солнечное сияние: {minutes} мин',
        'remark.temperatureDay': 'последние 24 ч: максимум {max}, минимум {min}',
        'remark.temperatureMax': 'максимальная температура за последние 6 ч: {temperature}',
        'remark.temperatureMin': 'минимальная температура за последние 6 ч: {temperature}',
        'widget.noMetar': 'METAR не загружен',
        'warning.preset': 'Активен набор погоды «{name}», METAR показывает реальную погоду.',
        'warning.presetTaf': 'Активен набор погоды «{name}», TAF прогнозирует реальную погоду.',
        'warning.oldPlan': 'Плановый вылет: {departure}. ВПП, погода и запасной аэродром могли устареть. Обновите рейс в SimBrief.',
        'widget.inAir': 'В воздухе',
        'search.icao': 'Введите код ICAO, чтобы получить METAR',
        'search.position': 'Получить METAR рядом с текущей позицией самолёта',
        'search.nearby': 'Показать ближайшие аэропорты с расстоянием и направлением',
        'search.showHide': 'Показывает, скрывает или переключает виджет Metar2',
        'search.airport': 'Расстояние: {distance} mi, направление: {bearing}, ВПП {runway}: {length} ft',
        'summary.station': 'Станция: {station}',
        'summary.time': 'Время: {day}-е число, {time}Z ({local} местное)',
        'summary.wind': 'Ветер: {wind}',
        'summary.calm': 'Штиль',
        'summary.variable': 'Переменный, {speed}kt',
        'summary.direction': '{degrees}°, {speed}kt',
        'summary.gusts': 'порывы {speed}kt',
        'summary.visibility': 'Видимость: {visibility}',
        'summary.height': 'Высота',
        'summary.percentage': 'Покрытие',
        'summary.unknown': 'неизвестна',
        'summary.FEW': 'Незначительная',
        'summary.SCT': 'Рассеянная',
        'summary.BKN': 'Разорванная',
        'summary.OVC': 'Сплошная',
        'summary.VV': 'Верт. видимость',
        'summary.unknownAmount': 'Количество неизвестно',
        'summary.temperature': 'Темп.: {temperature}',
        'summary.dew': 'Точка росы: {dew} / Влажность: {humidity}%',
        'summary.elevation': 'Превышение: {elevation} ft',
        'summary.type': 'Тип',
        'summary.frequency': 'Частота',
        'setting.english.label': 'Всегда на английском',
        'setting.english.description': 'Если включено, виджет на английском языке независимо от языка симулятора.',
        'setting.tempInCelsius.label': 'Температура в °C',
        'setting.tempInCelsius.description': 'Единица температуры: °C или °F',
        'setting.qnhInHpa.label': 'QNH в hPa',
        'setting.qnhInHpa.description': 'Единица QNH: hPa или inHg',
        'setting.showDA.label': 'Показывать высоту по плотности',
        'setting.showDA.description': 'Показывает высоту по плотности в виджете',
        'setting.minRwyLengthFt.label': 'Минимальная длина ВПП (ft)',
        'setting.minRwyLengthFt.description': 'Минимальная длина ВПП для списка ближайших аэропортов (в футах). 0 отключает фильтр. Допустимо от 0 до 5000 ft.',
        'setting.maxAirportCount.label': 'Максимум аэропортов',
        'setting.maxAirportCount.description': 'Максимальное число аэропортов в списке ближайших. Допустимо от 2 до 10.',
        'setting.copyMetarToClipboard.label': 'Копировать METAR',
        'setting.copyMetarToClipboard.description': 'Если включено, METAR при получении копируется в буфер обмена.',
        'setting.keepOpen.label': 'Не закрывать Otto',
        'setting.keepOpen.description': 'Если включено, строка поиска остаётся открытой после поиска и показывает информацию METAR.',
        'setting.showWidgetAfterMetarFetch.label': 'Показывать виджет',
        'setting.showWidgetAfterMetarFetch.description': 'Если включено, виджет автоматически показывается после получения METAR.',
    },
    sv: {
        'button.densityAltitudeOn': 'DA på',
        'button.densityAltitudeOff': 'DA av',
        'button.loadPlan': 'Ladda färdplan',
        'button.changePilotId': 'Ändra Pilot ID',
        'button.deletePilotId': 'Ta bort',
        'status.noAirport': 'Ingen flygplats hittades för ICAO-koden {ident}.',
        'status.otherStation': 'Ingen METAR för {ident}, använder {station}.',
        'status.positionStation': 'METAR för aktuell position, använder {station}.',
        'status.noNearby': 'Inga flygplatser i närheten med banor på minst {length} ft.',
        'status.loadingPlan': 'Laddar färdplan ...',
        'status.invalidPilotId': 'Pilot ID består bara av siffror.',
        'status.unknownPilotId': 'SimBrief känner inte till detta Pilot ID.',
        'status.noFlightPlan': 'Ingen färdplan hittades hos SimBrief.',
        'status.noConnection': 'SimBrief kan inte nås.',
        'status.loadingTaf': 'Laddar TAF ...',
        'status.noTaf': 'Ingen giltig TAF tillgänglig.',
        'status.otherTafStation': 'Ingen giltig TAF för {ident}, använder {station}.',
        'status.positionTafStation': 'TAF för aktuell position, använder {station}.',
        'title.near': 'Nära {airport}',
        'heading.current': 'Aktuellt väder',
        'heading.supplementary': 'Ytterligare information',
        'heading.remarks': 'Anmärkningar',
        'heading.frequencies': 'Frekvenser',
        'heading.details': 'Detaljer',
        'details.none': 'Inget väder och inga moln rapporterade',
        'flight.enterPilotId': 'Ange ditt SimBrief Pilot ID en gång. Du hittar det på simbrief.com i kontoinställningarna.',
        'label.observed': 'Observerat',
        'label.wind': 'Vind',
        'label.visibility': 'Sikt',
        'label.clouds': 'Moln',
        'label.temperature': 'T / Daggp.',
        'label.humidity': 'Fuktighet',
        'label.qnh': 'QNH',
        'label.elevation': 'Höjd',
        'label.densityAltitude': 'Täthetshöjd',
        'label.conditions': 'Väder',
        'label.issued': 'Utfärdad',
        'label.valid': 'Giltig till',
        'label.tempMax': 'Max. temp.',
        'label.tempMin': 'Min. temp.',
        'label.windShear': 'Vindskjuvning',
        'label.origin': 'Avgång',
        'label.destination': 'Destination',
        'label.alternate': 'Alternativ',
        'label.flight': 'Flygning',
        'label.aircraft': 'Flygplan',
        'label.distance': 'Distans',
        'label.flightTime': 'Flygtid',
        'label.cruise': 'Marschhöjd',
        'label.blockFuel': 'Blockbränsle',
        'label.created': 'Skapad',
        'label.route': 'Rutt',
        'label.plannedRunway': 'Planerad bana',
        'value.observed': '{time} (dag {day})',
        'value.windShear': '{wind} på {height} ft',
        'taf.today': 'I dag (dag {day}, UTC)',
        'taf.tomorrow': 'I morgon (dag {day}, UTC)',
        'taf.day': 'Dag {day} (UTC)',
        'taf.now': 'Nu',
        'taf.arrival': 'Ankomst {time}',
        'taf.changing': 'gradvis till {time}',
        'taf.temporary': 'tidvis',
        'taf.probability': '{probability} % sannolikhet',
        'wind.calm': 'vindstilla',
        'wind.variable': 'variabel',
        'wind.gusts': 'byar {speed} kt',
        'diagram.noWind': 'Vindstilla',
        'diagram.cloudsAbove': 'Moln över {height} ft',
        'list.and': '{list} och {last}',
        'weather.light': '{weather} (lätt)',
        'weather.heavy': '{weather} (kraftigt)',
        'weather.vicinity': '{weather} i närheten',
        'weather.recent': 'nyligen: {weather}',
        'weather.thunderstormWith': 'åska, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'duggregn',
        'weather.RA': 'regn',
        'weather.SN': 'snöfall',
        'weather.SG': 'kornsnö',
        'weather.IC': 'isnålar',
        'weather.PL': 'iskorn',
        'weather.GR': 'hagel',
        'weather.GS': 'småhagel eller trindsnö',
        'weather.UP': 'okänd nederbörd',
        'weather.BR': 'fuktdis',
        'weather.FG': 'dimma',
        'weather.FU': 'rök',
        'weather.VA': 'vulkanaska',
        'weather.DU': 'utbrett stoft',
        'weather.SA': 'sand',
        'weather.HZ': 'torrdis',
        'weather.PY': 'vattenstänk',
        'weather.PO': 'stoft- eller sandvirvlar',
        'weather.SQ': 'kastbyar',
        'weather.FC': 'trattmoln eller tornado',
        'weather.SS': 'sandstorm',
        'weather.DS': 'stoftstorm',
        'weather.SH': 'skurar',
        'weather.TS': 'åska',
        'weather.MIFG': 'låg dimma',
        'weather.PRFG': 'delvis dimma',
        'weather.BCFG': 'dimbankar',
        'weather.FZFG': 'underkyld dimma',
        'weather.FZDZ': 'underkylt duggregn',
        'weather.FZRA': 'underkylt regn',
        'weather.FZUP': 'okänd underkyld nederbörd',
        'weather.DRSN': 'lågt snödrev',
        'weather.DRSA': 'lågt sanddrev',
        'weather.DRDU': 'lågt stoftdrev',
        'weather.BLSN': 'högt snödrev',
        'weather.BLSA': 'högt sanddrev',
        'weather.BLDU': 'högt stoftdrev',
        'weather.BLPY': 'uppblåst vattenstänk',
        'weather.light.DZ': 'lätt duggregn',
        'weather.moderate.DZ': 'måttligt duggregn',
        'weather.heavy.DZ': 'kraftigt duggregn',
        'weather.light.RA': 'lätt regn',
        'weather.moderate.RA': 'måttligt regn',
        'weather.heavy.RA': 'kraftigt regn',
        'weather.light.SN': 'lätt snöfall',
        'weather.moderate.SN': 'måttligt snöfall',
        'weather.heavy.SN': 'kraftigt snöfall',
        'weather.light.SG': 'lätt kornsnö',
        'weather.moderate.SG': 'måttlig kornsnö',
        'weather.heavy.SG': 'kraftig kornsnö',
        'weather.light.PL': 'lätta iskorn',
        'weather.moderate.PL': 'måttliga iskorn',
        'weather.heavy.PL': 'kraftiga iskorn',
        'weather.light.GR': 'lätt hagel',
        'weather.moderate.GR': 'måttligt hagel',
        'weather.heavy.GR': 'kraftigt hagel',
        'weather.light.GS': 'lätt småhagel eller trindsnö',
        'weather.moderate.GS': 'måttligt småhagel eller trindsnö',
        'weather.heavy.GS': 'kraftigt småhagel eller trindsnö',
        'weather.moderate.SS': 'måttlig sandstorm',
        'weather.heavy.SS': 'kraftig sandstorm',
        'weather.moderate.DS': 'måttlig stoftstorm',
        'weather.heavy.DS': 'kraftig stoftstorm',
        'weather.heavy.FC': 'tornado eller skydrag över vatten',
        'weather.light.FZDZ': 'lätt underkylt duggregn',
        'weather.moderate.FZDZ': 'måttligt underkylt duggregn',
        'weather.heavy.FZDZ': 'kraftigt underkylt duggregn',
        'weather.light.FZRA': 'lätt underkylt regn',
        'weather.moderate.FZRA': 'måttligt underkylt regn',
        'weather.heavy.FZRA': 'kraftigt underkylt regn',
        'weather.light.SH': 'lätta skurar',
        'weather.moderate.SH': 'måttliga skurar',
        'weather.heavy.SH': 'kraftiga skurar',
        'weather.light.SHRA': 'lätta regnskurar',
        'weather.moderate.SHRA': 'måttliga regnskurar',
        'weather.heavy.SHRA': 'kraftiga regnskurar',
        'weather.light.SHSN': 'lätta snöbyar',
        'weather.moderate.SHSN': 'måttliga snöbyar',
        'weather.heavy.SHSN': 'kraftiga snöbyar',
        'weather.light.SHGR': 'lätta hagelskurar',
        'weather.moderate.SHGR': 'måttliga hagelskurar',
        'weather.heavy.SHGR': 'kraftiga hagelskurar',
        'weather.light.SHGS': 'lätta skurar av småhagel eller trindsnö',
        'weather.moderate.SHGS': 'måttliga skurar av småhagel eller trindsnö',
        'weather.heavy.SHGS': 'kraftiga skurar av småhagel eller trindsnö',
        'cloud.FEW': 'några få moln (1-2/8)',
        'cloud.SCT': 'spridda moln (3-4/8)',
        'cloud.BKN': 'brutet molntäcke (5-7/8)',
        'cloud.OVC': 'heltäckande moln (8/8)',
        'cloud.unknownAmount': 'okänd molnmängd',
        'cloud.CB': 'cumulonimbus (åskmoln)',
        'cloud.TCU': 'upptornad cumulus',
        'cloud.at': '{clouds} på {height} ft över flygplatsen',
        'cloud.atUnknown': '{clouds} på okänd höjd',
        'cloud.VV': 'himlen ej synlig, vertikalsikt {height} ft över flygplatsen',
        'cloud.noHeight': '{clouds}, höjd ej rapporterad eller under flygplatsen',
        'cloud.heightUnknown': '(okänd höjd)',
        'rvr.range': 'bansynvidd bana {runway}: {range}',
        'rvr.variable': '{from} till {to} {unit}, varierande',
        'rvr.U': 'ökande',
        'rvr.D': 'minskande',
        'rvr.N': 'oförändrad',
        'fixed.CAVOK': 'sikt 10 km eller mer, inga signifikanta moln och inget signifikant väder',
        'fixed.NSW': 'inget signifikant väder',
        'fixed.NSC': 'inga signifikanta moln',
        'fixed.NCD': 'inga moln upptäckta',
        'fixed.SKC': 'klar himmel',
        'fixed.CLR': 'inga moln upptäckta av den automatiska stationen (USA: upp till 12000 ft)',
        'trend.TEMPO': 'Prognos (kommande 2 h), tillfälligt: {groups}',
        'trend.BECMG': 'Prognos (kommande 2 h), övergående till: {groups}',
        'trend.NOSIG': 'Prognos (kommande 2 h): inga signifikanta förändringar',
        'trend.FM': 'från {time}',
        'trend.TL': 'till {time}',
        'trend.AT': 'kl. {time}',
        'trend.wind': 'vind {wind}',
        'trend.visibility': 'sikt {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'började {time}',
        'remark.ended': 'slutade {time}',
        'remark.timeUnknown': 'vid okänd tid',
        'remark.to': 'till',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'rör sig mot {direction}',
        'remark.movingLittle': 'nästan stillastående',
        'remark.direction.N': 'norr',
        'remark.direction.NE': 'nordost',
        'remark.direction.E': 'öster',
        'remark.direction.SE': 'sydost',
        'remark.direction.S': 'söder',
        'remark.direction.SW': 'sydväst',
        'remark.direction.W': 'väster',
        'remark.direction.NW': 'nordväst',
        'remark.place.OHD': 'över flygplatsen',
        'remark.place.VC': 'i närheten',
        'remark.place.DSNT': 'avlägset (mer än 10 mi)',
        'remark.place.ALQDS': 'i alla riktningar',
        'remark.runway': 'bana {runway}',
        'remark.TORNADO': 'tornado',
        'remark.FUNNELCLOUD': 'trattmoln',
        'remark.WATERSPOUT': 'skydrag över vatten',
        'remark.DUSTDEVIL': 'stoft- eller sandvirvel',
        'remark.station1': 'automatisk station, kan inte skilja regn från snö',
        'remark.station2': 'automatisk station, kan skilja regn från snö',
        'remark.augmented': 'kompletterad av en observatör',
        'remark.peakWind': 'högsta vind {wind} kl. {time}',
        'remark.windShift': 'vindkantring kl. {time}',
        'remark.windShiftFront': 'vindkantring kl. {time}, frontpassage',
        'remark.visibilityTWR': 'sikt från tornet {visibility}',
        'remark.visibilitySFC': 'sikt vid marken {visibility}',
        'remark.visibilityVariable': 'sikt varierar mellan {from} och {to}',
        'remark.visibilityAt': 'sikt {place}: {visibility}',
        'remark.lightning': 'blixtar',
        'remark.lightning.OCNL': 'enstaka',
        'remark.lightning.FRQ': 'täta',
        'remark.lightning.CONS': 'ihållande',
        'remark.lightning.CG': 'moln till mark',
        'remark.lightning.IC': 'inom molnet',
        'remark.lightning.CC': 'moln till moln',
        'remark.lightning.CA': 'moln till luft',
        'remark.cloud.CB': 'cumulonimbus (åskmoln)',
        'remark.cloud.TCU': 'upptornad cumulus',
        'remark.cloud.CBMAM': 'cumulonimbus mammatus',
        'remark.cloud.ACSL': 'stående linsformade altocumulus (lävågor)',
        'remark.cloud.SCSL': 'stående linsformade stratocumulus (lävågor)',
        'remark.cloud.CCSL': 'stående linsformade cirrocumulus (lävågor)',
        'remark.cloud.VIRGA': 'virga (nederbörd som inte når marken)',
        'remark.hail': 'hagelkorn upp till {size}',
        'remark.hailSmaller': 'hagelkorn mindre än {size}',
        'remark.ceilingVariable': 'molntäckets höjd varierar mellan {from} och {to} ft över flygplatsen',
        'remark.ceilingAt': 'molntäckets höjd {place}: {height} ft över flygplatsen',
        'remark.obscuration': '{weather} vid marken, döljer {eighths} av himlen',
        'remark.obscurationAloft': '{weather} på {height} ft över flygplatsen, döljer {eighths} av himlen',
        'remark.skyVariable': 'molnmängd varierar: {from} till {to}',
        'remark.skyVariableAt': 'molnmängd på {height} ft över flygplatsen varierar: {from} till {to}',
        'remark.pressureRising': 'lufttrycket stiger snabbt',
        'remark.pressureFalling': 'lufttrycket faller snabbt',
        'remark.seaLevelPressure': 'lufttryck vid havsytan {pressure} hPa',
        'remark.seaLevelPressureMissing': 'lufttryck vid havsytan ej tillgängligt',
        'remark.mishap': 'flygolycka',
        'remark.noSpeci': 'inga specialrapporter mellan de ordinarie',
        'remark.snowIncreasing': 'snön ökar snabbt: {increase} den senaste timmen, {depth} på marken',
        'remark.temperature': 'temperatur {temperature}, daggpunkt saknas',
        'remark.temperatureDew': 'temperatur {temperature}, daggpunkt {dew}',
        'remark.sensor.RVRNO': 'bansynvidd ej tillgänglig',
        'remark.sensor.PWINO': 'vädersensor ur funktion',
        'remark.sensor.PNO': 'regnmätare ur funktion',
        'remark.sensor.FZRANO': 'sensor för underkylt regn ur funktion',
        'remark.sensor.TSNO': 'blixtdetektering ur funktion',
        'remark.sensor.VISNO': 'andra siktsensorn ur funktion',
        'remark.sensor.CHINO': 'andra molnhöjdssensorn ur funktion',
        'remark.maintenance': 'stationen behöver underhåll',
        'remark.pressureChange': 'tryckändring de senaste 3 h: {change} hPa',
        'remark.cloudTypes': 'molntyper (WMO-koder): låga {low}, medelhöga {middle}, höga {high}',
        'remark.amountUnknown': 'okänd mängd',
        'remark.trace': 'spår, ej mätbart',
        'remark.precipitationHour': 'nederbörd den senaste timmen: {amount}',
        'remark.precipitation': 'nederbörd de senaste {hours} h: {amount}',
        'remark.ice': 'isbildning på {hours} h: {amount}',
        'remark.snowDepth': 'snödjup {depth}',
        'remark.snowWater': 'vatteninnehåll i snön på marken: {amount}',
        'remark.sunshine': 'solsken: {minutes} min',
        'remark.temperatureDay': 'senaste 24 h: högsta {max}, lägsta {min}',
        'remark.temperatureMax': 'högsta temperatur de senaste 6 h: {temperature}',
        'remark.temperatureMin': 'lägsta temperatur de senaste 6 h: {temperature}',
        'widget.noMetar': 'Ingen METAR laddad',
        'warning.preset': 'Förinställningen "{name}" är aktiv, METAR visar verkligt väder.',
        'warning.presetTaf': 'Förinställningen "{name}" är aktiv, TAF förutser verkligt väder.',
        'warning.oldPlan': 'Planerad avgång var {departure}. Banor, väder och alternativ kan vara inaktuella. Uppdatera flygningen i SimBrief.',
        'widget.inAir': 'I luften',
        'search.icao': 'Ange en ICAO-kod för att hämta METAR',
        'search.position': 'Hämta METAR nära flygplanets aktuella position',
        'search.nearby': 'Lista flygplatser i närheten med avstånd och riktning',
        'search.showHide': 'Visar, döljer eller växlar Metar2-widgeten',
        'search.airport': 'Avstånd: {distance} mi, riktning: {bearing}, bana {runway}: {length} ft',
        'summary.station': 'Station: {station}',
        'summary.time': 'Tid: dag {day}, {time}Z ({local} lokal)',
        'summary.wind': 'Vind: {wind}',
        'summary.calm': 'Vindstilla',
        'summary.variable': 'Variabel, {speed}kt',
        'summary.direction': '{degrees}°, {speed}kt',
        'summary.gusts': 'byar {speed}kt',
        'summary.visibility': 'Sikt: {visibility}',
        'summary.height': 'Höjd',
        'summary.percentage': 'Täckning',
        'summary.unknown': 'okänd',
        'summary.FEW': 'Några få',
        'summary.SCT': 'Spridda',
        'summary.BKN': 'Brutet',
        'summary.OVC': 'Heltäckande',
        'summary.VV': 'Vertikalsikt',
        'summary.unknownAmount': 'Okänd mängd',
        'summary.temperature': 'Temp: {temperature}',
        'summary.dew': 'Daggpunkt: {dew} / Fuktighet: {humidity}%',
        'summary.elevation': 'Höjd: {elevation} ft',
        'summary.type': 'Typ',
        'summary.frequency': 'Frekvens',
        'setting.english.label': 'Alltid på engelska',
        'setting.english.description': 'Om aktiverat är widgeten på engelska, oavsett simulatorns språk.',
        'setting.tempInCelsius.label': 'Temperatur i °C',
        'setting.tempInCelsius.description': 'Temperaturenhet: °C eller °F',
        'setting.qnhInHpa.label': 'QNH i hPa',
        'setting.qnhInHpa.description': 'QNH-enhet: hPa eller inHg',
        'setting.showDA.label': 'Visa täthetshöjd',
        'setting.showDA.description': 'Visar täthetshöjden i widgeten',
        'setting.minRwyLengthFt.label': 'Minsta banlängd (ft)',
        'setting.minRwyLengthFt.description': 'Minsta banlängd för listan över flygplatser i närheten (i fot). 0 stänger av filtret. Tillåtet är 0 till 5000 ft.',
        'setting.maxAirportCount.label': 'Högsta antal flygplatser',
        'setting.maxAirportCount.description': 'Högsta antal flygplatser i listan över närheten. Tillåtet är 2 till 10.',
        'setting.copyMetarToClipboard.label': 'Kopiera METAR',
        'setting.copyMetarToClipboard.description': 'Om aktiverat kopieras METAR till urklipp när den hämtas.',
        'setting.keepOpen.label': 'Håll Otto öppen',
        'setting.keepOpen.description': 'Om aktiverat förblir sökfältet öppet efter sökningen och visar METAR-informationen.',
        'setting.showWidgetAfterMetarFetch.label': 'Visa widget',
        'setting.showWidgetAfterMetarFetch.description': 'Om aktiverat visas widgeten automatiskt efter att en METAR har hämtats.',
    },
    tr: {
        'button.densityAltitudeOn': 'DA açık',
        'button.densityAltitudeOff': 'DA kapalı',
        'button.loadPlan': 'Uçuş planını yükle',
        'button.changePilotId': 'Pilot ID değiştir',
        'button.deletePilotId': 'Sil',
        'status.noAirport': '{ident} ICAO koduna sahip havalimanı bulunamadı.',
        'status.otherStation': '{ident} için METAR yok, {station} kullanılıyor.',
        'status.positionStation': 'Mevcut konum için METAR, {station} kullanılıyor.',
        'status.noNearby': 'Yakında en az {length} ft pisti olan havalimanı yok.',
        'status.loadingPlan': 'Uçuş planı yükleniyor ...',
        'status.invalidPilotId': 'Pilot ID yalnızca rakamlardan oluşur.',
        'status.unknownPilotId': 'SimBrief bu Pilot ID’yi tanımıyor.',
        'status.noFlightPlan': 'SimBrief’te uçuş planı bulunamadı.',
        'status.noConnection': 'SimBrief’e ulaşılamıyor.',
        'status.loadingTaf': 'TAF yükleniyor ...',
        'status.noTaf': 'Geçerli TAF yok.',
        'status.otherTafStation': '{ident} için geçerli TAF yok, {station} kullanılıyor.',
        'status.positionTafStation': 'Mevcut konum için TAF, {station} kullanılıyor.',
        'title.near': 'Yakın: {airport}',
        'heading.current': 'Güncel hava',
        'heading.supplementary': 'Ek bilgiler',
        'heading.remarks': 'Açıklamalar',
        'heading.frequencies': 'Frekanslar',
        'heading.details': 'Ayrıntılar',
        'details.none': 'Hava olayı veya bulut bildirilmedi',
        'flight.enterPilotId': 'SimBrief Pilot ID’nizi bir kez girin. simbrief.com’da hesap ayarlarında bulabilirsiniz.',
        'label.observed': 'Gözlem',
        'label.wind': 'Rüzgâr',
        'label.visibility': 'Görüş',
        'label.clouds': 'Bulutlar',
        'label.temperature': 'T / Çiy nok.',
        'label.humidity': 'Nem',
        'label.qnh': 'QNH',
        'label.elevation': 'Rakım',
        'label.densityAltitude': 'Yoğ. irtifa',
        'label.conditions': 'Hava',
        'label.issued': 'Yayın',
        'label.valid': 'Geçerlilik',
        'label.tempMax': 'Maks. sıc.',
        'label.tempMin': 'Min. sıc.',
        'label.windShear': 'Rüzgâr kesmesi',
        'label.origin': 'Kalkış',
        'label.destination': 'Varış',
        'label.alternate': 'Yedek',
        'label.flight': 'Uçuş',
        'label.aircraft': 'Uçak',
        'label.distance': 'Mesafe',
        'label.flightTime': 'Uçuş süresi',
        'label.cruise': 'Seyir irtifası',
        'label.blockFuel': 'Blok yakıt',
        'label.created': 'Oluşturuldu',
        'label.route': 'Rota',
        'label.plannedRunway': 'Planlı pist',
        'value.observed': '{time} (gün {day})',
        'value.windShear': '{height} ft yükseklikte {wind}',
        'taf.today': 'Bugün (gün {day}, UTC)',
        'taf.tomorrow': 'Yarın (gün {day}, UTC)',
        'taf.day': 'Gün {day} (UTC)',
        'taf.now': 'Şimdi',
        'taf.arrival': 'Varış {time}',
        'taf.changing': '{time} saatine kadar kademeli',
        'taf.temporary': 'geçici',
        'taf.probability': '%{probability} olasılık',
        'wind.calm': 'sakin',
        'wind.variable': 'değişken',
        'wind.gusts': 'hamle {speed} kt',
        'diagram.noWind': 'Rüzgâr yok',
        'diagram.cloudsAbove': 'Bulutlar > {height} ft',
        'list.and': '{list} ve {last}',
        'weather.light': '{weather} (hafif)',
        'weather.heavy': '{weather} (kuvvetli)',
        'weather.vicinity': '{weather}, meydan yakınında',
        'weather.recent': 'yakın zamanda: {weather}',
        'weather.thunderstormWith': 'gök gürültülü fırtına, {weather}',
        'weather.showersOf': '{showers} ({weather})',
        'weather.DZ': 'çisenti',
        'weather.RA': 'yağmur',
        'weather.SN': 'kar',
        'weather.SG': 'kar taneleri',
        'weather.IC': 'buz kristalleri',
        'weather.PL': 'buz taneleri',
        'weather.GR': 'dolu',
        'weather.GS': 'küçük dolu veya kar topakları',
        'weather.UP': 'bilinmeyen yağış',
        'weather.BR': 'pus',
        'weather.FG': 'sis',
        'weather.FU': 'duman',
        'weather.VA': 'volkanik kül',
        'weather.DU': 'yaygın toz',
        'weather.SA': 'kum',
        'weather.HZ': 'kuru pus',
        'weather.PY': 'su serpintisi',
        'weather.PO': 'toz veya kum girdapları',
        'weather.SQ': 'ani kuvvetli rüzgâr',
        'weather.FC': 'huni bulutu veya hortum',
        'weather.SS': 'kum fırtınası',
        'weather.DS': 'toz fırtınası',
        'weather.SH': 'sağanak',
        'weather.TS': 'gök gürültülü fırtına',
        'weather.MIFG': 'sığ sis',
        'weather.PRFG': 'kısmi sis',
        'weather.BCFG': 'sis kümeleri',
        'weather.FZFG': 'donan sis',
        'weather.FZDZ': 'donan çisenti',
        'weather.FZRA': 'donan yağmur',
        'weather.FZUP': 'bilinmeyen donan yağış',
        'weather.DRSN': 'alçaktan sürüklenen kar',
        'weather.DRSA': 'alçaktan sürüklenen kum',
        'weather.DRDU': 'alçaktan sürüklenen toz',
        'weather.BLSN': 'savrulan kar',
        'weather.BLSA': 'savrulan kum',
        'weather.BLDU': 'savrulan toz',
        'weather.BLPY': 'savrulan su serpintisi',
        'weather.light.DZ': 'hafif çisenti',
        'weather.moderate.DZ': 'orta şiddette çisenti',
        'weather.heavy.DZ': 'kuvvetli çisenti',
        'weather.light.RA': 'hafif yağmur',
        'weather.moderate.RA': 'orta şiddette yağmur',
        'weather.heavy.RA': 'kuvvetli yağmur',
        'weather.light.SN': 'hafif kar',
        'weather.moderate.SN': 'orta şiddette kar',
        'weather.heavy.SN': 'kuvvetli kar',
        'weather.light.SG': 'hafif kar taneleri',
        'weather.moderate.SG': 'orta şiddette kar taneleri',
        'weather.heavy.SG': 'kuvvetli kar taneleri',
        'weather.light.PL': 'hafif buz taneleri',
        'weather.moderate.PL': 'orta şiddette buz taneleri',
        'weather.heavy.PL': 'kuvvetli buz taneleri',
        'weather.light.GR': 'hafif dolu',
        'weather.moderate.GR': 'orta şiddette dolu',
        'weather.heavy.GR': 'kuvvetli dolu',
        'weather.light.GS': 'hafif küçük dolu veya kar topakları',
        'weather.moderate.GS': 'orta şiddette küçük dolu veya kar topakları',
        'weather.heavy.GS': 'kuvvetli küçük dolu veya kar topakları',
        'weather.moderate.SS': 'orta şiddette kum fırtınası',
        'weather.heavy.SS': 'kuvvetli kum fırtınası',
        'weather.moderate.DS': 'orta şiddette toz fırtınası',
        'weather.heavy.DS': 'kuvvetli toz fırtınası',
        'weather.heavy.FC': 'hortum veya su hortumu',
        'weather.light.FZDZ': 'hafif donan çisenti',
        'weather.moderate.FZDZ': 'orta şiddette donan çisenti',
        'weather.heavy.FZDZ': 'kuvvetli donan çisenti',
        'weather.light.FZRA': 'hafif donan yağmur',
        'weather.moderate.FZRA': 'orta şiddette donan yağmur',
        'weather.heavy.FZRA': 'kuvvetli donan yağmur',
        'weather.light.SH': 'hafif sağanak',
        'weather.moderate.SH': 'orta şiddette sağanak',
        'weather.heavy.SH': 'kuvvetli sağanak',
        'weather.light.SHRA': 'hafif sağanak yağmur',
        'weather.moderate.SHRA': 'orta şiddette sağanak yağmur',
        'weather.heavy.SHRA': 'kuvvetli sağanak yağmur',
        'weather.light.SHSN': 'hafif sağanak kar',
        'weather.moderate.SHSN': 'orta şiddette sağanak kar',
        'weather.heavy.SHSN': 'kuvvetli sağanak kar',
        'weather.light.SHGR': 'hafif sağanak dolu',
        'weather.moderate.SHGR': 'orta şiddette sağanak dolu',
        'weather.heavy.SHGR': 'kuvvetli sağanak dolu',
        'weather.light.SHGS': 'hafif sağanak küçük dolu veya kar topakları',
        'weather.moderate.SHGS': 'orta şiddette sağanak küçük dolu veya kar topakları',
        'weather.heavy.SHGS': 'kuvvetli sağanak küçük dolu veya kar topakları',
        'cloud.FEW': 'az bulutlu (1-2/8)',
        'cloud.SCT': 'dağınık bulutlar (3-4/8)',
        'cloud.BKN': 'parçalı çok bulutlu (5-7/8)',
        'cloud.OVC': 'tamamen kapalı (8/8)',
        'cloud.unknownAmount': 'bilinmeyen miktarda bulut',
        'cloud.CB': 'kümülonimbus (fırtına bulutu)',
        'cloud.TCU': 'kule şeklinde kümülüs',
        'cloud.at': '{clouds}, meydan üzerinde {height} ft',
        'cloud.atUnknown': '{clouds}, yükseklik bilinmiyor',
        'cloud.VV': 'gökyüzü görünmüyor, dikey görüş meydan üzerinde {height} ft',
        'cloud.noHeight': '{clouds}, yükseklik bildirilmedi veya meydanın altında',
        'cloud.heightUnknown': '(yükseklik bilinmiyor)',
        'rvr.range': 'pist görüş mesafesi, pist {runway}: {range}',
        'rvr.variable': '{from} ile {to} {unit} arası, değişken',
        'rvr.U': 'artıyor',
        'rvr.D': 'azalıyor',
        'rvr.N': 'değişmiyor',
        'fixed.CAVOK': 'görüş 10 km veya daha fazla, önemli bulut veya hava olayı yok',
        'fixed.NSW': 'önemli hava olayı yok',
        'fixed.NSC': 'önemli bulut yok',
        'fixed.NCD': 'bulut algılanmadı',
        'fixed.SKC': 'açık gökyüzü',
        'fixed.CLR': 'otomatik istasyon bulut algılamadı (ABD: 12000 ft\'e kadar)',
        'trend.TEMPO': 'Tahmin (önümüzdeki 2 sa), geçici olarak: {groups}',
        'trend.BECMG': 'Tahmin (önümüzdeki 2 sa), dönüşerek: {groups}',
        'trend.NOSIG': 'Tahmin (önümüzdeki 2 sa): önemli değişiklik yok',
        'trend.FM': 'başlangıç {time}',
        'trend.TL': 'bitiş {time}',
        'trend.AT': 'saat {time}',
        'trend.wind': 'rüzgâr {wind}',
        'trend.visibility': 'görüş {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': 'başlangıç {time}',
        'remark.ended': 'bitiş {time}',
        'remark.timeUnknown': 'bilinmeyen saatte',
        'remark.to': '-',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': 'hareket yönü: {direction}',
        'remark.movingLittle': 'neredeyse sabit',
        'remark.direction.N': 'kuzey',
        'remark.direction.NE': 'kuzeydoğu',
        'remark.direction.E': 'doğu',
        'remark.direction.SE': 'güneydoğu',
        'remark.direction.S': 'güney',
        'remark.direction.SW': 'güneybatı',
        'remark.direction.W': 'batı',
        'remark.direction.NW': 'kuzeybatı',
        'remark.place.OHD': 'meydan üzerinde',
        'remark.place.VC': 'meydan yakınında',
        'remark.place.DSNT': 'uzakta (10 mi\'den fazla)',
        'remark.place.ALQDS': 'her yönde',
        'remark.runway': 'pist {runway}',
        'remark.TORNADO': 'hortum',
        'remark.FUNNELCLOUD': 'huni bulutu',
        'remark.WATERSPOUT': 'su hortumu',
        'remark.DUSTDEVIL': 'toz veya kum girdabı',
        'remark.station1': 'otomatik istasyon, yağmuru kardan ayırt edemez',
        'remark.station2': 'otomatik istasyon, yağmuru kardan ayırt eder',
        'remark.augmented': 'gözlemci tarafından tamamlandı',
        'remark.peakWind': 'en kuvvetli rüzgâr {wind}, saat {time}',
        'remark.windShift': 'rüzgâr yön değişimi, saat {time}',
        'remark.windShiftFront': 'rüzgâr yön değişimi, saat {time}, cephe geçişi',
        'remark.visibilityTWR': 'kuleden görüş {visibility}',
        'remark.visibilitySFC': 'yerde görüş {visibility}',
        'remark.visibilityVariable': 'görüş {from} ile {to} arasında değişiyor',
        'remark.visibilityAt': 'görüş, {place}: {visibility}',
        'remark.lightning': 'şimşek',
        'remark.lightning.OCNL': 'ara sıra',
        'remark.lightning.FRQ': 'sık',
        'remark.lightning.CONS': 'sürekli',
        'remark.lightning.CG': 'buluttan yere',
        'remark.lightning.IC': 'bulut içinde',
        'remark.lightning.CC': 'buluttan buluta',
        'remark.lightning.CA': 'buluttan havaya',
        'remark.cloud.CB': 'kümülonimbus (fırtına bulutu)',
        'remark.cloud.TCU': 'kule şeklinde kümülüs',
        'remark.cloud.CBMAM': 'kümülonimbus mammatus',
        'remark.cloud.ACSL': 'durağan mercek biçimli altokümülüs (dağ dalgaları)',
        'remark.cloud.SCSL': 'durağan mercek biçimli stratokümülüs (dağ dalgaları)',
        'remark.cloud.CCSL': 'durağan mercek biçimli sirrokümülüs (dağ dalgaları)',
        'remark.cloud.VIRGA': 'virga (yere ulaşmayan yağış)',
        'remark.hail': 'dolu tanesi en fazla {size}',
        'remark.hailSmaller': 'dolu tanesi {size} altında',
        'remark.ceilingVariable': 'bulut tavanı meydan üzerinde {from} ile {to} ft arasında değişiyor',
        'remark.ceilingAt': 'bulut tavanı, {place}: meydan üzerinde {height} ft',
        'remark.obscuration': '{weather}, yer seviyesinde, gökyüzünün {eighths} kadarını örtüyor',
        'remark.obscurationAloft': '{weather}, meydan üzerinde {height} ft, gökyüzünün {eighths} kadarını örtüyor',
        'remark.skyVariable': 'bulutluluk değişken: {from} - {to}',
        'remark.skyVariableAt': 'meydan üzerinde {height} ft bulutluluk değişken: {from} - {to}',
        'remark.pressureRising': 'basınç hızla yükseliyor',
        'remark.pressureFalling': 'basınç hızla düşüyor',
        'remark.seaLevelPressure': 'deniz seviyesi basıncı {pressure} hPa',
        'remark.seaLevelPressureMissing': 'deniz seviyesi basıncı mevcut değil',
        'remark.mishap': 'uçak kazası',
        'remark.noSpeci': 'düzenli raporlar arasında özel rapor yok',
        'remark.snowIncreasing': 'kar hızla artıyor: son bir saatte {increase}, yerde {depth}',
        'remark.temperature': 'sıcaklık {temperature}, çiy noktası eksik',
        'remark.temperatureDew': 'sıcaklık {temperature}, çiy noktası {dew}',
        'remark.sensor.RVRNO': 'pist görüş mesafesi mevcut değil',
        'remark.sensor.PWINO': 'hava olayı sensörü çalışmıyor',
        'remark.sensor.PNO': 'yağış ölçer çalışmıyor',
        'remark.sensor.FZRANO': 'donan yağmur sensörü çalışmıyor',
        'remark.sensor.TSNO': 'yıldırım algılama çalışmıyor',
        'remark.sensor.VISNO': 'ek görüş sensörü çalışmıyor',
        'remark.sensor.CHINO': 'ek bulut tavanı sensörü çalışmıyor',
        'remark.maintenance': 'bu istasyonun bakıma ihtiyacı var',
        'remark.pressureChange': 'son 3 saatteki basınç değişimi: {change} hPa',
        'remark.cloudTypes': 'bulut türleri (WMO kodları): alçak {low}, orta {middle}, yüksek {high}',
        'remark.amountUnknown': 'miktar bilinmiyor',
        'remark.trace': 'eser miktarda, ölçülemez',
        'remark.precipitationHour': 'son bir saatteki yağış: {amount}',
        'remark.precipitation': 'son {hours} saatteki yağış: {amount}',
        'remark.ice': '{hours} saatte buz birikimi: {amount}',
        'remark.snowDepth': 'kar derinliği {depth}',
        'remark.snowWater': 'yerdeki karın su eşdeğeri: {amount}',
        'remark.sunshine': 'güneşlenme: {minutes} dk',
        'remark.temperatureDay': 'son 24 saat: en yüksek {max}, en düşük {min}',
        'remark.temperatureMax': 'son 6 saatin en yüksek sıcaklığı: {temperature}',
        'remark.temperatureMin': 'son 6 saatin en düşük sıcaklığı: {temperature}',
        'widget.noMetar': 'METAR yüklenmedi',
        'warning.preset': '"{name}" hava durumu ayarı etkin, METAR gerçek havayı gösteriyor.',
        'warning.presetTaf': '"{name}" hava durumu ayarı etkin, TAF gerçek havayı tahmin ediyor.',
        'warning.oldPlan': 'Planlanan kalkış: {departure}. Pistler, hava durumu ve yedek meydan güncel olmayabilir. Lütfen uçuşu SimBrief’te güncelleyin.',
        'widget.inAir': 'Havada',
        'search.icao': 'METAR almak için ICAO kodu girin',
        'search.position': 'Uçağın mevcut konumuna yakın METAR\'ı al',
        'search.nearby': 'Yakındaki havalimanlarını mesafe ve yönle listele',
        'search.showHide': 'Metar2 widget\'ını gösterir, gizler veya değiştirir',
        'search.airport': 'Mesafe: {distance} mi, yön: {bearing}, pist {runway}: {length} ft',
        'summary.station': 'İstasyon: {station}',
        'summary.time': 'Saat: gün {day}, {time}Z (yerel {local})',
        'summary.wind': 'Rüzgâr: {wind}',
        'summary.calm': 'Sakin',
        'summary.variable': 'Değişken, {speed}kt',
        'summary.direction': '{degrees}°, {speed}kt',
        'summary.gusts': 'hamle {speed}kt',
        'summary.visibility': 'Görüş: {visibility}',
        'summary.height': 'Yükseklik',
        'summary.percentage': 'Kapalılık',
        'summary.unknown': 'bilinmiyor',
        'summary.FEW': 'Az',
        'summary.SCT': 'Dağınık',
        'summary.BKN': 'Parçalı çok',
        'summary.OVC': 'Kapalı',
        'summary.VV': 'Dikey görüş',
        'summary.unknownAmount': 'Bilinmeyen miktar',
        'summary.temperature': 'Sıcaklık: {temperature}',
        'summary.dew': 'Çiy noktası: {dew} / Nem: %{humidity}',
        'summary.elevation': 'Rakım: {elevation} ft',
        'summary.type': 'Tür',
        'summary.frequency': 'Frekans',
        'setting.english.label': 'Her zaman İngilizce',
        'setting.english.description': 'Etkinse, simülatörün dili ne olursa olsun widget İngilizce olur.',
        'setting.tempInCelsius.label': 'Sıcaklık °C',
        'setting.tempInCelsius.description': 'Sıcaklık birimi: °C veya °F',
        'setting.qnhInHpa.label': 'QNH hPa',
        'setting.qnhInHpa.description': 'QNH birimi: hPa veya inHg',
        'setting.showDA.label': 'Yoğunluk irtifasını göster',
        'setting.showDA.description': 'Widget\'ta yoğunluk irtifasını gösterir',
        'setting.minRwyLengthFt.label': 'En kısa pist uzunluğu (ft)',
        'setting.minRwyLengthFt.description': 'Yakındaki havalimanları listesi için en kısa pist uzunluğu (fit). 0 filtreyi kapatır. 0 ile 5000 ft arası geçerlidir.',
        'setting.maxAirportCount.label': 'En fazla havalimanı sayısı',
        'setting.maxAirportCount.description': 'Yakındakiler listesindeki en fazla havalimanı sayısı. 2 ile 10 arası geçerlidir.',
        'setting.copyMetarToClipboard.label': 'METAR\'ı kopyala',
        'setting.copyMetarToClipboard.description': 'Etkinse, METAR alındığında panoya kopyalanır.',
        'setting.keepOpen.label': 'Otto\'yu açık tut',
        'setting.keepOpen.description': 'Etkinse, arama çubuğu aramadan sonra açık kalır ve METAR bilgilerini gösterir.',
        'setting.showWidgetAfterMetarFetch.label': 'Widget\'ı göster',
        'setting.showWidgetAfterMetarFetch.description': 'Etkinse, METAR alındıktan sonra widget otomatik olarak gösterilir.',
    },
    'zh-CN': {
        'button.densityAltitudeOn': 'DA 开',
        'button.densityAltitudeOff': 'DA 关',
        'button.loadPlan': '加载飞行计划',
        'button.changePilotId': '更改Pilot ID',
        'button.deletePilotId': '删除',
        'status.noAirport': '未找到ICAO代码为 {ident} 的机场。',
        'status.otherStation': '{ident} 没有METAR，使用 {station}。',
        'status.positionStation': '当前位置的METAR，使用 {station}。',
        'status.noNearby': '附近没有跑道长度至少 {length} ft的机场。',
        'status.loadingPlan': '正在加载飞行计划 ...',
        'status.invalidPilotId': 'Pilot ID只包含数字。',
        'status.unknownPilotId': 'SimBrief找不到此Pilot ID。',
        'status.noFlightPlan': '在SimBrief上未找到飞行计划。',
        'status.noConnection': '无法连接SimBrief。',
        'status.loadingTaf': '正在加载TAF ...',
        'status.noTaf': '没有有效的TAF。',
        'status.otherTafStation': '{ident}没有有效的TAF，使用{station}。',
        'status.positionTafStation': '当前位置的TAF，使用{station}。',
        'title.near': '{airport} 附近',
        'heading.current': '当前天气',
        'heading.supplementary': '补充信息',
        'heading.remarks': '备注',
        'heading.frequencies': '频率',
        'heading.details': '详情',
        'details.none': '未报告天气现象和云',
        'flight.enterPilotId': '请输入一次您的SimBrief Pilot ID。可在simbrief.com的账户设置中找到。',
        'label.observed': '观测',
        'label.wind': '风',
        'label.visibility': '能见度',
        'label.clouds': '云',
        'label.temperature': '温度 / 露点',
        'label.humidity': '湿度',
        'label.qnh': 'QNH',
        'label.elevation': '标高',
        'label.densityAltitude': '密度高度',
        'label.conditions': '天气',
        'label.issued': '发布',
        'label.valid': '有效至',
        'label.tempMax': '最高气温',
        'label.tempMin': '最低气温',
        'label.windShear': '风切变',
        'label.origin': '起飞机场',
        'label.destination': '目的地',
        'label.alternate': '备降机场',
        'label.flight': '航班',
        'label.aircraft': '飞机',
        'label.distance': '距离',
        'label.flightTime': '飞行时间',
        'label.cruise': '巡航高度',
        'label.blockFuel': '总油量',
        'label.created': '创建时间',
        'label.route': '航路',
        'label.plannedRunway': '计划跑道',
        'value.observed': '{time} ({day}日)',
        'value.windShear': '{height} ft高度{wind}',
        'taf.today': '今天（{day}日，UTC）',
        'taf.tomorrow': '明天（{day}日，UTC）',
        'taf.day': '{day}日（UTC）',
        'taf.now': '现在',
        'taf.arrival': '到达 {time}',
        'taf.changing': '{time}前逐渐变化',
        'taf.temporary': '短时',
        'taf.probability': '概率{probability}%',
        'wind.calm': '静风',
        'wind.variable': '风向不定',
        'wind.gusts': '阵风 {speed} kt',
        'diagram.noWind': '静风',
        'diagram.cloudsAbove': '{height} ft以上有云',
        'list.and': '{list}和{last}',
        'weather.light': '{weather}(弱)',
        'weather.heavy': '{weather}(强)',
        'weather.vicinity': '附近有{weather}',
        'weather.recent': '近时: {weather}',
        'weather.thunderstormWith': '雷暴，{weather}',
        'weather.showersOf': '{showers}({weather})',
        'weather.DZ': '毛毛雨',
        'weather.RA': '雨',
        'weather.SN': '雪',
        'weather.SG': '米雪',
        'weather.IC': '冰晶',
        'weather.PL': '冰粒',
        'weather.GR': '冰雹',
        'weather.GS': '小冰雹或霰',
        'weather.UP': '不明降水',
        'weather.BR': '轻雾',
        'weather.FG': '雾',
        'weather.FU': '烟',
        'weather.VA': '火山灰',
        'weather.DU': '大范围浮尘',
        'weather.SA': '沙',
        'weather.HZ': '霾',
        'weather.PY': '飞沫',
        'weather.PO': '尘卷风或沙卷风',
        'weather.SQ': '飑',
        'weather.FC': '漏斗云或龙卷',
        'weather.SS': '沙暴',
        'weather.DS': '尘暴',
        'weather.SH': '阵性降水',
        'weather.TS': '雷暴',
        'weather.MIFG': '浅雾',
        'weather.PRFG': '部分雾',
        'weather.BCFG': '碎雾',
        'weather.FZFG': '冻雾',
        'weather.FZDZ': '冻毛毛雨',
        'weather.FZRA': '冻雨',
        'weather.FZUP': '不明冻降水',
        'weather.DRSN': '低吹雪',
        'weather.DRSA': '低吹沙',
        'weather.DRDU': '低吹尘',
        'weather.BLSN': '高吹雪',
        'weather.BLSA': '高吹沙',
        'weather.BLDU': '高吹尘',
        'weather.BLPY': '高吹飞沫',
        'weather.light.DZ': '弱毛毛雨',
        'weather.moderate.DZ': '中等毛毛雨',
        'weather.heavy.DZ': '强毛毛雨',
        'weather.light.RA': '小雨',
        'weather.moderate.RA': '中等雨',
        'weather.heavy.RA': '大雨',
        'weather.light.SN': '小雪',
        'weather.moderate.SN': '中等雪',
        'weather.heavy.SN': '大雪',
        'weather.light.SG': '弱米雪',
        'weather.moderate.SG': '中等米雪',
        'weather.heavy.SG': '强米雪',
        'weather.light.PL': '弱冰粒',
        'weather.moderate.PL': '中等冰粒',
        'weather.heavy.PL': '强冰粒',
        'weather.light.GR': '弱冰雹',
        'weather.moderate.GR': '中等冰雹',
        'weather.heavy.GR': '强冰雹',
        'weather.light.GS': '弱小冰雹或霰',
        'weather.moderate.GS': '中等小冰雹或霰',
        'weather.heavy.GS': '强小冰雹或霰',
        'weather.moderate.SS': '中等沙暴',
        'weather.heavy.SS': '强沙暴',
        'weather.moderate.DS': '中等尘暴',
        'weather.heavy.DS': '强尘暴',
        'weather.heavy.FC': '龙卷或水龙卷',
        'weather.light.FZDZ': '弱冻毛毛雨',
        'weather.moderate.FZDZ': '中等冻毛毛雨',
        'weather.heavy.FZDZ': '强冻毛毛雨',
        'weather.light.FZRA': '弱冻雨',
        'weather.moderate.FZRA': '中等冻雨',
        'weather.heavy.FZRA': '强冻雨',
        'weather.light.SH': '弱阵性降水',
        'weather.moderate.SH': '中等阵性降水',
        'weather.heavy.SH': '强阵性降水',
        'weather.light.SHRA': '弱阵雨',
        'weather.moderate.SHRA': '中等阵雨',
        'weather.heavy.SHRA': '强阵雨',
        'weather.light.SHSN': '弱阵雪',
        'weather.moderate.SHSN': '中等阵雪',
        'weather.heavy.SHSN': '强阵雪',
        'weather.light.SHGR': '弱阵性冰雹',
        'weather.moderate.SHGR': '中等阵性冰雹',
        'weather.heavy.SHGR': '强阵性冰雹',
        'weather.light.SHGS': '弱阵性小冰雹或霰',
        'weather.moderate.SHGS': '中等阵性小冰雹或霰',
        'weather.heavy.SHGS': '强阵性小冰雹或霰',
        'cloud.FEW': '少云 (1-2/8)',
        'cloud.SCT': '疏云 (3-4/8)',
        'cloud.BKN': '多云 (5-7/8)',
        'cloud.OVC': '阴天 (8/8)',
        'cloud.unknownAmount': '云量不明的云',
        'cloud.CB': '积雨云 (雷暴云)',
        'cloud.TCU': '浓积云',
        'cloud.at': '机场上空 {height} ft {clouds}',
        'cloud.atUnknown': '{clouds}，高度不明',
        'cloud.VV': '天空不明，垂直能见度 {height} ft',
        'cloud.noHeight': '{clouds}，高度未报告或低于机场',
        'cloud.heightUnknown': '(高度不明)',
        'rvr.range': '跑道视程，跑道 {runway}: {range}',
        'rvr.variable': '{from}至{to} {unit}，变化不定',
        'rvr.U': '上升',
        'rvr.D': '下降',
        'rvr.N': '无变化',
        'fixed.CAVOK': '能见度10 km或以上，无重要云和天气',
        'fixed.NSW': '无重要天气',
        'fixed.NSC': '无重要云',
        'fixed.NCD': '未探测到云',
        'fixed.SKC': '碧空',
        'fixed.CLR': '自动站未探测到云 (美国: 最高12000 ft)',
        'trend.TEMPO': '预报 (未来2小时)，短时: {groups}',
        'trend.BECMG': '预报 (未来2小时)，逐渐变为: {groups}',
        'trend.NOSIG': '预报 (未来2小时): 无重要变化',
        'trend.FM': '从{time}起',
        'trend.TL': '至{time}',
        'trend.AT': '在{time}',
        'trend.wind': '风 {wind}',
        'trend.visibility': '能见度 {visibility}',
        'remark.weather': '{weather}: {details}',
        'remark.began': '{time}开始',
        'remark.ended': '{time}结束',
        'remark.timeUnknown': '时间不明',
        'remark.to': '至',
        'remark.miles': '{miles} mi {direction}',
        'remark.moving': '向{direction}移动',
        'remark.movingLittle': '几乎静止',
        'remark.direction.N': '北',
        'remark.direction.NE': '东北',
        'remark.direction.E': '东',
        'remark.direction.SE': '东南',
        'remark.direction.S': '南',
        'remark.direction.SW': '西南',
        'remark.direction.W': '西',
        'remark.direction.NW': '西北',
        'remark.place.OHD': '机场上空',
        'remark.place.VC': '附近',
        'remark.place.DSNT': '远处 (超过10 mi)',
        'remark.place.ALQDS': '所有方向',
        'remark.runway': '跑道 {runway}',
        'remark.TORNADO': '龙卷',
        'remark.FUNNELCLOUD': '漏斗云',
        'remark.WATERSPOUT': '水龙卷',
        'remark.DUSTDEVIL': '尘卷风或沙卷风',
        'remark.station1': '自动站，无法区分雨和雪',
        'remark.station2': '自动站，可区分雨和雪',
        'remark.augmented': '由观测员补充',
        'remark.peakWind': '最大风 {wind}，{time}',
        'remark.windShift': '风向突变，{time}',
        'remark.windShiftFront': '风向突变，{time}，锋面过境',
        'remark.visibilityTWR': '塔台能见度 {visibility}',
        'remark.visibilitySFC': '地面能见度 {visibility}',
        'remark.visibilityVariable': '能见度在{from}和{to}之间变化',
        'remark.visibilityAt': '能见度，{place}: {visibility}',
        'remark.lightning': '闪电',
        'remark.lightning.OCNL': '偶尔',
        'remark.lightning.FRQ': '频繁',
        'remark.lightning.CONS': '持续',
        'remark.lightning.CG': '云地间',
        'remark.lightning.IC': '云内',
        'remark.lightning.CC': '云间',
        'remark.lightning.CA': '云与空气间',
        'remark.cloud.CB': '积雨云 (雷暴云)',
        'remark.cloud.TCU': '浓积云',
        'remark.cloud.CBMAM': '悬球状积雨云',
        'remark.cloud.ACSL': '驻留荚状高积云 (山地波)',
        'remark.cloud.SCSL': '驻留荚状层积云 (山地波)',
        'remark.cloud.CCSL': '驻留荚状卷积云 (山地波)',
        'remark.cloud.VIRGA': '雨幡 (未到达地面的降水)',
        'remark.hail': '冰雹直径最大 {size}',
        'remark.hailSmaller': '冰雹直径小于 {size}',
        'remark.ceilingVariable': '云底高在机场上空{from}至{to} ft之间变化',
        'remark.ceilingAt': '云底高，{place}: 机场上空 {height} ft',
        'remark.obscuration': '地面有{weather}，遮蔽天空{eighths}',
        'remark.obscurationAloft': '机场上空 {height} ft有{weather}，遮蔽天空{eighths}',
        'remark.skyVariable': '云量变化: {from}至{to}',
        'remark.skyVariableAt': '机场上空 {height} ft云量变化: {from}至{to}',
        'remark.pressureRising': '气压快速上升',
        'remark.pressureFalling': '气压快速下降',
        'remark.seaLevelPressure': '海平面气压 {pressure} hPa',
        'remark.seaLevelPressureMissing': '海平面气压不可用',
        'remark.mishap': '航空器事故',
        'remark.noSpeci': '定时报告之间无特殊报告',
        'remark.snowIncreasing': '积雪快速增加: 过去1小时{increase}，地面{depth}',
        'remark.temperature': '温度 {temperature}，缺少露点',
        'remark.temperatureDew': '温度 {temperature}，露点 {dew}',
        'remark.sensor.RVRNO': '跑道视程不可用',
        'remark.sensor.PWINO': '天气传感器故障',
        'remark.sensor.PNO': '雨量计故障',
        'remark.sensor.FZRANO': '冻雨传感器故障',
        'remark.sensor.TSNO': '雷电探测故障',
        'remark.sensor.VISNO': '第二能见度传感器故障',
        'remark.sensor.CHINO': '第二云底高传感器故障',
        'remark.maintenance': '气象站需要维护',
        'remark.pressureChange': '过去3小时气压变化: {change} hPa',
        'remark.cloudTypes': '云的类型 (WMO代码): 低云 {low}，中云 {middle}，高云 {high}',
        'remark.amountUnknown': '数量不明',
        'remark.trace': '微量，无法测量',
        'remark.precipitationHour': '过去1小时降水量: {amount}',
        'remark.precipitation': '过去{hours}小时降水量: {amount}',
        'remark.ice': '{hours}小时积冰: {amount}',
        'remark.snowDepth': '积雪深度 {depth}',
        'remark.snowWater': '地面积雪含水量: {amount}',
        'remark.sunshine': '日照: {minutes}分钟',
        'remark.temperatureDay': '过去24小时: 最高 {max}，最低 {min}',
        'remark.temperatureMax': '过去6小时最高温度: {temperature}',
        'remark.temperatureMin': '过去6小时最低温度: {temperature}',
        'widget.noMetar': '未加载METAR',
        'warning.preset': '天气预设“{name}”已启用，METAR显示真实天气。',
        'warning.presetTaf': '天气预设“{name}”已启用，TAF预报真实天气。',
        'warning.oldPlan': '计划起飞时间为{departure}。跑道、天气和备降机场可能已过时。请在SimBrief中更新航班。',
        'widget.inAir': '飞行中',
        'search.icao': '输入ICAO代码以获取METAR',
        'search.position': '获取飞机当前位置附近的METAR',
        'search.nearby': '列出附近机场及其距离和方位',
        'search.showHide': '显示、隐藏或切换Metar2小部件',
        'search.airport': '距离: {distance} mi，方位: {bearing}，跑道 {runway}: {length} ft',
        'summary.station': '气象站: {station}',
        'summary.time': '时间: {day}日 {time}Z (当地 {local})',
        'summary.wind': '风: {wind}',
        'summary.calm': '静风',
        'summary.variable': '风向不定 {speed}kt',
        'summary.direction': '{degrees}° {speed}kt',
        'summary.gusts': '阵风 {speed}kt',
        'summary.visibility': '能见度: {visibility}',
        'summary.height': '高度',
        'summary.percentage': '云量',
        'summary.unknown': '不明',
        'summary.FEW': '少云',
        'summary.SCT': '疏云',
        'summary.BKN': '多云',
        'summary.OVC': '阴天',
        'summary.VV': '垂直能见度',
        'summary.unknownAmount': '云量不明',
        'summary.temperature': '温度: {temperature}',
        'summary.dew': '露点: {dew} / 湿度: {humidity}%',
        'summary.elevation': '标高: {elevation} ft',
        'summary.type': '类型',
        'summary.frequency': '频率',
        'setting.english.label': '始终使用英语',
        'setting.english.description': '启用后，无论模拟器使用何种语言，小部件都显示英语。',
        'setting.tempInCelsius.label': '温度使用°C',
        'setting.tempInCelsius.description': '温度单位: °C或°F',
        'setting.qnhInHpa.label': 'QNH使用hPa',
        'setting.qnhInHpa.description': 'QNH单位: hPa或inHg',
        'setting.showDA.label': '显示密度高度',
        'setting.showDA.description': '在小部件上显示密度高度',
        'setting.minRwyLengthFt.label': '最小跑道长度 (ft)',
        'setting.minRwyLengthFt.description': '附近机场列表中跑道的最小长度(英尺)。0表示不筛选。可输入0至5000 ft。',
        'setting.maxAirportCount.label': '最大机场数量',
        'setting.maxAirportCount.description': '附近列表中机场的最大数量。可输入2至10。',
        'setting.copyMetarToClipboard.label': '复制METAR',
        'setting.copyMetarToClipboard.description': '启用后，获取METAR时会将其复制到剪贴板。',
        'setting.keepOpen.label': '保持Otto打开',
        'setting.keepOpen.description': '启用后，搜索后搜索栏保持打开并显示METAR信息。',
        'setting.showWidgetAfterMetarFetch.label': '显示小部件',
        'setting.showWidgetAfterMetarFetch.description': '启用后，获取METAR后自动显示小部件。',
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
    pilotId: {
        label: 'SimBrief Pilot ID',
        type: 'text',
        description: t('flight.enterPilotId'),
        value: this.widgetStore.pilotId,
        changed: (value) => {
            // Does not load the flight plan yet, because the number may still be incomplete
            const pilotId = String(value).trim();
            if (/^\d*$/.test(pilotId)) setPilotId.call(this, pilotId);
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
    showPresetWarning.call(this);
    this.frequencies_el.querySelector('.metar2-title').textContent = t('heading.frequencies');
    this.details_el.querySelector('.metar2-title').textContent = t('heading.details');
    if (!this.metar) this.metar_line.textContent = t('widget.noMetar');
    showNotice.call(this);
    renderTaf.call(this);
    renderFlight.call(this);
    if (this.ctx) doRender.call(this);
}

// Shows this.notice below the METAR, this.taf_notice and this.flight_notice in the headers of their tabs: the key of a text and its values, or null
function showNotice() {
    if (!this.host_el) return;
    this.metar_el.querySelector('.metar2-notice').textContent = this.notice ? t(...this.notice) : '';
    this.taf_el.querySelector('.metar2-notice').textContent = this.taf_notice ? t(...this.taf_notice) : '';
    this.flight_el.querySelector('.metar2-notice').textContent = this.flight_notice ? t(...this.flight_notice) : '';
}

// Saves a setting of the details table and shows the result
function applySetting(setting, value) {
    this.widgetStore[setting] = value;
    this.$api.datastore.export(this.widgetStore);
    if (this.metar && this.details_el) renderDetails.call(this);
    renderTaf.call(this);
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

    // Marks the current period
    if (this.taf && Math.floor(Date.now() / 60000) !== this.taf_minute) renderTaf.call(this);
    if (this.flight && Math.floor(Date.now() / 60000) !== this.flight_minute) {
        showFlightWarning.call(this);
        if (this.widgetStore.active && this.widgetStore.tab === 'flight') updateFlightWeather.call(this);
    }

    const weather = askForWeather.call(this);
    if (!weather) return;
    const live = weather.index === 0;
    if (weather.sPresetName !== this.preset_name) {
        this.preset_name = weather.sPresetName;
        showPresetWarning.call(this);
    }
    if (live != this.widgetStore.isLiveWeather) {
        showLiveWeather.call(this, live);
        this.widgetStore.isLiveWeather = live;
    }
});

// The active weather preset. Flow only keeps the last one the simulator has reported, and the simulator can lose
// Flow's registration for it. So this asks again and again, and registers anew if there was no answer.
function askForWeather() {
    const weather = this.$api.weather.get_weather();
    this.weather_age = weather && weather !== this.last_weather ? 0 : (this.weather_age || 0) + 1; // each answer is a new object
    this.last_weather = weather;
    if (this.weather_age >= 3) {
        this.weather_age = 0;
        Coherent.trigger('ADD_VIEW_LISTENER', 'JS_LISTENER_WEATHER', window.location.pathname);
    }
    Coherent.trigger('EVENT_TO_VIEW_LISTENER', 'JS_LISTENER_WEATHER', 'ASK_UPDATE_PRESET');
    return weather;
}

// The simulator's own presets have a localisation key such as "TT:MENU.WEATHERTYPE_9CLEAR_SKY" as their name
function getPresetWarning(key = 'warning.preset') {
    const { sPresetName = '' } = this.$api.weather.get_weather() || {};
    return t(key, { name: Utils.Translate(sPresetName) || sPresetName });
}

function showPresetWarning() {
    if (!this.host_el) return;
    this.metar_el.querySelector('.metar2-preset-warning').textContent = getPresetWarning.call(this);
    this.taf_el.querySelector('.metar2-preset-warning').textContent = getPresetWarning.call(this, 'warning.presetTaf');
    this.flight_el.querySelector('.metar2-preset-warning').textContent = getPresetWarning.call(this);
}

// Marks the headers of all tabs if a weather preset is active
function showLiveWeather(live) {
    if (!this.host_el) return;
    if (live) {
        this.host_el.classList.remove('no_live_weather');
    } else {
        this.host_el.classList.add('no_live_weather');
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

// TAF parsing, taken over from the EFB app METAR. The groups have the same form as in a METAR, so parse_metar() reads them.
// The simulator also delivers parsed values, but without showers and wind shear, so only its text is used.
const TAF_CHANGE = /^(FM\d{6}|BECMG|TEMPO|INTER|PROB\d\d)$/;
const NO_CLOUDS = /^(NSC|SKC|CLR|NCD)$/;

// Groups of a TAF only name the day of the month: the date closest to `now` is meant. The hour can be 24.
function resolveTafTime(now, day, hour, minute = 0) {
    const distance = (time) => Math.abs(time - now.getTime());
    const candidates = [-1, 0, 1]
        .map((offset) => ({ year: now.getUTCFullYear(), month: now.getUTCMonth() + offset }))
        // Not every month has a day 31
        .filter(({ year, month }) => day <= new Date(Date.UTC(year, month + 1, 0)).getUTCDate())
        .map(({ year, month }) => Date.UTC(year, month, day, hour, minute));
    return new Date(candidates.reduce((best, time) => distance(time) < distance(best) ? time : best));
}

// What a part of the forecast says. In changes, null means "not mentioned".
function parseTafConditions(tokens) {
    const metar = parse_metar('XXXX ' + tokens.join(' '));
    const cavok = tokens.indexOf('CAVOK') >= 0;
    const noClouds = tokens.filter((token) => NO_CLOUDS.test(token))[0] || null;
    let shear = null;
    for (const token of tokens) {
        const match = token.match(/^WS(\d{3})\/(\d{5,6}(?:G\d+)?(?:KT|MPS))$/);
        const wind = match && parse_metar('XXXX ' + match[2]).wind;
        if (wind) shear = { height: Number(match[1]) * 100, wind };
    }
    // "NSW" is the end of significant weather
    const weather = tokens.indexOf('NSW') >= 0 ? ['NSW'].concat(metar.conditions) : metar.conditions;
    return {
        wind: metar.wind || null,
        visibility: metar.visibility || null,
        weather: weather.length > 0 || cavok ? weather : null,
        clouds: metar.clouds.length > 0 || noClouds || cavok ? metar.clouds : null,
        noClouds,
        shear,
    };
}

// `base` with everything that `change` mentions
function mergeConditions(base, change) {
    return {
        wind: change.wind || base.wind,
        visibility: change.visibility || base.visibility,
        weather: change.weather || base.weather,
        clouds: change.clouds || base.clouds,
        noClouds: change.clouds ? change.noClouds : base.noClouds,
        shear: change.shear || base.shear,
    };
}

const SEVERITY = ['VFR', 'MVFR', 'IFR', 'LIFR'];

// Returns null if the text is no TAF, or a cancelled or missing one. Else its periods are sorted by time:
// the prevailing ones follow one another without a gap, all others only deviate from them for a time.
function parseTaf(raw, now) {
    const report = raw.trim().replace(/=$/, '').split(/\s+RMK(?:\s+|$)/)[0];
    const header = report.match(/^(?:TAF\s+)*(?:(?:AMD|COR)\s+)*(\w{4})\s+(\d\d)(\d\d)(\d\d)Z\s+(\d\d)(\d\d)\/(\d\d)(\d\d)\s+(.+)$/);
    if (!header || /^(CNL|NIL)\b/.test(header[9])) return null;
    const issued = resolveTafTime(now, Number(header[2]), Number(header[3]), Number(header[4]));
    // All other times are close to the time of issue, however old the TAF is
    const time = (day, hour, minute = 0) => resolveTafTime(issued, Number(day), Number(hour), Number(minute));
    const taf = {
        raw,
        icao: header[1],
        issued,
        from: time(header[5], header[6]),
        to: time(header[7], header[8]),
        periods: [],
        maxima: [],
        minima: [],
    };

    // Each group begins with its change indicator, "PROB30 TEMPO" being a single one
    const groups = [{ indicators: [], tokens: [] }];
    for (const token of header[9].split(/\s+/)) {
        let group = groups[groups.length - 1];
        const temperature = token.match(/^T([XN])(M?\d+)\/(\d\d)(\d\d)Z$/);
        if (temperature) {
            const list = temperature[1] === 'X' ? taf.maxima : taf.minima;
            list.push({ tempC: Number(temperature[2].replace('M', '-')), time: time(temperature[3], temperature[4]) });
        } else if (TAF_CHANGE.test(token)) {
            const continuesProbability = /^PROB/.test(group.indicators[0] || '') && group.tokens.length === 0;
            if (!continuesProbability) {
                group = { indicators: [], tokens: [] };
                groups.push(group);
            }
            group.indicators.push(token);
        } else {
            group.tokens.push(token);
        }
    }

    const deviations = [];
    const prevailing = [];
    for (const { indicators, tokens } of groups) {
        const indicator = indicators[0] || '';
        const from = indicator.match(/^FM(\d\d)(\d\d)(\d\d)$/);
        const range = tokens[0] ? tokens[0].match(/^(\d\d)(\d\d)\/(\d\d)(\d\d)$/) : null;
        const period = {
            prevailing: true,
            from: from ? time(from[1], from[2], from[3]) : range ? time(range[1], range[2]) : taf.from,
            to: taf.to,
            changeUntil: null, // end of a gradual change (BECMG)
            probability: null,
            temporary: false,
            conditions: parseTafConditions(tokens),
            category: null, // stays null if a deviation concerns neither visibility nor clouds
        };
        if (!indicator || from) {
            prevailing.push(period);
        } else if (!range) {
            continue; // a change without time cannot be shown
        } else if (indicator === 'BECMG') {
            period.changeUntil = time(range[3], range[4]);
            period.conditions = mergeConditions(prevailing[prevailing.length - 1].conditions, period.conditions);
            prevailing.push(period);
        } else {
            period.prevailing = false;
            period.to = time(range[3], range[4]);
            period.probability = /^PROB/.test(indicator) ? Number(indicator.slice(4)) : null;
            period.temporary = !/^PROB/.test(indicators[indicators.length - 1]);
            deviations.push(period);
        }
    }
    prevailing.forEach((period, i) => {
        if (prevailing[i + 1]) period.to = prevailing[i + 1].from;
        period.category = getFlightCategory(period.conditions);
    });
    for (const period of deviations) {
        if (!period.conditions.visibility && !period.conditions.clouds) continue;
        // What is not mentioned continues to apply. If that changes meanwhile, the worst case counts.
        period.category = prevailing
            .filter((p) => p.from < period.to && p.to > period.from)
            .map((p) => getFlightCategory(mergeConditions(p.conditions, period.conditions)))
            .reduce((worst, c) => worst && SEVERITY.indexOf(worst[0]) >= SEVERITY.indexOf(c[0]) ? worst : c, null);
    }
    // A period without duration would be one that the next change replaces at once
    taf.periods = prevailing.filter((p) => p.from < p.to).concat(deviations)
        .map((period, i) => ({ period, i }))
        .sort((a, b) => a.period.from - b.period.from || a.i - b.i)
        .map(({ period }) => period);
    return taf;
}

const isCurrent = ({ from, to }, now) => from <= now && now < to;
const isExpired = ({ to }, now) => to <= now;

// How many airports are asked for their TAF at the same time
const TAF_REQUESTS = 10;

// Promises the valid TAF of the given station, else the closest one to the given position, or null.
// Flow has no function for TAFs, so this asks the simulator itself.
function findTaf(lat, lon, ident) {
    // The simulator keeps outdated TAFs, some are many days old. Like the METARs, they follow the real time.
    const now = new Date();
    const valid = (answer) => {
        const taf = answer && answer.tafString ? parseTaf(answer.tafString, now) : null;
        return taf && !isExpired(taf, now) ? taf : null;
    };
    const ofStation = (icao) => Coherent.call('GET_TAF_BY_IDENT', icao).then(valid);

    // The simulator only finds the closest station, so ask the airports around
    const askNext = (idents) => idents.length === 0
        ? null
        : Promise.all(idents.slice(0, TAF_REQUESTS).map(ofStation))
            .then((tafs) => tafs.filter(Boolean)[0] || askNext(idents.slice(TAF_REQUESTS)));
    const nearbyIdents = () => new Promise((resolve, reject) => {
        this.$api.airports.find_airports_by_coords(guid + '_taf', lon, lat, 200000, 200, (airports) => {
            const distance = (airport) => getDistance(lat, lon, airport.lat, airport.lon).kilometers;
            resolve([...airports].sort((a, b) => distance(a) - distance(b)).map(({ icao }) => icao)
                .filter((icao) => /^[A-Z]{4}$/.test(icao))); // only those with a regular ICAO code have a TAF
        }, () => {}, reject, true);
    });

    return (ident ? ofStation(ident) : Promise.resolve(null))
        .then((taf) => taf || Coherent.call('GET_TAF_BY_LATLON', lat, lon).then(valid))
        .then((taf) => taf || nearbyIdents().then(askNext));
}

// Follows the METAR, which does not wait for the TAF
function loadTaf() {
    const isPosition = this.mode === metar_mode.position || !this.airport;
    const [lat, lon] = isPosition ? getAircraftPosition.call(this) : [this.airport.lat, this.airport.lon];
    const ident = isPosition ? null : this.airport.icao;
    const request = ++this.taf_request;
    const show = (taf, notice) => {
        if (request !== this.taf_request) return; // another airport was chosen meanwhile
        this.taf = taf;
        this.taf_notice = notice;
        showNotice.call(this);
        renderTaf.call(this);
        if (this.taf_el) this.taf_el.querySelector('.metar2-scroll').scrollTop = 0;
    };
    show(null, ['status.loadingTaf']);
    findTaf.call(this, lat, lon, ident).then((taf) => {
        if (!taf) show(null, ['status.noTaf']);
        else if (isPosition) show(taf, ['status.positionTafStation', { station: taf.icao }]);
        else show(taf, taf.icao === ident ? null : ['status.otherTafStation', { ident, station: taf.icao }]);
    }).catch((e) => {
        console.error('Metar2: Error while loading the TAF: ' + (e && e.message || JSON.stringify(e)));
        show(null, ['status.noTaf']);
    });
}

// The latest flight plan of a SimBrief user, taken over from the EFB app METAR,
// see https://developers.navigraph.com/docs/simbrief/fetching-ofp-data.
// The answer comes from outside, so nothing in it is taken for granted. All its values are texts, empty ones are {}.

const FLIGHT_ROLES = ['origin', 'destination', 'alternate'];
const FLIGHT_TIMEOUT_MS = 20000;
// After this time, the flight categories next to the flight plan are determined anew
const FLIGHT_WEATHER_MS = 5 * 60 * 1000;
// The same limit as on SimBrief's own pages, which then ask whether to reset the departure time
const OUTDATED_MS = 2 * 60 * 60 * 1000;

const jsonPart = (value, key) => value !== null && typeof value === 'object' ? value[key] : undefined;
const jsonText = (value) => typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
// Null for missing values and zero, which SimBrief uses for "unknown"
const jsonPositive = (value) => Number(jsonText(value)) > 0 ? Number(jsonText(value)) : null;
// From seconds since 1970
const jsonDate = (value) => jsonPositive(value) === null ? null : new Date(jsonPositive(value) * 1000);

function parseFlightAirport(value, time = null) {
    const ident = jsonText(jsonPart(value, 'icao_code')).toUpperCase();
    const degrees = (key) => {
        const text = jsonText(jsonPart(value, key));
        return text && isFinite(Number(text)) ? Number(text) : null;
    };
    return ident ? {
        ident, time,
        name: jsonText(jsonPart(value, 'name')),
        runway: jsonText(jsonPart(value, 'plan_rwy')),
        lat: degrees('pos_lat'),
        lon: degrees('pos_long'),
    } : null;
}

// Null if the answer has no departure or destination
function parseFlightPlan(json) {
    const general = jsonPart(json, 'general');
    const times = jsonPart(json, 'times');
    const params = jsonPart(json, 'params');
    const aircraft = jsonPart(json, 'aircraft');
    const alternates = jsonPart(json, 'alternate'); // a list if there are several
    const time = (name) => jsonDate(jsonPart(times, 'sched_' + name)) || jsonDate(jsonPart(times, 'est_' + name));
    const origin = parseFlightAirport(jsonPart(json, 'origin'), time('out'));
    const destination = parseFlightAirport(jsonPart(json, 'destination'), time('in'));
    if (!origin || !destination) return null;

    const seconds = jsonPositive(jsonPart(times, 'est_time_enroute'));
    const fuel = jsonPositive(jsonPart(jsonPart(json, 'fuel'), 'plan_ramp'));
    return {
        origin, destination,
        alternate: parseFlightAirport(Array.isArray(alternates) ? alternates[0] : alternates),
        callsign: jsonText(jsonPart(jsonPart(json, 'atc'), 'callsign'))
            || jsonText(jsonPart(general, 'icao_airline')) + jsonText(jsonPart(general, 'flight_number')),
        aircraft: [jsonText(jsonPart(aircraft, 'icaocode')), jsonText(jsonPart(aircraft, 'reg'))].filter(Boolean).join(', '),
        distanceNm: jsonPositive(jsonPart(general, 'route_distance')) || jsonPositive(jsonPart(general, 'air_distance')),
        durationMinutes: seconds === null ? null : Math.round(seconds / 60),
        cruiseFt: jsonPositive(jsonPart(general, 'initial_altitude')),
        fuel: fuel === null ? '' : (Math.round(fuel) + ' ' + jsonText(jsonPart(params, 'units')).replace(/s$/, '')).trim(),
        route: jsonText(jsonPart(general, 'route')),
        created: jsonDate(jsonPart(params, 'time_generated')),
    };
}

// The runways planned at an airport, as on the map, e.g. "05". Departure and destination can be the same airport.
function plannedRunways(flight, ident) {
    const runways = FLIGHT_ROLES.map((role) => flight[role])
        .filter((airport) => airport && airport.ident === ident && airport.runway)
        .map(({ runway }) => runway.replace(/^\d(?!\d)/, '0$&'));
    return runways.filter((runway, i) => runways.indexOf(runway) === i);
}

// Whether runways, weather and alternate may no longer fit. On the way, a plan is not outdated before the arrival.
function isOutdated({ origin, destination }, now, airborne) {
    const time = (airborne && destination.time) || origin.time;
    return time !== null && now.getTime() - time.getTime() > OUTDATED_MS;
}

// The key of the text for an answer without a flight plan
function getFlightProblem(json) {
    const status = jsonText(jsonPart(jsonPart(json, 'fetch'), 'status')); // e.g. "Error: Unknown UserID"
    if (!status) return 'status.noConnection';
    return /unknown user/i.test(status) ? 'status.unknownPilotId' : 'status.noFlightPlan';
}

// Promises { flight } or { problem }
function fetchFlightPlan(pilotId) {
    const url = 'https://www.simbrief.com/api/xml.fetcher.php?json=1&userid=' + encodeURIComponent(pilotId);
    const timeout = new Promise((resolve, reject) => setTimeout(() => reject(new Error('timeout')), FLIGHT_TIMEOUT_MS));
    // Errors have a JSON text as well
    return Promise.race([fetch(url, { cache: 'no-store' }).then((response) => response.json()), timeout]).then((json) => {
        const flight = parseFlightPlan(json);
        return flight ? { flight } : { problem: getFlightProblem(json) };
    }).catch((e) => {
        console.error('Metar2: SimBrief: ' + e);
        return { problem: 'status.noConnection' };
    });
}

function setFlight(flight) {
    this.flight = flight;
    this.flight_weather_request++;
    this.flight_weather_time = 0;
    if (!this.host_el) return;
    FLIGHT_ROLES.forEach((role) => showFlightCategory.call(this, role, null));
    renderFlight.call(this);
    renderTaf.call(this); // marks the arrival
    if (this.ctx) doRender.call(this); // marks the planned runway
}

// An empty text deletes the Pilot ID
function setPilotId(pilotId) {
    if (pilotId === String(this.widgetStore.pilotId)) return;
    this.widgetStore.pilotId = pilotId;
    this.$api.datastore.export(this.widgetStore);
    this.flight_request++; // drops the answer to a running request
    this.flight_loading = false;
    this.flight_notice = null;
    this.entering_pilot_id = !pilotId;
    showNotice.call(this);
    setFlight.call(this, null);
}

// Replaces the flight plan with the latest one
function loadFlight() {
    const request = ++this.flight_request;
    this.flight_loading = true;
    this.entering_pilot_id = false;
    this.flight_notice = ['status.loadingPlan'];
    showNotice.call(this);
    renderFlight.call(this);
    fetchFlightPlan(this.widgetStore.pilotId).then(({ flight, problem }) => {
        if (request !== this.flight_request) return;
        this.flight_loading = false;
        this.flight_notice = problem ? [problem] : null;
        if (problem === 'status.unknownPilotId') this.entering_pilot_id = true;
        showNotice.call(this);
        if (flight) {
            setFlight.call(this, flight);
            loadFlightWeather.call(this);
        } else {
            renderFlight.call(this); // with the last plan, if any
        }
    });
}

// When the tab gets visible: shows the flight plan, or how to enter the Pilot ID if there is none yet
function openFlight() {
    this.entering_pilot_id = !this.widgetStore.pilotId;
    renderFlight.call(this);
    if (this.widgetStore.pilotId && !this.flight && !this.flight_loading) loadFlight.call(this);
    updateFlightWeather.call(this);
}

function updateFlightWeather() {
    if (this.flight && Date.now() - this.flight_weather_time > FLIGHT_WEATHER_MS) loadFlightWeather.call(this);
}

// Shows the flight category of all airports of the flight plan. Asks the simulator itself, because Flow
// only finds a METAR by position.
function loadFlightWeather() {
    const flight = this.flight;
    const request = ++this.flight_weather_request;
    this.flight_weather_time = Date.now();
    const report = (answer) => (answer && answer.metarString) || '';
    FLIGHT_ROLES.filter((role) => flight[role]).forEach((role) => {
        const { ident, lat, lon } = flight[role];
        Coherent.call('GET_METAR_BY_IDENT', ident).then(report)
            .then((raw) => raw || (lat === null || lon === null ? '' : Coherent.call('GET_METAR_BY_LATLON', lat, lon).then(report)))
            .catch((e) => {
                console.error('Metar2: Error while loading a flight category: ' + (e && e.message || JSON.stringify(e)));
                return '';
            })
            .then((raw) => {
                if (request === this.flight_weather_request) showFlightCategory.call(this, role, raw ? parse_metar(raw) : null);
            });
    });
}

// Shows or hides the widget. This must not wait for style(), which Flow does not always call.
function setActive(active) {
    const opened = active && !this.widgetStore.active;
    this.widgetStore.active = active;
    if (opened && this.widgetStore.tab === 'flight') openFlight.call(this);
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
        if (!this.icao && !this.flight) {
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

// Says which station the METAR comes from if it is not the airport's own one: the key of a text and its values, or null
function getStationNotice(station) {
    if (this.airport && this.airport.icao == station) return null;
    return this.airport && this.mode == metar_mode.airport
        ? ['status.otherStation', { ident: this.airport.icao, station }]
        : ['status.positionStation', { station }];
}

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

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
    
    
    showWeatherTab.call(this);
    this.metar = parse_metar(metar_raw.metarString);
    this.metar_string = metar_raw.metarString;
    console.log('Parsed METAR: ' + JSON.stringify(this.metar));
    // Check for live weather
    result.subtext = this.widgetStore.isLiveWeather ? '' : '<p>' + escapeHtml(getPresetWarning.call(this)) + '</p>';
    
    if (this.airport) {
        console.log(`Requested ICAO: ${this.airport.icao}, METAR ICAO: ${metar_raw.icao}`);
    }
    this.notice = getStationNotice.call(this, metar_raw.icao);
    if (this.notice) {
        const [key, values] = this.notice;
        const marked = {};
        Object.keys(values).forEach((name) => { marked[name] = italic(values[name]); });
        result.subtext += '<p>' + t(key, marked) + '</p>';
    }
    showNotice.call(this);
    result.is_note = true;
    if (this.widgetStore.copyMetarToClipboard) {
        this.$api.command.copy_text(metar_raw.metarString);
    }
    
    this.metar_line.innerHTML = metar_raw.metarString;
    
    // Store current ICAO and airport name for info()
    this.icao = this.airport ? this.airport.icao : 'Pos.';
    this.airport_name = this.airport ? this.airport.name : '';
    this.metar_icao =  this.metar.icao;
    loadTaf.call(this);

    result.subtext += '<p>' + metar_raw.metarString + '</p>';
    result.subtext += buildMetarSubtext(this.metar, this.airport, this.widgetStore);

    try {
        if (this.widgetStore.showWidgetAfterMetarFetch) {
            setActive.call(this, true);
        }
        doRender.call(this, this.metar);
    } catch (e) {
        console.error('Metar2: Error during rendering: ' + e);
    }

    if (this.widgetStore.keepOpen) {
        debug_on && console.log('Metar2: Keeping widget open after search');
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

// Shows the METAR and TAF of the airport with the given ICAO code. The result is the one of the search bar.
function loadAirport(icao, result, callback) {
    this.mode = metar_mode.airport;
    this.$api.airports.find_airport_by_icao(guid, icao, (airports) => {
        if (!airports || airports.length == 0) {
            debug_on && console.log('No airport found for ICAO code ' + icao);
            result.subtext = '<p>' + t('status.noAirport', { ident: italic(icao) }) + '</p>';
            result.is_note = true;
            this.notice = ['status.noAirport', { ident: icao }]; // the widget keeps showing the last report
            this.taf_notice = this.notice;
            showNotice.call(this);
            showWeatherTab.call(this);
            callback([result]);
            return;
        }
        debug_on && console.log('Airport found: ' + airports[0].lat + ' - ' + airports[0].lon);
        // debug_on && console.log(JSON.stringify(airports[0], null, 2));
        console.log('Weather: ' + JSON.stringify(this.$api.weather.get_weather()));

        this.airport = airports[0];
        this.$api.weather.find_metar_from_coords(this.airport.lat, this.airport.lon, (metar_callback) => {
            getMETAR.call(this, metar_callback, result, callback);
            return true;
        })
    })
}

// Main search function for Flow Pro
search(prefixes, (query, callback) => {
    let metar2_result = {
        uid: metar2_result_uid,
        label: 'METAR2 &lt;ICAO&gt;',
        subtext: t('search.icao'),
        execute: null
    };
    let metar2_result_current_position = {
        uid: metar2_result_uid + "_current_position",
        label: 'METAR2 .',
        subtext: t('search.position'),
        execute: null
    };
    let metar2_result_airports = {
        uid: metar2_result_uid + "_airports",
        label: 'METAR2 ?',
        subtext: t('search.nearby'),
        execute: null
    };
    let metar2_result_show_hide = {
        uid: metar2_result_uid + "_show_hide",
        label: 'Metar2 +|-|*',
        subtext: t('search.showHide'),
        execute: null
    };
    
    let metar2_result_flight = {
        uid: metar2_result_uid + "_flight",
        label: 'METAR2 sb',
        subtext: 'SimBrief: ' + t('button.loadPlan'),
        execute: null
    };
    let metar2_result_pilot_id = {
        uid: metar2_result_uid + "_pilot_id",
        label: 'METAR2 id &lt;Pilot ID&gt;',
        subtext: t('flight.enterPilotId'),
        execute: null
    };

    // test if any query is given
    if (!query) { 
        return; 
    }

    // test if query has sufficient parameters
    let data = query.toLowerCase().split(' ');
    if (data.length == 1 || !data[1] ) {
        callback([metar2_result, metar2_result_current_position, metar2_result_airports, metar2_result_flight, metar2_result_pilot_id, metar2_result_show_hide]);
        return;
    }
    
    if (['-', '+', '*'].indexOf(data[1]) > -1) {
        metar2_result_show_hide.execute = () => {
            setActive.call(this, data[1] === '*' ? !this.widgetStore.active : data[1] === '+');
            this.$api.datastore.export(this.widgetStore);
        }
        callback([metar2_result_show_hide]);
        return true;
    }

    const showFlight = () => {
        selectTab.call(this, 'flight');
        if (this.widgetStore.pilotId) loadFlight.call(this);
        setActive.call(this, true);
        openFlight.call(this);
        this.$api.datastore.export(this.widgetStore);
    };
    if (data[1] == 'sb') {
        metar2_result_flight.execute = showFlight;
        callback([metar2_result_flight]);
        return true;
    }

    if (data[1] == 'id') {
        if (/^\d+$/.test(data[2] || '')) {
            metar2_result_pilot_id.label = 'METAR2 id ' + data[2];
            metar2_result_pilot_id.execute = () => {
                setPilotId.call(this, data[2]);
                defineSettings(); // shows the new value there as well
                showFlight();
            };
        } else if (data[2]) {
            metar2_result_pilot_id.subtext = t('status.invalidPilotId');
        }
        callback([metar2_result_pilot_id]);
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
                metar2_result_airports.subtext = '<p>' + t('status.noNearby', { length: this.widgetStore.minRwyLengthFt }) + '</p>';
                results.push(metar2_result_airports);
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
                    uid: metar2_result_uid + '_airport_' + airport.icao,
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
                            getMETAR.call(this, metar_callback, metar2_result_airports, callback);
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
        callback([metar2_result_airports]);
        return true;
    }

    if (data[1] == '.') {
        metar2_result_current_position = {
            uid: metar2_result_uid,
            label: 'METAR2 .',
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
                            getMETAR.call(this, metar_callback, metar2_result_current_position, callback);
                            return true;
                        });
                    }, (callback_removed) => {
                    }, (callback_failed) => {
                        console.error('Failed from aircraft position: ' + JSON.stringify(callback_failed));
                    },
                    true);
            }
        }
        callback([metar2_result_current_position]);
        return true;
    }
    
    let icao = data[1].toUpperCase();
    if (icao == '' || icao.length < 3) {
        metar2_result.label = 'METAR2 ' + data[1];
        is_note = false;
        callback([metar2_result]);
        return;
    }

    // Try to find airport name for given ICAO code and append to label
    this.$api.airports.find_airport_by_icao(guid, data[1], (airports) => {
        if (airports && airports.length > 0) {
            metar2_result.label += ` (${airports[0].name}${airports[0].iata? ' / '+airports[0].iata : ''})`;
            callback([metar2_result]);
        }
    });
    
    metar2_result = {
        uid: metar2_result_uid,
        label: 'METAR2 ' + data[1],
        subtext: t('search.icao'),
        execute: () => {
            console.log('Executing METAR2 for ' + icao);
            loadAirport.call(this, icao, metar2_result, callback);
            return true;
        }
    };
    
    callback([metar2_result]);
    return true;
});

// Executed when the tile in the wheel is hovered or selected
// Shows the ICAO and airport name in the tile info area
info(() => {
    if (!this.icao) { return "Metar2"; }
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
        if (this.icao || this.flight) {
            return 'armed';
        } else {
            return null;
        }
    }
})

// Size of the canvas in CSS pixels, see code.css
const canvasWidth = 500;
const canvasHeight = 260;

// Cloud layers, taken over from the EFB app METAR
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

// Map of the runways, taken over from the EFB app METAR: true positions, directions and lengths,
// scaled to fit into a square with north up.
const mapSize = 240; // edge length of the square
// Flow has no "Roboto-Bold". The fonts after it are for Asian languages; the Japanese one (Meiryobui) also has many
// Chinese characters but not all of them, so for Chinese its own font comes first.
const fontFamily = () => document.documentElement.lang === 'zh-CN'
    ? 'Roboto-Regular, NotoSansSC, Meiryobui, Malgun, Arial, sans-serif'
    : 'Roboto-Regular, Meiryobui, NotoSansSC, Malgun, Arial, sans-serif';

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
    ctx.font = `bold ${size}px ${fontFamily()}`;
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

/** `x` and `y` are the upper left corner of the square. Runways in `planned` get a white frame, their designation a white box. */
function drawRunways(ctx, x, y, strips, planned) {
    const isPlanned = (label) => planned.indexOf(label.text) >= 0;
    ctx.save();
    ctx.translate(x, y);
    // A thin edge sets the dark surfaces off from the background.
    for (const { start, end, width, labels } of strips) {
        const framed = labels.some(isPlanned);
        drawLine(ctx, start.x, start.y, end.x, end.y, framed ? '#ffffff' : '#a5b5a5', width + (framed ? 5 : 1.5));
    }
    for (const { start, end, width, surface } of strips) {
        drawLine(ctx, start.x, start.y, end.x, end.y, SURFACE_COLORS[surface] || '#777', width);
    }
    for (const { labels } of strips) {
        for (const label of labels) {
            if (isPlanned(label)) {
                const width = label.text.length * RUNWAY_LABEL_SIZE * 0.62 + 5;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(label.x - width / 2, label.y - RUNWAY_LABEL_SIZE / 2 - 2, width, RUNWAY_LABEL_SIZE + 3);
            }
            drawText(ctx, label.text, label.x, label.y, RUNWAY_LABEL_SIZE, isPlanned(label) ? '#000000' : '#ffffff');
        }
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

// Wind, taken over from the EFB app METAR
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

// Plain text for the coded groups of a METAR, taken over from the EFB app METAR.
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

// Cloud layer with the height first, for a list of layers: "1000 ft: Broken clouds (5-7/8), towering cumulus"
function describeLayer({ code, type, height }) {
    if (code === 'VV') return capitalize(t('cloud.VV', { height }));
    const clouds = t(code === '///' ? 'cloud.unknownAmount' : 'cloud.' + code);
    return (height === null ? capitalize(t('cloud.atUnknown', { clouds })) : height + ' ft: ' + capitalize(clouds))
        + (type ? ', ' + t('cloud.' + type) : '');
}

// Weather of a TAF such as ['-RA', 'BR'] in words; unknown groups are shown as they are
function describeWeatherGroups(groups) {
    return groups.map((group) => hasText('fixed.' + group) ? t('fixed.' + group) : describeCondition(group) || group).join(', ');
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
// taken over from the EFB app METAR. Source: FAA-H-8083-28A, Aviation Weather Handbook, 24.4.3.12 to 24.4.3.14.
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
function getDetails(metar, airport, widgetStore, planned) {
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
    if (planned.length > 0) rows.push([t('label.plannedRunway'), planned.join(', ')]);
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
        row_el.className = 'metar2-row';
        ['metar2-label', 'metar2-value'].forEach((className, index) => {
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

// The runways of the shown airport in the flight plan
function getPlannedRunways() {
    return this.flight && this.airport ? plannedRunways(this.flight, this.airport.icao) : [];
}

// Fills the details table. Its buttons show the current setting and switch to the other one.
function renderDetails() {
    const { tempInCelsius, qnhInHpa, showDA } = this.widgetStore;
    fillTable(this.details_el.querySelector('.metar2-table'), getDetails(this.metar, this.airport, this.widgetStore, getPlannedRunways.call(this)));
    this.details_el.querySelector('#Ape42_metar2_temp_unit').textContent = tempInCelsius ? '°C' : '°F';
    this.details_el.querySelector('#Ape42_metar2_qnh_unit').textContent = qnhInHpa ? 'hPa' : 'inHg';
    this.details_el.querySelector('#Ape42_metar2_da').textContent = t(showDA ? 'button.densityAltitudeOn' : 'button.densityAltitudeOff');
}

// Fills the METAR section with the explanation of the report
function fillMetarSection(section, metarString) {
    const { observed, supplementary } = describeMetar(metarString);
    const content = section.querySelector('.metar2-content');
    content.innerHTML = '';
    const appendGroup = (title, rows) => {
        if (rows.length === 0) return;
        const heading = document.createElement('div');
        heading.className = 'metar2-heading';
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
    this.host_el.querySelector('#Ape42_metar2_airport_name').textContent = name;
    showBadge(this.host_el.querySelector('#Ape42_metar2_flight_category'), getFlightCategory(this.metar));
    showBadge(this.host_el.querySelector('#Ape42_metar2_colour_state'), getColourState(this.metar));

    fillMetarSection(this.metar_el, this.metar_string);
    renderDetails.call(this);
    const frequencies = getFrequencies(airport);
    fillTable(this.frequencies_el.querySelector('.metar2-content'), frequencies);
    this.frequencies_el.style.display = '';
    if (frequencies.length > 0) {
        this.frequencies_el.classList.remove('empty');
    } else {
        this.frequencies_el.classList.add('empty');
    }
}

function createElement(className, text = '') {
    const el = document.createElement('div');
    el.className = className;
    el.textContent = text;
    return el;
}

// Shows one of the tabs 'metar', 'taf' and 'flight'
function selectTab(tab) {
    this.widgetStore.tab = tab;
    if (tab !== 'flight') this.weather_tab = tab;
    if (!this.host_el) return;
    // The flight plan has several airports, so the name of the shown one would be misleading there
    if (tab === 'flight') {
        this.host_el.classList.add('shows_flight');
    } else {
        this.host_el.classList.remove('shows_flight');
    }
    ['metar', 'taf', 'flight'].forEach((name) => {
        ['#Ape42_metar2_tab_' + name, '#Ape42_metar2_' + name + '_page'].forEach((selector) => {
            const { classList } = this.host_el.querySelector(selector);
            if (name === tab) {
                classList.add('active');
            } else {
                classList.remove('active');
            }
        });
    });
}

// Leaves the flight plan when the weather of an airport is requested
function showWeatherTab() {
    if (this.widgetStore.tab === 'flight') selectTab.call(this, this.weather_tab);
}

const DAY_MS = 24 * 3600 * 1000;
const dayNumber = (date) => Math.floor(date.getTime() / DAY_MS);

// Time such as "14:00". The end of a day is 24:00 if it is the end of a time span that began before.
function clockText(date, from) {
    const time = pad2(date.getUTCHours()) + ':' + pad2(date.getUTCMinutes());
    return from && time === '00:00' && dayNumber(date) === dayNumber(from) + 1 ? '24:00' : time;
}

// Time span such as "06:00 - 24:00" or "18:00 - 12:00 (29)"
function timeSpan(from, to) {
    const end = clockText(to, from);
    const isOtherDay = end !== '24:00' && dayNumber(to) !== dayNumber(from);
    return clockText(from) + ' - ' + end + (isOtherDay ? ' (' + to.getUTCDate() + ')' : '');
}

const dayTimeText = (date) => t('value.observed', { time: clockText(date) + 'Z', day: date.getUTCDate() });

// Fills the tab with the TAF
function renderTaf() {
    if (!this.taf_el) return;
    const now = new Date();
    this.taf_minute = Math.floor(now.getTime() / 60000);
    if (this.taf && isExpired(this.taf, now)) {
        this.taf = null;
        this.taf_notice = ['status.noTaf'];
        showNotice.call(this);
    }
    const taf = this.taf;
    const content = this.taf_el.querySelector('.metar2-scroll');
    const { scrollTop } = content;
    content.innerHTML = '';
    this.taf_el.querySelector('.metar2-validity').textContent = taf
        ? t('label.issued') + ': ' + dayTimeText(taf.issued) + ', ' + t('label.valid') + ': ' + dayTimeText(taf.to)
        : '';

    // Many TAFs have no temperatures, so there would be nothing to convert
    const { tempInCelsius } = this.widgetStore;
    const unitButton = this.taf_el.querySelector('#Ape42_metar2_taf_temp_unit');
    unitButton.textContent = tempInCelsius ? '°C' : '°F';
    unitButton.style.display = taf && taf.maxima.length + taf.minima.length > 0 ? '' : 'none';
    if (!taf) return;

    // Each change begins a line, as in printed TAFs
    content.appendChild(createElement('metar2-raw', taf.raw.trim()
        .replace(/\s+(?=(FM\d{6}|BECMG|INTER|PROB\d\d|TEMPO)\b)/g, '\n').replace(/(PROB\d\d)\n/g, '$1 ')));

    const temperatures = (list) => list.map(({ tempC, time }) =>
        (tempInCelsius ? tempC + '°C' : Math.round(celsius2fahrenheit(tempC)) + '°F') + ', ' + dayTimeText(time)).join('; ');
    const extremes = [];
    if (taf.maxima.length > 0) extremes.push([t('label.tempMax'), temperatures(taf.maxima)]);
    if (taf.minima.length > 0) extremes.push([t('label.tempMin'), temperatures(taf.minima)]);
    appendRows(content.appendChild(createElement('metar2-temperatures')), extremes);

    const { flight, airport } = this;
    const isDestination = flight && airport && this.mode === metar_mode.airport && airport.icao === flight.destination.ident;
    const arrival = isDestination ? flight.destination.time : null;

    let day = -1;
    for (const period of taf.periods) {
        if (dayNumber(period.from) !== day) {
            day = dayNumber(period.from);
            const key = ['taf.today', 'taf.tomorrow'][day - dayNumber(now)] || 'taf.day';
            content.appendChild(createElement('metar2-heading', t(key, { day: period.from.getUTCDate() })));
        }
        content.appendChild(createPeriod(period, now, arrival));
    }
    content.scrollTop = scrollTop;
}

function createPeriod(period, now, arrival) {
    const { from, to, changeUntil, conditions, category } = period;
    const { wind, visibility, weather, clouds, noClouds, shear } = conditions;
    const current = isCurrent(period, now);
    const el = createElement('metar2-period' + (period.prevailing ? '' : ' deviation') + (current ? ' current' : ''));

    const header = el.appendChild(createElement('metar2-period-header'));
    header.appendChild(createElement('metar2-period-time', timeSpan(from, to)));
    if (current) header.appendChild(createElement('metar2-now', t('taf.now')));
    if (arrival && isCurrent(period, arrival)) {
        header.appendChild(createElement('metar2-arrival', t('taf.arrival', { time: clockText(arrival) + 'Z' })));
    }
    const kind = [
        period.probability === null ? '' : t('taf.probability', { probability: period.probability }),
        period.temporary ? t('taf.temporary') : '',
        changeUntil && now < changeUntil ? t('taf.changing', { time: clockText(changeUntil, from) }) : '',
    ].filter(Boolean);
    // Next to the arrival there is not enough space for a long text, so it gets a line of its own
    const kindText = capitalize(kind.join(', '));
    const hasArrival = header.querySelector('.metar2-arrival') !== null;
    header.appendChild(createElement('metar2-period-kind', hasArrival ? '' : kindText));
    if (category) showBadge(header.appendChild(createElement('metar2-badge')), category);
    if (hasArrival && kindText) el.appendChild(createElement('metar2-period-kind own-line', kindText));

    const values = [];
    if (wind) values.push([t('label.wind'), capitalize(formatWind(wind))]);
    if (visibility) values.push([t('label.visibility'), formatVisibility(visibility)]);
    appendRows(el.appendChild(createElement('metar2-values')), values);

    // These can be long, so they get the full width
    const lines = [];
    if (weather && weather.length > 0) lines.push([t('label.conditions'), capitalize(describeWeatherGroups(weather))]);
    if (shear) lines.push([t('label.windShear'), t('value.windShear', { wind: formatWind(shear.wind), height: shear.height })]);
    const layers = (clouds || []).map(describeLayer);
    if (layers.length === 0 && noClouds) layers.push(capitalize(t('fixed.' + noClouds)));
    layers.forEach((text, i) => lines.push([i > 0 ? '' : t('label.clouds'), text])); // only the first one has the label
    appendRows(el.appendChild(createElement('metar2-lines')), lines);
    return el;
}

const setVisible = (el, visible) => { el.style.display = visible ? '' : 'none'; };

// Date and time such as "2026-12-28 09:43Z"
const dateTimeText = (date) => [date.getUTCFullYear(), pad2(date.getUTCMonth() + 1), pad2(date.getUTCDate())].join('-') + ' ' + clockText(date) + 'Z';

// Fills the tab with the flight plan, or with how to enter the Pilot ID
function renderFlight() {
    if (!this.flight_el) return;
    const { flight, entering_pilot_id: entering } = this;
    const find = (selector) => this.flight_el.querySelector(selector);
    setVisible(find('.metar2-pilot-id'), entering);
    setVisible(find('.metar2-plan'), !entering && flight);
    setVisible(find('#Ape42_metar2_load_plan'), !entering);
    setVisible(find('#Ape42_metar2_change_pilot_id'), !entering);
    setVisible(find('#Ape42_metar2_delete_pilot_id'), entering && this.widgetStore.pilotId);
    find('#Ape42_metar2_load_plan').textContent = t('button.loadPlan');
    find('#Ape42_metar2_change_pilot_id').textContent = t('button.changePilotId');
    find('#Ape42_metar2_delete_pilot_id').textContent = t('button.deletePilotId');
    find('.metar2-pilot-id-text').textContent = t('flight.enterPilotId');
    find('.metar2-flight-title').textContent = flight && !entering && flight.created
        ? t('label.created') + ': ' + dateTimeText(flight.created)
        : 'SimBrief';
    if (!flight) return;

    FLIGHT_ROLES.forEach((role) => {
        const airport = flight[role];
        const row = find('#Ape42_metar2_' + role);
        setVisible(row, airport);
        if (!airport) return;
        row.querySelector('.metar2-label').textContent = t('label.' + role);
        row.querySelector('.metar2-button').textContent = airport.ident;
        row.querySelector('.metar2-value').textContent = [
            airport.name, airport.runway && 'RWY ' + airport.runway, airport.time && clockText(airport.time) + 'Z',
        ].filter(Boolean).join(', ');
    });
    showFlightWarning.call(this);

    const { durationMinutes: minutes } = flight;
    const labelled = (rows) => rows.filter(([, value]) => value).map(([key, value]) => [t(key), value]);
    fillTable(find('.metar2-flight-values'), labelled([
        ['label.flight', flight.callsign],
        ['label.aircraft', flight.aircraft],
        ['label.distance', flight.distanceNm && flight.distanceNm + ' NM'],
        ['label.flightTime', minutes && Math.floor(minutes / 60) + ':' + pad2(minutes % 60) + ' h'],
        ['label.cruise', flight.cruiseFt && flight.cruiseFt + ' ft'],
        ['label.blockFuel', flight.fuel],
    ]));
    fillTable(find('.metar2-flight-route'), labelled([['label.route', flight.route]]));
    // Required by https://navigraph.com/legal/brand-guidelines, close to the content
    find('.metar2-attribution').textContent = 'Copyright © ' + new Date().getFullYear() + ' SimBrief / Navigraph';
}

function showFlightWarning() {
    if (!this.flight_el || !this.flight) return;
    const now = new Date();
    this.flight_minute = Math.floor(now.getTime() / 60000);
    const { time } = this.flight.origin;
    const airborne = !this.$api.variables.get('A:SIM ON GROUND', 'Bool');
    const outdated = time !== null && isOutdated(this.flight, now, airborne);
    const warning = this.flight_el.querySelector('.metar2-flight-warning');
    warning.textContent = outdated ? t('warning.oldPlan', { departure: dateTimeText(time) }) : '';
    setVisible(warning, outdated);
}

// Shows the flight category next to an airport of the flight plan, and the station if it is not the airport itself
function showFlightCategory(role, metar) {
    if (!this.flight_el) return;
    const row = this.flight_el.querySelector('#Ape42_metar2_' + role);
    const badge = row.querySelector('.metar2-badge');
    row.querySelector('.metar2-station').textContent = metar && metar.icao !== this.flight[role].ident ? metar.icao : '';
    setVisible(badge, metar);
    if (metar) showBadge(badge, getFlightCategory(metar));
}

function doRender() {
    if (!this.ctx) {
        console.error('Metar2: No canvas context for rendering');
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
        drawRunways(this.ctx, left, top, strips, getPlannedRunways.call(this));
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
// The widget is moved with the title bar and the report only (data-dragarea), so a click here can't move it by accident.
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
        ['#Ape42_metar2_tab_metar', () => selectTab.call(this, 'metar')],
        ['#Ape42_metar2_tab_taf', () => selectTab.call(this, 'taf')],
        ['#Ape42_metar2_tab_flight', () => {
            selectTab.call(this, 'flight');
            openFlight.call(this);
        }],
        ['#Ape42_metar2_load_plan', () => loadFlight.call(this)],
        ['#Ape42_metar2_change_pilot_id', () => {
            this.entering_pilot_id = true;
            renderFlight.call(this);
        }],
        ['#Ape42_metar2_delete_pilot_id', () => {
            setPilotId.call(this, '');
            defineSettings();
        }],
        ...FLIGHT_ROLES.map((role) => ['#Ape42_metar2_' + role + ' .metar2-button', () => {
            const { ident } = this.flight[role];
            loadAirport.call(this, ident, { uid: metar2_result_uid, label: 'METAR2 ' + ident, subtext: '' }, () => {});
        }]),
        ['#Ape42_metar2_taf_temp_unit', () => switchSetting('tempInCelsius')],
        ['#Ape42_metar2_close', () => setActive.call(this, false)],
        ['#Ape42_metar2_hud', () => setHud.call(this, !this.widgetStore.hud)],
        ['#Ape42_metar2_temp_unit', () => switchSetting('tempInCelsius')],
        ['#Ape42_metar2_qnh_unit', () => switchSetting('qnhInHpa')],
        ['#Ape42_metar2_da', () => switchSetting('showDA')],
        ['#Ape42_metar2_metar_toggle', () => toggleSection(this.metar_el, 'metarOpen')],
        ['#Ape42_metar2_details .metar2-header', () => toggleSection(this.details_el, 'detailsOpen')],
        ['#Ape42_metar2_frequencies .metar2-header', () => {
            if (!this.frequencies_el.classList.contains('empty')) toggleSection(this.frequencies_el, 'frequenciesOpen');
        }],
    ].map(([selector, action]) => ({ element: this.host_el.querySelector(selector), action }));

    // Flow doesn't always deliver the clicked element as e.target, so find it by coordinates
    const findControl = (e) => controls.find(({ element }) => {
        const r = element.getBoundingClientRect();
        return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });

    // The mouse must go down and up on the same control, so moving the widget never triggers one
    let pressed;
    const onMouseDown = (e) => {
        pressed = findControl(e);
    };
    const onClick = (e) => {
        if (!pressed || findControl(e) !== pressed) return;
        pressed.action();
        this.$api.datastore.export(this.widgetStore);
    };

    // Flow can call html_created() again for the same element, for example after the code was reloaded.
    // With the old listeners still in place, every click would count twice and undo itself.
    const el = this.host_el;
    if (el.removeClicks) el.removeClicks();
    el.addEventListener('mousedown', onMouseDown, true);
    el.addEventListener('click', onClick);
    el.removeClicks = () => {
        el.removeEventListener('mousedown', onMouseDown, true);
        el.removeEventListener('click', onClick);
    };
}

html_created(el => {
    this.host_el = el.querySelector('#Ape42_metar2');
    this.canvas = el.querySelector('#Ape42_metar2_canvas');
    this.metar_line = el.querySelector('#Ape42_metar2_container');
    this.metar_el = el.querySelector('#Ape42_metar2_metar');
    this.details_el = el.querySelector('#Ape42_metar2_details');
    this.frequencies_el = el.querySelector('#Ape42_metar2_frequencies');
    this.taf_el = el.querySelector('#Ape42_metar2_taf_page');
    this.flight_el = el.querySelector('#Ape42_metar2_flight_page');
    el.querySelector('#Ape42_metar2_version').textContent = 'v' + VERSION;

    showLiveWeather.call(this, this.widgetStore.isLiveWeather);
    setSectionOpen(this.metar_el, this.widgetStore.metarOpen);
    setSectionOpen(this.details_el, this.widgetStore.detailsOpen);
    setSectionOpen(this.frequencies_el, this.widgetStore.frequenciesOpen);
    this.frequencies_el.style.display = 'none'; // until an airport is loaded
    selectTab.call(this, this.widgetStore.tab);
    FLIGHT_ROLES.forEach((role) => showFlightCategory.call(this, role, null));
    applyLanguage.call(this);
    setHud.call(this, this.widgetStore.hud);
    initClicks.call(this);

    if (!this.canvas) {
        console.error('Metar2: Canvas not found');
        return;
    }
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
        console.error('Metar2: Canvas context not found');
        return;
    }

    // HiDPI scaling
    try {
        const dpr = this.host_el.devicePixelRatio || 1;
        this.canvas.width = Math.round(canvasWidth * dpr);
        this.canvas.height = Math.round(canvasHeight * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        debug_on && console.log(`Metar2: Set HiDPI scaling with DPR=${dpr}`);
    } catch (e) {
        debug_on && console.error('Metar2: Error setting HiDPI scaling: ' + e);
    }

    debug_on && console.log('Metar2: Canvas context initialized');
    doRender.call(this);
});