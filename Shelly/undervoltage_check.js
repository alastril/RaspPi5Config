let MIN_VOLT = 175; // switch off, if voltage < 175 v
let MAX_VOLT = 265; // switch off, if voltage > 265 v
let SWITCH_ON_MIN_VOLT = 195; // switch on, if voltage >= 185 v
let SWITCH_ON_MAX_VOLT = 255; // switch on, if voltage <= 255 v
let EVENT_HAPEN = false; // if voltage bad
let TIMER_CHECK_SEC=2000; // check grid voltage every 2 sec
let COUNT_LIMIT=30; // if 60sec (TIMER_CHECK_SEC * COUNT_LIMIT)  stable voltage then switch on
let countPass=0; // counter of limit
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

Timer.set(TIMER_CHECK_SEC, true, function () {
  let sw = Shelly.getComponentStatus("switch", 0);
  //print("Grid: "+ sw.voltage +","+ EVENT_HAPEN +","+  sw.output); //debug
  if (isNightTime()) {
    countPass = 0;
    EVENT_HAPEN = true;
    if (sw.output === true) {
      print("Night mode: turning off");
      Shelly.call("Switch.Set", { id: 0, on: false });
    }
    return;
  }
  if (sw && typeof sw.voltage === "number") {
    if ((sw.voltage < MIN_VOLT || sw.voltage > MAX_VOLT) && sw.output === true) { //if bad voltage then switch off
      print("Grid bad: "+ sw.voltage);
      EVENT_HAPEN = true;
      countPass=0;
      Shelly.call("Switch.Set", { id: 0, on: false });
    }
    else if (sw.output === false && EVENT_HAPEN === true && (sw.voltage >= SWITCH_ON_MIN_VOLT  && sw.voltage <= SWITCH_ON_MAX_VOLT) ) { //if voltage noramal then wait COUNT_LIMIT and if ok then switch on
              if(countPass++ == COUNT_LIMIT){
                  print("Grid ok: "+ sw.voltage);
                  EVENT_HAPEN = false;
                  countPass=0;
                  Shelly.call("Switch.Set", { id: 0, on: true });
              }
    } 
    else { countPass=0; }
  }
});
