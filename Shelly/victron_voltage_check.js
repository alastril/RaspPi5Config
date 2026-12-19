// === НАСТРОЙКИ ===
let HASS_URL = "http://ip_ha:posr_ha/api/"; // ip HASS
let VRM_ID = "c0619zb4f123";                       // Cerbo GX (vrm portal ID)
let HASS_TOKEN= "<HASS_token>";
let GRID_OFF_VOLT = 170;                                  // voltage for disconnection (v)
let GRID_ON_VOLT = 195;                                   // normal voltage for connection (v)
let RESTORE_DELAY_SEC = 180;                              // deley before connect (sec)
let HASS_CHECK_SEC=20000
// =================

let hassAlive = true;
let failCount = 0;
let gridVoltage = null;
let gridOkSince = null;
let subscribed = false;

let topicKeepalive = "R/" + VRM_ID + "/keepalive"; //vrm topic keepalive
let topicGridV = "N/" + VRM_ID + "/multi/+/Ac/In/1/L1/V"; //vrm voltage topic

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
      failCount = 0;
      hassAlive = true;
      gridOkSince = null;
    } else {
      failCount++;
      if (failCount >= 2) {
        print("Home Assistant OFF: " + err + "," + res);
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

  // Check acceptable grid voltage
  let hasGrid = (gridVoltage !== null && gridVoltage >= GRID_ON_VOLT);
  let gridLost = (gridVoltage !== null && gridVoltage < GRID_OFF_VOLT);
 
  // А) If grid off, switch off
  if (gridLost) {
    gridOkSince = null;
    if (sw.output === true) {
      print("Switch off! Voltage: " + gridVoltage + " V");
      Shelly.call("Switch.Set", { id: 0, on: false });
    }
    return;
  }

  // Б) If grid on, switch on with delay
  if (hasGrid) {
    let now = Shelly.getComponentStatus("sys").unixtime;
    if (gridOkSince === null) {
      gridOkSince = now;
      print("Gred ON (" + gridVoltage + " V). Delay " + RESTORE_DELAY_SEC + " sec before switch on...");
    } else if ((now - gridOkSince) >= RESTORE_DELAY_SEC && sw.output === false) {
      print("Grid stable! (" + gridVoltage + " V)");
      Shelly.call("Switch.Set", { id: 0, on: true });
    }
  }
}

MQTT.setConnectHandler(initMqtt);
initMqtt();
