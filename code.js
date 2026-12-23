// Version 1.10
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
};
this.$api.datastore.import(this.widgetStore);
this.widgetStore.active = false; // Always start hidden — METAR data is not persisted between sessions

// Settings definition. Flow copies the values, so it is repeated when a button of the widget changes one.
const defineSettings = () => settings_define({
    tempInCelsius: {
        label: 'Temperature in °C',
        type: 'checkbox',
        description: 'Choose temperature units: C or F',
        value: this.widgetStore.tempInCelsius,
        changed: (value) => {
            applySetting.call(this, 'tempInCelsius', value);
        }
    },
    qnhInHpa: {
        label: 'QNH in hPa',
        type: 'checkbox',
        description: 'Choose QNH units: hPa or inHg',
        value: this.widgetStore.qnhInHpa,
        changed: (value) => {
            applySetting.call(this, 'qnhInHpa', value);
        }
    },
    showDA: {
        label: 'Show Density Altitude',
        type: 'checkbox',
        description: 'Show density altitude on the widget',
        value: this.widgetStore.showDA,
        changed: (value) => {
            applySetting.call(this, 'showDA', value);
        }
    },
    minRwyLengthFt: {
        label: 'Minimum Runway Length (ft)',
        type: 'text',
        description: 'Minimum length of runways to consider when listing nearby airports (in feet). Set to 0 to disable filtering. Accepts 0 to 5000 ft.',
        value: this.widgetStore.minRwyLengthFt,
        changed: (value) => {
            // Clamp value between 0 and 5000
            this.widgetStore.minRwyLengthFt = isNaN(parseInt(value)) ? 0 : Math.max(0, Math.min(parseInt(value, 10), 5000));
            this.$api.datastore.export(this.widgetStore);
            debug_on && console.log('Setting minRwyLengthFt to ' + this.widgetStore.minRwyLengthFt);
        }
    },
    maxAirportCount: {
        label: 'Maximum Airport Count',
        type: 'text',
        description: 'Maximum number of nearby airports to list when searching for nearby airports. Accepts 2 to 10.',
        value: this.widgetStore.maxAirportCount,
        changed: (value) => {
            // Clamp value between 2 and 10
            this.widgetStore.maxAirportCount = isNaN(parseInt(value)) ? 10 : Math.max(2, Math.min(parseInt(value, 10), 10));
            this.$api.datastore.export(this.widgetStore);
            debug_on && console.log('Setting maxAirportCount to ' + this.widgetStore.maxAirportCount);
        }
    },
    copyMetarToClipboard: {
        label: 'Copy METAR',
        type: 'checkbox',
        description: 'If enabled, the METAR string will be copied to clipboard when the widget is executed.',
        value: this.widgetStore.copyMetarToClipboard,
        changed: (value) => {
            this.widgetStore.copyMetarToClipboard = value;
            this.$api.datastore.export(this.widgetStore);
        }
    },
    keepOpen: {
        label: 'Keep Otto',
        type: 'checkbox',
        description: 'If enabled, the search bar remain open after executing a search, displaying the METAR information.',
        value: this.widgetStore.keepOpen,
        changed: (value) => {
            this.widgetStore.keepOpen = value;
            this.$api.datastore.export(this.widgetStore);
        }
    },
    showWidgetAfterMetarFetch: {
        label: 'Show widget',
        type: 'checkbox',
        description: 'If enabled, the widget will be shown automatically after fetching METAR data.',
        value: this.widgetStore.showWidgetAfterMetarFetch,
        changed: (value) => {
            this.widgetStore.showWidgetAfterMetarFetch = value;
            this.$api.datastore.export(this.widgetStore);
        }
    }
});
defineSettings();

// Saves a setting of the details table and shows the result
function applySetting(setting, value) {
    this.widgetStore[setting] = value;
    this.$api.datastore.export(this.widgetStore);
    if (this.metar && this.details_el) renderDetails.call(this);
}

