// === settings ===
let HASS_URL = "http://ip_ha:posr_ha/api/"; // ip HASS
let VRM_ID = "c0619zb4f123";                       // Cerbo GX (vrm portal ID)
let HASS_TOKEN= "<HASS_token>";
let GRID_OFF_VOLT = 175;                                  // voltage for disconnection (v)
let GRID_ON_VOLT = 195;                                   // normal voltage for connection (v)
let RESTORE_DELAY_SEC = 180;                              // deley before connect (sec)
let HASS_CHECK_SEC=20000  // 2sec
// =================

let hassAlive = true;
let failCount = 0;
let gridVoltage = null;
let gridOkSince = null;
let subscribed = false;

let topicKeepalive = "R/" + VRM_ID + "/keepalive"; //vrm topic keepalive
let topicGridV = "N/" + VRM_ID + "/multi/+/Ac/In/1/L1/V"; //vrm voltage topic

let SHUTDOWN_START_HOUR = 0;    // shutdown start (24 format)
let SHUTDOWN_END_HOUR = 6;  // shutdown end (24 format)

function isNightTime() {
  let sys = Shelly.getComponentStatus("sys");
  if (!sys || !sys.time) return false;
  let hour = parseInt(sys.time.split(":")[0], 10);
  if(SHUTDOWN_START_HOUR > SHUTDOWN_END_HOUR) {
    return (hour >= SHUTDOWN_START_HOUR || hour < SHUTDOWN_END_HOUR);
  }
  else if(SHUTDOWN_START_HOUR < SHUTDOWN_END_HOUR){
    return (hour >= SHUTDOWN_START_HOUR && hour < SHUTDOWN_END_HOUR)
  }
}

// 1. Check Home Assistant every 20 sec
Timer.set(HASS_CHECK_SEC, true, function () {
  Shelly.call("HTTP.Request", {
    method: "GET",
    url: HASS_URL,
    headers: {
      "Authorization": "Bearer " + HASS_TOKEN,
      "Content-Type": "application/json"
    }, timeout: 5 }, function (res, err) {
    if (err === 0 && res && (res.code === 200 || res.code === 401)) {
      if (!hassAlive) print("[Victron] Home Assistant ON: " + res);
      failCount = 0;
      hassAlive = true;
      gridOkSince = null;
    } else {
      failCount++;
      if (failCount >= 2) {
        if (hassAlive) print("[Victron] Home Assistant OFF: " + err + "," + res);
        hassAlive = false;
        if (MQTT.isConnected()) {
          MQTT.publish(topicKeepalive, "", 0, false);
        }
        gridCheckState();
      }
    }
  });
});

// 2. Subscribtion on Cerbo GX topics (input voltage)
function initMqtt() {
  if (MQTT.isConnected() && !subscribed) {
    MQTT.subscribe(topicGridV, function (topic, message) {
      try {
        let data = JSON.parse(message);
        if (data && typeof data.value === "number") {
          gridVoltage = data.value;
          if (!hassAlive) gridCheckState();
        }
      } catch (e) {}
    });
    subscribed = true;
  }
}


// 3. Grid on\off logic
function gridCheckState() {
  if (hassAlive) return;

  let sw = Shelly.getComponentStatus("switch", 0);
  if (!sw) return;
  if (isNightTime()) {
    gridOkSince=null;
    if (sw.output === true) {
      print("[Victron] Night mode: turning off");
      Shelly.call("Switch.Set", { id: 0, on: false });
    }
    return;
  }

  // Check acceptable grid voltage
  let hasGrid = (gridVoltage !== null && gridVoltage >= GRID_ON_VOLT);
  let gridLost = (gridVoltage !== null && gridVoltage < GRID_OFF_VOLT);

  // A) IF grid off, switch off
  if (gridLost) {
    gridOkSince = null;
    if (sw.output === true) {
      print("[Victron] Switch off! Voltage: " + gridVoltage + " V");
      Shelly.call("Switch.Set", { id: 0, on: false });
    }
    return;
  }

  // B) If grid on, switch on with delay
  if (hasGrid) {
    let now = Shelly.getComponentStatus("sys").unixtime;
    if (gridOkSince === null) {
      gridOkSince = now;
      print("[Victron] Gred ON (" + gridVoltage + " V). Delay " + RESTORE_DELAY_SEC + " sec before switch on...");
    } else if ((now - gridOkSince) >= RESTORE_DELAY_SEC && sw.output === false) {
      print("[Victron] Grid stable! (" + gridVoltage + " V)");
      Shelly.call("Switch.Set", { id: 0, on: true });
    }
  } else { gridOkSince = null; }
}

MQTT.setConnectHandler(initMqtt);
initMqtt();
