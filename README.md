# Analog Clock

A [Bitfocus Companion](https://bitfocus.io/companion) connection module that draws a live analog clock on a Stream Deck button.

![Analog Clock](https://img.shields.io/badge/Companion-4.0%2B-blue)

## Features

- Live analog clock, redrawn once per second
- Fills the whole button face, with a 2px margin
- Round hub and a second hand with a counterweight tail
- Configurable background, hour/minute hand, second hand, and tick colors
- Per-button time zone, so one connection can drive buttons in different zones

## Setup

1. In Companion, open **Connections** and add **Analog Clock**.
2. There is nothing to connect to — the instance is ready immediately.
3. Drag the **Analog Clock** preset from the **Clock** category onto a button.

## Configuration

These settings apply to the whole connection:

| Field | Description |
| --- | --- |
| Background Color | Color behind the clock face |
| Hour & Minute Hand Color | Shared color for the hour and minute hands |
| Second Hand Color | Color of the second hand |
| Tick Color | Color of the twelve hour ticks |

All four fields support alpha, so the button background can show through.

## Time Zone

The time zone is set **per button**, not per connection. Edit the button, open
the **Analog Clock** feedback, and pick a zone from the **Time Zone** dropdown.

One connection can therefore drive several buttons showing different zones at
once — local time on one key, a remote office on another. The dropdown lists
every IANA zone plus UTC, defaults to your computer's zone, and accepts a typed
zone name if yours is not listed.

## Notes

The clock is rendered at 288×288 and handed to Companion as `png64`, which is
drawn into the button's content area. This lets the face fill the button on
larger surfaces such as the Stream Deck XL instead of being confined to
Companion's fixed 72×58 `imageBuffer` canvas.

## License

[MIT](LICENSE)
