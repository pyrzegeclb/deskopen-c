FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=en_US.UTF-8 \
    LANGUAGE=en_US:en \
    LC_ALL=en_US.UTF-8

RUN apt-get update && apt-get install -y --no-install-recommends \
      locales \
      xfce4 \
      xfce4-terminal \
      thunar \
      tigervnc-standalone-server \
      tigervnc-common \
      tightvncserver \
      dbus-x11 \
      xauth \
      x11-utils \
      x11-xserver-utils \
      xdotool \
      scrot \
      novnc \
      websockify \
      firefox-esr \
      galculator \
      ca-certificates \
      curl \
      wget \
      nano \
      less \
      procps \
      unzip \
      fonts-dejavu-core \
      fonts-liberation \
      libgl1 \
      libegl1 \
      libnss3 \
      libasound2 \
      libdbus-glib-1-2 \
    && sed -i 's/^# *\(en_US.UTF-8 UTF-8\)/\1/' /etc/locale.gen \
    && locale-gen \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

COPY start-desktop.sh /usr/local/bin/start-desktop.sh
RUN chmod +x /usr/local/bin/start-desktop.sh \
    && mkdir -p /screenshots /root/.vnc

EXPOSE 5901 6080

CMD ["/usr/local/bin/start-desktop.sh"]
