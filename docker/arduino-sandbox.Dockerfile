FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
ENV ARDUINO_DIRECTORIES_USER=/home/sandbox/.arduino15
ENV ARDUINO_DIRECTORIES_DATA=/home/sandbox/.arduino15

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl xz-utils python3 \
    && rm -rf /var/lib/apt/lists/*

# Install arduino-cli binary cleanly
ARG ARDUINO_CLI_VERSION=1.1.1
RUN curl -fsSL "https://downloads.arduino.cc/arduino-cli/arduino-cli_${ARDUINO_CLI_VERSION}_Linux_64bit.tar.gz" \
    | tar -xz -C /usr/local/bin arduino-cli \
    && chmod +x /usr/local/bin/arduino-cli

# Create unprivileged sandbox user (UID 1000)
RUN groupadd --gid 1000 sandbox \
    && useradd --uid 1000 --gid 1000 --create-home --shell /usr/sbin/nologin sandbox

USER sandbox
WORKDIR /home/sandbox

# Pre-install Arduino AVR + Espressif ESP32 cores and OLED libraries for offline compilation (--network=none)
RUN arduino-cli config init --overwrite \
    && arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json \
    && arduino-cli core update-index \
    && arduino-cli core install arduino:avr esp32:esp32 \
    && arduino-cli lib install "Adafruit GFX Library" "Adafruit SSD1306"

WORKDIR /workspace
