#!/bin/sh
# Builds the board's program and puts it where the install page finds it. Needs PlatformIO (pip install platformio).
set -e; cd "$(dirname "$0")"
g++ test/motion.cpp -o /tmp/motion && /tmp/motion
pio run
cp .pio/build/robot/bootloader.bin .pio/build/robot/partitions.bin .pio/build/robot/firmware.bin ../public/robot/
cp "$(pio system info --json-output | python3 -c 'import json,sys; print(json.load(sys.stdin)["core_dir"]["value"])')/packages/framework-arduinoespressif32/tools/partitions/boot_app0.bin" ../public/robot/