// Check for live Weather and add/remove class for metar bar in widget.
loop_1hz(() => {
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

// METAR parsing function
function parse_metar(metar) {
    // Example METAR: KJFK 121651Z 18015G25KT 10SM FEW020 SCT250 30/22 A2992 RMK AO2 SLP134 T03000217

    metar = metar.replace(/^METAR\S*?\s/, '').replace(/(\s)(\d)\s(\d)\/(\d)(SM)/, function (all, a, b, c, d, e) {
      return a + (Number(b) * Number(d) + Number(c)) + '/' + d + e;});

    let metar_parts = metar.split(' ');

    let mode = 0, match;
    let metar_data = {};
    metar_data.clouds = [];
    metar_data.conditions = [];
    for (let i = 0; i < metar_parts.length; i++) {
        // Preconditions for missing parts
        if (mode < 3 && metar_parts[i].match(/^(\d+)(?:\/(\d+))?(SM)?$/)) { // /^[0-9]{2}\/[0-9]{2}$/
            mode = 3; // no wind reported, skipping to visibility
            // console.log('No wind reported');
        }
        if (mode < 5 && metar_parts[i].match(/^(FEW|SCT|BKN|OVC|VV|\/{3}(\d{3}|\/{3})(CB|TCU)$)/)) {
            mode = 5; // no visibility or conditions reported, skipping to clouds
            // console.log('No visibility reported');
        }
        if (mode < 6 && metar_parts[i].match(/(^(M?\d+)\/(M?\d+)$)|(^\/\/\/\/\/$)/)) {
            mode = 6; // end of clouds, skipping to temperature
            // console.log('End of cloud report');
        }
        // console.log(`metar_parts[${i}] = ${metar_parts[i]}, mode = ${mode}`);
        switch (mode) {
            case 0:
                // ICAO code
                metar_data.icao = metar_parts[i];
                mode = 1;
                break;
            case 1:
                // Day & Time
                match = metar_parts[i].match(/^(\d\d)(\d\d)(\d\d)Z$/);
                if (match) {
                    let now = new Date();
                    metar_data.time = new Date(Date.parse(`${now.getUTCFullYear()}-${pad2(now.getUTCMonth()+1)}-${match[1]}T${match[2]}:${match[3]}:00Z`));
                    // console.log(`xMETAR: metar_data.time: ${metar_data.time.toUTCString()}`);
                    mode = 2;
                } else {
                    // console.error(`xMETAR: Failed parsing date '${metar_parts[i]}'`);
                }
                break;
            case 2:
                // Wind, skipt AUTO if present
                if (metar_parts[i] != 'AUTO') {
                    match = metar_parts[i].match(/^(\d\d\d|VRB)P?(\d+)(?:GP?(\d+))?(KT|MPS|KMH)/);
                    if (match) {
                        metar_data.wind = {};
                        metar_data.wind.degrees = match[1] === "VRB" ? "VRB" : Number(match[1]);
                        metar_data.wind.speed = toKnots(match[2], match[4]);
                        metar_data.wind.gusts = match[3] ? toKnots(match[3], match[4]) : null;

                        if (metar_parts[i+1] && metar_parts[i+1] !== "CAVOK" && metar_parts[i+1].indexOf("V", 0) >= 0) {
                            const match2 = metar_parts[i+1].match(/^(\d\d\d)V(\d\d\d)/);
                            if (match2) {
                                metar_data.wind.from = Number(match2[1]);
                                metar_data.wind.to = Number(match2[2]);
                                i += 1;
                            }
                        }

                        mode = 3;
                    } else {
                        debug_on && console.log(`xMETAR: No wind info found in '${metar_parts[i]}'`);
                    }
                }
                break;
            case 3:
                // Visibility
                match = metar_parts[i].match(/^(\d+)(?:\/(\d+))?(SM)?$/);
                metar_data.visibility = {};
                if (metar_parts[i] === "CAVOK" || metar_parts[i] === "CLR") {
                    metar_data.visibility.source = "CAVOK";
                    metar_data.visibility.m = 9999;
                    metar_data.visibility.sm = 10;
                    mode = 5; // no clouds & no conditions reported
                } else if (match) {
                    if (match[3]) { // unit is SM
                        metar_data.visibility.source = "SM";
                        if (match[2]) { // visibility contains a fraction
                            metar_data.visibility.sm = Number(match[1])/Number(match[2]);
                            metar_data.visibility.sm_original = match[0];
                            // TODO: if you want to keep the string format
                            var whole = Math.floor(match[1] / match[2]);
                            var part = match[1] % match[2];
                            metar_data.visibility.sm_original = "" + (whole == 0 ? "" : whole + " ") + part + "/" + match[2];
                        } else { // visibility contains a whole number.
                            metar_data.visibility.sm = Number(match[1]);
                        }

                        metar_data.visibility.m = Math.ceil(miles2meters(metar_data.visibility.sm));
                    } else { // no unit -> meters
                        metar_data.visibility.source = "m";
                        metar_data.visibility.m = Number(match[1]);
                        metar_data.visibility.sm = metar_data.visibility.m == 9999 ? 10 : meters2miles(metar_data.visibility.m);
                    }
                    mode = 4;
                } else {
                    debug_on && console.log("No vis match");
                }
                break;
            case 4:
                // Conditions
                if (/^[+-]?TS/.test(metar_parts[i])) metar_data.thunderstorm = true;
                match = metar_parts[i].match(/^(\+|-|VC|RE)?([A-Z][A-Z])([A-Z][A-Z])?([A-Z][A-Z])?$/);
                if (match) {
                    // console.log(`Condition match: ${match}`);
                    match
                        .filter((m, index) => {
                            return index !== 0 && m;
                        })
                        .forEach((m) => {
                            metar_data.conditions.push({ code: m });
                        });
                    // may occur multiple times
                }
                break;
            case 5:
                // Clouds
                // Amount or height may be missing ("BKN///CB", "//////CB"), which only matters for these cloud types
                match = metar_parts[i].match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?/)
                    || metar_parts[i].match(/^(FEW|SCT|BKN|OVC|\/{3})(\d{3}|\/{3})(CB|TCU)$/);
                if (match) {
                    debug_on && console.log(`xMETAR: Cloud match: ${match[1]} at ${match[2]}00 ft`);
                    const layer = { code: match[1], height: match[2] === '///' ? null : Number(match[2]) * 100 };
                    if (match[3]) layer.type = match[3];
                    metar_data.clouds.push(layer);
                    // may occur multiple times
                }
                break;
            case 6:
                // Temperature
                match = metar_parts[i].match(/^(M?\d+)\/(M?\d+)$/);
                if (match) {
                    metar_data.temp = { temp: {}, dew: {} };
                    // console.log(`xMETAR: Temperature match: ${match[1]} / ${match[2]}`);
                    match[1] = Number(match[1].replace('M', '-'));
                    match[2] = Number(match[2].replace('M', '-'));
                    metar_data.temp.temp.c = match[1];
                    metar_data.temp.dew.c = match[2];
                    metar_data.temp.temp.f = celsius2fahrenheit(match[1]);
                    metar_data.temp.dew.f = celsius2fahrenheit(match[2]);
                    mode = 7;
                }
                break;
            case 7:
                // Pressure
                match = metar_parts[i].match(/^(Q|A)(\d+)/);
                if (match) {
                    metar_data.press = {};
                    if (match[1] === "Q") {
                        metar_data.press.hpa = Number(match[2]);
                        metar_data.press.inhg = Math.round(hpa2inhg(Number(match[2])) * 100) / 100;
                    } else {
                        metar_data.press.hpa = Math.round(inhg2hpa(Number(match[2]) / 100));
                        metar_data.press.inhg = Number(match[2]) / 100;
                    }
                    mode = 8;
                }
                break;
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
    result.subtext = this.widgetStore.isLiveWeather ? '' : '<p>WARNING: Weather preset is active.</p>';
    
    if (this.airport) {
        console.log(`Requested ICAO: ${this.airport.icao}, METAR ICAO: ${metar_raw.icao}`);
        if (this.mode == metar_mode.airport && this.airport.icao != metar_raw.icao) {
            result.subtext += '<p>No METAR for <i>' + this.airport.icao + '</i> using <i>' + metar_raw.icao + '</i></p>';
        } else if (this.airport.icao != metar_raw.icao) {
            result.subtext += '<p>METAR for current position using <i>' + metar_raw.icao + '</i></p>';
        }
    }
    if (!this.airport) {
        result.subtext = '<p>METAR for current position using <i>' + metar_raw.icao + '</i></p>';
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
    html += '<p>Station: ' + metar.icao + (airportName ? ' – ' + airportName : '') + '</p>';

    if (metar.time) {
        const day        = pad2(metar.time.getUTCDate());
        const hours      = pad2(metar.time.getUTCHours());
        const mins       = pad2(metar.time.getUTCMinutes());
        const localHours = pad2(metar.time.getHours());
        const localMins  = pad2(metar.time.getMinutes());
        html += '<p>Time: Day ' + day + ', ' + hours + ':' + mins + 'Z (' + localHours + ':' + localMins + ' local)</p>';
    }

    if (metar.wind) {
        const w = metar.wind;
        let windStr;
        if (w.speed === 0 && !w.gusts) {
            windStr = 'Calm';
        } else if (w.degrees === 'VRB') {
            windStr = 'Variable at ' + w.speed + 'kt';
        } else {
            windStr = w.degrees + '° at ' + w.speed + 'kt';
        }
        if (w.gusts) windStr += ', gusting ' + w.gusts + 'kt';
        if (w.from && w.to) windStr += ' (' + w.from + '°–' + w.to + '°)';
        html += '<p>Wind: ' + windStr + '</p>';
    }

    if (metar.visibility) {
        const v = metar.visibility;
        if (v.source === 'CAVOK') {
            html += '<p>Visibility: CAVOK</p>';
        } else {
            const mStr  = v.m === 9999 ? '9999m' : v.m + 'm';
            const smVal = v.sm_original ? v.sm_original : (Number.isInteger(v.sm) ? v.sm : v.sm.toFixed(1));
            const smStr = v.m === 9999 ? '10+SM' : smVal + 'SM';
            html += '<p>Visibility: ' + mStr + ' (' + smStr + ')</p>';
        }
    }

    if (metar.clouds && metar.clouds.length > 0) {
        const coverageName = { FEW: 'Few', SCT: 'Scattered', BKN: 'Broken', OVC: 'Overcast', VV: 'Vert. Visibility', '///': 'Unknown amount' };
        const coveragePct  = { FEW: '25%', SCT: '50%', BKN: '75%', OVC: '100%', VV: '—' };
        const sorted = [...metar.clouds].sort((a, b) => b.height - a.height);
        let table = '<table><tr><th ' + thStyle + '>Clouds</th><th ' + thStyle + '>Height</th><th ' + thStyleLast + '>Percentage</th></tr>';
        for (const layer of sorted) {
            table += '<tr><td ' + tdStyle + '>' + (coverageName[layer.code] || layer.code) + (layer.type ? ' ' + layer.type : '') + '</td><td ' + tdStyle + '>' + (layer.height === null ? 'unknown' : layer.height + 'ft') + '</td><td>' + (coveragePct[layer.code] || '—') + '</td></tr>';
        }
        table += '</table>';
        html += table;
    }

    if (metar.temp) {
        const t = metar.temp;
        const useCelsius = widgetStore.tempInCelsius;
        const unit = useCelsius ? '°C' : '°F';
        const temp = useCelsius ? t.temp.c : Math.round(t.temp.f);
        const dew  = useCelsius ? t.dew.c  : Math.round(t.dew.f);
        const rh = calcRelativeHumidity(t.temp.c, t.dew.c);
        html += '<p>Temp: ' + temp + unit + ' / Dew: ' + dew + unit + ' / RH: ' + rh + '%</p>';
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
        let elevLine = 'Elev: ' + elevFt + ' ft';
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
        let table = '<table><tr><th ' + thStyle + '>Type</th><th ' + thStyleLast + '>Frequency</th></tr>';
        for (const [label, value] of frequencies) {
            table += '<tr><td ' + tdStyle + '>' + label + '</td><td>' + value + '</td></tr>';
        }
        table += '</table>';
        html += table;
    }

    return html;
}

// Returns the airport's frequencies as [type, 'frequency, frequency, ...'], each frequency once per type
function getFrequencies(airport) {
    const freqTypes = { 1: 'ATIS', 7: 'ATIS', 5: 'Ground', 6: 'Tower', 8: 'Approach' };
    const typeOrder = ['ATIS', 'Ground', 'Tower', 'Approach'];
    const grouped = {};
    for (const f of (airport && airport.frequencies) || []) {
        const label = freqTypes[f.type];
        if (!label) continue;
        if (!grouped[label]) grouped[label] = new Set();
        grouped[label].add(f.freqMHz.toFixed(3));
    }
    return typeOrder.filter(label => grouped[label]).map(label => [label, [...grouped[label]].join(', ')]);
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
        subtext: 'Enter ICAO code to get METAR information',
        execute: null
    };
    let xmetar_result_current_position = {
        uid: xmetar_result_uid + "_current_position",
        label: 'XMETAR .',
        subtext: 'Get METAR close to current aircraft position',
        execute: null
    };
    let xmetar_result_airports = {
        uid: xmetar_result_uid + "_airports",
        label: 'XMETAR ?',
        subtext: 'List nearby airports with distance and bearing',
        execute: null
    };
    let xmetar_result_show_hide = {
        uid: xmetar_result_uid + "_show_hide",
        label: 'xMETAR +|-|*',
        subtext: 'Shows, hides or toggles the xMETAR widget',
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
                xmetar_result_airports.subtext = '<p>No nearby airports found with runways longer than ' + this.widgetStore.minRwyLengthFt + ' ft.</p>';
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
                    subtext: 'Distance: ' + Math.round(distance_m.nauticalMiles) + ' mi, Bearing: ' + Math.round(bearing_deg) + '° ' + bearing_compass + ', RWY ' + longest_runway.primaryName + '-' + longest_runway.secondaryName + ': ' + Math.round(meters2feet(longest_runway.length)) + ' ft',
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
            subtext: 'Get METAR close to current aircraft position',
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
        subtext: 'Enter ICAO code to get METAR information',
        execute: () => {
            console.log('Executing XMETAR for ' + icao);
            this.mode = metar_mode.airport;
            this.$api.airports.find_airport_by_icao(guid, icao, (airports) => {
                if (!airports || airports.length == 0) {
                    debug_on && console.log('No airport found for ICAO code ' + icao);
                    xmetar_result.subtext = '<p>No airport found for ICAO code <i>' + icao + '</i></p>';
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
        const label = metar.clouds.length === 0 ? 'CAVOK / NSC' : `Clouds above ${MAX_CLOUD_FT} ft`;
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

const SURFACE_COLORS = {
    0: '#9e9e9e', // concrete
    1: '#4f7f4f', // grass
    3: '#4f7f4f',
    4: '#4a4a4a', // asphalt
    5: '#4f7f4f',
    6: '#4f7f4f',
    7: '#4f7f4f',
    12: '#8b6b4f', // dirt
    14: '#b5a27a', // gravel
    17: '#5f6f7f', // bituminous
    23: '#4a4a4a', // tarmac
    26: '#2f6f9f', // water
    27: '#2f6f9f',
    28: '#2f6f9f',
    29: '#2f6f9f',
    30: '#2f6f9f',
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
        drawText(ctx, 'No Wind', cx, cy, 13, color);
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
    // visibility = {m: Number, sm: Number, source: String, sm_original: String};

    if (!visibility) return null;

    if (visibility.source == "m") {
        if (visibility.m >= 9999) return ">= 10 km";
        return `${visibility.m} m`;
    } else if (visibility.source == "SM") {
        if (visibility.sm_original) {
            return `${visibility.sm_original} SM`;
        } else {
            if (visibility.sm >= 10) return ">= 10 SM";
            return `${visibility.sm} SM`;
        }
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

function getFlightCategory(metar) {
    const allowedCloudCodes = ['BKN', 'OVC'];
    const first = (metar.clouds || []).find(cloud => allowedCloudCodes.includes(cloud.code) && cloud.height !== null) || null;
    const ceilingFt = first ? first.height : 99999;
    const visibilitySm = metar.visibility ? metar.visibility.sm : 10;

    if (ceilingFt < 500 || visibilitySm < 1) return ["LIFR", flightCategoryColors["LIFR"]];
    if (ceilingFt < 1000 || visibilitySm < 3) return ["IFR", flightCategoryColors["IFR"]];
    if (ceilingFt < 3000 || visibilitySm < 5) return ["MVFR", flightCategoryColors["MVFR"]];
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
    const allowedCloudCodes = ['BKN', 'OVC'];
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
const weatherTexts = {
    DZ: 'drizzle', RA: 'rain', SN: 'snow', SG: 'snow grains', IC: 'ice crystals', PL: 'ice pellets',
    GR: 'hail', GS: 'small hail or snow pellets', UP: 'unknown precipitation',
    BR: 'mist', FG: 'fog', FU: 'smoke', VA: 'volcanic ash', DU: 'widespread dust', SA: 'sand', HZ: 'haze', PY: 'spray',
    PO: 'dust or sand whirls', SQ: 'squalls', FC: 'funnel cloud or tornado', SS: 'sandstorm', DS: 'duststorm',
    MIFG: 'shallow fog', PRFG: 'partial fog', BCFG: 'patches of fog', FZFG: 'freezing fog',
    FZDZ: 'freezing drizzle', FZRA: 'freezing rain', FZUP: 'unknown freezing precipitation',
    DRSN: 'low drifting snow', DRSA: 'low drifting sand', DRDU: 'low drifting dust',
    BLSN: 'blowing snow', BLSA: 'blowing sand', BLDU: 'blowing dust', BLPY: 'blowing spray',
};
// Without a sign, these are moderate; fog, for example, has no intensity.
const moderateWeather = ['DZ', 'RA', 'SN', 'SG', 'PL', 'GR', 'GS', 'SS', 'DS', 'FZDZ', 'FZRA'];
const cloudTexts = {
    FEW: 'few clouds (1-2/8)', SCT: 'scattered clouds (3-4/8)', BKN: 'broken clouds (5-7/8)', OVC: 'overcast (8/8)',
    '///': 'clouds of unknown amount',
    CB: 'cumulonimbus (thundercloud)', TCU: 'towering cumulus',
};
const fixedTexts = {
    CAVOK: 'visibility 10 km or more, no significant clouds or weather',
    NSW: 'no significant weather', NSC: 'no significant clouds', NCD: 'no clouds detected',
    SKC: 'sky clear', CLR: 'sky clear',
};
const trendTexts = {
    TEMPO: 'Forecast (next 2 h), temporarily: ',
    BECMG: 'Forecast (next 2 h), becoming: ',
    NOSIG: 'Forecast (next 2 h): no significant changes',
    FM: 'from', TL: 'until', AT: 'at',
};

function joinWords(words) {
    return words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}

// Weather group such as "-DZRA", or null if it contains an unknown code
function describeCondition(group) {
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
        else if (weatherTexts[descriptor + code]) {
            phenomena.push(descriptor + code);
            descriptor = '';
        } else return null;
    }
    if (descriptor) return null;

    const isModerate = !prefix && phenomena.some(code => moderateWeather.includes(code));
    const level = prefix === '-' ? 'light ' : prefix === '+' ? 'heavy ' : '';
    const names = phenomena.map(code => weatherTexts[code]);
    let text = '';
    if (showers) {
        text = (level || (isModerate ? 'moderate ' : '')) + 'showers' + (names.length ? ' of ' + joinWords(names) : '');
    } else if (names.length) {
        if (prefix === '+' && phenomena[0] === 'FC') names[0] = 'tornado or waterspout';
        else names[0] = (level || (moderateWeather.includes(phenomena[0]) && isModerate ? 'moderate ' : '')) + names[0];
        text = joinWords(names);
    }
    // The intensity belongs to the precipitation, not to the thunderstorm
    if (thunderstorm) text = text ? 'thunderstorm with ' + text : level + 'thunderstorm';
    if (prefix === 'VC') text += ' in the vicinity';
    if (prefix === 'RE') text = 'recent ' + text;
    return text;
}

// Cloud group such as "BKN014CB", or null for all other groups
function describeClouds(group) {
    // Amount or height may be missing ("BKN///CB", "//////CB"), which only matters for these cloud types
    const match = group.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?/) || group.match(/^(FEW|SCT|BKN|OVC|\/{3})(\d{3}|\/{3})(CB|TCU)$/);
    if (!match) return null;
    const height = match[2] === '///' ? 'unknown height' : Number(match[2]) * 100 + ' ft above airfield';
    if (match[1] === 'VV') return 'sky obscured, vertical visibility ' + height;
    return cloudTexts[match[1]] + ' at ' + height + (match[3] ? ', ' + cloudTexts[match[3]] : '');
}

// Weather, clouds and fixed codes, or null for all other groups
function describeWeather(group) {
    return fixedTexts[group] || describeClouds(group) || describeCondition(group);
}

// A group of a trend forecast; unknown ones are shown as they are
function describeTrendGroup(group) {
    const time = group.match(/^(FM|TL|AT)(\d\d)(\d\d)$/);
    if (time) return trendTexts[time[1]] + ' ' + time[2] + ':' + time[3] + 'Z';
    const weather = describeWeather(group);
    if (weather) return weather;
    const wind = group.match(/^(\d{3}|VRB)P?(\d+)(?:GP?(\d+))?(KT|MPS|KMH)$/);
    if (wind) {
        return 'wind ' + formatWind({
            degrees: wind[1] === 'VRB' ? 'VRB' : Number(wind[1]),
            speed: toKnots(wind[2], wind[4]),
            gusts: wind[3] ? toKnots(wind[3], wind[4]) : null,
        });
    }
    if (/^\d{4}$/.test(group)) return 'visibility ' + (group === '9999' ? '>= 10 km' : Number(group) + ' m');
    if (/^\d+(\/\d+)?SM$/.test(group)) return 'visibility ' + group.replace('SM', ' SM');
    return group;
}

// Returns pairs of code and meaning. "observed" is the current weather in the order of the report,
// "supplementary" are recent weather, trend forecast and remarks.
function describeMetar(metarString) {
    const observed = [];
    const supplementary = [];
    let trend = null;
    const endTrend = () => {
        if (trend) supplementary.push([trend.code, trendTexts[trend.code] + trend.groups.map(describeTrendGroup).join('; ')]);
        trend = null;
    };

    const [report, ...remarks] = metarString.trim().split(/\s+RMK\s+/);
    for (const group of report.replace(/^(METAR|SPECI)\s+/, '').replace(/^COR\s+/, '').split(/\s+/).slice(1)) {
        if (group === 'TEMPO' || group === 'BECMG') {
            endTrend();
            trend = { code: group, groups: [] };
        } else if (group === 'NOSIG') {
            endTrend();
            supplementary.push([group, trendTexts.NOSIG]);
        } else if (trend) {
            trend.groups.push(group);
        } else {
            const text = describeWeather(group);
            if (text) (/^RE/.test(group) ? supplementary : observed).push([group, capitalize(text)]);
        }
    }
    endTrend();
    if (remarks.length > 0) supplementary.push(['RMK', remarks.join(' ')]);
    return { observed, supplementary };
}

function formatWind(wind) {
    if (wind.speed === 0 && !wind.gusts) return 'calm';
    let text = (wind.degrees === 'VRB' ? 'variable' : pad3(wind.degrees) + '°') + ' / ' + wind.speed + ' kt';
    if (wind.gusts) text += ', gusts ' + wind.gusts + ' kt';
    if (wind.from != null && wind.to != null) text += ' (' + pad3(wind.from) + '°–' + pad3(wind.to) + '°)';
    return text;
}

function formatCloud(layer) {
    return [layer.code === '///' ? '' : layer.code, layer.type, layer.height === null ? '(height unknown)' : layer.height + ' ft']
        .filter(Boolean).join(' ');
}

// Returns the rows of the details table as [label, value]
function getDetails(metar, airport, widgetStore) {
    const rows = [];
    if (metar.time) {
        rows.push(['Observed', pad2(metar.time.getUTCHours()) + ':' + pad2(metar.time.getUTCMinutes()) + 'Z (day ' + metar.time.getUTCDate() + ')']);
    }
    if (metar.wind) rows.push(['Wind', capitalize(formatWind(metar.wind))]);
    if (metar.visibility) rows.push(['Visibility', formatVisibility(metar.visibility)]);
    if (metar.clouds.length > 0) rows.push(['Clouds', metar.clouds.map(formatCloud).join(', ')]);
    if (metar.temp) {
        const unit = widgetStore.tempInCelsius ? 'c' : 'f';
        const degrees = (value) => Math.round(value[unit]) + '°' + unit.toUpperCase();
        rows.push(['Temp / Dew', degrees(metar.temp.temp) + ' / ' + degrees(metar.temp.dew)]);
        rows.push(['Humidity', calcRelativeHumidity(metar.temp.temp.c, metar.temp.dew.c) + ' %']);
    }
    if (metar.press) {
        rows.push(['QNH', widgetStore.qnhInHpa ? Math.round(metar.press.hpa) + ' hPa' : metar.press.inhg.toFixed(2) + ' inHg']);
    }
    if (airport && airport.altitude != null) {
        const elevationFt = meters2feet(airport.altitude);
        rows.push(['Elevation', Math.round(elevationFt) + ' ft']);
        if (widgetStore.showDA && metar.press && metar.temp) {
            rows.push(['Density alt.', Math.round(calculateDensityAltitude(elevationFt, metar.press.hpa, metar.temp.temp.c)) + ' ft']);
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
    this.details_el.querySelector('#Ape42_xmetar_da').textContent = showDA ? 'DA on' : 'DA off';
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
    appendGroup('Current weather', observed.length > 0 ? observed : [['', 'No weather or clouds reported']]);
    appendGroup('Supplementary information', supplementary);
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
    const name = airport ? `${this.mode == metar_mode.position ? 'Near: ' : ''}${airport.icao} ${airport.name}` : 'In Air';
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

// Handles clicks on the buttons and on the headers, which show or hide their section
function initClicks() {
    // Remember where the mouse went down, so moving the widget isn't taken as a click
    const dragPx = 4;
    let downX = 0;
    let downY = 0;
    this.host_el.addEventListener('mousedown', (e) => {
        downX = e.clientX;
        downY = e.clientY;
    }, true);

    // Clicks arrive with the widget itself as target (Flow's drag handling),
    // so find the element by coordinates instead of relying on e.target
    const isOn = (e, element) => {
        const r = element.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };

    const toggleIfClicked = (e, section, setting) => {
        if (!isOn(e, section.querySelector('.xmetar-header'))) return false;
        this.widgetStore[setting] = !this.widgetStore[setting];
        setSectionOpen(section, this.widgetStore[setting]);
        return true;
    };

    const switchIfClicked = (e, id, setting) => {
        if (!isOn(e, this.host_el.querySelector(id))) return false;
        applySetting.call(this, setting, !this.widgetStore[setting]);
        defineSettings();
        return true;
    };

    this.host_el.addEventListener('click', (e) => {
        if (Math.abs(e.clientX - downX) > dragPx || Math.abs(e.clientY - downY) > dragPx) return;
        // The buttons are inside the header of the METAR section, so they come first
        if (isOn(e, this.host_el.querySelector('#Ape42_xmetar_close'))) {
            setActive.call(this, false);
        } else if (isOn(e, this.host_el.querySelector('#Ape42_xmetar_hud'))) {
            setHud.call(this, !this.widgetStore.hud);
        } else {
            toggleIfClicked(e, this.metar_el, 'metarOpen')
                || toggleIfClicked(e, this.details_el, 'detailsOpen')
                || toggleIfClicked(e, this.frequencies_el, 'frequenciesOpen')
                || switchIfClicked(e, '#Ape42_xmetar_temp_unit', 'tempInCelsius')
                || switchIfClicked(e, '#Ape42_xmetar_qnh_unit', 'qnhInHpa')
                || switchIfClicked(e, '#Ape42_xmetar_da', 'showDA');
        }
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

    showLiveWeather.call(this, this.widgetStore.isLiveWeather);
    setSectionOpen(this.metar_el, this.widgetStore.metarOpen);
    setSectionOpen(this.details_el, this.widgetStore.detailsOpen);
    setSectionOpen(this.frequencies_el, this.widgetStore.frequenciesOpen);
    this.frequencies_el.style.display = 'none'; // until an airport with frequencies is loaded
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