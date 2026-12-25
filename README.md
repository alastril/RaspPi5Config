# RaspPi5Config
How config Raspberry PI5
<h2>Modify fan behavior + touch Screan settings(1024*600) + overclock cpu/gpu:</h2>

`sudo nano /boot/firmware/config.txt`
</br>Add this to the end of file:</br>
--------------------------------------------------------------------------
```
[all]
hdmi_force_edid_audio=1
max_usb_current=1
hdmi_force_hotplug=1
config_hdmi_boost=7
hdmi_group=2
hdmi_mode=87
hdmi_drive=2
display_rotate=0
hdmi_timings=1024 1 50 18 50 600 1 15 3 15 0 0 0 60 0 40000000 3

# FAN adjustment
sudo nano /boot/firmware/config.txt to modify fan behavior.
dtparam=fan_temp0=40000,fan_temp0_speed=74
dtparam=fan_temp1=55000,fan_temp1_speed=109
dtparam=fan_temp2=65000,fan_temp2_speed=180
dtparam=fan_temp3=75000,fan_temp3_speed=255

# cpu/gpu overclock
arm_freq=2800
gpu_freq=1000
```
###### fan_temp=cpu tempreature(40000 = 40C, etc.), fan_temp0_speed=fan speed(0-no rotation, 255-max speed)
-------------------------------------------------------------------------
<h3>If pi5 need long time to switch off</h3>

1. `sudo nano /etc/systemd/system.conf`
2. Uncomment row: `DefaultTimeoutStopSec` and set `15s`(default 90s)
3. `sudo systemctl daemon-reload`

<h2>set static ip for pi5</h2>

```
  nmcli connection show  (get by ssid and type-wifi DEVICE)
  ip a (get from list by DEVICE your pi5 ip. example: inet 192.168.1.250/24)
  sudo nmcli connection modify "Wired connection NAME(ssid)" wifi.cloned-mac-address permanent ipv4.addresses <pi5_ip>/24 ipv4.gateway 192.168.1.1 ipv4.dns "1.1.1.1 8.8.8.8" ipv4.method manual
  sudo nmcli connection up "Wired connection NAME(ssid)"

```
<h2>router config</h2>

- chanell -> 1, 6 or 11 (need for stable wifi connection)
- Channel Width -> 20mHz (need for stable wifi connection)
- add port forwarding 2222 to 22 for pi5 ip (need for sftp)
- add port forwarding 8124(or leave the same 8123) to 8123 for pi5 ip (need for HomeAssistant)

```
sudo nmcli connection modify "$(nmcli -t -f NAME connection show --active | head -n1)" 802-11-wireless.powersave 2 (disable powersave wifi module)
sudo apt update && sudo apt full-upgrade -y (update  OS libs/packages)
sudo rpi-eeprom-update -a (check and update 'BIOS' Pi5)
```

<h2>tailscale</h2>

```
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
sudo tailscale set --netfilter-mode=off
sudo systemctl stop tailscaled
```
<h4>tailscale key refresh</h4>

```
sudo tailscale up --force-reauth
tailscale status
```
<h2>Wifi info commands</h2>

```
iw dev wlan0 get power_save
iw dev wlan0 link
```
<h2>Stress test</h2>

```
curl -sSL https://raw.githubusercontent.com/cmd0s/Pi-Under-Pressure/main/install.sh | bash
pi-under-pressure --duration 10m -V
```
<h2>Another stress test with video</h2>

```
sudo apt update && sudo apt install -y stress-ng glmark2-es2-wayland
stress-ng --cpu 4 --cpu-method matrixprod --timeout 600s & vblank_mode=0 glmark2-es2-wayland  -s 2524x2440  --run-forever
killall stress-ng        --->> stop test
watch -n 1 vcgencmd pmic_read_adc  ---> watch real time pi5 consumption current and voltage
```
<h2>SFTP</h2>

Enable SSH: Open terminal, run `sudo raspi-config`, navigate to `Interfacing Options`, then `SSH`, and select `Yes`.
Verify IP Address: Run `hostname -I` to get your Raspberry Pi’s local IP address(1st in a row).
Create a Dedicated SFTP User (Optional, Recommended): To restrict access to a specific folder, create a new user:
```
sudo adduser <sftpuser>
sudo passwd <sftpuser>
```
Configure Directory Access: Create a folder to share and restrict the user (chroot) for security:
```
sudo mkdir -p /home/sftpuser/files
sudo chown -R root:root /home/sftpuser
sudo chmod -R 755 /home/sftpuser
sudo chown sftpuser:sftpuser /home/sftpuser/files
```		
Connect: Open your SFTP client (e.g., FileZilla), set the protocol to SFTP, enter the router IP address, pi5 sftp user - username and password,  forwarding port 2222

-----------------
Strict Security: Chroot Isolation (SFTP Only)
```
sudo nano /etc/ssh/sshd_config
```
Append this block to the bottom of the file to force SFTP isolation:
```
Match User sftpuser
    ChrootDirectory %h
    ForceCommand internal-sftp
    AllowTcpForwarding no
    X11Forwarding no
```

<h2>yt-dlp - video downloader</h2>

Install:
1. `sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp`
2. `sudo chmod a+rx /usr/local/bin/yt-dlp`
3. `sudo yt-dlp -U` --- update yt-dlp

commads for download(it will download there where you run it if not set path):
1. best video and sound with unique name: `sudo yt-dlp -o "%(timestamp>%Y-%m-%d_%H-%M-%S)s - %(title)s.%(ext)s" "URL"`
2. best video and sound: `sudo yt-dlp "URL"`
3. format list: `sudo yt-dlp -F "URL"`
4. get only audio: `sudo yt-dlp -x "URL"` </br>
   -P "~/name_folder" - path variable
-----

<h2>waydroid install</h2>

install pi-apps: `wget -qO- https://raw.githubusercontent.com/Botspot/pi-apps/master/install | bash` </br>
after installation pi-apps:  > pi-apps -> Tools -> Emulation -> Waydroid(click install) </br>
after installation Waydroid: `sudo waydroid shell wm density 150`

<h2>Docker install</h2>

```
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```
```
sudo nano /boot/firmware/cmdline.txt
```
This need for `docker stats`. At the end of file, same row, whitespace, add, then reboot:</br>
	`cgroup_enable=cpuset cgroup_enable=memory cgroup_memory=1`
<h5>Useful docker commands:</h5>

- `docker stats --no-stream` //get current containers statistic
- `docker inspect <container_name> --format 'OOMKilled: {{.State.OOMKilled}} | ExitCode: {{.State.ExitCode}} | StartedAt: {{.State.StartedAt}}'` //check if container was killed by docker and when
- `docker compose down -v` //stop all containers from docker-compose.yaml and unmount volumes
- `docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Image}}"` // get all containers names/status/images data

	
<h2>Home Assistant</h2>

```
sudo usermod -aG docker $USER
newgrp docker
docker --version
docker compose version
docker stats --no-stream
mkdir -p ~/smarthome/{homeassistant,mosquitto/config,mosquitto/data,mosquitto/log}
cd ~/smarthome
```
copy docker-compose.yml file to `~/smarthome/` or another folder where home assistant folder and run `cd ~/smarthome`, `docker compose up -d`

<h4>mosquitto config</h4>

```
cat << 'EOF' > mosquitto/config/mosquitto.conf
	listener 1883
	allow_anonymous false
	password_file /mosquitto/config/pwfile
	persistence true
	persistence_location /mosquitto/data/
	EOF
sudo chown -R 1000:1000 ~/smarthome/homeassistant
cd ~/smarthome
touch mosquitto/config/pwfile
sudo chown -R 1883:1883 mosquitto/
sudo chmod 0700 mosquitto/config/pwfile
docker compose up -d
docker exec -it mosquitto mosquitto_passwd -c /mosquitto/config/pwfile mqtt_user 1234
sudo chown -R 1883:1883 mosquitto/
sudo chmod 0700 mosquitto/config/pwfile
docker compose restart mosquito
```

<h2>go2rtc config</h2>

1. got to <http://ip_pi5:1984/config.html>
2. add from file `go2rtc/go2rtc config.yaml` part `#go2rtc server config` (this config for one device with 2 cameras) to editor, save and restart
3. After previous steps, in main page you shoud able to see two row with okam_cam1 and okam_cam2. click on "stream" see video.

<h4>Home Assistant config</h4>

1. http://<IP_Pi5>:8123 - create account
2. settings -> marketplace -> Victron MQTT Integration - install
3. settings -> marketplace -> WebRTC Camera - install
4. settings -> marketplace -> MQTT - install
5. Add to the end of `/hass-config/configuration.yaml`-file all from `RaspPi5Config/HASS/config_add.yml`
   
For all extensions during configuration set ip -> pi5_ip, ports from docker-compose.yaml file

<h2>Dockge(docker manager)</h2>

1. Create in root user folder Dockge `mkdir -p ~/Dockge/dockge_data`
2. Copy from current project `RaspPi5Config/Dockge/docker-compose.yml` to `~/Dockge/`. Go to `RaspPi5Config/Dockge/` folder, run `cp docker-compose.yml ~/Dockge/`
3. Go to `~/Dockge/` and run `docker compose up -d`
4. Add new panel for HASS. URL Dockage: <http://pi5_ip:5001/>

<h2>Adguard Home</h2>

1. Copy `RaspPi5Config/Adguard/docker-compose.yml` to adguard folder for example `adguard` or you can log in to `Dockge` and create new Stack by copy all from `docker-compose.yml`.
2. Go to <http://pi5_ip:3000> and make setup(all ports: 80, 53 leave the same).
3. Go to <http://pi5_ip:8088> , now you can config network. Set DNS ratelimit - 100.
4. Got Router DNS-config. Set primary DNS - `pi5_ip`, secondary DNS - default(blank or 0.0.0.0).
5. Add to HASS panel <http://pi5_ip:8088/#/dashboard>
6. For win11 get new dns from router, run in cmd `ipconfig /flushdns`, `ipconfig /release && ipconfig /renew`. linux - `sudo nmcli device reapply <DEVICE>`(example: DEVICE - wlan0). For pi5 where Adguard run, no needed.

<h2>Dozzle</h2>

1. Copy `RaspPi5Config/Dozzle/docker-compose.yml` to dozzle folder for example `dozzle` or you can log in to `Dockge` and create new Stack by copy all from `docker-compose.yml`.
2. Go to <http://pi5_ip:8888> and continue setup.
3. Add to HASS panel <http://pi5_ip:8088/#/dashboard>

<h2>Beszel</h2>

1. Copy `RaspPi5Config/Beszel/docker-compose.yml` to Beszel folder for example `beszel` or you can log in to `Dockge` and create new Stack by copy all from `docker-compose.yml`.
2. Go to <http://pi5_ip:8090> and continue setup.
3. Press `Add system`.  Host / IP: `/beszel_socket/beszel.sock`. Copy ssh-key/token to `docker-compose.yml`(beszel-agent -> environment -> KEY= <ssh-key>,  TOKEN=<token>).
4. Rebuild containers: `docker compose up -d`

<h2>Syncthing</h2>

1. `mkdir -p /home/<user>/syncthing/config /home/<user>/sync` (`/home/<user>/sync` - folder for sync files with pc/phone)
2. Copy `RaspPi5Config/Syncthing/docker-compose.yml` to Syncthing folder for example `syncthing` or you can log in to `Dockge` and create new Stack by copy all from `docker-compose.yml`.
3. Go to <http://pi5_ip:8384/> and register user.
4. Install for PC - SyncTrayzor v2 from off site(<https://github.com/GermanCoding/SyncTrayzor/releases>)
5. On pi5 <http://pi5_ip:8384/> `add remote device`, get id from Syncthing on PC(Actions->Show ID), and sync.
6. For HASS backups: on pi5 Syncthing `Add folder`, and use path from `volume` in `docker-compose.yml` (`/ha-backups`). In tab `Sharing` chose you pc syncthing. In tab `Advanced` select `Folder type`->`Send only`. After few seconds on pc you will get folder-sync message, press accept and chose a folder for HASS backups. For `sync`(sharing files both sides) folder do the same except `folder type` - `Send & Receive`.
7. `sudo chown -R 1000:1000 /home/<user>/smarthome/homeassistant/backups` - give rights to Syncthing create files(it's need for Syncthing work properly, it will not change any files in this folder, just create his own files for marking).р2

<h2>Shelly plug</h2>

1. Connect to wifi shelly plug access point.
2. Go to `http://192.168.33.1` and add wifi router connection.
3. Go to HASS `settings->devices and services`, it will automaticly see shelly plug or add manually.
4. Go to `Victron MQTT Integration` and use ip:port,username,password for MQTT integration in Shelly(settings->mqtt). `Connection type` -> `TLS no validation`.
5. Add scripts from `RaspPi5Config/Shelly`. 1st - for working with victron cerbo gx if connection with HASS lost. 2nd - undervoltage protection.
6. Generate SSH-token in `hass_user_profile -> security -> create token`. Use it for 1st script.
